# RenTEX — Final Competition Execution Roadmap

**Date:** 2026-11-30
**Baseline Commit:** `c5989d2` on `rentex` (synced `0/0` with `origin/rentex`)
**Sources Consolidated:** `AUDIT/PHASE-0.md` through `AUDIT/PHASE-4.md`, `PLAN.md`, `README.md`, `FEEDBACK.md`, `DEVLOG.md`, `DEPLOY.md`, `docs/DEMO_SCRIPT.md`, `docs/demo-day-deck.html`, and `Spark2Ship-RSL-2-Day-AI-Build-Challenge.pdf`.
**Status:** Execution plan only. No application source code (`src/`), database (`data/`), or dependencies have been modified.

---

## 1. Prioritized Task Catalog (`P0` / `P1` / `P2` / `SKIP`)

> **Ranking Criteria:** Demo/competition XP impact, implementation time, estimated AI tokens, risk reduction, and dependency order.
> **Token Assumptions:** Estimates (~4 chars/token) assume targeted edits reusing `AUDIT/PHASE-1..4.md` findings without broad codebase re-exploration; actual token usage depends on runtime harness behavior.

### Tier 1: `P0` — Must-Fix Before Demo Day

| ID | Task | Exact Files | Est. Time | Est. Input / Output Tokens | Risk | Impact & Rationale | Verification Method |
|---|---|---|---:|---:|---|---|---|
| **T1** | **Fix `WF-1` Dec 1 billing period boundary filter + sync `42` test count** | `src/server/routes/reports.ts` (`L44,275,365,583`), `docs/demo-day-deck.html` (sync `41`→`42` or final test count) | 20m | ~2.0k / ~1.0k | Low | **Prevents #1 Demo Blocker:** Changing `billing_period_start >= ? AND billing_period_end <= ?` to `billing_period_start <= ? AND billing_period_end >= ?` ensures Dec 2026 invoices generated on Dec 1 appear in Dashboard `Rent Billed`, Property/Tenant Reports, and Owner Statement. | Unit/HTTP test generating Dec 1–31 invoice & querying metrics with `endDate = 2026-12-01`. |
| **T2** | **Sync `PLAN.md` (6 official answers), `README.md` screenshots, `DEMO_SCRIPT.md` & Nov 30 slides** | `PLAN.md`, `README.md`, `docs/DEMO_SCRIPT.md`, `docs/pitch-arena-deck.html` (or link/export Nov 30 slides), `screenshots/` | 30m | ~2.0k / ~1.5k | Low | **Recovers `Plan` (12 XP) + `Git/README` (8 XP) + `Launch Gate`:** Adds competitor gap, deployment cost ($0–$2), and BDT SaaS pricing to `PLAN.md`; embeds verified `screenshots/*.png` in `README.md`; adds Feedback/AI/Roadblocks/Sales beats to `DEMO_SCRIPT.md`; ensures both Nov 30 & Dec 1 slide decks exist in Git. | Inspect `README.md` image links resolve locally; verify `PLAN.md` answers all 6 Level 1 questions; verify Launch Gate file list. |
| **T3** | **Fix `WF-4` Agreement edit lock, double `৳৳`, `step="100"`, and `NaN` numeric inputs** | `src/client/pages/AgreementsPage.tsx` (`L310,323,327,350`), `ExpensesPage.tsx` (`L289`), `UnitsPage.tsx` (`L326,330`) | 20m | ~2.5k / ~1.0k | Low | **Prevents Live CRUD Failure:** Gate submit disable on `!editingAgreement`, remove extra `৳`, change `step="100"` → `step="1"`, and add `parseFloat(...) || 0` fallback so non-100 BDT expenses (`৳2,350`) and occupied-portfolio agreement edits succeed. | `typecheck` + `build` + browser test editing agreement with 0 vacant units & creating `৳2,350` expense. |
| **T4** | **Fix `WF-3` WhatsApp log-after-open order, fallback anchor & button label** | `src/client/pages/InvoicesPage.tsx` (`L165-182,397-405`), `src/shared/reminders.ts` (reuse `buildWhatsAppUrl`) | 25m | ~2.5k / ~1.2k | Low | **Protects Signature Honest UX:** Compute `wa.me` link and call `window.open(...)` synchronously on click; call `POST /reminders/whatsapp` *only* if `popup !== null`; show clickable fallback `<a href>` on block; rename CTA `"Open WhatsApp"`. | Verify blocked popup leaves `rent_reminders` unchanged & displays manual link; allowed popup logs `opened_whatsapp`. |
| **T5** | **Remove dead Settings toggles, display real Org name & wire Expense Unit dropdown** | `src/client/pages/SettingsPage.tsx` (`L113,215,221-245,299`), `src/client/pages/ExpensesPage.tsx` (`L273-277`) | 35m | ~3.0k / ~1.5k | Low | **Eliminates Fake UI Controls:** Wire Dark Mode toggle or remove redundant card, remove fake Email Notifications toggle, display current org name in Profile, fix mobile Members wrap, and populate Unit `<select>` on `ExpensesPage` via `unitApi.list({ propertyId })`. | `typecheck` + `build` + verify unit-level expense persists `unit_id` and Settings has zero no-op buttons. |
| **T6** | **Add regression tests for Dec 1 billing boundary, reports, agreement swap & `owner` 403** | `src/server/routes/api.test.ts` or `src/server/routes/reports.test.ts` | 35m | ~3.0k / ~1.8k | Low | **Closes Top Test Gap:** Covers previously untested 5 report endpoints (`WF-1`/`WF-2`), `POST /tenants/:id/move-out`, and `owner` role `403` on reminder creation & owner-statement. | `npm test` passes 100% with isolated temp SQLite DBs. |
| **T7** | **Collect 2–3 real tester/mentor reviews & log honestly in `FEEDBACK.md`** *(Human-gated)* | `FEEDBACK.md` (+ optional `1`–`2` tiny fixes from feedback) | 60m *(human)* | ~1.5k / ~1.0k | Low | **Recovers `Taking feedback` (12 XP — Biggest Gap):** Run 15-min review sessions with 1 landlord, 1 dev peer, and 1 Pitch Arena/mentor reviewer (`Keep/Change/Ask`), record verbatim triage decisions in `FEEDBACK.md`, and ship accepted small fixes. | `FEEDBACK.md` has dated, real reviewer rows with explicit decisions & commit references. |

