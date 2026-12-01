# RenTEX — Property & Rental Management System

RenTEX is a Bangladesh-first, multi-organization web application for **individual landlords** and **property management companies** to manage owners, properties, buildings, floors, rental units, tenants, rental agreements, monthly BDT rent invoices, partial/full payments, expenses, financial reports, and WhatsApp Click-to-Chat rent reminders.

## 🚀 Live Demo

**Production:** https://rentex.fly.dev/

Deployed on Fly.io free tier (256MB shared CPU, 1GB persistent volume, Singapore region).

### Demo Credentials
- **Email:** `demo@rentex.app`
- **Password:** `demo123`
- Or click **Fill Demo** on the login page

> The demo database is pre-seeded with a sample portfolio (organization, properties, buildings, units, tenants, agreements, invoices, payments).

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

## Key Capabilities

### P0 — Core Rental Operations
- **Multi-organization workspace & RBAC:** Strict server-side organization isolation (`admin`, `property_manager`, `accountant`, `staff`, `owner`) and org switching.
- **Full Portfolio Hierarchy:** Property Owners → Properties → Buildings → Floors → Rental Units (create, edit, filter, occupancy tracking).
- **Tenants & Agreements:** Tenant registration, status lifecycle (`active` / `inactive` / `moved_out`), unit assignment with active-overlap guards.
- **Monthly Invoicing & Payments:** Bulk monthly rent generation with duplicate protection, invoice detail modal, void workflow, full/partial payments with idempotency keys, and payment reversal.
- **BDT Integer Paisa & Asia/Dhaka Dates:** All financial arithmetic uses integer paisa (`outstanding_paisa = total_paisa - sum(posted_payments)`), never floating-point.
- **Expenses & Reports:** Property/unit expense tracking, real DB-backed executive dashboard (KPI cards, 12-month billed vs collected chart, occupancy bars, due follow-ups, recent activity), Property/Tenant/Monthly/Owner reports, and CSV export.

### P1 — Rent Reminders (WhatsApp Click-to-Chat)
- **Eligibility Guard:** Only `issued`, `partial`, or `overdue` invoices with `outstanding_paisa > 0` (server-derived) expose the reminder action.
- **Bangladesh Phone Normalization:** Validates and normalizes `01XXXXXXXXX` and `+8801XXXXXXXXX` to `8801XXXXXXXXX`.
- **Bilingual Editable Templates:** English & Bangla (বাংলা) templates with UTF-8 `wa.me` encoding and manual send confirmation.
- **Honest Audit History:** Persists `opened_whatsapp` status with Asia/Dhaka timestamp and initiating user (never claims `sent` or `delivered`). SMS option is visible and disabled as **Coming Soon**.

## Tech Stack
- **Backend:** Fastify 4, TypeScript, SQLite (`better-sqlite3` with WAL + foreign keys), Zod, `bcryptjs`, `@fastify/cookie`
- **Frontend:** Preact, Vite, Tailwind CSS (light + dark mode)
- **Shared & Tests:** Vitest (unit + Fastify `app.inject()` HTTP integration tests), ESLint

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Configure environment (set VITE_DEMO_MODE=true to enable the login "Fill Demo" shortcut)
cp .env.example .env

# 3. Initialize database schema & seed demo portfolio
npm run db:reset

# 4. Run development servers (API :6757 + Vite :5678)
npm run dev
```

Open `http://localhost:5678` and log in with the seeded demo account:
- **Email:** `demo@rentex.app`
- **Password:** `demo123` (or click **Fill Demo** on the login page when `VITE_DEMO_MODE=true` is set in `.env`)

## Production Build & Run

```bash
npm run build
NODE_ENV=production npm start
```
The built Fastify server serves both `/api/*` and the compiled Preact SPA from `dist/client` on `http://localhost:5678` (or `PORT` env var).

## Fly.io Deployment (Free Tier)

RenTEX is deployed on Fly.io free tier. To deploy your own:

```bash
# 1. Install flyctl
curl -L https://fly.io/install.sh | sh

# 2. Authenticate
flyctl auth login

# 3. Launch (creates fly.toml + Dockerfile if not present)
flyctl launch --no-deploy

# 4. Create persistent volume for SQLite
flyctl volumes create rentex_data --size 1 --region sin

# 5. Set production secrets
flyctl secrets set COOKIE_SECRET="$(openssl rand -base64 32)" COOKIE_SECURE=true

# 6. Deploy
flyctl deploy
```

**Free tier limits:**
- 1 shared CPU, 256MB RAM
- 1GB persistent volume
- 160GB monthly outbound bandwidth
- Auto-stop/start on idle

**Configuration files:** `Dockerfile`, `fly.toml`, `.dockerignore`

## Verification Commands

```bash
npm test       # 45 automated unit + HTTP API integration tests (isolated temp DBs)
npm run typecheck
npm run lint
npm run build
```

## Project Documentation
- `PLAN.md` — Product scope, P0/P1/P2 boundaries, delivery plan
- `DEVLOG.md` — Engineering log, audit findings, roadblocks and resolutions
- `FEEDBACK.md` — Product decisions & feedback tracker
- `DEPLOY.md` — Environment, SQLite backup/restore & release checklist
- `docs/DEMO_SCRIPT.md` — Live Demo Day walkthrough script
- `docs/demo-day-deck.html` — Spark2Ship Demo Day presentation slides
- `docs/ACCEPTANCE_TESTS.md` — P0 & P1 acceptance criteria
- `AGENTS.compact.md` — Token-optimized agent rule set
- `docs/AGENT_TOOLING.md` — Graphify, Context7 and Claude-Mem usage + token budget
- `AUDIT/README.md`, `AUDIT/ROADMAP.md` & `AUDIT/FINAL-ROADMAP.md` — Spark2Ship competition audit & prioritized execution roadmap
