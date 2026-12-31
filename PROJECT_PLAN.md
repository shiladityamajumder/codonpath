# Codonpath: Product and Engineering Plan (v2)

**Status:** phases 1 to 5 built, now growing the content (Part K) · **Updated:** 31 December 2026 · **Replaces:** plan v1

> **See what one DNA letter can change.** Search a human genetic variant and follow it from DNA to protein to 3D structure, using real, sourced data.

## How to use this plan

We build in phases, in order. A phase starts only when the one before it meets its "Done when" list. If we change a decision, we change it here first.

| Phase | Result | State |
|---|---|---|
| 0. Planning | This document agreed | Done |
| 1. Project structure | `backend/` and `frontend/` both run locally | Done |
| 2. Database | Schema created by migrations | Done |
| 3. Data loading | Real, checked data in PostgreSQL | Done |
| 4. Backend API | All v1 endpoints working and documented | Done |
| 5. Frontend | Complete, responsive, animated site, in steps D0 to D8 | Built, except D0 and the last checks |
| G. Grow the content | More than variants: DNA itself, games, tools, more evidence, other species (Part K) | G1 built, the others planned |
| 6. Full testing | Tested end to end, fast and accessible | Not started |
| 7. Go live | Public site on our own domain | On hold: the owner wants more content first |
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
| Smart search | One box for gene, rsID, protein ID, protein change (`HBB E7V`), DNA name (`HBB c.20A>T`) or disease name, with suggestions |
| Variant page | The full story above, with an animated step-by-step view |
| Present mode | The variant page in full screen, one step at a time, for teaching |
| Gene page | Gene summary, exon map, and a map of known variants along the protein |
| Protein page | Function, domains, properties, 3D structure |
| 3D viewer | Predicted structure, confidence colours, changed residue highlighted |
| Learn | Six short interactive explainers, based on our notebooks |
| Data and sources | Where every fact comes from, its version and its date |
| Public API docs | Developers can use the same data |

**Added on 31 December 2026:** the site is no longer limited to variants. Part K lists what comes next, including comparison, population frequency and more species. Saved lists and accounts still wait until users ask.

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
│   │   │   ├── explore/         # topics and chromosomes, for people without a search term
│   │   │   ├── sitemap/         # which pages search engines should read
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
│   │   ├── app/                 # routes: /, /variant, /gene, /protein, /explore, /learn, /data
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

1. **One row per allele.** `rs334` covers three different DNA changes, so it is three variants. Identity is chromosome + position + reference + alternate. The rsID is a searchable label and not the key.
2. **GRCh38 only.** One genome build prevents coordinate mistakes. The build is shown on every page.
3. **One reference transcript per gene:** MANE Select, the transcript agreed by NCBI and Ensembl. MANE Plus Clinical is also stored where it exists. This settles most "which transcript?" ambiguity.
4. **Protein positions are mapped only when sequences match.** We draw a variant on a UniProt or AlphaFold protein only if the MANE protein sequence is identical to it. Otherwise the page explains why the 3D highlight is unavailable. This prevents a highlight on the wrong residue.
5. **Every row knows its data release**, so any value can be traced to a source file and date.

## 12. Tables

The full design, with the reason for each rule, is in [docs/DATABASE.md](docs/DATABASE.md).

| Table | Holds |
|---|---|
| `data_release` | Which version of each source is loaded, with its file, checksum and date |
| `gene`, `gene_alias` | Official genes and their other names |
| `transcript`, `exon` | The agreed reference version of each gene, and its parts |
| `protein`, `protein_feature`, `structure` | UniProt proteins, their domains and sites, and AlphaFold models |
| `protein_link` | Which protein a transcript makes, and whether the sequences are identical |
| `variant` | One row per DNA change |
| `variant_consequence` | What the change does to the transcript and the protein |
| `clinvar_record`, `clinvar_record_condition`, `condition` | ClinVar's answers and the conditions they are about |

Changes from the first draft of this plan, made after measuring the real files:

