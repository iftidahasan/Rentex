# RenTEX --- Tenant Lifecycle & Dashboard Implementation

> **AI-agent execution brief.** Read this file once, inspect the
> repository selectively, create/update the project TODO, then
> implement, verify and test. Do not stop after planning. The owner will
> perform final manual acceptance testing.

## 0. Mission

Upgrade RenTEX into a practical property-management workflow where an
operator can:

1.  See portfolio and occupancy health on the dashboard.
2.  Select a vacant unit and onboard a new tenant through one guided
    flow.
3.  Assign an existing tenant without creating a duplicate.
4.  Create/manage tenancy terms, agreement records and security
    deposits.
5.  Open an existing tenant profile and inspect their tenancy history
    and complete transaction ledger.

Deliver a cohesive, responsive experience. Do not copy reference
screenshots literally; adapt the concepts to the existing RenTEX design
system and product.

## 1. Mandatory execution instructions

-   Inspect the existing app structure, routes, auth/permissions,
    components, data models, API contracts, migrations, tests and
    current TODO/plan. Use targeted search and dependency/code-graph
    tools if already available; avoid reading the entire repository or
    dumping large files.
-   Treat the current implementation as source of truth. Reuse existing
    entities and workflows where possible. Identify gaps before changing
    anything.
-   First create/update `TODO.md` (or the repository's existing task
    file) with small, ordered, testable tasks and mark the active task.
    Update planning only as needed; do not create duplicate planning
    documents.
-   Then implement the complete scope below. Do not return only a plan
    or ask for approval for routine implementation decisions.
-   Preserve existing routes, features, business rules, API contracts
    and visual identity unless a change is necessary and documented. No
    broad rewrite, fake data, placeholder buttons, dead controls or
    unnecessary dependencies.
-   Keep changes focused. Prefer existing libraries, patterns and
    components. Do not rename or restructure unrelated code.
-   Follow existing coding conventions and tenant/property data
    isolation. Enforce authorization and server-side validation; never
    rely on UI-only checks.
-   Before schema changes, inspect current relationships and migration
    conventions. Use reversible/safe migrations, preserve existing
    records and avoid destructive resets.
-   Keep financial records auditable. Do not silently overwrite, delete
    or reinterpret posted transactions. Use the existing
    correction/reversal pattern if one exists.
-   Run relevant tests after each meaningful slice, then the full
    available verification suite. Fix regressions before finishing.
-   Update TODO/DEVLOG/implementation notes with actual outcomes,
    commands run, test counts and remaining limitations. Never claim a
    test passed unless it ran successfully.

## 2. Dashboard: portfolio and occupancy

Improve the existing dashboard without turning it into a chart-heavy
wall.

**Portfolio overview** - Show useful existing-data KPIs: properties,
buildings/blocks (if supported), total units, occupied units, vacant
units and occupancy rate. - Add financial KPIs only when the existing
data supports accurate definitions: rent expected, collected and
outstanding. Clearly define the selected period and avoid mixing billed,
collected, deposit and outstanding amounts. - Add compact, useful
visualizations: occupancy distribution and property-level comparison.
Charts must use real API/database data, loading/error/empty states and
existing date/filter conventions. - Add an actionable attention area for
overdue rent, upcoming agreement expirations and vacant units only where
these records/statuses are available.

**Interactive floor/unit explorer** - Provide property and building
selectors; show floors and their units in a compact grid. - Use
consistent, accessible status treatments with text/legend as well as
color: occupied, available/vacant, maintenance and any other statuses
actually supported by the domain. Do not invent unsupported states. -
Each unit tile should show a readable unit identifier and status.
Selecting a tile opens the existing unit detail route or a contextual
drawer with relevant tenant, rent, agreement and payment summary plus
permitted actions. - Keep the dashboard overview compact. If the full
grid is too large, show a useful preview and link to the existing
occupancy explorer; do not duplicate occupancy business logic. - Mobile:
stack sections, keep tiles touch-friendly, avoid horizontal page
overflow and ensure bottom navigation/safe-area does not cover content.

## 3. Tenant onboarding: one guided workflow

Create a guided modal/drawer/wizard launched from the appropriate
existing entry points (e.g. Add Tenant and Assign Tenant from an
available unit). Do not build one huge, crowded form.

Suggested steps (adapt to existing model and UX): 1. **Tenant** ---
search by phone/name first; select an existing tenant or create a new
one. Prevent accidental duplicates and provide a clear
match/confirmation path. Capture only fields supported/needed by the
current system; mark optional fields accurately. 2. **Property & unit**
--- choose an available unit, or prefill it when launched from a unit.
Validate availability again on the server at submission to prevent
double assignment. 3. **Tenancy & agreement** --- start date, end/term,
monthly rent, due-day/rules and other existing supported terms. Show a
review summary. Preserve agreement history; renewal/amendment must not
overwrite prior agreements. 4. **Security deposit & initial charges**
--- record deposit amount due and amount actually received separately.
Support unpaid/partial/paid states if compatible with the existing
payment model. Keep security deposit distinct from rent income and
ordinary rent dues. 5. **Review & confirm** --- show tenant, unit,
tenancy dates, rent, deposit due/received and initial payments before
committing. Generate/store agreement or receipt only through existing
supported document flows.

