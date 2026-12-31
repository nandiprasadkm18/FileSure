# Prompt Log

Chronological log of user prompts for this project. Entries are appended before work begins on each prompt and are never rewritten, merged, reordered, or deleted. Passwords, API keys, and tokens are replaced with `[REDACTED]`.

---

## Entry #1
- **Date & Time:** 2026-12-29 15:56:56 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
Create two Markdown files in the project root. Write no application code
in this step.

FILE 1: PROJECT.md
Include:
- Project title and overview
- Problem: people rarely type a company's registered name exactly
- Target users: CAs, lawyers, business owners
- Objectives
- Dataset: 600 made-up companies. Read the file in /data and record its
  real columns, types and data quality issues. Do not invent or edit data.
- Functional requirements:
  * Search by name, old name or company number, even with typos
  * Show enough to tell similar companies apart
  * Filter by state and status
  * Clear no-match message with next steps
- UI requirements: usable first time without instructions; good layout,
  typography, spacing and colour; works on phone and laptop; handles
  empty, wrong and very long input
- Assessment: AI steering 35, system architecture 20, functionality 20,
  presentation 15, design 10
- Acceptance checklist: testable items, all unchecked until verified
- Assumptions and open questions
Use only these requirements and the dataset. Label your own suggestions
"Proposed" and wait for my approval.

FILE 2: PROMPTS.md
A chronological log of every prompt I give you, starting with this one.
For each entry record:
- Number, date and time
- Tool and model (write "unknown" if you cannot tell)
- My prompt, word for word, including typos, in a code block that is not
  broken by any code fences inside the prompt
- Outcome: 1 or 2 lines on what changed, and files touched
- My verdict: leave blank for me to fill in

Rules:
- Append each new prompt before you start working on it.
- Never rewrite, merge, reorder or delete old entries.
- Never invent prompts. If you cannot see an earlier one, leave it out
  and tell me.
- Replace passwords, API keys and tokens with [REDACTED].

Save these logging rules as a workspace rule, in the location this
version of Antigravity uses, so they apply in new conversations too.
Then show me both files and the rule, and stop.
````
- **Outcome:** Created `PROJECT.md` (requirements, real `companies.csv` audit, checklist, proposed assumptions) and `PROMPTS.md` in the project root, plus `.agents/rules/prompt-logging.md` as an `always_on` workspace rule; no application code written.
- **My verdict:** 

---

## Entry #2
- **Date & Time:** 2026-12-29 16:07:01 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
Phase 0 is accepted only with these changes. Update the plan, then
start Phase 1 only.

Your questions:
1. Move the file to data/companies.csv with git mv. Do not edit it.
2. Yes to state, incorporation date, paid-up capital, old name and
   Private/Public taken from the CIN. Do not decode industry codes.
3. Yes, support joined and split brand words ("blue peak").

Corrections (these override my earlier prompt):
- Duplicate names: return ALL of them and say how many share the name.
  Order: Active first, then newest incorporation, then CIN. Never imply
  that the first one is "the" company.
- A current-name match ranks above an old-name match, but old-name
  matches must be visible on the first page, marked "Formerly".
- "Pvt Ltd" = "Private Limited", but Private Limited vs Limited, and
  India vs no India, must affect ranking when the user types them.
  If omitted, show all variants.
- A sector word alone is not a strong match for a brand + sector query.
- List brand words that are close enough to be fuzzy-matched to each
  other, and test them.
- Partial CIN search needs a minimum length. Propose one and justify it.
- Drop initials, OPC/LLP and Shri/Laxmi rules. Note them as future work.

Golden set:
- Where several records are correct, list every expected CIN and check
  they all appear, in the stated order. Report this separately from
  single-answer top-1 and top-3.
- Show me the golden set and STOP before writing the ranker, so I can
  check the expected answers.

Save your Phase 0 inspection script in /scripts so the counts can be
reproduced.
````
- **Outcome:** Moved `companies.csv` to `data/companies.csv` via `git mv`, saved `scripts/inspect_data.py`, updated `PROJECT.md`, created `DECISIONS.md`, wrote pure-TS normaliser (`src/search/types.ts`, `src/search/normaliser.ts`), and generated `data/golden-set.json` (62 cases); stopped before writing the ranker for review.
- **My verdict:** 

---

