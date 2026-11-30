# RenTEX Implementation Readiness & Quality Audit

**Audit snapshot:** 2026-11-30, 11:08-11:21 Asia/Dhaka
**Branch:** `rentex` (no commits; all files untracked)
**Audit mode:** read-only static review plus non-destructive typecheck and read-only SQLite inspection. No application code, `src/`, `todo.md`, or existing documentation was modified.
**Verdict:** **NOT DEMO-READY** at this snapshot.

> This is a moving snapshot. Claude Code was actively editing `src/` and `todo.md` during the audit. Several files changed between 11:08 and 11:21. Line numbers below refer to the 11:16-11:21 snapshot and may move. Re-verify every finding before patching.

---

## 0. Scope, method and verification limits

### What was inspected

- Git state, branch, working tree and file timestamps.
- All server route modules, database schema/migrations, seed data, auth utilities and validation schemas under `src/server/`.
- Shared money, date and type utilities under `src/shared/`.
- Client shell, auth hook, API client and all page components under `src/client/`.
- Product, architecture, schema, workflow, acceptance-test and demo documentation under `docs/`, plus `PLAN.md`, `README.md`, `DEVLOG.md` and `todo.md`.
- Package manifests and TypeScript/Vite configuration.

### What was run, and what was not

- `npm run typecheck` was run after Claude Code installed dependencies. It failed with exit code 2 and 357 `error TS` lines across 24 files.
- `npx tsc -p tsconfig.server.json --noEmit` was run. It failed, including TS6059 `rootDir` errors.
- `data/rentex.db` was inspected read-only with `sqlite3` PRAGMAs and `COUNT(*)`. It has all tables but zero rows.
- No `npm run build`, `npm run lint`, `npm run test`, seed, server start, migration-on-empty-database, browser test or device test was run.
- Dependencies are now installed (`node_modules/`, `package-lock.json` appeared at 11:18), and `data/rentex.db` now exists (created 11:18). These were absent when the audit started.
- Findings marked **NEEDS VERIFICATION** still require a running server, a browser or a deployed environment.
- No production data or external system was touched. The database was opened read-only; no row was written. No destructive Git operation was performed.

### Classification used

- **IMPLEMENTED:** a complete static code path exists for the requirement, with no blocking defect found in this review. Runtime still needs verification.
- **PARTIALLY IMPLEMENTED:** some layers exist, but the workflow is incomplete, broken, or missing a required guard.
- **NOT IMPLEMENTED:** no code path exists.
- **NEEDS VERIFICATION:** static review cannot determine whether it works; build, runtime, browser or device testing is required.

---

## 1. Executive summary

RenTEX has a credible P0 foundation: a normalized SQLite schema for organizations, owners, properties, buildings, floors, units, tenants, agreements, invoices, payments and expenses; integer-paisa money fields; organization-scoped queries in most routes; an audit-log table; a seeded demo dataset; and a responsive Preact/Tailwind shell. The documentation is unusually strong for a pre-implementation project and the acceptance criteria are concrete.

That foundation is not yet a working MVP. At this snapshot, the application cannot complete its core demo workflow:

1. **Every protected API route fails authorization.** All routes call `requireOrgAccess(sessionId, '')`, while the helper compares the empty string with the real organization UUID from the session. Every protected read and write throws before reaching its handler.
2. **The Payments page cannot load.** The client requests `status=issued,partial,overdue`, but the server validates a single enum value and rejects the comma-separated string.
3. **Payment reversal and expense edit/void fail at SQL level.** The `payments` and `expenses` tables have no `updated_at` column, but both update paths write `updated_at`.
4. **A fresh organization cannot build the property hierarchy from the UI.** Property CRUD exists, but the "Add Building" button is a no-op, there is no floor creation UI, and units require a floor. Owner management is API-only.
5. **Several financial reports are wrong by construction.** Property and tenant reports include draft/void invoices in billed and outstanding totals; the monthly report's property filter binds parameters in the wrong order; the owner statement has a duplicate `expenses` key; and client/server date defaults are not consistently Asia/Dhaka.
6. **The project does not typecheck or build.** `npm run typecheck` fails with 357 errors across 24 files. `@fastify/static` is imported but not declared, `tsconfig.server.json` uses a `rootDir` that excludes imported shared files (TS6059), `App.tsx` references an unimported type, and the owner statement has a duplicate object key (TS1117).
7. **The demo database was empty at the 11:21 snapshot.** `data/rentex.db` existed with all tables but zero rows. A seed then ran at 11:27 and produced 1 organization, 2 properties, 110 invoices, 110 posted payments and 7 expenses, so demo data now exists; it is still not idempotent and is hardcoded to Jan-Nov 2026.
8. **There are no tests.** Zero test files, no Vitest configuration, no test database helper and no CI. The acceptance-test document is entirely unchecked.

The P1 WhatsApp reminder slice is **not implemented**: no table, endpoint, phone-normalization utility, template builder, preview UI, history UI or tests. That is consistent with the documented priority rule (do not start P1 while P0 is broken), but it means reminder work cannot be demoed.

### Readiness scorecard

| Area | Status | Summary |
|---|---|---|
| P0 backend | **RED** | Auth guard blocks all protected routes; payment reversal and expense correction fail; invoice/report logic has defects. |
| P0 frontend | **RED** | Payments page contract mismatch; no building/floor/owner creation UI; invoice detail is a no-op; tenant delete is a no-op. |
| Financial integrity | **RED** | Cross-tenant invoice allocation is possible; no idempotency; void/paid invoices are not rejected; unallocated payments are undefined; reports include void/draft. |
| Organization isolation | **AMBER/RED** | Most queries filter by organization, but the central guard is broken and agreement update can cross organization boundaries. |
| Roles and authorization | **AMBER** | Role checks exist on writes, but property-manager assignment, owner read-only scope and session-role freshness are missing. |
| Reporting | **RED** | Void/draft inclusion, monthly filter parameter order, owner statement duplicate key and Dhaka date handling are defective. |
| Audit history | **AMBER** | `audit_logs` is written for many actions, but member/auth events are not audited and there is no audit UI/API. |
| Money representation | **GREEN (static)** | Integer paisa in schema, Zod integer validation and client x100 conversion. No tests. |
| BDT / Asia-Dhaka | **AMBER** | Server formatting helpers exist, but client defaults and some report dates use UTC or server-local time. |
| Responsive UI | **NEEDS VERIFICATION** | Responsive classes and a mobile sidebar exist; no browser/device test was run. |
| Build/deploy | **RED** | 357 typecheck errors; missing `@fastify/static`; TS6059 and TS1117; no `.gitignore`. |
| Seed/demo data | **AMBER** | Seed ran at 11:27 and produced 1 org, 2 properties, 110 invoices, 110 payments, 7 expenses. Still not idempotent and hardcoded to Jan-Nov 2026. |
| Tests | **RED** | No automated tests at all. |
| Documentation | **GREEN** | Requirements, acceptance criteria and reminder scope are documented and internally consistent. |
| P1 reminders | **NOT STARTED** | No implementation. Correctly deferred, but not demoable. |

### Top blockers, in order

1. Fix `requireOrgAccess` / `requireRole` organization handling and add a regression test.
2. Fix the Payments page status-filter contract.
3. Add `updated_at` to `payments` and `expenses` (or stop writing it), then verify reversal and expense void.
4. Enforce payment-to-invoice tenant/organization/status rules and add idempotency; define unallocated payments and credits.
5. Make the project build and start: install dependencies with a lockfile, add `@fastify/static`, fix `tsconfig.server.json`, fix `App.tsx`, create the data directory, and run typecheck/build.
6. Fix invoice period derivation and Dhaka date handling so monthly invoices are correct and duplicate-safe.
7. Fix report queries and the owner statement before showing any financial number.
8. Complete the P0 hierarchy UI: owners, buildings, floors, units, invoice detail and expense void.
9. Make seeding repeatable and verify the demo dataset from a clean database.
10. Add and run the critical financial, authorization and end-to-end tests.

