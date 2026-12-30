import pytest

from app.core.errors import InvalidInputError
from app.modules.search.service import interpret


@pytest.mark.parametrize(
    ("query", "expected"),
    [
        ("rs334", [("rsid", "rs334")]),
        (" RS334 ", [("rsid", "rs334")]),
        ("hbb", [("gene", "HBB")]),
        ("HLA-A", [("gene", "HLA-A")]),
        ("C4B_2", [("gene", "C4B_2")]),
        ("RS1", [("rsid", "rs1"), ("gene", "RS1")]),
        ("ENSG00000244734", [("gene", "ENSG00000244734")]),
        ("11-5227002-T-A", [("variant", "11-5227002-T-A")]),
        ("chrX-100-a-ATG", [("variant", "X-100-A-ATG")]),
        ("HBB E7V", [("protein_change", "HBB p.Glu7Val")]),
        ("hbb glu7val", [("protein_change", "HBB p.Glu7Val")]),
        ("HBB:p.Glu7Val", [("protein_change", "HBB p.Glu7Val")]),
        ("BRCA1 Q1756*", [("protein_change", "BRCA1 p.Gln1756Ter")]),
    ],
)
def test_recognises_each_identifier(query: str, expected: list[tuple[str, str]]):
    found = interpret(query).interpretations
    assert [(item.kind, item.identifier) for item in found] == expected


def test_gene_shaped_like_a_protein_accession_keeps_both_meanings():
    found = interpret("P2RY12").interpretations
    assert [item.kind for item in found] == ["protein", "gene"]


@pytest.mark.parametrize("query", ["   ", "??", "7HBB", "HBB X7V", "11-5227002-T-Q", "a b c"])
def test_rejects_text_it_cannot_understand(query: str):
    with pytest.raises(InvalidInputError):
        interpret(query)
