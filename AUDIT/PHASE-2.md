# PHASE 2 — Critical Workflow & Functional Audit

**Date:** 2026-11-30
**Baseline Commit:** `c5989d2` on `rentex`
**Scope:** End-to-end journey (`Property → Building → Floor → Unit → Tenant → Agreement → Invoice → Payment → Receipt → Dashboard`) + P1 WhatsApp Click-to-Chat workflow. Non-destructive `npm test` executed; no source code or `data/rentex.db` modified.

---

## 1. Verified Working Functionality

### Automated Test Execution (`npm test`)
Executed `vitest run` cleanly against isolated `os.tmpdir()` databases (`data/rentex.db` untouched):
- **6/6 test files passed, 42/42 tests passed** in `1.23s`:
  - `src/shared/phone.test.ts` (11/11) — Bangladesh `01X`, `+8801X`, `8801X`, spaces/dashes, invalid/empty rejection.
  - `src/shared/reminders.test.ts` (10/10) — EN/বাংলা month labels, 7-field template content, UTF-8 `encodeURIComponent` `wa.me` links.
  - `src/shared/utils.test.ts` (8/8) — BDT paisa formatting (`৳`), calendar-date preservation, `parseCurrency`.
  - `src/server/routes/reminders.test.ts` (6/6) — Reminder eligibility (`issued`/`partial`/`overdue` with `outstanding > 0`), `paid`/`void`/`draft` rejection, `opened_whatsapp` persistence.
  - `src/server/routes/rental.test.ts` (5/5) — `outstanding = total - sum(posted payments)`, reversed payment exclusion, no double-count, org isolation on invoices/tenants.
  - `src/server/routes/api.test.ts` (2/2) — HTTP `app.inject()` full hierarchy creation, cross-org 404 isolation, payment idempotency retry, partial-to-paid transitions, WhatsApp `opened_whatsapp` + paid-invoice 400 guard, production `COOKIE_SECRET` check.

### Resolved Prior-Audit Blockers (`docs/IMPLEMENTATION_READINESS_AUDIT.md`, 11:21 Snapshot)
Static inspection confirms all critical P0 backend blockers from the 11:21 readiness audit were resolved prior to `c5989d2`:
- **`C1`–`C4` (Auth guard, Payments status filter, `updated_at` columns):** Fixed (`requireOrgAccess(sessionId)`, comma-separated `status` parsing in `rental.ts:39-47`, `ensureColumnExists` + schema in `database.ts:219,249,337-338`).
- **`F1`–`F3`, `F7`, `F9`–`F10` (Financial integrity):** Payment route verifies invoice belongs to selected `tenantId` (`rental.ts:461`), blocks `void`/`draft`/`paid`/overpayments (`rental.ts:465-479`), enforces `idempotency_key` unique index (`database.ts:340`, `rental.ts:423-436`), excludes `draft`/`void` from reports (`reports.ts:45,274,364,458,582`), blocks unit delete if any agreement exists (`properties.ts:775-783`), and keeps void/draft invoices void on payment reversal (`rental.ts:547`).
- **`S2` (Agreement cross-org update):** Fixed (`tenants.ts:352-377` checks `organization_id` on swapped `unitId`/`tenantId`).
- **`R1`–`R5` (Monthly filter params, Owner statement duplicate key, Dhaka dates):** Fixed (`reports.ts:449-504,624`, `shared/utils.ts:46-114`).

### Verified Core Workflow & P1 Reminder Mechanics
- **Schema & Relational Integrity (`src/server/db/database.ts`):** `foreign_keys = ON`, `UNIQUE(floor_id, unit_number)`, partial unique index `idx_active_agreement_per_unit` preventing concurrent active leases per unit, `UNIQUE(agreement_id, billing_period_start, billing_period_end)` preventing duplicate monthly invoices.
- **Portfolio CRUD (`src/server/routes/properties.ts`):** Owner ↔ Property org matching enforced on `POST` & `PATCH` (`L210,253`); delete guards block deleting Owners with properties, Properties with buildings, Buildings with floors, Floors with units, and Units with agreement history.
- **WhatsApp Click-to-Chat P1 (`src/shared/phone.ts`, `src/shared/reminders.ts`, `src/server/routes/reminders.ts`):**
  - Server-derived `outstandingPaisa = Math.max(0, total_paisa - sum(posted payments))` (`reminders.ts:45-52`).
  - Role check (`admin`, `property_manager`, `accountant`, `staff`) blocks `owner` (`reminders.ts:183`).
  - Status hardcoded server-side to `'opened_whatsapp'`; SMS hardcoded `{ enabled: false, label: 'Coming Soon' }` with zero provider endpoints.
  - Both EN and বাংলা templates include all 7 required fields and UTF-8 `encodeURIComponent` encoding.

---

## 2. Broken / Defective Functionality