---

## 2. Requirements implementation matrix

| # | Requirement | Status | Evidence | Main gap / demo impact |
|---|---|---|---|---|
| A1 | Authentication and session login | **PARTIALLY IMPLEMENTED** | `src/server/routes/auth.ts:18-190`; `src/server/utils/auth.ts:17-47`; `src/client/pages/LoginPage.tsx` | Register/login/logout/me exist, but every protected route fails because of the organization guard (A2). |
| A2 | Organization-scoped authorization | **PARTIALLY IMPLEMENTED** | `src/server/utils/auth.ts:87-103`; 23 calls with `''` across `organizations.ts`, `properties.ts`, `rental.ts`, `reports.ts`, `tenants.ts` | `requireOrgAccess(sessionId, '')` compares `''` with the session UUID. All protected routes throw. `requireRole` inherits the same failure. |
| A3 | Individual landlord setup | **PARTIALLY IMPLEMENTED** | `src/server/routes/auth.ts:55-61` auto-creates the primary owner; `src/client/pages/RegisterPage.tsx:176-200` | Registration creates the owner, but the workspace is unusable until the auth guard is fixed. |
| A4 | Property management company setup | **PARTIALLY IMPLEMENTED** | Organization type enum in `src/shared/constants.ts:7-10`; `src/server/routes/organizations.ts` | Multiple-owner backend exists, but there is no owner-management UI and invited users cannot log in. |
| A5 | Multiple property owners | **PARTIALLY IMPLEMENTED** | Owner CRUD: `src/server/routes/properties.ts:16-100`; owner selection in `src/client/pages/PropertiesPage.tsx:260-264`; reports read owners in `ReportsPage.tsx:80-91` | `ownerApi.create/update/delete` are never called by the client. A management company cannot add a second owner through the UI. |
| B1 | Properties | **PARTIALLY IMPLEMENTED** | `src/server/routes/properties.ts:112-271`; `src/client/pages/PropertiesPage.tsx:50-140` | Property create/edit/delete UI exists. List/detail reads are organization-scoped. |
| B2 | Buildings | **PARTIALLY IMPLEMENTED** | Backend: `properties.ts:273-397`; UI: `PropertiesPage.tsx:194-250` | "Add Building" is an empty click handler (`PropertiesPage.tsx:201-204`). No building create/edit/delete UI. |
| B3 | Floors | **PARTIALLY IMPLEMENTED** | Backend: `properties.ts:400-525`; UI only lists floors in `UnitsPage.tsx:48-53` | No floor create/edit/delete UI. A fresh organization cannot create the floor required by a unit. |
| B4 | Rental units | **PARTIALLY IMPLEMENTED** | Backend: `properties.ts:527-678`; UI: `UnitsPage.tsx:40-120` | Unit CRUD UI exists but depends on pre-existing floors. Unit delete can cascade financial history (see F9). |
| C1 | Tenant registration | **PARTIALLY IMPLEMENTED** | `src/server/routes/tenants.ts:10-131`; `src/client/pages/TenantsPage.tsx:70-100` | Create/edit works statically; delete is explicitly "Not implemented" (`TenantsPage.tsx:92-99`). No tenant detail/move-out workflow. |
| C2 | Rental agreements | **PARTIALLY IMPLEMENTED** | `src/server/routes/tenants.ts:134-336`; `src/client/pages/AgreementsPage.tsx` | Create/terminate and active-overlap guard exist. Update does not validate new unit/tenant ownership or vacancy, and only `terminated` frees the unit. |
| D1 | Monthly rent invoice generation | **PARTIALLY IMPLEMENTED** | `src/server/routes/rental.ts:139-264`; `src/client/pages/InvoicesPage.tsx:70-110` | Generation and preview exist. Client date defaults are off by one day in Dhaka; the server trusts the client period; no invoice detail or void workflow. |
| D2 | Duplicate invoice prevention | **PARTIALLY IMPLEMENTED** | `src/server/routes/rental.ts:170-179`; unique index `src/server/db/database.ts:200` | Only an exact `(agreement_id, start, end)` duplicate is blocked. A different end date for the same month creates a second invoice. |
| E1 | Full and partial payments | **PARTIALLY IMPLEMENTED** | `src/server/routes/rental.ts:336-416`; `src/client/pages/PaymentsPage.tsx` | Create and status recalculation exist, but the page's status filter is rejected, invoice-tenant match is not checked, and void/paid invoices are not rejected. |
| E2 | Payment reversal | **PARTIALLY IMPLEMENTED** | `src/server/routes/rental.ts:419-463` | The update writes `payments.updated_at`, which does not exist. Reversal fails at SQL level. |
| E3 | Payment retry safety | **NOT IMPLEMENTED** | `src/server/routes/rental.ts:336-415` | No idempotency key, no unique request key, no duplicate detection. Acceptance test D and architecture section both require it. |
| F1 | Outstanding balance calculation | **PARTIALLY IMPLEMENTED** | Invoice list/detail: `rental.ts:71-78,117-132`; dashboard: `reports.ts:56-67` | Invoice-level derivation from posted payments is correct in principle, but reports include draft/void invoices and can produce negative outstanding. No reconciliation endpoint. |
| F2 | Advance payments / tenant credit | **NOT IMPLEMENTED** | `src/server/utils/validation.ts:109-116`; `PaymentsPage.tsx:247-255` | The UI offers an "unallocated" payment, but there is no credit model. Dashboard counts it; invoice/report outstanding ignores it. |
| G1 | Expense tracking | **PARTIALLY IMPLEMENTED** | `src/server/routes/rental.ts:466-677`; `src/client/pages/ExpensesPage.tsx` | Create/categories work statically. Edit/void fail because `expenses.updated_at` does not exist. Status transitions are unguarded. |
| H1 | Dashboard metrics | **PARTIALLY IMPLEMENTED** | `src/server/routes/reports.ts:10-95`; `src/client/pages/DashboardPage.tsx` | Metrics come from the database, not hardcoded. Default dates are UTC; net income is cash collected minus expenses, not the documented recognized-income basis; recent activity is a placeholder. |
| H2 | Property reports | **PARTIALLY IMPLEMENTED** | `src/server/routes/reports.ts:98-230`; `ReportsPage.tsx:93-108` | Report exists, but invoices are not filtered by status and outstanding includes draft/void invoices. |
| H3 | Tenant reports | **PARTIALLY IMPLEMENTED** | `reports.ts:233-314` | Same status problem; only active agreements are included, so moved-out tenant history is excluded. |
| H4 | Monthly reports | **PARTIALLY IMPLEMENTED** | `reports.ts:317-392` | Property-filtered queries bind parameters in the wrong order. Month end date uses server-local time. |
| H5 | Owner statements | **PARTIALLY IMPLEMENTED** | `reports.ts:395-479` | Duplicate `expenses` key in the property report object corrupts the summary and is a TypeScript error. |
| I1 | Organization-level data isolation | **PARTIALLY IMPLEMENTED** | Most queries include `organization_id`; central guard `auth.ts:87-95`; agreement update `tenants.ts:283-335`; payment create `rental.ts:343-368` | The guard currently denies all access. Once fixed, agreement update can link a unit/tenant from another organization, and payments can be applied to another tenant's invoice. |
| I2 | Role-based access | **PARTIALLY IMPLEMENTED** | `src/server/utils/auth.ts:98-103`; role lists in route handlers | Role checks exist on writes. Property-manager "assigned properties" and owner read-only scope are not modeled. Session role can be stale until re-login. |
| J1 | Audit history | **PARTIALLY IMPLEMENTED** | `src/server/db/database.ts:266-278,353-377`; route `auditLog` calls | Financial and property writes are audited. Member invite/update/remove and auth events are not. No audit UI/API. |
| K1 | BDT and integer money | **IMPLEMENTED (static)** | `INTEGER` paisa columns in `database.ts`; `.int()` in `validation.ts`; x100 conversion in `PaymentsPage.tsx:261` and `ExpensesPage.tsx:289` | No floating-point storage found. Display conversion only. No tests. |
| K2 | Asia/Dhaka business dates | **PARTIALLY IMPLEMENTED** | Server helpers in `src/shared/utils.ts:30-81`; UTC defaults in `reports.ts:20-21`, `DashboardPage.tsx:26-27`, `ReportsPage.tsx:59-60`; month end `reports.ts:339` | Server has Dhaka helpers, but several client/server defaults still use UTC or server-local time. Acceptance test E requires Dhaka dates. |
| L1 | Responsive mobile/desktop UI | **NEEDS VERIFICATION** | `src/client/components/Layout.tsx:24-70,149-152`; responsive Tailwind classes across pages | Mobile sidebar and responsive classes exist. No browser or device test was run; no screenshots or viewport checks. |
| M1 | WhatsApp Click-to-Chat reminders | **NOT IMPLEMENTED** | No `rent_reminders` table, no reminder route, no phone-normalization utility, no preview/history UI; only a settings text mention at `SettingsPage.tsx:238` | The P1 slice is documented but absent. `InvoicesPage.tsx:190` "View" is a no-op, so there is no invoice detail surface for reminders. |
| M2 | Disabled SMS "Coming Soon" | **NOT IMPLEMENTED** | No SMS UI or channel object | Not present. |
| N1 | Demo seed data | **PARTIALLY IMPLEMENTED** | `src/server/db/seed.ts` | Creates DB-backed demo data, but repeated seeding accumulates records and hardcodes Jan-Nov 2026. No `data/` directory. |
| O1 | Automated tests | **NOT IMPLEMENTED** | `find` found 0 `*.test.*` / `*.spec.*` files; no Vitest config; no CI | No unit, integration, authorization or E2E tests. |
| O2 | Build and deployment | **BLOCKED (verified)** | `package.json`; `tsconfig.server.json`; `src/server/index.ts:59`; `src/client/App.tsx:18-20`; `src/server/db/database.ts:9` | `npm run typecheck` fails with 357 errors; missing `@fastify/static`; TS6059; TS1117; no `.gitignore`; 22,293 untracked entries. |

