"""Our own calculation, for every kind of change and both strands."""

import pytest

from app.science.consequence import Consequence, find_effect
from app.science.genetic_code import reverse_complement, translate_coding_sequence
from app.science.transcript import Location, TranscriptModel
from tests.unit.transcripts import FORWARD, HBB, NON_CODING, REVERSE

# Position on FORWARD, ref, alt -> consequence, c. name, p. name. None means "we do not say".
CHANGES = [
    (106, "G", "A", Consequence.MISSENSE, "c.4G>A", "p.Glu2Lys"),
    (108, "A", "G", Consequence.SYNONYMOUS, "c.6A>G", "p.Glu2="),
    (106, "G", "T", Consequence.STOP_GAINED, "c.4G>T", "p.Glu2Ter"),
    (103, "A", "G", Consequence.START_LOST, "c.1A>G", "p.Met1Val"),
    (138, "T", "C", Consequence.STOP_LOST, "c.16T>C", "p.Ter6Gln"),
    (105, "GGAA", "G", Consequence.INFRAME_DELETION, "c.4_6del", "p.Glu2del"),
    (108, "A", "AGAA", Consequence.INFRAME_INSERTION, "c.4_6dup", "p.Glu2dup"),
    (108, "A", "ACCC", Consequence.INFRAME_INSERTION, "c.7_8insCCC", "p.Glu2_Leu3insPro"),
    (105, "G", "GG", Consequence.FRAMESHIFT, "c.4dup", "p.Glu2fs"),
    (106, "GA", "TT", Consequence.MISSENSE, "c.4_5delinsTT", "p.Glu2Leu"),
    (111, "G", "A", Consequence.SPLICE_DONOR, "c.8+1G>A", None),
    (129, "A", "T", Consequence.SPLICE_ACCEPTOR, "c.9-2A>T", None),
    (115, "C", "T", Consequence.INTRON, "c.8+5C>T", None),
    (102, "G", "C", Consequence.FIVE_PRIME_UTR, "c.-1G>C", None),
    (141, "C", "T", Consequence.THREE_PRIME_UTR, "c.*1C>T", None),
    (90, "C", "T", Consequence.UPSTREAM, "c.-13C>T", None),
    (150, "C", "T", Consequence.DOWNSTREAM, "c.*10C>T", None),
    (109, "CTGG", "C", Consequence.SPLICE_DONOR, None, None),
]


@pytest.mark.parametrize(("position", "ref", "alt", "consequence", "coding", "protein"), CHANGES)
def test_forward_strand(position, ref, alt, consequence, coding, protein):
    effect = find_effect(FORWARD, position, ref, alt)

    assert (effect.consequence, effect.hgvs_c, effect.hgvs_p) == (consequence, coding, protein)


@pytest.mark.parametrize(("position", "ref", "alt", "consequence", "coding", "protein"), CHANGES)
def test_reverse_strand_gives_the_same_answer(position, ref, alt, consequence, coding, protein):
    # Position 101 on FORWARD is 242 on REVERSE, and so on, counted backwards.
    mirrored = 343 - position - len(ref) + 1
    effect = find_effect(REVERSE, mirrored, reverse_complement(ref), reverse_complement(alt))

    assert (effect.consequence, effect.hgvs_c, effect.hgvs_p) == (consequence, coding, protein)


def test_sickle_cell_variant():
    effect = find_effect(HBB, 5227002, "T", "A")

    assert effect.hgvs_c == "c.20A>T"
    assert effect.hgvs_p == "p.Glu7Val"
    assert (effect.ref_codon, effect.alt_codon) == ("GAG", "GTG")
    assert (effect.ref_amino_acid, effect.alt_amino_acid) == ("E", "V")
    assert effect.protein_position == 7


def test_does_not_calculate_when_the_reference_letter_is_wrong():
    effect = find_effect(HBB, 5227002, "G", "A")

    assert effect.reference_matches is False
    assert effect.consequence is None
    assert effect.hgvs_p is None


def test_a_repeated_letter_at_the_exon_border_belongs_to_the_exon():
    # The intron ends in T and the exon starts with T. Losing one T keeps the splice site.
    effect = find_effect(FORWARD, 129, "AT", "A")

    assert effect.consequence is Consequence.FRAMESHIFT


def test_does_not_guess_what_follows_the_coding_sequence():
    # Without its stop, the protein continues into letters we do not store.
    effect = find_effect(FORWARD, 137, "GTAA", "G")

    assert effect.consequence is None
    assert effect.hgvs_p is None


def test_genes_that_shift_the_reading_frame_get_no_protein_change():
    shifted = TranscriptModel(
        "NM_3.1", "1", 1, FORWARD.exons, 103, 140, FORWARD.coding_sequence + "A"
    )
    effect = find_effect(shifted, 106, "G", "A")

    assert shifted.protein is None
    assert (effect.consequence, effect.hgvs_p) == (None, None)


def test_transcript_without_a_protein():
    effect = find_effect(NON_CODING, 105, "G", "A")

    assert effect.consequence is Consequence.NON_CODING_TRANSCRIPT
    assert effect.hgvs_c == "n.5G>A"


@pytest.mark.parametrize(
    ("position", "location"),
    [
        (101, Location(0)),
        (110, Location(9)),
        (111, Location(9, 1)),
        (120, Location(9, 10)),
        (121, Location(10, -10)),
        (130, Location(10, -1)),
        (131, Location(10)),
        (99, Location(-2)),
        (145, Location(24)),
    ],
)
def test_locates_positions(position, location):
    assert FORWARD.locate(position) == location


def test_translation_starts_with_methionine_and_reads_selenocysteine():
    # CTG can start a protein. TGA in the middle stands for selenocysteine.
    assert translate_coding_sequence("CTGTGAGGCTAA") == "MUG*"
