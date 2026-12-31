import pytest

from app.science.dna_name import DnaChangeKind, read_dna_name
from app.science.transcript import Location, TranscriptModel
from tests.unit.transcripts import FORWARD, HBB, REVERSE


@pytest.mark.parametrize(
    ("typed", "name", "old"),
    [
        ("c.1624G>T", "c.1624G>T", "G"),
        ("c. 1624 g->t", "c.1624G>T", "G"),
        ("c.1624G→T", "c.1624G>T", "G"),
        ("c.-78A>G", "c.-78A>G", "A"),
        ("c.*6C>G", "c.*6C>G", "C"),
        ("c.489+3A>G", "c.489+3A>G", "A"),
        ("c.-20-3A>G", "c.-20-3A>G", "A"),
        ("c.1521_1523delCTT", "c.1521_1523del", "CTT"),
        ("c.2235_2249del15", "c.2235_2249del", ""),
        ("c.5266dupC", "c.5266dup", "C"),
        ("c.30_31insgg", "c.30_31insGG", ""),
        ("c.2235_2249delinsAAT", "c.2235_2249delinsAAT", ""),
        ("c.76delAinsTT", "c.76delinsTT", "A"),
        ("c.76AT>TT", "c.76_77delinsTT", "AT"),
        ("c.76_77AT>TT", "c.76_77delinsTT", "AT"),
        ("c.1300-3_1300-2inv", "c.1300-3_1300-2inv", ""),
        ("c.52CAG[23]", "c.52CAG[23]", ""),
    ],
)
def test_reads_and_rewrites_names(typed: str, name: str, old: str):
    found = read_dna_name(typed)

    assert found is not None
    assert (str(found), found.old, found.has_prefix) == (name, old, True)


def test_notices_a_missing_prefix():
    found = read_dna_name("185delAG")

    assert found is not None
    assert (found.kind, found.has_prefix) == (DnaChangeKind.DELETION, False)


@pytest.mark.parametrize("text", ["c.20A>A", "c.0A>T", "c.20", "c.20A", "E7V", "c.20A>N", "20"])
def test_ignores_everything_else(text: str):
    assert read_dna_name(text) is None


@pytest.mark.parametrize("transcript", [FORWARD, REVERSE, HBB])
def test_every_place_can_be_found_again(transcript: TranscriptModel):
    for reading in range(transcript.exon_starts[0] - 5, transcript.exon_ends[-1] + 6):
        location = transcript.locate_reading(reading)
        assert transcript.find_reading(location) == reading


def test_introns_begin_only_at_the_edge_of_an_exon():
    # Exon 1 of this transcript has ten letters, and the intron after it has twenty.
    assert FORWARD.find_reading(Location(9, 20)) == 130
    assert FORWARD.find_reading(Location(9, 21)) is None
    assert FORWARD.find_reading(Location(8, 1)) is None
    assert FORWARD.find_reading(Location(10, 1)) is None
    assert FORWARD.find_reading(Location(0, -1)) is None