- No genome build column, because every row is GRCh38.
- Genes have no position of their own. The transcript has it, and a few transcripts have none.
- Conditions have their own table, because the same names repeat millions of times.
- `HBB E7V` needs no separate index. The gene and position index already narrows it to a few rows.

**Size:** 2.7 GB with everything loaded. ClinVar is 2.5 GB of that.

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

**Protein matching:** 17,582 of the 19,314 protein-coding transcripts we loaded (91%) make exactly the main UniProt sequence. The 3D highlight can work for those. For the other 9% we show the variant without a 3D highlight and explain why.

## 14. Loading process

```text
download → verify checksum → staging tables → clean → check → publish in one transaction → record release
```

- **Order:** HGNC → MANE → UniProt → AlphaFold details → ClinVar. Each step needs the one before.
- **Safe to repeat:** running the same release twice changes nothing.
- **All or nothing:** if a check fails, the site keeps the previous data.
- **Commands:** `loader run clinvar`, `loader run all`, `loader status`, `loader check`.
- **Fast:** ClinVar is cut into pieces that four processes load side by side, into separate tables that replace the old ones at the end. The site keeps working during a load.
- **Development set:** `loader run all --sample` loads all genes, but only the variants and structures of six well-known ones. The ClinVar part then takes 45 seconds.
- **Refresh:** ClinVar monthly, the others when they publish a release. Run by hand first and scheduled once it has proved dependable.

## 15. How we prove the data is accurate

1. **Row counts** must match the source file, and a large drop from the last release stops the load.
2. **Reference allele check:** for coding single-letter variants, the reference base must match the transcript sequence, including genes on the reverse strand.
3. **Independent recalculation:** our science engine works out the amino-acid change and compares it with the one ClinVar states. We compare the resulting protein, not the text, because one result can have several names. A disagreement is marked, so the site can say it is not confirmed.
4. **Reference variants:** 13 variants, confirmed with the live Ensembl and ClinVar services on 30 December 2026. A load that gets one of them wrong is not published. The list is in `backend/loader/reference_variants.py`.

| Variant | Our ID (GRCh38) | Tests |
|---|---|---|
| HBB p.Glu7Val | `11-5227002-T-A` | Reverse strand, several alleles for one rsID |
| HBB p.Glu7Ala | `11-5227002-T-G` | Same rsID, different answer |
| HBB p.Glu27Ter | `11-5226943-C-A` | Early stop |
| HBB p.Gly57= | `11-5226721-G-A` | No protein change, benign |
| HBB p.Arg31= | `11-5226931-T-G` | No protein change, yet likely pathogenic |
| HBB c.92+1G>A | `11-5226929-C-T` | Splice site |
| HBB c.93-21G>A | `11-5226820-C-T` | Deep in an intron, yet pathogenic |
| HBB c.-78A>G | `11-5227099-T-C` | Before the gene starts |
| TP53 p.Arg175His | `17-7675088-C-T` | Expert-reviewed |
| CFTR p.Phe508del | `7-117559590-ATCT-A` | Deletion, older transcript version |
| BRCA1 p.Gln1756fs | `17-43057062-T-TG` | Duplication and frameshift |
| BRAF p.Val600Glu | `7-140753336-A-T` | Germline and somatic must not be mixed |
| EGFR p.Leu858Arg | `7-55191822-T-G` | "Drug response" classification |

---

# Part F: Backend

## 16. API v1

| Endpoint | Returns |
|---|---|
| `GET /api/v1/search?q=` | Exact matches and suggestions across genes, variants, proteins and conditions |
| `GET /api/v1/explore` | Well-known conditions by topic, and the chromosomes with their most reported genes |
| `GET /api/v1/genes?chromosome=` | All genes of a chromosome, in order, 100 per page |
| `GET /api/v1/genes/{symbol}` | Summary, transcripts, exons, linked protein |
| `GET /api/v1/genes/{symbol}/variants` | Filtered, paged variants |
| `GET /api/v1/genes/{symbol}/variant-map` | Compact points for the variant map |
| `GET /api/v1/variants/{id}` | One change: its effect, the letters around it, chemistry, protein, structure, ClinVar |
| `GET /api/v1/rsids/{rsid}` | All changes for that rsID, with those only Ensembl knows |
| `GET /api/v1/proteins/{accession}` | Function, properties, features, structure |
| `GET /api/v1/conditions?letter=` | All conditions from A to Z, 100 per page |
| `GET /api/v1/conditions/{key}` | A disease, and the genes with variants reported for it |
| `GET /api/v1/sitemap/{kind}` | The genes, conditions or variants worth listing in the sitemap |
| `GET /api/v1/sources` | Data versions, dates, credits and what we left out |
| `GET /health/live`, `/health/ready` | Monitoring |

