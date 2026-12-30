"""API shapes for proteins."""

from app.core.schemas import APIModel
from app.modules.proteins.models import ProteinFeature, Structure
from app.modules.sources.schemas import SourceRef


class FeatureInfo(APIModel):
    # UniProt's own word, for example "Domain" or "Binding site".
    kind: str
    # Empty when UniProt does not know where it starts or ends.
    start: int | None
    end: int | None
    description: str | None


class StructureInfo(APIModel):
    """A predicted model from AlphaFold, not an experiment."""

    model_id: str
    model_version: int
    model_url: str
    confidence_url: str | None
    aligned_error_url: str | None
    # From 0 to 100. Below 70 the shape should not be used to draw conclusions.
    mean_confidence: float
    start: int
    end: int


class PropertiesInfo(APIModel):
    """Calculated by us from the whole sequence, before any part is cut off or modified."""

    # The pH at which the protein has no net charge.
    isoelectric_point: float
    # Average Kyte-Doolittle value (GRAVY). Positive means that it avoids water overall.
    average_hydropathy: float
    # How often each amino acid occurs, by one-letter code.
    composition: dict[str, int]


class ProteinGene(APIModel):
    symbol: str
    name: str
    transcript_id: str
    # When false, variant positions may point to another residue of this protein.
    can_show_position: bool


class ProteinDetail(APIModel):
    accession: str
    entry_name: str
    name: str
    function: str | None
    sequence: str
    length: int
    mass_da: int
    # Empty for the few proteins with unusual residues, such as selenocysteine.
    properties: PropertiesInfo | None
    features: list[FeatureInfo]
    structure: StructureInfo | None
    genes: list[ProteinGene]
    sources: list[SourceRef]


def feature_info(row: ProteinFeature) -> FeatureInfo:
    return FeatureInfo(
        kind=row.kind,
        start=row.start_position,
        end=row.end_position,
        description=row.description,
    )


def structure_info(row: Structure) -> StructureInfo:
    return StructureInfo(
        model_id=row.model_id,
        model_version=row.model_version,
        model_url=row.model_url,
        confidence_url=row.confidence_url,
        aligned_error_url=row.aligned_error_url,
        mean_confidence=row.mean_confidence,
        start=row.start_position,
        end=row.end_position,
    )
