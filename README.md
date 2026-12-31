# FileSure Company Search (`filesure.in`)

An Indian company registry search and disambiguation application built with Next.js (App Router), TypeScript, and Tailwind CSS for Chartered Accountants (CAs), lawyers, and business owners.

---

## Screenshots

### Landing View (`1440×900`)
Clean white canvas with subtle `+` crosshatch grid, pastel FileSure gradient wash, `Inter` typography, integrated `Search` button, and clickable `Try` examples.

![Desktop landing page](docs/screenshots/desktop-landing.png)

### Searchable State & Union Territory Filter (36 States & UTs)
Multi-select State and Status filters covering all 28 Indian states and 8 union territories, with live search inside the State dropdown (`Search state or union territory`) and clear `"No company found under {state}"` handling when empty.

![Searchable State filter dropdown](docs/screenshots/desktop-state-search.png)

### Compact Results & Connector/Typo Matching (`1440×900`)
Connectors (`&`, `+`, whole-word `and`, `,`, `.`, `-`, `/`, `_`), legal abbreviations (`Pvt. Ltd.`, `Pvt.Ltd`, `(P) Ltd`, `P. Ltd.`), leading honorifics (`M/s`, `M/s.`, `Messrs`), and typos match seamlessly—keeping 4 full cards visible inside `1440×900`, showing `Private`/`Public` entity form and compact `Paid-up capital`, and presenting typo corrections under `"Showing results for ..."`.

![Desktop results page](docs/screenshots/desktop-results.png)

### Sticky Search Header, Applied Filters & Back to Top
Scrolling down pins the active search bar and applied filter chips (`State` / `Status` + `Clear filters`) at the top of the viewport, paired with a floating `↑ Back to top` control.

![Desktop sticky search bar and filters while scrolled](docs/screenshots/desktop-sticky-scroll.png)

### Company Detail View & Disambiguation (`1440×900`)
Shows the full registered entity profile, `Copy company number` button, exact INR paid-up capital (`₹1,46,00,000`), and clickable sibling cards when multiple companies share the same registered name.

![Desktop company detail view](docs/screenshots/desktop-detail.png)

### Mobile Layout (`360×780`)
Responsive card stack with collapsed `Filters`, ≥44px touch targets, zero horizontal overflow, and card #1 name, status badge, CIN, and state visible within the top `400px`.

![Mobile 360px results view](docs/screenshots/mobile-results.png)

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

