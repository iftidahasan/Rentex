# CLI Prompt 02 — Implement RenTEX P0

Read `AGENTS.md`, `PLAN.md`, `docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md` and `docs/ACCEPTANCE_TESTS.md`.

Implement RenTEX P0 in the existing repository. Preserve the working stack and functionality unless a specific, documented change is necessary.

Required end-to-end capabilities:
1. Authentication and organization setup.
2. Individual landlord and property management company organization types.
3. Multiple property owners.
4. Multiple properties, buildings, floors and units.
5. Tenant registration and unit assignment.
6. Rental agreement records.
7. Monthly rent invoice generation with duplicate protection.
8. Full and partial payment recording.
9. Accurate outstanding balance and invoice status.
10. Expense recording.
11. Dashboard metrics and basic reports backed by real database records.
12. Server-side organization isolation and role checks.
13. Responsive web interface.

Rules:
- Agree on schema and API contracts before parallelizing.
- Use integer paisa, database transactions and audit history for financial operations.
- Use Asia/Dhaka business dates for rent cycles.
- Never hardcode dashboard figures.
- No payment gateway, tenant app, WhatsApp/SMS or advanced accounting in P0.
- Add migrations and tests.
- Run tests/build checks after each meaningful milestone.
- Update DEVLOG and documentation.

Work in small integrated milestones. At the end, report implemented workflows, changed files, migrations, tests and known blockers. Do not claim completion for untested functionality.
