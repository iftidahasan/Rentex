# RenTEX Tenant Lifecycle & Dashboard - Implementation TODO

## Current State Analysis ✅
- Dashboard + Occupancy explorer complete (`DashboardPage.tsx`, `OccupancyDashboardPage.tsx`)
- `/api/dashboard/combined` endpoint complete with KPIs, trend, units, property breakdown, filters, alerts
- Tenant CRUD exists but no onboarding workflow or detailed profile
- All tests passing (51/51), typecheck clean, lint clean (warnings only), build passes

---

## Implementation Tasks

### 1. Backend - Enhanced Tenant API for Profile/Ledger ✅
- [x] Extend `GET /api/tenants/:tenantId` to include:
  - [x] Security deposit ledger (required, received, outstanding, adjustments, refunds)
  - [x] Full transaction ledger (rent, deposit, utility, fees, partial payments, refunds, adjustments)
  - [x] Filters by transaction type/date/status
  - [x] Previous tenancies with full history
  - [x] Agreement documents access info
- [x] Add `POST /api/tenants/onboard` atomic endpoint for guided onboarding:
  - [x] Creates tenant (or uses existing)
  - [x] Creates rental agreement
  - [x] Records security deposit (due + received)
  - [x] Updates unit occupancy
  - [x] Returns complete result with links

### 2. Frontend - Tenant Onboarding Wizard (Guided Modal) ✅
- [x] Create `TenantOnboardingWizard` component (multi-step modal/drawer)
- [x] Step 1: Tenant Search/Create
  - [x] Phone/name search with debounced API call
  - [x] Show existing matches with "Select" action
  - [x] "Create New" form with validation
  - [x] Prevent accidental duplicates
- [x] Step 2: Property & Unit Selection
  - [x] Property → Building → Floor → Unit cascade (prefill if from unit)
  - [x] Show only vacant units
  - [x] Validate availability on server at submission
- [x] Step 3: Tenancy & Agreement Terms
  - [x] Start date, end date (optional), monthly rent, due day, billing day
  - [x] Terms & notes
  - [x] Review summary
- [x] Step 4: Security Deposit & Initial Charges
  - [x] Deposit amount due, amount received (separate fields)
  - [x] Support unpaid/partial/paid states
  - [x] Keep deposit distinct from rent
- [x] Step 5: Review & Confirm
  - [x] Show all details before commit
  - [x] Atomic server transaction
  - [x] Success feedback + link to tenant profile

### 3. Frontend - Tenant Profile Page (`/tenants/:tenantId`) ✅
- [x] Create `TenantProfilePage.tsx` with route in `App.tsx`
- [x] Identity/Contact header with status badge
- [x] Current tenancy summary card (unit, property, agreement dates, rent)
- [x] Security deposit ledger section (required, received, outstanding, adjustments, refunds)
- [x] Financial summary (total billed, collected, outstanding, deposit status)
- [x] Transaction ledger table (chronological, filterable by type/date/status)
  - [x] Rent invoices, payments, deposit transactions, adjustments, refunds
- [x] Agreement history with document access
- [x] Previous tenancies / unit moves
- [x] Contextual actions (record payment, view agreement, renew, close tenancy)

### 4. Integration & Navigation ✅
- [x] Add "Onboard Tenant" button to vacant unit cards (Dashboard, Occupancy, Units pages)
- [x] Add "View Profile" action to tenant rows (Tenants page, unit drawer)
- [x] Link tenant profile from agreement/invoice/payment pages
- [x] Add tenant profile route to sidebar navigation

### 5. Tests & Verification ✅
- [x] Run full test suite, typecheck, lint, build
- [x] All 51 tests passing

### 6. Documentation ✅
- [x] Update DEVLOG.md with implementation details
- [x] Update TODO.md with completion status

---

## Status Legend
- ✅ Complete
- 🔄 In Progress
- ⏳ Pending