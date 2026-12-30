# Engineering & Product Decisions (`DECISIONS.md`)

This log records key architectural, ranking, and product decisions made for FileSure Company Search (`filesure.in`).

---

## D-01: Move dataset to `data/companies.csv` via `git mv` without editing
- **Decision:** Initialised Git and moved `companies.csv` to `data/companies.csv` using `git mv` with zero content modifications (verified identical SHA-256 hash).
- **Alternatives:** Keep `companies.csv` at project root or copy it into `data/`.
- **Reason:** Project instructions require `data/companies.csv` as the single source of truth without altering or duplicating records.
- **What changed:** Moved `companies.csv` → `data/companies.csv`; updated inspection scripts to read `data/companies.csv`.

## D-02: Disambiguation metadata without decoding CIN industry codes
- **Decision:** Display `company_number`, `state`, `status`, `incorporated`, `paid_up_capital_inr`, `old_name`, and entity type derived from the CIN (`PTC` → Private Limited, `PLC` → Limited). Do **not** decode the 5-digit NIC industry code in the CIN.
- **Alternatives:** Attempt an external NIC-2008 lookup table for the 5-digit code, or display only name + CIN + state + status.
- **Reason:** 132 current names collide (up to 5 companies per name, including 8 pairs matching on name, state, and status); `incorporated` and `paid_up_capital_inr` are present in the dataset and separate every remaining collision, while decoding synthetic 5-digit codes risks inventing meaning not grounded in `/data`.
- **What changed:** Updated `PROJECT.md` dataset & disambiguation specification.

## D-03: Duplicate name ordering (`Active` → newest `incorporated` → `company_number`)
- **Decision:** Always return **all** records sharing a matched name and state how many share it. Order ties as: (1) `Active` status first, (2) newest `incorporated` date descending, (3) `company_number` ascending. Never present the first item as "the" company.
- **Alternatives:** Arbitrary CSV row order, alphabetical by state, or highest paid-up capital first.
- **Reason:** CAs and lawyers usually look for active operating entities first and most recent incorporations next, while deterministic CIN tie-breaking prevents unstable UI ordering.
- **What changed:** Defined tie-breaker rule in plan and golden set expectations.

## D-04: Current-name matches rank above `old_name` matches, with `old_name` visible on page 1
- **Decision:** Current-name matches always outrank `old_name` matches at the same match tier, while `old_name` matches are clearly badged `"Formerly: <old_name>"` and kept visible on the first page.
- **Alternatives:** Interleave current and old-name hits solely by date/status, or hide `old_name` hits on later pages when there are many current hits.
- **Reason:** Legal/CA verification requires knowing both current registered entities and companies that previously operated under that name without burying renames on page 2. *(Note: for `brand + sector` queries, max current matches = 5 so page 1 naturally includes all `old_name` hits; for broad 1-word brand queries with up to 31 current matches, we propose surfacing a compact `"Formerly matching"` block or reserving slots on page 1 so old-name matches remain visible without displacing top current hits.)*
- **What changed:** Recorded tiered precedence and page-1 visibility requirement in plan and golden set.

## D-05: Legal-suffix & `India` qualifier weighting
- **Decision:** Normalise `Pvt Ltd` / `Pvt. Ltd.` = `Private Limited` and `Ltd` = `Limited`, and normalise `(India)` = `India` for token matching. When the user **explicitly types** `Private Limited` (or `Pvt Ltd`), `Limited` (without `Private`), or `India`, boost matching variants above mismatched variants. When the user **omits** those qualifiers, return all matching variants without penalty.
- **Alternatives:** Strip legal suffixes and `India` completely with zero ranking weight, or strictly filter out mismatched variants.
- **Reason:** Omitting qualifiers is normal exploratory search (must show all variants); typing `Limited` vs `Private Limited` or `India` reflects specific intent and should bring the intended legal entity to the top without hiding close siblings.
- **What changed:** `normaliser.ts` preserves `legalFormIntent` (`private` | `public` | `none`) and `indiaIntent` (`boolean`) alongside the stripped core query.

## D-06: Joined and split brand-word normalisation
- **Decision:** Support both split queries for single-word brands (`"blue peak"` → `"bluepeak"`) and joined queries across brand+sector (`"udayaninfra"` → `"udayan infra"`) by indexing a compacted space-free core string alongside space-separated tokens and evaluating adjacent-token merges on the query.
- **Alternatives:** Hardcode a dictionary of split brand spellings.
- **Reason:** A general adjacent-token merge + space-free core match handles any compound Indian company name (`Bluepeak`, `Lotusfield`, `Westbrooke`, `Everline`, `Yashodeep`, `Harbourly`, `Orchidale`) without brittle word lists.
- **What changed:** Implemented token + compacted-core normalisation in `src/search/normaliser.ts`.

