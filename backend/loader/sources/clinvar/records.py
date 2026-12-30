"""Turns ClinVar's texts into our columns. Pure functions, without files or a database."""

import re
from collections.abc import Iterable, Iterator
from dataclasses import dataclass
from datetime import date, datetime

from app.modules.variants.models import ClassificationGroup, ClinvarKind, VariantKind
from app.science.consequence import Consequence

_DNA = re.compile(r"[ACGT]+")
_NAME = re.compile(
    r"(?P<transcript>[A-Z]{2}_\d+\.\d+)\(.+?\):(?P<coding>[cn]\.\S+)(?: \((?P<protein>p\..+)\))?"
)

_VARIANT_KINDS = {
    "single nucleotide variant": VariantKind.SINGLE_NUCLEOTIDE,
    "Deletion": VariantKind.DELETION,
    "Insertion": VariantKind.INSERTION,
    "Duplication": VariantKind.DUPLICATION,
    "Indel": VariantKind.INDEL,
    "Microsatellite": VariantKind.MICROSATELLITE,
    "Inversion": VariantKind.INVERSION,
}

# https://www.ncbi.nlm.nih.gov/clinvar/docs/review_status/
_STARS = {
    "practice guideline": 4,
    "reviewed by expert panel": 3,
    "criteria provided, multiple submitters, no conflicts": 2,
    "criteria provided, multiple submitters": 2,
    "criteria provided, conflicting classifications": 1,
    "criteria provided, single submitter": 1,
}

# Placeholders that ClinVar lists where a condition should be.
_NOT_A_CONDITION = {"not provided", "not specified", "see cases"}
_NO_RECORD = {"", "-", "no classification for the single variant"}

# ClinVar's terms, most serious first, as Ensembl orders them. Used only when we cannot
# calculate the consequence ourselves.
_CLINVAR_TERMS = {
    "splice_acceptor_variant": Consequence.SPLICE_ACCEPTOR,
    "splice_donor_variant": Consequence.SPLICE_DONOR,
    "nonsense": Consequence.STOP_GAINED,
    "frameshift_variant": Consequence.FRAMESHIFT,
    "stop_lost": Consequence.STOP_LOST,
    "initiator_codon_variant": Consequence.START_LOST,
    "inframe_insertion": Consequence.INFRAME_INSERTION,
    "inframe_deletion": Consequence.INFRAME_DELETION,
    "inframe_indel": Consequence.INFRAME_INDEL,
    "missense_variant": Consequence.MISSENSE,
    "synonymous_variant": Consequence.SYNONYMOUS,
    "5_prime_UTR_variant": Consequence.FIVE_PRIME_UTR,
    "3_prime_UTR_variant": Consequence.THREE_PRIME_UTR,
    "non-coding_transcript_variant": Consequence.NON_CODING_TRANSCRIPT,
    "intron_variant": Consequence.INTRON,
    "genic_upstream_transcript_variant": Consequence.UPSTREAM,
    "genic_downstream_transcript_variant": Consequence.DOWNSTREAM,
}


@dataclass(frozen=True, slots=True)
class PublishedName:
    """For example NM_000518.5(HBB):c.20A>T (p.Glu7Val), taken apart."""

    transcript: str
    coding: str
    protein: str | None

    @property
    def is_in_intron(self) -> bool:
        return bool(re.search(r"\d[+-]\d", self.coding))


@dataclass(frozen=True, slots=True)
class ConditionName:
    name: str
    medgen_id: str | None = None
    mondo_id: str | None = None


@dataclass(frozen=True, slots=True)
class ClinicalRecord:
    kind: ClinvarKind
    classification: str
    group: ClassificationGroup
    review_status: str
    stars: int
    submitter_count: int | None
    last_evaluated: date | None


def read_name(name: str) -> PublishedName | None:
    match = _NAME.fullmatch(name)
    return PublishedName(match["transcript"], match["coding"], match["protein"]) if match else None


