"""MANE: for each gene, the transcript that NCBI and Ensembl agree to use."""

import gzip
from collections.abc import Iterator
from dataclasses import dataclass, field, replace
from pathlib import Path

import httpx2 as httpx

from app.db.types import CHROMOSOMES
from app.science.genetic_code import STOP, translate_coding_sequence
from app.science.transcript import TranscriptModel
from loader.database import copy_rows, stage
from loader.downloads import SourceFile, fetch
from loader.releases import Candidate, Release, Report

_FOLDER_URL = "https://ftp.ncbi.nlm.nih.gov/refseq/MANE/MANE_human/current/"
_FILES = ("summary.txt", "refseq_genomic.gff", "refseq_rna.fna", "refseq_protein.faa")
_STATUSES = {"MANE Select": "select", "MANE Plus Clinical": "plus_clinical"}
# Genes that shift the reading frame on purpose, or whose published protein differs slightly.
_MOST_UNEXPLAINED_PROTEINS = 10

type Span = tuple[int, int]


@dataclass(frozen=True, slots=True)
class TranscriptRecord:
    hgnc_id: str
    mane_status: str
    refseq_id: str
    ensembl_id: str
    refseq_protein_id: str | None
    ensembl_protein_id: str | None
    model: TranscriptModel | None = None

    @property
    def has_position(self) -> bool:
        """False for genes such as ABO, whose transcript is not on a main chromosome sequence."""
        return self.model is not None and self.model.chromosome in CHROMOSOMES


@dataclass(slots=True)
class _Placement:
    chromosome: str
    strand: int
    exons: list[Span] = field(default_factory=list)
    coding: list[Span] = field(default_factory=list)


def find(client: httpx.Client, folder: Path) -> tuple[Candidate, list[SourceFile]]:
    versions = client.get(_FOLDER_URL + "README_versions.txt").raise_for_status().text
    version = dict(line.split("\t") for line in versions.splitlines() if "\t" in line)[
        "MANE Version"
    ].strip()
    listing = client.get(_FOLDER_URL + "md5checksums.txt").raise_for_status().text
    checksums = {name: checksum for checksum, name in map(str.split, listing.splitlines())}
    names = [f"MANE.GRCh38.v{version}.{name}.gz" for name in _FILES]
    files = [fetch(client, _FOLDER_URL + name, folder, checksums[name]) for name in names]
    summary = files[0]
    return Candidate("mane", version, summary.url, summary.checksum, summary.released_on), files


def read_transcripts(files: list[Path], report: Report) -> Iterator[TranscriptRecord]:
    summary, positions, rna, proteins = files
    placements = _read_placements(positions)
    sequences = read_fasta(rna)
    published = read_fasta(proteins)
    unexplained = []
    for record in _read_summary(summary, report):
        placement = placements.get(record.refseq_id)
        if placement is None:
            yield record
            continue
        model = _build_model(record, placement, sequences[record.refseq_id])
        if model.coding_sequence and record.refseq_protein_id:
            expected = published[record.refseq_protein_id] + STOP
            if translate_coding_sequence(model.coding_sequence) != expected:
                unexplained.append(record.refseq_id)
        yield replace(record, model=model)
    report.require(
        "proteins_that_differ_from_the_published_sequence",
        len(unexplained) <= _MOST_UNEXPLAINED_PROTEINS,
        unexplained,
    )


def _read_summary(path: Path, report: Report) -> Iterator[TranscriptRecord]:
    with gzip.open(path, "rt", encoding="utf-8") as file:
        header = file.readline().lstrip("#").rstrip("\n").split("\t")
        for line in file:
            row = dict(zip(header, line.rstrip("\n").split("\t"), strict=True))
            if not row["HGNC_ID"]:
                report.skipped["no official gene"] += 1
                continue
            yield TranscriptRecord(
                hgnc_id=row["HGNC_ID"],
                mane_status=_STATUSES[row["MANE_status"]],
                refseq_id=row["RefSeq_nuc"],
                ensembl_id=row["Ensembl_nuc"],
                refseq_protein_id=row["RefSeq_prot"] or None,
                ensembl_protein_id=row["Ensembl_prot"] or None,
            )


def _read_placements(path: Path) -> dict[str, _Placement]:
    """Exon and coding positions. The file lists both in reading direction."""
    placements: dict[str, _Placement] = {}
    with gzip.open(path, "rt", encoding="utf-8") as file:
        for line in file:
            if line.startswith("#"):
                continue
            sequence, _, kind, low, high, _, strand, _, attributes = line.split("\t")
            if kind not in ("exon", "CDS"):
                continue
            transcript = attributes.split("Parent=rna-", 1)[1].split(";", 1)[0].strip()
            placement = placements.setdefault(
                transcript, _Placement(sequence.removeprefix("chr"), 1 if strand == "+" else -1)
            )
            spans = placement.exons if kind == "exon" else placement.coding
            spans.append((int(low), int(high)))
    return placements