### Tier 2: `P1` — Should-Fix If Time Permits (High Demo Polish)

| ID | Task | Exact Files | Est. Time | Est. Input / Output Tokens | Risk | Impact & Rationale | Verification Method |
|---|---|---|---:|---:|---|---|---|
| **T8** | **Fix `WF-2` Property Report 0-unit expenses + `seed.ts` Nov/Dec expense + brand hygiene** | `src/server/routes/reports.ts` (`L242,279-290`), `src/server/db/seed.ts` (`L362-368`), `public/favicon.svg` (new), `Layout.tsx`, `Toaster.tsx`, `index.css` | 35m | ~3.0k / ~1.5k | Low | **Visual Craft & Reconciled Numbers:** Keeps expenses on 0-unit properties in Property Report; ensures seeded portfolio shows non-zero recent Expenses on Dec 1 Dashboard; removes `/favicon.svg` 404, `$` icon on Payments, and undefined `animate-slide-in`; syncs mobile topbar & `currentPath`. | `db:reset` in temp DB + check `/favicon.svg` 200 + verify Dashboard Expenses > ৳0 + Property Report matches. |
| **T9** | **1-Click `Pay` & `WhatsApp` from Dashboard Follow-Up / Invoice Detail + Scoped Units Link** | `src/client/pages/DashboardPage.tsx`, `InvoicesPage.tsx`, `PaymentsPage.tsx`, `PropertiesPage.tsx`, `UnitsPage.tsx` | 45m | ~4.0k / ~2.2k | Low–Med | **Enables "10-Second Collection Loop":** Supports `?invoiceId=` / `?propertyId=` query params and quick-action buttons on Dashboard Due Follow-Ups & Invoice Detail Modal, cutting live demo clicks by >50%. | Navigate Dashboard → 1-click Pay → pre-selected invoice → record payment; Properties `"View Units"` pre-filters Units. |
| **T10** | **Printable BDT Payment Receipt Modal & Print-Ready Owner Statement (`@media print`)** | `src/client/pages/PaymentsPage.tsx`, `ReportsPage.tsx`, `src/client/styles/index.css` | 50m | ~4.0k / ~2.5k | Low | **Completes `USER_WORKFLOWS.md` Step 5 & P1 Receipt Story:** Zero-dependency print stylesheet + Receipt modal triggered after recording a payment (or from Payments row) and Print button on Owner Statement. | Record partial payment → open Receipt modal → verify `print:` layout renders cleanly in browser print preview. |
| **T11** | **Backend safety & hygiene quick wins (`SEC-5`, `WF-5` agreement `PATCH`, `api.ts` non-JSON, lint cleanup)** | `src/server/index.ts` (`L95`), `src/server/routes/tenants.ts` (`L352-417`), `src/server/routes/rental.ts` (`L62,329,634`), `src/client/utils/api.ts` | 40m | ~3.5k / ~1.8k | Low–Med | **Hardens Edge Reliability:** Masks raw 500 `error.message` in production; fixes `PATCH /agreements` unit-swap occupancy transaction & early-return drop; replaces fragile SQL `.replace()` count; handles non-JSON HTTP error bodies safely. | `typecheck` + `lint` + `npm test` + prod error-mask check. |

