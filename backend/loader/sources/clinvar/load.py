"""Runs the whole ClinVar load: cut, process in parallel, check, publish."""

import shutil
from collections import Counter
from concurrent.futures import ProcessPoolExecutor, as_completed

from loader import reference_variants, swap
from loader.database import Connection, connection_url, copy_rows
from loader.downloads import SourceFile
from loader.releases import Release, Report
from loader.sources.clinvar.files import Pieces, condition_rows, cut_into_pieces
from loader.sources.clinvar.pieces import PieceResult, process_piece

# Every table that is rebuilt, in an order where links always point to an earlier one.
_TABLES = (
    "variant",
    "variant_consequence",
    "clinvar_record",
    "condition",
    "clinvar_record_condition",
    "condition_gene",
    "gene_variant_count",
)
# Each process needs about 300 MB, and PostgreSQL does as much work as they do.
_PARALLEL_PIECES = 4
_LOWEST_AGREEMENT = 0.999


def load(release: Release, files: list[SourceFile], genes: tuple[str, ...] | None) -> Report:
    summary, vcf = (file.path for file in files)
    folder = summary.parent / "pieces"
    shutil.rmtree(folder, ignore_errors=True)
    try:
        pieces = cut_into_pieces(summary, vcf, folder, genes)
        return _load_pieces(release, pieces)
    finally:
        shutil.rmtree(folder, ignore_errors=True)


def _load_pieces(release: Release, pieces: Pieces) -> Report:
    url = connection_url(release.connection)
    swap.create_copies(release.connection, _TABLES)
    copy_rows(
        release.connection.cursor(),
        "incoming.condition",
        ["id", "name", "medgen_id", "mondo_id"],
        condition_rows(pieces),
    )
    total = _process_all(url, pieces, release.id)
    report = Report(loaded=total.loaded, skipped=pieces.skipped)
    report.skipped["repeated row"] += total.counts["repeated row"]
    _check_counts(report, pieces, total)
    report.checks["genes_with_conditions"] = _count_genes_per_condition(release.connection)
    report.checks["genes_with_variants"] = _count_variants_per_gene(release.connection)

    swap.add_indexes_and_links(release.connection, url, _TABLES)
    wrong = reference_variants.check(release.connection, schema="incoming")
    report.require("reference_variants_wrong", not wrong, wrong)
    with release.publish(report) as cursor:
        swap.swap_in(cursor, _TABLES)
        for table in ("variant", "condition"):
            cursor.execute(
                f"SELECT setval(pg_get_serial_sequence('{table}', 'id'),"  # noqa: S608 - fixed names
                f" (SELECT coalesce(max(id), 1) FROM {table}))"
            )
    return report


def _count_genes_per_condition(connection: Connection) -> int:
    return connection.execute(
        "INSERT INTO incoming.condition_gene"
        " (condition_id, gene_id, variant_count, pathogenic_count)"
        " SELECT condition_id, gene_id, count(DISTINCT variant_id),"
        " count(DISTINCT variant_id) FILTER"
        " (WHERE kind = 'germline' AND classification_group = 'pathogenic')"
        " FROM incoming.clinvar_record_condition"
        " JOIN incoming.clinvar_record USING (variant_id, kind)"
        " JOIN incoming.variant_consequence USING (variant_id)"
        " JOIN transcript ON transcript.id = transcript_id GROUP BY condition_id, gene_id"
    ).rowcount


def _count_variants_per_gene(connection: Connection) -> int:
    return connection.execute(
        "INSERT INTO incoming.gene_variant_count (gene_id, variant_count, pathogenic_count)"
        " SELECT gene_id, count(*), count(*) FILTER (WHERE classification_group = 'pathogenic')"
        " FROM transcript JOIN incoming.variant_consequence AS effect"
        " ON effect.transcript_id = transcript.id LEFT JOIN incoming.clinvar_record AS record"
        " ON record.variant_id = effect.variant_id AND record.kind = 'germline'"
        " WHERE mane_status = 'select' GROUP BY gene_id"
    ).rowcount


def _process_all(url: str, pieces: Pieces, release_id: int) -> PieceResult:
    total = PieceResult()
    # The largest pieces first, so that no process is left with a large one at the end.
    by_size = sorted(
        pieces.names, key=lambda name: -(pieces.folder / f"{name}.summary").stat().st_size
    )
    with ProcessPoolExecutor(_PARALLEL_PIECES) as pool:
        waiting = [pool.submit(process_piece, url, pieces, name, release_id) for name in by_size]
        for finished in as_completed(waiting):
            result = finished.result()
            total.loaded += result.loaded
            total.counts += result.counts
            total.disagreements += result.disagreements
    return total


def _check_counts(report: Report, pieces: Pieces, total: PieceResult) -> None:
    counts = total.counts
    report.require(
        "every_row_accounted_for",
        report.loaded + report.skipped.total() == pieces.rows,
        {"in_file": pieces.rows, "loaded": report.loaded, "skipped": report.skipped.total()},
    )
    report.require(
        "found_in_both_files",
        _share(counts, "also in the VCF file", "missing from the VCF file") > _LOWEST_AGREEMENT,
        {"both": counts["also in the VCF file"], "one": counts["missing from the VCF file"]},
    )
    for subject in ("DNA name", "protein change"):
        same, different = f"{subject} same", f"{subject} different"
        report.require(
            f"{subject.replace(' ', '_')}_recalculated",
            _share(counts, same, different) > _LOWEST_AGREEMENT,
            {"same": counts[same], "different": counts[different]},
        )
    report.checks["reference_letter_differs"] = counts["reference letter differs"]
    report.checks["older_transcript_version"] = counts["older transcript version"]
    report.checks["consequence_unknown"] = counts["consequence unknown"]
    report.checks["disagreements_to_review"] = sorted(total.disagreements)[:200]


def _share(counts: Counter[str], good: str, bad: str) -> float:
    total = counts[good] + counts[bad]
    return counts[good] / total if total else 1.0