## Entry #3
- **Date & Time:** 2026-12-29 16:15:38 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
continue with building the applaiction make sure you follow the proejct goal and requriments 
````
- **Outcome:** Built the full FileSure Company Search app (Phase 1 ranker/index/highlights + 62-query golden set, Phase 2 Next.js API routes, Phase 3/4 editorial EB Garamond UI & all edge states, Phase 5 Vitest/Playwright/Lighthouse verification, `README.md`, updated `PROJECT.md` and `DECISIONS.md`).
- **My verdict:** 

---

## Entry #4
- **Date & Time:** 2026-12-29 17:16:51 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
create an readme file 
````
- **Outcome:** Confirmed `README.md` exists at project root and expanded it with API endpoint summaries, keyboard shortcuts, and links to `PROJECT.md`, `DECISIONS.md`, and `PROMPTS.md` (`README.md`, `PROMPTS.md`).
- **My verdict:** 

---

## Entry #5
- **Date & Time:** 2026-12-29 18:40:14 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
change it to multiple filter selection option 
````
- **Outcome:** Replaced single-value State and Status dropdowns with multi-select checkbox dropdowns (`MultiSelectFilter.tsx`) and removable chips, backed by multi-value `states`/`statuses` filtering in search engine, API validation, and URL sync; verified all Vitest (15/15), Playwright (16/16), typecheck, lint, and build checks (`types.ts`, `ranker.ts`, `index.ts`, `apiValidation.ts`, `page.tsx`, `MultiSelectFilter.tsx`, `SearchWorkspace.tsx`, `tests/`, `DECISIONS.md`, `README.md`).
- **My verdict:** 

---

## Entry #6
- **Date & Time:** 2026-12-29 18:54:57 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
Fix the landing page only, then show desktop and 360px screenshots.
1. Filters, search box and card must share the same left and right edges.
2. Placeholder: "Company name, former name or number". No examples in it.
3. Label the three examples "Name", "Former name" and "Number", and make
   them visually lighter than the filters.
4. Replace the help card with at most two short lines, with no monospace
   or bold fragments. Move duplicate-name advice to the results, where
   several companies share a name.
5. Say "company number (CIN)" instead of "21-character CIN".
6. Add a small note: "Demo data: 600 made-up companies".
7. Make "All states" and "All statuses" consistent.
8. Hide the "/" key hint on touch devices.
````
- **Outcome:** Updated the landing page (`SearchWorkspace.tsx`, `globals.css`) to align search/filter/card edges, use the exact placeholder, label examples `Name`/`Former name`/`Number` in a lighter treatment, replace the help card with two plain lines + `Demo data: 600 made-up companies`, move duplicate-name advice to results, use `company number (CIN)`, align `All states`/`All statuses`, hide `/` on touch devices, and capture desktop & 360px screenshots (`tests/e2e/search.spec.ts`).
- **My verdict:** 

---

## Entry #7
- **Date & Time:** 2026-12-29 19:16:21 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
Demo data: 600 made-up companies remove this from page 
````
- **Outcome:** Removed `"Demo data: 600 made-up companies"` from the landing page in `src/components/SearchWorkspace.tsx` and updated `tests/e2e/search.spec.ts` + refreshed landing screenshots; verified typecheck, lint, Vitest (15/15), build, and Playwright (16/16).
- **My verdict:** 

---

## Entry #8
- **Date & Time:** 2026-12-29 19:28:12 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
Audit the app against these four criteria. Show screenshots at 1440px and
360px as evidence, list every failure, and wait for my approval before
fixing.

1. First use, no instructions: can someone search, read why a result
   matched, tell same-named companies apart and clear filters?
2. Layout, type, spacing, colour: consistent edges and spacing scale, no
   more than 3 or 4 text sizes per screen, AA contrast, status shown by
   text as well as colour.
3. Phone and laptop: no sideways scrolling, targets at least 44px,
   results visible without scrolling past examples and filters.
4. Empty, wrong, very long: test each input below and report what appears.
   - nothing, spaces only, "a"
   - "Manthan Logistcs", "blue peak", "zzqxv"
   - "@@@###", "<script>alert(1)</script>", Kannada text
   - a 500-character paste
   - a search whose matches are all hidden by filters
   - "Orchidale Electricals (India) Private Limited" at 360px
````
- **Outcome:** Audited the production build at `1440×900` and `360×780` across all four criteria and 12 test inputs using Playwright (`audit_ui.mjs`), captured 8 evidence screenshots in `audit-report.md`, and listed all failures without modifying app code pending approval.
- **My verdict:** 

---

## Entry #9
- **Date & Time:** 2026-12-29 19:35:26 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
Approved. Fix in this order and add a test for each.

