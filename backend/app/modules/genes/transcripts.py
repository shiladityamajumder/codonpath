"""Prepares a stored transcript for calculations."""

from collections.abc import Sequence

from app.modules.genes.models import Exon, Transcript
from app.science.transcript import TranscriptModel


def to_model(transcript: Transcript, exons: Sequence[Exon]) -> TranscriptModel | None:
    """Empty for transcripts such as that of ABO, which have no place on the main chromosomes."""
    if transcript.chromosome is None or transcript.strand is None or not exons:
        return None
    return TranscriptModel(
        name=transcript.refseq_id,
        chromosome=transcript.chromosome,
        strand=transcript.strand,
        exons=tuple((exon.start_position, exon.end_position) for exon in exons),
        coding_start=transcript.coding_start,
        coding_end=transcript.coding_end,
        coding_sequence=transcript.coding_sequence,
    )
