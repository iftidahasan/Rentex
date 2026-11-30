# PHASE 1 — UI/UX Competitive Audit

**Date:** 2026-11-30
**Baseline Commit:** `c5989d2` on `rentex`
**Scope:** Frontend (`index.html`, `src/client/styles/index.css`, `App.tsx`, `Layout.tsx`, shared UI components, 12 pages) and `screenshots/` metadata/pixel verification. Zero application code modified.

---

## 1. UI/UX Scorecard

| Area | Score (/10) | Status | Verified Strengths | Key Weaknesses |
|---|---:|---|---|---|
| **1. Dashboard** | 7.0 | Solid | Real DB KPIs (8 cards), 12-mo chart, occupancy bars, due follow-ups, activity feed | No chart Y-axis/year/mobile tooltips; follow-up rows lack 1-click Pay/WhatsApp; no date presets |
| **2. Properties & Buildings** | 7.5 | Good | Master-detail layout, owner management modal, building/floor CRUD, occupancy bars | No property search; "View Units" drops selected property filter |
| **3. Units** | 7.0 | Good | Property → Building → Floor cascade filters, add-floor shortcut | Currency inputs enforce `step="100"` (blocks e.g. `৳12,550`); mobile table requires wide scroll |
| **4. Tenants** | 6.5 | Fair | Status filter + text search, non-destructive deactivate/reactivate confirm | Table hides tenant's current unit/property; no quick link to tenant invoices/payments |
| **5. Rental Agreements** | 5.0 | **Broken UX** | Active-unit/tenant selection, rent auto-fill, terminate confirm | **Update button disabled when 0 vacant units**; double `৳৳` in unit dropdown; `step="100"` + `NaN` on clear |
| **6. Invoices & Payments** | 6.5 | Fair | Detail modal, void guard, idempotency key, payment reversal confirm | **No payment receipt modal/print**; Invoices lacks `"Record Payment"` action & search; blank 4th filter slot |
| **7. Expenses** | 5.5 | **Incomplete** | Category management modal, property/category/date filters, void confirm | **Unit selector is an unimplemented placeholder**; `step="100"` + `NaN` on clear |
| **8. Reports** | 6.5 | Fair | 4 tabs (Property/Tenant/Monthly/Owner), CSV export, auto-selected owner | Unused `color` prop in `StatCard`; missing `.money` alignment; dead Owner filter on Tenant/Monthly tabs; no print layout |
| **9. WhatsApp Reminders (P1)** | 7.5 | Good | Valid/invalid phone banner, EN/বাংলা editable preview, disabled SMS "Coming Soon" | Logs `opened_whatsapp` *before* `window.open()` popup check; CTA says `"Open WhatsApp & Send"` |
| **10. Auth & Settings** | 5.0 | **Misleading** | Clean login/register validation, gated `VITE_DEMO_MODE`, org switcher | **2 dead fake toggles in Settings** (Dark Mode & Email Notifications); Profile shows UUID slice; mobile member row cramping |
| **11. Visual System & Mobile** | 6.5 | Fair | Consistent Tailwind tokens, `tabular-nums`, working dark theme (`darkMode: 'class'`) | Missing `/favicon.svg` (404); `$` dollar icon used for Payments; undefined `animate-slide-in`; Modal lacks `Esc`/focus trap; mobile header hides brand/org name |
| **Overall UI/UX** | **6.4 / 10** | **Competitive with targeted polish** | Real multi-module SaaS depth and dark mode | Dead Settings toggles, Agreement edit lock, missing receipts, and `step="100"` bugs hurt demo reliability |

### Light vs. Dark Screenshot Anomaly (Resolved)
Phase 0 flagged near-identical PNG file sizes between `screenshots/` and `screenshots/dark/` (e.g., `03-dashboard.png`: 149,796 B vs. 150,067 B). Direct PNG `IHDR`/`IDAT` inspection (mid-image row pixel sums) verified:
- Authenticated views (`03-dashboard.png`, `08-invoices.png`, `09-invoice-reminder-modal.png`, `10-payments.png`, `12-reports.png`) **genuinely differ** between light (`sum=766`) and dark (`sum=128` / `4`) — sizes matched only because solid light-gray vs. dark-gray backgrounds compress nearly identically.
- `01-login.png` is identical (`sum=4`) in both folders because `LoginPage.tsx` has no dark-mode toggle.

---

## 2. Top 10 Highest-Impact Demo Day Improvements

### Summary Matrix

