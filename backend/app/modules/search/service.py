"""Finds what the user is looking for, and says so clearly when it does not exist."""

from collections.abc import Sequence
from dataclasses import dataclass, field

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, InvalidInputError
from app.modules.conditions.repository import find_top_genes
from app.modules.genes.models import Gene
from app.modules.genes.repository import find_gene
from app.modules.proteins.models import Protein
from app.modules.proteins.repository import find_protein
from app.modules.search import repository
from app.modules.search.changes import ChangeAnswer
from app.modules.search.dna_changes import find_dna_change
from app.modules.search.interpret import (
    interpret,
    is_change_without_gene,
    read_dna_change,
    read_protein_change,
)
from app.modules.search.protein_changes import find_protein_change
from app.modules.search.schemas import (
    IdentifierKind,
    Interpretation,
    SearchResult,
    Suggestion,
    SuggestionKind,
)
from app.modules.sources.service import Releases
from app.modules.variants.models import Condition, Variant
from app.modules.variants.repository import find_by_rsid, find_main_effects
from app.modules.variants.service import get_variant

_MOST_SUGGESTIONS = 10
_GENES, _CONDITIONS, _PROTEINS = 5, 5, 3
_GENES_NAMED = 3
_SHORTEST_WORDS = 3


@dataclass(slots=True)
class _Findings:
    interpretations: list[Interpretation] = field(default_factory=list)
    suggestions: list[Suggestion] = field(default_factory=list)
    message: str | None = None

    def add(self, *suggestions: Suggestion) -> None:
        known = {(item.kind, item.identifier) for item in self.suggestions}
        self.suggestions += [s for s in suggestions if (s.kind, s.identifier) not in known]


async def search(session: AsyncSession, releases: Releases, query: str) -> SearchResult:
    text = " ".join(query.split())
    if not any(letter.isalnum() for letter in text):
        raise InvalidInputError(
            "Try a gene (HBB), an rsID (rs334), a change (HBB E7V) or a disease (sickle cell).",
            code="unrecognised_search",
        )
    findings = _Findings()
    only_text = True
    for meaning in interpret(text):
        match meaning.kind:
            case IdentifierKind.GENE:
                await _add_gene(session, findings, meaning.identifier)
            case IdentifierKind.PROTEIN:
                await _add_protein(session, findings, meaning)
            case IdentifierKind.RSID:
                await _add_rsid(session, findings, meaning)
                only_text = False
            case IdentifierKind.VARIANT:
                await _add_variant(session, releases, findings, meaning)
                only_text = False
            case IdentifierKind.DNA_CHANGE:
                if dna_change := read_dna_change(text):
                    answer = await find_dna_change(session, releases, dna_change)
                    _add_change(findings, meaning.kind, answer)
                only_text = not findings.suggestions and findings.message is None
            case IdentifierKind.PROTEIN_CHANGE:
                if protein_change := read_protein_change(text):
                    answer = await find_protein_change(session, protein_change)
                    _add_change(findings, meaning.kind, answer)
                # "Factor V 5" and the like are shaped like a change, but are ordinary words.
                only_text = not findings.suggestions and findings.message is None
    if only_text:
        await _add_text_matches(session, findings, text)
    found = findings.suggestions[:_MOST_SUGGESTIONS]
    nothing = f"We found no gene, variant, protein or condition for “{text}”."
    return SearchResult(
        query=text,
        interpretations=findings.interpretations,
        suggestions=found,
        message=findings.message or (None if found else nothing),
    )


async def _add_gene(session: AsyncSession, findings: _Findings, name: str) -> None:
    if gene := await find_gene(session, name):
        note = f"{name} is an older name for {gene.symbol}." if _is_other_name(gene, name) else None
        findings.add(_suggest_gene(gene, note))
        findings.interpretations.append(
            Interpretation(kind=IdentifierKind.GENE, identifier=gene.symbol)
        )
    if len(name) < _SHORTEST_WORDS:
        return  # Someone who typed "BR" is still typing, and rarely means the alias BR.
    for other, alias in await repository.find_genes_by_alias(session, name):
        findings.add(_suggest_gene(other, f"{other.symbol} is also called {alias.alias}."))


def _is_other_name(gene: Gene, name: str) -> bool:
    return name.upper() not in (gene.symbol.upper(), gene.ensembl_id, gene.hgnc_id)


def _suggest_gene(gene: Gene, note: str | None = None) -> Suggestion:
    return Suggestion(
        kind=SuggestionKind.GENE,
        identifier=gene.symbol,
        title=gene.symbol,
        context=gene.name,
        note=note,
    )


async def _add_protein(session: AsyncSession, findings: _Findings, meaning: Interpretation) -> None:
    protein = await find_protein(session, meaning.identifier)
    if protein:
        findings.interpretations.append(meaning)
        findings.add(
            Suggestion(
                kind=SuggestionKind.PROTEIN,
                identifier=protein.accession,
                title=protein.name,
                context=f"{protein.length:,} amino acids",
            )
        )


