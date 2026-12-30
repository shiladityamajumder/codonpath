# Codonpath: Product and Engineering Plan (v2)

**Status:** phase 1 built, waiting for review · **Updated:** 30 December 2026 · **Replaces:** plan v1 (`archive/PROJECT_PLAN_v1.md`, kept locally)

> **See what one DNA letter can change.** Search a human genetic variant and follow it from DNA to protein to 3D structure, using real, sourced data.

## How to use this plan

We build in phases, in order. A phase starts only when the one before it meets its "Done when" list. If we change a decision, we change it here first.

| Phase | Result | State |
|---|---|---|
| 0. Planning | This document agreed | Done |
| 1. Project structure | `backend/` and `frontend/` both run locally | Built, in review |
| 2. Database | Schema created by migrations | Not started |
| 3. Data loading | Real, checked data in PostgreSQL | Not started |
| 4. Backend API | All v1 endpoints working and documented | Not started |
| 5. Frontend | Complete, responsive, animated site | Not started |
| 6. Full testing | Tested end to end, fast and accessible | Not started |
| 7. Go live | Public site on our own domain | Not started |
| 8. Promote and grow | Real users and feedback | Not started |

---

# Part A: Product

## 1. The problem

Information about a genetic variant is spread across Ensembl, ClinVar, UniProt and AlphaFold. Each is excellent, but each is written for specialists, uses its own identifiers and shows one piece of the picture. A student who wants to know what `rs334` actually does has to open several sites and connect them alone.

## 2. Our answer

One search and one page that tells the whole story:

```text
DNA letter changes → codon changes → amino acid changes → chemistry changes
      → where it sits in the protein → what it looks like in 3D → what experts have reported
```

**What makes us different:** we explain and connect. We don't compete on having the most data.

## 3. Who it is for

| Priority | User | What they need |
|---|---|---|
| Primary | Biology, genetics and bioinformatics students, and their teachers | A clear visual explanation they can trust and share |
| Secondary | Researchers and developers | A fast lookup with sources, and a clean API |
| Also important | Recruiters and engineers reviewing the project | Visible quality within two minutes |

It is **not** for patients interpreting their own test results. Every variant page says so and points to a healthcare professional or genetic counsellor.

## 4. Version 1 scope

| Feature | What the user gets |
|---|---|
| Smart search | One box for gene, rsID, protein ID or protein change (`HBB E7V`), with suggestions |
| Variant page | The full story above, with an animated step-by-step view |
| Gene page | Gene summary, exon map, and a map of known variants along the protein |
| Protein page | Function, domains, properties, 3D structure |
| 3D viewer | Predicted structure, confidence colours, changed residue highlighted |
| Learn | Six short interactive explainers, based on our notebooks |
| Data and sources | Where every fact comes from, its version and its date |
| Public API docs | Developers can use the same data |

**Later, only if users ask:** saved lists and accounts, side-by-side comparison, classroom mode, population frequency charts, linked publications, more species.

**Not in v1:** user accounts, uploads of personal genome files, disease prediction, our own machine-learning scores, a mobile app. Leaving out accounts and uploads also means we hold no sensitive personal data.

## 5. Rules for trust

1. Every scientific value shows its source and version.
2. Clinical classifications are always shown as **ClinVar's**, with review status. We never create our own.
3. We separate what is *measured*, *predicted* and *calculated by us*.
4. If data is missing or sources disagree, we say so. We never fill a gap with a guess.
5. Chemistry differences are described, never presented as proof of harm.

## 6. How we will know it works

| Goal | Measure |
|---|---|
| Accurate | 100% of reference variants correct (section 15); every loaded release passes all checks |
| Fast | Loaded variant data returned by the API in under 200 ms (95th percentile) |
| Pleasant to use | Largest content visible in under 2.5 s on a mid-range phone |
| Useful | Share of searches that reach a result page; visitors who open a second page |
| Known | Visits from search engines, returning visitors, links from courses and blogs |

