# RenTEX — AI Codebase Atlas (Read First, Burn Minimum Tokens)

> **Purpose:** Single-shot lookup map for AI coding agents. Read this file (~130 lines) instead of scanning `src/` or reading multi-hundred-line files end-to-end.
> **Rule:** Never full-read `DEVLOG.md` (72 KB), `docs/IMPLEMENTATION_READINESS_AUDIT.md` (67 KB), `UI_UX_*.md`, `AUDIT/*`, `package-lock.json`, `dist/`, `screenshots/`, `test-results/`.

## 1. System & Runtime Architecture

```mermaid
flowchart LR
  Browser["Preact + Tailwind SPA<br/>src/client/* (Vite :5678 / dist/client)"]
  SW["PWA Service Worker<br/>public/sw.js (rentex-v2)"]
  API["Fastify 4 Server<br/>src/server/index.ts (:6757 / :8080)"]
  Auth["Auth & Org RBAC<br/>src/server/utils/auth.ts"]
  Zod["Zod Schemas<br/>src/server/utils/validation.ts"]
  Shared["Shared Pure Logic<br/>src/shared/{utils,phone,reminders,types,constants}.ts"]
  DB["SQLite WAL + FK<br/>src/server/db/database.ts<br/>(./data/rentex.db | /data/rentex.db)"]

  Browser <-->|"/api/* JSON + session cookie"| API
  Browser -.->|"offline cache"| SW
  Browser --> Shared
  API --> Auth --> DB
  API --> Zod
  API --> Shared
  API --> DB
```

## 2. Domain & Money Flow

```mermaid
flowchart TD
  Org["Organization (1..N members + roles)"] --> Owner["Property Owner"]
  Owner --> Prop["Property"] --> Bldg["Building"] --> Floor["Floor"] --> Unit["Rental Unit"]
  Unit -->|"1 active agreement (partial unique index)"| Agr["Rental Agreement"]
  Tenant["Tenant"] --> Agr
  Agr -->|"unique per period"| Inv["Rent Invoice (total_paisa)"]
  Inv -->|"posted payments only"| Pay["Payment (idempotency_key, cash/bkash/nagad/bank)"]
  Pay -.->|"status='reversed' excluded"| Inv
  Inv -->|"outstanding_paisa > 0"| Rem["WhatsApp Click-to-Chat (opened_whatsapp)"]
  Prop --> Exp["Expense (property / optional unit)"]
```

**Money invariant:** `outstanding_paisa = total_paisa - sum(payments.amount_paisa WHERE status = 'posted')` — integer **paisa** only; all financial writes run inside `withTransaction()`.

---

## 3. Backend File & Line-Anchor Index (`src/server/`)

| Domain | File | Lines | Exact Line Anchors / Responsibility |
|--------|------|------:|-------------------------------------|
| **Bootstrap & Static SPA** | `src/server/index.ts` | 122 | `resolveCookieSecret` (19), `createApp` (29), `/health` (48), SPA static fallback (57–73) |
| **DB & Schema (18 tables)** | `src/server/db/database.ts` | 442 | `getDatabase` (28), `runMigrations` (62), `withTransaction` (413), `auditLog` (419) |
| **Migrations & Seed** | `src/server/db/migrate.ts` / `seed.ts` | 12 / 403 | Standalone migration runner; idempotent demo seed (`demo@rentex.app` / `demo123`) |
| **Session & Org Guard** | `src/server/utils/auth.ts` | 133 | `createSession` (23), `requireAuth` (90), `requireOrgAccess` (101), `requireRole` (121) |
| **Input Validation** | `src/server/utils/validation.ts` | 167 | All Zod request schemas (`paymentSchema`, `rentalAgreementSchema`, etc.) |
| **Auth Routes** | `src/server/routes/auth.ts` | 189 | `/api/auth/{register,login,logout,me,organizations,switch-organization}` (18, 85, 120, 130, 141, 157) |
| **Org & Members** | `src/server/routes/organizations.ts` | 177 | `/api/organizations/current` (10), `/api/organizations/members` CRUD (27, 53, 95, 144) |
| **Portfolio Hierarchy** | `src/server/routes/properties.ts` | 790 | `/api/owners` (16–128), `/api/properties` (130–320), `/api/buildings` (322–468), `/api/floors` (470–612), `/api/units` (614–789) |
| **Tenants & Agreements** | `src/server/routes/tenants.ts` | 855 | `/api/tenants` (10–591, `onboard`: 325, `move-out`: 529), `/api/agreements` (593–836), `/api/units/vacant` (838) |
| **Invoices, Payments, Expenses** | `src/server/routes/rental.ts` | 869 | `/api/invoices` (13–372, `void`: 203, `generate`: 238, `preview`: 327), `/api/payments` (374–616, `reverse`: 569), `/api/expense-categories` (618–654), `/api/expenses` (656–868) |
| **Dashboards & Reports** | `src/server/routes/reports.ts` | 1126 | `/api/dashboard/combined` (19), `/api/dashboard/metrics` (330), `/api/reports/{property,tenant,monthly,owner-statement}` (518, 667, 765, 864), `/api/audit-logs` (971), `/api/dashboard/occupancy` (993) |
| **WhatsApp Reminders (P1)** | `src/server/routes/reminders.ts` | 240 | `getInvoiceContext` (26), `/api/invoices/:invoiceId/{reminder-context,reminders,reminders/whatsapp}` (68, 149, 173) |

