# PHASE 3 — Security, Code Quality & Deployment Audit

**Date:** 2026-11-30
**Baseline Commit:** `c5989d2` on `rentex`
**Scope:** Authentication, authorization/RBAC, multi-org isolation, input validation, error handling, dependency security, non-destructive build/lint/typecheck verification, and localhost + public deployment evaluation. Zero source code, DB, or dependency changes made.

---

## 1. Security Findings

| ID | Status | Severity | Issue & Evidence | Impact | Verification / Repro | Smallest Safe Fix | Est. Time & Complexity |
|---|---|---|---|---|---|---|---|
| **SEC-1** | **Confirmed** | **High** | **Invited members cannot set password or log in** (`organizations.ts:63-70`, `auth.ts:27,91-97`) | `POST /organizations/members` creates unknown emails with `password_hash = ''` and `status = 'invited'`. No invite-acceptance / password-set endpoint exists, `/register` rejects existing email, and `/login` requires `om.status = 'active'` + `bcrypt.compare(pw, '')` (always false). Invited members are permanently locked out (`S3` unresolved). | Invite new email in Settings, switch status to `active`, attempt login → `401 Invalid email or password`. | Add invite token/password-setup endpoint (or temporary one-time invite code shown to admin in localhost MVP) + allow password creation on first accept. | 45–60m · Medium |
| **SEC-2** | **Confirmed** | **High** | **Intra-org cross-owner & manager IDOR on read routes** (`reports.ts`, `rental.ts`, `properties.ts`, `tenants.ts`, `organizations.ts`) | `SettingsPage:161` advertises `owner` as `"Owner (Read-only)"`, and `/reports/owner-statement` + `/audit-logs` restrict to `['admin', 'accountant']`. However, `/dashboard/metrics`, `/reports/{property,tenant,monthly}`, `/invoices`, `/payments`, `/expenses`, `/tenants`, and `/organizations/members` call `requireOrgAccess()` only—allowing an `owner` or `property_manager` in a management company to read **all other owners' properties, tenants, invoices, and revenue**. | Log in as `owner` member of a 2-owner org → `GET /api/reports/property` returns both owners' financials. | Add owner-scoping filter (`owner_id` mapped by user email or explicit `user_id` link on `property_owners`, or restrict `owner` role to dedicated owner-scoped endpoints). | 45–60m · Medium |
| **SEC-3** | **Confirmed** | **High** | **Zero auth rate limiting & no CSRF token protection** (`index.ts`, `auth.ts:86`) | `/api/auth/login` and `/api/auth/register` have no rate limiting (`@fastify/rate-limit` absent), enabling brute-force password guessing; cookie auth (`sameSite: 'lax'`) has no CSRF header/token defense for cross-site POSTs if CORS/subdomain relaxes. | Repeated `POST /api/auth/login` returns `401` indefinitely with no `429`. | Add lightweight in-memory per-IP/email rate limiter on `/auth/login` & `/auth/register` (or `@fastify/rate-limit`) + custom `X-Requested-With` / Origin check on mutating routes. | 25–35m · Low |
| **SEC-4** | **Confirmed** | **Medium** | **`COOKIE_SECRET` does not sign session cookies; `@fastify/session` unused** (`index.ts:41-44`, `auth.ts:69,107,178`, `package.json`) | Server requires `COOKIE_SECRET` in production and passes it to `@fastify/cookie`, yet `reply.setCookie('session', sessionId, ...)` never passes `signed: true` and routes read raw `request.cookies.session` without `unsignCookie()`. Session tokens remain secure only because `sessionId` is a random 128-bit UUIDv4 stored server-side in SQLite (`sessions`), making `COOKIE_SECRET` dead config. Also `cookieOptions.secure` is frozen at module load (`auth.ts:8-14`). | Inspect `Set-Cookie` header (`session=<uuid>` unsigned); test changing `COOKIE_SECURE` dynamically. | Either enable `signed: true` + `request.unsignCookie()` helper in `auth.ts` or compute `getCookieOptions()` dynamically per request; remove unused `@fastify/session` dependency. | 20–30m · Low |
| **SEC-5** | **Confirmed** | **Medium** | **Production 500 error message pass-through & multi-org login ambiguity** (`index.ts:95`, `auth.ts:90-95`) | (a) `index.ts:95` sends `error.message` on unhandled 500s (could leak SQLite schema/driver details); (b) `/auth/login` queries `JOIN organization_members ... WHERE om.status = 'active'` with `.get()` and no `ORDER BY`, picking an arbitrary default org when a user belongs to multiple orgs; (c) expired rows in `sessions` accumulate unless hit individually (`auth.ts:43`). | Trigger unexpected DB error in prod mode → raw SQLite message returned in JSON. | Mask 500 `error.message` when `NODE_ENV === 'production'` (`'Internal server error'`), add deterministic `ORDER BY om.created_at ASC` on login, and prune expired sessions on startup/login. | 15–20m · Low |
| **SEC-6** | **Confirmed** | **Low–Med** | **Production runtime dependency advisories (`npm audit --omit=dev`: 6 total)** | `npm audit --omit=dev` flagged **4 high, 2 moderate** advisories in `fastify` (4.x), `@fastify/static` (7.x), `find-my-way`, `glob`, `minimatch`, and `zod` (<4.6.6). All automated fixes require breaking major bumps (`fastify@5`, `@fastify/static@11`, `zod@4`). | `timeout 8 npm audit --omit=dev` | **Do NOT run `npm audit fix --force` before Demo Day** (breaking rewrite risk). Keep localhost demo behind trusted access; schedule Fastify 5 + Zod 4 upgrade post-competition. | Post-demo · High |
| **SEC-7** | **Verified Safe** | **None** | **Cross-org IDOR, SQL injection, secrets, password hashing & file upload surface** | Cross-org access is blocked by `requireOrgAccess()` + `WHERE organization_id = ?` on all resource routes (`404`/`403` verified in `api.test.ts` & `rental.test.ts`); all SQL values are parameterized (`UPDATE ... SET ${updates}` uses Zod-validated keys only); bcryptjs (`cost=10`) hashes passwords; `.env` is gitignored with no secrets committed; zero file-upload endpoints exist. | `grep` across `src/server/routes/`, `npm test` (42/42). | Maintain existing patterns; add `owner` HTTP 403/isolation tests. | — |

