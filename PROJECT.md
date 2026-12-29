# FileSure Company Search (`filesure.in`)

## 1. Overview
**FileSure Company Search** is a company lookup application designed as if launching on `filesure.in`. It enables fast, reliable verification and disambiguation of Indian companies using a fixed dataset of 600 made-up company records.

## 2. Problem Statement
People rarely type a company's registered name exactly. Queries frequently contain spelling typos, abbreviated legal suffixes (`Pvt Ltd` instead of `Private Limited`), parenthetical variations (`(India)` vs `India`), outdated company names after a rename, or partial/unspaced company identification numbers (CINs). Meanwhile, multiple distinct companies can share identical or nearly identical registered names, making verification error-prone without clear distinguishing details.

## 3. Target Users
- **Chartered Accountants (CAs)** verifying client or counterparty legal status, incorporation details, and paid-up capital.
- **Lawyers** checking registered names, former names, and registry status (e.g., Strike Off, Under Liquidation, Amalgamated) during due diligence.
- **Business owners** looking up prospective partners, suppliers, or competitors quickly without knowing exact CINs or registered wording.

## 4. Objectives
- Allow users to find the right company on the first try across current names, former (`old_name`) names, and company numbers (`company_number`), even when the input has typos or formatting differences.
- Present sufficient distinguishing metadata so users can tell identically named or confusingly similar companies apart immediately.
- Support narrowing results by `state` and `status`.
- Provide a clean, self-explanatory interface across phone and laptop screens that handles empty, invalid, no-match, and very long inputs gracefully.

## 5. Dataset
> **Location:** [data/companies.csv](data/companies.csv) (moved from root via `git mv` with no edits; SHA-256 `FAD7D590EC092E0FD3C67A2CD499B39F7E7A84906CFC5357FDE6277B1A572E09`). Reproducible via [scripts/inspect_data.py](scripts/inspect_data.py).

### Columns & Observed Types
| Column | Observed Type / Format | Observed Values / Range | Missing / Empty |
|---|---|---|---|
| `company_number` | 21-character string (`^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$`) | 600 unique CINs (`U` unlisted only; `PTC`: 506, `PLC`: 94) | 0 |
| `name` | String (current registered name) | 424 unique names; length up to 45 chars | 0 |
| `old_name` | String (former registered name) | 86 unique names across 90 rows; length up to 37 chars | 510 empty (`""`) |
| `state` | String (Indian state) | 10 states: Uttar Pradesh (70), Delhi (70), Gujarat (67), Rajasthan (65), Karnataka (62), Maharashtra (60), West Bengal (57), Tamil Nadu (52), Kerala (52), Telangana (45) | 0 |
| `incorporated` | ISO date string (`YYYY-MM-DD`) | `1985-01-05` to `2024-12-17`; year matches CIN chars 9–12 in 600/600 rows | 0 |
| `status` | String (registry status) | 4 statuses: `Active` (339), `Amalgamated` (91), `Strike Off` (85), `Under Liquidation` (85) | 0 |
| `paid_up_capital_inr` | Integer (INR) | `200000` to `49900000` | 0 |

### Data Quality & Disambiguation Issues Observed
- **High rate of duplicate current names:** 132 registered names appear more than once (covering 308 of 600 rows, up to 5 companies sharing the exact same `name`, e.g., `Manthan Logistics Private Limited`, `Kaveriya Trading Private Limited`, `Devgiri Chemicals Private Limited`, `Vasundhra Chemicals Private Limited`).
- **Same name + same state (+ same status) collisions:** 28 pairs share both `name` and `state`; 8 pairs share `name`, `state`, and `status`, differing only by `company_number`, `incorporated`, `paid_up_capital_inr`, and/or `old_name`.
- **Current-name vs. `old_name` collisions:** 30 `old_name` entries exact-match another company's current `name` (53 of 90 `old_name` entries match at least one company's current name after normalising `Pvt Ltd` ↔ `Private Limited`, forming 77 cross-company pairs), and 4 `old_name` values are shared by 2 distinct companies each.
- **Inconsistent suffix & India formatting:** `old_name` mixes `Pvt Ltd` (35) and `Private Limited` (42) alongside `Limited` (13), whereas `name` uses only `Private Limited` (506) and `Limited` (94). Current `name` also mixes `(India)` (20 rows) and `India` (191 rows).
- **Sparse `old_name`:** 510 of 600 records have an empty `old_name` (expected when no rename occurred).
- **No `city` or standalone `type` column:** Disambiguation uses `company_number` (with `PTC` → Private Limited / `PLC` → Limited derived from chars 13–15; 5-digit industry codes are **not** decoded), `state`, `incorporated`, `status`, `paid_up_capital_inr`, and `old_name`.