| # | Improvement | Category | Severity | Complexity | Est. Time | Est. AI Tokens | Impact |
|---:|---|---|---|---|---:|---:|---|
| 1 | Fix Agreement edit lock (`vacantUnits===0`), double `৳৳`, `step="100"`, and `NaN` inputs | Essential | **Critical** | Low | 15–20m | ~2.5k–3.5k | Prevents live form lockouts & validation blocks |
| 2 | Remove dead Settings toggles, show real Org name, fix Expense Unit dropdown | Essential | **High** | Low–Med | 30–40m | ~4.0k–5.5k | Eliminates fake/incomplete UI controls |
| 3 | Fix WhatsApp modal log-after-open order, fallback link & wording | Essential | **High** | Low | 25–30m | ~3.0k–4.0k | Protects honest `opened_whatsapp` demo claim |
| 4 | 1-click Pay & WhatsApp buttons on Dashboard follow-ups & Invoice detail; scoped Units link | Essential | **High** | Medium | 45–60m | ~5.0k–7.0k | Cuts core demo workflow clicks by >50% |
| 5 | Printable BDT Payment Receipt modal & print-ready Owner Statement (`@media print`) | Essential | **High** | Medium | 45–60m | ~5.0k–7.0k | Delivers complete Payment → Receipt story |
| 6 | Add `/favicon.svg`, replace `$` icon with `৳`, add `animate-slide-in`, sync `Layout` path & mobile header | Essential | **Medium** | Low | 25m | ~3.0k–4.0k | Fixes 404 + reinforces Bangladesh-first identity |
| 7 | Upgrade Dashboard 12-mo chart (Y-axis scale, year, interactive hover/tap values, date presets) | Optional Polish | **Medium** | Medium | 60–75m | ~6.0k–8.0k | High "wow factor" in opening 15s (`Presentation`) |
| 8 | Modal `Esc` close / initial focus & Register radio card keyboard focus rings | Optional Polish | **Medium** | Low | 20–25m | ~2.5k–3.5k | Accessibility & keyboard demo smoothness |
| 9 | Reports cleanup: context-aware filters, `.money` alignment, fix unused `StatCard` color | Optional Polish | **Medium** | Low | 25–35m | ~3.5k–4.5k | Cleaner financial analytics consistency |
| 10 | Mobile card layouts for dense 7–9 column tables + Tenant current-unit column | Optional Polish | **Low–Med** | Med–High | 60–90m | ~7.0k–9.0k | Elevates 390px mobile experience beyond horizontal scroll |

---

### Detailed Issue & Improvement Breakdown

#### 1. Broken Currency Inputs (`step="100"`, `NaN`), Double `৳৳` & Agreement Edit Lock *(Essential)*
- **Problem:**
  1. `AgreementsPage.tsx:350` disables Submit with `disabled={vacantUnits.length === 0 || tenants.length === 0}` even when `editingAgreement` is open — locking out edits whenever all units are occupied.
  2. `AgreementsPage.tsx:310` interpolates `৳${formatCurrency(unit.monthly_rent_paisa)}/mo`, rendering **`৳৳25,000/mo`**.
  3. `AgreementsPage.tsx:323,327`, `ExpensesPage.tsx:289`, and `UnitsPage.tsx:326,330` set `step="100"` on BDT `<input type="number">`, blocking valid non-100 amounts (e.g., `৳2,350` repair).
  4. `AgreementsPage.tsx:323,327` and `ExpensesPage.tsx:289` omit `|| 0` in `parseFloat(val) * 100`, turning cleared fields into `NaN`.
- **Evidence:** `src/client/pages/AgreementsPage.tsx` (L310, L323, L327, L350), `ExpensesPage.tsx` (L289), `UnitsPage.tsx` (L326, L330).
- **Severity:** **Critical** (live demo submission blocker).
- **Improvement:** Change submit guard to `!editingAgreement && (vacantUnits.length === 0 || tenants.length === 0)`; remove extra `৳`; switch `step="1"` (or `"0.01"`); guard `parseFloat(...) || 0`.
- **Time / Tokens / Impact:** 15–20m · ~2.5k–3.5k tokens · High reliability impact.

