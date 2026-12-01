# RenTEX — Property & Rental Management System

RenTEX is a Bangladesh-first, multi-organization web application for **individual landlords** and **property management companies** to manage owners, properties, buildings, floors, rental units, tenants, rental agreements, monthly BDT rent invoices, partial/full payments, expenses, financial reports, and WhatsApp Click-to-Chat rent reminders.

## Live Demo

**Production:** https://rentex.fly.dev/

Deployed on Fly.io free tier (256MB shared CPU, 1GB persistent `/data` volume, Singapore region `sin`).

### Demo Credentials
- **Email:** `demo@rentex.app`
- **Password:** `demo123`
- Or click **Fill** on the login page (`VITE_DEMO_MODE=true` enabled on the Fly.io build)

> The live `/data/rentex.db` volume is seeded with a sample portfolio (1 org, 2 owners, 2 properties, 4 buildings, 19 units, 10 tenants, 110 invoices, payments, expenses).

---

## Architecture Overview

> For exact file paths, line anchors, and symbol lookup without full-repo scans, read **`docs/AI_MAP.md`**.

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
  Unit --> Agr["Rental Agreement"]
  Tenant["Tenant"] --> Agr
  Agr --> Inv["Rent Invoice (total_paisa)"]
  Inv -->|"posted payments"| Pay["Payment (idempotency_key)"]
  Inv -->|"outstanding_paisa > 0"| WA["WhatsApp Click-to-Chat (opened_whatsapp)"]
  Prop --> Exp["Expense"]
```

---

## Key Capabilities

### P0 — Core Rental Operations
- **Multi-organization workspace & RBAC:** Strict server-side organization isolation (`admin`, `property_manager`, `accountant`, `staff`, `owner`) and workspace switching.
- **Full Portfolio Hierarchy:** Property Owners → Properties → Buildings → Floors → Rental Units (create, edit, filter, occupancy tracking).
- **Tenants & Agreements:** Tenant onboarding wizard, status lifecycle (`active` / `inactive` / `moved_out`), unit assignment with single-active-agreement enforcement.
- **Monthly Invoicing & Payments:** Bulk monthly rent generation with duplicate protection, invoice detail modal, void workflow, full/partial payments with idempotency keys, and payment reversal.
- **BDT Integer Paisa & Asia/Dhaka Dates:** All financial arithmetic uses integer paisa (`outstanding_paisa = total_paisa - sum(posted_payments)`), never floating-point.
- **Expenses & Reports:** Property/unit expense tracking, DB-backed executive dashboard (KPIs, 12-month billed vs collected chart, occupancy grid, due follow-ups), Property/Tenant/Monthly/Owner reports, and CSV export.

### P1 — Rent Reminders (WhatsApp Click-to-Chat)
- **Eligibility Guard:** Only `issued`, `partial`, or `overdue` invoices with server-derived `outstanding_paisa > 0` expose the reminder action.
- **Bangladesh Phone Normalization:** Validates and normalizes `01XXXXXXXXX` and `+8801XXXXXXXXX` to `8801XXXXXXXXX`.
- **Bilingual Editable Templates:** English & Bangla (বাংলা) templates with UTF-8 `wa.me` encoding and manual Send confirmation.
- **Honest Audit History:** Persists `opened_whatsapp` status with timestamp and initiating user (never claims `sent` or `delivered`). SMS option stays disabled as **Coming Soon**.

---

## Tech Stack
- **Backend:** Fastify 4, TypeScript, SQLite (`better-sqlite3` WAL + foreign keys), Zod, `bcryptjs`, `@fastify/cookie`
- **Frontend:** Preact, Vite, Tailwind CSS (light + dark mode)
- **Shared & Tests:** Vitest (51 unit + HTTP `app.inject()` integration tests across 6 files), Playwright (20 Chromium E2E tests), ESLint

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment (set VITE_DEMO_MODE=true for the Login "Fill" shortcut)
cp .env.example .env

# 3. Initialize database schema & seed demo portfolio
npm run db:reset

# 4. Run development servers (API :6757 + Vite :5678)
npm run dev
```

Open `http://localhost:5678` and sign in with `demo@rentex.app` / `demo123` (or click **Fill** when `VITE_DEMO_MODE=true`).

## Verification & Production Build

