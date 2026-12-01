# Claude Code Project Instructions

Read `AGENTS.md` first. It is the source of truth for shared project rules.

Before coding:
- Inspect the existing repository and current Git branch.
- Preserve the original TexNote project and work only on the dedicated `rentex` branch.
- Read `PLAN.md`, `docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md` and `docs/DATABASE_SCHEMA.md`.
- Confirm file ownership and API/schema contracts before parallel implementation.

Follow all financial, security, organization-isolation, testing and deadline rules in `AGENTS.md`.

## Context tools
- Use **Graphify** first for codebase questions (`graphify query`, `path`, `explain`; refresh with `graphify update .`) instead of broad grep.
- Use **Context7** MCP for current Fastify/Preact/Zod/Tailwind/library documentation.
- Use **Claude-Mem** MCP (`search` → `timeline` → `get_observations`) for prior-session context, then verify against code and tests.
- Token-tight environments: read `AGENTS.compact.md`; details in `docs/AGENT_TOOLING.md`.

Rent reminders are P1. Implement only the documented WhatsApp Click-to-Chat scope after P0 works end to end. Do not claim a message was sent or delivered, do not implement SMS sending, and keep the SMS option disabled as "Coming Soon".

Do not produce a plan-only response when implementation is requested. Make the smallest safe, tested change, update documentation and report evidence.