---

## 3. Critical financial and security risks

### 3.1 Blocking runtime and build defects

#### C1. All protected routes fail authorization

- **Where:** `src/server/utils/auth.ts:87-95`.
- **Callers:** 23 calls pass `''`, for example `src/server/routes/rental.ts:13,96,223,269,468,500`, `properties.ts:18,114,143,275,402,529`, `tenants.ts:12,42,136,180,341`, `reports.ts:12,100,235,319`, `organizations.ts:12,29`.
- **Why it fails:** `requireOrgAccess` compares `user.organization_id !== organizationId`. The session stores a real UUID (`createSession` at `auth.ts:17-27`), while every caller passes `''`. The comparison always fails. `requireRole` delegates to the same helper (`auth.ts:98-103`), so every protected write fails too.
- **Impact:** After login, dashboard, properties, units, tenants, agreements, invoices, payments, expenses, reports and settings all return errors. Only `/health`, `/api/auth/me`, `/api/auth/organizations` and `/api/auth/switch-organization` can work.
- **Note:** The same bug currently masks the isolation defects below by denying everything. Fixing it without fixing those defects would expose them.
- **Fix direction:** Make the organization implicit from the session (`requireOrgAccess(sessionId)`), or accept an optional organization ID only when it is compared to the session organization. Add a regression test that calls a protected endpoint with a valid session and with a foreign organization ID.

#### C2. Payments page cannot load

- **Where:** `src/client/pages/PaymentsPage.tsx:63` sends `invoiceApi.list({ status: 'issued,partial,overdue' })`.
- **Server:** `src/server/routes/rental.ts:16-24` validates `status` as a single `z.enum([...])`.
- **Impact:** Zod rejects the comma-separated value; the `Promise.all` in `loadData` rejects; the page shows "Failed to load data" and no payments. This blocks the core rent-collection demo even after C1 is fixed.
- **Fix direction:** Either accept a comma-separated status list on the server (split, validate each, use `IN`), or send one status/no status from the client. Align the API client type and add a contract test.

#### C3. Payment reversal fails because `payments.updated_at` does not exist

- **Schema:** `src/server/db/database.ts:205-221` defines `payments` with `created_at` but no `updated_at`.
- **Update:** `src/server/routes/rental.ts:433-436` runs `UPDATE payments SET status = ?, updated_at = ? WHERE id = ?`.
- **Impact:** SQLite raises "no such column: updated_at"; the transaction rolls back. `PaymentsPage.tsx:114-125` cannot reverse a payment. Acceptance test D ("Reverse a payment and verify balances recalculate") fails.
- **Fix direction:** Add `updated_at` in a versioned migration and include it in inserts, or remove the column from the update. Do not rely on `CREATE TABLE IF NOT EXISTS` to add a column to an existing database.

#### C4. Expense edit and void fail because `expenses.updated_at` does not exist

- **Schema:** `src/server/db/database.ts:233-251` defines `expenses` without `updated_at`.
- **Update:** `src/server/routes/rental.ts:656-671` appends `updated_at = ?` for every PATCH.
- **Impact:** Editing or voiding an expense fails. `ExpensesPage.tsx:138` calls `expenseApi.update(expenseId, { status: 'voided' })`; the UI's void action cannot work. This violates the required correction/audit workflow.
- **Fix direction:** Add the column via migration, or remove it from the dynamic update. Add a test for create -> edit -> void -> report exclusion.

#### C5. Build and bootstrap blockers

- **Typecheck fails:** `npm run typecheck` exits 2 with 357 errors across 24 files. The failure is not cosmetic; it includes missing modules, missing type imports, bad argument types and a duplicate object key.
- **Missing dependency:** `src/server/index.ts:59` dynamically imports `@fastify/static`, but `package.json` does not declare it. Production start/build fails.
- **Server `rootDir`:** `tsconfig.server.json` sets `"rootDir": "src/server"`, but server files import `../../shared/*` (for example `src/server/utils/auth.ts:3`, `src/server/routes/rental.ts:4`). `npx tsc -p tsconfig.server.json --noEmit` fails with TS6059 because shared files are outside `rootDir`.
- **Client type error:** `src/client/App.tsx:18` imports `Toaster`, which `Toaster.tsx` does not export; `App.tsx:20` uses `ComponentChildren` without importing it. `tsc --noEmit` fails; Vite's esbuild step may still bundle because types are erased, so this can hide until typecheck/CI.
- **Server type error:** `src/server/routes/reports.ts:463` and `:467` define the same `expenses` key twice in one object literal. TypeScript reports TS1117; if transpiled without typechecking, the later array value wins and the summary arithmetic is corrupted.
- **Database directory:** the default path is `data/rentex.db` (`src/server/db/database.ts:9`). The directory now exists and migrations have created all tables, but the database has zero rows in `organizations`, `users`, `rent_invoices`, `payments` and `expenses`. The seed has not been run or did not persist.
- **Repository hygiene:** no `.gitignore`; `data/`, `node_modules/`, `dist/` and `.env` are not excluded. `git status` reports 22,293 untracked entries and there are no commits.
- **Unused session plugin:** `src/server/index.ts:4,36-44` registers `@fastify/session`, while authentication uses its own `sessions` table and a cookie named `session`. The plugin is unused, adds an in-memory store and a second session cookie (`sessionId`), and should be removed or reconciled. This is not a proven break, but it is unnecessary complexity in the auth path.

### 3.2 Financial integrity risks

#### F1. Payment can be applied to another tenant's invoice

- **Where:** `src/server/routes/rental.ts:343-368`.
- **What is checked:** tenant belongs to the organization; invoice belongs to the organization.
- **What is not checked:** the invoice's agreement tenant equals `input.tenantId`; the invoice status is payable; the invoice is not void/paid.
- **Impact:** A payment recorded for tenant A can be posted against tenant B's invoice. The invoice status is then recalculated from all posted payments (`rental.ts:391-409`). This corrupts both tenants' balances and reports. It is also an organization-isolation defect if a foreign tenant UUID is used with a local invoice.
- **Fix direction:** Join invoice -> agreement -> tenant in the validation query; require `agreement.tenant_id = input.tenantId`; reject `void`, `draft` and fully paid invoices; enforce inside the transaction.

