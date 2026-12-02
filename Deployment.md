# GitHub & Vercel Hosting Blueprint (`Deployment.md`)
## Nuit de l'Info 2027 — Dual-Project Monorepo Deployment Architecture

| Property | Target Configuration |
| :--- | :--- |
| **GitHub Repository** | `https://github.com/dj-555/TekNovaTicket.git` |
| **Deployment Topology** | **Dual-Project Monorepo** (Two separate Vercel projects linked to one GitHub repo) |
| **Vercel Project 1 (Web)** | `teknova-ticket-web` · Root Directory: `frontend` · Static Angular v20+ SPA on Edge CDN |
| **Vercel Project 2 (API)** | `teknova-ticket-api` · Root Directory: `api` · Express Serverless Function (`nodejs22.x`, Region `cdg1` Paris) |
| **Database Host** | MongoDB Atlas (`cluster0.5a0wmdc.mongodb.net`) with per-environment `MONGODB_DB_NAME` isolation |

> [!CAUTION]
> **Secrets Hygiene Alert:** Never commit `.env` files, `atlas-credentials*.env`, database passwords, or JWT signing keys to `dj-555/TekNovaTicket.git` or any Markdown file. Store real credentials **only** inside Vercel Project Environment Variables (encrypted at rest) and git-ignored local `/api/.env` files. If any database password was previously shared in plaintext outside a secrets manager, rotate the database user password in **MongoDB Atlas → Database Access** before production launch.

---

## 1. Target Monorepo Directory Structure

When Phase 4 (Build) begins after review, the repository will follow this clean Dual-Project Monorepo layout:

```text
TekNovaTicket/                                  # Git root (https://github.com/dj-555/TekNovaTicket.git)
├── .github/
│   └── workflows/
│       └── ci.yml                              # Parallel Lint, Typecheck, Test & Build CI pipeline
├── .gitignore                                  # Blocks node_modules, dist, .vercel, *.env, *credentials*
├── README.md                                   # Executive overview & clickable spec index
├── PRD.md                                      # Product requirements & acceptance criteria
├── TechSpec.md                                 # End-to-end MEAN-on-Vercel system architecture
├── Schema.md                                   # MongoDB collections, ESR indexes & atomic locks
├── API.md                                      # REST API contract & concurrent claim sequence
├── AppFlow.md                                  # Angular routes, guards & ticket state machine
├── Design.md                                   # Cyber Night Operations UI/UX & component tree
├── Deployment.md                               # This hosting & CI/CD blueprint
├── ADRs.md                                     # Formal Architecture Decision Records
├── Rules.md                                    # Engineering, security & coding standards
├── ImplementationPlan.md                       # Phased atomic implementation roadmap
├── Tracker.md                                  # Append-only progress tracker
│
├── api/                                        # === VERCEL PROJECT 2 ROOT (teknova-ticket-api) ===
│   ├── api/
│   │   └── index.ts                            # Vercel Serverless entry exporting Express app
│   ├── src/
│   │   ├── app.ts                              # Express setup, CORS, Helmet, routes, error handler
│   │   ├── server.ts                           # Local dev HTTP listener (used only by npm run dev)
│   │   ├── config/                             # env.ts (Zod), database.ts (globalThis singleton)
│   │   ├── middlewares/                        # authenticate, authorize, validate, corsConfig, rateLimiter
│   │   ├── models/                             # user, ticket, ticketEvent, counter, authAttempt
│   │   ├── modules/                            # auth/, admin/, tickets/
│   │   ├── scripts/                            # seed-admin.ts (idempotent initial ADMIN bootstrap)
│   │   └── shared/                             # errors.ts, response.ts, etag.ts
│   ├── tests/                                  # Vitest + Supertest + mongodb-memory-server suites
│   ├── .env.example                            # Committed placeholder template (ZERO real secrets)
│   ├── package.json
│   ├── tsconfig.json
│   └── vercel.json                             # Serverless function routing, region & maxDuration
│
└── frontend/                                   # === VERCEL PROJECT 1 ROOT (teknova-ticket-web) ===
    ├── src/
    │   ├── app/
    │   │   ├── core/                           # AuthStore, guards, HTTP interceptors, poller
    │   │   ├── shared/ui/                      # Badges, timers, empty/error/skeleton, toast
    │   │   └── features/                       # auth/, support/, team/, admin/
    │   ├── environments/
    │   │   ├── environment.ts                  # Production API URL
    │   │   └── environment.development.ts      # http://localhost:3000/api
    │   └── styles/
    │       └── tokens.css                      # Cyber Night Operations CSS custom properties
    ├── angular.json
    ├── package.json
    ├── tsconfig.json
    └── vercel.json                             # SPA index.html rewrite & immutable asset caching
```