## 6. Functional Requirements & Approved Rules
- **Search across name, old name, and company number (with typo tolerance):**
  - Normalise case, spaces, punctuation, `&`/`and`, `Pvt Ltd` = `Private Limited`, `(India)` = `India`, and joined/split brand words (`"blue peak"` ↔ `"Bluepeak"`).
  - **Rank order:** (1) exact CIN, (2) exact current name, (3) exact old name / current name prefix, (4) all words any order, (5) weak/typo matches (`"Did you mean"`).
  - **Variant weighting:** When the user types `Private Limited`/`Pvt Ltd`, `Limited`, or `India`, rank matching variants above mismatched ones. When omitted, return all variants.
  - **Current vs. `old_name`:** Current-name matches always outrank `old_name` matches, and `old_name` matches must remain visible on page 1, marked `"Formerly"`.
  - **Duplicate names:** Return **all** matching companies and state how many share the name. Tie-break order: `Active` first, then newest `incorporated` descending, then `company_number` ascending. Never imply the first result is "the" company.
  - **Sector-word guard:** A sector word alone is not a strong match for a `brand + sector` query.
  - **Partial & close CINs:** **Proposed** minimum partial CIN length = **6 alphanumeric characters** (prefix and 6-digit registration suffix are 100% unique at length 6; avoids 506-hit `"PTC1"` / 56-hit `"PTC10"` noise). A 1-character error on a full CIN is flagged `"Close number"`, never presented as exact.
- **Disambiguate similar companies:** Display `company_number`, Private/Public entity type (from CIN `PTC`/`PLC`), `state`, `status`, `incorporated`, `paid_up_capital_inr`, and `old_name` so identical or lookalike companies are easy to separate.
- **Filter by state and status:** Allow filtering by the 10 `state` values and 4 `status` values present in the dataset.
- **Clear no-match state with next steps:** Repeat the query and offer actionable next steps (adjusting filters, fewer words, company number, old name, or closest names).

## 7. UI Requirements
- **First-time usability:** Usable immediately without instructions.
- **Visual craft:** Clear layout, legible typography, consistent spacing, and an accessible colour palette.
- **Responsive design:** Works cleanly on both phone (from 360px) and laptop viewports.
- **Robust input handling:** Handles empty, 1-char, symbol-only, wrong/no-match, and very long (>200 chars) inputs cleanly without breaking layout or behaviour.

## 8. Assessment Criteria
| Criterion | Weight |
|---|---|
| AI steering | 35 |
| System architecture | 20 |
| Functionality | 20 |
| Presentation | 15 |
| Design | 10 |
| **Total** | **100** |

## 9. Acceptance Checklist
- [x] Dataset loads strictly from `data/companies.csv` without modifying, inventing, or dropping any of the 600 records.
- [x] Searching by exact, partial (≥6 chars), or case/space-variant `company_number` returns matching companies; 1-char errors on full CINs show `"Close number"`.
- [x] Searching by exact or normalised current `name` (`Pvt Ltd` = `Private Limited`, `(India)` = `India`, joined/split brand words) respects `Private`/`Limited` and `India` intent when specified and shows all variants when omitted.
- [x] Duplicate-name queries return all matching companies, show how many share the name, and order them `Active` → newest `incorporated` → `company_number`.
- [x] Searching by `old_name` surfaces renamed companies on page 1 below current-name hits, clearly badged `"Formerly: X"`.
- [x] Sector-word-only hits do not appear as strong matches for `brand + sector` queries; brand-word fuzzy matching avoids cross-matching distinct brands.
- [x] Disambiguation metadata (`company_number`, Private/Public, `state`, `status`, `incorporated`, `paid_up_capital_inr`, `old_name`) clearly separates duplicate/lookalike records.
- [x] Filtering by `state` and `status` narrows results accurately, indicates hidden matches outside filters, and supports clearing filters.
- [x] No-match, empty, 1-char, symbol-only, and >200-char inputs are handled gracefully with clear feedback.
- [x] Interface works cleanly on 360px phone and desktop viewports with accessible keyboard navigation, contrast, and screen-reader announcements.

## 10. Future Work (Explicitly Out of Scope for Current Dataset)
- **Initials normalisation** (`"A.B.C."` = `"ABC"`): dropped for Phase 1 because zero companies in `data/companies.csv` contain initials.
- **`OPC` / `LLP` legal-form rules**: dropped because all 600 records are `PTC` (`Private Limited`) or `PLC` (`Limited`).
- **Indian spelling/transliteration variants** (`Shri`/`Shree`/`Sri`, `Laxmi`/`Lakshmi`): dropped because none occur in the 600-company vocabulary.

## 11. Open Questions (Phase 1 Sign-off)
- **Proposed — Partial CIN minimum length (6 chars):** Does 6 alphanumeric characters work for partial CIN matching (backed by `scripts/inspect_data.py` collision counts: `len=4` max 506 hits, `len=5` max 56 hits, `len=6` prefix/suffix unique)?
- **Proposed — Broad 1-word queries & page-1 `old_name` visibility:** For single-word brand queries that have >20 current-name hits (up to 31 for `Vasundhra`), should page 1 reserve a compact `"Formerly matching"` section at the bottom of page 1 (or use page size 35) so `old_name` hits remain visible on page 1?
- **Golden set review:** Pending approval of `data/golden-set.json` before implementing `ranker.ts`.