## D-07: Sector-word-alone guard for multi-word queries
- **Decision:** For a `brand + sector` query (e.g. `"Aarohan Healthcare"` or `"Xyzzyx Healthcare"`), matching only the generic sector token (`Agro`, `Chemicals`, `Electricals`, `Foods`, `Healthcare`, `Infra`, `Logistics`, `Packaging`, `Software`, `Steels`, `Textiles`, `Trading`) must never produce a strong match. Only single-word sector-only queries may browse by sector.
- **Alternatives:** Standard bag-of-words TF-IDF/substring scoring across all tokens.
- **Reason:** With 12 sectors across 600 companies, ~50 unrelated companies share each sector word; surfacing them as strong hits for a mistyped or non-existent brand creates false confidence.
- **What changed:** Added sector vocabulary awareness and multi-token brand requirement to the planned ranker and golden set.

## D-08: Partial CIN minimum length = 6 characters (and 1-char error only on full CINs)
- **Decision:** Require at least **6 alphanumeric characters** (after stripping spaces/hyphens) for partial CIN substring matching; require near-full length (**20–22 chars**) and Damerau-Levenshtein distance **1** for `"Close number"` typo suggestions.
- **Alternatives:** Minimum 3, 4, or 5 characters.
- **Reason:** Measured against `data/companies.csv`:
  - `len=2`: matches up to 600/600 records.
  - `len=3`: matches up to 506/600 (`"PTC"`).
  - `len=4`: matches up to 506/600 (`"PTC1"`, because every `PTC` sequence starts with `1`) and 43 records on `"MH20"`.
  - `len=5`: `"PTC10"` still hits 56/600 records and `"MH201"` hits 20/600.
  - `len=6`: prefix (`U63241`) and 6-digit registration suffix (`100000`) are **100% unique (max 1 hit)**, and state+year (`MH2014`, `UP2023`) returns 2–3 targeted hits (average across all 6-char substrings drops to 1.56 hits).
- **What changed:** Implemented `extractCinCandidate` in `normaliser.ts` with a minimum length threshold of 6; added <6-char rejection and 6-char partial tests to the golden set.

## D-09: Drop initials (`A.B.C.`), `OPC`/`LLP`, and `Shri`/`Laxmi` variants (Future Work)
- **Decision:** Do not implement initial-dot collapsing, `OPC`/`LLP` suffix rules, or `Shri`/`Shree`/`Sri` and `Laxmi`/`Lakshmi` transliteration equivalents in Phase 1; document them as Future Work.
- **Alternatives:** Implement speculative rules not exercised by the 600-company dataset.
- **Reason:** Phase 0 verified zero records containing initials, `OPC`, `LLP`, `Shri`, or `Laxmi` in `data/companies.csv`. Keeping the normaliser grounded in the real dataset avoids untested dead code.
- **What changed:** Excluded these rules from `normaliser.ts` and logged them under Future Work in `PROJECT.md`.

## D-10: Brand-word fuzzy threshold (strict DL ≤ 2; boundary pairs documented)
- **Decision:** Keep fuzzy brand-word matching strict (Damerau-Levenshtein ≤ 1 for ≤5 chars, ≤ 2 for ≥6 chars, and only under `"Did you mean"`).
- **Alternatives:** Looser DL ≤ 3 or low trigram thresholds.
- **Reason:** Across all 25 brand words in `data/companies.csv`, the minimum pairwise DL is **3** (`aarohan` ↔ `manthan`), followed by **4** (`kaveriya` ↔ `parvatiya`, `indrayani` ↔ `udayan`) and **5** (`kaveriya` ↔ `sahyadriya` [highest trigram Jaccard `0.18`], `parvatiya` ↔ `sahyadriya`, `devgiri` ↔ `nilgirica`, `kaveriya` ↔ `rangoliya`, `parvatiya` ↔ `rangoliya`, `jaldhara` ↔ `vasundhra`, `falconry` ↔ `harbourly`). At DL ≤ 2, exact brand names never accidentally cross-match another brand, while 1-edit typos near boundaries still resolve cleanly to the closer brand.
- **What changed:** Added explicit boundary and ambiguous-typo tests for these pairs to the golden set.

## D-11: Trailing vs. mid-CIN 1-character deletion (`G-14` tuning)
- **Decision:** Keep trailing substrings like `U63241UP2023PTC10000` classified as `partial_cin` (since it is a contiguous 20-char prefix of the CIN) and trigger `close_cin` ("Close number") when a 20–22 char non-substring CIN has Damerau-Levenshtein distance 1 (e.g. `U6324UP2023PTC100000`).
- **Alternatives:** Suppress `partial_cin` for 20-char prefixes in favour of `close_cin`.
- **Reason:** A 20-char prefix is literally what a user gets while typing or pasting a truncated CIN before the last digit; treating mid-CIN deletions, substitutions, and transpositions as `close_cin` avoids conflating truncation with typos.
- **What changed:** Updated `G-14` in `data/golden-set.json` to `U6324UP2023PTC100000`; golden set went from 61/62 to 62/62 (100% single top-1/top-3, 100% multi-ordered, 100% close-CIN, 100% no-match).