**Critical rules** - Creating a tenant is not the same as creating a
tenancy. Model and persist them separately according to the existing
architecture. - A tenant may have multiple historical tenancies and may
move units. Preserve history and transaction ownership. - Do not mark a
unit occupied or a deposit collected until the corresponding
tenancy/payment operation is successfully persisted. - Prevent duplicate
active assignments and concurrent allocation of the same unit. - Use a
safe transaction/atomic server operation for tenancy creation, unit
assignment and initial financial records where supported. Handle
failures without leaving partial/inconsistent state. - Make the flow
resumable only if the current architecture supports drafts safely;
otherwise do not create abandoned partial records. - Provide clear
success/error feedback and a route/link to the newly created tenant
profile.

## 4. Existing tenant profile

Upgrade the existing tenant detail experience rather than creating a
competing profile system.

Include, where supported: - Identity/contact summary and tenant
status. - Current unit/property and active tenancy summary. - Agreement
details, dates, renewal/history and document access. - Security deposit
ledger: required, received, outstanding, adjustments and refunds. Keep
deposit accounting separate from rent. - Financial summary with clearly
defined totals. - Chronological transaction ledger for rent, deposit,
utility/other charges, fees, partial payments, refunds and adjustments
that exist in the system. - Filters by transaction type/date/status and
access to existing invoice/payment detail. - Previous tenancies and unit
moves, without losing historical records. - Contextual actions according
to permissions: record payment, view/download agreement, edit allowed
details, renew/close tenancy and other existing supported actions.

Every displayed total must reconcile with the underlying ledger and
existing financial rules. Do not fabricate transactions or derive
financial truth from UI-only calculations.

## 5. Responsive UX and accessibility

-   Preserve RenTEX branding and existing design tokens. Maintain visual
    consistency with current desktop and mobile screens.
-   Desktop: efficient dashboard grid, readable tables and a well-sized
    onboarding modal or side drawer.
-   Mobile: compact KPI cards, stacked analytics, responsive unit grid,
    accessible full-screen wizard/drawer, clear back/next actions and no
    clipped controls.
-   Use semantic labels, keyboard-accessible controls, visible focus,
    sufficient contrast and status text/icons in addition to color.
-   Provide loading, empty, validation, permission-denied and error
    states.
-   Avoid excessive animation, oversized whitespace, unnecessary charts
    and duplicate navigation/actions.

## 6. Data integrity, permissions and security

-   Follow existing authentication, tenant/organization scoping and role
    permissions on every read/write.
-   Validate all submitted IDs, amounts, dates, unit availability and
    tenancy constraints server-side.
-   Prevent cross-property/cross-organization data leakage.
-   Use decimal-safe monetary handling and the repository's currency
    conventions; format BDT consistently if that is the app's
    established locale.
-   Record actor, timestamp and audit trail using existing conventions.
-   Protect sensitive tenant documents and personal data with existing
    access controls. Do not expose private document URLs publicly.
-   Do not change production data or run destructive commands.

## 7. Verification and tests

Add/update tests for the actual architecture and run them. At minimum
verify:

**Tenant and tenancy** - New tenant onboarding succeeds. - Existing
tenant can be selected without duplicate creation. - Phone/name
duplicate match is handled safely. - Unit already occupied/unavailable
is rejected server-side. - Concurrent attempts cannot assign one unit
twice. - Tenant can have historical tenancies and a new tenancy without
losing history. - Agreement dates/terms validate correctly. - Deposit
due, partial receipt, full receipt, adjustment/refund (where supported)
remain separate from rent. - Failed onboarding does not leave partial or
inconsistent records. - Permissions and organization/property isolation
are enforced.

**Ledger and profile** - Tenant profile shows correct active and
historical tenancies. - Transaction list is chronological and
filterable. - Totals reconcile with persisted transactions. - Existing
payment/invoice workflows remain functional.

**Dashboard and responsive UI** - KPI values match real backend data and
defined period. - Property/building selection updates the unit grid
correctly. - Unit status, selection and detail action work. -
Loading/empty/error states render correctly. - Desktop and mobile
layouts have no overflow, clipped actions or bottom-navigation
overlap. - Run existing unit/integration/e2e tests and relevant
Playwright flows if configured.

Run the repository's actual lint, typecheck, build and test commands
(discover them from package/config files; do not guess). Report
unavailable test infrastructure honestly.

## 8. Completion report

At completion, provide a concise report: - Main files/modules changed. -
Features completed. - Database migrations and API changes, if any. -
Tests/commands executed and exact pass/fail results. - Manual checks
still required by the owner. - Known limitations or deferred tasks.

The owner will perform final manual acceptance testing. Leave the
application in a runnable, tested state with no known blocking
regression.

------------------------------------------------------------------------

## 9. Agent prompt --- execute this brief

You are the implementation agent working in this RenTEX repository. Read
`implementation.md` fully and follow it as the source of truth. Inspect
the existing code selectively, update the existing TODO/task plan first,
then immediately implement the dashboard occupancy experience, tenant
onboarding workflow and existing-tenant profile/ledger. Preserve current
functionality, data, routes and contracts; use real persisted data; keep
financial and tenancy records auditable. Add safe migrations only if
necessary. Test each slice, run the available full verification suite,
fix regressions, and update TODO/DEVLOG with verified results. Do not
stop at analysis or planning, do not fabricate success, and do not wait
for the owner to test before completing your own automated verification.
Finish with the concise completion report defined above.
