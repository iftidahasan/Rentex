# RenTEX — Property & Rental Management System

RenTEX is a Bangladesh-first, multi-organization property and rental management SaaS built for **individual landlords** and **property management companies**. It manages the full rental lifecycle — owners, properties, buildings, floors, units, tenants, agreements, monthly BDT rent invoices, idempotent partial/full payments, expenses, financial reports, and bilingual WhatsApp Click-to-Chat rent reminders — with strict server-side organization isolation and integer-paisa financial arithmetic.

- **Live Production Demo:** https://rentex.fly.dev/
- **Demo Account:** `demo@rentex.app` / `demo123` (or click **Fill** on `/login`)

---

## Table of Contents

1. [Live Demo & Seeded Portfolio](#live-demo--seeded-portfolio)
2. [Architecture & Domain Flow](#architecture--domain-flow)
3. [Key Capabilities & Financial Invariants](#key-capabilities--financial-invariants)
4. [Role-Based Access Control (RBAC)](#role-based-access-control-rbac)
5. [Project Structure](#project-structure)
6. [Quick Start & Environment Samples](#quick-start--environment-samples)
7. [NPM Scripts & Verification](#npm-scripts--verification)
8. [API & Domain Samples](#api--domain-samples)
9. [CI/CD & Fly.io Deployment](#cicd--flyio-deployment)
10. [Screenshots (Desktop & Mobile · Light & Dark)](#screenshots-desktop--mobile--light--dark)
11. [Documentation Index](#documentation-index)

---

## Live Demo & Seeded Portfolio

Hosted on Fly.io (`sin` region, persistent `/data` SQLite volume, `VITE_DEMO_MODE=true` enabled):

- **URL:** https://rentex.fly.dev/
- **Health Check:** https://rentex.fly.dev/health → `{"status":"ok","timestamp":"..."}`
- **Credentials:** `demo@rentex.app` / `demo123` (use the **Fill** button on the login card)

The seeded workspace contains:
- **1** demo organization (`Demo Landlord Properties`)
- **2** property owners, **2** properties, **4** buildings, **19** rental units
- **10** active tenants with agreements, **110** monthly invoices, posted payments, and expenses

---

## Architecture & Domain Flow

> For exact file paths, line anchors, and symbol lookups without scanning the full repo, read **[`docs/AI_MAP.md`](docs/AI_MAP.md)**.

```mermaid
flowchart LR
  subgraph Client["Frontend — Preact + Vite + Tailwind"]
    Pages["Pages & Hooks<br/>src/client/{pages,hooks}/*"]
    Api["Typed API Client<br/>src/client/utils/api.ts"]
    SW["Service Worker (rentex-v2)<br/>public/sw.js"]
  end

  subgraph Shared["Shared Domain"]
    Domain["BDT Paisa, Dhaka Dates,<br/>Phone Normalizer & WA Templates<br/>src/shared/*"]
  end

  subgraph Backend["Backend — Fastify 4 + TypeScript"]
    Server["Fastify Entry & Static SPA<br/>src/server/index.ts"]
    Routes["REST Routes (/api/*)<br/>src/server/routes/*.ts"]
    Auth["Session & Org RBAC<br/>src/server/utils/auth.ts"]
    Zod["Zod Schemas<br/>src/server/utils/validation.ts"]
    DB["SQLite WAL Layer<br/>src/server/db/database.ts"]
  end

  SQLite[("SQLite DB<br/>./data/rentex.db | /data/rentex.db")]

  Pages --> Api -->|"HttpOnly cookie + JSON"| Server
  Pages -.-> SW
  Server --> Routes --> Auth --> DB --> SQLite
  Routes --> Zod
  Pages --> Domain
  Routes --> Domain
```

### Domain & Financial Flow

```mermaid
flowchart LR
  Org["Organization"] --> Owner["Property Owner"] --> Prop["Property"] --> Bldg["Building"] --> Floor["Floor"] --> Unit["Rental Unit"]
  Unit -->|"1 active agreement"| Agr["Rental Agreement"]
  Tenant["Tenant"] --> Agr
  Agr -->|"unique per period"| Inv["Rent Invoice (total_paisa)"]
  Inv -->|"posted payments only"| Pay["Payment (idempotency_key)"]
  Inv -->|"outstanding_paisa > 0"| WA["WhatsApp Click-to-Chat (opened_whatsapp)"]
  Prop --> Exp["Expense"]
```

### Tech Stack

| Layer | Technologies |
|-------|-------------|
| **Backend** | Fastify 4, TypeScript, SQLite (`better-sqlite3` WAL + FK), Zod, `bcryptjs`, `@fastify/cookie` |
| **Frontend** | Preact 10, `preact-router`, Tailwind CSS 3 (light & dark themes), Vite 5, PWA Service Worker |
| **Shared** | `date-fns`, `date-fns-tz` (`Asia/Dhaka`), pure integer paisa & Bangladesh phone/reminder helpers |
| **Testing & QA** | Vitest (51 unit + Fastify `app.inject()` integration tests), Playwright (20 Chromium E2E tests), ESLint |

---

## Key Capabilities & Financial Invariants

### P0 — Core Rental Operations
- **Multi-organization workspace:** Create or switch organizations; every query filters by `organization_id` from the server-side session.
- **Portfolio hierarchy:** Owners → Properties → Buildings → Floors → Units, with occupancy status (`vacant` / `occupied` / `maintenance`) and floor-wise visual occupancy grids.
- **Guided tenant onboarding & profile ledger:** 5-step onboarding wizard (`POST /api/tenants/onboard`) creates tenant, active agreement, security deposit ledger, and unit occupancy atomically; tenant profile (`/tenants/:tenantId`) displays deposit ledger, transaction ledger, and agreement history.
- **Monthly invoicing & payments:** Bulk rent generation with duplicate-month guard, preview mode, invoice voiding, full/partial payments with idempotency keys, and payment reversal (no silent deletes).
- **Expenses & reports:** Property/unit expenses, real DB-backed KPI dashboard, Property / Tenant / Monthly / Owner Statement reports, and CSV export.
- **Responsive UX:** Mobile bottom nav, responsive card lists, command palette (`⌘K` / `Ctrl+K`), keyboard shortcuts (`?`), and light/dark themes.

### P1 — Rent Reminders (WhatsApp Click-to-Chat)
- **Server-derived eligibility:** Only `issued`, `partial`, or `overdue` invoices with `outstanding_paisa > 0` expose reminder actions.
- **Bangladesh phone normalization:** Normalizes `01XXXXXXXXX`, `+8801XXXXXXXXX`, and `8801XXXXXXXXX` to `8801XXXXXXXXX`.
- **Bilingual editable templates:** English and Bangla (`বাংলা`) templates with UTF-8 `https://wa.me/...` URL encoding; manual Send required.
- **Honest audit history:** Logs `opened_whatsapp` with timestamp and initiating user (never fakes `sent` or `delivered`). SMS remains disabled as **Coming Soon**.

### Financial Invariant Sample

All money values are stored as **integer paisa** (`1 BDT = 100 paisa`) and executed inside SQLite `withTransaction()`:

```text
outstanding_paisa = total_paisa - SUM(payments.amount_paisa WHERE status = 'posted')
```

| Event | Amount (BDT) | Stored (`paisa`) | Invoice Status | `outstanding_paisa` |
|-------|-------------:|-----------------:|----------------|--------------------:|
| Monthly invoice generated | ৳25,000.00 | `2500000` | `issued` | `2500000` (৳25,000.00) |
| Partial payment via bKash | ৳10,000.00 | `1000000` | `partial` | `1500000` (৳15,000.00) |
| Mistaken payment (`reversed`) | ৳5,000.00 | `500000` *(ignored)* | `partial` | `1500000` (৳15,000.00) |
| Final settlement via Cash | ৳15,000.00 | `1500000` | `paid` | `0` (৳0.00) |

---

## Role-Based Access Control (RBAC)

| Capability | `admin` | `property_manager` | `accountant` | `staff` | `owner` |
|------------|:-------:|:------------------:|:------------:|:-------:|:-----:|
| View dashboard, portfolio, invoices, payments, reports | Yes | Yes | Yes | Yes | Yes |
| Manage org members (invite, role, remove) | Yes | — | — | — | — |
| Create/update owners, properties, buildings, floors, units, agreements | Yes | Yes | — | — | — |
| Delete owners, properties, buildings, floors, units, tenants | Yes | — | — | — | — |
| Atomic tenant onboarding (`POST /api/tenants/onboard`) & move-out | Yes | Yes | — | — | — |
| Create/update tenants | Yes | Yes | — | Yes | — |
| Generate monthly rent invoices | Yes | Yes | Yes | — | — |
| Void invoices, reverse payments, void/edit expenses | Yes | — | Yes | — | — |
| Record payments, record expenses, open WhatsApp reminders | Yes | Yes | Yes | Yes | — |
| Owner financial statements & audit logs | Yes | — | Yes | — | — |

---

## Project Structure

```text
RenTEX/
├── .github/workflows/          # CI (ci.yml) & Fly.io CD (deploy.yml)
├── docs/                       # Architecture, DB schema, AI_MAP, specs & demo script
├── public/                     # PWA manifest, icons, service worker (sw.js)
├── screenshots/                # Desktop & mobile light/dark UI captures
├── src/
│   ├── client/
│   │   ├── components/         # Layout, Modal, BottomSheet, MobileCardList, Wizard, etc.
│   │   ├── hooks/              # useAuth, useInlineQuery, useDebouncedValue
│   │   ├── pages/              # 14 SPA pages (Dashboard, Occupancy, Properties, Tenants, etc.)
│   │   └── styles/index.css    # RenTEX v2 design tokens & Tailwind component classes
│   ├── server/
│   │   ├── db/                 # SQLite connection, 18-table migrations, idempotent demo seed
│   │   ├── routes/             # Fastify REST modules (auth, orgs, properties, tenants, rental, reports, reminders)
│   │   └── utils/              # Session/RBAC guards & Zod validation schemas
│   └── shared/                 # Pure BDT currency, Asia/Dhaka date, phone & reminder logic + unit tests
├── Dockerfile                  # Multi-stage Node 20 container build
├── fly.toml                    # Fly.io app & /data volume config
└── playwright-ui-test.ts       # 20 Chromium E2E & inline UI tests
```

---

## Quick Start & Environment Samples

### 1. Install & Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Create local env file (see sample below)
cp .env.example .env

# 3. Run SQLite migrations & seed demo portfolio
npm run db:reset

# 4. Start Fastify API (:6757) + Vite SPA (:5678)
npm run dev
```

Open `http://localhost:5678` and sign in with `demo@rentex.app` / `demo123`.

### 2. Sample `.env` (Local Development)

> Note: `npm run dev:server` listens on `PORT=6757` and `vite.config.ts` proxies `/api` to `http://localhost:6757` from `http://localhost:5678`.

```env
PORT=6757
HOST=0.0.0.0
NODE_ENV=development
CLIENT_URL=http://localhost:5678
COOKIE_SECRET=dev-secret-change-in-production-min-32-chars
COOKIE_SECURE=false
DATABASE_PATH=./data/rentex.db
VITE_DEMO_MODE=true
```

### 3. Environment Variables Reference

| Variable | Default | Required in Prod | Purpose |
|----------|---------|:----------------:|---------|
| `PORT` | `6757` (`8080` in `fly.toml`) | No | HTTP server port |
| `HOST` | `0.0.0.0` | No | Bind host address |
| `NODE_ENV` | `development` | Yes (`production`) | Enables compiled SPA static serving & strict `COOKIE_SECRET` check |
| `CLIENT_URL` | `http://localhost:5678` | Recommended | CORS allowed origin |
| `COOKIE_SECRET` | Dev fallback only | **Yes** | Signs session cookies (must be set when `NODE_ENV=production`) |
| `COOKIE_SECURE` | `false` | Recommended (`true`) | Marks session cookie `Secure` behind HTTPS |
| `DATABASE_PATH` | `./data/rentex.db` | Recommended | SQLite file path (`/data/rentex.db` on Fly.io volume) |
| `VITE_DEMO_MODE` | `false` | No | Build-time flag that shows the **Fill** demo shortcut on `/login` |

---

## NPM Scripts & Verification

| Command | Purpose |
|---------|---------|
| `npm run dev` | Run Fastify API (`:6757`) and Vite client (`:5678`) concurrently |
| `npm run db:migrate` | Apply SQLite schema migrations (`18` tables + indexes) |
| `npm run db:seed` | Seed idempotent demo data (`demo@rentex.app` / `demo123`) |
| `npm run db:reset` | Run migrations followed by demo seed |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across `src/**/*.{ts,tsx}` |
| `npm test` | Run all **51** Vitest unit & Fastify `app.inject()` integration tests |
| `npm run build` | Build client (`dist/client`) and server (`dist/server`) bundles |
| `npm run check` | Full CI gate: `typecheck` + `lint` + `test` + `build` |
| `npm start` | Start production server (`node dist/server/server/index.js`) |
| `npx playwright test` | Run **20** Chromium E2E tests (requires `npm run dev` + seeded DB) |

### Production Local Smoke Run

```bash
VITE_DEMO_MODE=true npm run check
NODE_ENV=production COOKIE_SECRET="replace-with-at-least-32-random-characters" npm start
```

---

## API & Domain Samples

All authenticated endpoints use the `session` HttpOnly cookie set by `/api/auth/login` or `/api/auth/register`.

### Sample 1 — Login (`POST /api/auth/login`)

```bash
curl -i -c cookies.txt -X POST http://localhost:6757/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@rentex.app","password":"demo123"}'
```

Response (`200 OK`):

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "e4d1c2a0-...",
      "name": "Demo User",
      "email": "demo@rentex.app",
      "role": "admin"
    },
    "organizationId": "a1b2c3d4-..."
  }
}
```

### Sample 2 — Atomic Tenant Onboarding (`POST /api/tenants/onboard`)

Creates or links a tenant, creates an active rental agreement, marks the unit `occupied`, and optionally records an initial security deposit payment in one SQLite transaction:

```json
{
  "tenant": {
    "name": "Tariqul Islam",
    "phone": "01712345678",
    "email": "tariqul@example.com",
    "idReference": "NID-1990123456789",
    "emergencyContact": "Karim Islam - 01811223344"
  },
  "unitId": "9f8e7d6c-...",
  "startDate": "2026-12-01",
  "monthlyRentPaisa": 2500000,
  "securityDepositPaisa": 5000000,
  "rentDueDay": 5,
  "billingDay": 1,
  "depositDuePaisa": 5000000,
  "depositReceivedPaisa": 2500000,
  "depositPaymentMethod": "bkash",
  "depositTransactionRef": "BKS-982341"
}
```

Response (`200 OK`):

```json
{
  "success": true,
  "data": {
    "tenantId": "1234abcd-...",
    "agreementId": "5678efgh-...",
    "unitId": "9f8e7d6c-...",
    "depositPaymentId": "9012ijkl-..."
  }
}
```

### Sample 3 — Monthly Rent Invoice Generation (`POST /api/invoices/generate`)

Generates invoices for selected active agreements and skips duplicates for the same billing month (`YYYY-MM`):

```json
{
  "billingPeriodStart": "2026-12-01",
  "billingPeriodEnd": "2026-12-31",
  "agreementIds": [
    "5678efgh-...",
    "8765dcba-..."
  ]
}
```

Response (`200 OK`):

```json
{
  "success": true,
  "data": {
    "created": ["inv-101-..."],
    "skipped": ["8765dcba-..."]
  }
}
```

### Sample 4 — Idempotent Payment Recording (`POST /api/payments`)

Supports partial or full payments in integer paisa with an `idempotencyKey` to prevent double-charging on retries:

```json
{
  "tenantId": "1234abcd-...",
  "invoiceId": "inv-101-...",
  "amountPaisa": 1000000,
  "paymentMethod": "bkash",
  "transactionReference": "TXN884120",
  "paidAt": "2026-12-02",
  "idempotencyKey": "pay-inv-101-20261202-01"
}
```

Response (`200 OK`):

```json
{
  "success": true,
  "data": {
    "paymentId": "pay-551-...",
    "invoiceStatus": "partial"
  }
}
```

> Retrying with the same `idempotencyKey` returns `{"success": true, "data": {"paymentId": "pay-551-...", "deduplicated": true}}`.

### Sample 5 — Bangladesh Phone Normalization & WhatsApp Reminder

#### Phone Normalization (`normalizeBangladeshPhone` in `src/shared/phone.ts`)

| Raw Input | Valid | Normalized (`wa.me`) | Display |
|-----------|:-----:|----------------------|---------|
| `01712345678` | Yes | `8801712345678` | `+8801712345678` |
| `+880 1812-345678` | Yes | `8801812345678` | `+8801812345678` |
| `8801912345678` | Yes | `8801912345678` | `+8801912345678` |
| `01234567890` *(invalid prefix)* | No | `null` | Error message shown in UI |

#### Bilingual Template Samples (`buildReminderMessage` in `src/shared/reminders.ts`)

English (`lang: "en"`):

```text
Hello Ahmed Ali,
This is a rent reminder for Gulshan Heights (Block A, Unit A-101) for December 2026.
Outstanding balance: ৳15,000.00
Due date: 2026-12-05
Please arrange payment at your earliest convenience.
Thank you,
Demo Landlord Properties
```

Bangla (`lang: "bn"`):

```text
প্রিয় Ahmed Ali,
Gulshan Heights (Block A, Unit A-101)-এর ডিসেম্বর 2026 মাসের ভাড়া বাবদ বকেয়া পরিমাণ ৳15,000.00।
পরিশোধের শেষ তারিখ: 2026-12-05।
অনুগ্রহ করে নির্ধারিত সময়ের মধ্যে ভাড়া পরিশোধ করার জন্য অনুরোধ করা হচ্ছে।
ধন্যবাদ,
Demo Landlord Properties
```

#### Log WhatsApp Click-to-Chat (`POST /api/invoices/:invoiceId/reminders/whatsapp`)

```json
{
  "language": "bn",
  "messageText": "প্রিয় Ahmed Ali,\nGulshan Heights (Block A, Unit A-101)-এর ডিসেম্বর 2026 মাসের ভাড়া বাবদ বকেয়া পরিমাণ ৳15,000.00।..."
}
```

Response (`200 OK`):

```json
{
  "success": true,
  "data": {
    "reminderId": "rem-771-...",
    "status": "opened_whatsapp",
    "phoneNormalized": "8801711111111",
    "whatsappUrl": "https://wa.me/8801711111111?text=..."
  }
}
```

### Sample 6 — Key Route Endpoints

| Group | Endpoints |
|-------|-----------|
| **Auth** | `POST /api/auth/{register,login,logout,switch-organization}`, `GET /api/auth/{me,organizations}` |
| **Organizations** | `GET /api/organizations/current`, `GET/POST /api/organizations/members`, `PATCH/DELETE /api/organizations/members/:memberId` |
| **Portfolio** | `CRUD /api/{owners,properties,buildings,floors,units}`, `GET /api/units/vacant` |
| **Tenants & Agreements** | `CRUD /api/tenants`, `POST /api/tenants/onboard`, `POST /api/tenants/:tenantId/move-out`, `CRUD /api/agreements` |
| **Billing** | `GET /api/invoices`, `GET /api/invoices/:id`, `POST /api/invoices/{generate,preview,:id/void}`, `GET/POST /api/payments`, `POST /api/payments/reverse`, `GET/POST /api/expense-categories`, `GET/POST/PATCH /api/expenses` |
| **Reminders** | `GET /api/invoices/:id/reminder-context`, `GET /api/invoices/:id/reminders`, `POST /api/invoices/:id/reminders/whatsapp` |
| **Dashboards & Reports** | `GET /api/dashboard/{combined,metrics,occupancy}`, `GET /api/reports/{property,tenant,monthly,owner-statement}`, `GET /api/audit-logs` |

---

## CI/CD & Fly.io Deployment

GitHub Actions workflows in `.github/workflows/`:

```mermaid
flowchart LR
  Push["Push / PR (rentex, main)"] --> CI["ci.yml: typecheck, lint, 51 tests, build"]
  CI --> Smoke["Prod boot + seed + API login smoke"]
  Smoke --> Docker["Docker build check (Dockerfile)"]
  PushRentex["Push to rentex (non-doc files)"] --> Verify["deploy.yml: npm run check"]
  Verify --> Fly["flyctl deploy --remote-only --app rentex"]
  Fly --> LiveCheck["Verify /health & /login on rentex.fly.dev"]
```

- **Configure Fly deploy token secret:**
  ```bash
  flyctl tokens create deploy -a rentex | gh secret set FLY_API_TOKEN
  ```
- **Seed a newly provisioned `/data` volume on Fly.io:**
  ```bash
  flyctl ssh console -a rentex -C "node /app/dist/server/server/db/seed.js"
  ```
- Full operational runbook: [`DEPLOY.md`](DEPLOY.md)

---

## Screenshots (Desktop & Mobile · Light & Dark)

### Desktop (`1440×900` / `1920×1080`)

| Page | Light | Dark |
|------|-------|------|
| **Login** | ![Login Light](screenshots/login-desktop-light.png) | ![Login Dark](screenshots/login-desktop-dark.png) |
| **Register** | ![Register Light](screenshots/register-desktop-light.png) | ![Register Dark](screenshots/register-desktop-dark.png) |
| **Portfolio Dashboard** | ![Dashboard Light](screenshots/dashboard-desktop-light.png) | ![Dashboard Dark](screenshots/dashboard-desktop-dark.png) |
| **Occupancy Explorer** | ![Occupancy Light](screenshots/occupancy-desktop-light-viewport.png) | ![Occupancy Dark](screenshots/occupancy-desktop-dark-viewport.png) |
| **Properties & Buildings** | ![Properties Light](screenshots/properties-desktop-light.png) | ![Properties Dark](screenshots/properties-desktop-dark.png) |
| **Units** | ![Units Light](screenshots/units-desktop-light.png) | ![Units Dark](screenshots/units-desktop-dark.png) |
| **Tenants** | ![Tenants Light](screenshots/tenants-desktop-light.png) | ![Tenants Dark](screenshots/tenants-desktop-dark.png) |
| **Tenant Profile & Ledger** | ![Tenant Profile Light](screenshots/tenant-profile-desktop-light.png) | ![Tenant Profile Dark](screenshots/tenant-profile-desktop-dark.png) |
| **Agreements** | ![Agreements Light](screenshots/agreements-desktop-light.png) | ![Agreements Dark](screenshots/agreements-desktop-dark.png) |
| **Invoices** | ![Invoices Light](screenshots/invoices-desktop-light.png) | ![Invoices Dark](screenshots/invoices-desktop-dark.png) |
| **WhatsApp Rent Reminder** | ![WhatsApp Reminder Light](screenshots/invoices-reminder-desktop-light.png) | ![WhatsApp Reminder Dark](screenshots/invoices-reminder-desktop-dark.png) |
| **Payments** | ![Payments Light](screenshots/payments-desktop-light.png) | ![Payments Dark](screenshots/payments-desktop-dark.png) |
| **Expenses** | ![Expenses Light](screenshots/expenses-desktop-light.png) | ![Expenses Dark](screenshots/expenses-desktop-dark.png) |
| **Reports** | ![Reports Light](screenshots/reports-desktop-light.png) | ![Reports Dark](screenshots/reports-desktop-dark.png) |
| **Settings** | ![Settings Light](screenshots/settings-desktop-light.png) | ![Settings Dark](screenshots/settings-desktop-dark.png) |

### Mobile (`390×844` / iPhone 15)

| Page | Light | Dark |
|------|-------|------|
| **Login** | ![Login Mobile Light](screenshots/login-mobile-light.png) | ![Login Mobile Dark](screenshots/login-mobile-dark.png) |
| **Register** | ![Register Mobile Light](screenshots/register-mobile-light.png) | ![Register Mobile Dark](screenshots/register-mobile-dark.png) |
| **Portfolio Dashboard** | ![Dashboard Mobile Light](screenshots/dashboard-mobile-light.png) | ![Dashboard Mobile Dark](screenshots/dashboard-mobile-dark.png) |
| **Occupancy Explorer** | ![Occupancy Mobile Light](screenshots/occupancy-iphone15-light-viewport.png) | ![Occupancy Mobile Dark](screenshots/occupancy-iphone15-dark-viewport.png) |
| **Properties & Buildings** | ![Properties Mobile Light](screenshots/properties-mobile-light.png) | ![Properties Mobile Dark](screenshots/properties-mobile-dark.png) |
| **Units** | ![Units Mobile Light](screenshots/units-mobile-light.png) | ![Units Mobile Dark](screenshots/units-mobile-dark.png) |
| **Tenants** | ![Tenants Mobile Light](screenshots/tenants-mobile-light.png) | ![Tenants Mobile Dark](screenshots/tenants-mobile-dark.png) |
| **Tenant Profile & Ledger** | ![Tenant Profile Mobile Light](screenshots/tenant-profile-mobile-light.png) | ![Tenant Profile Mobile Dark](screenshots/tenant-profile-mobile-dark.png) |
| **Agreements** | ![Agreements Mobile Light](screenshots/agreements-mobile-light.png) | ![Agreements Mobile Dark](screenshots/agreements-mobile-dark.png) |
| **Invoices** | ![Invoices Mobile Light](screenshots/invoices-mobile-light.png) | ![Invoices Mobile Dark](screenshots/invoices-mobile-dark.png) |
| **Payments** | ![Payments Mobile Light](screenshots/payments-mobile-light.png) | ![Payments Mobile Dark](screenshots/payments-mobile-dark.png) |
| **Expenses** | ![Expenses Mobile Light](screenshots/expenses-mobile-light.png) | ![Expenses Mobile Dark](screenshots/expenses-mobile-dark.png) |
| **Reports** | ![Reports Mobile Light](screenshots/reports-mobile-light.png) | ![Reports Mobile Dark](screenshots/reports-mobile-dark.png) |
| **Settings** | ![Settings Mobile Light](screenshots/settings-mobile-light.png) | ![Settings Mobile Dark](screenshots/settings-mobile-dark.png) |

---

## Documentation Index

| Category | File | Purpose | Read Priority |
|----------|------|---------|---------------|
| **AI Fast-Start** | [`docs/AI_MAP.md`](docs/AI_MAP.md) | System graphs, 18 DB tables, exact `file:line` route & page index | **Read first** |
| **Agent Rules** | [`AGENTS.compact.md`](AGENTS.compact.md) / [`AGENTS.md`](AGENTS.md) | Financial invariants, org isolation, reminder rules, workflow | **Read first** |
| **Tooling** | [`docs/AGENT_TOOLING.md`](docs/AGENT_TOOLING.md) | Graphify, Context7, Claude-Mem & token budget rules | On setup |
| **Architecture** | [`docs/TECHNICAL_ARCHITECTURE.md`](docs/TECHNICAL_ARCHITECTURE.md) | Component boundaries, auth sequence, API surface, Fly topology | As needed |
| **Database** | [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md) | Mermaid ER diagram, 18 SQLite tables, constraints & indexes | As needed |
| **Operations** | [`DEPLOY.md`](DEPLOY.md) | CI/CD workflows, Fly.io secrets, backup/restore, rollback | On deploy |
| **Product Specs** | [`docs/PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md), [`docs/USER_WORKFLOWS.md`](docs/USER_WORKFLOWS.md), [`docs/ACCEPTANCE_TESTS.md`](docs/ACCEPTANCE_TESTS.md) | MVP scope, workflows & acceptance criteria | On feature work |
| **Demo & Pitch** | [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) | Live demo walkthrough | On demo |
| **Archive / Heavy** | `DEVLOG.md`, `PLAN.md`, `FEEDBACK.md`, `AUDIT/*`, `docs/IMPLEMENTATION_READINESS_AUDIT.md`, `UI_UX_*.md` | Historical logs & audits (do **not** full-read into AI context; grep/tail only) | Targeted grep only |

---

## Created By

**TekNix InfosYs Ltd.** — Building software for Bangladesh.

**Md. Iftida Hasan Alif** — Founder & Lead Developer  
🌐 [teknixinfosys.com](https://teknixinfosys.com) · 📧 iftida@teknixinfosys.com

---

*RenTEX is crafted with care for Bangladeshi landlords and property managers. BDT currency, Asia/Dhaka timezone, WhatsApp Click-to-Chat reminders — built local, for local.*