- Variant IDs look like `11-5227002-T-A` (chromosome, position, reference, alternate).
- Responses contain the data directly, plus a `sources` list. Errors follow the standard Problem Details format (RFC 9457) with a stable error code. This replaces the v1 wrapper because HTTP status codes already signal success.
- Long lists use cursor paging, which stays fast on large tables.
- **Search explains itself.** `HBB A7V` answers "Position 7 of HBB is glutamate (Glu), not alanine (Ala)".
- **Older numbering works.** `HBB E6V` finds `p.Glu7Val`, and `F5 R506Q` finds `p.Arg534Gln`. UniProt tells us which part of each protein is cut off.
- **Changes that ClinVar does not have** are calculated by us and labelled so, but only inside coding sequences, where we can check that the original letters are really there.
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
| `/condition/[key]` | A disease or trait, and the genes with variants reported for it |
| `/protein/[accession]` | Protein and 3D structure |
| `/explore` | Diseases by topic, a map of the chromosomes, and the way to the full lists |
| `/explore/conditions/[letter]` | Every condition that starts with a letter |
| `/explore/chromosomes/[name]` | Every gene on a chromosome |
| `/learn` | The list of guides |
| `/learn/…` | One page for each guide |
| `/data` | Sources, versions, method and limits |
| `/about` | Story, disclaimer, contact |

## 19. The variant page, our signature experience

One connected drawing carries the change forward. People step through it at their own pace. It begins when they reach it, but its steps never depend on scrolling. In Present mode it fills the screen, one step at a time.

1. **DNA:** the sequence appears and one letter flips.
2. **Codon:** three letters group together, `GAG → GTG`.
3. **Amino acid:** glutamate becomes valine, with charge, polarity and hydropathy compared side by side.
4. **Protein:** the view zooms out to the residue's place among the domains.
5. **3D:** the structure loads with the residue highlighted and confidence colours explained.
6. **Evidence:** ClinVar classification, review stars, conditions and source links.

A plain-language summary sits at the top, so nobody has to scroll to get the answer. It is built from fixed templates and real fields, not generated by AI, so it can't invent facts.

Not every variant is a simple substitution. Deletions, frameshifts, splice and non-coding variants each get their own honest version of the story, with steps that don't apply removed.

## 20. Design direction

**Decided on 30 December 2026: the "Path" direction.** One grey line shows the normal gene and one crimson line shows the variant. They run together until the change, then split.

**Colours and style, chosen by the owner on 30 December 2026.** They replace the first idea of a magenta line and two themes. The style follows the owner's portfolio: Geist type, large tight headlines, thin black lines, and headings on the left with content on the right.

| Colour | Share of a page | Used for |
|---|---|---|
| Off-white | about 65% | Background and breathing space |
| Black and grey | about 25% | Type and dark sections |
| Crimson | about 7% | The brand, main actions, and the letter that changed |
| Teal | about 3% | Scientific labels only: positions, codon numbers, notes in drawings |

