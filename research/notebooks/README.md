# Codonpath — Pre-Backend Research Notebooks

This directory is the scientific/computational research phase completed **before** the production FastAPI implementation.

Every notebook contains a research question, objectives, executable analysis, interpretation, limitations, engineering implications, conclusions, and references.

Live public API calls are disabled by default with `RUN_LIVE = False`; enable them intentionally when validating current provider responses.

## Notebook order

### 00 — Reproducibility
- `00_reproducibility/00_research_environment_and_reproducibility.ipynb`

### 01 — Sequence foundations
- `01_sequences/01_fasta_and_sequence_objects.ipynb`
- `01_sequences/02_nucleotide_composition_and_entropy.ipynb`
- `01_sequences/03_gc_content_and_sliding_windows.ipynb`
- `01_sequences/04_kmer_analysis.ipynb`
- `01_sequences/05_complements_and_transcription.ipynb`
- `01_sequences/06_translation_and_genetic_code.ipynb`
- `01_sequences/07_open_reading_frames.ipynb`

### 02 — Variants
- `02_variants/08_genomic_coordinates_and_reference_assemblies.ipynb`
- `02_variants/09_variant_representation_and_normalization.ipynb`
- `02_variants/10_variant_to_codon_mapping.ipynb`
- `02_variants/11_codon_to_protein_consequence.ipynb`

### 03 — Proteins
- `03_proteins/12_protein_sequence_analysis.ipynb`
- `03_proteins/13_amino_acid_physicochemical_properties.ipynb`
- `03_proteins/14_protein_domains_and_feature_tracks.ipynb`

### 04 — Structures
- `04_structures/15_pdb_mmcif_structure_basics.ipynb`
- `04_structures/16_alphafold_structure_retrieval.ipynb`
- `04_structures/17_alphafold_confidence_plddt_pae.ipynb`

### 05 — External APIs
- `05_external_apis/18_ensembl_api_exploration.ipynb`
- `05_external_apis/19_ncbi_datasets_api_exploration.ipynb`
- `05_external_apis/20_uniprot_api_exploration.ipynb`
- `05_external_apis/21_clinvar_api_exploration.ipynb`
- `05_external_apis/22_cross_database_identifier_mapping.ipynb`

### 06 — Case studies
- `06_case_studies/23_hbb_rs334_case_study.ipynb`
- `06_case_studies/24_tp53_arg175his_case_study.ipynb`
- `06_case_studies/25_brca1_frameshift_case_study.ipynb`

### 07 — Synthesis
- `07_synthesis/26_codonpath_research_synthesis.ipynb`

## Setup

```bash
python -m venv .venv
# Windows
.venv\Scripts\activate
# macOS/Linux
source .venv/bin/activate
pip install -r requirements-notebooks.txt
jupyter lab
```

## Scientific boundary

Codonpath is educational/exploratory. It does not provide diagnosis, treatment guidance, or independent clinical classification.