### Tier 3: `P2` — Optional Polish (Only After Waves 1–3 Green)

| ID | Task | Exact Files | Est. Time | Est. Input / Output Tokens | Risk | Impact & Rationale | Verification Method |
|---|---|---|---:|---:|---|---|---|
| **T12** | **Dashboard Chart Y-Axis/Tap Tooltip & Date Presets + Reports Cleanup + Modal `Esc`/Focus** | `DashboardPage.tsx`, `ReportsPage.tsx`, `Modal.tsx`, `ConfirmDialog.tsx`, `RegisterPage.tsx` | 60m | ~4.5k / ~2.5k | Low | Visual polish (`Presentation` XP): Y-axis BDT ticks, mobile tap tooltip, `This Month`/`YTD` presets, `Esc` modal close, context-aware Reports filters, tabular `.money` columns. | Visual/DOM check at 390px & 1280px; `Esc` closes open modal. |
| **T13** | **Auth Security Polish: Invite Accept Flow (`SEC-1`), Auth Rate Limiter (`SEC-3`), Signed Cookies (`SEC-4`)** | `src/server/routes/auth.ts`, `organizations.ts`, `utils/auth.ts`, `package.json` (remove unused `@fastify/session`) | 75m | ~5.0k / ~3.0k | Medium | Closes security audit findings (`SEC-1/3/4`) if planning public multi-user exposure; skip for single-admin localhost demo if time is tight. | HTTP `app.inject()` tests for 429 rate limit, signed cookie, and invited-user password setup. |

### Tier 4: `SKIP` — Deferred Post-Challenge (Do Not Build Before Demo Day)

| Item | Source | Reason to Skip / Defer |
|---|---|---|
| **Automated WhatsApp Business API / SMS Provider / Cron** | `PLAN.md` P2 | Explicit P2 non-goal; breaks P1 honest `opened_whatsapp` & disabled SMS `"Coming Soon"` scope. |
| **Online Payment Gateway / Tenant-Owner Portals / E-Signature** | `PLAN.md` P2 | Out of MVP scope; massive effort with zero Demo Day ROI. |
| **Per-Owner Row-Level RBAC Refactor Across 10+ GET Routes (`SEC-2`)** | Phase 3 | High regression surface across reports/dashboards for an admin-led demo; document clearly as known P2 scope unless owner login is demonstrated. |
| **`npm audit fix --force` (`fastify@5`, `zod@4`, `@fastify/static@11`)** | Phase 3 `SEC-6` | Breaking major upgrades right before Demo Day risk catastrophic build/runtime breakage. |
| **Full Mobile Card Rewrite for All 6 Tables (`Phase 1 #10`) & Audit-Log Page** | Phase 1 / 3 | High time/token cost (~8k+ tokens); `.table-container` horizontal scroll already avoids 390px viewport overflow. |
| **Dynamic `overdue` Auto-Transition Job (`WF-7`) & Custom Split-Month Proration (`WF-6`)** | Phase 2 | Unneeded schema/accounting risk right before Demo Day; keep billing periods clean calendar months. |

