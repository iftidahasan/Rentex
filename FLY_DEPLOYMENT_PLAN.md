# RenTEX Fly.io Deployment Plan (Free Tier Forever) — ✅ COMPLETED

## Live Demo
**Production:** https://rentex.fly.dev/
**Automated CI/CD & Ops Guide:** See `.github/workflows/{ci,deploy}.yml` and `DEPLOY.md`.

## Goal
Deploy RenTEX (Fastify + SQLite + Preact) on Fly.io **permanently within free tier limits**:
- 1 shared-cpu-1x VM (256MB RAM) ✅
- 1 GB persistent volume for SQLite ✅
- ≤160 GB outbound bandwidth/month ✅

---

## Human Tasks (You Do) — ✅ DONE

| Step | Action | Command | Status |
|------|--------|---------|--------|
| 1 | Install `flyctl` | `curl -L https://fly.io/install.sh \| sh` | ✅ |
| 2 | Authenticate | `fly auth login` | ✅ |
| 3 | Launch app (creates `fly.toml` + `Dockerfile`) | `fly launch --no-deploy` | ✅ |
| 4 | Create persistent volume for SQLite | `fly volumes create rentex_data --size 1 --region sin` | ✅ |
| 5 | Deploy | `fly deploy` | ✅ |
| 6 | Verify running | `fly status` + `fly logs` | ✅ |
| 7 | Set production secrets | `fly secrets set COOKIE_SECRET="$(openssl rand -base64 32)" COOKIE_SECURE=true` | ✅ |

---

## AI Agent Tasks (I Do) — ✅ COMPLETED

| Step | Action | Files Created/Modified | Status |
|------|--------|------------------------|--------|
| 1 | **Dockerfile** - Multi-stage build with native module rebuild | `Dockerfile` | ✅ |
| 2 | **fly.toml** - Configure VM, volume, env vars | `fly.toml` | ✅ |
| 3 | **SQLite path** - Uses `DATABASE_PATH` env var | `src/server/db/database.ts` | ✅ (already existed) |
| 4 | **Port binding** - Server listens on `0.0.0.0:8080` | `src/server/index.ts` | ✅ (already existed) |
| 5 | **Build script** - `npm run build` outputs to `dist/` | `package.json` | ✅ (verified) |
| 6 | **.dockerignore** - Excludes dev artifacts | `.dockerignore` | ✅ |
| 7 | **Health check endpoint** - `/health` returns 200 OK | `src/server/index.ts:48` | ✅ (already existed) |

---

## Critical Config Details

### fly.toml (deployed)
```toml
app = "rentex"
primary_region = "sin"  # Singapore - closest to Bangladesh

[build]
  dockerfile = "Dockerfile"

[http_service]
  internal_port = 8080
  force_https = true
  auto_stop_machines = true
  auto_start_machines = true
  min_machines_running = 0

[[vm]]
  memory = "256mb"
  cpu_kind = "shared"
  cpus = 1

[mounts]
  source = "rentex_data"
  destination = "/data"

[env]
  NODE_ENV = "production"
  HOST = "0.0.0.0"
  PORT = "8080"
  DATABASE_PATH = "/data/rentex.db"
```

### Dockerfile (final — fixes better-sqlite3 SIGSEGV)
```dockerfile
# Multi-stage build for RenTEX on Fly.io free tier
# Uses Debian (glibc) for better-sqlite3 native module compatibility
FROM node:20 AS builder
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

FROM node:20
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package*.json ./
RUN npm install --omit=dev
ENV PORT=8080
EXPOSE 8080
CMD ["node", "dist/server/server/index.js"]
```

**Key fixes for SIGSEGV crashes:**
- `node:20` (Debian Bookworm, glibc) instead of `node:20-alpine` (musl)
- `better-sqlite3@^11.10.0` — v13+ requires Node ≥22
- Native modules rebuilt in runtime stage via `npm install --omit=dev`
- `npm install` instead of `npm ci` for lock file flexibility

### SQLite Path
Already uses `DATABASE_PATH` env var in `src/server/db/database.ts:29`:
```typescript
const targetPath = process.env.DATABASE_PATH || DEFAULT_DB_PATH;
```

---

## Free Tier Compliance Checklist — ✅ ALL PASS

- [x] `memory = "256mb"` in fly.toml
- [x] `cpu_kind = "shared"` + `cpus = 1`
- [x] `min_machines_running = 0` (allows spin-down)
- [x] Volume size ≤ 1 GB (1GB created)
- [x] Single app (no extra VMs)
- [x] No dedicated IPv4 (shared)
- [x] Bandwidth monitoring via `fly dashboard`

---

## Verification Commands

```bash
# Check resource usage
fly dashboard

# View logs
fly logs

# SSH into VM (debug)
fly ssh console

# Check volume usage
fly volumes list

# Scale to 0 manually (test cold start)
fly scale count 0
fly scale count 1

# Health check
curl https://rentex.fly.dev/health
```

---

## Known Constraints

1. **Cold starts** ~2-3s after 1hr inactivity (free tier behavior)
2. **SQLite** must be on `/data` volume (not ephemeral) ✅
3. **Port 8080** mandatory for Fly HTTP service ✅
4. **No background workers** on free tier (single process) ✅
5. **Secrets** via `fly secrets set KEY=value` (not in repo) ✅

---

## Next Steps

- Monitor usage via `fly dashboard`
- Verify demo data persistence across restarts
- Test WhatsApp Click-to-Chat reminders (P1 feature)