#### F2. Void and paid invoices are not rejected

- **Where:** `rental.ts:351-368` selects only `id, total_paisa`; no status check.
- **Impact:** A payment can be posted to a `void` invoice and change its status to `partial`/`paid`, effectively resurrecting it. A payment can also be posted to a `paid` invoice if the stored status and payment sum disagree. This violates the documented rule that void invoices must not be paid or reminded.
- **Fix direction:** Load `status` and `total_paisa`; reject `void` and `draft`; reject when current posted sum already equals/exceeds total.

#### F3. No payment idempotency

- **Where:** `src/server/routes/rental.ts:336-415`; no idempotency column or unique constraint in `database.ts:205-221`.
- **Impact:** A double-click or network retry inserts two payments with different UUIDs. The second may be rejected only if it exceeds the invoice total; partial payments can be duplicated silently. Acceptance test D ("Retry a payment request and verify it is not double-posted") and `docs/TECHNICAL_ARCHITECTURE.md:117` require protection.
- **Fix direction:** Accept an idempotency key from the client, store it with a unique `(organization_id, idempotency_key)` constraint, and return the original result on retry. Alternatively, require a unique transaction reference per organization/payment method and enforce it.

#### F4. Unallocated payments and tenant credit are undefined

- **Where:** `paymentSchema` allows `invoiceId` to be null (`src/server/utils/validation.ts:109-116`); `PaymentsPage.tsx:247-255` explicitly offers "leave empty for unallocated"; `rental.ts:370-389` inserts such a payment.
- **Impact:** Dashboard `paymentsCollected` counts all posted payments (`reports.ts:50-54`), while invoice and report outstanding calculations only sum payments joined by invoice (`rental.ts:73-77`, `reports.ts:60-66`). Cash collected and outstanding therefore do not reconcile. There is no tenant-credit table, no allocation workflow and no documented rule for advances. This directly conflicts with `AGENTS.md` ("Define how advance payments and tenant credits are represented before implementing them").
- **Fix direction:** For the MVP, either remove the unallocated option and require an invoice, or add an explicit tenant-credit model with allocation and reporting rules. Do not leave a UI path that creates unallocated cash.

#### F5. Invoice generation trusts client-supplied periods

- **Where:** `src/server/routes/rental.ts:139-218`; validation only checks date format (`validation.ts:103-107`).
- **What is not checked:** `billingPeriodEnd >= billingPeriodStart`; the period is exactly one month; the start is the first day of a month; the period matches the agreement's `billing_day`; the due date belongs to the period.
- **What is stored:** the raw client `billingPeriodStart` and `billingPeriodEnd` (`rental.ts:192-194`), while the due date is computed from `billingPeriodStart` via `getBillingPeriod` (`rental.ts:181`; `src/shared/utils.ts:62-81`).
- **Impact:** A client can generate an invoice for an arbitrary range, a past due date, or a second invoice for the same month with a different end date. The unique index (`database.ts:200`) only blocks an exact pair. This is a duplicate-monthly-invoice risk and a billing-correctness risk.
- **Fix direction:** Accept a single billing month or period start, derive start/end/due on the server with Asia/Dhaka helpers, validate the agreement's billing day, and enforce a unique monthly key such as `(agreement_id, billing_month)`.

#### F6. Invoice generation transaction is not rollback-safe

- **Where:** `src/server/routes/rental.ts:165` calls `await withTransaction(async (database) => { ... })`.
- **Implementation:** `src/server/db/database.ts:347-351` wraps the callback in a synchronous better-sqlite3 transaction.
- **Why it matters:** An async callback returns a Promise. Errors inside it become rejected promises after the transaction wrapper has committed; the wrapper does not see a synchronous throw and cannot roll back. Partial invoice batches can persist.
- **Fix direction:** Use a synchronous callback (all current operations are synchronous) or implement explicit `BEGIN`/`COMMIT`/`ROLLBACK` around the awaited work. Add a test that forces a mid-batch failure and asserts zero invoices.

#### F7. Reports include draft and void invoices

- **Property report:** `reports.ts:157-165` selects invoices with no status filter; `193` sums all totals; `198-201` computes outstanding for every invoice.
- **Tenant report:** `reports.ts:268-287` has the same pattern.
- **Dashboard rent billed:** `reports.ts:43-47` sums all invoices, while outstanding filters `issued/partial/overdue` at `66`.
- **Impact:** Void/draft invoices inflate rent billed and outstanding; overpayments can make outstanding negative; the dashboard, property report and tenant report can disagree. This fails the "dashboard totals reconcile" acceptance test.
- **Fix direction:** Define the report population explicitly (for example, exclude `draft` and `void` everywhere), use `MAX(total - paid, 0)` or an explicit credit model, and add reconciliation tests across dashboard, property, tenant and owner reports.

#### F8. Net operating income uses a cash basis, not the documented basis

- **Where:** `reports.ts:77` and `reports.ts:380` compute `paymentsCollected - expenses`.
- **Documented definition:** `docs/PRODUCT_SPEC.md:98` defines net operating income as recognized rental income minus recorded operating expenses, with the chosen accounting basis documented.
- **Impact:** A month with billed rent but no collection shows negative net income; a month with a large advance collection shows inflated income. The owner statement at `docs/PRODUCT_SPEC.md:46` explicitly warns not to equate this with cash available.
- **Fix direction:** Choose and document one basis. For the demo, use recognized rent billed for the period minus recorded expenses, or clearly label the current metric as "cash surplus" and keep it separate from net operating income.

#### F9. Unit deletion can silently erase financial history

- **Where:** `src/server/routes/properties.ts:651-673` blocks only an active agreement, then deletes the unit.
- **Schema:** agreements cascade on unit delete (`database.ts:176-178`), invoices cascade on agreement delete (`201-202`), and payments set `invoice_id` to null (`219`).
- **Impact:** Deleting a unit with terminated agreements and historical invoices removes those invoices and unlinks payments. This violates the rule "Never silently delete financial records. Use void/reversal/correction workflows with audit history."
- **Fix direction:** Block deletion when any agreement, invoice or payment history exists; use an archived/inactive status instead. Audit the archive action. Also review property-level expense cascade (`database.ts:247`) when a property with no buildings is deleted.

#### F10. Payment reversal can resurrect a void invoice

- **Where:** `src/server/routes/rental.ts:447-456`.
- **Impact:** After reversal, the invoice status is recomputed to `issued`, `partial` or `paid` without checking whether the invoice was `void` or `draft`. A void invoice can become active again.
- **Fix direction:** Reject reversal updates for void/draft invoices or preserve their status. Record a reversal reason and timestamp; the current audit row only records `posted -> reversed`.

### 3.3 Security and organization isolation risks

#### S1. The central authorization guard is broken

See C1. This is both a functionality blocker and the reason the isolation defects are currently latent. Fixing it is the highest-priority security task.

#### S2. Agreement update can cross organization boundaries

- **Where:** `src/server/routes/tenants.ts:283-335`.
- **What is checked:** the agreement belongs to the current organization (`291-296`).
- **What is not checked:** a new `unitId` belongs to the organization and is vacant; a new `tenantId` belongs to the organization; the unit has no other active agreement; occupancy is updated.
- **Impact:** A caller who knows a foreign unit/tenant UUID can link the agreement across organizations. Even within one organization, the update can create two active agreements for one unit (the partial unique index will throw a 500) or leave occupancy stale. The dynamic update also accepts `status` values without transition rules.
- **Fix direction:** Validate every referenced entity with organization-scoped queries; use the same vacancy/overlap checks as create; update unit occupancy in the same transaction; restrict allowed status transitions.

#### S3. Invited users cannot log in