| ID | Severity | Defect | Evidence | Impact on Demo / Workflow |
|---|---|---|---|---|
| **WF-1** | **Critical** | **Billing period upper-bound excludes December 2026 invoices on Demo Day (Dec 1, 2026)** | `reports.ts:44,275,365,583`; `DashboardPage.tsx:60`; `InvoicesPage.tsx:121` | `reports.ts` filters `ri.billing_period_start >= startDate AND ri.billing_period_end <= endDate`. On Dec 1 (`endDate = 2026-12-01`), generating Dec rent (`2026-12-01`..`2026-12-31`) fails `billing_period_end <= '2026-12-01'`. Newly billed Dec rent **vanishes** from Dashboard `Rent Billed`, Property Report, Tenant Report, and Owner Statement! |
| **WF-2** | **High** | **Property Report drops 0-unit property expenses & diverges from Dashboard `Collected`** | `reports.ts:242,279-290` vs `reports.ts:47-50` | (a) `if (unitIds.length === 0) continue;` skips `propExpenses` for properties without units; (b) Property Report sums payments tied to period invoices regardless of `paid_at` date, whereas Dashboard sums `paid_at` in `startDate..endDate`—causing Dashboard ≠ Property Report totals. |
| **WF-3** | **High** | **WhatsApp `opened_whatsapp` persisted *before* popup check** | `InvoicesPage.tsx:168-179`; `reminders.ts:181-238` | Client awaits `POST /reminders/whatsapp` before `window.open()`. Async `fetch` increases popup-blocker risk AND records `opened_whatsapp` even when `!popup` blocks navigation (violates `ACCEPTANCE_TESTS.md` G.20). |
| **WF-4** | **High** | **Agreement Edit locked in UI & Expense Unit dropdown unimplemented** | `AgreementsPage.tsx:310,323,350`; `ExpensesPage.tsx:273-277,289`; `UnitsPage.tsx:326` | Editing agreements is disabled when 0 vacant units exist; `step="100"` blocks valid non-100 BDT values; Expenses cannot select a unit in UI. |
| **WF-5** | **Medium** | **Agreement `PATCH` unit-swap / Tenant `inactive` state drift** | `tenants.ts:132-146,296,352-417` | `PATCH /agreements/:id` with a changed `unitId` doesn't update old/new `occupancy_status` or run in a transaction; combining `status: 'terminated'` with other fields drops the other updates; `POST /agreements` doesn't reject `'maintenance'` units directly; `PATCH /tenants/:id` (`inactive`) leaves active agreements/unit `'occupied'` (unlike `/move-out`). |
| **WF-6** | **Medium** | **Invoice generation silently overwrites custom `billingPeriodEnd`** | `rental.ts:248` | `getBillingPeriod(input.billingPeriodStart, ...)` ignores `input.billingPeriodEnd` and forces full calendar month dates. |
| **WF-7** | **Medium** | **`overdue` status never transitions automatically or via seed** | `grep "overdue" src/`; `seed.ts:278-280` | No code marks past-due `issued`/`partial` invoices (`due_date < today`) as `'overdue'`. Seeded Nov 2026 invoices (`due_date: 2026-11-05`) stay `'partial'`; `'overdue'` filter always returns 0 rows. |
| **WF-8** | **Medium** | **No Receipt view/modal after Payment** | `PaymentsPage.tsx`; `USER_WORKFLOWS.md` Step 5 | Recording a payment yields a toast + table row only; no itemized BDT receipt view/print. |
| **WF-9** | **Low** | **Minor fragility & doc drift** | `seed.ts:266,311,331,362-368`; `rental.ts:62,329,634`; `reminders.ts:212` | (a) Seed expenses end `2026-08-01`, so default 30-day Dashboard initially displays `Expenses: ৳0.00` on Dec 1; (b) `seed.ts` `new Date(str).setDate()` is TZ-host sensitive; (c) `rent_reminders.message_text` stores edited body vs `DATABASE_SCHEMA.md` advice; (d) fragile SQL `.replace()` count queries in `rental.ts`. |

---

## 3. Unverified Assumptions & Test Coverage Gaps

1. **Zero automated tests on all 5 reporting/dashboard endpoints** (`/api/dashboard/metrics`, `/api/reports/{property,tenant,monthly,owner-statement}`) — which allowed **WF-1** & **WF-2** to go undetected.
2. **Zero automated tests on agreement `PATCH` edits/unit-swaps, `POST /tenants/:id/move-out`, expense unit filtering, and `owner` role 403 on reminders.**
3. **Full browser E2E post-`c5989d2`:** `DEVLOG.md` verified login, dashboard, and invoices via Playwright at 390px/1280px, leaving live browser CRUD on `Properties`, `Units`, `Tenants`, `Agreements`, `Payments`, `Expenses`, `Reports`, and `Settings` unexecuted in this audit pass.
4. **Physical WhatsApp handoff (`https://wa.me/...`):** URL construction and UTF-8 Bangla encoding are unit-tested (`10/10`), while real-device WhatsApp Web / mobile app handoff remains an operational pre-demo check.

