# PHASE 0 — Repository Reconnaissance

**Date:** 2026-11-30
**Baseline Commit:** `c5989d2` on `rentex` (synced `0/0` with `origin/rentex`)
**Mode:** Read-only reconnaissance (no application source files modified; full `src/` bodies deferred to Phases 1–3).

---

## 1. Project Architecture Summary

RenTEX is a single-package, full-stack TypeScript web application structured into three logical tiers under `src/`:
- **Frontend (`src/client/`):** Preact 10 SPA bundled by Vite 5 (`@preact/preset-vite`) with Tailwind CSS 3 (`darkMode: 'class'`), `preact-router`, custom Toast/Modal/ConfirmDialog primitives, and a centralized `api.ts` fetch client. Dev server (`:5173`) proxies `/api` and `/auth` to Fastify (`:3000`).
- **Backend (`src/server/`):** Fastify 4 REST API compiled with `tsconfig.server.json` to `dist/server/server/index.js`. Uses `@fastify/cookie`, `@fastify/cors`, `@fastify/static` (serves `dist/client/` when `NODE_ENV=production`), `bcryptjs`, `nanoid`, and Zod request validation.
- **Database:** Embedded SQLite via `better-sqlite3` (`WAL` mode + foreign keys, stored at `data/rentex.db`), managed via `src/server/db/database.ts`, `migrate.ts`, and `seed.ts`.
- **Shared Domain (`src/shared/`):** Shared TypeScript interfaces, constants, BDT paisa / `Asia/Dhaka` date helpers (`date-fns`, `date-fns-tz`), Bangladesh phone normalization (`01X` / `+8801X` → `8801X`), and bilingual (`en` / `bn`) WhatsApp Click-to-Chat templates.

### Key Architectural Conventions (Verified from Docs, Configs & `HEAD` Diff)
- **Financial representation:** Integer paisa (`outstanding_paisa = total_paisa - sum(posted_payments)`), transactional writes, soft reversals/voids (`DEVLOG.md`, `docs/DATABASE_SCHEMA.md`).
- **Organization isolation & RBAC:** Multi-org model supporting `individual_landlord` and `property_management_company`, with roles (`admin`, `property_manager`, `accountant`, `staff`, `owner`) enforced server-side (`PLAN.md`, `docs/PRODUCT_SPEC.md` — actual route enforcement to be verified in Phase 2/3).
- **Bangladesh-first localization:** BDT (`৳`) formatting, `Asia/Dhaka` dates, local payment methods (`cash`, `bank`, `bkash`, `nagad`, `other`), and manual WhatsApp Click-to-Chat (`https://wa.me/8801XXXXXXXXX?text=...`, status `opened_whatsapp` only; SMS disabled as "Coming Soon").
- **Production cookie hardening (`c5989d2`):** `resolveCookieSecret()` in `src/server/index.ts` throws at startup if `NODE_ENV=production` and `COOKIE_SECRET` is unset; `LoginPage.tsx` gates the `Fill Demo` UI block behind `import.meta.env.VITE_DEMO_MODE === 'true'`.

---

## 2. Important File Map

