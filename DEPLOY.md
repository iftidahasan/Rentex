# Deployment & Operations

## Live Demo
**Production:** https://rentex.fly.dev/

## CI/CD Pipeline (`.github/workflows/`)

```mermaid
flowchart LR
  Code["Push / PR (rentex, main)"] --> CI["ci.yml<br/>typecheck + lint + 51 tests + build"]
  CI --> Smoke["Prod boot + seed + API login smoke"]
  Smoke --> Docker["Docker build verification"]
  PushRentex["Push to rentex (code changes)"] --> Gate["deploy.yml<br/>npm run check"]
  Gate --> FlyDeploy["flyctl deploy --remote-only --app rentex"]
  FlyDeploy --> Verify["Verify /health & /login on rentex.fly.dev"]
```

### Enable Automated Fly.io Deploys
Create a Fly deploy token and store it in GitHub Actions secrets once:
```bash
flyctl tokens create deploy -a rentex | gh secret set FLY_API_TOKEN
```
Manual deploy from GitHub Actions supports a `seed_demo` boolean input (`workflow_dispatch`) to seed `/data/rentex.db` idempotently.

---

## Runtime & Stack
- **Runtime:** Node.js 20 (`Dockerfile` uses `node:20` Debian glibc for `better-sqlite3@^11.10.0`)
- **Server:** Fastify 4 compiled from `src/server/` to `dist/server/server/index.js`
- **Client:** Vite + Preact SPA compiled to `dist/client/` and served by `@fastify/static` when `NODE_ENV=production`
- **Database:** SQLite (`better-sqlite3`, WAL mode, `foreign_keys = ON`), default `<project-root>/data/rentex.db` (Fly.io `/data/rentex.db` via `DATABASE_PATH`)

## Environment Variables (`.env.example`)
- `PORT` (default `6757`; `8080` on Fly.io)
- `HOST` (default `0.0.0.0`)
- `NODE_ENV` (`development` | `production`)
- `CLIENT_URL` (default `http://localhost:5678`) — CORS origin in development
- `COOKIE_SECRET` — Cookie signing secret (**required** at startup when `NODE_ENV=production`)
- `COOKIE_SECURE` (`false` local HTTP, `true` behind HTTPS)
- `DATABASE_PATH` (default `./data/rentex.db`)
- `VITE_DEMO_MODE` (`false` in `.env.example`; `ARG VITE_DEMO_MODE=true` in `Dockerfile` builder stage to show **Fill** on `/login`)

WhatsApp Click-to-Chat requires zero server credentials (`https://wa.me/8801XXXXXXXXX?text=...`). Disabled SMS `"Coming Soon"` uses no provider keys.

---

## Build, Smoke & Verification Commands

```bash
npm ci
npm run db:migrate
npm run check          # typecheck + lint + 51 vitest tests + Vite/TS build
NODE_ENV=production COOKIE_SECRET="<your-strong-random-secret>" npm start
```

Verify health endpoint:
```bash
curl -fsS http://127.0.0.1:6757/health
```

## Database Migration, Backup & Demo Reset

- **Apply schema migrations:** `npm run db:migrate`
- **Seed local demo portfolio (idempotent):** `npm run db:seed`
- **Seed live Fly.io volume (idempotent):**
  ```bash
  flyctl ssh console -a rentex -C "node /app/dist/server/server/db/seed.js"
  ```
- **Clean local demo reset:**
  ```bash
  rm -f data/rentex.db data/rentex.db-wal data/rentex.db-shm
  npm run db:reset
  ```
- **Safe online SQLite backup:**
  ```bash
  sqlite3 data/rentex.db ".backup './data/rentex-backup.db'"
  ```

---

## Fly.io Configuration (`fly.toml`)
- App: `rentex`, Region: `sin` (Singapore), VM: `shared-cpu-1x` (`256mb`), Volume: `rentex_data` (`1GB` at `/data`), `auto_stop_machines = true`, `min_machines_running = 0`.
- Secrets configured on Fly.io: `COOKIE_SECRET`, `COOKIE_SECURE=true`.

## Pre-Deployment Checklist
- [x] `npm run check` passes (`typecheck`, `lint` 0 errors, `vitest` 51/51, `build`).
- [x] Production start & `/health`, `/login`, `/api/auth/login`, `/api/dashboard/combined` verified.
- [x] Production `COOKIE_SECRET` and `COOKIE_SECURE=true` set on Fly.io.
- [x] Persistent volume `rentex_data` created at `/data` and seeded (`demo@rentex.app`).
- [x] CI/CD workflows configured in `.github/workflows/{ci,deploy}.yml`.
- [ ] Add `FLY_API_TOKEN` repository secret in GitHub to enable automatic CD deploys on push.

## Rollback
Create/restore a SQLite backup (`sqlite3 ... ".backup"`), redeploy the previous working commit (`git checkout <sha> && flyctl deploy --remote-only`), and verify `/health` + `/login`. Never delete or truncate financial tables (`rent_invoices`, `payments`, `expenses`, `audit_logs`) during rollback.
