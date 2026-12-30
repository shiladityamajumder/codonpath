import pytest

from app.modules.search.interpret import interpret, read_protein_change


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
        ("CFTR F508del", [("protein_change", "CFTR p.Phe508del")]),
        ("BRCA1 Gln1756fs", [("protein_change", "BRCA1 p.Gln1756fs")]),
    ],
)
def test_recognises_each_identifier(query: str, expected: list[tuple[str, str]]):
    found = interpret(query.strip())
    assert [(item.kind, item.identifier) for item in found] == expected


def test_gene_shaped_like_a_protein_accession_keeps_both_meanings():
    found = interpret("P2RY12")
    assert [item.kind for item in found] == ["protein", "gene"]


@pytest.mark.parametrize("query", ["??", "7HBB", "HBB X7V", "11-5227002-T-Q", "sickle cell"])
def test_other_text_has_no_exact_meaning(query: str):
    assert interpret(query) == []


def test_keeps_the_change_as_it_was_typed():
    change = read_protein_change("hbb e6v")

    assert change is not None
    assert (change.typed, change.name_at(7)) == ("e6v", "p.Glu7Val")
