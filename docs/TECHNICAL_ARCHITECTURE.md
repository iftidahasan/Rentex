# Technical Architecture

> Quick symbol/line navigation for AI agents: see `docs/AI_MAP.md`.

## 1. High-Level System Graph

```mermaid
flowchart TB
  subgraph Client["Frontend (Preact + Vite + Tailwind)"]
    SPA["SPA Pages & Hooks<br/>src/client/{pages,components,hooks}/*"]
    ApiClient["Fetch Client (credentials: include)<br/>src/client/utils/api.ts"]
    SW["Service Worker (rentex-v2)<br/>public/sw.js"]
  end

  subgraph Shared["Shared Isomorphic Domain"]
    Utils["BDT Paisa & Asia/Dhaka Dates<br/>src/shared/utils.ts"]
    Phone["BD Phone Normalizer & WA Templates<br/>src/shared/{phone,reminders}.ts"]
    Types["Types & Constants<br/>src/shared/{types,constants}.ts"]
  end

  subgraph Server["Backend (Fastify 4 + TypeScript)"]
    Entry["Server Bootstrap & Static SPA<br/>src/server/index.ts"]
    Routes["REST Route Plugins (/api/*)<br/>src/server/routes/*.ts"]
    Guards["Session & Role Guards<br/>src/server/utils/auth.ts"]
    Validation["Zod Input Schemas<br/>src/server/utils/validation.ts"]
    DB["SQLite WAL + Transaction Helper<br/>src/server/db/database.ts"]
  end

  SQLite[("SQLite DB<br/>./data/rentex.db (dev)<br/>/data/rentex.db (Fly volume)")]

  SPA --> ApiClient
  SPA -.-> SW
  ApiClient -->|"Same-origin HTTP / Vite proxy"| Entry
  Entry --> Routes
  Routes --> Guards
  Routes --> Validation
  Routes --> DB
  DB --> SQLite
  SPA --> Shared
  Routes --> Shared
```

## 2. Request, Auth & Multi-Tenant Isolation Flow

```mermaid
sequenceDiagram
  autonumber
  actor U as Browser User
  participant C as Preact SPA
  participant F as Fastify Route
  participant A as auth.ts (requireOrgAccess)
  participant D as SQLite (WAL)

  U->>C: Action (e.g., Login / Record Payment)
  C->>F: HTTP + HttpOnly Cookie (session=<uuid>)
  F->>A: Validate session & active org membership
  A->>D: SELECT sessions + organization_members
  alt Invalid/expired session or inactive member
    A-->>F: HttpError 401 / 403
    F-->>C: { success: false, error }
  else Authorized OrgUser
    A-->>F: AuthUser { id, organization_id, role }
    F->>F: Zod schema.parse(request.body)
    F->>D: Parameterized SQL scoped by user.organization_id
    D-->>F: Committed result (inside withTransaction for multi-step writes)
    F-->>C: { success: true, data }
  end
```

## 3. Implemented API Surface (`src/server/routes/`)

| Module | File | Endpoints |
|--------|------|-----------|
| **Health** | `src/server/index.ts` | `GET /health` |
| **Auth** | `auth.ts` | `POST /api/auth/{register,login,logout,switch-organization}`, `GET /api/auth/{me,organizations}` |
| **Organizations** | `organizations.ts` | `GET /api/organizations/{current,members}`, `POST /api/organizations/members`, `PATCH/DELETE /api/organizations/members/:memberId` |
| **Portfolio** | `properties.ts` | CRUD on `/api/owners`, `/api/properties`, `/api/buildings`, `/api/floors`, `/api/units` |
| **Tenants & Leases** | `tenants.ts` | CRUD on `/api/tenants`, `/api/agreements`, plus `POST /api/tenants/onboard`, `POST /api/tenants/:tenantId/move-out`, `GET /api/units/vacant` |
| **Billing & Ledger** | `rental.ts` | `/api/invoices` (`GET`, `GET /:id`, `POST /:id/void`, `POST /generate`, `POST /preview`), `/api/payments` (`GET`, `POST`, `POST /reverse`), `/api/expense-categories` (`GET`, `POST`), `/api/expenses` (`GET`, `POST`, `PATCH /:id`) |
| **Analytics & Audit** | `reports.ts` | `GET /api/dashboard/{combined,metrics,occupancy}`, `GET /api/reports/{property,tenant,monthly,owner-statement}`, `GET /api/audit-logs` |
| **Reminders (P1)** | `reminders.ts` | `GET /api/invoices/:invoiceId/reminder-context`, `GET /api/invoices/:invoiceId/reminders`, `POST /api/invoices/:invoiceId/reminders/whatsapp` |

