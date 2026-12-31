import pytest

from app.modules.search.interpret import interpret, is_change_without_gene, read_protein_change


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


@pytest.mark.parametrize("query", ["??", "7HBB", "HBB B7V", "11-5227002-T-Q", "sickle cell"])
def test_other_text_has_no_exact_meaning(query: str):
    assert interpret(query) == []


def test_keeps_the_change_as_it_was_typed():
    change = read_protein_change("hbb e6v")

    assert change is not None
    assert (change.typed, change.name_at(7)) == ("e6v", "p.Glu7Val")


@pytest.mark.parametrize(
    ("query", "name"),
    [
        # An early stop.
        ("CFTR G542X", "CFTR p.Gly542Ter"),
        ("cftr g542x", "CFTR p.Gly542Ter"),
        ("CFTR Gly542X", "CFTR p.Gly542Ter"),
        ("CFTR G542Stop", "CFTR p.Gly542Ter"),
        ("CFTR p.(Gly542Ter)", "CFTR p.Gly542Ter"),
        ("CFTR:p.G542*", "CFTR p.Gly542Ter"),
        ("CFTR-G542X", "CFTR p.Gly542Ter"),
        ("G542X CFTR", "CFTR p.Gly542Ter"),
        ("CFTR G542X mutation", "CFTR p.Gly542Ter"),
        # A lost amino acid.
        ("CFTR ΔF508", "CFTR p.Phe508del"),
        ("CFTR ∆F508", "CFTR p.Phe508del"),
        ("CFTR deltaF508", "CFTR p.Phe508del"),
        ("CFTR delta F508", "CFTR p.Phe508del"),
        ("CFTR delF508", "CFTR p.Phe508del"),
        ("CFTR dF508", "CFTR p.Phe508del"),
        ("CFTR F508Δ", "CFTR p.Phe508del"),
        ("EGFR E746_A750del", "EGFR p.Glu746_Ala750del"),
        ("EGFR Glu746-Ala750del", "EGFR p.Glu746_Ala750del"),
        # A shifted frame.
        ("BRCA1 Q1756fsX74", "BRCA1 p.Gln1756fs"),
        ("BRCA1 Q1756Pfs*74", "BRCA1 p.Gln1756fs"),
        ("BRCA1 Gln1756ProfsTer74", "BRCA1 p.Gln1756fs"),
        # The same amino acid, and a lost stop.
        ("HBB G57=", "HBB p.Gly57="),
        ("HBB Gly57Gly", "HBB p.Gly57="),
        ("HBB X148Q", "HBB p.Ter148Gln"),
        # Aspartate looks like the d in dF508, and this gene has a hyphen.
        ("HBB D80N", "HBB p.Asp80Asn"),
        ("HLA-A A24T", "HLA-A p.Ala24Thr"),
        ("HLA-A-A24T", "HLA-A p.Ala24Thr"),
    ],
)
def test_understands_older_ways_to_write_a_change(query: str, name: str):
    change = read_protein_change(query)

    assert change is not None
    assert f"{change.gene} {change.name_at(change.position)}" == name


def test_both_ends_of_a_part_move_with_older_numbering():
    change = read_protein_change("EGFR E746_A750del")

    assert change is not None
    assert change.name_at(747) == "p.Glu747_Ala751del"


@pytest.mark.parametrize("query", ["EGFR A750_E746del", "EGFR E746_A750V", "CFTR c.1624G>T"])
def test_does_not_guess_a_change(query: str):
    assert read_protein_change(query) is None


def test_knows_when_only_the_gene_is_missing():
    assert is_change_without_gene("G542X")
    assert is_change_without_gene("ΔF508")
    assert not is_change_without_gene("sickle cell")
    assert not is_change_without_gene("CFTR G542X")
