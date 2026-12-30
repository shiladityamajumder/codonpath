import pytest

from app.science.amino_acids import AMINO_ACIDS, Charge, Substitution, to_three_letter


def test_sickle_cell_substitution_changes_charge_polarity_and_hydropathy():
    change = Substitution(before=AMINO_ACIDS["E"], after=AMINO_ACIDS["V"])

    assert change.before.charge == Charge.NEGATIVE
    assert change.after.charge == Charge.NEUTRAL
    assert change.charge_changed
    assert change.polarity_changed
    assert change.hydropathy_change == 7.7  # -3.5 to 4.2 on the Kyte-Doolittle scale
    assert change.mass_change_da == pytest.approx(-29.98, abs=0.02)


def test_similar_amino_acids_show_little_change():
    change = Substitution(before=AMINO_ACIDS["I"], after=AMINO_ACIDS["L"])

    assert not change.charge_changed
    assert not change.polarity_changed
    assert change.mass_change_da == 0


def test_all_twenty_amino_acids_have_chemistry_values():
    assert len(AMINO_ACIDS) == 20
    for amino_acid in AMINO_ACIDS.values():
        assert -4.5 <= amino_acid.hydropathy <= 4.5
        assert 75 < amino_acid.mass_da < 205


@pytest.mark.parametrize(
    ("code", "expected"),
    [("E", "Glu"), ("glu", "Glu"), ("*", "Ter"), ("Ter", "Ter"), ("X", None), ("Foo", None)],
)
def test_to_three_letter(code: str, expected: str | None):
    assert to_three_letter(code) == expected
