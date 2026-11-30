# Database Schema — Logical Specification

Adapt names and types to the actual database. All organization-owned records must be scoped to an organization.

## Core entities
### organizations
- id
- name
- type (`individual_landlord`, `property_management_company`)
- created_at, updated_at

### users
- id
- name
- email/phone (unique as appropriate)
- password_hash or external auth reference
- created_at, updated_at

### organization_members
- id
- organization_id
- user_id
- role
- status
- unique(organization_id, user_id)

### property_owners
- id
- organization_id
- name
- phone
- email (optional)
- notes
- created_at, updated_at

### properties
- id
- organization_id
- owner_id
- name
- property_type (`residential`, `commercial`, `mixed`)
- address
- status
- created_at, updated_at

### buildings
- id
- organization_id
- property_id
- name
- address/notes (optional)

### floors
- id
- organization_id
- building_id
- floor_label
- sort_order

### rental_units
- id
- organization_id
- floor_id
- unit_number
- unit_type
- monthly_rent_paisa
- security_deposit_paisa
- occupancy_status
- unique(floor_id, unit_number)

### tenants
- id
- organization_id
- name
- phone
- email (optional)
- optional identification reference only if genuinely needed
- emergency_contact (optional)
- status
- created_at, updated_at

### rental_agreements
- id
- organization_id
- unit_id
- tenant_id
- start_date
- end_date (nullable)
- monthly_rent_paisa
- security_deposit_paisa
- rent_due_day
- billing_day/convention
- status
- terms/notes
- created_at, updated_at

### rent_invoices
- id
- organization_id
- agreement_id
- billing_period_start
- billing_period_end
- issue_date
- due_date
- rent_amount_paisa
- additional_charges_paisa
- discount_paisa
- total_paisa
- status
- unique(agreement_id, billing_period_start, billing_period_end)

### payments
- id
- organization_id
- tenant_id
- invoice_id (nullable only if explicitly supporting unallocated credit)
- amount_paisa
- payment_method (`cash`, `bank`, `bkash`, `nagad`, `other`)
- transaction_reference
- paid_at
- status (`posted`, `reversed`)
- recorded_by
- created_at

### expenses
- id
- organization_id
- property_id
- unit_id (nullable)
- category_id
- amount_paisa
- expense_date
- description
- receipt_reference (optional)
- status
- recorded_by
- created_at

### expense_categories
- id
- organization_id (or globally seeded category if intentionally shared)
- name

### notifications
- id
- organization_id
- recipient_user_id (nullable)
- type
- title
- body
- read_at
- created_at

This table is for in-app user notifications. Do not overload it for tenant rent reminders.

### rent_reminders
- id
- organization_id
- tenant_id
- invoice_id
- channel (`whatsapp`; future `sms` only after provider integration)
- status (`opened_whatsapp` for the P1 MVP)
- message_language (`bn` or `en`, nullable if not recorded)
- initiated_by (user id)
- created_at (timestamp of the reminder action)

Rules:
- Foreign keys to organization, tenant, invoice and initiating user.
- `tenant_id` must match the tenant on the invoice's agreement.
- `invoice_id` and `tenant_id` must belong to the same organization as `organization_id`.
- Do not insert a reminder for an invoice with no outstanding balance at the time of the action.
- For the P1 MVP, enforce `channel = 'whatsapp'` and `status = 'opened_whatsapp'`.
- Do not add `sent` or `delivered` states until a real provider can confirm them. Future provider states require a migration and documented semantics.
- Do not create SMS reminder rows in P1 because the SMS option is disabled and has no provider. Add SMS only with a future provider integration.
- Do not store the full edited message body or unnecessary personal data by default.

### audit_logs
- id
- organization_id
- actor_user_id
- entity_type
- entity_id
- action
- before_json/after_json (avoid sensitive data)
- created_at

## Required constraints and indexes
- Foreign keys for all relationships.
- Index organization_id on organization-scoped tables.
- Index invoice due_date/status and tenant_id.
- Index payments invoice_id/status/paid_at.
- Index rent_reminders organization_id, invoice_id, tenant_id and created_at.
- Unique monthly invoice per agreement and billing period.
- Validate property owner belongs to the same organization as property.
- Validate every linked entity belongs to the same organization.
- Prevent two active agreements occupying the same unit at the same time.
- Use transactions for changes spanning multiple records.
- Enforce reminder eligibility from the invoice's persisted status and posted-payment balance, not from client input.

## Financial balance
`paid_paisa = sum(amount_paisa for posted payments allocated to invoice)`
`outstanding_paisa = total_paisa - paid_paisa`

If overpayments are supported, model tenant credit explicitly; do not allow accidental negative invoice balances.

Rent reminders must display this same `outstanding_paisa` and must not introduce a second balance formula. Reversed payments are excluded from `paid_paisa`. Reminder history is not a financial record and must not change invoice status or payment totals.
