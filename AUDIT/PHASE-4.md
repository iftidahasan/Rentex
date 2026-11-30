# PHASE 4 — Competition Strategy & Differentiation

**Date:** 2026-11-30
**Baseline Commit:** `c5989d2` on `rentex`
**Sources Reused:** `AUDIT/PHASE-0..3.md`, `docs/demo-day-deck.html`, `docs/DEMO_SCRIPT.md`, `FEEDBACK.md`, `README.md`, and official rubric/checkpoints extracted from `Spark2Ship-RSL-2-Day-AI-Build-Challenge.pdf`. Strategy/audit only — zero application code modified.

---

## 1. Honest Spark2Ship Rubric Scorecard (100 XP)

| Category | Max XP | Current Est. | Status | Verified Strengths & Current XP Leaks | Concrete Recovery Action (Before Launch Gate) |
|---|---:|---:|---|---|---|
| **Plan** | 12 | 8 | Partial | Strong technical P0/P1/P2 scope & DoD in `PLAN.md`, **but missing 3 of 6 required PDF items** (`What exists today`, `Deployment cost`, `Sales pricing & GTM`) which appear only briefly in `demo-day-deck.html` | Add a concise 15-line Problem/Competitors/Deployment Cost/Sales section to `PLAN.md` aligned with Slides 2 & 8 |
| **Taking feedback** | 12 | **3** | **Critical Leak** | `FEEDBACK.md` currently has **0 external feedback rows** (`No external feedback recorded yet`), while Slide 4 references Pitch Arena feedback | Run 2–3 real tester/mentor reviews (Plan §4), log raw `Keep/Change/Ask` items honestly in `FEEDBACK.md`, and ship 2–3 high-signal fixes from their input |
| **Optimisation** | 10 | 8 | Strong | Disciplined P0-before-P1 scope, SQLite single-process architecture, 6-phase token-budgeted audit; minor leak from unused `@fastify/session` + `organizationSchema` | Remove unused `@fastify/session` (or note cleanly), keep scope tight using §5 Skip List |
| **Presentation** | 10 | 7 | Good | Clean 9-slide HTML deck (`demo-day-deck.html`) covering official Level 4 beats; `docs/DEMO_SCRIPT.md` omits AI/feedback/roadblocks/sales beats, and deck hardcodes `41/41` tests (actual `42/42`) | Sync deck/README/DEPLOY to `42/42` (or updated count), align `DEMO_SCRIPT.md` with 7-min 6-beat storyline (§6), rehearse twice |
| **Giving feedback** | 10 | 0* | Live Session | *Evaluated live during Pitch Arena & Demo Day* | Use structured **Keep / Change / Ask** template (`Keep: strength`, `Change: specific fix + why`, `Ask: testable question`) for every team |
| **AI working method** | 10 | **9.5** | **Top Strength** | Exceptional evidence: `AGENTS.md`, `CLAUDE.md`, `prompts/01..04`, adversarial `IMPLEMENTATION_READINESS_AUDIT.md`, `DEVLOG.md`, and `AUDIT/PHASE-0..4.md` | Keep `Launch Gate` email honest about exact AI tools + showcase `AUDIT/` token discipline in Slide 5 |
| **Code quality** | 10 | 7.5 | Good | `typecheck` 0 errors, `lint` 0 errors, integer paisa, transactional writes; dragged down by `WF-1` (Dec 1 date bug), `WF-3` (log-before-open), `WF-4` (`step="100"`/edit lock), dead Settings toggles, `SEC-1`/`SEC-2` | Fix `WF-1`..`WF-4` + dead Settings toggles + add report/Dec 1 regression tests |
| **Git and README** | 8 | 6 | Fair | Clean conventional commits (`45357af`..`c5989d2`) & `README.md`, **but** `screenshots/` are untracked & unlinked in `README.md` (required by Level 3 #6), `AUDIT/` not committed yet, and README cites `41` tests | Commit/link 3–4 verified light/dark screenshots in `README.md`, update test count, ensure Pitch Arena + Demo Day slides & all Launch Gate docs are pushed |
| **Demo and deployment** | 7 | 5 | At Risk | Production build works (`NODE_ENV=production`), `DEPLOY.md` solid, official PDF confirms **local server is valid**, **but** `WF-1` hides Dec 1 invoices, `Seed` starts with `৳0.00` Nov/Dec expenses, `.env` / `COOKIE_SECRET` trap exists | Fix `WF-1`, add Nov/Dec seed expense or `YTD` preset, verify clean `db:reset` + `NODE_ENV=production` startup, test `cloudflared` ($0) backup |
| **Marking others** | 6 | 0* | Live Session | *Scored live on closeness to RSL panel across `Plan`, `Optimisation`, `Presentation`* | Score honestly on 1–5 scale per criterion using concrete rubric notes (never give identical scores to everyone) |
| **Development story** | 5 | 4.5 | Strong | `DEVLOG.md` captures concrete bugs fixed (`requireOrgAccess(sessionId, '')`, 357 TS errors, `@fastify/static` v11, 390px overflow) | Highlight top 2–3 real catches cleanly in 60–90s during Demo Day (including `WF-1` Dec 1 boundary catch) |
| **Total** | **100** | **~58** *(+16 live)* | — | **Current code/docs ≈ 58/84 non-live XP**; recoverable to **~76–80/84** + strong live **13–15/16** = **Legend tier (90+ XP)** | Execute high-ROI roadmap in Phase 5 + disciplined live feedback/scoring |

---

## 2. Competitive Positioning & Differentiation

### Strongest Existing Competitive Advantages
1. **Verified Financial Engineering (Not Toy CRUD):** Integer paisa arithmetic (`total_paisa - sum(posted_payments)`), idempotent payment posting, non-destructive reversals/voids, partial unique lease constraints, and `42` passing automated unit + HTTP `app.inject()` tests beat typical hackathon MVPs that break on partial payments or double clicks.
2. **Audit-Backed AI Engineering Trail:** Very few 2-day teams have `AGENTS.md` + `CLAUDE.md` + `prompts/` + an adversarial `IMPLEMENTATION_READINESS_AUDIT.md` + `DEVLOG.md` + a token-budgeted 6-phase `AUDIT/` trail. This directly maximizes **AI working method (10 XP)**, **Optimisation (10 XP)**, and **Development story (5 XP)**.
3. **Bangladesh-First Authenticity & Honesty:** BDT `৳`, `Asia/Dhaka` business dates, `Cash/bKash/Nagad` methods, Bangladesh phone normalization (`01X`/`+8801X` → `8801X`), bilingual EN/বাংলা templates, and **honest `opened_whatsapp` semantics** with SMS clearly disabled as `"Coming Soon"` instead of faking delivery claims.

### Weakest Categories & Exact Recovery Steps
1. **`Taking feedback` (12 XP — currently 3/12):** Zero real feedback recorded. **Fix:** Run 2–3 structured 15-min review sessions (§4), record exact `Keep/Change/Ask` notes in `FEEDBACK.md`, and implement the top 2–3 fixes cleanly with commit/DEVLOG traceability.
2. **`Plan` (12 XP — currently 8/12):** Missing competitor gap, deployment cost, and BDT pricing/GTM in `PLAN.md`. **Fix:** Add concise 6-question summary block to `PLAN.md`.
3. **`Demo Reliability & Presentation` (17 XP combined):** `WF-1` (Dec 1 invoice vanishing from Dashboard/Reports!), `WF-3` (WhatsApp logged before popup check), `WF-4` (`step="100"` / edit lock), dead Settings toggles, missing Payment Receipt, and `41` vs `42` test mismatch across README/DEPLOY/deck. **Fix:** Patch `WF-1..4` + Payment Receipt + sync test counts/screenshots.
4. **`Giving feedback` + `Marking others` (16 XP combined):** Non-coding live judging points. **Fix:** Prepare explicit `Keep/Change/Ask` scoring sheet before Pitch Arena & Demo Day.

### Signature Feature & Memorable Product Experience
- **Signature Feature to Highlight:** **Reconciled BDT Rent Ledger + Honest Bilingual WhatsApp Click-to-Chat** — server-derived outstanding balance (`total - posted`), normalized `8801X` validation, editable বাংলা/English message preview, manual WhatsApp handoff logging `opened_whatsapp` *only* after navigation opens, and SMS honestly labeled `"Coming Soon"`.
- **One Memorable Product Experience ("The 10-Second Collection Loop"):** From Dashboard **"Invoices Requiring Follow-Up"**, click **Pay** on a tenant's partial invoice → record a `৳5,000` bKash installment → immediately view/print the clean **BDT Rent Receipt** → watch Dashboard KPIs/charts update live → trigger a **বাংলা WhatsApp Click-to-Chat reminder** on a remaining due invoice and verify `opened_whatsapp` in reminder history.

---

## 3. High-ROI Feature / Task Priority Matrix

Scored using **Competition Impact (1–10) ÷ Implementation Time (hrs) ÷ Token Cost (in 1k tokens)** = **ROI Index** (higher = better return per hour & per 1k tokens).

| Rank | Task / Fix | Source | Impact (/10) | Est. Time | Est. Tokens | ROI Score | Priority |
|---:|---|---|---:|---:|---:|---:|---|
| 1 | **Fix `WF-1` Dec 1 Billing Date Filter** (`reports.ts`) + **sync test counts (`42`)** (`README`, `DEPLOY`, `deck`) | P2/P4 | 10 | 0.35h | 2.5k | **11.4** | **P0** |
| 2 | **Complete `PLAN.md` (competitors, cost, sales)** + **link `screenshots/` in `README.md`** + **align `DEMO_SCRIPT.md`** | P4 | 9 | 0.45h | 2.5k | **8.0** | **P0** |
| 3 | **Fix `WF-4` Agreement Edit Lock, Double `৳৳`, `step="100"`, `NaN`** (`Agreements`, `Expenses`, `Units`) | P1/P2 | 9 | 0.35h | 3.5k | **7.3** | **P0** |
| 4 | **Fix `WF-3` WhatsApp Log-After-Open + Fallback Link + Label** (`InvoicesPage.tsx`) | P1/P2 | 9 | 0.45h | 3.5k | **5.7** | **P0** |
| 5 | **Remove Dead Settings Toggles, Fix Raw Org UUID & Wire Expense Unit Select** (`Settings`, `Expenses`) | P1 | 8 | 0.55h | 4.5k | **3.2** | **P0** |
| 6 | **Add Report/Dec-1 Boundary & Owner-403 Regression Tests** (`reports.test.ts` / `api.test.ts`) | P2/P3 | 8 | 0.60h | 4.5k | **3.0** | **P0** |
| 7 | **Fix `WF-2` Property Report 0-Unit Expenses + `favicon.svg` + `৳` Icon + `animate-slide-in`** | P1/P2 | 7 | 0.55h | 4.5k | **2.8** | **P1** |
| 8 | **1-Click `Pay` & `WhatsApp` from Dashboard Follow-Up / Invoice Detail + Scoped `/units?propertyId=`** | P1 | 9 | 0.85h | 6.0k | **1.8** | **P1** |
| 9 | **Printable BDT Payment Receipt Modal & Owner Statement (`@media print`)** | P1/P2 | 9 | 0.90h | 6.5k | **1.5** | **P1** |
| 10 | **2–3 Real Tester Reviews → `FEEDBACK.md` + `VITE_DEMO_MODE` Local Rehearsal (`db:reset` + `seed` Nov/Dec expense)** | P3/P4 | 10 | 1.00h | 2.0k | **5.0** *(human-bound)* | **P0** |
| 11 | **Dashboard Interactive Chart Tooltip / Y-Axis / Date Presets + Reports Cleanup** | P1 | 7 | 1.25h | 7.5k | **0.75** | **P2** |
| 12 | **Invited-Member Password Setup (`SEC-1`), Rate Limiting (`SEC-3`), Signed Cookie (`SEC-4`), Prod Error Mask (`SEC-5`)** | P3 | 5 | 1.50h | 8.0k | **0.42** | **P2** *(mask 500s P1 if 10m)* |
| — | **Mobile Card Rewrite (`P1 #10`), Per-Owner Scoped RBAC Refactor (`SEC-2`), Dep Upgrades (`SEC-6`), SMS/WA API** | P1/P3/P4 | — | >4h | >20k | **Low / High Risk** | **SKIP** |

---

## 4. Practical 2–3 Tester / Mentor External Feedback Plan (Zero Fabrication)

To earn full **Taking feedback (12 XP)** honestly within remaining time:
1. **Recruit 3 Complementary Reviewers (15–20 min each):**
   - **Reviewer A (Domain — Landlord / Property Caretaker or Family Owner):** Tests Bangla/English WhatsApp template tone, BDT rent receipt clarity, and partial bKash recording.
   - **Reviewer B (Technical Peer / Developer):** Tests 390px mobile viewport, tries breaking currency/agreement forms, and checks `README.md` Quick Start accuracy.
   - **Reviewer C (Pitch Arena / Mentor / Classmate):** Critiques 7-min pitch clarity, sales/pricing realism, and P0 vs P1 scope discipline.
2. **Zero-Friction Access:** Run local `NODE_ENV=production` demo (`VITE_DEMO_MODE=true` build) on laptop for in-person testing, OR expose temporarily via **`cloudflared tunnel --url http://127.0.0.1:3000`** (`$0`, `5 min`, native SQLite) for remote testers, with `demo@rentex.app / demo123`.
3. **Structured Prompt (`Keep / Change / Ask`):** Ask each tester: *(1) What worked smoothly? (2) What confused you or felt unfinished? (3) Would a landlord pay for this, and what's missing?*
4. **Traceable Logging:** Log raw feedback in `FEEDBACK.md` with real date/source, mark decision (`Accepted — Must Fix` / `Accepted — Nice to Have` / `Deferred to P2`), commit the accepted fixes, and reference 1–2 concrete improvements in Demo Day Slide 4!

---

## 5. Explicit Do-Not-Build List (Before Demo Day)

- **DO NOT build** automated WhatsApp Business API sending, SMS provider integration, scheduled cron reminders, or fake `sent`/`delivered` statuses (violates P1 rules & timeline).
- **DO NOT build** online payment gateways (bKash/SSLCommerz live API), tenant/owner self-service portals, or e-signatures (P2 out of scope).
- **DO NOT run** `npm audit fix --force` (`SEC-6`: breaking `fastify@5` / `zod@4` upgrades right before Demo Day).
- **DO NOT refactor** all 10+ GET routes for per-owner row-level RBAC (`SEC-2`) or rewrite all 6 tables into mobile cards (`P1 #10`) — high regression surface for minimal Demo Day gain.
- **DO NOT install** heavy charting or PDF npm libraries (`chart.js`, `puppeteer`, `pdfkit`) — CSS/SVG + browser `@media print` gives faster, zero-bloat results.

---

## 6. Tight 7-Minute Demo Day Storyline (Aligned with Level 4 + Deck + `DEMO_SCRIPT.md`)

Notice `docs/DEMO_SCRIPT.md` currently covers product clicks only, omitting 4 mandatory Level 4 judging beats (Feedback, AI method, Roadblocks, Deployment/Sales). Recommended **7:00 exact pacing**:

| Time | Beat (Deck Slide + Level 4 Req) | Key Scripted Points & Live Actions |
|---|---|---|
| **0:00–0:40** | **1. One-Line Hook & Real Problem** *(Slides 1–2)* | "In Bangladesh, multi-property landlords & management firms lose track of partial cash/bKash rent across notebooks. **RenTEX** unifies Owners → Units → Invoices → Reconciled BDT Dues → WhatsApp Reminders." |
| **0:40–1:25** | **2. Real Feedback & Scope Discipline** *(Slide 4 + `FEEDBACK.md`)* | Cite **actual** Pitch Arena / tester `Keep/Change/Ask` feedback from `FEEDBACK.md`—specifically guarding P0 correctness before P1 and keeping WhatsApp honest (`opened_whatsapp` only, SMS `"Coming Soon"`). |
| **1:25–2:10** | **3. AI Engineering Team & Roadblocks** *(Slides 5–6 + `DEVLOG.md`)* | Show `AGENTS.md`, `prompts/`, and `AUDIT/` token-efficient workflow. Share **2–3 concrete roadblocks beaten**: (1) `requireOrgAccess(sessionId, '')` + 357 TS errors caught by independent audit, (2) `@fastify/static` / DB root prod trap, (3) Dec 1 billing-period boundary catch (`WF-1`). |
| **2:10–6:10** | **4. Live End-to-End Demo** *(Slide 7 — `demo@rentex.app`)* | **4a (40s) Portfolio:** Dashboard real DB KPIs + 12-mo chart → Properties/Owners (2 owners, 4 buildings, 19 units). **4b (90s) Rent Cycle:** Generate Dec invoice (or open partial Nov invoice) → 1-click **Record Payment (`৳5,000` bKash)** → show **Printable BDT Receipt** → show dashboard/balance reconcile live. **4c (55s) Signature P1 Reminder:** Open remaining due invoice → click **Remind via WhatsApp** → toggle English/বাংলা preview → open `wa.me` link *(do not press Send)* → verify `opened_whatsapp` in history & disabled SMS `"Coming Soon"`. **4d (55s) Expenses & Owner Report:** Add maintenance expense (`৳2,350`) → open **Reports → Owner Statement** + **Export CSV / Print**. |
| **6:10–7:00** | **5. Deployment, Pricing & Close** *(Slides 8–9)* | Single-process Node + SQLite (`NODE_ENV=production npm start`, backed by `DEPLOY.md` & `42+` tests). **Sales plan:** BDT 1,500–4,500/mo tiered SaaS per active portfolio/units for BD landlords & property managers; Phase 2 unlocks automated WA/SMS API & payment gateway. |

*Pre-demo hygiene note:* Also export Pitch Arena (Nov 30) slides alongside `docs/demo-day-deck.html` (Dec 1) so **Launch Gate** has both required slide files in Git, and prepare the Launch Gate email listing exact AI tools used.

---

## 7. Token Consumption Report (Phase 4)

*Note: Runtime harness does not expose exact token telemetry; figures below are transparent estimates (~4 chars/token).*

- **Estimated Input Tokens:** ~11,800
  - `AUDIT/PROGRESS.md` (~0.9k), `AUDIT/PHASE-3.md` (~2.3k)
  - `docs/demo-day-deck.html` (~3.5k), `docs/DEMO_SCRIPT.md` (~0.5k), `FEEDBACK.md` (~0.5k), `README.md` (~0.9k)
  - `Spark2Ship-RSL-2-Day-AI-Build-Challenge.pdf` text extraction via `pdftotext` (~3.2k)
- **Estimated Output Tokens:** ~4,100 (`AUDIT/PHASE-4.md`, updates to `AUDIT/PROGRESS.md`, `todo.md`, `DEVLOG.md`, response summary)
- **Estimated Total Tokens:** **~15,900 tokens** (within Phase 4 budget of 11.0k–16.5k)
- **Actual Usage:** Not exposed by runtime harness.
- **Unnecessary Work Avoided:**
  - Reused `AUDIT/ROADMAP.md`, `AUDIT/PHASE-1.md`, and `AUDIT/PHASE-2.md` from active conversation context without redundant re-reads (~5k tokens saved).
  - Extracted PDF text cleanly with `pdftotext` (~3.2k tokens) and performed zero `src/` reads.

---

**Next Phase:** **PHASE 5 — Final Execution Roadmap** (`AUDIT/FINAL-ROADMAP.md`). Waiting for approval.
