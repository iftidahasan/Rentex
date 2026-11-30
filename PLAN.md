# RenTEX — Product & Delivery Plan

## Spark2Ship Level 1 — 6 Official Answers

1. **Problem:** Multi-property landlords and property management companies in Bangladesh lose track of partial cash/bKash rent payments, outstanding balances, and owner revenue shares across scattered notebooks and chats. No local tool unifies portfolio hierarchy, reconciled BDT ledger, and honest WhatsApp reminders.

2. **Target User:** (a) Individual landlords with 2–20 properties across Dhaka/Chattogram, and (b) Property management companies managing 5–50 properties for multiple owners who need transparent owner statements.

3. **Solution:** RenTEX is a single-process Node + SQLite web app (multi-org, Bangladesh-first) that models Owners → Properties → Buildings → Floors → Units → Tenants → Agreements → Invoices → Payments → Expenses. It generates monthly BDT rent invoices, records idempotent partial/full payments, derives outstanding balances from real DB data, and provides property/tenant/monthly/owner reports with CSV export. P1 adds honest bilingual WhatsApp Click-to-Chat reminders (`opened_whatsapp` only, SMS "Coming Soon").

4. **Competitive Gap / What Exists Today:** Generic ERPs (Odoo, Zoho) are overkill, not Bangladesh-localized (no BDT paisa math, no Asia/Dhaka dates, no bKash/Nagad methods, no Bangla templates). Local SaaS tools lack multi-org isolation, owner statements, or honest WhatsApp UX. Spreadsheets have no audit trail, idempotency, or reconciled balances. RenTEX fills this with verified financial invariants, audit-backed code, and honest messaging.

5. **Deployment Cost:** $0–$2/month. Runs as a single Fastify process on any low-cost VPS (Fly.io 256MB + 1GB volume ≈ $2/mo) or localhost via Cloudflare Quick Tunnel ($0, 5 min). SQLite + WAL needs no separate DB server. `DEPLOY.md` documents the exact commands.

6. **Sales Pricing & GTM (BDT SaaS):** Tiered monthly subscription — ৳1,500/mo (≤10 units, 1 admin), ৳3,000/mo (≤50 units, 3 team seats), ৳4,500/mo (unlimited units, 5 seats, priority support). Target: 50 landlords + 10 PMCs in Year 1 via direct outreach, property associations, and referrals. Phase 3 unlocks automated WhatsApp/SMS API & online payments for upsell.

---

## Goal
Deliver a working web-based property and rental management MVP by **December 1, 2026, 8:00 PM Bangladesh time**.

## Target users
1. Individual landlords with multiple properties/buildings.
2. Property management companies managing properties for multiple owners.

## Product hierarchy
Organization → Property Owners → Properties → Buildings → Floors → Rental Units → Tenants → Rental Agreements → Rent Invoices → Payments.

An individual landlord can be represented as an organization with themselves as the owner. A management company can register multiple owners and assign properties to them.

## P0 — Demo-critical
- Authentication and organization setup.
- Organization members and basic roles.
- Property owner records.
- Multiple properties.
- Buildings, floors and rental units.
- Tenant registration and unit assignment.
- Rental agreement records.
- Monthly rent invoice generation.
- Full and partial payment recording.
- Outstanding balance calculation.
- Expense tracking.
- Dashboard using real database data.
- Basic property-wise, tenant-wise and monthly reports.
- Organization-level data isolation.
- Responsive desktop/mobile web interface.

## P1 — Only after P0 works
- WhatsApp Click-to-Chat rent reminders for unpaid and partially paid invoices.
- Bilingual (Bangla/Bengali and English) reminder templates with preview and editing before WhatsApp opens.
- Reminder history recorded as `opened_whatsapp` (never `sent` or `delivered`).
- SMS reminder option visible but disabled and labeled "Coming Soon".
- Reminder tests for phone normalization, message content, eligibility, authorization and history.
- CSV export.
- PDF payment receipts.
- In-app reminders for organization users (separate from tenant WhatsApp reminders).
- Owner statements.
- Management fee calculation.
- Better filtering/search.

