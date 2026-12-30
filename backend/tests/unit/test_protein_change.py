"""Comparing protein changes by meaning instead of by text."""

import pytest

from app.science.protein_change import ProteinChange, agrees_with, compare, describe

PROTEIN = "MEAAAKLQQW*"


@pytest.mark.parametrize(
    ("start", "removed", "new", "name"),
    [
        (1, 1, "V", "p.Glu2Val"),
        (1, 1, "*", "p.Glu2Ter"),
        (2, 1, "", "p.Ala5del"),  # One of three equal residues: always described as the last.
        (2, 0, "A", "p.Ala5dup"),
        (5, 2, "", "p.Lys6_Leu7del"),
        (5, 2, "GG", "p.Lys6_Leu7delinsGlyGly"),
        (6, 0, "GG", "p.Lys6_Leu7insGlyGly"),
    ],
)
def test_names(start, removed, new, name):
    assert describe(PROTEIN, compare(PROTEIN, start, new, removed)) == name


@pytest.mark.parametrize(
    ("change", "published", "expected"),
    [
        (ProteinChange(1, 1, "V"), "p.Glu2Val", True),
        (ProteinChange(1, 1, "V"), "p.(Glu2Val)", True),
        (ProteinChange(1, 1, "V"), "p.Glu2Ala", False),
        (ProteinChange(1, 1, "V"), "p.Lys2Val", False),  # The residue there is not lysine.
        (ProteinChange(1, 1, "V"), "p.Glu99Val", False),
        (ProteinChange(1, 0, ""), "p.Glu2=", True),
        (ProteinChange(4, 1, ""), "p.Ala3del", True),  # Same protein, other name.
        (ProteinChange(5, 0, "A"), "p.Ala5dup", True),
        (ProteinChange(5, 0, "A"), "p.3A[4]", True),
        (ProteinChange(5, 0, "A"), "p.3A[5]", False),
        (ProteinChange(6, 5, "*"), "p.Lys6_Leu7insTer", True),
        (ProteinChange(5, 6, "NC*", is_frameshift=True), "p.Lys6fs", True),
        (ProteinChange(5, 6, "NC*", is_frameshift=True), "p.Lys6Asnfs", True),
        (ProteinChange(5, 6, "NC*", is_frameshift=True), "p.Leu7fs", False),
        (ProteinChange(1, 1, "V"), "p.Glu2Xaa", None),
        (ProteinChange(1, 1, "V"), "something else", None),
    ],
)
def test_agreement(change, published, expected):
    assert agrees_with(PROTEIN, change, published) is expected
