# RenTEX Competition Audit Roadmap

This roadmap governs the six-phase pre-implementation audit designed to prepare **RenTEX** for the **Spark2Ship Challenge** (100 XP total rubric).

## Spark2Ship Rubric Targets
| Category | XP | Primary Audit Phases |
|---|---:|---|
| Plan | 12 | Prep, Phase 0, Phase 4, Phase 5 |
| Taking feedback | 12 | Prep, Phase 4, Phase 5 |
| Optimisation | 10 | Phase 1, Phase 2, Phase 3, Phase 4 |
| Presentation | 10 | Phase 1, Phase 4 |
| Giving feedback | 10 | Phase 4 |
| AI working method | 10 | Prep, Token Budget, Phase 4 |
| Code quality | 10 | Phase 2, Phase 3 |
| Git and README | 8 | Phase 0, Phase 3, Phase 4 |
| Demo and deployment | 7 | Phase 2, Phase 3, Phase 4 |
| Marking others | 6 | Phase 4 |
| Development story | 5 | Phase 0, Phase 4 |

## Phase-by-Phase Execution Plan

### Step 1 — Documentation-First Preparation (Complete)
- **Scope:** `PLAN.md`, `README.md`, `FEEDBACK.md`, `DEVLOG.md`, `DEPLOY.md`, `todo.md`, `AGENTS.md`, `CLAUDE.md`, `docs/`.
- **Actions:** Align documentation with `HEAD` (`c5989d2`), resolve verified contradictions (e.g., `VITE_DEMO_MODE`, `origin/rentex` push status, stack open question), establish `AUDIT/` governance files.

### Phase 0 — Repository Reconnaissance (`AUDIT/PHASE-0.md`)
- **Scope:** Directory tree, `package.json`, build/TS/lint/Tailwind configs, Git state, docs inventory, high-level `src/` module map (no deep source reading).
- **Deliverables:** Architecture summary, important file map, implementation inventory, missing documentation/info, token report.
- **Gate:** Stop and wait for approval.

### Phase 1 — UI/UX Competitive Audit (`AUDIT/PHASE-1.md`)
- **Scope:** `index.html`, `src/client/styles/index.css`, `Layout.tsx`, core components, 12 pages (selective targeted inspection), and `screenshots/` + `screenshots/dark/`.
- **Focus:** Visual identity, hierarchy, dashboard actionability, data visualization, empty/loading/error states, responsiveness (390px/1280px), dark mode integrity (verify light vs. dark screenshot anomaly), WhatsApp reminder modal UX.
- **Deliverables:** UI/UX scorecard, Top 10 improvements (with severity/time/token cost/impact), 3 highest-visual-impact opportunities.
- **Gate:** Stop and wait for approval.

### Phase 2 — Critical Workflow & Functional Audit (`AUDIT/PHASE-2.md`)
- **Scope:** End-to-end journey (`Property → Building → Floor → Unit → Tenant → Agreement → Invoice → Payment → Receipt → Dashboard`) plus P1 WhatsApp Click-to-Chat reminders.
- **Focus:** Verify CRUD, relational invariants, paisa calculations, partial payments, reversals, expenses, reports/timezone (`Asia/Dhaka`), and specifically cross-check open financial/functional items from `docs/IMPLEMENTATION_READINESS_AUDIT.md` (`F1`–`F10`, `R1`–`R5`, `S2`–`S4`).
- **Deliverables:** Verified working flows, broken/defective flows, unverified assumptions, critical demo risks, smallest safe fixes.
- **Gate:** Stop and wait for approval.

### Phase 3 — Security, Code Quality & Deployment Audit (`AUDIT/PHASE-3.md`)
- **Scope:** Auth/session/cookies, org isolation & RBAC, Zod validation, SQL parameterization, `.env`/secret handling, dependency risk, error handling, test coverage, and non-destructive checks (`typecheck`, `lint`, `test`, `build`).
- **Deliverables:** Critical vulnerabilities, demo-affecting tech debt, build/deployment risks, test coverage gaps, minimal remediation steps.
- **Gate:** Stop and wait for approval.

### Phase 4 — Competition Strategy & Differentiation (`AUDIT/PHASE-4.md`)
- **Scope:** Synthesize Phases 0–3 + `docs/demo-day-deck.html` + `docs/DEMO_SCRIPT.md` + `FEEDBACK.md` + Spark2Ship rubric (`Spark2Ship-RSL-2-Day-AI-Build-Challenge.pdf` if needed).
- **Focus:** Highest-XP gaps (notably `Taking feedback`, `Plan`, `Presentation`, `Demo and deployment`), signature demo feature, 7-minute demo storyline, explicit **do-not-build** list, ROI scoring (`Impact ÷ Time ÷ Token Cost`).
- **Deliverables:** Positioning, differentiation strategy, XP recovery plan, feature priority matrix, 7-minute demo script alignment.
- **Gate:** Stop and wait for approval.

### Phase 5 — Final Execution Roadmap (`AUDIT/FINAL-ROADMAP.md`)
- **Scope:** Synthesize `AUDIT/PHASE-0.md` through `AUDIT/PHASE-4.md` only (zero redundant `src/` exploration).
- **Deliverables:** `P0` / `P1` / `P2` / `SKIP` task list with exact files, effort, token estimates, risk, impact, verification steps; total time/token budgets; top ROI tasks per 1,000 tokens; minimum viable vs. recommended plan; final readiness checklist.
- **Gate:** Stop and wait for implementation authorization.