#### 2. Dead Preferences Toggles, Raw Org UUID & Unwired Expense Unit Selector *(Essential)*
- **Problem:**
  1. `SettingsPage.tsx:221-245` renders interactive-looking "Dark Mode" and "Notifications (Email notifications for payments and reminders)" switches with zero `onClick` handlers or backend state, contradicting real behavior.
  2. `SettingsPage.tsx:215` displays truncated `organization_id` UUID instead of current organization name, and `SettingsPage.tsx:113,299` lack `overflow-x-auto` / responsive wrapping on mobile.
  3. `ExpensesPage.tsx:273-277` renders a hardcoded empty `<select>` (`{/* Units would be loaded based on property */}`), making unit-level expense assignment impossible in UI.
- **Evidence:** `src/client/pages/SettingsPage.tsx` (L113, L215, L221–245, L299), `src/client/pages/ExpensesPage.tsx` (L273–277).
- **Severity:** **High** (judges penalize fake/dead UI switches).
- **Improvement:** Wire Settings Dark Mode toggle to the same persisted `rentex-theme` state (or remove Preferences card if redundant), remove the fake Email Notifications toggle, show resolved org name in Profile, make Members row `flex-col sm:flex-row`, and populate `ExpensesPage` Unit dropdown from `unitApi.list({ propertyId })`.
- **Time / Tokens / Impact:** 30–40m · ~4.0k–5.5k tokens · High trust & completeness impact.

#### 3. WhatsApp Reminder Modal Ordering, Popup Fallback & Button Label *(Essential)*
- **Problem:** `InvoicesPage.tsx:168-179` calls `reminderApi.sendWhatsApp(...)` **before** `window.open(...)`. If a browser blocks the popup (`!popup`), the database still records `opened_whatsapp`, violating `docs/TECHNICAL_ARCHITECTURE.md` & `docs/ACCEPTANCE_TESTS.md`. Additionally, the CTA says `"Open WhatsApp & Send"` (overstating action compared to `"Open WhatsApp"`), and blocked popups don't display a direct clickable `https://wa.me/...` anchor fallback.
- **Evidence:** `src/client/pages/InvoicesPage.tsx` (L165–182, L397–405).
- **Severity:** **High** (breaks a core differentiator & acceptance criterion).
- **Improvement:** Either validate/build `wa.me` link from `reminderContext` synchronously on click -> open `window.open` -> persist `opened_whatsapp` only when `!popup === false` (or show an explicit clickable `wa.me` fallback button inside the modal when blocked and only log on confirmed open). Rename button to `"Open WhatsApp"`.
- **Time / Tokens / Impact:** 25–30m · ~3.0k–4.0k tokens · High rubric impact (`Taking feedback` / honest UX).

#### 4. Actionable Follow-Ups & Seamless Cross-Page Workflow Links *(Essential)*
- **Problem:**
  1. `DashboardPage.tsx:286-309` `"Invoices Requiring Follow-Up"` shows open dues without quick `"Record Payment"` or `"WhatsApp"` buttons.
  2. `InvoicesPage.tsx:253-269,312-335` has no `"Record Payment"` action on unpaid/partial rows or inside the Invoice Detail Modal, forcing users to navigate manually to `/payments` and re-select the tenant/invoice. Also `InvoicesPage.tsx:216` leaves an empty 4th grid column and lacks tenant/unit search.
  3. `PropertiesPage.tsx:457` links `"View Units"` to `/units` without `?propertyId=...`, discarding selected property context.
- **Evidence:** `DashboardPage.tsx` (L286–309), `InvoicesPage.tsx` (L216, L253–269, L312–335), `PropertiesPage.tsx` (L457).
- **Severity:** **High** (workflow friction during 7-minute live demo).
- **Improvement:** Support URL query pre-selection (`/payments?invoiceId=...`, `/invoices?remind=...`, `/units?propertyId=...`), add compact `Pay` & `WhatsApp` icon actions on Dashboard Follow-Up rows & Invoice Detail Modal, and add a client-side search box in `InvoicesPage`'s 4th filter column.
- **Time / Tokens / Impact:** 45–60m · ~5.0k–7.0k tokens · High Demo Day speed & polish.

#### 5. Printable BDT Payment Receipt & Owner Statement (`@media print`) *(Essential)*
- **Problem:** `PaymentsPage.tsx` has no receipt view after recording a payment (`USER_WORKFLOWS.md` Step 5 explicitly specifies `show receipt`; `PLAN.md` lists PDF payment receipts as P1), and `ReportsPage.tsx` Owner Statement has CSV export only—no clean printable statement for property owners.
- **Evidence:** `src/client/pages/PaymentsPage.tsx` (L203–260), `src/client/pages/ReportsPage.tsx` (L399–443).
- **Severity:** **High** (closes a visible P0/P1 story gap with zero heavy dependencies).
- **Improvement:** Add a `"Receipt"` modal on `PaymentsPage` rows (and auto-offer after recording payment) displaying org name, receipt #, tenant, unit, period, method, reference, amount, and remaining balance + `"Print / Save PDF"` (`window.print()`) styled with Tailwind `print:` utilities. Add `"Print Statement"` alongside `"Export CSV"` in `ReportsPage`.
- **Time / Tokens / Impact:** 45–60m · ~5.0k–7.0k tokens · High commercial & judge memorability.