- **Crimson never means "harmful".** ClinVar's answers are shown in black, with their exact words and stars.
- **Evidence stands outside the path.** ClinVar's answer is never part of the drawing. Lines that join again do not mean "harmless", and the page says so.
- **Colour is never the only signal.** Letters and labels say the same thing.
- **One theme.** The black sections are part of the design. A second, dark theme would undo the balance above.
- **Motion makes the site feel alive, and never gets in the way:** it shows how one thing becomes another, and brings in each part as people reach it. The answer at the top of a page is there at once. Anything that plays by itself for more than a few seconds has a pause button. Motion is off for people who prefer it reduced.
- **Mobile first:** no page is wider than the screen at 360 px.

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
| Backend, PostgreSQL, Redis | One small Linux server with Docker Compose and automatic HTTPS: DigitalOcean, 4 GB, about $29 a month with weekly backups (recommended, not decided yet) |
| Checks | GitHub Actions run all tests on every pull request |
| Releases | Test environment first, then live, with a one-step return to the previous version |
| Monitoring | Uptime check, error tracking, basic server metrics |
| Backups | Daily. Scientific data can also be rebuilt from its sources |
| Analytics | Privacy-friendly, without personal data |

We move to managed services when traffic justifies it. The containers make that a move, not a rewrite.

**Hosting prices, compared on 31 December 2026.** Per month, before tax, for the API, database and cache. Prices change, so look again before paying.

| Choice | Price | For and against |
|---|---|---|
| **DigitalOcean, 4 GB** (recommended) | $24, or $28.80 with weekly backups | Fixed price, available now, also in Bangalore. We look after the server ourselves |
| DigitalOcean, 8 GB | $48, or $57.60 with weekly backups | More room. We can move up later |
| Hetzner, 8 GB (CX33) | €8.99 | By far the cheapest, but sold out on this day. Its other plans with 4 or 8 GB were too |
| Render, managed | About $82: API $25, database $55, storage $1.50, before the cache | Less work, but almost three times the price. Prices from other websites |
| Railway, managed | About $40 for 4 GB of memory, plus processor time | The bill depends on use. Memory price from Railway's own page |
| Neon, database only | About $77 if a 4 GB database never sleeps, plus storage | Cheaper when it can sleep, but then the first visitor waits. Prices from other websites |

- **Why 4 GB should be enough:** on the development computer, PostgreSQL uses 0.2 to 0.9 GB, one API process about 0.1 GB and Redis under 0.1 GB. The database takes 2.7 GB of the 80 GB disk. A full ClinVar load needs over 1 GB more for a few minutes. Test this on the server before launch.
- **Region:** choose the one nearest to most visitors. On Vercel, set the functions to the same area, or every page crosses an ocean to reach the API.
- **Vercel's free plan** stops at 100 GB of transfer, a million requests or four hours of processor time a month, and then waits for up to 30 days. The Pro plan costs $20 a month.

**Settings for the live server:**

| Setting | Where | Value |
|---|---|---|
| `WEBSITE_KEY` | API and website | The same secret in both, from `openssl rand -hex 32` |
| `FORWARDED_ALLOW_IPS` | API | The address of the HTTPS proxy. Never `*` while others can reach the API directly |
| `WEB_CONCURRENCY` | API | 2 server processes |
| `BUILD_ID` | API | The Git commit. Without it, each process makes up its own |
| `CORS_ORIGINS` | API | The public website address |
| `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_URL` | Website | The public addresses, set before the build |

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

**Result (30 December 2026):** 14 tables, tested with every usable ClinVar variant. Lessons for later phases:
- Phase 3: loading in one worker is slow, mostly because PostgreSQL checks millions of links one by one. Load in parallel, and add the links to `variant_consequence` after its data.
- Phase 4: look up the transcript first, then its variants. In one combined query, the first page for the largest gene took 144 ms instead of 0.3 ms.
- Phase 7: set `random_page_cost=1.1` on the live server too.

### Phase 3: Data loading
- Build one loader at a time in the order of section 14, development set first.
- Build the science engine and the accuracy checks.
- Load the full data.

**Done when:** all checks pass on the full data, every reference variant is correct, repeating a load changes nothing, and actual size and load time are recorded here.

**Result (30 December 2026):** all five sources are loaded, and all 13 reference variants are correct.

| Source | Loaded | Left out | Time |
|---|---|---|---|
| HGNC | 45,633 genes | None | 12 s |
| MANE | 19,384 transcripts | 53 without an HGNC gene | 18 s |
| UniProt | 20,429 proteins | None | 22 s |
| AlphaFold | 18,853 structures | 276: no model, or a model of another sequence | 5 s, after a longer first lookup |
| ClinVar | 4,629,624 variants | 22,827, mostly without exact letters | 5 to 9 minutes |