We set growth targets after the first month of real traffic, because we have no baseline yet.

---

# Part B: What changes from plan v1

| Topic | Plan v1 | Plan v2 | Why |
|---|---|---|---|
| Frontend | Plain HTML and JavaScript | Next.js and TypeScript | Better experience, server-rendered pages that search engines can read |
| Data | Fetched live only, no loading | Core data loaded into PostgreSQL, live lookup for the rest | Faster, dependable, searchable, checkable |
| Database | A cache of raw responses | A properly designed schema | We need search, relationships and data versions |
| Goal | Portfolio project | A product to promote, which is also a strong portfolio piece | New direction |

**Unchanged:** no diagnosis, no ML for show, and no Kafka, Airflow, Celery or microservices. One backend, one frontend and one database are enough for this product and easier to maintain.

## 7. What we do with the existing backend

It has a sound layout but fails on real data, and some infrastructure code is much larger than it needs to be.

| Existing part | Decision |
|---|---|
| Module layout, provider HTTP client, error codes, health checks, search classifier, amino-acid chemistry | **Keep**, then tidy |
| `logging.py` (1,406 lines), `middleware.py` (712), `datetime_utils.py` (412), `response.py` (402) | **Replace** with small modules built on standard libraries |
| `external_source_records` table and `init.sql` | **Replace** with the schema in Part D and Alembic migrations |
| 27 research notebooks | **Keep** in `research/`, and reuse for the Learn pages |

Known bugs, confirmed against live responses on 30 December 2026:

| Bug | Effect | Fix |
|---|---|---|
| Ensembl VEP is called without `uniprot`, `canonical`, `hgvs`, `mane` | No protein or structure for `rs334` | Request these fields |
| UniProt IDs arrive with a version (`P68871.216`) and are rejected | Same | Remove the version suffix before validation |
| `rs334` has three alternate alleles and the code takes the first | May explain the wrong mutation | Treat every allele as its own variant (section 11) |
| ClinVar now uses `germline_classification` | Clinical significance is always empty | Read the current field |
| The Jenkinsfile uses single quotes around Groovy variables | Image build and push would fail | Replace with GitHub Actions |

---

# Part C: Architecture

## 8. Overview

```text
 Browser
    │
 Next.js frontend  (pages, animation, 3D viewer, SEO)
    │  JSON over HTTPS, types generated from the API
 FastAPI backend   (validation, business rules, science engine)
    │                         │
 PostgreSQL (main store)      └── live lookup for rsIDs we have not loaded → Ensembl
 Redis (short-term cache)
    ▲
 Data loader (command-line tool, run once per data release)
    ▲
 HGNC · MANE · ClinVar · UniProt · AlphaFold DB
```

Two consequences of this design:

- **The site works when outside services are down.** Only live lookups and the 3D file download depend on them.
- **The loader is separate from the API.** A failed data load can never break the running site.

## 9. Technology

Versions are the current releases checked on 30 December 2026. We pin exact versions in lock files in phase 1.

| Area | Choice | Reason |
|---|---|---|
| Backend | Python 3.13, FastAPI 0.170, Pydantic 2.14 | Strong typing, automatic API docs |
| Database access | SQLAlchemy 2.1 (async), asyncpg, Alembic | Standard and reviewable migrations |
| Database | PostgreSQL 17 | Relationships, text search and JSON in one place |
| Cache | Redis 8 | Live lookups and rate limiting |
| Loader | Typer command line, psycopg 3 `COPY` | Fast bulk loading |
| Science | Biopython 1.89 plus our own small engine | Trusted base, our own explanation |
| Logs | structlog | Replaces 1,406 lines of custom code |
| Python tools | uv, Ruff, mypy, pytest | Fast and strict |
| Frontend | Next.js 16 (App Router), React 19, TypeScript | Server rendering and good SEO |
| Styling | Tailwind CSS 4 with our own design tokens | Consistent and quick to change |
| Animation | Motion | Smooth, and supports reduced motion |
| Data in browser | TanStack Query | Loading, caching and retries for interactive parts |
| 3D | Mol\*, loaded only when needed | Built for proteins and supports AlphaFold confidence colours |
| Charts | Our own SVG components with d3-scale | Small, accessible and fully styled by us |
| Frontend language | TypeScript 5.9 | The newest version our API type generator supports |
| Frontend tests | Vitest, Testing Library, Playwright | Unit to full browser |