---

## 2. Dependency-Aware Execution Sequence

```
Wave 1 (P0 Core Fixes & Docs) ──► Wave 2 (Tests + High-ROI P1) ──► Wave 3 (Feedback Sprint + Hardening) ──► Wave 4 (Freeze & Rehearsal)
```

1. **Wave 1 — P0 Core Reliability & Competition Docs (~2h 10m | ~17.2k tokens):**
   - Execute `T1` (`WF-1` date filter + `42` test sync) → `T3` (`WF-4` form locks/`step="1"`) → `T4` (`WF-3` WhatsApp sync open-before-log) → `T5` (dead Settings/Expense unit fix) → `T2` (`PLAN.md` 6-answers + `README.md` screenshots + `DEMO_SCRIPT.md` + Nov 30 slides).
   - **Git Checkpoint 1:** Run `typecheck`, `lint`, `npm test`, `build` → commit in logical units (`fix(reports): ...`, `fix(client): ...`, `docs: ...`).
2. **Wave 2 — P0 Regression Tests & High-ROI P1 Polish (~2h 45m | ~22.5k tokens):**
   - Execute `T6` (Dec 1 boundary, reports, `owner` 403 tests) → `T8` (`WF-2` 0-unit Property Report, Nov/Dec seed expense, `favicon.svg`, `৳` icon, `animate-slide-in`) → `T9` (Dashboard/Invoice 1-click Pay & WhatsApp + `/units?propertyId=`) → `T10` (Printable BDT Receipt & Owner Statement).
   - *Dependency Note:* `T6` should run after `T1` and `T8` so report tests validate both fixes; `T9` benefits from `T4` already guaranteeing safe WhatsApp open ordering.
   - **Git Checkpoint 2:** Run full suite (`typecheck`, `lint`, `npm test`, `build`) → commit `test: ...` and `feat(client): ...`.
3. **Wave 3 — Real External Feedback Sprint & Optional Hardening (~1h 40m + 1h human testing | ~7.8k–18k tokens):**
   - Execute `T7` (2–3 real reviewers on `NODE_ENV=production` local build or `cloudflared` quick tunnel → log raw `Keep/Change/Ask` in `FEEDBACK.md`) → implement `1`–`2` small accepted feedback fixes + `T11` (backend/API resilience quick wins).
   - *Time-Box Decision Gate:* Only attempt `T12` / `T13` if Wave 3 finishes with >2 hours remaining before Demo Day; otherwise freeze code and advance directly to Wave 4.
   - **Git Checkpoint 3:** Commit `docs(feedback): ...` and feedback-driven fixes.
4. **Wave 4 — Demo Freeze, Reset & Rehearsal (~1h | ~2k tokens):**
   - Backup SQLite DB, run clean `rm -f data/rentex.db* && npm run db:reset`, build with `VITE_DEMO_MODE=true npm run build`, start `NODE_ENV=production` with `COOKIE_SECRET` exported, verify `/health` and full 7-minute walkthrough twice, capture fresh screenshots if UI changed, push to `origin/rentex`, and prepare Launch Gate email.

---

## 3. Time & Token Budget Summary

