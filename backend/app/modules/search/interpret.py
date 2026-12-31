"""Works out what kind of identifier the user typed.

This only looks at the shape of the text. Some text is ambiguous: P2RY12 is a gene, but it is also
shaped like a UniProt accession. We return every possible meaning, most specific first. The service
then looks up which of them exist.
"""

import re
from dataclasses import dataclass

from app.modules.search.schemas import IdentifierKind, Interpretation
from app.modules.variants.identifiers import find_variant_id
from app.science.amino_acids import to_three_letter
from app.science.dna_name import DnaName, read_dna_name

_RSID = re.compile(r"rs[1-9]\d{0,11}", re.IGNORECASE)
_ENSEMBL_GENE = re.compile(r"ENSG\d{11}", re.IGNORECASE)
# The official pattern from https://www.uniprot.org/help/accession_numbers
_UNIPROT = re.compile(r"[OPQ]\d[A-Z0-9]{3}\d|[A-NR-Z]\d(?:[A-Z][A-Z0-9]{2}\d){1,2}", re.IGNORECASE)
# Checked against all 45,633 HGNC symbols, which include HLA-A, C4B_2 and HOXA@.
_GENE_SYMBOL = re.compile(r"[A-Z][A-Z0-9_@-]{0,24}", re.IGNORECASE)
_GENE_SHAPED_LIKE_RSID = "RS1"  # The retinoschisin gene.

# Protein changes, in the current notation and in the older ones that papers and teachers use.
_RESIDUE = r"(?:[A-Z]{3}|[A-Z])"
_POSITION = r"[1-9]\d{0,4}"
_STOP_SIGNS = ("*", "X", "TER", "STOP")
_DELTA = "Δ∆δ"  # The Greek capital, the mathematical sign and the Greek small letter.
_CHANGE = re.compile(
    # ΔF508, deltaF508 and delF508.
    rf"(?:[{_DELTA}]|delta\s?|del\s?|d)(?P<lost>{_RESIDUE})(?P<lost_at>{_POSITION})"
    # G542X, Gly542Ter, F508del, E746_A750del, G57= and Q1756Pfs*74.
    rf"|(?P<before>\*|{_RESIDUE})(?P<position>{_POSITION})"
    rf"(?:[_-](?P<last>{_RESIDUE})(?P<last_at>{_POSITION}))?"
    rf"(?P<after>{_RESIDUE}?fs(?:(?:ter|[*x])\d*)?|del|dup|stop|[*=x{_DELTA}]|{_RESIDUE})",
    re.IGNORECASE,
)
_WITH_GENE = re.compile(
    r"(?P<gene>[A-Z][A-Z0-9_@-]{0,24})(?:\s*:\s*|\s+)(?P<change>.+)", re.IGNORECASE
)
# NM_000492.4(CFTR):c.1624G>T (p.Gly542Ter), as ClinVar writes it.
_WITH_TRANSCRIPT = re.compile(
    r"(?:[A-Z][A-Z0-9_@-]{0,24}\s+)?(?P<transcript>(?:N[MR]_\d{6,9}|ENST\d{11})(?:\.\d+)?)"
    r"(?:\([A-Z][A-Z0-9_@-]{0,24}\))?(?:\s*:\s*|\s+)(?P<change>.+)",
    re.IGNORECASE,
)
_PROTEIN_AFTER_DNA = re.compile(r"[\s,]+\(?p\.\S+$", re.IGNORECASE)
_EXTRA_WORD = re.compile(r"\s+(?:mutation|variant)$", re.IGNORECASE)


@dataclass(frozen=True, slots=True)
class ProteinChangeQuery:
    """`HBB E7V`, taken apart. Residues have three-letter codes, and `Ter` is a stop."""

    gene: str
    before: str
    position: int
    after: str
    # The change as the user wrote it: E7V.
    typed: str
    # The other end of a longer part, such as (Ala, 750) in E746_A750del.
    last: tuple[str, int] | None = None

    @property
    def has_frameshift_details(self) -> bool:
        """Q1756Pfs*74 also gives the new residue and the new stop. We look up only Q1756fs."""
        return self.after == "fs" and not self.typed.lower().endswith(f"{self.position}fs")

    def name_at(self, position: int) -> str:
        name = f"{self.before}{position}"
        if self.last:
            residue, last_position = self.last
            name += f"_{residue}{last_position + position - self.position}"
        return f"p.{name}{self.after}"


@dataclass(frozen=True, slots=True)
class DnaChangeQuery:
    """`CFTR c.1624G>T`, taken apart. Either the gene or the transcript is given."""

    gene: str
    transcript: str
    name: DnaName