---

## 4. Critical Demo Day Risks (December 1, 2026)

1. **Demo Day Invoice Disappearance (`WF-1`):** During Step 5 of `docs/DEMO_SCRIPT.md`, generating December rent on `2026-12-01` will NOT appear in Dashboard `Rent Billed` or Property/Owner Reports because `endDate` defaults to `2026-12-01 < 2026-12-31`.
2. **Popup Blocker False `opened_whatsapp` Log (`WF-3`):** Demonstrating reminders in a browser with popup protection can log `opened_whatsapp` even if WhatsApp never opened.
3. **Form Validation / Edit Lock During Live Entry (`WF-4`):** Editing an agreement when demo portfolio units are occupied or entering non-100 BDT expenses (`৳2,350`) fails in browser.
4. **Initial `৳0.00` Expenses on Default 30-Day Dashboard (`WF-9`):** Seeded expenses stop in August 2026; opening Dashboard on Dec 1 shows `Expenses: ৳0.00` before adding a live expense unless a Nov/Dec expense or `YTD` preset is used.

---

## 5. Smallest Safe Fixes

| Target | Smallest Safe Fix | Risk |
|---|---|---|
| **WF-1** | Change invoice period overlap filter in `reports.ts` (`dashboard`, `property`, `tenant`, `owner-statement`) from `ri.billing_period_start >= ? AND ri.billing_period_end <= ?` to `ri.billing_period_start <= ? AND ri.billing_period_end >= ?` (overlap with selected range, or filter `billing_period_start BETWEEN startDate AND endDate` for billing-month inclusion) + add vitest test for Dec 1 Demo Day scenario. | Low |
| **WF-2** | Move `if (unitIds.length === 0)` guard after `propExpenses` in `reports.ts:242` (or keep empty `units`/`agreements`/`invoices` arrays), and align Property Report `paymentsCollected` `paid_at` window or label clearly. | Low |
| **WF-3** | In `InvoicesPage.tsx`, compute `buildWhatsAppUrl(reminderContext.phone.normalized, reminderForm.messageText)` and call `window.open(...)` **synchronously** inside button click; only call `POST /reminders/whatsapp` when `popup !== null`, and display clickable `<a>` fallback if blocked. | Low |
| **WF-4** | Fix `AgreementsPage.tsx`, `ExpensesPage.tsx`, `UnitsPage.tsx` (`!editingAgreement` guard, `step="1"`, `|| 0`, remove extra `৳`, wire `unitApi.list` in `ExpensesPage`). | Low |
| **WF-5** | Reject `'maintenance'` units in `POST /agreements`; wrap `PATCH /agreements/:id` unit swap in `withTransaction` updating old/new `occupancy_status` and avoid early return dropping sibling fields. | Low–Med |
| **WF-7** | Optional lightweight `due_date < currentDhakaDate` display badge (`Overdue` indicator in UI or dynamic status query) without risky bulk mutations. | Low |
| **WF-8** | Add clean `@media print` Receipt modal on `PaymentsPage` reusing existing payment/invoice fields (0 backend changes required). | Low |

---

## 6. Token Consumption Report (Phase 2)

*Note: Runtime harness does not expose exact token telemetry; estimates below use ~4 chars/token.*

- **Estimated Input Tokens:** ~25,100
  - `AUDIT/PROGRESS.md` (~0.7k)
  - `src/shared/{phone,reminders,utils}.ts`, `src/server/routes/reminders.ts`, `src/server/db/database.ts` (~5.8k)
  - `src/server/routes/{rental,reports,tenants}.ts` (~13.5k)
  - `src/server/utils/validation.ts` + `seed.ts` lines 240–360 (~1.9k)
  - `bash` outputs (`npm test`, `properties.ts` slices, targeted `grep` probes) (~3.2k)
- **Estimated Output Tokens:** ~4,300 (`AUDIT/PHASE-2.md`, updates to `AUDIT/PROGRESS.md`, `todo.md`, `DEVLOG.md`, response summary)
- **Estimated Total Tokens:** **~29,400 tokens** (within Phase 2 budget of 21.5k–31.0k)
- **Actual Usage:** Not exposed by runtime harness.
- **Unnecessary Work Avoided:**
  - Inspected `properties.ts` (~220/790 lines via `sed` + `grep`) and `seed.ts` (~120/403 lines + `grep`) selectively instead of full-file reads.
  - Ran `npm test` + extracted `describe`/`it` test names via `grep` instead of reading ~900 lines across 6 test files.
  - Deferred `auth.ts`, `organizations.ts`, `utils/auth.ts`, and `src/server/index.ts` deep inspection to Phase 3.

---

**Next Phase:** **PHASE 3 — Security, Code Quality & Deployment Audit** (`AUDIT/PHASE-3.md`). Waiting for approval.