def reason_to_skip(chromosome: str, ref: str, alt: str, known: Iterable[str]) -> str | None:
    """Why we cannot store a row, or None when we can."""
    if ref in ("", "na", "-") or alt in ("", "na", "-"):
        return "no exact letters"
    if not _DNA.fullmatch(ref) or not _DNA.fullmatch(alt):
        return "letters other than A, C, G and T"
    if ref == alt:
        return "no change"
    if chromosome not in known:
        return "not on a main chromosome"
    return None


def variant_kind(text: str) -> VariantKind:
    return _VARIANT_KINDS.get(text, VariantKind.OTHER)


def group_of(kind: ClinvarKind, classification: str) -> ClassificationGroup:
    """The coarse group for filters. It never replaces ClinVar's own words.

    "Oncogenic" and the somatic tiers go to OTHER, because "pathogenic" is a germline answer and
    the two must not be mixed.
    """
    text = classification.lower()
    if text.startswith("conflicting"):
        return ClassificationGroup.CONFLICTING
    main = re.split(r"[;,|]", text)[0]
    if main.startswith(("uncertain", "vus")):  # VUS: variant of uncertain significance.
        return ClassificationGroup.UNCERTAIN
    if kind is ClinvarKind.GERMLINE and "pathogenic" in main:
        return ClassificationGroup.PATHOGENIC
    if kind is not ClinvarKind.SOMATIC_IMPACT and "benign" in main:
        return ClassificationGroup.BENIGN
    return ClassificationGroup.OTHER


def read_records(row: dict[str, str]) -> Iterator[ClinicalRecord]:
    """Up to three separate answers about one variant."""
    columns = (
        (ClinvarKind.GERMLINE, "ClinicalSignificance", "ReviewStatus", "LastEvaluated"),
        (
            ClinvarKind.SOMATIC_IMPACT,
            "SomaticClinicalImpact",
            "ReviewStatusClinicalImpact",
            "SomaticClinicalImpactLastEvaluated",
        ),
        (
            ClinvarKind.ONCOGENICITY,
            "Oncogenicity",
            "ReviewStatusOncogenicity",
            "OncogenicityLastEvaluated",
        ),
    )
    present = [item for item in columns if row[item[1]].lower() not in _NO_RECORD]
    for kind, classification, review_status, evaluated in present:
        yield ClinicalRecord(
            kind=kind,
            classification=row[classification],
            group=group_of(kind, row[classification]),
            review_status=row[review_status],
            stars=_STARS.get(row[review_status], 0),
            # ClinVar counts all submitters together, so the number is only exact for one answer.
            submitter_count=int(row["NumberSubmitters"]) if len(present) == 1 else None,
            last_evaluated=read_date(row[evaluated]),
        )


def read_date(text: str) -> date | None:
    try:
        return datetime.strptime(text, "%b %d, %Y").date()
    except ValueError:
        return None


def read_conditions(names: str, identifiers: str) -> list[ConditionName]:
    """Read one pair of VCF fields, such as CLNDN and CLNDISDB.

    Each lists the same conditions, separated by |. One condition has several identifiers,
    separated by commas, such as MONDO:MONDO:0011382,MedGen:C0002895.
    """
    names_found = names.split("|")
    identifiers_found = identifiers.split("|")
    if len(names_found) != len(identifiers_found):
        # Better no identifier than one that belongs to another condition.
        identifiers_found = [""] * len(names_found)
    conditions = []
    for name, group in zip(names_found, identifiers_found, strict=True):
        text = name.replace("_", " ").strip()
        if text in ("", ".") or text.lower() in _NOT_A_CONDITION:
            continue
        found = dict(part.split(":", 1) for part in reversed(group.split(",")) if ":" in part)
        conditions.append(ConditionName(text, found.get("MedGen"), found.get("MONDO")))
    return conditions


def most_serious_term(terms: str) -> Consequence | None:
    """Read the MC field: SO:0001583|missense_variant,SO:0001627|intron_variant."""
    found = {part.rsplit("|", 1)[-1] for part in terms.split(",")}
    return next((ours for theirs, ours in _CLINVAR_TERMS.items() if theirs in found), None)