## 10. Folder structure

```text
codonpath/
├── backend/
│   ├── app/
│   │   ├── main.py              # creates the app, nothing else
│   │   ├── core/                # settings, logging, errors, middleware
│   │   ├── db/                  # engine, session, base model
│   │   ├── modules/
│   │   │   ├── health/          # monitoring checks
│   │   │   ├── genes/           # router, service, repository, models, schemas
│   │   │   ├── variants/
│   │   │   ├── proteins/
│   │   │   ├── search/
│   │   │   └── sources/         # data versions and credits
│   │   ├── science/             # codons, translation, amino-acid chemistry
│   │   └── providers/           # Ensembl live lookup, shared HTTP client
│   ├── loader/                  # one file per data source, plus checks
│   ├── migrations/              # Alembic
│   ├── scripts/                 # exports the API description for the frontend
│   ├── tests/                   # unit, integration, api, reference
│   ├── pyproject.toml
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── app/                 # routes: /, /variant, /gene, /protein, /learn, /data
│   │   ├── features/            # variant-story, gene-map, structure-viewer, search
│   │   ├── components/          # shared buttons, cards, badges
│   │   ├── lib/                 # API client, generated types, helpers
│   │   └── styles/              # design tokens
│   ├── tests/
│   └── package.json
├── research/                    # the existing notebooks
├── scripts/dev.ps1              # starts everything with one command
├── .github/workflows/           # automated checks
├── docker-compose.yml           # PostgreSQL and Redis for local work
└── README.md
```

### Code rules that keep it easy to understand

| Layer | Does | Never does |
|---|---|---|
| Router | Reads the request, returns the response | Business rules or SQL |
| Service | Business rules | HTTP details or SQL |
| Repository | SQL queries | Business rules |
| Science | Pure calculations | Database or network access |

- Files stay under about 300 lines and functions do one thing.
- Names use plain biology terms, matching the database.
- Comments explain *why*, not *what*.
- No abstraction until there are two real uses for it.
- Every pull request passes formatting, linting, type checks and tests.

---

# Part D: Database

## 11. Design decisions

1. **One row per allele.** `rs334` covers three different DNA changes, so it is three variants. Identity is genome build + chromosome + position + reference + alternate. The rsID is a searchable label and not the key.
2. **GRCh38 only.** One genome build prevents coordinate mistakes. The build is stored and shown.
3. **One reference transcript per gene:** MANE Select, the transcript agreed by NCBI and Ensembl. MANE Plus Clinical is also stored where it exists. This settles most "which transcript?" ambiguity.
4. **Protein positions are mapped only when sequences match.** We draw a variant on a UniProt or AlphaFold protein only if the MANE protein sequence is identical to it. Otherwise the page explains why the 3D highlight is unavailable. This prevents a highlight on the wrong residue.
5. **Every row knows its data release**, so any value can be traced to a source file and date.

## 12. Tables

```text
data_release ──< (every loaded table)

gene ──< gene_alias
  └──< transcript ──< exon
          │   └── protein_link >── protein ──< protein_feature
          │                           └──< structure
          └──< variant_consequence >── variant ── clinvar_record ──< clinvar_condition
```

