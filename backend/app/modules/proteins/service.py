"""Proteins, their properties and predicted shapes."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFoundError
from app.modules.proteins import repository
from app.modules.proteins.schemas import (
    PropertiesInfo,
    ProteinDetail,
    ProteinGene,
    feature_info,
    structure_info,
)
from app.modules.sources.models import Source
from app.modules.sources.service import Releases
from app.science.protein_properties import calculate_properties


async def get_protein(session: AsyncSession, releases: Releases, accession: str) -> ProteinDetail:
    protein = await repository.find_protein(session, accession)
    if protein is None:
        raise NotFoundError(
            f"There is no reviewed human protein {accession} in UniProt.", code="protein_not_found"
        )
    features = await repository.find_features(session, protein.id)
    genes = await repository.find_genes(session, protein.id)
    structure = await repository.find_structure(session, protein.id)
    properties = calculate_properties(protein.sequence)
    return ProteinDetail(
        accession=protein.accession,
        entry_name=protein.entry_name,
        name=protein.name,
        function=protein.function_text,
        sequence=protein.sequence,
        length=protein.length,
        mass_da=protein.mass_da,
        properties=PropertiesInfo.model_validate(properties) if properties else None,
        features=[feature_info(row) for row in features],
        structure=structure_info(structure) if structure else None,
        genes=[
            ProteinGene(
                symbol=gene.symbol,
                name=gene.name,
                transcript_id=transcript.refseq_id,
                can_show_position=identical,
            )
            for gene, transcript, identical in genes
        ],
        sources=releases.refs(Source.UNIPROT, Source.ALPHAFOLD, Source.MANE, Source.HGNC),
    )