1. brandFallback must not silently drop a sector word. If brand + sector
   has no match, say so, and list other companies of that brand under a
   separate heading naming the brand, not "Did you mean". Test with short
   queries too, not only the 500-character paste.
2. Over 200 characters: do not search the truncated text. Ask the user to
   shorten it. Never echo more than 60 characters of a query.
3. At 360px, once a query exists: compact the header, hide the examples,
   collapse filters into one button. The first card's name, status, state
   and CIN must be visible within the top 400px.
4. Remove the duplicate-name banner. Keep a short "5 share this name"
   label on the cards.
5. Use four text sizes: title, card name/search input, body (17px), and
   labels (14px).

Then rerun the whole audit and golden set. Show before and after
screenshots and the real test output, including any new failures.
````
- **Outcome:** Implemented all 5 audit fixes (`brandFallbackName`/`brandFallbackResults` under `"Other <Brand> companies"`, stop >200-char searches + ≤60-char echo cap, compact 360px active layout keeping name/status/CIN/state within 400px, removed duplicate banner keeping `"5 share this name"`, strict 4-size scale `14/17/21/32px`), added unit + E2E tests, and re-ran full audit, Vitest (16/16, 62/62 golden set), and Playwright (18/18) (`types.ts`, `ranker.ts`, `index.ts`, `page.tsx`, `CompanyCard.tsx`, `MultiSelectFilter.tsx`, `SearchWorkspace.tsx`, `company/[number]/page.tsx`, `tests/`).
- **My verdict:** 

---

## Entry #10
- **Date & Time:** 2026-12-29 19:53:14 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
Two small landing page fixes, then leave this page alone:
1. Give the example pills a thin border and clear hover and focus states
   so they look clickable.
2. Replace the two helper lines with: "Spelling mistakes are fine. For a
   company number, enter at least 6 characters."
````
- **Outcome:** Added thin borders + clear hover/focus states on example pills and updated empty-state helper copy to `"Spelling mistakes are fine. For a company number, enter at least 6 characters."` (`SearchWorkspace.tsx`, `tests/e2e/search.spec.ts`); verified typecheck, lint, Vitest (16/16), build, and Playwright (18/18).
- **My verdict:** 

---

## Entry #11
- **Date & Time:** 2026-12-29 20:08:54 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
Tighten the results page. Do not change ranking.
1. Once a query exists, on all screen sizes, compact the header and hide
   the example pills.
2. Make cards shorter. At 1440x900, at least three full cards must be
   visible without scrolling.
3. Show a match label only when it adds information (former name, number,
   close spelling). Remove "Matched current name".
4. Replace "PTC"/"PLC" with "Private"/"Public".
5. Show capital once, as "₹1.46 Cr", labelled "Paid-up capital". Keep the
   exact figure on the detail page.
6. Replace "Showing 7 of 7 companies" with "7 companies" when all are
   shown.
Show screenshots at 1440px and 360px.
````
- **Outcome:** Compacted the results header and hid example pills whenever a query is active across all viewports; tightened result cards so four cards (third card bottom at 710px) fit within 1440×900; hid uninformative match labels (`Matched current name`), replaced `PTC`/`PLC` with `Private`/`Public`, displayed Paid-up capital once in compact `₹... Cr/L` format on cards (keeping exact figures on the detail page), and simplified full count headings to `{N} companies`. Updated [src/components/SearchWorkspace.tsx](src/components/SearchWorkspace.tsx), [src/components/CompanyCard.tsx](src/components/CompanyCard.tsx), [src/app/company/[number]/page.tsx](src/app/company/%5Bnumber%5D/page.tsx), and [tests/e2e/search.spec.ts](tests/e2e/search.spec.ts).
- **My verdict:** 

---

## Entry #12
- **Date & Time:** 2026-12-29 20:13:49 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
Bug: "M/s. Everline Foods Pvt. Ltd." returns no matches. It must find the
company formerly named "Everline Foods Pvt Ltd".

1. First add failing tests, then find and report the root cause.
2. Fix it in the normaliser, not with a special case for this company:
   - ignore a leading "M/s", "M/s." or "Messrs"
   - treat "Pvt. Ltd.", "Pvt.Ltd", "(P) Ltd" and "P. Ltd." as
     "Private Limited"
   - ignore trailing punctuation, surrounding quotes and extra spaces
3. Test each form against current AND former names.
4. Make sure words that merely start with "Ms" are not stripped.
5. Show the query displayed as typed, rerun the golden set and report any
   change in results.