| Table | Main columns | Notes |
|---|---|---|
| `data_release` | source, version, file URL, checksum, loaded date, row count, status | One "current" release per source |
| `gene` | HGNC ID, symbol, name, Ensembl ID, NCBI ID, chromosome, start, end, strand | HGNC ID is the stable identity |
| `gene_alias` | gene, alias, kind (previous or alternative) | Lets old names still find the gene |
| `transcript` | gene, RefSeq and Ensembl IDs with versions, MANE status, coding start and end, coding sequence | |
| `exon` | transcript, number, start, end | Draws the gene map |
| `protein` | UniProt accession, name, function text, sequence, length, mass | |
| `protein_link` | transcript, protein, `sequence_identical` | Enforces decision 4 |
| `protein_feature` | protein, type, start, end, description, evidence | Domains, active sites, binding sites |
| `structure` | protein, model ID, version, file URLs, average confidence | Files stay at AlphaFold DB |
| `variant` | build, chromosome, position, ref, alt, type, rsID, ClinVar ID | Unique on the first five |
| `variant_consequence` | variant, transcript, consequence, HGVS c. and p., codons, amino acids, protein position | |
| `clinvar_record` | variant, kind (germline, somatic impact or oncogenicity), classification, review status, stars (0–4), last evaluated, submission count | |
| `clinvar_condition` | ClinVar record, condition name, condition ID | |

**Indexes, driven by real queries:** rsID; ClinVar ID; unique variant identity; gene + protein position (variant map); gene symbol and alias with trigram matching (autocomplete); gene + amino-acid change (`HBB E7V`).

**Expected size:** about 4.6 million variants. The source text for them is about 2 GB, so we plan for **5–10 GB** with indexes. This is an estimate until phase 3 measures it. It is comfortable for PostgreSQL but likely too big for free database plans.

---

# Part E: Real data and loading

## 13. Sources

Measured directly from the live sources on 30 December 2026.

| Source | Used for | Size found | Terms |
|---|---|---|---|
| HGNC | Official gene names and IDs | 45,633 genes, 19,302 protein-coding | CC0, credit recommended |
| MANE v1.5 | Reference transcripts, exons, protein sequences | 19,363 Select, 74 Plus Clinical | NCBI/EMBL-EBI: confirm the exact credit text |
| ClinVar | Variants, classifications, conditions | 4,650,023 variants on GRCh38 | NCBI: confirm the usage page in a browser |
| UniProt 2026_04 | Protein function, sequence, features | 20,429 reviewed human proteins | CC BY 4.0, credit required |
| AlphaFold DB v6 | Predicted structures and confidence | One lookup per protein | CC BY 4.0, credit required |
| Ensembl 116 | Live lookup of rsIDs we have not loaded | 55,000 requests per hour | No restrictions on use |

**Deliberately waiting:** gnomAD frequencies, until we have confirmed the terms, and AlphaMissense scores, because predicted scores are easily mistaken for a diagnosis.

**What the ClinVar file contains, and what it means for us** (file dated 28 December 2026, checksum verified):

| Finding | Consequence |
|---|---|
| 4,596,815 variants (99%) are described on a MANE transcript | The one-transcript-per-gene decision works |
| 4,296,175 (92%) are single-letter changes; about 2.58 million are amino-acid substitutions | The full variant story applies to more than half of the data |
| 2,399,729 (52%) are "Uncertain significance" | Explaining uncertainty well is a core feature, not an edge case |
| 3,307,633 (71%) come from a single submitter | Review stars must be easy to see |
| 243,198 have no germline classification | Germline, somatic and oncogenicity results are stored and shown separately |
| 1,753,296 (38%) have no rsID | Our own variant ID is necessary |
| Some names use an older transcript version, such as `NM_000492.3` | Positions are checked against the current version before use |

**Protein matching:** 17,586 of 19,294 MANE Select proteins (91%) are identical to the main UniProt sequence. The 3D highlight can work for those. For the other 9% we show the variant without a 3D highlight and explain why.

## 14. Loading process

```text
download → verify checksum → staging tables → clean → check → publish in one transaction → record release
```