---

## 2. Code Quality & Technical Debt Audit

### Non-Destructive Checks Executed (2026-11-30)
| Check | Command | Result | Notes |
|---|---|---|---|
| **TypeScript** | `npm run typecheck` | **PASS (0 errors)** | Clean across client, server, and shared |
| **ESLint** | `npm run lint` | **PASS (0 errors, 52 warnings)** | Mostly unused `reply` params, unused `Seed` / `validation.ts` type imports, unused `color` in `ReportsPage:522` |
| **Tests** | `npm test` (Phase 2) | **PASS (6 files, 42/42)** | Isolated temp DBs; 0 coverage on reports, agreement swaps, move-out, `owner` 403 |
| **Prod Build** | `npm run build` | **PASS (`1.09s` client + `tsc` server)** | `dist/client` (`221.89 kB` JS / `49.87 kB` gz, `42.10 kB` CSS) + `dist/server/server/index.js`; working tree unchanged |

### Architectural & Maintainability Risks Affecting Demo / Reliability
1. **Fragile `COUNT(*)` SQL string-replace pagination (`rental.ts:62,329,634`):** Replaces an exact multi-line `SELECT ...` string literal; any column edit silently breaks list pagination queries with SQLite syntax errors (Medium risk, Low fix: build `SELECT COUNT(*)` from a shared `FROM/WHERE` clause, 15m).
2. **Dead code & unused artifacts:**
   - `@fastify/session` in `package.json` is never imported; `src/server/middleware/` directory is empty; `organizationSchema` in `validation.ts:16` is unused; `GET /api/audit-logs` (`reports.ts:660`) has no UI caller; `POST /api/tenants/:id/move-out` (`tenants.ts:148`) has no UI caller (`TenantsPage` only calls `PATCH` `status: 'inactive'`).
3. **Non-JSON fetch resilience (`src/client/utils/api.ts:14`):** `await response.json()` assumes every error response is JSON (e.g., proxy 502 HTML or empty Fastify error throws `SyntaxError` instead of a clean error toast; Low fix: `res.text()` + safe `JSON.parse`, 10m).
4. **Auth events missing from `audit_logs` (`auth.ts`):** Logins, registrations, and org switches are not logged (`auditLog` covers entity mutations only; Low priority post-demo).

---

## 3. Build, Migration, Seed & Deployment Audit

### Localhost Demo Readiness Verification
- **Build & Start Paths:** `npm run build` produces `dist/client/` and `dist/server/server/index.js`; `npm start` runs `node dist/server/server/index.js` (`package.json`), and `src/server/index.ts:60-62` resolves `dist/client` cleanly from both `src/` and `dist/server/server/`.
- **Migrations & Seed Safety:**
  - `src/server/db/migrate.ts` calls `runMigrations()` safely (`CREATE TABLE IF NOT EXISTS` + `ensureColumnExists` additive `ALTER TABLE` + idempotent default expense categories).
  - `src/server/db/seed.ts` checks `SELECT id FROM users WHERE email = 'demo@rentex.app'` first and skips if present (safe against accidental re-runs, though `db:reset` runs `migrate && seed` without wiping existing `rentex.db` unless deleted first as documented in `DEPLOY.md`).
