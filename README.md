# RenTEX — Property & Rental Management System

RenTEX is a Bangladesh-first, multi-organization web application for **individual landlords** and **property management companies** to manage owners, properties, buildings, floors, rental units, tenants, rental agreements, monthly BDT rent invoices, partial/full payments, expenses, financial reports, and WhatsApp Click-to-Chat rent reminders.

## Screenshots (Light / Dark Mode)

| Page | Light | Dark |
|------|-------|------|
| Login | ![Login](screenshots/01-login.png) | ![Login Dark](screenshots/dark/01-login.png) |
| Register | ![Register](screenshots/02-register.png) | ![Register Dark](screenshots/dark/02-register.png) |
| Dashboard | ![Dashboard](screenshots/03-dashboard.png) | ![Dashboard Dark](screenshots/dark/03-dashboard.png) |
| Properties | ![Properties](screenshots/04-properties.png) | ![Properties Dark](screenshots/dark/04-properties.png) |
| Units | ![Units](screenshots/05-units.png) | ![Units Dark](screenshots/dark/05-units.png) |
| Tenants | ![Tenants](screenshots/06-tenants.png) | ![Tenants Dark](screenshots/dark/06-tenants.png) |
| Agreements | ![Agreements](screenshots/07-agreements.png) | ![Agreements Dark](screenshots/dark/07-agreements.png) |
| Invoices | ![Invoices](screenshots/08-invoices.png) | ![Invoices Dark](screenshots/dark/08-invoices.png) |
| WhatsApp Reminder | ![Reminder](screenshots/09-invoice-reminder-modal.png) | ![Reminder Dark](screenshots/dark/09-invoice-reminder-modal.png) |
| Payments | ![Payments](screenshots/10-payments.png) | ![Payments Dark](screenshots/dark/10-payments.png) |
| Expenses | ![Expenses](screenshots/11-expenses.png) | ![Expenses Dark](screenshots/dark/11-expenses.png) |
| Reports | ![Reports](screenshots/12-reports.png) | ![Reports Dark](screenshots/dark/12-reports.png) |
| Settings | ![Settings](screenshots/13-settings.png) | ![Settings Dark](screenshots/dark/13-settings.png) |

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
- `AUDIT/README.md`, `AUDIT/ROADMAP.md` & `AUDIT/FINAL-ROADMAP.md` — Spark2Ship competition audit & prioritized execution roadmap