| Plan Tier | Included Tasks | Est. Dev Time | Est. AI Tokens (In + Out) | Expected Spark2Ship Score Potential |
|---|---|---:|---:|---|
| **Minimum Viable Execution Plan (`P0` Only + Freeze)** | `T1`, `T2`, `T3`, `T4`, `T5`, `T6`, `T7` + Wave 4 rehearsal | **~4.0 – 4.5 hrs** *(incl. ~1h human testing)* | **~24k – 30k tokens** | Fixes every Demo Day blocker + closes `Plan` & `Taking feedback` leaks (**~74–78 / 84** non-live XP) |
| **Recommended Execution Plan (`P0` + High-ROI `P1` + Freeze)** | All `P0` (`T1`–`T7`) + `T8`, `T9`, `T10`, `T11` + Wave 4 rehearsal | **~7.0 – 8.0 hrs** *(incl. ~1h human testing)* | **~46k – 56k tokens** | Adds Printable Receipts, 1-click Collection Loop, brand `৳` polish, and full test safety (**~78–82 / 84** non-live XP + live `13–15 / 16` = **90+ Legend tier**) |
| **Optional Stretch (`P2`)** | `T12` (Chart/UI polish), `T13` (Auth hardening) | +2.25 hrs | +15k tokens | Incremental polish only if ahead of schedule |

### Highest-Impact Tasks Per 1,000 Tokens
1. **`T1` (`WF-1` Dec 1 filter + `42` test sync)** — ~3.0k tokens → eliminates silent Demo Day KPI vanishing (**highest ROI**).
2. **`T2` (`PLAN.md` 6-answers + `README` screenshots + `DEMO_SCRIPT` + slides)** — ~3.5k tokens → directly recovers `Plan` (12 XP), `Git/README` (8 XP), and Launch Gate compliance.
3. **`T3` (`WF-4` Agreement edit lock + `step="1"` + `NaN` + double `৳৳`)** — ~3.5k tokens → eliminates live form validation blocks.
4. **`T7` (3-tester feedback sprint → `FEEDBACK.md`)** — ~2.5k tokens → directly unlocks `Taking feedback` (12 XP).
5. **`T4` (`WF-3` WhatsApp log-after-open)** — ~3.7k tokens → makes signature WhatsApp demo 100% honest & popup-safe.

### Audit Token Expenditure Summary (Phases 0–5, Estimates Only)
*Note: Harness does not expose raw token counters; figures are transparent ~4 chars/token estimates.*
- Step 1 + Phase 0: ~25,500 | Phase 1: ~29,700 | Phase 2: ~29,400 | Phase 3: ~21,700 | Phase 4: ~15,900 | Phase 5: ~12,500 (est. ~8k in / ~4.5k out)
- **Total Audit Spend:** **~134,700 estimated tokens** across all 6 steps (within the `AUDIT/TOKEN-BUDGET.md` target of `97k–142.5k`).

---

## 4. Safe Testing & Regression Checklist

Run after every Wave (preserving existing financial invariants `outstanding_paisa = total_paisa - sum(posted_payments)` and org isolation):
- [ ] **Static Gates:** `npm run typecheck` (0 errors) & `npm run lint` (0 errors).
- [ ] **Automated Suite:** `npm test` (all 6+ files passing against isolated `os.tmpdir()` DBs; `data/rentex.db` untouched).
- [ ] **Production Build & Env Boot:**
  - `VITE_DEMO_MODE=true npm run build` exits 0 (`dist/client/` + `dist/server/`).
  - Verify `NODE_ENV=production node dist/server/server/index.js` **fails fast** without `COOKIE_SECRET` and boots cleanly when `COOKIE_SECRET` is exported.
  - `curl http://127.0.0.1:3000/health` returns `200 {"status":"ok",...}`.
- [ ] **Manual Regression Walkthrough (1280px Desktop + 390px Mobile):**
  1. Log in as `demo@rentex.app` / `demo123` → verify Dashboard KPIs, chart, and non-zero Expenses.
  2. Edit an existing Agreement even with 0 vacant units (`T3` check).
  3. Generate Dec 2026 invoice (`2026-12-01`..`2026-12-31`) → verify **Dashboard `Rent Billed` and Property/Owner Reports include it** (`WF-1` check).
  4. Record partial bKash payment (`৳5,000`) → verify outstanding recalculates (`total - posted`), retry/idempotency doesn't double-post, and Printable BDT Receipt displays accurately (`T10`).
  5. Record a non-100 BDT expense (`৳2,350`) with a selected Unit (`T3`/`T5`).
  6. Open WhatsApp Reminder on unpaid/partial invoice → verify normalized `8801X`, switch EN/বাংলা, click Open WhatsApp → verify `wa.me` opens with UTF-8 text and `opened_whatsapp` logs *only* when popup opens; verify SMS stays disabled `"Coming Soon"`; verify paid/void invoices show no active reminder button.
  7. Verify `GET /api/reports/property` & `Owner Statement` CSV/Print reconcile with Dashboard.

