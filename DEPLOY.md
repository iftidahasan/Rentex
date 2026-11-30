# Deployment & Operations

## Runtime & Stack
- **Runtime:** Node.js (v20+ / tested on v26.7.0)
- **Server:** Fastify 4 compiled from `src/server/` to `dist/server/server/index.js`
- **Client:** Vite + Preact SPA compiled to `dist/client/` and served by `@fastify/static` when `NODE_ENV=production`
- **Database:** SQLite (`better-sqlite3`, WAL mode, `foreign_keys = ON`), default path `<project-root>/data/rentex.db` (overridable via `DATABASE_PATH`)

## Environment Variables (`.env.example`)
- `PORT` (default `3000`) — HTTP port Fastify binds to
- `HOST` (default `0.0.0.0`) — Network bind address
- `NODE_ENV` (`development` | `production`) — Serves `dist/client` in production
- `CLIENT_URL` (default `http://localhost:5173`) — Allowed CORS origin in development
- `COOKIE_SECRET` — Cookie signing secret (set a strong random string in production)
- `COOKIE_SECURE` (`false` for local HTTP, `true` behind HTTPS reverse proxy) — Controls `Secure` attribute on session cookie
- `DATABASE_PATH` (default `./data/rentex.db`) — SQLite database file path

WhatsApp Click-to-Chat requires **zero** server credentials: the browser opens `https://wa.me/8801XXXXXXXXX?text=...`. The disabled SMS "Coming Soon" option uses no provider keys.

## Build & Start Commands

```bash
npm ci
npm run db:migrate
npm run build
NODE_ENV=production npm start
```

Verify health endpoint:
```bash
curl http://127.0.0.1:3000/health
```

## Database Migration, Backup & Demo Reset

- **Apply schema migrations:** `npm run db:migrate`
- **Seed demo portfolio (only if `demo@rentex.app` absent):** `npm run db:seed`
- **Clean demo reset (replaces demo DB from scratch):**
  ```bash
  rm -f data/rentex.db data/rentex.db-wal data/rentex.db-shm
  npm run db:reset
  ```
- **Safe online SQLite backup:**
  ```bash
  sqlite3 data/rentex.db ".backup './data/rentex-backup.db'"
  ```
- **Restore backup (stop server first):**
  ```bash
  cp ./data/rentex-backup.db ./data/rentex.db
  ```

## Pre-Deployment Checklist
- [x] Production build succeeds (`npm run build`).
- [x] Production start & `/health`, `/`, `/api/auth/login`, `/api/dashboard/metrics` verified (`NODE_ENV=production npm start`).
- [x] Database migrations and clean demo seed verified (`npm run db:reset`).
- [x] Automated unit + HTTP API integration tests pass (`npm test` — 41/41).
- [x] TypeScript (`npm run typecheck`) and ESLint (`npm run lint`) pass with 0 errors.
- [x] SMS remains disabled as "Coming Soon" and reminder status records `opened_whatsapp` only.
- [ ] Configure real production `COOKIE_SECRET` and `COOKIE_SECURE=true` behind HTTPS before public internet deployment.

## Rollback
Stop the Node process, restore the pre-release SQLite backup created via `sqlite3 ... ".backup"`, check out the previous Git commit, run `npm ci && npm run build`, and restart `NODE_ENV=production npm start`. Never delete or truncate financial tables (`rent_invoices`, `payments`, `expenses`, `audit_logs`) during rollback.