- **Where:** `src/server/routes/organizations.ts:63-69` inserts a user with `password_hash = ''`; login filters `om.status = 'active'` (`auth.ts:89-94`) and calls `bcrypt.compare` (`96`).
- **Impact:** A newly invited user has no password and an `invited` membership. There is no accept-invite or set-password endpoint. Setting the membership to `active` in Settings still leaves an empty password. The property-management-company team workflow is therefore incomplete.
- **Fix direction:** Implement an invitation token/accept flow, or create the user only after password setup. Do not insert an empty bcrypt hash.

#### S4. Role scoping is incomplete

- **Where:** `src/shared/constants.ts:12-18` describes assigned-property and explicit-permission scopes; `src/server/utils/auth.ts:98-103` only checks a role string.
- **Impact:** Every `property_manager` can access every property in the organization. The `owner` role can read organization-wide lists rather than only its own properties. The session stores a role snapshot (`createSession`), so a demotion or removal does not change the current session until re-login/switch.
- **Fix direction:** Add a property-assignment table and scope queries for property managers; define and enforce the owner read-only scope; re-check membership/role on sensitive writes or invalidate sessions on role change.

#### S5. Audit coverage and session details

- **Audit:** `audit_logs` is written for invoices, payments, expenses, properties, buildings, floors, units, tenants and agreements. Member invite/update/remove (`organizations.ts:53-170`) and auth events are not audited. There is no audit UI/API, so the audit trail cannot be demonstrated.
- **Session expiry:** `createSession` stores an ISO timestamp (`auth.ts:20`), while `getSession` compares it with SQLite `datetime('now')` (`auth.ts:30-34`). The string formats differ (`T`/`Z` vs space). A session expiring later on the same day can compare as still valid because `T` sorts after a space. The 30-day lifetime limits the impact, but the comparison is not correct.
- **Hardening:** default cookie/session secrets are present in `src/server/index.ts:29-42`; there is no login rate limiting and no CSRF token. `SameSite=Lax` on the custom cookie reduces CSRF risk but does not replace a deliberate policy. The unused `@fastify/session` plugin should be removed or reconciled.

### 3.4 Reporting and timezone risks

#### R1. Dashboard and client default dates use UTC

- **Where:** `src/server/routes/reports.ts:20-21`; `src/client/pages/DashboardPage.tsx:26-27`; `src/client/pages/ReportsPage.tsx:59-60`.
- **Impact:** In Asia/Dhaka (UTC+6), before 06:00 local time the UTC date is still the previous day. The default 30-day window and "today" end date are wrong. Acceptance test E requires Dhaka business dates.
- **Fix direction:** Use a shared Dhaka date helper on both sides. On the client, format local dates without `toISOString()` or use `Intl.DateTimeFormat` with `Asia/Dhaka`.

#### R2. Monthly report property filter binds parameters in the wrong order

- **Where:** `src/server/routes/reports.ts:327-333` builds `params = [organizationId]` and appends `propertyId`; the queries place `${propertyFilter}` after date placeholders (`349`, `362`, `371`).
- **Example:** With a property filter, `.get(...params, startDate)` binds `billing_period_start = propertyId` and `b.property_id = startDate`. The result is empty or wrong.
- **Impact:** The property-filtered monthly report is unusable; totals do not reconcile.
- **Fix direction:** Build parameter arrays in the same order as the SQL placeholders for each query, or use named parameters. Add a test with two properties.

#### R3. Owner statement duplicate `expenses` key

- **Where:** `src/server/routes/reports.ts:459-468`.
- **Impact:** The object literal defines `expenses: expensesTotal` and later `expenses: expenses`. TypeScript reports TS1117; if transpiled, the array wins and `summary.expenses`/`netIncome` arithmetic (`471-476`) is corrupted. This is both a build blocker and a report-integrity blocker.
- **Fix direction:** Keep `expensesTotal` as the summary field and put the detail array under a distinct key such as `expenseItems`. Remove the unused `placeholders` variable at line 421.

#### R4. Monthly report end date uses server-local time

- **Where:** `reports.ts:339` uses `new Date(query.year, month, 0).toISOString().split('T')[0]`.
- **Impact:** On a server running in Asia/Dhaka, local midnight converts to the previous UTC day; the last day of the month is excluded from payment/expense filters. On a UTC server it happens to work. The result depends on deployment timezone, which is not acceptable for a Dhaka-first product.
- **Fix direction:** Compute month boundaries with the shared Dhaka helpers, not `Date` plus `toISOString`.

#### R5. Invoice generation UI dates are off by one in Dhaka

- **Where:** `src/client/pages/InvoicesPage.tsx:71-74`.
- **What happens:** `new Date(year, month, 1)` creates local midnight, then `.toISOString()` converts to UTC. In Dhaka (UTC+6), the first day becomes the previous day (for example, 2026-11-01 -> 2026-10-31) and the last day becomes the previous day (2026-11-30 -> 2026-11-29).
- **Impact:** The generated invoice period is wrong, and the server-computed due date can be in the past. This is a direct rent-calculation/demo risk.
- **Fix direction:** Use a Dhaka date formatter for default values and send a single month/period start; do not use `toISOString()` for business dates.

---

## 4. Missing functionality

### P0 - required for the demo

1. **Working authorization guard.** Fix `requireOrgAccess`/`requireRole` and add a regression test.
2. **Payment/expense schema corrections.** Add `updated_at` to `payments` and `expenses`, or remove the writes; verify reversal and void.
3. **Payments page contract.** Align the status filter with the server.
4. **Payment integrity.** Invoice-tenant match, status checks, idempotency and a decision on unallocated payments/credits.
5. **Invoice detail and correction workflow.** `InvoicesPage.tsx:190` "View" is a no-op; there is no invoice detail, void or correction action. A detail surface is also required for the P1 reminder UI.
6. **Owner management UI.** The owner API exists, but the client never calls create/update/delete.
7. **Building and floor management UI.** "Add Building" is a no-op; there is no floor create/edit/delete UI. A fresh organization cannot create a unit.
8. **Tenant move-out/delete workflow.** The delete button explicitly says "Not implemented"; tenant status can be edited manually, but agreement/occupancy history is not handled as a workflow.
9. **Report correctness.** Exclude draft/void, fix monthly parameter order, fix the owner statement, define net income, and use Dhaka dates.
10. **Build/bootstrap.** Install dependencies with a lockfile, add `@fastify/static`, fix the server `rootDir`, fix `App.tsx`, create the data directory, and run typecheck/build.
11. **Repeatable seed/reset.** Make seeding idempotent or add a clean reset that deletes the demo database; verify from a fresh directory.
12. **Critical tests.** Authorization, financial invariants, report reconciliation, expense void and the demo E2E path.

### P1 - documented but not implemented

- `rent_reminders` table with organization/tenant/invoice/user foreign keys and status `opened_whatsapp`.
- Reminder context endpoint with server-derived outstanding, eligibility, normalized phone, bilingual templates and disabled SMS channel.
- Reminder create/history endpoints with organization and role checks.
- Shared Bangladesh phone normalization (`01...` and `+8801...` -> `8801...`).
- Bangla and English message builders with UTF-8 `encodeURIComponent` and line breaks.
- Invoice detail reminder action, preview/edit dialog, WhatsApp link, popup-blocked error, history list and disabled SMS "Coming Soon".
- Reminder tests: normalization, eligibility, encoding, history, isolation, role, no `sent`/`delivered`.

### Operational and product gaps

- Invitation acceptance and password setup for organization members.
- Audit-log viewer/API.
- Property-manager property assignment and owner-scoped read-only view.
- Overdue status automation (no scheduler or status transition currently sets `overdue`).
- Dashboard recent activity (currently a placeholder, `DashboardPage.tsx:154-164`).
- Receipt upload (only a reference string exists).
- Versioned migrations (current `runMigrations` is a single `CREATE TABLE IF NOT EXISTS` block).
- `.gitignore`, `.env.example`, lockfile and CI.
- Login rate limiting and production secret management.

---