---

## 5. Git Checkpoints & Rollback Precautions

- **Pre-Implementation Safety Snapshot:**
  - Tag current baseline before Wave 1 (`git tag audit-baseline-c5989d2`) and back up local DB (`sqlite3 data/rentex.db ".backup './data/rentex-pre-wave1.db'"`).
- **Commit Cadence (Conventional Commits for `Git and README` 8 XP):**
  1. Commit audit artifacts + roadmap (`docs(audit): add 6-phase Spark2Ship audit and final execution roadmap`) before starting Wave 1 code edits.
  2. Commit each Wave cleanly (`fix(reports): ...`, `fix(client): ...`, `test: ...`, `feat(client): ...`, `docs: ...`).
  3. Push to `origin/rentex` after each passed Wave (`git push origin rentex`).
- **Strict Safety Rules:**
  - **NEVER** run `git reset --hard`, `git push --force`, `git clean -fd`, or delete financial tables (`rent_invoices`, `payments`, `expenses`, `audit_logs`).
  - If a Wave introduces a regression, inspect `git diff` and revert only the offending commit with `git revert <sha>` or restore DB from `sqlite3 .backup` snapshot.

---

## 6. Finalized 7-Minute Demo Day Storyline

Aligned with `Spark2Ship-RSL-2-Day-AI-Build-Challenge.pdf` Level 4 (all 6 required beats), `docs/demo-day-deck.html`, and `docs/DEMO_SCRIPT.md`:

| Time | Beat | Screen / Artifact | Concrete Evidence Shown |
|---|---|---|---|
| **0:00–0:40** | **1. Project & Problem** | Deck Slides 1–2 | Multi-property BD landlords lose track of partial cash/bKash rent & owner shares in notebooks; RenTEX unifies Portfolio → Reconciled BDT Ledger → WhatsApp Reminders. |
| **0:40–1:25** | **2. Real Feedback & Scope** | Deck Slide 4 + `FEEDBACK.md` | Cite genuine reviewer/Pitch Arena `Keep/Change/Ask` feedback & decisions: P0 before P1, honest `opened_whatsapp` only (no fake `sent`/`delivered`), SMS `"Coming Soon"`. |
| **1:25–2:10** | **3. AI Team & Roadblocks** | Deck Slides 5–6 + `DEVLOG.md` + `AUDIT/` | Show `AGENTS.md`/`prompts/`/`AUDIT/` workflow + 3 real catches: (a) `requireOrgAccess(sessionId, '')` + 357 TS errors, (b) `@fastify/static` v11 / DB root path prod bug, (c) Dec 1 billing boundary (`WF-1`) + popup-blocker log-order fix (`WF-3`). |
| **2:10–3:00** | **4a. Live Portfolio** | Browser: Login → Dashboard → Properties | Log in (`demo@rentex.app`), show live DB KPIs (2 properties, 4 buildings, 19 units, occupancy, 12-mo chart) & 2 registered Owners. |
| **3:00–4:30** | **4b. Live Rent Collection & Receipt** | Dashboard / Invoices → Payments → Receipt | Generate Dec invoice (or pick partial invoice) → 1-click **Record Payment (`৳5,000` bKash)** → show **Printable BDT Receipt** → show outstanding & Dashboard reconcile live. |
| **4:30–5:25** | **4c. Signature Feature: Honest Bilingual WhatsApp** | Invoices → WhatsApp Modal | Click **Remind via WhatsApp** on remaining due → show `8801X` validation, toggle English / বাংলা template, open `wa.me` link *(do not press Send)* → verify `opened_whatsapp` history & disabled SMS `"Coming Soon"`. |
| **5:25–6:10** | **4d. Expenses & Owner Statement** | Expenses → Reports (Owner Statement) | Add unit-linked expense (`৳2,350`), open **Owner Statement** for Rahim Uddin, export CSV / preview print. |
| **6:10–7:00** | **5. Deployment & Sales Plan** | Deck Slides 8–9 + `DEPLOY.md` | Single-process Node + SQLite (`NODE_ENV=production npm start`, backed by `42+` tests & `DEPLOY.md`); BDT 1,500–4,500/mo tiered SaaS pricing for BD landlords/PMCs. |