## 4. Core Architectural Rules

### Financial & Date Integrity
- **Integer Paisa Only:** All amounts stored and computed as integer paisa (`100 paisa = 1 BDT`). Never use floats for invoice totals, payments, or outstanding balances.
- **Authoritative Balance:** `outstanding_paisa = total_paisa - sum(payments.amount_paisa WHERE status = 'posted')`. Voided invoices and reversed payments are excluded; history rows never alter balances.
- **Atomicity & Idempotency:** Multi-step writes (`POST /api/payments`, `POST /api/payments/reverse`, `POST /api/tenants/onboard`, `POST /api/tenants/:id/move-out`) run inside `withTransaction()`. Payment creation supports `idempotency_key` (`UNIQUE(organization_id, idempotency_key)`).
- **Timezone:** Billing periods, due dates, and timestamps normalize to `Asia/Dhaka` via `src/shared/utils.ts`.

### Security & Organization Isolation
- **Server-Side Authz:** Every org-scoped route resolves `organization_id` from the server-stored session (`sessions` + `organization_members`), never trusting a browser-supplied `organizationId`.
- **Role Enforcement:** Sensitive actions (void invoice, reverse payment, owner statements, member management, WhatsApp reminders) check `requireRole(...)`.
- **Sessions & Secrets:** HttpOnly `SameSite=Lax` cookies (`COOKIE_SECURE=true` in HTTPS production); `COOKIE_SECRET` is mandatory when `NODE_ENV=production` (`resolveCookieSecret()`).
- **SQL Safety:** 100% parameterized `better-sqlite3` queries with `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL`.

### WhatsApp Click-to-Chat Reminders (P1)
- **Eligibility:** Server rejects `draft`, `void`, `paid`, or `outstanding_paisa <= 0` invoices.
- **Phone Normalization (`src/shared/phone.ts`):** `01XXXXXXXXX` / `+8801XXXXXXXXX` → `8801XXXXXXXXX` (`^8801\d{9}$`). Invalid/missing phones fail cleanly.
- **Channel & Audit Semantics:** Browser opens `https://wa.me/<phone>?text=<encodeURIComponent(msg)>`; landlord presses Send manually. Database stores `status = 'opened_whatsapp'` only (never `sent` or `delivered`). SMS remains UI-disabled (`enabled: false`, label `"Coming Soon"`).

## 5. Production & CI/CD Topology

- **Runtime Container (`Dockerfile`):** Multi-stage `node:20` (Debian glibc for `better-sqlite3@^11.10.0` compatibility). Stage 1 builds Vite client (`VITE_DEMO_MODE=true`) + Fastify server (`dist/`). Stage 2 runs `npm install --omit=dev` and executes `node dist/server/server/index.js` on `0.0.0.0:8080`.
- **Fly.io (`fly.toml`):** App `rentex`, region `sin`, 256MB shared CPU, persistent 1GB volume `rentex_data` mounted at `/data` (`DATABASE_PATH=/data/rentex.db`), auto-stop/start enabled.
- **CI/CD (`.github/workflows/`):**
  - `ci.yml`: Runs `typecheck`, `lint`, `vitest` (51 tests), `build`, live production boot + seed + API smoke test, and Docker image build validation.
  - `deploy.yml`: Runs pre-deploy checks and deploys to Fly.io via `flyctl deploy --remote-only` when `FLY_API_TOKEN` is configured.