| Area | Key Files | Purpose |
|---|---|---|
| **Root Config** | `package.json`, `vite.config.ts`, `tsconfig.json`, `tsconfig.server.json`, `tailwind.config.js`, `postcss.config.js`, `.eslintrc.cjs`, `.env.example`, `.gitignore` | Build, TS compilation, Tailwind (`darkMode: 'class'`), ESLint, env defaults |
| **Governance & Planning** | `AGENTS.md`, `CLAUDE.md`, `PLAN.md`, `todo.md`, `README.md`, `DEPLOY.md`, `FEEDBACK.md`, `DEVLOG.md` | Rules, scope, ops runbook, feedback log, engineering history |
| **Competition & Specs** | `Spark2Ship-RSL-2-Day-AI-Build-Challenge.pdf`, `docs/{PRODUCT_SPEC,TECHNICAL_ARCHITECTURE,DATABASE_SCHEMA,USER_WORKFLOWS,ACCEPTANCE_TESTS,DEMO_SCRIPT,IMPLEMENTATION_READINESS_AUDIT}.md`, `docs/demo-day-deck.html`, `prompts/01..04_*.md` | Specs, prior readiness audit (11:21 snapshot), Demo Day deck & script |
| **Competition Audit** | `AUDIT/{README,ROADMAP,TOKEN-BUDGET,PROGRESS,PHASE-0}.md` | Audit governance, phase plan, token budget, findings |
| **Client Core** | `index.html`, `src/client/{main,App}.tsx`, `styles/index.css`, `hooks/useAuth.tsx`, `utils/api.ts`, `components/{Layout,Modal,ConfirmDialog,LoadingSpinner,Toaster}.tsx` | SPA shell, routing, auth context, API client, shared UI |
| **Client Pages (12)** | `src/client/pages/{Login,Register,Dashboard,Properties,Units,Tenants,Agreements,Invoices,Payments,Expenses,Reports,Settings}Page.tsx` | Full portfolio, rental, financial, report & reminder views |
| **Server Core & DB** | `src/server/index.ts`, `src/server/db/{database,migrate,seed}.ts`, `src/server/utils/{auth,validation}.ts` | App bootstrap, SQLite schema/seed, auth & Zod validation |
| **Server Routes (7)** | `src/server/routes/{auth,organizations,properties,tenants,rental,reports,reminders}.ts` | REST endpoints for auth, hierarchy, rentals, reports & P1 reminders |
| **Shared & Tests** | `src/shared/{constants,types,phone,reminders,utils}.ts`, `src/shared/*.test.ts` (3), `src/server/routes/{api,rental,reminders}.test.ts` (3) | Domain helpers + Vitest unit/integration suite |
| **Runtime & Visuals** | `data/rentex.db*` (~710 KB), `dist/`, `screenshots/` + `screenshots/dark/` (26 PNGs, untracked) | Local DB, build artifacts, baseline screenshots |

---

## 3. Existing Implementation Inventory

| Module / Capability | Status | Evidence | Notes for Next Phases |
|---|---|---|---|
| **Build & Tooling** | **VERIFIED PRESENT** | `package.json`, Node `v26.7.0`, npm `11.19.0`, `dist/` exists | Run `typecheck`, `lint`, `test`, `build` once in Phase 3 |
| **Auth & Multi-Org** | **CLAIMED WORKING** | `routes/auth.ts`, `organizations.ts`, `SettingsPage.tsx`, `c5989d2` | Verify `@fastify/session` vs `@fastify/cookie` usage & RBAC (Phase 2/3) |
| **Portfolio Hierarchy** | **CLAIMED WORKING** | `routes/properties.ts`, `PropertiesPage.tsx`, `UnitsPage.tsx` | Verify building/floor/owner CRUD & unit cascade safety (Phase 2) |
| **Tenants & Agreements** | **CLAIMED WORKING** | `routes/tenants.ts`, `TenantsPage.tsx`, `AgreementsPage.tsx` | Check org isolation on agreement updates & overlap guards (Phase 2) |
| **Invoices, Payments & Expenses** | **CLAIMED WORKING** | `routes/rental.ts`, `{Invoices,Payments,Expenses}Page.tsx` | Re-verify `F1`–`F10` from `IMPLEMENTATION_READINESS_AUDIT.md` (Phase 2) |
| **Dashboard & Reports** | **CLAIMED WORKING** | `routes/reports.ts`, `{Dashboard,Reports}Page.tsx` | Re-verify `R1`–`R5`, `F7`–`F8` (void/draft exclusion, Dhaka dates, CSV) |
| **P1 WhatsApp Reminders** | **CLAIMED WORKING** | `routes/reminders.ts`, `shared/{phone,reminders}.ts`, `InvoicesPage.tsx` | Verify `opened_whatsapp` semantics, encoding, popup error handling (Phase 1/2) |
| **Automated Tests** | **CLAIMED 41/41** | 6 `.test.ts` files; reported in `DEVLOG.md` / `README.md` | Must execute `npm test` directly in Phase 3 (unverified in Phase 0) |
| **Screenshots (Light/Dark)** | **ANOMALY DETECTED** | `screenshots/*.png` vs `screenshots/dark/*.png` | Near-identical file sizes (e.g., `01-login`: 28,152 vs 28,141 B) — inspect in Phase 1 |

---

## 4. Current Git State (Verified)