#### 6. Brand Visual Hygiene: Favicon, Taka Icon (`৳`), Toast Animation & Mobile Topbar *(Essential)*
- **Problem:**
  1. `index.html:8` requests `/favicon.svg`, but `public/` does not exist (404 in browser devtools).
  2. `Layout.tsx:274` `CurrencyBangladeshiIcon` draws a `$` dollar icon; `DocumentTextIcon` and `DocumentCurrencyIcon` are duplicates.
  3. `Toaster.tsx:77` references `animate-slide-in`, which is undefined in `index.css` and `tailwind.config.js`.
  4. `Layout.tsx:168` hides workspace name on `< sm` (`390px`), leaving an empty middle bar, and `currentPath` (`Layout.tsx:28-33`) ignores programmatic `preact-router` `route()` transitions.
- **Evidence:** `index.html` (L8), `Layout.tsx` (L28–33, L168, L258–281), `Toaster.tsx` (L77), `index.css`.
- **Severity:** **Medium** (visible craft/console polish).
- **Improvement:** Add `public/favicon.svg` (`৳` / building mark), replace `$` path with custom `৳` SVG icon, define `@keyframes slide-in` in `index.css`, show compact `RenTEX` / org name on mobile header, and sync `currentPath` via `Router` `onChange` or custom navigation event.
- **Time / Tokens / Impact:** 25m · ~3.0k–4.0k tokens · Medium–High visual credibility.

#### 7. Interactive Dashboard Chart Upgrade, Y-Axis Scale & Date Presets *(Optional Polish)*
- **Problem:** `DashboardPage.tsx:217-251` lacks Y-axis currency scale markers, year subtitle, mobile-accessible value tooltips (uses desktop-only `title=""`), and doesn't plot `expenses` despite receiving it in `monthlyTrend`. Also lacks quick date-range presets (`This Month`, `Last 30d`, `YTD`) while 8 KPI cards stack tall on mobile.
- **Evidence:** `src/client/pages/DashboardPage.tsx` (L59–62, L167–255).
- **Severity:** **Medium** (missed visual differentiation).
- **Improvement:** Add compact Y-axis ticks (`0`, `50%`, `max`), tap/hover floating tooltip pill per month, optional 3rd bar/dot for Expenses, and 3 quick preset pills above the date pickers.
- **Time / Tokens / Impact:** 60–75m · ~6.0k–8.0k tokens · High visual impact (`Presentation`).

#### 8. Modal Keyboard Accessibility (`Esc` / Focus) & Register Card Focus *(Optional Polish)*
- **Problem:** `Modal.tsx` and `ConfirmDialog.tsx` ignore the `Escape` key and do not manage focus; `RegisterPage.tsx:169-203` uses `sr-only` radio cards without `focus-within:ring-2`.
- **Evidence:** `src/client/components/Modal.tsx`, `ConfirmDialog.tsx`, `src/client/pages/RegisterPage.tsx` (L169–203).
- **Severity:** **Medium**.
- **Improvement:** Add `keydown` `Escape` listener + `tabIndex={-1}` focus on open inside `Modal`/`ConfirmDialog`, and `focus-within:ring-2 focus-within:ring-primary-500` on `RegisterPage` radio cards.
- **Time / Tokens / Impact:** 20–25m · ~2.5k–3.5k tokens · Medium accessibility & demo reliability.

#### 9. Reports Filter Relevance, Tabular Money & `StatCard` Cleanup *(Optional Polish)*
- **Problem:** `ReportsPage.tsx:251` uses `lg:grid-cols-5` for 4 inputs (blank column), keeps irrelevant filters visible on Monthly/Tenant tabs, passes unused `color` prop to `StatCard` (L459), and omits `.money` (`tabular-nums`) on report cards and Tenant/Monthly numeric cells.
- **Evidence:** `src/client/pages/ReportsPage.tsx` (L249–280, L335–465).
- **Severity:** **Medium**.
- **Improvement:** Switch grid to `lg:grid-cols-4`, disable/hide irrelevant filters per active tab, apply `.money` to numeric columns, and wire subtle top/left accent border from `color` in `StatCard`.
- **Time / Tokens / Impact:** 25–35m · ~3.5k–4.5k tokens · Medium analytics consistency.