---

## 7. Localhost Demo Plan & Optional Public Deployment Path

### Primary Path: Hardened Localhost Demo (`$0`, Zero Network Dependency)
1. Initialize clean demo state before presentation:
   ```bash
   rm -f data/rentex.db data/rentex.db-wal data/rentex.db-shm
   npm run db:reset
   ```
2. Build with demo shortcut enabled (or leave `false` and type `demo@rentex.app` / `demo123`):
   ```bash
   VITE_DEMO_MODE=true npm run build
   ```
3. Export env vars explicitly in shell (because `npm start` does **not** auto-load `.env` without `--env-file`):
   ```bash
   export NODE_ENV=production
   export COOKIE_SECRET="$(openssl rand -hex 32)"
   export COOKIE_SECURE=false
   npm start
   ```
4. Keep `sqlite3 data/rentex.db ".backup './data/rentex-demo-backup.db'"` ready for instant 2-second restore between practice runs.

### Optional Public Link Path (For Remote Testers / Judges)
- **Fastest Zero-Risk Option (`$0`, `~5 min`):** Run `cloudflared tunnel --url http://127.0.0.1:3000` pointing at the running localhost production server (`COOKIE_SECURE=true` recommended over HTTPS tunnel). Zero cloud setup, preserves local SQLite DB.
- **Persistent Cloud Option (`$0–$2/mo`, `~25 min`):** Fly.io 256MB VM + 1GB persistent Volume mounted to `/app/data` (`DATABASE_PATH=/app/data/rentex.db`).
- **Avoid:** Render Free Web Service (ephemeral disk wipes SQLite DB on spin-down/deploy).

---

## 8. Final Spark2Ship Submission & Launch Gate Checklist

Matching `Spark2Ship-RSL-2-Day-AI-Build-Challenge.pdf` Page 7 (`Launch Gate`):
- [ ] **Git Repository (`origin/rentex`) contains:**
  - [ ] Working application source + `README.md` (with verified screenshots & `42+` test count)
  - [ ] `PLAN.md` (all 6 Level 1 questions answered)
  - [ ] `FEEDBACK.md` (genuine dated feedback from 2–3 testers/Pitch Arena + decisions, zero fabrication)
  - [ ] `DEVLOG.md` (chronological engineering & audit log + 3 top roadblock stories)
  - [ ] `DEPLOY.md` (accurate commands, env notes including `COOKIE_SECRET` & `VITE_DEMO_MODE`, backup/reset)
  - [ ] `CLAUDE.md` & `AGENTS.md` + `prompts/` (4 reusable prompts) + `AUDIT/` (complete 6-phase trail)
  - [ ] Both presentation decks (30 Nov Pitch Arena slides + 1 Dec `docs/demo-day-deck.html`)
- [ ] **Live Judging Session Readiness (26 XP at stake):**
  - [ ] 7-minute Demo Day rehearsal timed under 7:00 (`DEMO_SCRIPT.md` + deck)
  - [ ] Prepared `Keep / Change / Ask` notes for every peer presentation (**Giving feedback — 10 XP**)
  - [ ] Honest differentiated 1–5 peer scorecards across `Plan`, `Optimisation`, `Presentation` (**Marking others — 6 XP**)
- [ ] **Launch Gate Final Email Sent (Dec 1):**
  - [ ] Sent to specified recipients (`To` / `Cc: engr.sakir@gmail.com, fazlyelahir@gmail.com`)
  - [ ] Includes Git repo link, optional live tunnel/deploy link, both slide links, repo doc links, and honest list of all AI tools & resources used.

---

**Audit Status:** **All 6 Audit Phases (0–5) Complete.** Waiting for user approval to begin **Wave 1 (`P0`) implementation**.