## 5. Testing readiness and missing tests

### Current state

- **Test files:** 0. `find` found no `*.test.*` or `*.spec.*` files.
- **Configuration:** no `vitest.config.*`, no test setup file, no test database helper, no fixtures.
- **Scripts:** `package.json` has `"test": "vitest run"`, but there are no tests and no dependencies installed.
- **Acceptance document:** `docs/ACCEPTANCE_TESTS.md` is entirely unchecked. No result is claimed here.
- **E2E:** no Playwright/Cypress dependency or configuration.
- **CI:** no workflow or automated check.

### Critical tests that must exist before the demo

| Priority | Test | Expected invariant |
|---|---|---|
| P0 | Auth guard with a valid session | A protected endpoint returns data, not a 500. |
| P0 | Auth guard with a foreign organization ID | 403/404, no data leak. |
| P0 | Two-organization isolation | Every list/detail/write for org B is inaccessible from org A. |
| P0 | Register -> login -> logout | Session persists, reload works, logout invalidates. |
| P0 | Property hierarchy create | Owner -> property -> building -> floor -> unit succeeds from a fresh organization. |
| P0 | Duplicate unit number | Same floor/unit number rejected by a DB constraint. |
| P0 | Agreement overlap | A second active agreement for the same unit is rejected. |
| P0 | Agreement update ownership | Changing unit/tenant to a foreign or occupied record is rejected. |
| P0 | Invoice generation | One invoice per agreement/month; a second generation is skipped, not duplicated. |
| P0 | Invoice period validation | Invalid range, non-month period and past due date are rejected. |
| P0 | Partial payment | 15,000 invoice + 10,000 payment -> outstanding 5,000, status `partial`. |
| P0 | Full payment | 15,000 invoice + 5,000 more -> outstanding 0, status `paid`. |
| P0 | Payment reversal | Reversed payment is excluded; outstanding returns to 15,000; invoice status recalculates. |
| P0 | Payment idempotency | The same retry key does not create a second payment. |
| P0 | Cross-tenant invoice | A payment for tenant A against tenant B's invoice is rejected. |
| P0 | Void/paid invoice payment | A payment against a void or fully paid invoice is rejected. |
| P0 | Unallocated payment | Either rejected by policy or included consistently in cash and credit reports. |
| P0 | Expense void | Voided expense is excluded from reports and remains in audit history. |
| P0 | Report reconciliation | Dashboard, property, tenant and owner totals reconcile for the same period. |
| P0 | Void/draft exclusion | Void/draft invoices do not appear in billed or outstanding totals. |
| P0 | Monthly property filter | Two properties produce correct, separate monthly totals. |
| P0 | Owner statement | Summary `expenses` is a number; totals reconcile to property reports. |
| P0 | Dhaka date boundaries | A payment at 00:30 Asia/Dhaka falls on the correct business date. |
| P1 | Phone normalization | `01712345678`, `+8801712345678`, spaces/hyphens normalize; invalid numbers rejected. |
| P1 | Reminder eligibility | Fully paid, draft and void invoices are rejected server-side. |
| P1 | Reminder encoding/history | Bangla text is UTF-8 encoded; history records `opened_whatsapp`, user and timestamp; no `sent`/`delivered`. |
| P1 | Reminder isolation/role | Cross-organization and unauthorized role requests are rejected. |
| P0 | Build/typecheck/lint | CI runs `npm ci`, `npm run typecheck`, `npm run build`, `npm run test`, `npm run lint`. |
| P0 | E2E demo scenario | The `docs/ACCEPTANCE_TESTS.md` demo scenario passes on desktop and mobile viewport. |

### What must be verified before the Spark2Ship demo

- A clean `npm ci` (with a committed lockfile), migration, seed and server start.
- Login and every navigation item with a real session.
- A fresh organization can create owner -> property -> building -> floor -> unit -> tenant -> agreement.
- Invoice generation for the current Dhaka month, with the correct period and due date.
- Partial payment, full payment, reversal and retry behavior.
- Expense create, edit, void and report exclusion.
- Dashboard, property, tenant, monthly and owner report reconciliation for the same date range.
- Two-organization isolation for every endpoint, including direct API calls.
- Mobile viewport and keyboard/accessibility checks for the primary workflow.
- Reminder tests only if P1 is attempted; P1 must not block the P0 demo.

---

## 6. Claude Code activity and integration conflicts

### Observed activity during this audit

- `src/client/pages/ReportsPage.tsx` was written at 11:08.
- `src/client/pages/SettingsPage.tsx` was added at 11:09.
- `src/server/index.ts` was changed at 11:11 to import/register `@fastify/session`.
- `package.json` was changed at 11:13-11:15; the earlier `fastify-cookie`/`fastify-cors` names were corrected to `@fastify/cookie`/`@fastify/cors`, and `@fastify/session` was added.
- `src/shared/utils.ts` was changed at 11:16 to import `parseISO` from `date-fns` and `formatInTimeZone` via a namespace import. This fixed a likely `date-fns-tz@1.3.8` named-export problem.
- `todo.md` was updated at 11:10.

This confirms the repository is a moving target. The findings above are based on the 11:16-11:21 state; earlier snapshots had additional dependency/import problems that Claude Code has already fixed. Do not report stale findings as current.

### Current conflicts and ownership risks

1. **Do not edit `src/` or `todo.md` from this audit.** All recommendations are handoff items for the implementation owner.
2. **Schema ownership.** The fixes for `payments.updated_at`, `expenses.updated_at`, payment idempotency and the reminder table require coordinated schema changes in `src/server/db/database.ts` and the route modules. One agent should own the migration/schema contract; parallel edits to `database.ts`, `rental.ts` and `reports.ts` are likely to conflict.
3. **API contract decisions.** The following must be agreed before parallel client/server work:
   - Payments status filter: single value or comma-separated list.
   - Invoice generation input: two dates or a single billing month.
   - Unallocated payments: reject or model as tenant credit.
   - Reminder endpoints and status semantics (the documentation proposes `GET /api/invoices/:invoiceId/reminder-context`, `POST/GET /api/invoices/:invoiceId/reminders`).
4. **`todo.md` status is ahead of the code.** Stages 1-4 are marked `[x]`, including "Property/Building/Floor/Unit CRUD", "Payment reversal/void workflow", "Responsive UI" and "Server-side authorization and organization isolation". Static review shows these are incomplete or broken. Claude Code should reconcile `todo.md` before using it as a completion signal.
5. **No Git baseline.** The branch has no commits and all files are untracked. A failed edit or accidental deletion is hard to recover. After the P0 blockers are fixed and the build is green, create a baseline commit. Do not commit `data/`, `node_modules/`, `dist/` or secrets.
6. **Package state is in flight.** `@fastify/static` is still missing, and dependencies plus a lockfile only appeared at 11:18. Re-check `package.json` immediately before installing/building; do not assume the dependency set is final.
7. **Auth plugin overlap.** The custom database session and the newly registered `@fastify/session` plugin coexist. Decide which one owns the session cookie before changing auth. The custom cookie is named `session`; the plugin defaults to `sessionId`, so they may not collide, but the plugin is unused and should be removed or deliberately integrated.

---

## 7. Prioritized recommendations

### Critical - do these before any demo rehearsal

1. **Fix the authorization guard.**
   - Change `requireOrgAccess`/`requireRole` so the organization comes from the session, or compare only against the session organization.
   - Update all 23 `''` call sites.
   - Add a regression test with a valid session and a foreign organization ID.
   - Done when: every protected GET returns data for the session organization and 403/404 for a foreign organization.

2. **Fix the Payments page status contract.**
   - Either accept a validated comma-separated status list on `GET /api/invoices`, or send a single status/no status from `PaymentsPage.tsx`.
   - Done when: the Payments page loads tenants, invoices and payments without an error.

3. **Repair the payment and expense schema.**
   - Add `updated_at` to `payments` and `expenses` via a migration that also works on an existing database, or remove the column from the update statements.
   - Verify payment reversal and expense void end to end.
   - Done when: reversal returns success and balances recalculate; voiding an expense removes it from reports.