- **Branch:** `rentex` tracking `origin/rentex` (`https://github.com/iftidahasan/Rentex.git`)
- **Sync:** `0` ahead / `0` behind (`HEAD` = `c5989d2`, `2026-11-30 14:17:23 +0600`)
- **Commit History (8 commits):**
  1. `45357af` — `chore: initial project setup with config, dependencies, and build tooling`
  2. `de43e30` — `feat(server): core backend with auth, organizations, properties, tenants, invoices, payments, expenses, reports, and P1 reminders`
  3. `eee4e05` — `feat(client): complete UI with dashboard, properties, units, tenants, agreements, invoices, payments, expenses, reports, and WhatsApp reminder modal`
  4. `f422eda` — `feat(shared): phone normalization, currency/date utilities, bilingual reminder templates, and unit tests`
  5. `3e8d378` — `docs: project documentation, agent instructions, demo deck, acceptance tests, and Spark2Ship challenge PDF`
  6. `e0e8412` — `docs: add Pitch Arena feedback entries aligned with Slide 4 scope discipline and honest messaging UX`
  7. `f1eba14` — `docs: update DEVLOG with demo walkthrough results and FEEDBACK with Pitch Arena entries`
  8. `c5989d2` — `fix: harden prod cookie secret, gate demo login, clean feedback, fix routing and responsive layout`
- **Working Tree (prior to Step 1 doc edits):** Clean on tracked files; `screenshots/` (26 PNGs) untracked.

---

## 5. Missing Information, Gaps & Risks Identified

1. **Zero external feedback recorded (`FEEDBACK.md`):** Directly impacts the Spark2Ship **Taking feedback (12 XP)** rubric category; prior fabricated entries were removed in `c5989d2` and must be replaced with genuine reviewer/user feedback before judging.
2. **Staleness between `docs/IMPLEMENTATION_READINESS_AUDIT.md` (11:21 snapshot) and `HEAD` (`c5989d2`):** Several critical/high financial & security findings (`F1`–`F10`, `S2`–`S4`, `R2`–`R5`) were logged before `de43e30`–`c5989d2` commits were finalized or were not explicitly confirmed fixed in `DEVLOG.md`. They remain **UNVERIFIED** until Phase 2/3.
3. **Local `.env` absent & `VITE_DEMO_MODE` gating:** `.env.example` sets `VITE_DEMO_MODE=false` and no `.env` exists locally; `README.md` / `DEPLOY.md` were updated in Step 1 so demo builders know `VITE_DEMO_MODE=true` is required for the Fill Demo shortcut.
4. **Unverified `docs/ACCEPTANCE_TESTS.md`:** All P0 and P1 checklist boxes remain `[ ]` unchecked despite walkthrough logs in `DEVLOG.md`.
5. **No live deployment URL documented:** `FEEDBACK.md` still has deployment target open; `DEPLOY.md` documents local build/run only (`Demo and deployment` = 7 XP).
6. **Structural/Repo minor gaps:** `src/server/middleware/` directory is empty; no CI workflow (`.github/workflows/`), no `API_CONTRACTS.md` / OpenAPI doc, no `LICENSE`.
7. **Unused dependency suspicion:** `@fastify/session` is declared alongside `@fastify/cookie` (`package.json`) — verify in Phase 3 whether `@fastify/session` is dead weight (`Optimisation` = 10 XP).

---

## 6. Token Consumption Report (Step 1 + Phase 0)

*Note: Harness does not expose raw API token counters; numbers below are transparent estimates based on inspected file sizes and tool outputs (~4 chars/token).*

- **Estimated Input Tokens:** ~15,000 (repo structure, `package.json`, configs, `PLAN.md`, `README.md`, `FEEDBACK.md`, `DEPLOY.md`, `DEVLOG.md`, `todo.md`, `docs/*.md`, `HEAD` partial diff) + ~6,000 system/prompt context = **~21,000 total input tokens**
- **Estimated Output Tokens:** **~4,500** (`AUDIT/{README,ROADMAP,TOKEN-BUDGET,PROGRESS,PHASE-0}.md`, 5 doc edits, `DEVLOG.md` update, response summary)
- **Estimated Total Tokens:** **~25,500 tokens** (within Step 1 + Phase 0 target budget of 17.5k–25.5k)
- **Actual Usage:** Not exposed by runtime harness.
- **Unnecessary Work Avoided:**
  - Skipped reading all 46 files under `src/` (~12.3k LOC → ~90k+ tokens saved).
  - Skipped full read of `docs/IMPLEMENTATION_READINESS_AUDIT.md` (read 80/719 lines + section headers → ~15k tokens saved).
  - Skipped `package-lock.json`, `node_modules/`, `dist/`, `docs/demo-day-deck.html`, `Spark2Ship-RSL-2-Day-AI-Build-Challenge.pdf`, `prompts/*`, and all 26 PNG screenshots (deferred selectively to Phases 1 & 4).

---

**Next Phase:** **PHASE 1 — UI/UX Competitive Audit** (`AUDIT/PHASE-1.md`). Waiting for approval.