- **Accuracy:** our own protein calculation matches ClinVar for 3,686,949 changes and differs for 62. In a sample of 183,438 variants, our kind of change matches one of ClinVar's terms in 99.8%.
- **Repeatable:** two full ClinVar loads gave identical tables.
- **Size:** 2.7 GB.
- **For phase 4:** 33,520 variants have no effect on a MANE transcript, and 243,407 have no ClinVar classification. The API must handle both. Listing the genes behind the most common condition takes 0.8 s, so that result needs caching or its own table.

### Phase 4: Backend API
- Genes → search → variants → proteins → sources → live lookup.
- Calculate protein properties with Biopython: mass, charge point (pI), water preference (GRAVY) and composition.
- Add caching, rate limits and API documentation.

**Done when:** all endpoints meet the speed target on full data, tests pass, and the reference variants are correct through the API.

**Result (30 December 2026):** ten endpoints, tested on the full data. All 13 reference variants are correct through the API, and 4,738 requests for randomly chosen records gave no errors.

| Load on one server process | 95% of answers within |
|---|---|
| 3 requests at a time | 22 to 38 ms, depending on the endpoint |
| 20 requests at a time, without a pause | 183 to 481 ms |

The target is 200 ms. For later phases:
- Phase 5: conditions have an address of their own (`/conditions/C0002895`), but no page is planned yet. Decide this in step D2.
- Phase 7: run two or more server processes. Set `BUILD_ID` to the Git commit, so that browsers fetch new answers after a release.
- Phase 7: the limit of 300 requests per minute counts by visitor address. Behind a proxy, the API must be told to trust the proxy's visitor address (`FORWARDED_ALLOW_IPS`). The website's own server has had a limit of its own since 31 December 2026: 3,000 per minute, with a secret key.

### Phase 5: Frontend

D0 and D1 can start during phase 4. The others need the API. Each step ends with a review.

| Step | Result | Accepted when |
|---|---|---|
| D0. Test the idea | Clickable prototype, shown to five students or teachers | Four of five can explain the change |
| D1. Foundations (built) | Colours, type, layout, buttons, page states | Contrast and touch sizes pass |
| D2. Search (built) | Suggestions, results page, search in the header | The sample searches work by keyboard and touch |
| D3. Variant page, no motion (built) | Answer, path, evidence, sources | All reference variants match the sources |
| D4. Steps and Present mode (built) | Path animation, full-screen mode | Works by keyboard and with reduced motion |
| D5. Gene page (built) | Variant map, filters, exons | TTN, the largest gene, stays smooth |
| D6. Protein and 3D (built) | Feature view first, 3D second | The right residue is marked, and the page is complete without 3D |
| D7. Home, Learn, Sources, sharing | Guides, sources page, share images | A genetics reader has checked the guides |
| D8. Final check | Browser, accessibility, speed and user tests | Section 21 is met |

**Built on 30 December 2026:** D1 to D5, and from D7 the home and sources pages. The home page starts with the real HBB gene, in which visitors can change any letter. Checked with real data: 95 random pages at phone size, and an automatic accessibility check of 13 pages.

**D6, built on 31 December 2026:** the variant page shows the change in the protein in words and in 3D, and the protein page can mark any part that UniProt lists.

- The drawing uses Mol\* 5.14. Its code is about 840 KB compressed and is downloaded only when a visitor gets near the drawing.
- The visitor's browser gets the shape straight from AlphaFold. This works from our pages, so we don't host the files.
- Colours show AlphaFold's confidence in four steps of teal and grey, and crimson marks the change. We don't use AlphaFold's own blue and orange, which would clash with the brand.
- Before marking a place, the page checks that the shape has the expected amino acid there. Of 24 random variants, 22 were marked on the right one and 2 had no matching shape.
- The drawing shows the usual protein. The page says that it doesn't show how the change alters the shape.