4. **Enforce payment integrity.**
   - Validate invoice -> agreement -> tenant and organization; reject void/draft/paid invoices.
   - Add idempotency for retried payment requests.
   - Decide and implement the unallocated-payment/credit policy; remove the UI option if it is out of scope.
   - Use a transaction for the read-check-write sequence.
   - Done when: cross-tenant, void-invoice and retry tests pass and reports reconcile.

5. **Make the project build and start.**
   - `npm install` with a committed lockfile.
   - Add `@fastify/static` to `package.json`.
   - Fix `tsconfig.server.json` so `src/shared` is included in the server build (or move shared code under the server root).
   - Import `ComponentChildren` in `App.tsx`.
   - Remove the duplicate `expenses` key in `reports.ts` and rename the detail field.
   - Create `data/` (or make `getDatabase` create its parent directory).
   - Run `npm run typecheck`, `npm run build`, `npm run lint` and `npm run test`.
   - Done when: a clean checkout builds and starts, and `/health` responds.

6. **Fix invoice generation and Dhaka dates.**
   - Accept a single billing month/period start and derive start/end/due on the server.
   - Validate one-month periods and the agreement billing day.
   - Enforce a unique monthly key, not just an exact start/end pair.
   - Replace client `toISOString()` business dates with a Dhaka formatter.
   - Done when: generating the current month twice creates one invoice with the correct period and due date.

7. **Fix the reports before showing them.**
   - Exclude `draft` and `void` consistently from billed/outstanding.
   - Fix monthly property-filter parameter ordering.
   - Fix the owner statement summary and remove the duplicate key.
   - Use Asia/Dhaka for all report boundaries.
   - Document and implement one net-income basis.
   - Done when: dashboard, property, tenant, monthly and owner totals reconcile for the same period.

8. **Complete the P0 UI hierarchy.**
   - Add owner create/edit/delete UI.
   - Wire the "Add Building" button and add building/floor edit/delete.
   - Add a floor creation path before unit creation.
   - Add an invoice detail view; replace the no-op "View" button.
   - Fix the expense void action after the schema fix.
   - Done when: a fresh organization can complete the demo setup entirely through the UI.

9. **Make the demo data reproducible.**
   - Add a clean reset that removes/recreates the demo database, or make the seed idempotent with stable IDs.
   - Do not use `INSERT OR REPLACE` with new random IDs on every run.
   - Generate relative dates for the current demo month instead of hardcoded Jan-Nov 2026.
   - Done when: `db:reset` twice produces the same logical dataset without duplicates.

10. **Add and run the critical tests.**
    - Start with auth, two-organization isolation, partial/full payment, reversal, idempotency, invoice duplicate, expense void and report reconciliation.
    - Add the demo E2E path after the P0 fixes.
    - Done when: the critical suite passes and the acceptance checklist is evidence-backed.

### High - fix before or immediately after the first green demo path

11. **Validate agreement updates.** Check new unit/tenant organization, vacancy, overlap and occupancy; restrict status transitions.
12. **Protect financial history from deletion.** Block unit/property deletion when agreements, invoices or payments exist; archive instead.
13. **Implement invitation acceptance/password setup.** Remove the empty password hash path.
14. **Scope roles.** Add property-manager assignments and an owner read-only scope; refresh or invalidate sessions on role changes.
15. **Add audit coverage and a viewer.** Audit member/auth events and expose a read-only audit trail for financial corrections.
16. **Fix session expiry comparison.** Store/compare timestamps in one format, preferably UTC ISO or SQLite datetime consistently.
17. **Automate overdue status or derive it.** Decide whether `overdue` is a stored status or a computed view; do not leave the enum unused.
18. **Improve client error handling.** `src/client/utils/api.ts:14` assumes every response is JSON; handle non-JSON/network errors and preserve server error messages.
19. **Verify mobile and accessibility.** Test the primary workflow at mobile width, keyboard navigation, focus management in modals and labels on all inputs.
20. **Remove or integrate `@fastify/session`.** Do not keep two session mechanisms by accident.

### Medium - quality and maintainability

21. Replace the single `CREATE TABLE IF NOT EXISTS` block with versioned migrations; add a schema version table.
22. Add `.gitignore`, `.env.example`, a lockfile and CI.
23. Reduce N+1 invoice balance queries in invoice lists and reports; use aggregate subqueries for the demo dataset.
24. Guard expense status transitions (recorded <-> voided) and prevent editing a voided expense without an explicit correction flow.
25. Add login rate limiting and production secret requirements; remove default secrets from production paths.
26. Make seed dates relative to the demo month and document the reset procedure.
27. Reconcile `todo.md` and `DEVLOG.md` with the actual implementation state.
28. Replace the dashboard "Recent Activity" placeholder with real invoices/payments/expenses or label it as a placeholder.
29. Add report export or print only if it does not delay P0; it is not required for the demo.
30. Add lint configuration and remove unused imports (`main.tsx`, unused route variables) after the build is green.

### Low - polish after the demo is safe

31. Improve empty/loading/error copy and skeleton states.
32. Add receipt upload if storage is available; otherwise keep the reference field clearly labeled.
33. Add owner/property filters to more list pages.
34. Add keyboard shortcuts or bulk actions only after P0.
35. Add a demo-mode banner and a documented reset command for the presenter.

---

## 8. Final MVP demo-readiness assessment

### Verdict

**RED - not demo-ready at the 2026-11-30 11:16-11:21 snapshot.**

The repository contains a substantial and well-structured P0 attempt, and the documentation is ready to guide the remaining work. However, the current code cannot complete the core demo workflow reliably:

- Login may succeed, but every protected page/API call fails at the organization guard.
- The Payments page cannot load because of the status-filter contract.
- Payment reversal and expense void fail at SQL level.
- A fresh organization cannot create the building/floor/unit hierarchy through the UI.
- Several financial reports are wrong by construction.
- The project does not typecheck: 357 errors across 24 files, plus a missing `@fastify/static` dependency.
- The created database is empty: all business tables have zero rows, so there is no demo data.
- There are no tests, so none of the financial or isolation invariants are verified.

### What could be shown after only the auth fix

With a pre-seeded database and the auth guard fixed, a presenter could log in and show read-only lists, some dashboard cards and parts of the property/tenant/invoice pages. That is not a reliable demo: the Payments page still fails, reports are wrong, hierarchy creation is missing, and payment reversal/expense void fail. A read-only walkthrough would also contradict the demo script, which requires creating records and showing partial/full payments and reports.

### Minimum path to a defensible P0 demo

1. Critical items 1-10 above.
2. A clean database reset and seed that produces the documented demo scenario.
3. Acceptance tests A-F executed with recorded evidence.
4. Desktop and mobile viewport checks.
5. A final `git diff`/status review and a baseline commit.

### P1 reminders

Do not start P1 until the P0 workflow is green. The documentation is ready, but there is no reminder table, endpoint, phone normalization, template builder, UI or test. P1 is optional for Demo Day and must not delay the P0 fixes. If P0 becomes green with time to spare, implement the documented slice exactly: server-derived outstanding, `wa.me` link, `opened_whatsapp` only, disabled SMS "Coming Soon", organization/role checks and tests.

### Sign-off

| Gate | Result |
|---|---|
| P0 backend workflow | **FAIL** |
| P0 frontend workflow | **FAIL** |
| Financial invariants | **FAIL / unverified** |
| Organization isolation | **FAIL / unverified** |
| Report accuracy | **FAIL** |
| Build and start | **FAIL (typecheck verified)** |
| Automated tests | **FAIL** |
| Documentation | **PASS** |
| P1 reminders | **NOT STARTED** |

**Do not present this snapshot as a working MVP.** Fix the critical blockers, run the acceptance tests, and re-audit the resulting commit before Demo Day.

---

## 9. Post-snapshot verification (2026-11-30 11:18-11:21)

