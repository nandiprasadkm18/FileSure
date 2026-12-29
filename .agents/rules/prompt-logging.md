---
trigger: always_on
description: Chronological prompt logging rules for PROMPTS.md
---

# Prompt Logging Rules (`PROMPTS.md`)

For every user prompt in this workspace (across all conversations):

1. **Log before working:** Append a new entry to `PROMPTS.md` at the project root **before** starting work on the prompt.
2. **Entry fields:** Each entry must record:
   - **Number, date, and time** (sequential entry number, ISO/local date and time)
   - **Tool and model** (write `"unknown"` if you cannot tell)
   - **Prompt verbatim:** The user's exact prompt, word for word including typos, inside a fenced code block that cannot be broken by any code fences inside the prompt (use a backtick fence longer than any backtick run inside the prompt, such as ```` ````text ```` or `~~~~`).
   - **Outcome:** 1 or 2 lines summarizing what changed and which files were touched (fill in after completing the work).
   - **My verdict:** Leave blank for the user to fill in.
3. **Append-only integrity:** Never rewrite, merge, reorder, or delete earlier entries.
4. **No fabrication:** Never invent prompts. If an earlier prompt cannot be seen, leave it out and tell the user.
5. **Secret redaction:** Replace any passwords, API keys, and tokens with `[REDACTED]` before writing to `PROMPTS.md`.