### Rent reminder scope (P1)
- **Active channel:** WhatsApp Click-to-Chat using `https://wa.me/PHONE?text=ENCODED_MESSAGE`. The landlord must press Send manually.
- **No delivery claim:** opening WhatsApp is not proof of sending or delivery. The only MVP status is `opened_whatsapp`.
- **SMS:** display the option as disabled with "Coming Soon". Do not implement a fake sending mechanism or provider call.
- **Eligibility:** only invoices with an outstanding balance greater than zero (for example `issued`, `partial` or `overdue`). Fully paid and void invoices must not offer an active reminder action.
- **Financial source of truth:** outstanding must come from the existing invoice/payment records. Reminder work must not change rent, invoice, payment or balance calculations.
- **Message content:** tenant name, property name, building/unit, billing month, outstanding amount in BDT, due date and landlord/management company name.
- **Bangladesh phone handling:** accept `01XXXXXXXXX` and `+8801XXXXXXXXX`, normalize to `8801XXXXXXXXX`, validate before opening WhatsApp and handle missing/invalid numbers gracefully.
- **Templates:** Bangla and English, editable in a preview step, with correct URL encoding (including Bangla UTF-8).
- **Security:** server-side authorization and organization-level isolation for reminder context, history and any invoice/tenant data used to build the message.
- **History:** tenant, invoice, channel, timestamp, initiating user and status. Use `opened_whatsapp` only.
- **Priority guard:** this P1 work must not delay or break the P0 rent collection workflow or the Demo Day deadline.

## P2 — Post-demo
- Tenant portal/mobile app.
- Automated WhatsApp Business API messaging and SMS provider integration.
- Delivery confirmations, scheduled reminders and advanced notification automation.
- Online payment gateway.
- Digital agreement signing.
- Maintenance request portal.
- Utility meter integration.
- Advanced accounting and automated owner settlements.
- AI analytics.

## Delivery sequence
### Stage 0 — Repository assessment *(Complete)*
Inspect the codebase, identify reusable infrastructure, create `rentex` branch, document stack and risks.

### Stage 1 — Foundation *(Complete)*
Branding, authentication, organization setup, schema, migrations, authorization and app shell.

### Stage 2 — Property operations *(Complete)*
Owners, properties, buildings, floors, units, tenants and agreements.

### Stage 3 — Rental operations *(Complete)*
Rent invoice generation, payments, partial payments, dues and expenses.

### Stage 4 — Dashboard and reports *(Complete)*
Real metrics, charts, filters, owner/property reports and export.

### Stage 4.5 — Rent reminders (P1, only if P0 is green) *(Implemented — pending full audit verification)*
WhatsApp Click-to-Chat action, Bangladesh phone normalization, bilingual editable templates, reminder history, SMS "Coming Soon" UI and reminder acceptance tests. This stage must not start while a P0 workflow is broken and must not block Stage 5.

### Stage 5 — Competition Audit, QA & Demo Readiness *(In Progress — see `AUDIT/ROADMAP.md`)*
Execute the structured, token-efficient six-phase Spark2Ship competition audit (`AUDIT/PHASE-0.md` through `AUDIT/FINAL-ROADMAP.md`) covering UI/UX differentiation, critical workflow & financial verification, security/deployment checks, and Spark2Ship rubric optimization (100 XP) before final fixes, rehearsal, and live deployment.

### Stage 6 — Post-Audit Polish & Live Demo
Apply only prioritized P0/P1 roadmap fixes approved from `AUDIT/FINAL-ROADMAP.md`, re-run end-to-end acceptance tests (`docs/ACCEPTANCE_TESTS.md`), verify seed/demo dataset, capture genuine external feedback in `FEEDBACK.md`, and complete Demo Day rehearsal.

## Definition of done
The end-to-end demo workflow in `docs/ACCEPTANCE_TESTS.md` passes. Core data persists after reload. Financial totals reconcile. Organization data is isolated. Required documentation is present. A working demo environment is available.

P1 reminder work is optional for Demo Day and is not part of the P0 definition of done. It must never delay or weaken the P0 result.

P1 reminder definition of done (only if attempted): section G of `docs/ACCEPTANCE_TESTS.md` passes, the P0 acceptance tests still pass, organization isolation is verified, and no UI, API or history entry claims `sent` or `delivered`.

## Scope rule
Do not start P1/P2 while a P0 workflow is broken. Do not add major features during the final QA window. WhatsApp Click-to-Chat is the only reminder channel in P1; automated WhatsApp/SMS sending and delivery tracking remain P2.
