"""ClinVar's texts, as they appear in the real files."""

from collections import Counter
from datetime import date

import pytest

from app.science.consequence import Consequence
from loader.sources.clinvar.effects import TranscriptIndex, find_effects
from loader.sources.clinvar.records import (
    ConditionName,
    group_of,
    most_serious_term,
    read_conditions,
    read_date,
    read_name,
    read_records,
    reason_to_skip,
)
from tests.unit.transcripts import FORWARD, HBB


@pytest.mark.parametrize(
    ("kind", "text", "group"),
    [
        ("germline", "Pathogenic", "pathogenic"),
        ("germline", "Pathogenic/Likely pathogenic; drug response", "pathogenic"),
        ("germline", "Likely benign", "benign"),
        ("germline", "Uncertain significance", "uncertain"),
        ("germline", "VUS-high", "uncertain"),
        ("germline", "Conflicting classifications of pathogenicity; other", "conflicting"),
        ("germline", "drug response", "other"),
        ("germline", "Likely risk allele", "other"),
        ("oncogenicity", "Oncogenic", "other"),
        ("oncogenicity", "Likely benign", "benign"),
        ("oncogenicity", "Conflicting classifications of oncogenicity", "conflicting"),
        ("somatic_impact", "Tier I - Strong", "other"),
        ("somatic_impact", "Tier IV - Benign/Likely benign", "other"),
    ],
)
def test_groups_never_mix_germline_and_somatic(kind, text, group):
    from app.modules.variants.models import ClinvarKind

    assert group_of(ClinvarKind(kind), text) == group


def test_braf_has_three_separate_answers():
    records = list(
        read_records(
            {
                "ClinicalSignificance": "Conflicting classifications of pathogenicity",
                "ReviewStatus": "criteria provided, conflicting classifications",
                "LastEvaluated": "Oct 02, 2026",
                "SomaticClinicalImpact": "Tier I - Strong",
                "ReviewStatusClinicalImpact": "criteria provided, multiple submitters",
                "SomaticClinicalImpactLastEvaluated": "-",
                "Oncogenicity": "Oncogenic",
                "ReviewStatusOncogenicity": "criteria provided, single submitter",
                "OncogenicityLastEvaluated": "Jul 31, 2024",
                "NumberSubmitters": "40",
            }
        )
    )

    assert [(r.kind, r.stars, r.last_evaluated) for r in records] == [
        ("germline", 1, date(2026, 10, 2)),
        ("somatic_impact", 2, None),
        ("oncogenicity", 1, date(2024, 7, 31)),
    ]
    # The count covers all three answers together, so it belongs to none of them.
    assert {r.submitter_count for r in records} == {None}


def test_conditions_and_their_identifiers():
    conditions = read_conditions(
        "Beta_thalassemia|not_provided|HEMOGLOBIN_G_(MAKASSAR)",
        "MONDO:MONDO:0019402,MedGen:C0005283,Orphanet:848|MedGen:C3661900|.",
    )

    assert conditions == [
        ConditionName("Beta thalassemia", "C0005283", "MONDO:0019402"),
        ConditionName("HEMOGLOBIN G (MAKASSAR)"),
    ]


def test_identifiers_are_dropped_when_they_do_not_line_up():
    assert read_conditions("One|Two", "MedGen:C1") == [ConditionName("One"), ConditionName("Two")]


def test_reads_names():
    name = read_name("NM_000518.5(HBB):c.20A>T (p.Glu7Val)")

    assert name is not None
    assert (name.transcript, name.coding, name.protein) == ("NM_000518.5", "c.20A>T", "p.Glu7Val")
    assert not name.is_in_intron
    assert read_name("NC_000011.10:g.(?_5226567)_(5227294_?)del") is None


@pytest.mark.parametrize(("coding", "expected"), [("c.93-21G>A", True), ("c.-78A>G", False)])
def test_recognises_introns(coding, expected):
    name = read_name(f"NM_000518.5(HBB):{coding}")

    assert name is not None
    assert name.is_in_intron is expected


@pytest.mark.parametrize(
    ("chromosome", "ref", "alt", "reason"),
    [
        ("11", "T", "A", None),
        ("11", "na", "na", "no exact letters"),
        ("11", "T", "T", "no change"),
        ("11", "T", "N", "letters other than A, C, G and T"),
        ("Un", "T", "A", "not on a main chromosome"),
    ],
)
def test_reasons_to_skip(chromosome, ref, alt, reason):
    assert reason_to_skip(chromosome, ref, alt, ("11", "X")) == reason


def test_picks_the_most_serious_term():
    terms = "SO:0001627|intron_variant,SO:0001587|nonsense"

    assert most_serious_term(terms) is Consequence.STOP_GAINED
    assert most_serious_term("") is None


def test_dates():
    assert read_date("Nov 01, 2026") == date(2026, 11, 1)
    assert read_date("-") is None


def effects(transcript, position, ref, alt, name, term=None):
    counts: Counter[str] = Counter()
    published = read_name(name)
    index = TranscriptIndex([transcript])
    found = index.find(position, position + len(ref) - 1, published)
    return list(find_effects(found, position, ref, alt, published, term, counts)), counts


def test_flags_a_protein_change_we_cannot_reproduce():
    [finding], counts = effects(HBB, 5227002, "T", "A", "NM_000518.5(HBB):c.20A>T (p.Glu7Lys)")

    assert finding.agrees is False
    assert finding.effect.hgvs_p == "p.Glu7Lys"  # ClinVar's words, marked as not confirmed.
    assert finding.effect.alt_amino_acid is None
    assert counts["protein change different"] == 1


def test_another_transcript_version_is_not_an_error():
    [finding], counts = effects(HBB, 5227002, "T", "A", "NM_000518.4(HBB):c.23A>T (p.Glu8Val)")

    assert finding.agrees is None
    assert finding.effect.hgvs_p == "p.Glu7Val"  # Our own result on the current version.
    assert counts["protein change different"] == 0


def test_trusts_clinvar_when_it_places_a_repeated_letter_in_the_intron():
    [finding], _ = effects(
        FORWARD, 108, "AC", "A", "NM_1.1(TEST):c.8+1del", Consequence.SPLICE_DONOR
    )

    assert finding.consequence is Consequence.SPLICE_DONOR
    assert finding.effect.hgvs_p is None


def test_finds_the_named_transcript_outside_the_gene():
    [finding], _ = effects(HBB, 5227099, "T", "C", "NM_000518.5(HBB):c.-78A>G")

    assert finding.consequence is Consequence.UPSTREAM
    assert finding.effect.hgvs_c == "c.-78A>G"


@pytest.mark.parametrize(
    ("position", "name", "expected"),
    [
        # As in F11 (4-186288613-GA-G): the stop codon survives, so only letters after it change.
        (138, "NM_1.1(TEST):c.*1del (p.Ter6=)", Consequence.THREE_PRIME_UTR),
        # As in ADAM9 (8-39018852-GAGA-G): with no usable term from ClinVar, we keep our own.
        (108, "NM_1.1(TEST):c.8+1del", Consequence.FRAMESHIFT),
    ],
)
def test_ignores_a_term_that_belongs_to_another_transcript(position, name, expected):
    ref = "TA" if position == 138 else "AC"
    [finding], _ = effects(FORWARD, position, ref, ref[0], name, Consequence.NON_CODING_TRANSCRIPT)

    assert finding.consequence is expected