**Search names, added on 31 December 2026:** search now also reads the older ways to write a protein change: early stops (`CFTR G542X`, `G542Stop`), lost amino acids (`CFTR ΔF508`, `EGFR E746_A750del`), long frameshift names (`BRCA1 Q1756Pfs*74`) and unchanged amino acids (`HBB G57G`). If the gene is missing, it asks for it. None of the 45,633 gene symbols is mistaken for a change.

It also reads DNA names, with a gene (`CFTR c.1624G>T`, `BRCA1 c.68_69delAG`, `HBB c.92+1G>A`) or a transcript (`NM_000492.4:c.1624G>T`). Each letter is checked against the gene, and changes that ClinVar doesn't have are calculated where possible. Of 1,499 random real names, 1,498 led to the right variant.

- Names without `c.`, such as `BRCA1 185delAG`, get a warning instead of an answer: older papers count from another letter.
- 73 genes have extra transcripts for clinical use, on which variants have other names. Both searches check all of them, so `MUTYH Y179C` is found and labelled. For a transcript we don't have, we say so and don't guess.

**Guides, built on 31 December 2026:** six guides under `/learn`, each on a different way in which a change can act. The Learn page and the home page list them, and each variant page links to its guide.

| Guide | Shows | Visitors can |
|---|---|---|
| `/learn/sickle-cell` | One letter swapped (HBB) | Take the oxygen away, choose what the parents have |
| `/learn/cystic-fibrosis` | One amino acid lost (CFTR) | See where the channel goes, with and without medicine |
| `/learn/brca1` | The reading shifts (BRCA1) | Take out one, two or three letters, compare risks |
| `/learn/milk` | A letter outside the gene (LCT) | Choose an age and the number of copies |
| `/learn/silent-changes` | No change in the protein, and the exception (LMNA) | Change random letters of HBB |
| `/learn/uncertain-results` | How variants are judged | Compare ClinVar's real answers for BRCA1 |

- Every guide lists its sources and the day we compared it with them. A genetics reader has not checked them yet.
- We don't use the common figure that 68% of people digest milk sugar badly. The study behind it was retracted in 2025.
- The contact between two sickle hemoglobins was measured in the experimental structure 2HBS: Val6 of one touches Phe85 and Leu88 of the next.
- If the API is down, the guides explain the main steps in words.
- The home page now lets visitors switch between five conditions, because one example made the site look like it was only about sickle cell disease.
- Parts of a page that arrive late no longer take part in the page-change animation (`components/late.tsx`). Two late parts could cancel each other.

**Explore, built on 31 December 2026:** `/explore` is for visitors who don't know yet what to search for. The header, the footer and the home page link to it.

- **Topics:** 50 well-known conditions in nine groups. The choice and the short descriptions are ours, in `backend/app/modules/explore/topics.py`. We compared those of the diseases with MedlinePlus Genetics. The gene and the link come from the data, and a condition that ClinVar drops disappears by itself.
- **Chromosomes:** drawn to scale, and lighter where more genes begin. Each shows the eight genes with the most variants reported as pathogenic, and where they lie.
- **Full lists:** 22,717 conditions by first letter, and the genes of each chromosome in order. A gene without a place, such as ABO, is not in these lists.
- The loader now counts the variants of each gene once (`gene_variant_count`). Counting them for all genes takes about 4 seconds.
- Search now names the genes with the most pathogenic variants first. By all reports, ALS type 1 listed DCTN1 before SOD1.

**Share images and sitemap, built on 31 December 2026:**

- Every page has a picture for chats and social networks. Variants show their real codons in our two-line drawing, genes their exons to scale. The code is in `frontend/src/features/share`.
- A share image never shows ClinVar's answer. Chats keep an image for a long time, and the answer can change.
- `/robots.txt` names four sitemaps with 46,558 addresses: 62 fixed pages, 18,808 genes with variants, 4,369 conditions with at least 10 pathogenic variants, and the 23,319 variants that experts have reviewed (three or four stars).
- Every page names its main address, so `/gene/hbb` and `/gene/HBB?condition=…` count as one page.
- The public address comes from `NEXT_PUBLIC_SITE_URL`. **It must be set before the build that goes live**, or shared links point to localhost.