- **Two Critical Localhost Demo Traps Verified:**
  1. **No `.env` file locally + `VITE_DEMO_MODE` build-time baking (`LoginPage.tsx:116`, `.env.example`):** Because `.env` does not exist and `.env.example` sets `VITE_DEMO_MODE=false`, the `"Fill Demo"` button and demo credentials box are **hidden** in both `npm run dev` and `npm run build` (`dist/client` already built without `VITE_DEMO_MODE=true`). On Demo Day, either type `demo@rentex.app` / `demo123` manually OR build with `VITE_DEMO_MODE=true`.
  2. **`COOKIE_SECRET` fail-fast without `.env` in production mode (`index.ts:22-25`):** Running `NODE_ENV=production npm start` without exporting `COOKIE_SECRET` throws immediately at boot. (Note: Fastify doesn't load `.env` automatically — `dotenv` is NOT in `package.json`, so env vars must be exported in the shell or loaded via `node --env-file=.env` on Node 20.6+/26.7!).
     - **Verified check:** `package.json` `"start"` is `node dist/server/server/index.js` (does NOT pass `--env-file=.env`), so creating a `.env` file alone without `set -a; source .env; set +a` or `--env-file-if-exists=.env` will STILL fail `COOKIE_SECRET` check in production!

### Free / Low-Cost Public Deployment Options (Evaluated — Not Deployed)
Because RenTEX uses **local SQLite (`better-sqlite3` with WAL files)**, stateless serverless hosts (Vercel/Netlify functions) and ephemeral-disk free tiers break persistence. Realistic options:

| Option | Monthly Cost | Setup Time | SQLite Persistence | Pros & Trade-offs for Spark2Ship Demo |
|---|---|---|---|---|
| **Localhost + Cloudflare Quick Tunnel** (`cloudflared tunnel --url http://127.0.0.1:3000`) | **$0** | ~5 min | **100% Native** (local SSD) | Instant HTTPS public URL pointing straight at local `NODE_ENV=production` server; zero deployment risk, zero data loss, ideal fallback if judges ask for live link (`COOKIE_SECURE=true` works over HTTPS tunnel). Downside: URL lasts only while laptop runs. |
| **Fly.io** (1 shared-cpu-1x 256MB + 1GB Volume) | **$0–$2/mo** (hobby usage / free allowance) | ~20–30 min | **Yes** (`fly.toml` mount at `/app/data`) | Real persistent public URL (`https://rentex.fly.dev`), handles Node 22 + `better-sqlite3` native addon + HTTPS (`COOKIE_SECURE=true`) cleanly. Requires credit card on Fly account. |
| **Oracle Cloud Always Free / Cheap VPS** (Ubuntu + Caddy/Nginx + systemd) | **$0** (OCI Free) or **~$4–5/mo** (Hetzner/DO) | ~30–45 min | **Yes** (local disk + `sqlite3 .backup`) | Zero sleep, full control, automatic HTTPS via Caddy. Higher setup time if provisioning fresh VPS before Dec 1. |
| **Railway** (Hobby trial / $5 credit) | **$0–$5/mo** | ~15–20 min | **Yes** (persistent Volume) | Fast Git deploy + Volume mount for `DATABASE_PATH=/data/rentex.db`. Needs trial/paid tier for sustained uptime. |
| **Render Free Web Service** *(Avoid for SQLite)* | **$0** | ~15 min | **NO (Ephemeral FS)** | Spins down after 15m inactivity and **wipes `data/rentex.db`** on every restart/deploy—unacceptable for persistent financial demo unless moved to paid disk ($7/mo) or Postgres. |

**Recommendation (Aligned with Decision #1):** Keep **Localhost (`NODE_ENV=production` with `COOKIE_SECRET` + `db:reset` rehearsal)** as the primary, zero-flake Demo Day runtime, and keep **Cloudflare Quick Tunnel** (`5 min`, `$0`) as the instant zero-risk public HTTPS option if remote testing/feedback collection needs a shareable link.

---

## 4. Token Consumption Report (Phase 3)

*Note: Runtime harness does not expose exact token telemetry; figures below are transparent estimates (~4 chars/token).*

- **Estimated Input Tokens:** ~17,500
  - `AUDIT/{PROGRESS,ROADMAP,PHASE-1,PHASE-2}.md` (~8.5k)
  - `src/server/{index.ts,utils/auth.ts,routes/auth.ts,routes/organizations.ts}`, `src/client/{hooks/useAuth.tsx,utils/api.ts}` (~6.0k)
  - Non-destructive `bash` runs (`typecheck`, `lint`, `build`, `npm audit --omit=dev`, `UPDATE` SQL grep, `migrate.ts`) (~3.0k)
- **Estimated Output Tokens:** ~4,200 (`AUDIT/PHASE-3.md`, updates to `AUDIT/PROGRESS.md`, `todo.md`, `DEVLOG.md`, response summary)
- **Estimated Total Tokens:** **~21,700 tokens** (within Phase 3 budget of 15.0k–22.5k)
- **Actual Usage:** Not exposed by runtime harness.
- **Unnecessary Work Avoided:**
  - Reused Phase 0–2 findings; zero re-reads of `database.ts`, `rental.ts`, `reports.ts`, `tenants.ts`, `properties.ts`, `reminders.ts`, or UI pages.
  - Verified SQL parameterization across all routes via targeted `grep` rather than reopening route files.
  - Ran `typecheck`, `lint`, `build`, and `npm audit --omit=dev` in a single consolidated command.

---

**Next Phase:** **PHASE 4 — Competition Strategy & Differentiation** (`AUDIT/PHASE-4.md`). Waiting for approval.
