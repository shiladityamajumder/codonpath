# Database

PostgreSQL 17. The tables are defined in `backend/app/modules/*/models.py` and changed only through
migrations in `backend/migrations`.

```mermaid
erDiagram
    data_release ||--o{ gene : "supplied"
    data_release ||--o{ variant : "supplied"
    gene ||--o{ gene_alias : "also called"
    gene ||--o{ transcript : "read as"
    transcript ||--o{ exon : "made of"
    transcript ||--o{ protein_link : "makes"
    protein ||--o{ protein_link : "made by"
    protein ||--o{ protein_feature : "has"
    protein ||--o{ structure : "predicted shape"
    variant ||--o{ variant_consequence : "causes"
    transcript ||--o{ variant_consequence : "in"
    variant ||--o{ clinvar_record : "reported as"
    clinvar_record ||--o{ clinvar_record_condition : "for"
    condition ||--o{ clinvar_record_condition : "named in"
    condition ||--o{ condition_gene : "reported in"
    gene ||--o{ condition_gene : "has reports for"
    gene ||--o| gene_variant_count : "has in total"
```

`transcript`, `protein`, `structure` and `clinvar_record` also link to `data_release`. Smaller tables,
such as `exon`, belong to the same release as their parent.

## Conventions

- Positions are on GRCh38, count from 1 and include both ends.
- `start_position` is always the smaller number, also for genes read on the reverse strand.
- Text values from a source keep that source's wording. Our own fixed lists use lower case.
- An empty value means "not known" or "does not apply". It never means zero.

## Rules, and the real data behind them

We measured the source files of 28 and 29 December 2026 before designing the tables.

| Rule | Reason |
|---|---|
| One row per DNA change | `rs334` is three different changes. Two of them are in ClinVar, with very different classifications |
| `public_id` is built by the database | It is the address of the page, so it must never disagree with the variant |
| Long alleles use a fingerprint in `public_id` | The longest allele has 9,983 letters. PostgreSQL cannot index more than about 2,700 |
| `rsid` is a 64-bit number | 355,901 rows have an rsID too large for 32 bits |
| `clinvar_id` may repeat | 2,428 ClinVar IDs have a position on both X and Y |
| `ref` and `alt` must differ, and use only A, C, G, T | 1,346 entries describe no change and 668 use ambiguous letters. We do not load them |
| Germline, somatic and oncogenicity are separate records | BRAF V600E has a different answer for each |
| `classification` is free text | ClinVar uses 104 different germline phrases, and adds new ones |
| `classification_group` is only for filters and colours | We never classify variants ourselves |
| `gene.ensembl_id` may repeat | HGNC gives one Ensembl ID to two genes in four cases |
| An alias may equal another gene's symbol | This happens 820 times, so search checks official symbols first |
| A transcript may have no position | 64 agreed transcripts, including ABO, are not on a main chromosome sequence |
| `protein_link.sequence_identical` | 9% of agreed transcripts differ from the main UniProt sequence, so a 3D highlight could be wrong |
| `recalculation_agrees` | A protein change we could not reproduce must not be shown as fact |
| `data_release.report` | Keeps what each load counted, skipped and could not confirm |
| `condition.name` has a search index | People search for a disease by part of its name |

## Measured size and speed

Tested on 30 December 2026 with 4,629,624 real ClinVar variants, on a development PC with
`random_page_cost=1.1`. The database used 2.7 GB.

| Query | Time |
|---|---|
| One variant by its ID | 4 ms |
| All changes for an rsID | 1 ms |
| A protein change, such as HBB E7V | 5 ms |
| A misspelled gene name | 2 ms |
| A disease by part of its name | 2 ms, or 14 ms when misspelled |
| All genes behind the most common condition | 830 ms when counted, so `condition_gene` keeps the counts |
| The most reported genes of every chromosome | 4 s when counted, so `gene_variant_count` keeps the counts. The whole Explore page takes about 50 ms |
| First page of variants in TTN, the gene with the most (41,426) | under 1 ms |
| Variant map for BRCA1 | 20 to 30 ms |
| Variant map for TTN, the slowest case | 80 to 150 ms |

Look up the transcript first and use its ID in the next query. Joining from the gene in one query
makes PostgreSQL read all 34,981 coding variants of TTN to show the first 50.

## How data gets in

`backend/loader` fills the tables. The API only reads them.

1. Download each file and compare it with the checksum its source publishes.
2. Read it into temporary tables.
3. Check it: row counts, the reference variants, and our own calculation against ClinVar's.
4. Publish everything in one transaction, or nothing.

ClinVar is too large for one transaction. Four processes build new copies of its seven tables in a
schema called `incoming`. When the checks pass, the copies replace the old tables in a moment. If a
load stops halfway, the live data is untouched, and the next load clears what was left.

A variant's internal `id` can change with each load. Use `public_id` in addresses and links. Genes,
transcripts and proteins keep theirs.

## What we leave out in version 1

- 20,811 ClinVar entries without exact letters, mostly large copy-number changes.
- 53 agreed transcripts without an HGNC gene.
- Effects of 3,135 mitochondrial variants. MANE has no mitochondrial transcripts, so we show the
  position and ClinVar's answer only.
- Genome builds other than GRCh38. Adding one later means a new column on `variant`.

## Changing the schema

```bash
cd backend
uv run alembic revision --autogenerate -m "describe the change"
# Read the generated file before you run it.
uv run alembic upgrade head
uv run pytest -m integration
```

A test fails if a model changes without a migration.