**Motion, built on 31 December 2026:**

- The gene on the home page plays three real changes once: one without an effect, an early stop, and sickle cell. It has a pause button, and stops when the visitor picks something.
- Below it, a DNA strand made of the first 92 letters of HBB's code turns as the page is scrolled. Its shape is right: it turns to the right, once every 10.5 pairs, with a wide and a narrow groove.
- On all pages, sections, lists, bars and numbers come in when the visitor reaches them (`components/reveal.tsx`). Without JavaScript, on paper and with reduced motion, everything is simply there.
- Checked on 14 pages at three widths: nothing stays hidden and nothing jumps. On a phone screen with the processor slowed down four times, scrolling the home page stays at 60 frames per second for 95% of frames.

**Still open:**

- D0: show the site to five students or teachers. The site itself now replaces the prototype.
- D7: a check of the guides by a genetics reader.
- D8: the final check on real phones and with a screen reader.

**Done when:** every page works on phone and desktop and meets section 21.

### Phase 6: Full testing
- Browser, accessibility, speed, load and security checks.
- Ask someone with a genetics background to review the science.
- Watch five people from the target audience use it without help.

**Done when:** no serious issue is open and all five can explain what their variant changes.

### Phase 7: Go live
- Set `NEXT_PUBLIC_SITE_URL` for the build, then submit the sitemaps in Google Search Console and Bing.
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
| The database outgrows a small server | Measured: 2.7 GB. A load needs about twice that for a few minutes, because old and new data exist side by side |
| AlphaFold's files stop loading on our site | They load from a browser (checked on 31 December 2026), but AlphaFold could change that. The page then says so and still works without 3D. If it lasts, host the files ourselves, which CC BY 4.0 allows with credit |
| Animation makes the site slow | Correct static page first, animation second, speed limits checked automatically |
| Scope keeps growing | We add one group of Part K at a time, and each is finished before the next begins. The owner can go live after any of them |
| Too much content for one person to check | Every page names its sources and the day we compared it. A genetics reader checks the pages before launch |

## 26. Decisions for the owner

| # | Question | Recommendation | Needed by |
|---|---|---|---|
| 1 | Is the main audience students and teachers? | **Decided: yes** (30 December 2026) | Before phase 5 |
| 2 | Name | **Decided: Codonpath** (30 December 2026). VarLens already exists in the same field. The .com, .org and .app domains were unregistered that day. A trademark check is still needed | Buy the domain soon |
| 3 | Launch without accounts? | Going ahead with yes, unless the owner objects | Before phase 2 |
| 4 | Free, or paid later? | Free at launch. This affects the hosting plan | Before phase 7 |

## 27. Working agreement

- We finish and review one phase before starting the next.
- Claude writes and tests the code and prepares commits. The owner reviews and pushes.
- Each feature is done when it works on real data, is tested, handles errors, and is documented.

---

# Part K: Beyond variants

**Decided by the owner on 31 December 2026:** we don't go live yet, and we don't limit the site to variants. Codonpath becomes the place to *see* how DNA works. Variants stay its strongest part, because no one else explains them this way.

## 28. What we add, in order

Each group is useful by itself, so we can stop or go live after any of them.

| Group | What visitors get | Why |
|---|---|---|
| **G1. Inside DNA** (first part built) | Real shapes in 3D, copying, reading | Beginners need DNA before they need variants |
| **G2. Play and teach** | Challenges, worksheets, a word list | Brings back students, and gives teachers a reason to share |
| **G3. DNA workbench** | Small tools that work on any sequence | Daily use by students and laboratories, and many searches lead to such tools |
| **G4. More evidence** | How common a variant is, comparison, papers | The next questions that people ask about a variant |
| **G5. Life beyond humans** | The same gene in other animals | Shows evolution with real letters |
| **G6. Reach** | Other languages, stories, offline use | More people can use what exists |

### G1. Inside DNA

