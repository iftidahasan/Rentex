# RenTEX Demo Day Script

## Demo objective
Show that a landlord or property management company can operate a multi-property rental portfolio from one web dashboard.

## Suggested 5–7 minute walkthrough
1. **Problem (30 sec):** Multiple buildings, tenants, rent dates and expenses are difficult to track manually.
2. **Organization (30 sec):** Show an individual landlord or management-company workspace.
3. **Owners and properties (45 sec):** Show two owners and two properties.
4. **Units and tenants (60 sec):** Navigate buildings/floors/units and register or open tenants.
5. **Rent cycle (90 sec):** Generate an invoice and record a partial payment.
6. **Outstanding dues (45 sec):** Show tenant-level and property-level outstanding balances.
7. **Rent reminder (45 sec, P1 only):** Open a partially paid invoice, click Remind via WhatsApp, preview/edit the Bangla or English message, and open WhatsApp with the prefilled text. Do not press Send during the demo. Show the reminder history row as `opened_whatsapp` and the disabled SMS "Coming Soon" option. Never say the message was sent or delivered.
8. **Expenses (30 sec):** Add a maintenance expense.
9. **Dashboard/reports (60 sec):** Show collected rent, dues, expenses, occupancy and owner/property reports.

## Demo preparation
- Use seeded or prepared database records, not hardcoded UI values.
- Verify every demo login and workflow before presenting.
- Keep a backup dataset and reset instructions.
- Have screenshots/video as a fallback, but demonstrate the live application first.
- Do not expose real tenant personal information.
- If P1 reminders are ready, test the WhatsApp link on the demo phone and desktop, verify the seeded tenant phone number is valid and confirm the history status is `opened_whatsapp`.
- If P1 reminders are not ready, skip the reminder step. The P0 demo must still be complete without it.