- **Order:** HGNC → MANE → UniProt → AlphaFold details → ClinVar. Each step needs the one before.
- **Safe to repeat:** running the same release twice changes nothing.
- **All or nothing:** if a check fails, the site keeps the previous data.
- **Commands:** `loader run clinvar`, `loader run all`, `loader check`.
- **Development set:** a small set of genes that loads quickly, so nobody needs the full data to write code.
- **Refresh:** ClinVar monthly, the others when they publish a release. Run by hand first and scheduled once it has proved dependable.

## 15. How we prove the data is accurate

1. **Row counts** must match the source file, and a large drop from the last release stops the load.
2. **Reference allele check:** for coding single-letter variants, the reference base must match the transcript sequence, including genes on the reverse strand.
3. **Independent recalculation:** our science engine works out the amino-acid change and compares it with the one ClinVar states. Every disagreement is reported and reviewed, and is not shown as fact until resolved.
4. **Reference variants:** a fixed list checked by hand against the source websites and tested on every load.

Starting list, with values as they appear in the ClinVar file above. We confirm each by hand in phase 3.

| Variant | rsID | Our ID (GRCh38) | Tests |
|---|---|---|---|
| HBB p.Glu7Val | rs334 | `11-5227002-T-A` | Reverse strand, several alleles |
| HBB p.Glu7Ala | rs334 | `11-5227002-T-G` | Same rsID, different result (likely benign) |
| TP53 p.Arg175His | rs28934578 | `17-7675088-C-T` | Expert-reviewed |
| CFTR p.Phe508del | rs113993960 | `7-117559590-ATCT-A` | Deletion, forward strand, older transcript version |
| BRCA1 p.Gln1756fs | rs80357906 | `17-43057062-T-TG` | Duplication and frameshift |
| BRAF p.Val600Glu | rs113488022 | `7-140753336-A-T` | Germline and somatic must not be mixed |
| EGFR p.Leu858Arg | rs121434568 | `7-55191822-T-G` | "Drug response" classification |

We add synonymous, stop, splice and non-coding examples during phase 3.

---

# Part F: Backend

## 16. API v1

| Endpoint | Returns |
|---|---|
| `GET /api/v1/search?q=` | Ranked suggestions across genes, variants and proteins |
| `GET /api/v1/genes/{symbol}` | Summary, transcript, exons, linked protein |
| `GET /api/v1/genes/{symbol}/variants` | Filtered, paged variants |
| `GET /api/v1/genes/{symbol}/variant-map` | Compact points for the variant map |
| `GET /api/v1/variants/{id}` | One allele: location, consequence, chemistry, ClinVar, protein, structure |
| `GET /api/v1/rsids/{rsid}` | All alleles for that rsID |
| `GET /api/v1/proteins/{accession}` | Function, properties, features, structure |
| `GET /api/v1/sources` | Data versions, dates and credits |
| `GET /health/live`, `/health/ready` | Monitoring |

- Variant IDs look like `11-5227002-T-A` (chromosome, position, reference, alternate).
- Responses contain the data directly, plus a `sources` list. Errors follow the standard Problem Details format (RFC 9457) with a stable error code. This replaces the v1 wrapper because HTTP status codes already signal success.
- Long lists use cursor paging, which stays fast on large tables.
- An rsID we have not loaded is looked up live at Ensembl, cached, and labelled "live result". The same applies to missing alleles: Ensembl lists three for `rs334`, while ClinVar has two under that rsID.

## 17. Reliability and security

- Input is validated and length-limited, and SQL is always parameterised.
- Requests are rate-limited per client through Redis.
- Outside calls have time limits, limited retries and a pause after repeated failure.
- If Redis is down the site still works, only slower.
- Secrets live in environment variables and never in Git.
- Each request has an ID that appears in logs and error responses.
- Data responses carry cache headers tied to the data release.

---

# Part G: Frontend

## 18. Pages

