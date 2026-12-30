"""The letters around a change, and the length of the protein."""

import pytest

from app.science.alleles import changed_letters, trim_alleles
from app.science.consequence import find_effect
from app.science.protein_properties import calculate_properties
from app.science.reading import Reading, compare_reading
from tests.unit.transcripts import FORWARD, HBB, NON_CODING


def read(position: int, ref: str, alt: str, transcript=HBB) -> Reading | None:
    return compare_reading(transcript, find_effect(transcript, position, ref, alt))


def text(codons) -> str:
    return " ".join(f"{codon.letters}/{codon.amino_acid}" for codon in codons)


def test_a_replaced_letter_changes_one_codon():
    reading = read(5227002, "T", "A")

    assert reading.first_codon == 4
    assert text(reading.before) == "CTG/L ACT/T CCT/P GAG/E GAG/E AAG/K TCT/S"
    assert text(reading.after) == "CTG/L ACT/T CCT/P GTG/V GAG/E AAG/K TCT/S"
    assert (reading.length_before, reading.length_after) == (147, 147)


def test_reading_ends_at_a_new_stop():
    reading = read(5226943, "C", "A")

    assert text(reading.after) == "GTT/V GGT/G GGT/G TAG/*"
    assert reading.length_after == 26


@pytest.mark.parametrize(
    ("position", "ref", "alt"),
    [(5227021, "T", "C"), (5225598, "T", "A")],
    ids=["start lost", "stop lost"],
)
def test_the_new_length_can_be_unknown(position: int, ref: str, alt: str):
    assert read(position, ref, alt).length_after is None


def test_nothing_to_read_outside_the_coding_letters():
    assert read(5227099, "T", "C") is None
    assert read(120, "A", "C", FORWARD) is None
    assert read(105, "A", "C", NON_CODING) is None


@pytest.mark.parametrize(
    ("before", "after"),
    [
        ((100, "TCTT", "TCT"), (101, "CT", "C")),
        ((100, "T", "A"), (100, "T", "A")),
        ((100, "ATCT", "A"), (100, "ATCT", "A")),
        ((100, "GG", "GGG"), (100, "G", "GG")),
    ],
)
def test_trims_letters_that_stay_the_same(before, after):
    assert trim_alleles(*before) == after


def test_changed_letters_follow_the_reading_direction():
    assert changed_letters("ATCT", "A", 1) == ("TCT", "")
    assert changed_letters("ATCT", "A", -1) == ("AGA", "")
    assert changed_letters("T", "A", -1) == ("A", "T")


def test_properties_cover_ordinary_proteins_only():
    properties = calculate_properties("MVHLTPEEK")

    assert properties.composition["E"] == 2
    assert calculate_properties("MUK") is None  # Selenocysteine
    assert calculate_properties("") is None