---

## 2. CI/CD & Dual-Project Vercel Deployment Flow

```mermaid
flowchart LR
    Dev["Developer Push / PR"] --> GH["GitHub Repo (dj-555/TekNovaTicket)"]

    GH -->|"Triggers Parallel Jobs"| GHA["GitHub Actions (ci.yml)"]
    GHA --> JobAPI["Job 1: /api Lint + Typecheck + Supertest"]
    GHA --> JobWeb["Job 2: /frontend Lint + Unit Tests + ng build"]

    GH -->|"Webhook (Root: frontend/)"| VWeb["Vercel Project 1: teknova-ticket-web"]
    GH -->|"Webhook (Root: api/)"| VApi["Vercel Project 2: teknova-ticket-api"]

    VWeb --> CDN["Edge CDN Static SPA (https://teknova-ticket.vercel.app)"]
    VApi --> Lambda["Node 22 Serverless Function in cdg1 (https://teknova-ticket-api.vercel.app)"]

    CDN <-->|"HTTPS + Explicit CORS + ETag"| Lambda
    Lambda <-->|"TLS Pool (maxPoolSize=5)"| Atlas[("MongoDB Atlas (cluster0.5a0wmdc.mongodb.net)")]
```

---

## 3. Vercel Project Configurations & `vercel.json` Designs

### 3.1 Vercel Project 1: Frontend (`teknova-ticket-web`)
- **Vercel Dashboard Settings:**
  - **Root Directory:** `frontend`
  - **Framework Preset:** `Angular`
  - **Install Command:** `npm ci`
  - **Build Command:** `npm run build -- --configuration production`
  - **Output Directory:** `dist/frontend/browser`
  - **Ignored Build Step (Optional Fast-Skip):** `git diff HEAD^ HEAD --quiet -- .` (skips rebuilding frontend when only `/api` or root `.md` docs changed!)

- **Planned `frontend/vercel.json` Specification:**
```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ],
  "headers": [
    {
      "source": "/(.*)\\.(js|css|woff2|svg|png|webp)",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, max-age=31536000, immutable"
        }
      ]
    },
    {
      "source": "/index.html",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, max-age=0, must-revalidate"
        }
      ]
    },
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "X-Frame-Options", "value": "DENY" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" }
      ]
    }
  ]
}
```

---

### 3.2 Vercel Project 2: Backend API (`teknova-ticket-api`)
- **Vercel Dashboard Settings:**
  - **Root Directory:** `api`
  - **Framework Preset:** `Other`
  - **Node.js Version:** `22.x`
  - **Function Region:** `cdg1` (Paris, France — minimizes latency to venue & European Atlas cluster)
  - **Ignored Build Step:** `git diff HEAD^ HEAD --quiet -- .` (skips API redeploy when only `/frontend` changed)

- **Planned `api/vercel.json` Specification:**
```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "version": 2,
  "regions": ["cdg1"],
  "functions": {
    "api/index.ts": {
      "maxDuration": 10,
      "memory": 1024
    }
  },
  "rewrites": [
    {
      "source": "/api/(.*)",
      "destination": "/api/index.ts"
    }
  ],
  "headers": [
    {
      "source": "/api/(.*)",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "private, no-cache, no-store, must-revalidate"
        }
      ]
    }
  ]
}
```
> **Caching Note:** Setting `Cache-Control: private, no-cache, must-revalidate` on `/api/tickets/queue` ensures Vercel's shared Edge CDN **never** serves Mentor A's response to Mentor B, while still letting each mentor's browser send `If-None-Match` directly to the warm Express function for `304 Not Modified` validation.

