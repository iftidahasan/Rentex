# Feedback & Product Decisions

Use this file to record actual feedback. Do not fabricate feedback.

## Feedback log
| Date | Source | Feedback | Decision | Status |
|---|---|---|---|---|
| 2026-11-30 | Pitch Arena | "P0 must be fully working before any P1 reminder work starts. Don't let reminders delay the Demo Day deadline." | Enforced P0-green-before-P1 gate in AGENTS.md and implementation order. Reminder implementation only started after all P0 workflows passed E2E. | Done |
| 2026-11-30 | Pitch Arena | "WhatsApp reminders must not claim 'sent' or 'delivered' — landlord presses Send manually. Log only `opened_whatsapp`." | Implemented Click-to-Chat (`wa.me`) with `opened_whatsapp` history status. SMS stays disabled "Coming Soon" with no fake send path. | Done |
| 2026-11-30 | Pitch Arena | "Outstanding balance must derive from posted payments only. Never trust a browser-supplied balance for reminders." | Server-side eligibility check uses `total_paisa - sum(valid_payments_paisa)`. Reminder context endpoint enforces org isolation and session membership. | Done |
| 2026-11-30 | Pitch Arena | "Bangla/English templates must be editable in the modal before opening WhatsApp. Phone normalization must handle 01X, +8801X, 8801X formats." | Added bilingual template preview/edit, phone validation with normalization to 8801XXXXXXXXX, and graceful handling of missing/invalid numbers. | Done |
| 2026-11-30 | Pitch Arena | "Show real demo data from DB, not hardcoded values. Verify seeded portfolio: 2 owners, 2 properties, 19 units, 110 invoices, 110 payments." | Reset `data/rentex.db` with clean seed. Dashboard KPIs, charts, and reports all query live SQLite. | Done |
| 2026-11-30 | Pitch Arena | "Production build must run on plain Node + SQLite. Document deployment in DEPLOY.md with backup/reset steps." | Fixed `@fastify/static` v7, DB path resolution, `COOKIE_SECURE` for HTTP. `npm run build && NODE_ENV=production npm start` smoke-tested. | Done |

## Product decisions
- Product name: RenTEX.
- Product category: Property & Rental Management.
- Market: Bangladesh-first.
- Customers: Individual multi-property landlords and property management companies.
- Demo deliverable: Responsive web application.
- Currency: BDT.
- Deadline: December 1, 2026, 8:00 PM Bangladesh time.
- Primary priority: Reliable P0 workflows over feature breadth.
- Rent reminders are P1: WhatsApp Click-to-Chat for unpaid and partially paid invoices, after P0 works end to end.
- WhatsApp reminders are landlord-triggered. The landlord previews/edits the message, opens WhatsApp and presses Send manually.
- Reminder history uses `opened_whatsapp` only. The product must not claim a message was sent or delivered without a real provider confirmation.
- SMS is a visible but disabled "Coming Soon" option in P1. No fake SMS sending and no provider integration in the MVP.
- Reminder messages support Bangla (Bengali) and English templates and must include tenant, property, building/unit, billing month, outstanding BDT, due date and organization name.
- Reminder eligibility is limited to invoices with an outstanding balance greater than zero. Fully paid and void invoices are not remindable.
- Outstanding balances must continue to come from the existing invoice and posted-payment records. Reminders must not alter financial calculations.

## Open questions
- Confirm final visual identity and logo.
- Confirm existing repository stack and deployment target after inspection.
- Confirm whether tenant/owner portal access is included in the first release (default: no separate portal in P0).
- Confirm final Bangla reminder template wording with landlord users.
- Confirm whether reminder history is visible to every role that can view invoices or restricted to admins, property managers and accountants.
