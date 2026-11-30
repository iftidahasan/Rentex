# CLI Prompt 01 — Repository Assessment & Safe Setup

Read `AGENTS.md`, `PLAN.md` and `docs/` before acting.

Inspect the current repository thoroughly enough to identify:
- Current framework, package manager and app entry points.
- Frontend routes/components and backend/API structure.
- Database engine, schema, migrations and seed data.
- Authentication and authorization implementation.
- Existing tests, build/lint/typecheck commands.
- Deployment configuration and environment variables.
- Reusable features and technical risks.

Do not scan every file indiscriminately. Use repository search, dependency manifests, route maps, schema inspection and targeted file reads.

Preserve the original TexNote project. Create a dedicated `rentex` branch and verify Git status. Do not delete or overwrite existing work.

Write a concise assessment to `DEVLOG.md` and propose the smallest implementation path that satisfies RenTEX P0. Identify the exact files/modules to reuse, change or add. Do not begin a broad rewrite. If safe setup is complete and no blocker exists, proceed with the agreed foundation tasks.
