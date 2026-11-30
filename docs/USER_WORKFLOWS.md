# User Workflows

## 1. First-time organization setup
Register/login → create organization → choose individual landlord or property management company → create first owner/property.

## 2. Add a property
Create/select owner → add property details → create building(s) → add floor(s) → add rental unit(s) → set default rent.

## 3. Add tenant and agreement
Create tenant → choose vacant unit → enter start date, monthly rent, deposit and rent due day → save agreement → unit becomes occupied.

## 4. Generate monthly rent
Select billing month → preview eligible active agreements → generate invoices → reject duplicates → display generated invoices and totals.

## 5. Record payment
Open invoice → enter amount, method, date and reference → validate amount → post payment in a database transaction → update invoice status/balance → show receipt.

## 6. Remind tenant about unpaid rent (P1)
Open an invoice with an outstanding balance (issued, partial or overdue) → choose Remind via WhatsApp → the system validates and normalizes the tenant's Bangladesh phone number → preview the Bangla or English message with tenant, property, building/unit, billing month, outstanding BDT, due date and organization name → edit the message if needed → open WhatsApp with the prefilled message → press Send manually in WhatsApp.

After WhatsApp opens, the system records a reminder history row with status `opened_whatsapp`. The UI says WhatsApp was opened, not that the message was sent or delivered. Fully paid and void invoices do not show an active reminder action. If the phone number is missing or invalid, show a clear error and do not open WhatsApp; an authorized user can correct the tenant phone first. The SMS option is visible but disabled and labeled "Coming Soon".

## 7. Record expense
Choose property and optional unit → choose category → enter amount/date/description → save → update reports.

## 8. Review performance
Choose date range and optional owner/property → review expected/billed rent, collected payments, outstanding dues, expenses and net operating income. If reminders are enabled, review reminder history separately; it is not a financial total.