---

## 4. MongoDB Atlas Serverless Configuration (`cluster0.5a0wmdc.mongodb.net`)

### 4.1 Database Isolation Across Environments (`MONGODB_DB_NAME`)
Atlas onboarding URIs (`mongodb+srv://<DB_USERNAME>:<DB_PASSWORD>@cluster0.5a0wmdc.mongodb.net`) omit a database path, which causes Mongoose to fall back to `test` and mix Preview PR test data into Production!

To guarantee strict environment isolation on `cluster0.5a0wmdc.mongodb.net` at zero extra cluster cost, `database.ts` explicitly passes `dbName: env.MONGODB_DB_NAME`:
- **Development (`localhost`):** `MONGODB_DB_NAME=teknova_dev`
- **Vercel Preview (PR branches):** `MONGODB_DB_NAME=teknova_preview`
- **Vercel Production (`main` branch):** `MONGODB_DB_NAME=teknova_prod`

### 4.2 Connection Pool Sizing Math for Serverless
| Parameter | Configured Value | Serverless Rationale |
| :--- | :--- | :--- |
| `maxPoolSize` | `5` | An Atlas M0/M2/M10 cluster allows `500` concurrent connections. At `5` sockets per warm Vercel container, up to **`80+` concurrent serverless instances** can run simultaneously with comfortable headroom. |
| `minPoolSize` | `1` | Keeps 1 warm TLS socket ready inside active containers during 3-second queue polling. |
| `maxIdleTimeMS` | `60000` | Releases idle sockets cleanly after 60s when traffic lulls around 05:00 AM. |
| `serverSelectionTimeoutMS` | `5000` | Fails cleanly within 5s (well inside Vercel Hobby's 10s limit) rather than hanging until a raw `504 FUNCTION_INVOCATION_TIMEOUT`. |
| `bufferCommands` | `false` | Disables Mongoose's hidden internal command queue on cold start failures. |

### 4.3 Network Access & Least-Privilege Database User
1. **Network Access:** Because Vercel Hobby/Pro Serverless Functions use dynamic egress IPs (unless Vercel Static IPs add-on is enabled), add `0.0.0.0/0` *(Allow Access from Anywhere — Vercel Serverless)* in **MongoDB Atlas → Network Access**, compensated by mandatory TLS (`+srv`), SCRAM-SHA-256 strong random password (`>= 24` chars), and least-privilege DB roles.
2. **Database User Privilege Scope:** Configure the Atlas user with **`readWrite`** privilege restricted strictly to `teknova_prod`, `teknova_preview`, and `teknova_dev` (never `atlasAdmin` or `dbAdminAnyDatabase`).
3. **Index Pre-Build:** Disable Mongoose `autoIndex` in Production (`autoIndex: env.NODE_ENV !== 'production'`) and run an explicit `npm run db:sync-indexes` script during release setup so cold starts never pay index-check overhead.

---

## 5. Environment Variable Matrix

### 5.1 Backend Project (`teknova-ticket-api`) — Server-Only Encrypted Secrets

| Variable Name | Development (`/api/.env`) | Preview (Vercel PRs) | Production (Vercel `main`) | Description |
| :--- | :--- | :--- | :--- | :--- |
| `NODE_ENV` | `development` | `production` | `production` | Node runtime optimization mode |
| `PORT` | `3000` | *(Managed by Vercel)* | *(Managed by Vercel)* | Local Express dev port |
| `MONGODB_URI` | `mongodb+srv://<USER>:<PASS>@cluster0.5a0wmdc.mongodb.net/?retryWrites=true&w=majority&appName=TekNovaTicket` | *(Encrypted Secret)* | *(Encrypted Secret)* | MongoDB Atlas SRV connection string |
| `MONGODB_DB_NAME` | `teknova_dev` | `teknova_preview` | `teknova_prod` | Strict per-environment DB isolation |
| `JWT_ACCESS_SECRET` | `dev-only-32-byte-random-secret-key` | *(32+ byte random hex)* | *(Distinct 32+ byte random hex)* | Signs 15m Access JWTs |
| `JWT_REFRESH_SECRET` | `dev-only-32-byte-refresh-secret-key` | *(32+ byte random hex)* | *(Distinct 32+ byte random hex)* | Signs 24h Refresh JWTs |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:4200` | `https://teknova-ticket-web.vercel.app` | `https://teknova-ticket-web.vercel.app` *(+ custom domain)* | Exact comma-separated frontend origins |
| `ALLOW_VERCEL_PREVIEW_CORS` | `false` | `true` | `false` | Permits `teknova-ticket-web-*.vercel.app` PR previews in Preview env only |
| `MAX_ACTIVE_TICKETS_PER_TEAM` | `2` | `2` | `2` | Max concurrent `PENDING`+`TAKEN` tickets per team |
| `MAX_TAKEN_PER_SUPPORT` | `1` | `1` | `1` | Max simultaneous `TAKEN` tickets per mentor |
| `STUCK_TICKET_THRESHOLD_MINUTES` | `25` | `25` | `25` | Flags long-running `TAKEN` tickets on Admin dashboard |
| `INITIAL_ADMIN_USERNAME` | `admin` | `admin-preview` | *(Used once during seed)* | Bootstrap Super-Admin username |
| `INITIAL_ADMIN_PASSWORD` | *(Local dev password)* | *(Encrypted Secret)* | *(Strong 20+ char secret)* | Bootstrap Super-Admin password |

### 5.2 Frontend Project (`teknova-ticket-web`) — Public Build Configuration
> **CRITICAL:** Never place any secret in Angular environment files or `NG_APP_*` variables—everything compiled into `/frontend` is public in browser DevTools.

| Config Key | Development | Preview | Production |
| :--- | :--- | :--- | :--- |
| `apiBaseUrl` | `http://localhost:3000/api` | `https://teknova-ticket-api-git-<branch>-dj-555.vercel.app/api` *(or staging API URL)* | `https://teknova-ticket-api.vercel.app/api` *(or custom API domain)* |
| `supportPollIntervalMs` | `3000` | `3000` | `3000` |
| `teamPollIntervalMs` | `5000` | `5000` | `5000` |
| `adminPollIntervalMs` | `10000` | `10000` | `10000` |

---

## 6. GitHub Actions CI Specification (`.github/workflows/ci.yml`)

Every push to `main` / `develop` and every Pull Request targeting `main` runs three fast parallel quality gates on `ubuntu-latest` (`Node.js 22.x`):

1. **`secret-hygiene-check` (`~10s`):**
   - Verifies no `.env` files (other than `.env.example`) are tracked in Git and scans diff for accidental `mongodb+srv://[^<]` credential patterns—failing the build immediately if a real URI or password is committed.
2. **`verify-api` (`working-directory: ./api`, `~45s`):**
   - `actions/checkout@v4` → `actions/setup-node@v4` (`node-version: '22'`, `cache: 'npm'`, `cache-dependency-path: api/package-lock.json`)
   - `npm ci`
   - `npm run lint` (ESLint)
   - `npm run typecheck` (`tsc --noEmit`)
   - `npm test` (Vitest + Supertest integration tests including the 10-way concurrent `POST /api/tickets/:id/take` atomic collision test against `mongodb-memory-server`)
3. **`verify-frontend` (`working-directory: ./frontend`, `~60s`):**
   - `actions/checkout@v4` → `actions/setup-node@v4` (`node-version: '22'`, `cache: 'npm'`, `cache-dependency-path: frontend/package-lock.json`)
   - `npm ci`
   - `npm run lint` (`ng lint`)
   - `npm run test:ci` (Headless unit tests for `QueueStore`, `AuthStore`, and guards)
   - `npm run build -- --configuration production` (Verifies zero template/signal compile errors and enforces Angular bundle budgets).
