# RenTEX Implementation TODO

## Stage 0: Repository Assessment & Setup
- [x] Initialize Git repository
- [x] Create `rentex` branch
- [x] Set up project structure (Preact + Vite + TypeScript, Fastify, SQLite, Tailwind CSS)
- [x] Configure package.json with dependencies
- [x] Set up database connection and migrations
- [x] Configure environment variables
- [x] Write repository assessment to DEVLOG.md

## Stage 1: Foundation
- [x] Authentication system (login, register, session management)
- [x] Organization setup (individual landlord, property management company)
- [x] Organization members and roles
- [x] Database schema and migrations
- [x] Server-side authorization and organization isolation
- [x] App shell and navigation

## Stage 2: Property Operations
- [x] Property owner management
- [x] Property/Building/Floor/Unit CRUD
- [x] Tenant registration
- [x] Rental agreements
- [x] Unit occupancy status management

## Stage 3: Rental Operations
- [x] Monthly rent invoice generation
- [x] Duplicate invoice prevention
- [x] Full and partial payment recording
- [x] Payment reversal/void workflow
- [x] Outstanding balance calculation
- [x] Expense recording

## Stage 4: Dashboard and Reports
- [x] Dashboard metrics (real DB data)
- [x] Property-wise reports
- [x] Tenant-wise reports
- [x] Monthly reports
- [x] Owner/property filtered reports
- [x] Responsive UI

## Stage 4.5: P1 Rent Reminders (WhatsApp Click-to-Chat)
- [x] Bangladesh phone normalization (`01XXXXXXXXX` / `+8801XXXXXXXXX` → `8801XXXXXXXXX`)
- [x] Server-derived eligibility guard & reminder history (`opened_whatsapp` only)
- [x] Bilingual editable template modal & disabled SMS "Coming Soon" option

## Stage 5: Competition Audit, QA & Demo
- [x] End-to-end tests (`npm test`, 6 test files — re-verification in Audit Phase 3)
- [x] Responsive checks (Playwright 390px/1280px baseline checks logged in `DEVLOG.md`)
- [x] Seed/demo data
- [x] Deployment preparation
- [x] Remote push (`rentex` synced with `origin/rentex` at `c5989d2`)
- [x] Documentation-first audit setup (`AUDIT/README.md`, `ROADMAP.md`, `TOKEN-BUDGET.md`, `PROGRESS.md`)
- [x] Audit Phase 0: Repository reconnaissance (`AUDIT/PHASE-0.md`)
- [x] Audit Phase 1: UI/UX competitive audit (`AUDIT/PHASE-1.md`)
- [x] Audit Phase 2: Critical workflow & functional audit (`AUDIT/PHASE-2.md`)
- [x] Audit Phase 3: Security, code quality & deployment audit (`AUDIT/PHASE-3.md`)
- [x] Audit Phase 4: Competition strategy & differentiation (`AUDIT/PHASE-4.md`)
- [x] Audit Phase 5: Final execution roadmap (`AUDIT/FINAL-ROADMAP.md`)
- [ ] Wave 1–4 execution (`AUDIT/FINAL-ROADMAP.md`: P0/P1 fixes, real tester feedback in `FEEDBACK.md`, and live Demo Day rehearsal)

---

**Current Status:** Stage 5 — Competition Audit complete (`AUDIT/PHASE-0..4.md` + `AUDIT/FINAL-ROADMAP.md`). Awaiting user approval to start Wave 1 (`P0`) execution.