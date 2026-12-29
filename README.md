# FileSure Company Search (`filesure.in`)

An editorial-grade Indian company registry search and disambiguation application built with Next.js (App Router), TypeScript, and Tailwind CSS for Chartered Accountants (CAs), lawyers, and business owners.

---

## Setup & Local Development

### Prerequisites
- Node.js 20+ (verified on v24.18.0) and npm 10+
- Python 3.10+ (optional, for reproducing Phase 0 CSV inspection via `scripts/inspect_data.py`)

### Commands
```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Typecheck, lint, unit + golden-set + API tests
npm run typecheck
npm run lint
npm test

# Production build & Playwright E2E (desktop 1280x800 + mobile 360x780)
npm run build
npm run test:e2e

# Reproduce Phase 0 dataset audit against data/companies.csv
python scripts/inspect_data.py
```

### Live Link & Deployment
- **Live link:** Not deployed to a remote host in this environment (no Vercel credentials/deployment configured). Run locally in production mode via `npm run build && npm run start` (serves on `http://localhost:3000`) or deploy directly to Vercel (`vercel --prod`) with zero extra environment variables.

---

## Architecture

Search logic is decoupled from React and Next.js behind a `SearchIndex` interface (`src/search/types.ts`).

```mermaid
flowchart LR
  CSV["data/companies.csv (600 rows)"] --> Loader["loader.ts (CSV parser & schema validator)"]
  Loader --> Normaliser["normaliser.ts (CIN, Pvt/Private, India, split/joined)"]
  Normaliser --> Index["InMemorySearchIndex (implements SearchIndex)"]
  Index --> Ranker["ranker.ts (tiered scoring, Damerau-Levenshtein, tie-breaks)"]
  Ranker --> API["/api/search & /api/company/[number]"]
  API --> UI["SearchWorkspace & /company/[number] (Next.js App Router)"]
```

### Key Modules
- [src/search/loader.ts](src/search/loader.ts) — Parses and validates all 600 rows from `data/companies.csv`, deriving `entity_form` (`PTC` → `Private Limited`, `PLC` → `Limited`) without decoding 5-digit industry codes.
- [src/search/normaliser.ts](src/search/normaliser.ts) — Normalises case, spaces, punctuation, `&` → `and`, `Pvt Ltd` = `Private Limited`, `(India)` = `India`, joined/split brand tokens (`"blue peak"` ↔ `"Bluepeak"`), and enforces the 6-char minimum partial CIN rule (requiring at least one digit).
- [src/search/ranker.ts](src/search/ranker.ts) & [src/search/highlights.ts](src/search/highlights.ts) — Tiered matching, Damerau-Levenshtein typo tolerance, sector-word-alone guard, and exact character highlight spans.
- [src/search/index.ts](src/search/index.ts) — `InMemorySearchIndex` implementing `SearchIndex`, cached in [src/lib/searchService.ts](src/lib/searchService.ts).
- [src/app/api/search/route.ts](src/app/api/search/route.ts) & [src/app/api/company/[number]/route.ts](src/app/api/company/%5Bnumber%5D/route.ts) — Validated REST endpoints (200-char query cap, state/status/page checks, structured 400/404 responses).

### API Endpoints
- `GET /api/search?q=&state=&status=&page=&pageSize=` — Searches companies with `q` capped at 200 characters, validated multi-select `state` (comma-separated or repeated across the 10 states) and `status` (`Active`, `Amalgamated`, `Strike Off`, `Under Liquidation`), pagination (`page` ≥ 1, `pageSize` 1–50, default 20), `outsideFilterCount`, `formerlyHighlights`, and `weakResults`.
- `GET /api/company/[number]` — Returns the matching `CompanyRecord` (case/space-insensitive CIN lookup) plus `sameNameCompanies` so duplicate-name records can be compared directly.

### UI & Keyboard Shortcuts
- **Typography & layout:** `EB Garamond` (`@fontsource/eb-garamond`), lining tabular numerals (`lnum`, `tnum`), ≥17px body text, ≥44px touch targets, 360px responsive cards, and `prefers-reduced-motion` support.
- **Keyboard:** `/` focuses search, `ArrowUp`/`ArrowDown` moves through results, `Enter` opens the selected detail page (or flushes search), `Esc` clears search and selection.
- **Related docs:** [PROJECT.md](PROJECT.md) (requirements & checklist), [DECISIONS.md](DECISIONS.md) (architecture & ranking trade-offs), [PROMPTS.md](PROMPTS.md) (prompt log).

---

## Ranking & Disambiguation Logic