| Route | Purpose |
|---|---|
| `/` | Explains the product in five seconds, search box, live `HBB` demo, featured variants |
| `/variant/[id]` | The full variant story |
| `/variant/rs…` | Goes straight to the variant if there is one allele, otherwise shows an allele picker |
| `/gene/[symbol]` | Gene summary, exon map, variant map |
| `/protein/[accession]` | Protein and 3D structure |
| `/learn/[topic]` | Interactive explainers |
| `/data` | Sources, versions, method and limits |
| `/about` | Story, disclaimer, contact |

## 19. The variant page, our signature experience

As the user scrolls, one connected animation carries the change forward:

1. **DNA:** the sequence appears and one letter flips.
2. **Codon:** three letters group together, `GAG → GTG`.
3. **Amino acid:** glutamate becomes valine, with charge, polarity and hydropathy compared side by side.
4. **Protein:** the view zooms out to the residue's place among the domains.
5. **3D:** the structure loads with the residue highlighted and confidence colours explained.
6. **Evidence:** ClinVar classification, review stars, conditions and source links.

A plain-language summary sits at the top, so nobody has to scroll to get the answer. It is built from fixed templates and real fields, not generated by AI, so it can't invent facts.

Not every variant is a simple substitution. Deletions, frameshifts, splice and non-coding variants each get their own honest version of the story, with steps that don't apply removed.

## 20. Design direction

- **Feel:** a modern science museum. Calm, precise, curious. No stock DNA spirals or glowing neon.
- **Colour:** neutral background with one brand colour. The four DNA letters and the amino-acid classes have fixed colours used everywhere, always with a letter or label so colour is never the only signal.
- **Type:** a clear sans-serif for reading and a monospace for sequences.
- **Light and dark themes** from the start.
- **Motion has a job:** it shows how one thing becomes another. It never delays reading, and it is replaced by simple fades for people who prefer reduced motion.
- **Mobile first:** designed at 375 px, then expanded. Wide sequences scroll inside their own area and never the whole page.

## 21. Quality bar

- Every screen has loading, empty, error and partial-data states.
- WCAG 2.2 AA: keyboard use, visible focus, screen-reader labels, sufficient contrast.
- The 3D viewer loads only when needed, so it doesn't slow the first view.
- Lighthouse scores of 90 or more on mobile for performance, accessibility and SEO.
- API types are generated from the backend, so a mismatch fails the build.

## 22. Search engines and sharing

- Pages are rendered on the server with clear titles, descriptions and structured data.
- Each variant and gene gets its own share image.
- We start by listing gene pages and well-reviewed variants in the sitemap. Submitting huge numbers of near-empty pages would hurt our ranking.

---

# Part H: Testing and release

## 23. Tests

| Level | Covers |
|---|---|
| Science unit tests | Codons, translation, both strands, chemistry, every variant type |
| Backend integration | Repositories against a real PostgreSQL, not mocks |
| API tests | Success, invalid input, not found, rate limit, source outage |
| Provider contract tests | Saved real responses, plus a scheduled live check that warns us when a source changes format |
| Reference variants | Section 15, on every data load |
| Frontend unit | Components and states |
| Browser tests | Search → variant → 3D on desktop and mobile sizes |
| Accessibility, speed, load | Automated checks before release |

The saved real responses matter most: the current bugs passed the old tests because the fake data was tidier than reality.

## 24. Going live

| Part | Plan |
|---|---|
| Frontend | Vercel. The free Hobby plan is for non-commercial use only, so we move to a paid plan if we earn money from the site |
| Backend, PostgreSQL, Redis | One small Linux server with Docker Compose and automatic HTTPS. Simple, predictable cost, and enough for launch |
| Checks | GitHub Actions run all tests on every pull request |
| Releases | Test environment first, then live, with a one-step return to the previous version |
| Monitoring | Uptime check, error tracking, basic server metrics |
| Backups | Daily. Scientific data can also be rebuilt from its sources |
| Analytics | Privacy-friendly, without personal data |

We compare hosting prices at the start of phase 7, because they change. We move to managed services when traffic justifies it. The containers make that a move, not a rewrite.

---

# Part I: Phases in detail

