# RenTEX — Compact Agent Rules (token-optimized)

Full rules: `AGENTS.md`. Detail: `docs/AGENT_TOOLING.md`. This file may be loaded instead of `AGENTS.md` when context is tight; it never overrides it.

## Mission / deadline
Reliable RenTEX MVP by **Dec 1, 2026, 8:00 PM Asia/Dhaka**. P0 first; P1 = WhatsApp reminders only; P2 out of scope.

## First actions
1. Check `git status` / branch (`rentex`), never touch original TexNote.
2. `graphify-out/GRAPH_REPORT.md` if present, then targeted grep/read.
3. Agree schema + API + file ownership before parallel work.

## Hard rules
- Server-side authz on every org-scoped route; strict organization isolation.
- Parameterized SQL only. Integer **paisa** only — no floats for money.
- DB migrations + constraints, not frontend-only validation.
- Transactions for payment/invoice/multi-step writes.
- Never delete financial records: void/reverse/correct with audit history.
- Secrets in env; no credentials in git. No fake dashboard numbers.
- Tests for money math, authorization, core workflows.

## Money invariant
`outstanding_paisa = total_paisa - sum(valid_applied_payments_paisa)`
- Never negative (unless explicit tenant credit).
- Partial ≠ paid; reversed/void ≠ collected; never double-count.
- Define advance/credit representation before coding it.

## Reminders (P1, after P0)
- Remindable only if server-derived `outstanding_paisa > 0`; drafts/void/paid hidden.
- WhatsApp Click-to-Chat only: `https://wa.me/8801XXXXXXXXX?text=...`; user presses Send.
- Normalize `01…`/`+8801…` → `8801…`; validate; support Bangla + English UTF-8.
- History status: `opened_whatsapp` only — never `sent`/`delivered`.
- SMS visible, disabled, "Coming Soon" — no send path.
- Reminder code must not change money calculations.

## Context tools
- **Graphify**: `graphify query "…"` / `path` / `explain`; refresh `graphify update .`. Graph first, grep second.
- **Context7**: resolve library id → fetch one topic before using Fastify/Preact/Zod/Tailwind APIs.
- **Claude-Mem**: `search` → `timeline` → `get_observations`; verify against code/tests.
- No full reads of `DEVLOG.md` (tail/grep), `package-lock.json`, `dist/`, `test-results/`.

## Before finishing
`npm run typecheck && npm run lint && npm test && npm run build` → `git diff` → update `DEVLOG.md` → report changed files, tests, risks, next blocker. No "done" without evidence.