````
- **Outcome:** Added failing tests for honorifics, private-limited abbreviations, quotes/punctuation, and `"Ms..."` non-stripping (`tests/normaliser.test.ts`, `tests/ranker.test.ts`), then fixed `src/search/normaliser.ts` (`stripOuterQuotesAndPunctuation`, `stripLeadingHonorific`, `(P) Ltd`/`P. Ltd.`/`Pvt.Ltd` expansion) and added E2E verification (`tests/e2e/search.spec.ts`); verified `typecheck`, `lint`, `vitest` (22/22 tests, 62/62 golden set with 0 result changes), `next build`, and `playwright` (20/20).
- **My verdict:** 

---

## Entry #13
- **Date & Time:** 2026-12-30 11:08:19 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
i need the same ui theme and frontend design .i have attached the image for the reference.
dont add the extra componets follow the design and theme 
````
- **Outcome:** Applied the FileSure UI theme (white `#ffffff` canvas with subtle `+` crosshatch grid and soft lavender/peach ambient wash, `#8f3ca8` purple accent, `FILESURE` brand mark + `Company Search` in `EB Garamond`, search box with integrated `Search` button, and `Try` example pills) without adding out-of-scope components (`src/app/globals.css`, `src/app/layout.tsx`, `src/components/SearchWorkspace.tsx`, `src/components/CompanyCard.tsx`, `src/components/MultiSelectFilter.tsx`, `src/components/HighlightText.tsx`, `src/app/company/[number]/page.tsx`); verified `typecheck`, `lint`, `vitest` (22/22, 62/62 golden set), `next build`, `playwright` (20/20), and 1440×900 / 360×780 visual audit.
- **My verdict:** 

---

## Entry #14
- **Date & Time:** 2026-12-30 13:07:32 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
use the same font size and style 
````
- **Outcome:** Installed `@fontsource/inter` (400/500/600/700) and switched typography from `EB Garamond` to FileSure `Inter` sans-serif with matched sizes across landing (`46px` / `18px` / `16px` / `14px`), results (`26px` / `18px` / `16px` / `14px`), and detail (`30px` / `20px` / `16px` / `14px`) (`package.json`, `src/app/layout.tsx`, `src/app/globals.css`, `src/components/SearchWorkspace.tsx`, `src/components/CompanyCard.tsx`, `src/components/MultiSelectFilter.tsx`, `src/app/company/[number]/page.tsx`, `tests/e2e/search.spec.ts`); verified `typecheck`, `lint`, `vitest` (22/22), `next build`, `playwright` (20/20), and 1440×900 / 360×780 visual audit.
- **My verdict:** 

---

## Entry #15
- **Date & Time:** 2026-12-30 13:40:36 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
when i search an particular company and scroll down make sure what i searched should be visible when i scroll down and want to rech to search it should be easy for user to reach to the start point 
````
- **Outcome:** Pinned the active search bar (`sticky top-0`) so the typed query remains visible and editable while scrolling through long result lists, scrolled fresh `Search` clicks back to the top when scrolled down, and added an accessible `↑ Back to top` pill button (`min-h-[44px]`, smooth/reduced-motion aware, returning desktop focus to search) (`src/components/SearchWorkspace.tsx`, `tests/e2e/search.spec.ts`); verified `typecheck`, `lint`, `vitest` (22/22), `next build`, `playwright` (22/22), and 1440×900 / 360×780 scrolled screenshots.
- **My verdict:** 

---

## Entry #16
- **Date & Time:** 2026-12-30 13:56:02 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
even the filter user applied should be visible when user scrolls down
````
- **Outcome:** Moved the applied filter chips (`State: ... ×`, `Status: ... ×`, `Clear filters`) directly inside the sticky top header below the search input (removing duplicate lower/mobile chip rows and avoiding any scroll-triggered layout jump), and updated Playwright desktop/mobile scroll tests (`src/components/SearchWorkspace.tsx`, `tests/e2e/search.spec.ts`); verified `typecheck`, `lint`, `vitest` (22/22), `next build`, `playwright` (22/22), and 1440×900 / 360×780 scrolled screenshots.
- **My verdict:** 

---

## Entry #17
- **Date & Time:** 2026-12-30 14:56:24 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
add all the states and union territories of india in the filter section for state 
if  no company is found under that state during the search then is should show no company found under that state 
````
- **Outcome:** Added all 28 Indian states and 8 union territories (36 total, `INDIAN_STATES_AND_UTS`) to `src/search/index.ts` for UI listing and `/api/search` validation, and updated `src/components/SearchWorkspace.tsx` (both visual empty states and screen-reader announcements) to clearly report `"No company found under {state}"` when no companies match a selected state; added unit, API, and Playwright E2E tests (`tests/ranker.test.ts`, `tests/api.test.ts`, `tests/e2e/search.spec.ts`) and verified `typecheck`, `lint`, `vitest` (22/22), `next build`, and `playwright` (24/24).
- **My verdict:** 