def _build_model(record: TranscriptRecord, placement: _Placement, rna: str) -> TranscriptModel:
    model = TranscriptModel(
        name=record.refseq_id,
        chromosome=placement.chromosome,
        strand=placement.strand,
        exons=tuple(placement.exons),
    )
    if not placement.coding:
        return model
    pieces = []
    for low, high in placement.coding:
        first, last = sorted((model.locate(low).base, model.locate(high).base))
        pieces.append(rna[first : last + 1])
    return replace(
        model,
        coding_start=min(low for low, _ in placement.coding),
        coding_end=max(high for _, high in placement.coding),
        coding_sequence="".join(pieces),
    )


def read_fasta(path: Path) -> dict[str, str]:
    sequences: dict[str, list[str]] = {}
    current: list[str] = []
    with gzip.open(path, "rt", encoding="ascii") as file:
        for line in file:
            if line.startswith(">"):
                current = sequences.setdefault(line[1:].split(maxsplit=1)[0], [])
            else:
                current.append(line.strip())
    return {name: "".join(lines) for name, lines in sequences.items()}


def load(release: Release, files: list[SourceFile]) -> Report:
    report = Report()
    records = list(read_transcripts([file.path for file in files], report))
    with release.publish(report) as cursor:
        gene_ids = dict(cursor.execute("SELECT hgnc_id, id FROM gene").fetchall())
        known = [record for record in records if record.hgnc_id in gene_ids]
        report.skipped["gene not in HGNC"] += len(records) - len(known)
        report.loaded = len(known)
        report.checks["without_position"] = sum(not record.has_position for record in known)
        stage(
            cursor,
            "staged_transcript",
            {
                "gene_id": "integer",
                "mane_status": "text",
                "refseq_id": "text",
                "ensembl_id": "text",
                "refseq_protein_id": "text",
                "ensembl_protein_id": "text",
                "chromosome": "text",
                "start_position": "integer",
                "end_position": "integer",
                "strand": "smallint",
                "coding_start": "integer",
                "coding_end": "integer",
                "coding_sequence": "text",
            },
            (
                (
                    gene_ids[record.hgnc_id],
                    record.mane_status,
                    record.refseq_id,
                    record.ensembl_id,
                    record.refseq_protein_id,
                    record.ensembl_protein_id,
                    *_position_columns(record),
                )
                for record in known
            ),
        )
        cursor.execute(
            "DELETE FROM transcript WHERE refseq_id NOT IN"
            " (SELECT refseq_id FROM staged_transcript)"
        )
        report.checks["transcripts_removed"] = cursor.rowcount
        cursor.execute(
            "INSERT INTO transcript (gene_id, mane_status, refseq_id, ensembl_id,"
            " refseq_protein_id, ensembl_protein_id, chromosome, start_position, end_position,"
            " strand, coding_start, coding_end, coding_sequence, release_id)"
            " SELECT *, %s FROM staged_transcript"
            " ON CONFLICT (refseq_id) DO UPDATE SET gene_id = excluded.gene_id,"
            " mane_status = excluded.mane_status, ensembl_id = excluded.ensembl_id,"
            " refseq_protein_id = excluded.refseq_protein_id,"
            " ensembl_protein_id = excluded.ensembl_protein_id,"
            " chromosome = excluded.chromosome, start_position = excluded.start_position,"
            " end_position = excluded.end_position, strand = excluded.strand,"
            " coding_start = excluded.coding_start, coding_end = excluded.coding_end,"
            " coding_sequence = excluded.coding_sequence, release_id = excluded.release_id",
            [release.id],
        )
        transcript_ids = dict(cursor.execute("SELECT refseq_id, id FROM transcript").fetchall())
        cursor.execute("DELETE FROM exon")
        report.checks["exons"] = copy_rows(
            cursor,
            "exon",
            ["transcript_id", "number", "start_position", "end_position"],
            (
                (transcript_ids[record.refseq_id], number, low, high)
                for record in known
                if record.model and record.has_position
                for number, (low, high) in enumerate(record.model.exons, start=1)
            ),
        )
    return report


def _position_columns(record: TranscriptRecord) -> tuple[str | int | None, ...]:
    model = record.model
    if model is None or not record.has_position:
        return (*(None,) * 6, model.coding_sequence if model else None)
    return (
        model.chromosome,
        min(low for low, _ in model.exons),
        max(high for _, high in model.exons),
        model.strand,
        model.coding_start,
        model.coding_end,
        model.coding_sequence,
    )
