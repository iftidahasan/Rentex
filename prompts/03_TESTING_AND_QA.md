# CLI Prompt 03 — RenTEX End-to-End QA

Read `AGENTS.md` and `docs/ACCEPTANCE_TESTS.md`.

Test the running RenTEX application using the existing test framework and browser automation already available in the repository. Do not install large new tooling unless necessary.

Prioritize:
- Authentication and organization isolation.
- Owner/property/building/floor/unit creation.
- Tenant onboarding and agreement assignment.
- Monthly invoice generation and duplicate prevention.
- Partial/full payment arithmetic.
- Payment reversal and retry/idempotency.
- Expense creation and property attribution.
- Dashboard/report reconciliation.
- Mobile and desktop responsiveness.
- Persistence after reload.

Use a test organization and fictional tenants. Never use real tenant personal data.

For every failure:
1. Reproduce it.
2. Identify the root cause.
3. Fix the smallest relevant unit.
4. Add or update a regression test.
5. Rerun the affected tests.

Finish with a clear pass/fail checklist, commands run, evidence, known limitations and demo blockers. Update DEVLOG.md. Do not spend time polishing low-impact UI details while a P0 workflow is broken.
