"""Processes one piece of ClinVar: calculate the effects and copy the rows into the database."""

from collections import Counter
from dataclasses import dataclass, field
from typing import Any

from app.db.types import CHROMOSOMES
from app.science.transcript import TranscriptModel
from loader.database import Connection, connect, copy_rows
from loader.sources.clinvar.effects import TranscriptIndex, find_effects
from loader.sources.clinvar.files import Pieces, read_summary_piece, read_vcf_piece
from loader.sources.clinvar.records import most_serious_term, read_name, read_records, variant_kind

# Every piece numbers its variants from its own starting point, so pieces never collide.
_IDS_PER_PIECE = 1_000_000
_EXAMPLES_KEPT = 20

type Row = tuple[Any, ...]


@dataclass(slots=True)
class PieceResult:
    loaded: int = 0
    counts: Counter[str] = field(default_factory=Counter)
    # Variants where our protein change differs from ClinVar's, for a person to look at.
    disagreements: list[str] = field(default_factory=list)


@dataclass(slots=True)
class _Tables:
    variants: list[Row] = field(default_factory=list)
    consequences: list[Row] = field(default_factory=list)
    records: list[Row] = field(default_factory=list)
    conditions: list[Row] = field(default_factory=list)


def process_piece(url: str, pieces: Pieces, name: str, release_id: int) -> PieceResult:
    """Runs in its own process, so it opens its own connection."""
    chromosome = CHROMOSOMES[int(name.split("-")[0])]
    first_id = pieces.names.index(name) * _IDS_PER_PIECE + 1
    with connect(url) as connection:
        ids, index = _read_transcripts(connection, chromosome)
        tables, result = _build_rows(pieces, name, first_id, release_id, ids, index)
        with connection.transaction(), connection.cursor() as cursor:
            copy_rows(
                cursor,
                "incoming.variant",
                [
                    *("id", "chromosome", "position", "ref", "alt"),
                    *("kind", "rsid", "clinvar_id", "release_id"),
                ],
                tables.variants,
            )
            copy_rows(
                cursor,
                "incoming.variant_consequence",
                [
                    *("variant_id", "transcript_id", "consequence", "hgvs_c", "hgvs_p"),
                    *("ref_codon", "alt_codon", "ref_amino_acid", "alt_amino_acid"),
                    *("protein_position", "recalculation_agrees"),
                ],
                tables.consequences,
            )
            copy_rows(
                cursor,
                "incoming.clinvar_record",
                [
                    *("variant_id", "kind", "classification", "classification_group"),
                    *("review_status", "stars", "submitter_count", "last_evaluated"),
                    "release_id",
                ],
                tables.records,
            )
            copy_rows(
                cursor,
                "incoming.clinvar_record_condition",
                ["variant_id", "kind", "condition_id"],
                tables.conditions,
            )
    return result


def _read_transcripts(
    connection: Connection, chromosome: str
) -> tuple[dict[str, int], TranscriptIndex]:
    rows = connection.execute(
        "SELECT id, refseq_id, strand, coding_start, coding_end, coding_sequence,"
        " array_agg(ARRAY[exon.start_position, exon.end_position] ORDER BY number)"
        " FROM transcript JOIN exon ON transcript_id = id WHERE chromosome = %s GROUP BY id",
        [chromosome],
    ).fetchall()
    models = [
        TranscriptModel(
            name=name,
            chromosome=chromosome,
            strand=strand,
            exons=tuple((low, high) for low, high in exons),
            coding_start=coding_start,
            coding_end=coding_end,
            coding_sequence=coding_sequence,
        )
        for _, name, strand, coding_start, coding_end, coding_sequence, exons in rows
    ]
    return {row[1]: row[0] for row in rows}, TranscriptIndex(models)


def _build_rows(
    pieces: Pieces,
    name: str,
    first_id: int,
    release_id: int,
    transcript_ids: dict[str, int],
    index: TranscriptIndex,
) -> tuple[_Tables, PieceResult]:
    tables, result = _Tables(), PieceResult()
    from_vcf = read_vcf_piece(pieces, name)
    seen = set()
    rows = sorted(read_summary_piece(pieces, name), key=lambda row: int(row["PositionVCF"]))
    for row in rows:
        chromosome, position = row["Chromosome"], int(row["PositionVCF"])
        ref, alt = row["ReferenceAlleleVCF"], row["AlternateAlleleVCF"]
        if (position, ref, alt) in seen:
            result.counts["repeated row"] += 1
            continue
        seen.add((position, ref, alt))
        variant_id = first_id + len(tables.variants)
        rsid = int(row["RS# (dbSNP)"])
        tables.variants.append(
            (
                *(variant_id, chromosome, position, ref, alt, variant_kind(row["Type"]).value),
                *(rsid if rsid > 0 else None, int(row["VariationID"]), release_id),
            )
        )
        in_vcf = row["VariationID"] in from_vcf
        result.counts["also in the VCF file" if in_vcf else "missing from the VCF file"] += 1
        terms, conditions = from_vcf.get(row["VariationID"], ("", {}))

        published = read_name(row["Name"])
        for finding in find_effects(
            index.find(position, position + len(ref) - 1, published),
            position,
            ref,
            alt,
            published,
            most_serious_term(terms),
            result.counts,
        ):
            effect = finding.effect
            tables.consequences.append(
                (
                    *(variant_id, transcript_ids[finding.transcript], finding.consequence.value),
                    *(effect.hgvs_c, effect.hgvs_p, effect.ref_codon, effect.alt_codon),
                    *(effect.ref_amino_acid, effect.alt_amino_acid, effect.protein_position),
                    finding.agrees,
                )
            )
            if finding.agrees is False and len(result.disagreements) < _EXAMPLES_KEPT:
                result.disagreements.append(f"{row['VariationID']}: {row['Name'][:150]}")

        for record in read_records(row):
            tables.records.append(
                (
                    *(variant_id, record.kind.value, record.classification, record.group.value),
                    *(record.review_status, record.stars, record.submitter_count),
                    *(record.last_evaluated, release_id),
                )
            )
            for number in conditions.get(record.kind.value, ()):
                tables.conditions.append((variant_id, record.kind.value, number))
    result.loaded = len(tables.variants)
    return tables, result
