# RenTEX — Instructions for All Coding Agents

## Mission
Build a reliable, demonstrable RenTEX MVP for the December 1, 2026, 8:00 PM Bangladesh-time deadline.

## Mandatory first actions
1. Inspect the repository, Git status, package manifests, database, routes, tests and existing documentation.
2. Do not overwrite or delete the original TexNote project.
3. Create and work on a separate `rentex` Git branch. If the branch already exists, inspect it before proceeding.
4. Write a short repository assessment to `DEVLOG.md`.
5. Identify existing working infrastructure and reuse it where sensible.
6. Before parallel work, agree on database schema, API contracts and file ownership.

## Agent tooling (use before broad reading)
- **Codebase Atlas (`docs/AI_MAP.md`)** — read this 1 compact file first for Mermaid architecture/domain graphs and exact `file:line` anchors across routes, pages, shared utilities, and DB tables.
- **Graphify** — persistent local code graph (`graphify-out/`), zero model tokens. Prefer `graphify query "..."`, `graphify path "A" "B"`, `graphify explain "X"` over repo-wide grep; refresh with `graphify update .`. If `graphify-out/GRAPH_REPORT.md` exists, read it first.
- **Context7** — live library/framework docs via MCP. Resolve the library id, fetch one focused topic, then code. Use before guessing Fastify, Preact, Zod, Tailwind, date-fns-tz or better-sqlite3 APIs.
- **Claude-Mem** — persistent session memory via MCP. Search with `search` → `timeline` → `get_observations`; treat results as hints and verify against code, git and tests.
- **Token budget** — targeted `grep` + ranged `read`; never full-read `DEVLOG.md` (72 KB, use `tail`/`grep`), `docs/IMPLEMENTATION_READINESS_AUDIT.md`, `UI_UX_*.md`, `AUDIT/*`, `package-lock.json`, `dist/`, `test-results/`, `screenshots/`.
- Compact rule set for small contexts: `AGENTS.compact.md`. Full tool usage: `docs/AGENT_TOOLING.md`.

## Product requirements
- Support individual landlords and property management companies.
- Support multiple organizations with strict organization-level data isolation.
- Support multiple property owners within a management organization.
- Support multiple properties, buildings, floors and rental units.
- Support tenants, rental agreements, monthly rent invoices, partial/full payments, outstanding balances, expenses and reports.
- Bangladesh-first: BDT, local payment methods and Asia/Dhaka date handling.
- P1: WhatsApp Click-to-Chat rent reminders, bilingual editable templates, reminder history and a disabled SMS "Coming Soon" option. See the reminder rules below.

## Engineering rules
- Preserve existing functionality unless a change is explicitly required.
- Do not perform broad rewrites or framework migrations without evidence and approval.
- Do not invent features outside the agreed MVP to meet the deadline.
- Use database migrations and constraints; do not rely on frontend-only validation.
- Enforce authorization on the server for every organization-scoped operation.
- Use parameterized database queries.
- Use integer paisa for money. Never use floating-point arithmetic for financial calculations.
- Use transactions for payment recording, invoice updates and other multi-step financial writes.
- Never silently delete financial records. Use void/reversal/correction workflows with audit history.
- Validate inputs on the server and provide useful errors.
- Keep secrets in environment variables; never commit credentials.
- Do not add fake dashboard numbers. Demo data must be stored in the database.
- Add tests for financial calculations, authorization and core workflows.
- Keep UI responsive and accessible.

## Financial invariants
For each invoice:
`outstanding_paisa = total_paisa - sum(valid_applied_payments_paisa)`

- Outstanding cannot be negative unless the system explicitly models overpayment as tenant credit.
- Partial payments must not mark an invoice fully paid.
- Reversed/voided payments must not count as collected.
- Do not count the same payment twice.
- Store currency and monetary amount consistently.
- Define how advance payments and tenant credits are represented before implementing them.

## Rent reminder rules (P1)
- Reminders are P1. Do not start them while any P0 workflow is broken, and never let them delay the Demo Day deadline.
- Only invoices with `outstanding_paisa > 0` are remindable. Fully paid, void and draft invoices must not expose an active reminder action.
- Derive outstanding from `total_paisa` minus posted, non-reversed payments. Never trust a balance supplied by the browser.
- The active channel is WhatsApp Click-to-Chat: `https://wa.me/<normalized-phone>?text=<encoded-message>`. The landlord must press Send manually.
- Normalize `01XXXXXXXXX` and `+8801XXXXXXXXX` to `8801XXXXXXXXX`; validate before opening WhatsApp and handle missing or invalid numbers gracefully.
- Messages must include tenant name, property name, building/unit, billing month, outstanding amount in BDT, due date and landlord/management company name. Support Bangla (Bengali) and English templates with preview/edit and correct UTF-8 URL encoding.
- Reminder history must record tenant, invoice, channel, timestamp, initiating user and status. Use `opened_whatsapp`; never record or display `sent` or `delivered` without a real provider confirmation.
- SMS is visible but disabled and labeled "Coming Soon". Do not add a fake send path, provider call or success message.
- Reminder context and history endpoints must enforce session membership and organization isolation on the server.
- Reminder work must not modify rent, invoice, payment or balance calculations.

## Collaboration rules
- One agent owns schema/migrations and API contracts.
- Other agents must follow the agreed contracts and must not independently redesign the schema.
- Avoid concurrent edits to the same files.
- Communicate changed files, migrations, endpoints, assumptions and tests.
- Integrate frequently; run tests after each integration.
- Do not claim a task is complete unless it has been tested.

## Deadline prioritization
P0 is mandatory. P1 is limited to the documented WhatsApp Click-to-Chat reminder slice and only starts after P0 works end to end. P2 is out of scope for Demo Day. P1 reminders are optional for Demo Day and must not block the P0 demo.
If time is short, reduce polish and secondary features, not correctness of rent/payment calculations or tenant/property isolation.

## Before finishing any task
1. Run `npm run check` (`typecheck` + `lint` + `vitest` + `build`). CI workflows: `.github/workflows/{ci,deploy}.yml`.
2. Inspect `git diff`.
3. Update `DEVLOG.md`.
4. Report completed work, tests run, known issues and next blocker.
