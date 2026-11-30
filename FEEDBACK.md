# Feedback & Product Decisions

Use this file to record actual feedback. Do not fabricate feedback.

## Feedback log
| Date | Source | Feedback | Decision | Status |
|---|---|---|---|---|

No external feedback recorded yet.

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
- Confirm public production deployment target (stack confirmed as Fastify 4 + Preact + SQLite; runtime target still to be finalized).
- Confirm whether tenant/owner portal access is included in the first release (default: no separate portal in P0).
- Confirm final Bangla reminder template wording with landlord users.
- Confirm whether reminder history is visible to every role that can view invoices or restricted to admins, property managers and accountants.
