# Token-Efficient Audit Strategy & Budget

Core principle: **Inspect less, understand deeply, avoid repeated work, maximize competition impact per 1,000 tokens.**

## Token Budgets & Productivity Targets

| Phase | Input Budget | Output Budget | Total Budget | Target Output Density |
|---|---:|---:|---:|---|
| Step 1 + Phase 0 | 14,000 – 20,000 | 3,500 – 5,500 | 17,500 – 25,500 | Complete repo & doc baseline with 0 full `src/` reads |
| Phase 1 (UI/UX) | 18,000 – 26,000 | 3,500 – 5,000 | 21,500 – 31,000 | >= 1.5 actionable ranked UX findings / 1k tokens |
| Phase 2 (Workflow) | 18,000 – 26,000 | 3,500 – 5,000 | 21,500 – 31,000 | Verify all 10+ P0/P1 invariants with line-level evidence |
| Phase 3 (Sec/Tech) | 12,000 – 18,000 | 3,000 – 4,500 | 15,000 – 22,500 | All checks run once; zero duplicate route reads |
| Phase 4 (Strategy) | 8,000 – 12,000 | 3,000 – 4,500 | 11,000 – 16,500 | Full 100-XP gap analysis & 7-min storyline |
| Phase 5 (Roadmap) | 7,000 – 11,000 | 3,500 – 5,000 | 10,500 – 16,000 | Actionable `P0/P1/P2/SKIP` roadmap from prior audits only |
| **Total Audit** | **77,000 – 113,000** | **20,000 – 29,500** | **97,000 – 142,500** | High-signal audit covering 100% of competition surface |

## Explicit Skip & Efficiency Rules
1. **Never inspect generated or vendor artifacts:** `node_modules/`, `dist/`, `package-lock.json`, `data/rentex.db*` binary internals.
2. **Avoid redundant reads:** Read `AUDIT/PHASE-*.md` at the start of subsequent phases instead of re-reading previously audited docs or files.
3. **Use targeted extraction (`grep`/`rg`, `git log --stat`, `offset`/`limit`):**
   - Never load all 719 lines of `docs/IMPLEMENTATION_READINESS_AUDIT.md` in one dump unless specific lines are needed; use its TOC/Risk IDs (`C1`–`C5`, `F1`–`F10`, `S1`–`S5`, `R1`–`R5`) as a targeted checklist.
   - Defer `docs/demo-day-deck.html` and `Spark2Ship-RSL-2-Day-AI-Build-Challenge.pdf` until Phase 4 (and only extract relevant text/rubric confirmation).
4. **Reuse file-size and screenshot metadata first:** Before loading all 26 PNGs in `screenshots/` + `screenshots/dark/`, inspect only representative pages/modal views and investigate anomalies (e.g., why light/dark PNGs have near-identical byte sizes).
5. **Run non-destructive validation suites once:** Batch `typecheck`, `lint`, `test`, and `build` in Phase 3 instead of running them repeatedly across earlier phases.
6. **Concise reporting:** Keep tables dense, cite exact file paths/lines, omit generic prose, and never fabricate exact token counts when the harness does not expose API usage telemetry.

## Token Measurement Policy
- If the agent harness exposes exact usage counters, report them verbatim under **Actual Usage**.
- Otherwise, report **Estimated Input / Output / Total Tokens** using transparent file/tool-output sizing (~4 chars/token heuristic) and explicitly label them as estimates.