Claude Code installed dependencies and created the database while this audit was being written. The following checks were run against that newer state. They are non-destructive: one typecheck, one server typecheck and read-only SQLite queries.

### 9.1 Typecheck

```
npm run typecheck
exit code: 2
error TS lines: 357
files with errors: 24
```

Representative errors:

- `src/client/App.tsx(18,10): TS2459` - `Toaster` is declared locally in `Toaster.tsx` but not exported.
- `src/client/App.tsx(20,49): TS2304` - `ComponentChildren` is not imported.
- `src/client/App.tsx(21,11): TS2339` - `user` does not exist on type `{}` because the auth context is untyped.
- `src/client/App.tsx(28,31): TS2322` - `path` does not exist on `IntrinsicAttributes` because `preact-router` types are not resolving.
- `src/shared/constants.ts` uses `OrganizationType`, `UserRole` and related types without importing them.
- `src/client/hooks/useAuth.tsx` and `src/client/components/Toaster.tsx` import `createContext` and `ComponentChildren` from `preact/hooks`, which does not export them.
- `src/server/routes/reports.ts(467,9): TS1117` - duplicate `expenses` key.
- `auditLog` argument-type errors in route modules.

### 9.2 Server build

```
npx tsc -p tsconfig.server.json --noEmit
```

Fails. The first error is `TS6059`: `src/shared/utils.ts` is outside `rootDir` `src/server`, imported by `database.ts`, `routes/auth.ts`, `utils/auth.ts` and every route module. The server build cannot succeed until `rootDir`/`include` is corrected or shared code is moved under the server root.

### 9.3 Database state (read-only)

`data/rentex.db` was created at 11:18 (308 KB plus WAL/SHM). Tables present: `organizations`, `users`, `sessions`, `organization_members`, `property_owners`, `properties`, `buildings`, `floors`, `rental_units`, `tenants`, `rental_agreements`, `rent_invoices`, `payments`, `expense_categories`, `expenses`, `notifications`, `audit_logs`.

Row counts:

| Table | Rows |
|---|---|
| `organizations` | 0 |
| `users` | 0 |
| `rent_invoices` | 0 |
| `payments` | 0 |
| `expenses` | 0 |
| reminder tables | 0 (none exist) |

`PRAGMA table_info` confirms the two critical schema defects at runtime:

- `payments` has columns `id, organization_id, tenant_id, invoice_id, amount_paisa, payment_method, transaction_reference, paid_at, status, recorded_by, created_at`. There is **no `updated_at`**.
- `expenses` has columns `id, organization_id, property_id, unit_id, category_id, amount_paisa, expense_date, description, receipt_reference, status, recorded_by, created_at`. There is **no `updated_at`**.

So the payment-reversal and expense-void failures are confirmed against the actual database file, not only by reading the schema source.

**Update at 11:27:** `src/server/db/seed.ts` was modified at 11:27:12 and the database was seeded at 11:27:15. Current counts: 1 organization, 1 user, 2 owners, 2 properties, 4 buildings, 12 floors, 19 units, 10 tenants, 10 agreements, 110 invoices (100 `paid`, 10 `partial`), 110 posted payments totalling 331,780,000 paisa, 7 expenses and 0 audit rows. Demo data now exists, but seeding still uses `INSERT OR REPLACE` with generated IDs and hardcoded Jan-Nov 2026 dates, so it is not reproducible.

### 9.4 Repository hygiene

- `git status --porcelain -uall` reports **22,293** entries.
- There is still **no `.gitignore`**, so `node_modules/` and `data/` are untracked noise.
- `git log` fails: the `rentex` branch has no commits.
- `package-lock.json` now exists; `@fastify/static` is still absent from `package.json`.

### 9.5 What changed in the findings

- The earlier "no install / no lockfile / no data directory" findings are **resolved by the environment**, not by a code fix.
- The build finding is now **verified**, not projected: typecheck fails with 357 errors.
- The payment/expense schema finding is now **verified against the database file**.
- The seed finding is now **resolved at 11:27**: the database was seeded and demo data exists. It is still not idempotent or date-relative.
- All other static findings (auth guard, payments status contract, reports, missing UI, no tests, no reminders) remain true at 11:21.

---

## Appendix A: Route and UI coverage snapshot

| Area | Server routes | Client surface | Status |
|---|---|---|---|
| Auth | `POST /api/auth/register`, `login`, `logout`; `GET /api/auth/me`, `organizations`; `POST /api/auth/switch-organization` | `LoginPage`, `RegisterPage`, `useAuth` | Guard bug blocks protected use |
| Organizations | `GET /api/organizations/current`, `members`; `POST/PATCH/DELETE members` | `SettingsPage` | Invite acceptance missing |
| Owners | `GET/POST /api/owners`; `PATCH/DELETE /api/owners/:id` | No create/edit/delete UI | API-only |
| Properties | `GET/POST /api/properties`; `GET/PATCH/DELETE /api/properties/:id` | `PropertiesPage` | Property UI works statically |
| Buildings | `GET/POST /api/buildings`; `PATCH/DELETE /api/buildings/:id` | List only; "Add Building" no-op | Incomplete |
| Floors | `GET/POST /api/floors`; `PATCH/DELETE /api/floors/:id` | List only | Incomplete |
| Units | `GET/POST /api/units`; `PATCH/DELETE /api/units/:id`; `GET /api/units/vacant` | `UnitsPage` | Depends on pre-existing floors |
| Tenants | `GET/POST /api/tenants`; `GET/PATCH /api/tenants/:id` | `TenantsPage` | Delete no-op; no detail |
| Agreements | `GET/POST /api/agreements`; `GET/PATCH /api/agreements/:id` | `AgreementsPage` | Update validation missing |
| Invoices | `GET /api/invoices`; `GET /api/invoices/:id`; `POST generate`, `preview` | `InvoicesPage` | No detail/void; view no-op |
| Payments | `GET/POST /api/payments`; `POST /api/payments/reverse` | `PaymentsPage` | Page 400; reversal fails |
| Expenses | `GET/POST /api/expenses`; `PATCH /api/expenses/:id`; categories | `ExpensesPage` | Edit/void fail |
| Reports | dashboard, property, tenant, monthly, owner-statement | `DashboardPage`, `ReportsPage` | Multiple correctness defects |
| Reminders | None | None | Not implemented |

## Appendix B: Evidence index

- Authorization: `src/server/utils/auth.ts:87-103`; route calls in `organizations.ts`, `properties.ts`, `rental.ts`, `reports.ts`, `tenants.ts`.
- Schema: `src/server/db/database.ts:30-377` (payments 205-221; expenses 233-251; invoices 185-203; audit 266-278).
- Payments: `src/server/routes/rental.ts:267-463`; `src/client/pages/PaymentsPage.tsx:57-125`.
- Expenses: `src/server/routes/rental.ts:466-677`; `src/client/pages/ExpensesPage.tsx:118-152`.
- Invoices: `src/server/routes/rental.ts:11-264`; `src/client/pages/InvoicesPage.tsx:70-110,190`.
- Agreements: `src/server/routes/tenants.ts:218-336`.
- Reports: `src/server/routes/reports.ts:10-479`.
- Hierarchy UI: `src/client/pages/PropertiesPage.tsx:194-250`; `src/client/pages/UnitsPage.tsx:40-120`.
- Seed: `src/server/db/seed.ts:34-375`.
- Build: `package.json`; `tsconfig.server.json`; `src/server/index.ts:59`; `src/client/App.tsx:20`.
- Acceptance criteria: `docs/ACCEPTANCE_TESTS.md:1-78`.
- Reminder contract: `docs/PRODUCT_SPEC.md:48-89`; `docs/TECHNICAL_ARCHITECTURE.md:48-93`; `docs/DATABASE_SCHEMA.md:156-206`.

---

**Audit prepared by:** independent implementation-readiness review
**Application code changed:** none
**Documentation changed:** this file and a `DEVLOG.md` entry only
**Next action:** hand the Critical list to the implementation owner, fix in the order above, then re-run this audit against a green build.
