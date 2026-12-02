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

## Global Responsive UI/UX Polish & Design Consistency Audit

### Shared Tokens & CSS (`src/client/styles/index.css`)
- [x] Unify height (`h-10` / `h-8` for `.input-sm`), width (`min-w-0 max-w-full`), and focus styling across text, search, number, date, select, and textarea inputs
- [x] Apply custom chevron and `pr-9` consistently to `select.input`, `.select`, `.form-select` (light & dark mode)
- [x] Prevent card/grid horizontal blowout (`min-w-0` on `.card`, `.stat-card`; `flex-wrap` on `.card-header`; responsive `.stat-value`)
- [x] Position `.toast-container` above mobile bottom nav (`bottom-20 lg:bottom-4`) and add safe-area bottom padding in modals

### Shared Components (`src/client/components/`)
- [x] `Modal.tsx` & `ConfirmDialog.tsx` & `BottomSheet.tsx`: Escape-key/scroll-lock, stable `useId()`, unified `ink-*`/`brand-*` tokens, consistent header/body/footer spacing & radio/checkbox styling
- [x] `Layout.tsx` & `MobileBottomNav.tsx`: tenant profile breadcrumb title, org-switcher chevron indicator, comfortable touch targets
- [x] `InlineActionRow.tsx` & `MobileCardList.tsx`: fix table dropdown clipping (`fixed` viewport-aware menu), remove duplicate icon spacing, unified tokens
- [x] `TenantOnboardingWizard.tsx` & `LoadingSpinner.tsx`: fix invisible step connector z-index, mobile review `<dl>` overflow, compact modal loading states

### Page-Specific Responsive & Alignment Audit (`src/client/pages/`)
- [x] `DashboardPage.tsx`: fix `UnitDrawer` `dl.grid` alignment (`space-y-*` vs `gap-*`), responsive period date picker, floor header wrapping
- [x] `OccupancyDashboardPage.tsx` & `PropertiesPage.tsx` & `UnitsPage.tsx`: align `.toolbar`, page-header controls, and `UnitDetailModal` grid alignment
- [x] `TenantsPage.tsx` & `TenantProfilePage.tsx`: fix 2-filter toolbar grid, broken template class strings, mobile stat-card clipping, filter selects
- [x] `AgreementsPage.tsx` & `InvoicesPage.tsx` & `PaymentsPage.tsx` & `ExpensesPage.tsx`: unified modal forms, compact modal skeletons, consistent filter/table layout
- [x] `ReportsPage.tsx` & `SettingsPage.tsx`: fix mobile stat-card clipping, right-align numeric report columns, unify Settings tabs & member selects

### Verification
- [x] Headless browser checks at 375px, 768px, 1440px (light & dark themes)
- [x] `npm run check` (`typecheck`, `lint`, `vitest`, `build`) + Playwright UI tests

---

## Mobile Date Picker Alignment Fix

- [x] Audit all `type="date"` usages and parent containers across pages and shared components
- [x] Fix shared CSS (`src/client/styles/index.css`) for mobile/iOS Safari date input sizing (`appearance: none`, `min-w-0`, `max-w-full`, `overflow-hidden`, `::-webkit-date-and-time-value`, `.form-group`/`.form-input-wrapper`/`.form-row`/`.form-grid` `min-w-0`)
- [x] Fix mobile date-range layout in `DashboardPage.tsx` Period selector while preserving desktop appearance
- [x] Verify all affected pages at `375px`, `390px`, and `1440px` (light & dark) + run `npm run check`

---

## Status Legend
- ✅ Complete
- 🔄 In Progress
- ⏳ Pending