1. **Tier precedence:**
   1. Exact company number (CIN, case/space-insensitive)
   2. Partial company number (≥6 alphanumeric chars; prefixes ranked ahead of mid-string matches)
   3. Exact current name
   4. Exact former name (`old_name`)
   5. Prefix match (current name above `old_name`)
   6. All words, any order (current name above `old_name`)
   7. Weak / `"Did you mean"` matches — Damerau-Levenshtein (`≤ 0` for len `1–2`, `≤ 1` for len `3–5`, `≤ 2` for len `6+`) and `"Close number"` (1-char error on 20–22 char non-substring CINs). Weak matches are kept in `weakResults` and never mixed with strong matches.
2. **Variant weighting:** Typing `Private Limited`/`Pvt Ltd`, `Limited`, or `India` boosts matching variants above mismatched ones; omitting them returns all variants equally.
3. **Duplicate-name tie-breaker:** Returns **all** matching records and states how many share the name, ordered `Active` first → newest `incorporated` descending → `company_number` ascending.
4. **`old_name` page-1 visibility:** If a broad 1-word query fills all 20 strong slots on page 1 with current-name matches, `formerlyHighlights` surfaces up to 5 top `old_name` matches visibly on page 1 under `"Formerly matching"`.
5. **Sector-word-alone guard:** In `brand + sector` queries (e.g. `"Aarohan Healthcare"` or `"Xyzzyx Healthcare"`), matching only a generic sector word never produces a strong match.

---

## What Breaks at Millions of Records (Scaling Trade-offs)

`InMemorySearchIndex` is intentionally sized for 600 records (`p50: 6.9 ms`, `p95: 14.8 ms` in-process; `~19 ms` server / `34 ms` warm HTTP). At **1–10+ million** MCA company records, the following break:

1. **Memory footprint & cold starts:** Loading and holding millions of `IndexedCompany` objects in a serverless function exceeds Node heap/Vercel memory limits and adds multi-second cold starts per instance.
2. **O(N) linear scan & Damerau-Levenshtein:** Computing edit distance and substring checks across millions of strings per request degrades from ~7 ms to several seconds and saturates the Node event loop.
3. **Cross-instance consistency & memory churn:** Stateless serverless lambdas each build separate in-memory copies instead of sharing a single index.

**Replacement path:** Implement the existing `SearchIndex` interface with **PostgreSQL (`pg_trgm` GIN indexes + B-tree indexes on `cin_norm`, `state`, `status`, `incorporated`)** or a dedicated search engine (Meilisearch / Typesense / OpenSearch), keeping `normaliser.ts`, API validation, and UI untouched.

---

## Trade-offs & Known Limits
- **Dataset:** Strictly uses the 600 made-up companies in [data/companies.csv](data/companies.csv); no live MCA/ROC integration.
- **Partial CIN minimum (6 chars):** Chosen because lengths 3–5 match `PTC` / `PTC1` / `PTC10` across up to 506/600 rows, while length 6 makes CIN prefixes and 6-digit sequences unique.
- **Out-of-scope Future Work (per Phase 0/1 decisions):** Initials (`A.B.C.`), `OPC`/`LLP`, and `Shri`/`Laxmi` transliterations are excluded because zero records in `data/companies.csv` contain them (see [DECISIONS.md](DECISIONS.md)).
- **Browser Lighthouse Best Practices (81 on localhost):** Deducted solely for running over local `http://127.0.0.1` instead of HTTPS (`is-on-https`).

---

## Verification Results (Post-Final Edit)
- **Typecheck (`npm run typecheck`):** Passed (0 errors)
- **Lint (`npm run lint`):** Passed (`No ESLint warnings or errors`)
- **Vitest (`npm test`):** 4 files, 15 tests passed; 62-query golden set achieved **100% single Top-1 (28/28)**, **100% single Top-3 (28/28)**, **100% multi-ordered (25/25)**, **100% close-CIN (3/3)**, and **100% no-match/guard (6/6)**
- **Playwright E2E (`npm run test:e2e`):** 16/16 passed (8 desktop `1280×800` + 8 mobile `360×780`, zero horizontal overflow, ≥44px touch targets)
- **Search latency:** In-memory `p50: 6.93 ms`, `p95: 14.82 ms` (`310` runs); warm HTTP `GET /api/search` `34 ms` total (`19.09 ms` server)
- **Lighthouse (local production HTTP):** Performance `91`, Accessibility `100`, Best Practices `81`, SEO `100`

---

## Screenshots

### Desktop (`1280×800`)
![Desktop search results showing disambiguation cards and highlights](docs/screenshots/desktop-results.png)

### Mobile (`360×780`)
![Mobile 360px layout with touch-friendly controls and single-column cards](docs/screenshots/mobile-360-results.png)
