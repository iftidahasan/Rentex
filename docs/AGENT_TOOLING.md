# Agent Tooling — Graphify, Context7, Claude-Mem

Token-efficient context sources for RenTEX. Read this once; use the compact rules in `AGENTS.compact.md` for daily work.

Order of retrieval: **`docs/AI_MAP.md` → Graphify → Claude-Mem → Context7 → targeted grep/read**. Never start by reading the whole repository.

---

## 1. Graphify (local code graph, 0 model tokens)

Installed as an OpenCode skill (`~/.config/opencode/skills/graphify/SKILL.md`) plus a project plugin (`.opencode/plugins/graphify.js`). Graph lives in `graphify-out/graph.json`; report in `graphify-out/GRAPH_REPORT.md`.

```bash
# one-time build; this machine has no cloud API key, so use the local Ollama model
OLLAMA_API_KEY=local OLLAMA_MODEL=qwen2.5-coder:7b graphify extract . --backend ollama

graphify update .           # after code changes — AST only, no LLM needed
graphify query "how does payment reversal work" --budget 1500
graphify path "recordPayment" "invoices"
graphify explain "outstanding_paisa"
graphify watch .            # optional: auto-rebuild on save
```

Rules:
- `graphify-out/` is gitignored; rebuild locally after pull.
- Graph is built on this machine: 477 nodes, 1154 edges, 26 communities (AST-based, 100% EXTRACTED).
- If `graphify-out/GRAPH_REPORT.md` exists, read it before any broad file search.
- Use `--budget` (1000–2000) to cap output; ask one precise question.
- Re-run `graphify update .` after refactors, then save useful answers with `graphify save-result`.
- Graph output is architecture context, not evidence: confirm money/auth changes against code and tests.

## 2. Context7 (live library docs)

MCP server configured in `.opencode/opencode.json` (`https://mcp.context7.com/mcp`). Tools: `resolve-library-id`, then `get-library-docs`.

Use it before writing code that depends on an external API:
- Fastify 4 hooks, `@fastify/session`, `@fastify/static`
- Preact + `preact-router`, Vite config
- Zod schemas/refinements, Tailwind 3 config, date-fns-tz, better-sqlite3

Query pattern: `resolve-library-id("fastify")` → `get-library-docs(id, topic="session")` → implement.
Do not paste long doc dumps into the repo or DEVLOG; summarize the decision.
Optional: set `CONTEXT7_API_KEY` for higher rate limits.

## 3. Claude-Mem (persistent session memory)

Installed for OpenCode with the **local Claude provider** (`npx claude-mem install --ide opencode --provider claude --no-auto-start`). Plugin: `~/.config/opencode/plugins/claude-mem.js`; storage: `~/.claude-mem/claude-mem.db` (local SQLite, cloud sync off). Worker runs at `http://127.0.0.1:37700`.

```bash
npx claude-mem start     # worker (already running in this setup)
npx claude-mem status    # PID, port, uptime
npx claude-mem doctor    # health check
```

Three-step search (token-efficient by design):

```text
search "invoice void rules"     → compact index (~50–100 tokens/row)
timeline <observation-id>       → surrounding session context
get_observations [id1,id2,...]  → full records, batch IDs only when needed
```

Rules:
- Search memory before asking the user to re-explain past decisions.
- Memory is a hint, not source of truth; verify against git, code and tests.
- Memory injection starts on the second OpenCode session in a project; capture is automatic once the worker is up.
- Do not store secrets, tokens or personal tenant data in memory notes.

---

## Token budget rules

| Do | Don't |
|----|-------|
| Read `docs/AI_MAP.md` (~130 lines) first | Scan `src/` or reload all `docs/*.md` each session |
| `rg -n` then `read offset/limit` (especially `DashboardPage.tsx` 1678L, `reports.ts` 1126L) | Full-read large files (`DEVLOG.md` 72 KB, `IMPLEMENTATION_READINESS_AUDIT.md` 67 KB, `UI_UX_*.md`) |
| Read `AGENTS.compact.md` for daily rules | Reload `AUDIT/*` historical checklists unless debugging history |
| Query Graphify with `--budget 1500` | Grep the whole `src/` tree blindly |
| Fetch one Context7 topic | Paste entire library docs into context |
| Batch independent read/grep calls | Sequential single-file discovery calls |

Never full-read: `package-lock.json`, `dist/`, `node_modules/`, `test-results/`, `screenshots/`, `*.pdf`, `DEVLOG.md` (`tail`/`grep` only), `docs/IMPLEMENTATION_READINESS_AUDIT.md`, `UI_UX_PRO_RECOMMENDATIONS.md`, `UI_UX_SUGGESTIONS.md`, `AUDIT/*`.

## Verification after tooling-assisted changes

```bash
npm run check           # typecheck + lint + 51 vitest tests + build
git diff --stat
```

Tooling speeds up discovery only. Financial invariants, organization isolation and test evidence still decide whether work is complete.