# Typecheck, lint, unit + golden-set + variation + API tests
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
- **Live link:** [filesure-company-search-production.up.railway.app](https://filesure-company-search-production.up.railway.app)
- **Railway:** The root-level `railway.json` configures the production build, start command, and `/` health check. The service is deployed from this repository using the Railway CLI. To redeploy, run `railway up` from the linked project directory. No environment variables or database are required.
- **Local production:** Run `npm run build && npm run start` (serves on `http://localhost:3000`).

---

## Architecture

Search logic is decoupled from React and Next.js behind a `SearchIndex` interface (`src/search/types.ts`).

```mermaid
flowchart LR
  CSV["data/companies.csv (600 rows)"] --> Loader["loader.ts (CSV parser & schema validator)"]
  Loader --> Normaliser["normaliser.ts (honorifics, connectors, legal forms, CIN)"]
  Normaliser --> Index["InMemorySearchIndex (implements SearchIndex)"]
  Index --> Ranker["ranker.ts (tiered scoring, Damerau-Levenshtein, tie-breaks)"]
  Ranker --> API["/api/search & /api/company/[number]"]
  API --> UI["SearchWorkspace & /company/[number] (Next.js App Router)"]
```

### Key Modules
- [src/search/loader.ts](src/search/loader.ts) — Parses and validates all 600 rows from `data/companies.csv`, deriving `entity_form` (`PTC` → `Private Limited`, `PLC` → `Limited`) without decoding 5-digit industry codes.
- [src/search/normaliser.ts](src/search/normaliser.ts) — Strips surrounding quotes and trailing punctuation, ignores leading honorifics (`M/s`, `M/s.`, `Messrs`) without stripping `Ms...` words (`Msme`, `Ms`), removes connectors/punctuation (`&`, `+`, whole-word `and`, `,`, `.`, `-`, `/`, `_`) while preserving `and` inside words, maps `Pvt Ltd` / `Pvt. Ltd.` / `Pvt.Ltd` / `(P) Ltd` / `P. Ltd.` to `Private Limited`, normalises `(India)` → `India`, handles joined/split brand tokens (`"blue peak"` ↔ `"Bluepeak"`), and enforces the 6-char minimum partial CIN rule (requiring at least one digit).
- [src/search/ranker.ts](src/search/ranker.ts) & [src/search/highlights.ts](src/search/highlights.ts) — Tiered matching, Damerau-Levenshtein typo tolerance, `correctedQuery` derivation (`"Showing results for ..."`), `brandFallbackName` / `brandFallbackResults` separation, sector-word-alone guard, and exact character highlight spans.
- [src/search/index.ts](src/search/index.ts) — `InMemorySearchIndex` implementing `SearchIndex`, exporting `INDIAN_STATES_AND_UTS` (all 28 states + 8 union territories), cached in [src/lib/searchService.ts](src/lib/searchService.ts).
- [src/app/api/search/route.ts](src/app/api/search/route.ts) & [src/app/api/company/[number]/route.ts](src/app/api/company/%5Bnumber%5D/route.ts) — Validated REST endpoints (200-char query cap, state/status/page checks, structured 400/404 responses).

### API Endpoints
- `GET /api/search?q=&state=&status=&page=&pageSize=` — Searches companies with `q` capped at 200 characters, validated multi-select `state` (comma-separated or repeated across all 36 Indian states and union territories) and `status` (`Active`, `Amalgamated`, `Strike Off`, `Under Liquidation`), pagination (`page` ≥ 1, `pageSize` 1–50, default 20), `correctedQuery`, `outsideFilterCount`, `formerlyHighlights`, `brandFallbackName` / `brandFallbackResults`, and `weakResults`.
- `GET /api/company/[number]` — Returns the matching `CompanyRecord` (case/space-insensitive CIN lookup) plus `sameNameCompanies` so duplicate-name records can be compared directly.

### UI, Sticky Navigation & Keyboard Shortcuts
- **Theme & Typography:** FileSure palette (`#ffffff` canvas with subtle `+` crosshatch grid and soft pastel wash, `#8f3ca8` violet accent, `#181c26` slate ink), self-hosted `Inter` (`@fontsource/inter`), lining tabular numerals (`lnum`, `tnum`), ≥44px touch targets, strict 4-size scale per view, `360px` responsive cards, and `prefers-reduced-motion` support.
- **Scrolling & Filters:** Active search input and applied filter chips (`State` / `Status` + `Clear filters`) stay pinned at the top while scrolling, paired with a floating `↑ Back to top` button; `State` filter includes all 36 states and UTs with live search filtering and explicit `"No company found under {state}"` feedback.
- **Over-long / Empty States:** Queries >200 characters stop without searching truncated text and never echo >60 characters; unmatched `brand + sector` queries list other entities of that brand under `"Other {Brand} companies"`.
- **Keyboard:** `/` focuses search, `ArrowUp`/`ArrowDown` moves through results, `Enter` opens the selected detail page (or runs immediate search), `Esc` clears search and selection (or closes an open filter dropdown).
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
   7. Weak / close matches — Damerau-Levenshtein (`≤ 0` for len `1–2`, `≤ 1` for len `3–5`, `≤ 2` for len `6+`, capped at `totalEdits ≤ 2` for 1–2 word queries; displayed under `"Showing results for {correctedQuery}"` when strong matches are empty) and `"Close number"` (1-char error on 20–22 char non-substring CINs). Weak matches are kept in `weakResults` and never mixed with strong matches.
2. **Variant weighting:** Typing `Private Limited`/`Pvt Ltd`/`Pvt. Ltd.`/`(P) Ltd`/`P. Ltd.`, `Limited`, or `India` boosts matching variants above mismatched ones; omitting them returns all variants equally.
3. **Duplicate-name tie-breaker:** Returns **all** matching records and states how many share the name (`N share this name`), ordered `Active` first → newest `incorporated` descending → `company_number` ascending.
4. **`old_name` page-1 visibility:** If a broad 1-word query fills all 20 strong slots on page 1 with current-name matches, `formerlyHighlights` surfaces up to 5 top `old_name` matches visibly on page 1 under `"Formerly matching"`.
5. **Sector-word-alone guard & brand fallback:** In `brand + sector` queries (e.g. `"Aarohan Healthcare"`), matching only a generic sector word never produces a strong match; unmatched brand+sector combinations surface other entities of that brand separately under `"Other {Brand} companies"`.

---

## What Breaks at Millions of Records (Scaling Trade-offs)

`InMemorySearchIndex` is intentionally sized for 600 records. At **1–10+ million** MCA company records, the following break:

1. **Memory footprint & cold starts:** Loading and holding millions of `IndexedCompany` objects in a serverless function exceeds Node heap/serverless memory limits and adds multi-second cold starts per instance.
2. **O(N) linear scan & Damerau-Levenshtein:** Computing edit distance and substring checks across millions of strings per request degrades from milliseconds to several seconds and saturates the Node event loop.
3. **Cross-instance consistency & memory churn:** Stateless serverless instances each build separate in-memory copies instead of sharing a single index.

**Replacement path:** Implement the existing `SearchIndex` interface with **PostgreSQL (`pg_trgm` GIN indexes + B-tree indexes on `cin_norm`, `state`, `status`, `incorporated`)** or a dedicated search engine (Meilisearch / Typesense / OpenSearch), keeping `normaliser.ts`, API validation, and UI untouched.

---

## Trade-offs & Known Limits
- **Dataset:** Strictly uses the 600 made-up companies in [data/companies.csv](data/companies.csv); no live MCA/ROC integration.
- **Partial CIN minimum (6 chars):** Chosen because lengths 3–5 match `PTC` / `PTC1` / `PTC10` across up to 506/600 rows, while length 6 makes CIN prefixes and 6-digit sequences unique.
- **Out-of-scope Future Work (per Phase 0/1 decisions):** Initials (`A.B.C.`), `OPC`/`LLP`, and `Shri`/`Laxmi` transliterations are excluded because zero records in `data/companies.csv` contain them (see [DECISIONS.md](DECISIONS.md)).

---

## Verification Results
- **Typecheck (`npm run typecheck`):** Passed (`0` errors)
- **Lint (`npm run lint`):** Passed (`No ESLint warnings or errors`)
- **Vitest (`npm test`):** `4` files, `25` tests passed:
  - 62-query golden set: **100% single Top-1 (28/28)**, **100% single Top-3 (28/28)**, **100% multi-ordered (25/25)**, **100% close-CIN (3/3)**, and **100% no-match/guard (6/6)**
  - 25 distinct dataset company names × 13 strong/typo variations (`325` queries): **325/325 passed (`0` failures)**
- **Production build (`npm run build`):** Passed cleanly
- **Playwright E2E (`npm run test:e2e`):** `24/24` passed (`12` desktop `1280×800` + `12` mobile `360×780`), covering exact/former/CIN/typo matching, multi-select & searchable 36-state filtering, sticky scroll & `Back to top`, keyboard shortcuts, edge inputs, zero horizontal overflow, and ≥44px touch targets
- **Baseline latency & Lighthouse (measured on Phase 5 baseline prior to UI theme refresh):** In-memory `p50: 6.93 ms`, `p95: 14.82 ms` (`310` runs); warm HTTP `34 ms`; Lighthouse Performance `91`, Accessibility `100`, Best Practices `81` (local HTTP), SEO `100`
