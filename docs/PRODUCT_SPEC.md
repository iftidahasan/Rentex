# RenTEX Product Specification

## 1. Vision
RenTEX centralizes rental operations for independent landlords and property management companies. It replaces fragmented notebooks and spreadsheets with a single source of truth for owners, properties, units, tenants, rent, payments, expenses and performance.

**Positioning:** The operating system for independent landlords and property management businesses.

## 2. User models
### Individual landlord
An organization representing one landlord. The landlord can own/manage multiple properties and units.

### Property management company
An organization that manages properties for multiple registered property owners. Property and financial records must remain attributable to the correct owner.

## 3. Core modules
1. Authentication and organization.
2. Property owner management.
3. Property/building/floor/unit management.
4. Tenant management.
5. Rental agreements.
6. Monthly rent invoices.
7. Payments and receipts.
8. Outstanding dues.
9. Expenses and maintenance costs.
10. Dashboard and reports.
11. Notifications and rent reminders (in-app notifications in P0; WhatsApp Click-to-Chat reminders in P1; SMS disabled as "Coming Soon").
12. Settings and roles.

## 4. Main workflows
### Property setup
Create organization → add owner → create property → add building → add floors → add units.

### Tenant onboarding
Create tenant → select vacant unit → create agreement → set rent, deposit, due day and start date → mark unit occupied.

### Rent cycle
Generate invoice for billing period → calculate amount due → record one or more payments → recalculate balance → show paid/partial/unpaid state.

### Rent reminder (P1)
Open an unpaid or partially paid invoice → choose Remind via WhatsApp → validate and normalize the tenant's Bangladesh phone number → preview a Bangla or English message with the outstanding amount and due date → edit the message if needed → open WhatsApp with the prefilled message → landlord presses Send manually → record `opened_whatsapp` in reminder history. The SMS option is visible but disabled as "Coming Soon". Fully paid and void invoices do not offer an active reminder action.

### Expense
Create expense → select category → associate property and optionally unit → enter amount/date/description → reflect in reports.

### Owner reporting
Filter by owner/property and date range. Show rent billed, payments received, expenses and net operating income. Do not imply that net operating income is the same as cash available for owner settlement.

## 5. Rent reminders (P1)
### Purpose
Help landlords follow up on unpaid rent without automating messages or claiming delivery. Reminders are an assistance tool, not a replacement for the invoice/payment source of truth.

### Eligibility
- The invoice must belong to the current organization.
- `outstanding_paisa` must be greater than zero, calculated from `total_paisa` minus posted, non-reversed payments.
- Allowed states are `issued`, `partial` and `overdue` when an outstanding balance remains.
- Fully paid, `void` and `draft` invoices must not expose an active reminder action. The server must reject them even if the UI is bypassed.
- Past reminder history may remain visible for audit after an invoice is paid, but the reminder action must be disabled.
- Reminder actions must not mark an invoice paid, create a payment or change invoice status.

### Channels
- **WhatsApp Click-to-Chat (active):** build `https://wa.me/<normalized-phone>?text=<encoded-message>`, open WhatsApp or WhatsApp Web, and let the landlord press Send manually.
- **SMS (disabled):** show the option as disabled and labeled "Coming Soon". Do not implement sending, a provider call, a queue or a fake success state.

### Bangladesh phone numbers
- Accept local `01XXXXXXXXX` and international `+8801XXXXXXXXX`.
- Normalize to `8801XXXXXXXXX` before building the WhatsApp link.
- Validate the format before opening WhatsApp. A missing or invalid number must show a clear error and must not open WhatsApp.
- Do not guess or silently rewrite an invalid number. An authorized user may correct the tenant phone first.

### Message content and templates
The message must include:
- Tenant name.
- Property name.
- Building and unit information.
- Billing month.
- Outstanding amount in BDT.
- Due date.
- Landlord or management company name.

Support Bangla (Bengali) and English templates. The landlord must be able to preview and edit the final message before opening WhatsApp. URL-encode the complete message as UTF-8 (including Bangla characters and line breaks). Do not include internal notes, other tenants' data or unnecessary personal information.

### Reminder history
Record the tenant ID, invoice ID, channel, timestamp, initiating user and status. For WhatsApp Click-to-Chat, the only status is `opened_whatsapp`. Do not use `sent` or `delivered` unless a real provider later confirms those states. History must be organization-scoped.

### Financial and security rules
- Reuse the existing invoice/payment calculation. Do not create a second balance formula.
- Derive the outstanding amount on the server from persisted records; never trust a browser-supplied balance.
- Enforce server-side authorization and organization-level data isolation for reminder context, message data and history.
- Never expose another organization's tenant, phone, invoice or financial data.

## 6. Dashboard metrics
- Properties/buildings/units.
- Occupied/vacant units and occupancy rate.
- Rent expected/billed for selected period.
- Payments collected for selected period.
- Outstanding balance.
- Expenses for selected period.
- Net operating income = recognized rental income minus recorded operating expenses, with the chosen accounting basis clearly documented.

Metrics must be calculated from database records, not hardcoded values.

## 7. Roles
- Organization Admin: full organization access.
- Property Manager: assigned properties.
- Accountant: payments, expenses and reports.
- Staff: explicitly assigned operational permissions.
- Property Owner: future or limited read-only owner-specific view.
- Tenant: future portal; not required for P0.

## 8. UX requirements
- Responsive web app; desktop dashboard and mobile-friendly workflows.
- Clear navigation and consistent page layouts.
- Useful empty, loading, success and error states.
- Accessible labels, keyboard navigation and readable contrast.
- Bangladesh date/time conventions and BDT formatting.
- Confirm destructive/financial actions.
- Search and filters for properties, tenants and invoices.
- Invoice list/detail shows an active reminder action only for unpaid or partially paid invoices. Fully paid invoices show no active reminder action.
- The reminder preview is usable on mobile and desktop, supports editing and clearly identifies the recipient phone number.
- Invoice detail shows reminder history with timestamp, initiating user, channel and status. History entries must never be labeled as sent or delivered.
- The SMS option is visibly disabled with a "Coming Soon" explanation.
- After opening WhatsApp, the UI says WhatsApp was opened and that the landlord must press Send. It must not say the message was sent or delivered.

## 9. Non-goals for Demo Day
Tenant mobile app, payment gateway, automated WhatsApp Business API messaging, SMS provider integration, delivery confirmations, scheduled reminders, e-signature, advanced accounting, utility meter integrations and AI prediction. WhatsApp Click-to-Chat manual reminders are in P1 scope, not a non-goal.