### Phase 1: Project structure
- Create the folder structure in section 10, then the Git repository (the owner makes the first commit).
- Move the notebooks to `research/` and the kept backend code to `backend/`.
- Set up Python and frontend tools, Docker Compose, automated checks.
- Replace the oversized infrastructure modules.

**Done when:** one command starts everything, `/health/ready` passes, the frontend shows a page using a real API response, and all checks pass.

**Result (30 December 2026):** built and tested locally. Two findings for later phases:
- `RS1` is a real gene shaped like an rsID, and 62 gene symbols are shaped like UniProt IDs. Search therefore returns every possible meaning, and phase 4 uses the database to choose.
- ESLint 9 is no longer supported, but the Next.js lint rules don't accept version 10 yet. Upgrade when they do.

### Phase 2: Database
- Write models and the first migration, then add indexes.
- Write the schema document and diagram in `docs/`.

**Done when:** migrations run cleanly up and down on an empty database, and integration tests prove the uniqueness and linking rules.

### Phase 3: Data loading
- Build one loader at a time in the order of section 14, development set first.
- Build the science engine and the accuracy checks.
- Load the full data.

**Done when:** all checks pass on the full data, every reference variant is correct, repeating a load changes nothing, and actual size and load time are recorded here.

### Phase 4: Backend API
- Genes → search → variants → proteins → sources → live lookup.
- Add caching, rate limits and API documentation.

**Done when:** all endpoints meet the speed target on full data, tests pass, and the reference variants are correct through the API.

### Phase 5: Frontend
1. Design tokens, core components, home page and search
2. Variant page without animation, correct and complete
3. Gene and protein pages
4. 3D viewer
5. Signature animation
6. Learn pages, data page, SEO and share images

**Done when:** every page works on phone and desktop in both themes and meets section 21.

### Phase 6: Full testing
- Browser, accessibility, speed, load and security checks.
- Ask someone with a genetics background to review the science.
- Watch five people from the target audience use it without help.

**Done when:** no serious issue is open and all five can explain what their variant changes.

### Phase 7: Go live
- Domain, hosting, HTTPS, monitoring and backups, then test a restore and a rollback.

**Done when:** the public site passes the browser tests and alerts reach us.

### Phase 8: Promote and grow
- Launch post with the sickle-cell story as the demo.
- Share with student, bioinformatics and developer communities, and offer it to teachers.
- Publish articles from the notebooks, each linking to a live page.
- Review searches that found nothing every week. They tell us what to build next.

---

# Part J: Risks and open decisions

## 25. Risks

| Risk | What we do |
|---|---|
| Someone treats the site as medical advice | Clear wording on every variant page, ClinVar attribution, no scores of our own |
| A source changes its format | Scheduled live check, checks before publishing, previous data stays in place |
| Wrong residue highlighted | Only map proteins with identical sequences |
| The database outgrows a small server | Measure real size in phase 3 before choosing hosting. If needed, launch with variants that have at least one review star |
| Animation makes the site slow | Correct static page first, animation second, speed limits checked automatically |
| Scope keeps growing | Anything outside section 4 waits until after launch |

## 26. Decisions for the owner

| # | Question | Recommendation | Needed by |
|---|---|---|---|
| 1 | Is the main audience students and teachers? | Going ahead with yes, unless the owner objects | Before phase 5 |
| 2 | Name | **Decided: Codonpath** (30 December 2026). VarLens already exists in the same field. The .com, .org and .app domains were unregistered that day. A trademark check is still needed | Buy the domain soon |
| 3 | Launch without accounts? | Going ahead with yes, unless the owner objects | Before phase 2 |
| 4 | Free, or paid later? | Free at launch. This affects the hosting plan | Before phase 7 |

## 27. Working agreement

- We finish and review one phase before starting the next.
- Claude writes and tests the code and prepares commits. The owner reviews and pushes.
- Each feature is done when it works on real data, is tested, handles errors, and is documented.