def interpret(text: str) -> list[Interpretation]:
    """Every possible meaning. Empty when the text can only be ordinary words."""
    return (
        _exact_identifiers(text)
        or _dna_change(text)
        or _protein_change(text)
        or _protein_or_gene(text)
    )


def read_dna_change(text: str) -> DnaChangeQuery | None:
    text = _PROTEIN_AFTER_DNA.sub("", _EXTRA_WORD.sub("", text))
    if match := _WITH_TRANSCRIPT.fullmatch(text):
        name = read_dna_name(match["change"])
        return DnaChangeQuery("", match["transcript"].upper(), name) if name else None
    first, _, second = text.partition(" ")
    for order in (text, f"{second} {first}"):
        match = _WITH_GENE.fullmatch(order)
        if match and (name := read_dna_name(match["change"])):
            return DnaChangeQuery(match["gene"].upper(), "", name)
    return None


def read_protein_change(text: str) -> ProteinChangeQuery | None:
    text = _EXTRA_WORD.sub("", text)
    first, _, second = text.partition(" ")
    # Some people write the gene last: G542X CFTR.
    found = _read_with_gene(text) or _read_with_gene(f"{second} {first}")
    if found or " " in text:
        return found
    gene, _, change = text.rpartition("-")  # CFTR-G542X
    return _read_change(gene.upper(), change) if gene else None


def is_change_without_gene(text: str) -> bool:
    """`G542X` or `c.1624G>T` alone. Many genes have such a change."""
    return _read_change("", text) is not None or read_dna_name(text) is not None


def _read_with_gene(text: str) -> ProteinChangeQuery | None:
    match = _WITH_GENE.fullmatch(text)
    return _read_change(match["gene"].upper(), match["change"]) if match else None


def _read_change(gene: str, typed: str) -> ProteinChangeQuery | None:
    typed = typed.removeprefix("p.").strip()
    if typed.startswith("(") and typed.endswith(")"):
        typed = typed[1:-1]  # p.(Gly542Ter): predicted from the DNA, not seen in the protein.
    match = _CHANGE.fullmatch(typed)
    if not match:
        return None
    before = _read_residue(match["lost"] or match["before"])
    after = "del" if match["lost"] else _read_result(match["after"])
    position = int(match["lost_at"] or match["position"])
    if before is None or after is None:
        return None
    if after == before:
        after = "="
    last = None
    if match["last"]:
        residue, last_position = _read_residue(match["last"]), int(match["last_at"])
        if residue is None or last_position <= position or after not in ("del", "dup"):
            return None
        last = (residue, last_position)
    return ProteinChangeQuery(gene, before, position, after, typed, last)


def _read_result(typed: str) -> str | None:
    kind = typed.lower()
    if kind in ("del", "dup", "="):
        return kind
    if typed in _DELTA:
        return "del"
    return "fs" if "fs" in kind else _read_residue(typed)


def _read_residue(typed: str) -> str | None:
    return "Ter" if typed.upper() in _STOP_SIGNS else to_three_letter(typed)


def _exact_identifiers(text: str) -> list[Interpretation]:
    """Identifiers whose shape has one meaning (RS1 is the only exception)."""
    if _RSID.fullmatch(text):
        found = [Interpretation(kind=IdentifierKind.RSID, identifier=text.lower())]
        if text.upper() == _GENE_SHAPED_LIKE_RSID:
            found.append(Interpretation(kind=IdentifierKind.GENE, identifier=text.upper()))
        return found
    if variant_id := find_variant_id(text):
        return [Interpretation(kind=IdentifierKind.VARIANT, identifier=str(variant_id))]
    if _ENSEMBL_GENE.fullmatch(text):
        return [Interpretation(kind=IdentifierKind.GENE, identifier=text.upper())]
    return []


def _dna_change(text: str) -> list[Interpretation]:
    change = read_dna_change(text)
    if change is None:
        return []
    identifier = f"{change.transcript or change.gene} {change.name}"
    return [Interpretation(kind=IdentifierKind.DNA_CHANGE, identifier=identifier)]


def _protein_change(text: str) -> list[Interpretation]:
    """`HBB E7V`, `HBB Glu7Val` and `HBB:p.(Glu7Val)` all become `HBB p.Glu7Val`."""
    change = read_protein_change(text)
    if change is None:
        return []
    identifier = f"{change.gene} {change.name_at(change.position)}"
    return [Interpretation(kind=IdentifierKind.PROTEIN_CHANGE, identifier=identifier)]


def _protein_or_gene(text: str) -> list[Interpretation]:
    found = []
    if _UNIPROT.fullmatch(text):
        found.append(Interpretation(kind=IdentifierKind.PROTEIN, identifier=text.upper()))
    if _GENE_SYMBOL.fullmatch(text):
        found.append(Interpretation(kind=IdentifierKind.GENE, identifier=text.upper()))
    return found
