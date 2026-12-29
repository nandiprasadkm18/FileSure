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
- **Outcome:** _Pending..._
- **My verdict:** 