---

## 4. Frontend File Index (`src/client/`)

| Area | File | Lines | Notes |
|------|------|------:|-------|
| **Entry & Router** | `src/client/App.tsx` | 74 | Auth gate + `preact-router` routes (`/`, `/login`, `/register`, `/properties`, `/units`, `/tenants`, `/tenants/:tenantId`, `/agreements`, `/invoices`, `/payments`, `/expenses`, `/reports`, `/settings`, `/occupancy`) |
| **Typed API Client** | `src/client/utils/api.ts` | 265 | `authApi`, `organizationApi`, `ownerApi`, `propertyApi`, `buildingApi`, `floorApi`, `unitApi`, `tenantApi`, `agreementApi`, `invoiceApi`, `paymentApi`, `expenseApi`, `reportApi`, `reminderApi` |
| **Hooks** | `src/client/hooks/` | — | `useAuth.tsx` (auth context), `useInlineQuery.ts` (stale-request guard + inline refresh), `useDebouncedValue.ts` |
| **Core Shell & UX** | `src/client/components/` | — | `Layout.tsx`, `MobileBottomNav.tsx`, `CommandPalette.tsx`, `Modal.tsx`, `BottomSheet.tsx`, `MobileCardList.tsx`, `InlineActionRow.tsx`, `InlineLoading.tsx`, `InlinePagination.tsx`, `TenantOnboardingWizard.tsx`, `ConfirmDialog.tsx`, `Toaster.tsx`, `EmptyState.tsx`, `AuthLayout.tsx` |
| **Pages (small→large)** | `src/client/pages/` | — | `LoginPage.tsx` (173), `RegisterPage.tsx` (261), `TenantsPage.tsx` (396), `SettingsPage.tsx` (433), `AgreementsPage.tsx` (487), `ExpensesPage.tsx` (518), `PaymentsPage.tsx` (539), `UnitsPage.tsx` (576), `ReportsPage.tsx` (660), `OccupancyDashboardPage.tsx` (694), `PropertiesPage.tsx` (817), `TenantProfilePage.tsx` (818), `InvoicesPage.tsx` (939), `DashboardPage.tsx` (1678 — read targeted sections via `rg -n`!) |

---

## 5. Shared Pure Logic & Tests

| Layer | Files | Purpose |
|-------|-------|---------|
| **Shared** | `src/shared/{types,constants,utils,phone,reminders}.ts` | Types, BDT paisa formatting, `Asia/Dhaka` dates, `normalizeBangladeshPhone()`, `buildReminderMessage()`, `buildWhatsAppUrl()` |
| **Unit Tests** | `src/shared/{phone,reminders,utils}.test.ts` | 32 unit tests (phone normalization, templates, paisa/date math) |
| **Integration Tests** | `src/server/routes/{api,rental,reminders}.test.ts` | 19 Fastify `app.inject()` tests with isolated temp SQLite DBs (51 total Vitest tests) |
| **Browser E2E** | `playwright-ui-test.ts` (`playwright.config.ts`) | 20 Chromium tests (`serviceWorkers: 'block'`, requires running `npm run dev` + seeded DB) |
| **CI/CD & Deploy** | `.github/workflows/{ci,deploy}.yml`, `Dockerfile`, `fly.toml` | CI (`typecheck`, `lint`, `test`, `build`, prod boot smoke, Docker build); CD (`flyctl deploy` to `https://rentex.fly.dev/`) |

---

## 6. Fast Verification Commands

```bash
npm run check                                       # typecheck + lint + 51 tests + build
rg -n "pattern" src/server/routes/rental.ts         # find exact lines before reading
graphify query "question" --budget 1500             # 0-token architecture query (graphify-out/)
```