---

## Entry #18
- **Date & Time:** 2026-12-30 15:01:20 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
add the search feature for the state so user can search the state 
````
- **Outcome:** Added searchable filtering inside `MultiSelectFilter` (`searchable` + `searchPlaceholder` props, sticky search input with `min-h-[44px]` and `Clear` button, live case-insensitive state/UT matching, empty-state notice, desktop auto-focus, and reset on close) and enabled it on the `State` filter in `SearchWorkspace.tsx`, plus Playwright E2E coverage (`tests/e2e/search.spec.ts`); verified `typecheck`, `lint`, `vitest` (22/22), `next build`, `playwright` (24/24), and `state-search-1440.png`.
- **My verdict:** 

---

## Entry #19
- **Date & Time:** 2026-12-30 15:44:54 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
Spelling mistakes are fine. For a company number, enter at least 6 characters remove this and keep "For a company number, enter at least 6 characters " under " Search by current name, former name, or company number (CIN)."
````
- **Outcome:** Removed the bottom empty-state helper block (`"Spelling mistakes are fine. For a company number, enter at least 6 characters."`) and placed `"For a company number, enter at least 6 characters."` directly beneath `"Search by current name, former name, or company number (CIN)."` in `src/components/SearchWorkspace.tsx`, updated `tests/e2e/search.spec.ts`, and verified `typecheck`, `lint`, `vitest` (22/22), `next build`, and `playwright` (24/24).
- **My verdict:** 

---

## Entry #20
- **Date & Time:** 2026-12-31 17:41:15 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
Bug and improvement: typing mistakes must still find the right company.
"Manthan & Logistics" must return all Manthan Logistics companies as
strong matches.

1. Add failing tests first, then report the root cause.
2. Ignore connectors and punctuation between words: & + and , . - / _
   Do this in the normaliser, only for whole words or symbols ("and"
   inside a word must stay).
3. Strong matches (same words after cleaning):
   "Manthan & Logistics", "Manthan and Logistics", "Manthan-Logistics",
   "Manthan, Logistics", "ManthanLogistics", "Logistics Manthan"
4. Close matches, shown with "Showing results for Manthan Logistics":
   "Mantan Logistics", "Manthan Logistcs", "Mnathan Logisitcs",
   "Manthen Logistic"
5. Each query above must return the same set of companies as
   "Manthan Logistics".
6. Do not loosen matching so much that another brand or sector appears.
   "zzqxv" must still return nothing.
7. Repeat these variation types on at least 20 other company names,
   generated from the dataset, and report every failure.
````
- **Outcome:** Added failing tests first (`tests/normaliser.test.ts`, `tests/ranker.test.ts`), removed `.replace(/&/g, ' and ')` and filtered whole-word `'and'` in `normaliseText` (`src/search/normaliser.ts`) while keeping `'and'` inside words and stripping `& + , . - / _`, added `correctedQuery` (`buildCorrectedQuery`) in `src/search/types.ts`, `src/search/ranker.ts`, `src/search/index.ts`, and rendered `"Showing results for {correctedQuery}"` in `src/components/SearchWorkspace.tsx`; verified `typecheck`, `lint`, `vitest` (25/25 including 62/62 golden set and 325 variations across 25 dataset names with 0 failures), `next build`, and `playwright` (24/24).
- **My verdict:** 

---

## Entry #21
- **Date & Time:** 2026-12-31 18:26:32 +05:30
- **Tool:** Antigravity
- **Model:** Gemini Hydrogen (High thinking)
- **Prompt:**
````text
update the readme file with latest update and screenshorts 
````
- **Outcome:** Captured 6 up-to-date desktop (`1440×900`) and mobile (`360×780`) screenshots into `docs/screenshots/` (`desktop-landing.png`, `desktop-state-search.png`, `desktop-results.png`, `desktop-sticky-scroll.png`, `desktop-detail.png`, `mobile-results.png`) and updated `README.md` with the latest UI theme, Inter typography, sticky header/filter chips + Back-to-top, searchable 36-state/UT filter, connector/honorific/abbreviation/typo improvements, and current test results.
- **My verdict:** 