```bash
npm run check          # Runs typecheck + lint + 51 vitest tests + production build
NODE_ENV=production COOKIE_SECRET="change-this-to-32-plus-characters" npm start
```
In production, Fastify serves both `/api/*` and the compiled SPA from `dist/client` on `HOST:PORT` (default `0.0.0.0:6757`, Fly.io `8080`).

---

## CI/CD & Fly.io Deployment

GitHub Actions workflows live in `.github/workflows/`:

```mermaid
flowchart LR
  Push["Push / PR (rentex, main)"] --> CI["ci.yml: typecheck, lint, 51 tests, build"]
  CI --> Smoke["Prod boot + seed + API login smoke"]
  Smoke --> Docker["Docker build check (Dockerfile)"]
  PushRentex["Push to rentex (non-doc files)"] --> Verify["deploy.yml: npm run check"]
  Verify --> Fly["flyctl deploy --remote-only --app rentex"]
  Fly --> LiveCheck["Verify /health & /login on rentex.fly.dev"]
```

- **Required GitHub Secret for auto-deploy:**
  ```bash
  flyctl tokens create deploy -a rentex | gh secret set FLY_API_TOKEN
  ```
- **Manual Fly.io seed (when provisioning a fresh volume):**
  ```bash
  flyctl ssh console -a rentex -C "node /app/dist/server/server/db/seed.js"
  ```
- Full guide: [`DEPLOY.md`](DEPLOY.md)

---

## Documentation Index (Token-Efficient Navigation)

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

## Screenshots (v2 — Current UI)

### Desktop (1920×1080)

| Page | Light | Dark |
|------|-------|------|
| Login | ![Login](screenshots/v2/desktop/01-login.png) | |
| Register | ![Register](screenshots/v2/desktop/02-register.png) | |
| Dashboard | ![Dashboard](screenshots/v2/desktop/03-dashboard.png) | |
| Properties | ![Properties](screenshots/v2/desktop/04-properties.png) | |
| Units | ![Units](screenshots/v2/desktop/05-units.png) | |
| Tenants | ![Tenants](screenshots/v2/desktop/06-tenants.png) | |
| Agreements | ![Agreements](screenshots/v2/desktop/07-agreements.png) | |
| Invoices | ![Invoices](screenshots/v2/desktop/08-invoices.png) | |
| Payments | ![Payments](screenshots/v2/desktop/09-payments.png) | |
| Expenses | ![Expenses](screenshots/v2/desktop/10-expenses.png) | |
| Reports | ![Reports](screenshots/v2/desktop/11-reports.png) | |
| **Occupancy** | ![Occupancy Light](screenshots/occupancy-desktop-light-viewport.png) | ![Occupancy Dark](screenshots/occupancy-desktop-dark-viewport.png) |
| Settings | ![Settings](screenshots/v2/desktop/13-settings.png) | |
| WhatsApp Reminder | ![WhatsApp Reminder](screenshots/v2/desktop/14-invoice-reminder-modal.png) | |

### Mobile (iPhone 15 — 393×852)

| Page | Light | Dark |
|------|-------|------|
| Login | ![Login Mobile](screenshots/v2/mobile/01-login.png) | |
| Register | ![Register Mobile](screenshots/v2/mobile/02-register.png) | |
| Dashboard | ![Dashboard Mobile](screenshots/v2/mobile/03-dashboard.png) | |
| Properties | ![Properties Mobile](screenshots/v2/mobile/04-properties.png) | |
| Units | ![Units Mobile](screenshots/v2/mobile/05-units.png) | |
| Tenants | ![Tenants Mobile](screenshots/v2/mobile/06-tenants.png) | |
| Agreements | ![Agreements Mobile](screenshots/v2/mobile/07-agreements.png) | |
| Invoices | ![Invoices Mobile](screenshots/v2/mobile/08-invoices.png) | |
| Payments | ![Payments Mobile](screenshots/v2/mobile/09-payments.png) | |
| Expenses | ![Expenses Mobile](screenshots/v2/mobile/10-expenses.png) | |
| Reports | ![Reports Mobile](screenshots/v2/mobile/11-reports.png) | |
| **Occupancy** | ![Occupancy Mobile Light](screenshots/occupancy-iphone15-light-viewport.png) | ![Occupancy Mobile Dark](screenshots/occupancy-iphone15-dark-viewport.png) |
| Settings | ![Settings Mobile](screenshots/v2/mobile/13-settings.png) | |
