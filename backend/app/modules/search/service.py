"""Works out what kind of identifier the user typed.

This only looks at the shape of the text. Some text is ambiguous: P2RY12 is a gene, but it is also
shaped like a UniProt accession. We return every possible meaning, most specific first. Phase 4
adds a database lookup that keeps only the ones that exist.
"""

import re

from app.core.errors import InvalidInputError
from app.modules.search.schemas import IdentifierKind, Interpretation, SearchResult
from app.science.amino_acids import to_three_letter

_RSID = re.compile(r"rs[1-9]\d{0,11}", re.IGNORECASE)
_VARIANT = re.compile(
    r"(?:chr)?([1-9]|1\d|2[0-2]|X|Y|MT)-([1-9]\d{0,8})-([ACGT]+)-([ACGT]+)", re.IGNORECASE
)
_ENSEMBL_GENE = re.compile(r"ENSG\d{11}", re.IGNORECASE)
# The official pattern from https://www.uniprot.org/help/accession_numbers
_UNIPROT = re.compile(r"[OPQ]\d[A-Z0-9]{3}\d|[A-NR-Z]\d(?:[A-Z][A-Z0-9]{2}\d){1,2}", re.IGNORECASE)
# Checked against all 45,633 HGNC symbols, which include HLA-A, C4B_2 and HOXA@.
_GENE_SYMBOL = re.compile(r"[A-Z][A-Z0-9_@-]{0,24}", re.IGNORECASE)
_GENE_SHAPED_LIKE_RSID = "RS1"  # The retinoschisin gene.
_PROTEIN_CHANGE = re.compile(
    r"(?P<gene>[A-Z][A-Z0-9_@-]{0,24})[\s:]+(?:p\.)?"
    r"(?P<before>[A-Z]{3}|[A-Z])(?P<position>[1-9]\d{0,4})(?P<after>[A-Z]{3}|[A-Z*])",
    re.IGNORECASE,
)


def interpret(query: str) -> SearchResult:
    text = query.strip()
    found = _exact_identifiers(text) or _protein_change(text) or _protein_or_gene(text)
    if not found:
        raise InvalidInputError(
            "Try a gene (HBB), an rsID (rs334), a protein (P68871) or a change (HBB E7V).",
            code="unrecognised_search",
        )
    return SearchResult(query=text, interpretations=found)


def _exact_identifiers(text: str) -> list[Interpretation]:
    """Identifiers whose shape has one meaning (RS1 is the only exception)."""
    if _RSID.fullmatch(text):
        found = [Interpretation(kind=IdentifierKind.RSID, identifier=text.lower())]
        if text.upper() == _GENE_SHAPED_LIKE_RSID:
            found.append(Interpretation(kind=IdentifierKind.GENE, identifier=text.upper()))
        return found
    if match := _VARIANT.fullmatch(text):
        identifier = "-".join(match.groups()).upper()
        return [Interpretation(kind=IdentifierKind.VARIANT, identifier=identifier)]
    if _ENSEMBL_GENE.fullmatch(text):
        return [Interpretation(kind=IdentifierKind.GENE, identifier=text.upper())]
    return []


def _protein_change(text: str) -> list[Interpretation]:
    """`HBB E7V`, `HBB Glu7Val` and `HBB:p.Glu7Val` all become `HBB p.Glu7Val`."""
    match = _PROTEIN_CHANGE.fullmatch(text)
    if not match:
        return []
    before = to_three_letter(match["before"])
    after = to_three_letter(match["after"])
    if before is None or after is None:
        return []
    identifier = f"{match['gene'].upper()} p.{before}{match['position']}{after}"
    return [Interpretation(kind=IdentifierKind.PROTEIN_CHANGE, identifier=identifier)]


def _protein_or_gene(text: str) -> list[Interpretation]:
    found = []
    if _UNIPROT.fullmatch(text):
        found.append(Interpretation(kind=IdentifierKind.PROTEIN, identifier=text.upper()))
    if _GENE_SYMBOL.fullmatch(text):
        found.append(Interpretation(kind=IdentifierKind.GENE, identifier=text.upper()))
    return found
