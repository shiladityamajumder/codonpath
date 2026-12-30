"""Works out what kind of identifier the user typed.

This only looks at the shape of the text. Some text is ambiguous: P2RY12 is a gene, but it is also
shaped like a UniProt accession. We return every possible meaning, most specific first. The service
then looks up which of them exist.
"""

import re
from dataclasses import dataclass

from app.modules.search.schemas import IdentifierKind, Interpretation
from app.modules.variants.identifiers import find_variant_id
from app.science.amino_acids import to_three_letter

_RSID = re.compile(r"rs[1-9]\d{0,11}", re.IGNORECASE)
_ENSEMBL_GENE = re.compile(r"ENSG\d{11}", re.IGNORECASE)
# The official pattern from https://www.uniprot.org/help/accession_numbers
_UNIPROT = re.compile(r"[OPQ]\d[A-Z0-9]{3}\d|[A-NR-Z]\d(?:[A-Z][A-Z0-9]{2}\d){1,2}", re.IGNORECASE)
# Checked against all 45,633 HGNC symbols, which include HLA-A, C4B_2 and HOXA@.
_GENE_SYMBOL = re.compile(r"[A-Z][A-Z0-9_@-]{0,24}", re.IGNORECASE)
_GENE_SHAPED_LIKE_RSID = "RS1"  # The retinoschisin gene.
_PROTEIN_CHANGE = re.compile(
    r"(?P<gene>[A-Z][A-Z0-9_@-]{0,24})[\s:]+(?:p\.)?"
    r"(?P<typed>(?P<before>[A-Z]{3}|[A-Z])(?P<position>[1-9]\d{0,4})(?P<after>del|dup|fs|[A-Z]{3}|[A-Z*]))",
    re.IGNORECASE,
)


@dataclass(frozen=True, slots=True)
class ProteinChangeQuery:
    """`HBB E7V`, taken apart. Residues have three-letter codes."""

    gene: str
    before: str
    position: int
    after: str
    # The change as the user wrote it: E7V.
    typed: str

    def name_at(self, position: int) -> str:
        return f"p.{self.before}{position}{self.after}"


def interpret(text: str) -> list[Interpretation]:
    """Every possible meaning. Empty when the text can only be ordinary words."""
    return _exact_identifiers(text) or _protein_change(text) or _protein_or_gene(text)


def read_protein_change(text: str) -> ProteinChangeQuery | None:
    match = _PROTEIN_CHANGE.fullmatch(text)
    if not match:
        return None
    before = to_three_letter(match["before"])
    kind = match["after"].lower()
    after = kind if kind in ("del", "dup", "fs") else to_three_letter(kind)
    if before is None or after is None:
        return None
    return ProteinChangeQuery(
        match["gene"].upper(), before, int(match["position"]), after, match["typed"]
    )


def _exact_identifiers(text: str) -> list[Interpretation]:
    """Identifiers whose shape has one meaning (RS1 is the only exception)."""
    if _RSID.fullmatch(text):
        found = [Interpretation(kind=IdentifierKind.RSID, identifier=text.lower())]
        if text.upper() == _GENE_SHAPED_LIKE_RSID:
            found.append(Interpretation(kind=IdentifierKind.GENE, identifier=text.upper()))
        return found
    if variant_id := find_variant_id(text):
        return [Interpretation(kind=IdentifierKind.VARIANT, identifier=str(variant_id))]
    if _ENSEMBL_GENE.fullmatch(text):
        return [Interpretation(kind=IdentifierKind.GENE, identifier=text.upper())]
    return []


def _protein_change(text: str) -> list[Interpretation]:
    """`HBB E7V`, `HBB Glu7Val` and `HBB:p.Glu7Val` all become `HBB p.Glu7Val`."""
    change = read_protein_change(text)
    if change is None:
        return []
    identifier = f"{change.gene} {change.name_at(change.position)}"
    return [Interpretation(kind=IdentifierKind.PROTEIN_CHANGE, identifier=identifier)]


def _protein_or_gene(text: str) -> list[Interpretation]:
    found = []
    if _UNIPROT.fullmatch(text):
        found.append(Interpretation(kind=IdentifierKind.PROTEIN, identifier=text.upper()))
    if _GENE_SYMBOL.fullmatch(text):
        found.append(Interpretation(kind=IdentifierKind.GENE, identifier=text.upper()))
    return found
