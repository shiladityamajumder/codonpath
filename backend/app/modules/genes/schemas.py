"""API shapes for genes."""

from app.core.schemas import APIModel
from app.modules.genes.models import AliasKind, ManeStatus
from app.modules.sources.schemas import SourceRef
from app.modules.variants.models import VariantKind
from app.modules.variants.schemas import ClinvarSummary, ProteinChangeCheck
from app.science.consequence import Consequence


class AliasInfo(APIModel):
    alias: str
    kind: AliasKind


class ExonInfo(APIModel):
    """Exon 1 is read first. `start` is always the lower position on the chromosome."""

    number: int
    start: int
    end: int


class GeneProtein(APIModel):
    accession: str
    name: str
    length: int
    # When false, variant positions may point to another residue of this protein.
    can_show_position: bool


class TranscriptInfo(APIModel):
    """A reference transcript (MANE). It has no position in a few genes, such as ABO."""

    refseq_id: str
    ensembl_id: str
    mane_status: ManeStatus
    chromosome: str | None
    start: int | None
    end: int | None
    strand: int | None
    coding_start: int | None
    coding_end: int | None
    # Amino acids in the protein. Empty for genes that do not make one.
    protein_length: int | None
    exons: list[ExonInfo]
    protein: GeneProtein | None


class GeneDetail(APIModel):
    symbol: str
    name: str
    hgnc_id: str
    ensembl_id: str | None
    ncbi_id: int | None
    # HGNC's own words, for example "protein-coding gene".
    locus_group: str
    cytogenetic_location: str | None
    genome_build: str = "GRCh38"
    aliases: list[AliasInfo]
    # The main reference transcript first.
    transcripts: list[TranscriptInfo]
    sources: list[SourceRef]


class GeneListItem(APIModel):
    symbol: str
    name: str
    start: int
    end: int
    # Of the main reference transcript.
    variant_count: int
    # Reported as pathogenic or likely pathogenic when inherited.
    pathogenic_count: int


class GenePage(APIModel):
    """The genes of one chromosome, in the order in which they lie on it."""

    genes: list[GeneListItem]
    total: int
    page: int
    page_count: int
    sources: list[SourceRef]


class GeneVariant(APIModel):
    id: str
    kind: VariantKind
    rsid: str | None
    hgvs_c: str | None
    hgvs_p: str | None
    consequence: Consequence
    protein_position: int | None
    protein_change_check: ProteinChangeCheck
    # ClinVar's answer for the inherited change.
    germline: ClinvarSummary | None


class GeneVariantPage(APIModel):
    """In the order of the protein. Variants outside the coding sequence come last."""

    variants: list[GeneVariant]
    # Send it back as `cursor` to get the next page. Empty on the last page.
    next_cursor: str | None
    sources: list[SourceRef]


class VariantMap(APIModel):
    """All variants of a gene, small enough to draw at once.

    Each point is `[position, consequence, classification, stars, count]`. The second and third
    numbers are places in the lists `consequences` and `classifications`, counted from 0.
    A classification or stars of -1 means that ClinVar has no answer for the inherited change.
    """

    protein_length: int | None
    consequences: list[str]
    classifications: list[str]
    points: list[tuple[int, int, int, int, int]]
    # These counts also include variants without a position in the protein.
    total: int
    by_consequence: dict[str, int]
    by_classification: dict[str, int]
    sources: list[SourceRef]
