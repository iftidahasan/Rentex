# Technical Architecture

## Guiding principle
Inspect the existing repository first. Reuse stable infrastructure and avoid unnecessary migrations. The preferred stack below is a fallback direction, not permission to rewrite a working application.

## Preferred lightweight stack
- Frontend: Preact + Vite + TypeScript.
- Styling: Tailwind CSS.
- Backend: Fastify.
- Database: SQLite for a small single-instance MVP.
- Validation: Zod.
- PWA: installable responsive web application.

If the current repository already has a stable stack, document and retain it unless a migration is necessary for a specific demonstrated reason.

## Logical components
1. Web client: navigation, forms, dashboards and reports.
2. API: authentication, authorization, validation and business rules.
3. Persistence: relational database, migrations and indexes.
4. Domain services: rent generation, payment allocation, balances and reporting.
5. Audit trail: important changes and financial corrections.

## API conventions
- Use consistent resource-oriented endpoints.
- Validate all input on the server.
- Return predictable error shapes.
- Paginate list endpoints where appropriate.
- Enforce organization and property access in backend queries.
- Do not trust organization IDs supplied by the browser without verifying membership.

Suggested resources:
- `/auth`
- `/organizations`
- `/owners`
- `/properties`
- `/buildings`
- `/floors`
- `/units`
- `/tenants`
- `/agreements`
- `/rent-invoices`
- `/payments`
- `/expenses`
- `/reports`

Exact routes should follow existing project conventions.

## Rent reminder design (P1)
### Scope
WhatsApp Click-to-Chat is a client-side link, not a messaging integration. The server provides authorized invoice/tenant context, suggested Bangla and English messages, and reminder history. The browser opens `https://wa.me/<normalized-phone>?text=<encoded-message>`; the landlord presses Send manually.

### Suggested API contract
- `GET /api/invoices/:invoiceId/reminder-context`
  - Requires an authenticated organization session.
  - Loads the invoice, tenant, unit, building, property and organization name using organization-scoped queries.
  - Recomputes `paid_paisa` from posted, non-reversed payments and `outstanding_paisa` from `total_paisa`.
  - Returns eligibility, the normalized tenant phone (or a phone validation error), the authoritative outstanding amount, due date, billing month, suggested Bangla/English messages and channel availability.
  - Returns an SMS channel object with `enabled: false` and the label "Coming Soon".
- `POST /api/invoices/:invoiceId/reminders`
  - Body contains only the channel and optional message language, for example `{ "channel": "whatsapp", "messageLanguage": "bn" }`.
  - The server rechecks eligibility and organization access before inserting history.
  - The server sets `status = 'opened_whatsapp'`; do not accept arbitrary client-supplied status values.
- `GET /api/invoices/:invoiceId/reminders`
  - Returns organization-scoped reminder history for the invoice.

Exact route names may follow the existing `/api` conventions, but the authorization and eligibility checks are mandatory.

### Phone normalization
Implement one shared normalization function used by both client and server. It should:
1. Trim and remove spaces, hyphens and parentheses.
2. Accept `01XXXXXXXXX`, `+8801XXXXXXXXX` and the canonical `8801XXXXXXXXX`.
3. Convert local numbers to `8801XXXXXXXXX` and strip a leading `+`.
4. Validate the normalized structural format, for example `^8801\d{9}$`.
5. Return a typed success/failure result. Never open WhatsApp on failure.

Validate on both client and server; the server must not return a normalized phone for an invalid number. Do not perform carrier lookup or silently guess missing digits. If a stricter operator-prefix rule is required later, confirm it before rejecting numbers. An authorized user must be able to correct the tenant phone first.

### Message generation and encoding
- Build messages from server-authorized context, not from browser-supplied tenant or balance values.
- Include tenant name, property name, building/unit, billing month, outstanding BDT, due date and organization name.
- Provide Bangla and English suggested templates. The landlord can edit the final text in the preview.
- Show the authoritative outstanding amount outside the editable text so editing cannot hide the real balance.
- Encode the entire message with `encodeURIComponent` before appending it as the `text` query parameter. This produces UTF-8 percent encoding for Bangla characters and `%0A` for line breaks; do not use `+` for spaces.
- Keep the message concise and do not include internal notes, other tenants' data or unnecessary personal information.

### History and status semantics
- Record tenant ID, invoice ID, channel, timestamp, initiating user and status.
- The only MVP status is `opened_whatsapp`. It means the client initiated the WhatsApp navigation, not that a message was sent or delivered.
- Open the link from a user-initiated action in a new tab/window with `noopener,noreferrer`. If the popup is blocked or navigation fails, show a clear error and do not record `opened_whatsapp`.
- Call the history endpoint after the client successfully opens the WhatsApp link. Do not record `opened_whatsapp` before the navigation attempt succeeds.
- Do not log full message bodies or phone numbers in application logs. History should not store the edited message body unless a later privacy review approves it.
- Make retries safe: avoid duplicate rows for the same user action where practical, or document that duplicate `opened_whatsapp` rows are possible retries.

### SMS
SMS is a disabled UI option only. Do not add an SMS endpoint, queue, provider client or fake success response. A future provider integration must define consent, opt-out, credentials, rate limits and provider-confirmed delivery states before implementation.

## Security
- Secure password hashing.
- Secure, HTTP-only session cookies where applicable.
- CSRF protection where applicable.
- Server-side authorization.
- Parameterized SQL.
- Rate limiting for authentication.
- No secrets in Git.
- Avoid logging sensitive tenant data.

## Date and currency
- Store timestamps consistently (UTC where practical).
- Interpret rent due dates and monthly billing periods using `Asia/Dhaka`.
- Store monetary amounts as integer paisa.
- Display BDT as `৳` with locale-aware formatting.
- Document rounding rules.

## Reliability
- Use database transactions for multi-step financial operations.
- Add unique constraints to prevent duplicate invoices for the same agreement and period.
- Add idempotency protection where payment submission can be retried.
- Back up before production migrations.
