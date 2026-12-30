"""Fixed facts about each source: its name, its website and its terms."""

from dataclasses import dataclass

from app.modules.sources.models import Source


@dataclass(frozen=True, slots=True)
class SourceInfo:
    name: str
    used_for: str
    website: str
    credit: str
    # Empty while we are still confirming the exact terms.
    license: str | None


CATALOG = {
    Source.HGNC: SourceInfo(
        name="HGNC",
        used_for="Official gene names and other names",
        website="https://www.genenames.org",
        credit="HUGO Gene Nomenclature Committee (HGNC), EMBL-EBI",
        license="CC0 1.0",
    ),
    Source.MANE: SourceInfo(
        name="MANE",
        used_for="Reference transcripts, exons and coding sequences",
        website="https://www.ncbi.nlm.nih.gov/refseq/MANE/",
        credit="MANE, a collaboration of NCBI and EMBL-EBI",
        license=None,
    ),
    Source.UNIPROT: SourceInfo(
        name="UniProt",
        used_for="Protein names, functions, sequences and features",
        website="https://www.uniprot.org",
        credit="The UniProt Consortium",
        license="CC BY 4.0",
    ),
    Source.ALPHAFOLD: SourceInfo(
        name="AlphaFold Protein Structure Database",
        used_for="Predicted 3D structures and their confidence",
        website="https://alphafold.ebi.ac.uk",
        credit="Google DeepMind and EMBL-EBI",
        license="CC BY 4.0",
    ),
    Source.CLINVAR: SourceInfo(
        name="ClinVar",
        used_for="Variants, their classifications and the conditions they are reported for",
        website="https://www.ncbi.nlm.nih.gov/clinvar/",
        credit="ClinVar, National Center for Biotechnology Information (NCBI)",
        license=None,
    ),
}

ENSEMBL = SourceInfo(
    name="Ensembl",
    used_for="Looking up rsIDs that ClinVar does not have",
    website="https://www.ensembl.org",
    credit="Ensembl, EMBL-EBI",
    license="No restrictions",
)