#### 10. Mobile Card View for Dense Tables & Tenant Unit Context *(Optional Polish)*
- **Problem:** All 6 ledger/list tables (`Units`, `Tenants`, `Agreements`, `Invoices`, `Payments`, `Expenses`) require sideways scroll on 390px viewports, `TenantsPage` lacks a current-unit column, and `Invoices`/`Payments`/`Expenses` lack compact filtered summary totals.
- **Evidence:** `TenantsPage.tsx` (L140–175), `InvoicesPage.tsx` (L225–275), `PaymentsPage.tsx` (L205–260), `UnitsPage.tsx` (L247–290).
- **Severity:** **Low–Medium**.
- **Improvement:** Add lightweight `md:hidden` stacked cards for `Invoices` & `Payments` (highest mobile demo visibility) and add summary KPI pills above the table.
- **Time / Tokens / Impact:** 60–90m · ~7.0k–9.0k tokens · Medium mobile polish (lower ROI per token than #1–#6).

---

## 3. Three Most Visually Impressive Demo Opportunities

1. **Executive Analytics Hero (`DashboardPage.tsx`):** Clean SVG/bar chart with Y-axis BDT scale, hover/tap monthly breakdown (`Billed`, `Collected`, `Expenses`), quick date presets (`This Month`, `YTD`), and **1-click `Pay` + `WhatsApp` buttons directly inside `"Invoices Requiring Follow-Up"`** — turning the landing screen from a static summary into a live command center.
2. **Instant Printable BDT Rent Receipt & Owner Statement (`PaymentsPage.tsx`, `ReportsPage.tsx`):** Triggering a clean, branded Bangladesh rent receipt right after recording a partial payment (and printing a clean Owner Statement) makes the product feel immediately production-ready for real landlords with zero heavy PDF dependencies.
3. **Bangladesh-First Craft & Honest Messaging UX (`Layout.tsx`, `InvoicesPage.tsx`, `public/favicon.svg`):** Replacing generic `$` icons with custom `৳` Taka iconography, fixing `/favicon.svg`, and tightening the bilingual EN/বাংলা WhatsApp preview modal (with verified `opened_whatsapp` log-after-open & clickable fallback) showcases intentional localization and engineering integrity.

---

## 4. Token Consumption Report (Phase 1)

*Note: Runtime harness does not expose exact token telemetry; figures below are transparent estimates (~4 chars/token).*

- **Estimated Input Tokens:** ~25,500
  - `AUDIT/{PROGRESS,ROADMAP}.md` (~1.8k)
  - Core shell/styles/components (`index.html`, `index.css`, `App.tsx`, `Layout.tsx`, `Modal`, `ConfirmDialog`, `LoadingSpinner`, `Toaster`) (~4.2k)
  - Full reads of priority pages (`DashboardPage`, `InvoicesPage`, `ReportsPage`, `PaymentsPage`, `LoginPage`) (~11.5k)
  - Targeted slices of remaining 7 pages (`Agreements`, `Properties`, `Units`, `Tenants`, `Expenses`, `Settings`, `Register`) (~6.5k)
  - Bash probes (`wc -l`, `grep`, Python PNG IHDR/IDAT check) (~1.5k)
- **Estimated Output Tokens:** ~4,200 (`AUDIT/PHASE-1.md`, updates to `AUDIT/PROGRESS.md`, `todo.md`, `DEVLOG.md`, response summary)
- **Estimated Total Tokens:** **~29,700 tokens** (within Phase 1 budget of 21.5k–31.0k)
- **Actual Usage:** Not exposed by runtime harness.
- **Unnecessary Work Avoided:**
  - Tested image support once on 2 PNGs; avoided loading the remaining 24 screenshots after confirming image attachments are omitted by current model.
  - Resolved the light-vs-dark screenshot anomaly via a lightweight Python PNG pixel-sum script (0 image tokens).
  - Avoided full reads of ~1,500 lines across lower-density/repetitive page sections and deferred all `src/server/` & `src/shared/` inspection to Phases 2–3.

---

**Next Phase:** **PHASE 2 — Critical Workflow & Functional Audit** (`AUDIT/PHASE-2.md`). Waiting for approval.
