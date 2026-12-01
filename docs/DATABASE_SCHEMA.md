# Database Schema (As-Built SQLite Specification)

> Source of truth: `src/server/db/database.ts` (`runMigrations()`).
> Engine: SQLite (`better-sqlite3`), `journal_mode = WAL`, `foreign_keys = ON`, `busy_timeout = 5000`.

## 1. Entity-Relationship Graph

```mermaid
erDiagram
  organizations ||--o{ organization_members : has
  users ||--o{ organization_members : belongs_to
  users ||--o{ sessions : holds
  organizations ||--o{ sessions : scopes

  organizations ||--o{ property_owners : owns
  property_owners ||--o{ properties : owns
  organizations ||--o{ properties : scopes
  properties ||--o{ buildings : contains
  buildings ||--o{ floors : contains
  floors ||--o{ rental_units : contains

  organizations ||--o{ tenants : manages
  rental_units ||--o{ rental_agreements : leased_via
  tenants ||--o{ rental_agreements : signs

  rental_agreements ||--o{ rent_invoices : bills
  tenants ||--o{ payments : pays
  rent_invoices ||--o{ payments : settles
  rent_invoices ||--o{ rent_reminders : reminds
  tenants ||--o{ rent_reminders : receives

  organizations ||--o{ expense_categories : defines
  properties ||--o{ expenses : incurs
  rental_units ||--o{ expenses : optional_unit
  expense_categories ||--o{ expenses : classifies

  organizations ||--o{ notifications : notifies
  organizations ||--o{ audit_logs : audits
```

## 2. Tables & Key Constraints (18 Tables)

### Auth & Tenancy
- **`organizations`**: `id`, `name`, `type` (`individual_landlord` | `property_management_company`), `created_at`, `updated_at`
- **`users`**: `id`, `name`, `email` (`UNIQUE`), `phone`, `password_hash`, `created_at`, `updated_at`
- **`sessions`**: `id`, `user_id` (FK), `organization_id` (FK), `data` (JSON), `expires_at`, `created_at`
- **`organization_members`**: `id`, `organization_id` (FK), `user_id` (FK), `role` (`admin` | `property_manager` | `accountant` | `staff` | `owner`), `status` (`active` | `invited` | `suspended`), `UNIQUE(organization_id, user_id)`

### Property Hierarchy (Org-Scoped)
- **`property_owners`**: `id`, `organization_id`, `name`, `phone`, `email`, `notes`
- **`properties`**: `id`, `organization_id`, `owner_id` (FK), `name`, `property_type` (`residential` | `commercial` | `mixed`), `address`, `status` (`active` | `inactive` | `under_construction`)
- **`buildings`**: `id`, `organization_id`, `property_id` (FK), `name`, `address`, `notes`
- **`floors`**: `id`, `organization_id`, `building_id` (FK), `floor_label`, `sort_order`
- **`rental_units`**: `id`, `organization_id`, `floor_id` (FK), `unit_number`, `unit_type` (`apartment` | `office` | `shop` | `warehouse` | `other`), `monthly_rent_paisa`, `security_deposit_paisa`, `occupancy_status` (`vacant` | `occupied` | `maintenance`), `UNIQUE(floor_id, unit_number)`

### Tenants, Agreements & Billing (Integer Paisa)
- **`tenants`**: `id`, `organization_id`, `name`, `phone`, `email`, `id_reference`, `emergency_contact`, `status` (`active` | `inactive` | `moved_out`)
- **`rental_agreements`**: `id`, `organization_id`, `unit_id` (FK), `tenant_id` (FK), `start_date`, `end_date`, `monthly_rent_paisa`, `security_deposit_paisa`, `rent_due_day` (1–31), `billing_day` (1–31), `status` (`active` | `expired` | `terminated` | `pending`), `terms`, `notes`
  - Partial unique index: `idx_active_agreement_per_unit ON rental_agreements(unit_id) WHERE status = 'active'`
- **`rent_invoices`**: `id`, `organization_id`, `agreement_id` (FK), `billing_period_start`, `billing_period_end`, `issue_date`, `due_date`, `rent_amount_paisa`, `additional_charges_paisa`, `discount_paisa`, `total_paisa`, `status` (`draft` | `issued` | `paid` | `partial` | `overdue` | `void`)
  - Unique constraint: `UNIQUE(agreement_id, billing_period_start, billing_period_end)`
- **`payments`**: `id`, `organization_id`, `tenant_id` (FK), `invoice_id` (FK nullable), `amount_paisa`, `payment_method` (`cash` | `bank` | `bkash` | `nagad` | `other`), `transaction_reference`, `idempotency_key`, `paid_at`, `status` (`posted` | `reversed`), `recorded_by` (FK `users`)
  - Partial unique index: `idx_payments_idempotency ON payments(organization_id, idempotency_key) WHERE idempotency_key IS NOT NULL`

### Expenses, Reminders & Audit
- **`expense_categories`**: `id`, `organization_id`, `name`, `UNIQUE(organization_id, name)` (10 default categories seeded per org)
- **`expenses`**: `id`, `organization_id`, `property_id` (FK), `unit_id` (FK nullable), `category_id` (FK), `amount_paisa`, `expense_date`, `description`, `receipt_reference`, `status` (`recorded` | `voided`), `recorded_by` (FK `users`)
- **`rent_reminders`** (P1): `id`, `organization_id`, `invoice_id` (FK), `tenant_id` (FK), `channel` (`'whatsapp'`), `language` (`'en' | 'bn'`), `phone_normalized`, `message_text`, `status` (`'opened_whatsapp'`), `initiated_by` (FK `users`), `created_at`
- **`notifications`**: `id`, `organization_id`, `recipient_user_id` (FK nullable), `type`, `title`, `body`, `read_at`, `created_at`
- **`audit_logs`**: `id`, `organization_id`, `actor_user_id` (FK), `entity_type`, `entity_id`, `action`, `before_json`, `after_json`, `created_at`

## 3. Financial & Isolation Invariants

1. **Authoritative Balance:**
   `paid_paisa = SUM(payments.amount_paisa WHERE invoice_id = ? AND status = 'posted')`
   `outstanding_paisa = rent_invoices.total_paisa - paid_paisa`
2. **No Hard Financial Deletes:** Invoices are marked `void`; payments are marked `reversed`; expenses are marked `voided`—each logged to `audit_logs`.
3. **Strict Org Scoping:** Every query filters by authenticated `user.organization_id` and verifies cross-entity ownership (e.g. `property.owner_id`, `agreement.unit_id`, `invoice.agreement_id`) within the same organization.
4. **Reminder Isolation:** `rent_reminders` only accepts `channel = 'whatsapp'` and `status = 'opened_whatsapp'`, never modifies invoice balances or statuses, and excludes `paid` / `void` / `draft` invoices.