async def _add_rsid(session: AsyncSession, findings: _Findings, meaning: Interpretation) -> None:
    # It may exist even if we don't have it. Asking Ensembl on every key press would be too slow.
    findings.interpretations.append(meaning)
    variants = await find_by_rsid(session, int(meaning.identifier[2:]))
    findings.add(*await _suggest_variants(session, list(variants)))
    if not variants:
        findings.add(
            Suggestion(
                kind=SuggestionKind.RSID,
                identifier=meaning.identifier,
                title=meaning.identifier,
                context=None,
                note="Not in our data. Open it to look it up at Ensembl.",
            )
        )


async def _suggest_variants(session: AsyncSession, variants: list[Variant]) -> list[Suggestion]:
    effects = await find_main_effects(session, [variant.id for variant in variants])
    suggestions = []
    for variant in variants:
        symbol, effect = effects.get(variant.id, (None, None))
        change = (effect.hgvs_p or effect.hgvs_c) if effect else None
        suggestions.append(
            Suggestion(
                kind=SuggestionKind.VARIANT,
                identifier=variant.public_id,
                title=f"{symbol} {change}" if symbol and change else variant.public_id,
                context=f"rs{variant.rsid}" if variant.rsid else None,
            )
        )
    return suggestions


async def _add_variant(
    session: AsyncSession, releases: Releases, findings: _Findings, meaning: Interpretation
) -> None:
    try:
        variant = await get_variant(session, releases, meaning.identifier)
    except AppError as error:
        findings.message = error.message
        return
    effect = variant.effects[0] if variant.effects else None
    change = (effect.hgvs_p or effect.hgvs_c) if effect else None
    findings.interpretations.append(Interpretation(kind=meaning.kind, identifier=variant.id))
    findings.add(
        Suggestion(
            kind=SuggestionKind.VARIANT,
            identifier=variant.id,
            title=f"{effect.gene_symbol} {change}" if effect and change else variant.id,
            context=variant.rsid,
            note=None if variant.clinvar_id else "Not in ClinVar. We calculated what it would do.",
        )
    )


def _add_change(findings: _Findings, kind: IdentifierKind, answer: ChangeAnswer | None) -> None:
    if answer is None:
        return
    findings.message = answer.message
    findings.add(*answer.suggestions)
    if answer.suggestions:
        findings.interpretations.append(
            Interpretation(kind=kind, identifier=answer.suggestions[0].title)
        )


async def _add_text_matches(session: AsyncSession, findings: _Findings, text: str) -> None:
    genes = await repository.find_genes_by_text(session, text, _GENES)
    conditions: Sequence[Condition] = []
    proteins: Sequence[Protein] = []
    if len(text) >= _SHORTEST_WORDS:
        conditions = await repository.find_conditions_by_text(session, text, _CONDITIONS)
        proteins = await repository.find_proteins_by_name(session, text, _PROTEINS)
        nothing_found = not (genes or conditions or proteins or findings.suggestions)
        if nothing_found and is_change_without_gene(text):
            example = "HBB E7V" if read_protein_change(f"HBB {text}") else "HBB c.20A>T"
            findings.message = (
                f"Many genes can have {text}. Write the name of the gene first, as in “{example}”."
            )
            return
        if nothing_found:
            await _add_similar_names(session, findings, text)
            return
    # A gene that merely mentions a disease in its name should not come before the disease.
    findings.add(*(_suggest_gene(gene) for gene in genes if _is_close(gene, text)))
    findings.add(*await _suggest_conditions(session, conditions))
    findings.add(*(_suggest_gene(gene) for gene in genes))
    findings.add(
        *(
            Suggestion(
                kind=SuggestionKind.PROTEIN,
                identifier=protein.accession,
                title=protein.name,
                context=f"{protein.length:,} amino acids",
            )
            for protein in proteins
        )
    )


async def _add_similar_names(session: AsyncSession, findings: _Findings, text: str) -> None:
    genes = await repository.find_similar_genes(session, text, _GENES)
    conditions = await repository.find_similar_conditions(session, text, _CONDITIONS)
    findings.add(*(_suggest_gene(gene) for gene in genes))
    findings.add(*await _suggest_conditions(session, conditions))
    if findings.suggestions:
        findings.message = f"Nothing is called “{text}”. These names are similar."


def _is_close(gene: Gene, text: str) -> bool:
    return gene.symbol.upper().startswith(text.upper()) or gene.name.lower() == text.lower()


async def _suggest_conditions(
    session: AsyncSession, conditions: Sequence[Condition]
) -> list[Suggestion]:
    genes = await find_top_genes(session, [condition.id for condition in conditions])
    return [
        Suggestion(
            kind=SuggestionKind.CONDITION,
            identifier=condition.medgen_id or condition.name,
            title=condition.name,
            context=_name_genes(genes.get(condition.id, [])),
        )
        for condition in conditions
    ]


def _name_genes(symbols: list[str]) -> str | None:
    if not symbols:
        return None
    text = "Variants reported in " + ", ".join(symbols[:_GENES_NAMED])
    others = len(symbols) - _GENES_NAMED
    return f"{text} and {others:,} more" if others > 0 else text