| Feature | State | Data |
|---|---|---|
| `/dna`: real DNA, a nucleosome, p53, Taq polymerase and Cas9 in 3D | Built | Protein Data Bank (CC0). Five files, hosted by us |
| Copying a strand, with a slider | Built | HBB from MANE |
| A ribosome that reads HBB, with and without the sickle cell letter | Built | HBB from MANE |
| The DNA strand on variant pages | Built, for swapped letters | Our own data |
| The strand for lost and added letters | Next | Our own data |
| From a cell to a letter, in one long zoom: cell, chromosome, spool, helix, pair, atom | Next | Protein Data Bank, our chromosome data |
| How DNA gets damaged, and how cells repair it | Planned | Needs sources |
| How genes are switched on and off | Planned | Needs sources |
| How introns are cut out, on each gene page with its own exons | Planned | Our own data |
| Real hemoglobin and its sickle form in the sickle cell guide | Planned | Protein Data Bank: 1A3N and 2HBS |

### G2. Play and teach

| Feature | Notes |
|---|---|
| Challenges | "Stop this protein with one letter", "Repair this gene", "Find the silent change". The home page's gene already does most of the work |
| Teacher pack | A worksheet with answers for each guide, made for printing |
| Word list | Short explanations with a small drawing, linked from every page |
| Variant of the day | Chosen from variants that experts have reviewed. The same for everyone |
| More guides | Color blindness, hemophilia, blood types, Huntington's disease (a repeat that grows), Down syndrome (a whole chromosome), genes from the mother only (mitochondria) |
| Family tree | Pick what the grandparents have and see what the children can inherit |

### G3. DNA workbench

Everything runs in the visitor's browser. **We never receive the sequence**, and the page says so. That keeps our rule of not collecting personal genetic data.

| Tool | What it does |
|---|---|
| Translate | DNA to protein in all six reading frames |
| Turn around | The partner strand, and RNA |
| Count | Letters, share of G and C, melting temperature |
| Compare | Two sequences side by side, with the differences marked |
| Cut | Where well-known enzymes cut |
| Copy | PCR with two primers, as an animation |
| Guide finder | Where Cas9 could cut. For learning only |

### G4. More evidence

| Feature | Data | Check first |
|---|---|---|
| How common a variant is, in the world and by group | gnomAD | Terms, size, and careful words about groups of people |
| Compare two variants | Our own data | Nothing |
| Papers about a variant | PubMed and ClinVar | Terms and limits of use |
| In which organs a gene is active | GTEx or the Human Protein Atlas | Terms |
| What a protein works with | Reactome | Terms |

### G5. Life beyond humans

| Feature | Data |
|---|---|
| The same protein in chimpanzee, mouse, chicken and fish, letter by letter | Ensembl Compara |
| Which places never change, and what that tells us about a variant | Same |
| Genome sizes: a human, an onion, a virus | Needs sources |

### G6. Reach

- **Languages:** Hindi and Bengali first, if the owner agrees. A person who knows both the language and biology must check them.
- **Stories:** how the double helix was found, how the human genome was read, how sickle cell disease was understood.
- **Offline:** the guides and `/dna` work in a classroom without internet.

## 29. What we still don't build

- Uploads of personal genome files, diagnosis, or risk scores of our own.
- A chatbot. It could invent facts, and correct facts are our strongest point.
- Accounts, until visitors ask for something that needs them.

## 30. Rules for new content

1. Every number has a source that we have read. If we can't check it, we leave it out.
2. A shape is either measured or predicted, and the page says which.
3. A simplified drawing says that it is simplified.
4. Something moves because it explains, and visitors can stop it.
5. Each new page works on a phone, by keyboard, without motion and without 3D.

## 31. Result of G1, first part (31 December 2026)

- `/dna` has five measured shapes, the copying strand and the ribosome. The menu, the footer, the home page and the Learn page link to it.
- Both 3D viewers now share their code (`features/structure-viewer/stage.ts` and `use-scene.ts`), and all strand drawings share `features/dna-strand/painter.ts`.
- We left out how often copying goes wrong and how fast it is, because we could not read a source for the numbers.
- NCBI's textbook pages block automated reading. We used what the search showed of them, so **a person must still compare those two sources** with the page.