## D-12: `SearchIndex` interface & in-memory singleton behind API boundary
- **Decision:** Wrap `InMemorySearchIndex` behind `SearchIndex` in `src/lib/searchService.ts` with a cached `globalThis` singleton for server routes.
- **Alternatives:** Parse CSV per request or couple React components directly to CSV parsing.
- **Reason:** Keeps CSV parsing and indexing once-per-cold-start (~sub-millisecond query latency on 600 rows) while ensuring the storage/search backend can be swapped to Postgres `pg_trgm` or Meilisearch/Typesense without touching API or UI code.
- **What changed:** Added `src/lib/searchService.ts`, `src/lib/apiValidation.ts`, `/api/search`, and `/api/company/[number]`.

## D-13: URL sync, browser Back restoration, and SSR-safe detail routing
- **Decision:** Sync search query and filters into URL query parameters (`/?q=...&state=...&status=...`) via `window.history.replaceState` while typing, use dedicated `/company/[number]?returnTo=...` routes backed by `GET /api/company/[number]`, and reconcile `window.location.search` on mount so browser Back restores state even when Next.js Router Cache serves a prior RSC payload.
- **Alternatives:** Full `router.push` on every keystroke (pollutes browser history), or client-only modal state without a `/company/[number]` URL (hurts link sharing and Back button).
- **Reason:** Playwright E2E initially caught a Next.js Router Cache mismatch on `page.goBack()` after `replaceState`; reconciling `window.location.search` on mount fixed Back/Forward navigation cleanly without extra server fetches while typing.
- **What changed:** Updated `SearchWorkspace.tsx` mount effect, added `src/app/company/[number]/page.tsx`, and added `src/app/icon.svg`.

## D-14: Self-hosted `@fontsource/eb-garamond` over `next/font/google`
- **Decision:** Bundle `EB Garamond` weights 400–700 locally via `@fontsource/eb-garamond` rather than fetching from `fonts.googleapis.com` at build time with `next/font/google`.
- **Alternatives:** Rely on `next/font/google` network fetch during `next build`.
- **Reason:** `next/font/google` failed transiently with `TypeError: Cannot read properties of null` during clean builds and fails in offline environments. Self-hosting keeps EB Garamond deterministic offline, eliminates external font requests, and improves reliability.
- **What changed:** Installed `@fontsource/eb-garamond` and updated `src/app/layout.tsx`.

## D-15: Multi-select State and Status filters
- **Decision:** Replace single-value `<select>` dropdowns with accessible custom `role="listbox"` (`aria-multiselectable="true"`) multi-select controls (`MultiSelectFilter.tsx`) and removable filter chips, backed by comma-separated/repeated `state` and `status` query parameters.
- **Alternatives:** Native `<select multiple>` (poor UX on desktop and mobile) or keeping single-value `<select>`.
- **Reason:** CAs and lawyers frequently screen across multiple statuses (e.g., `Strike Off` + `Under Liquidation`, or `Active` + `Amalgamated`) or multiple states simultaneously; custom checkbox dropdowns preserve ≥44px touch targets and editorial styling.
- **What changed:** Updated `SearchFilters` in `types.ts`, `ranker.ts`, `index.ts`, `apiValidation.ts`, `page.tsx`, `MultiSelectFilter.tsx`, `SearchWorkspace.tsx`, and tests.

## D-16: Brand fallback separation, strict >200-char stop, 4-size scale, and 360px fold budget
- **Decision:** Separate brand-only fallbacks into `brandFallbackName` / `brandFallbackResults` under `"Other <Brand> companies"` (never `"Did you mean"`); stop searching and ask to shorten when >200 chars (never echoing >60 chars); enforce a strict 4-size type scale (`14px`, `17px`, `21px`, `32px`); compact header, hide examples, and collapse filters on `360px` once a query exists so card 1's name, status, CIN, and state sit inside the top `400px`.
- **Alternatives:** Truncate and search >200 chars silently, keep 7–9 font sizes, or keep full example chips visible above mobile results.
- **Reason:** Identified during the 4-criteria audit at `1440px` and `360px`: 500-char paste produced misleading `"Did you mean"` unrelated-sector hits, 7–9 text sizes cluttered hierarchy, and mobile examples pushed card 1 down to `y=647px`.
- **What changed:** Updated `types.ts`, `ranker.ts`, `index.ts`, `page.tsx`, `CompanyCard.tsx`, `MultiSelectFilter.tsx`, `SearchWorkspace.tsx`, `company/[number]/page.tsx`, `ranker.test.ts`, and `search.spec.ts`.
