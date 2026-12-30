"""Command-line data loader (phase 3).

Kept outside `app` so that a failed data load can never affect the running API. It will have one
file per source: hgnc, mane, uniprot, alphafold and clinvar.
"""
