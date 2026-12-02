# Technical Specification (`TechSpec.md`)
## Nuit de l'Info 2027 — System & Stack Architecture

| Component | Technology Choice | Runtime / Version Target |
| :--- | :--- | :--- |
| **Frontend SPA** | Modern Angular (Standalone, Zoneless, Signals, `OnPush`) | Angular `v20+` / TypeScript `5.8+` |
| **Backend API** | Node.js + Express.js Layered REST API | Node.js `22.x LTS` / Express `4.21+` or `5.x` / TypeScript |
| **Database & ODM** | MongoDB Atlas + Mongoose | MongoDB `7.0+` / Mongoose `8.x` |
| **Validation & Auth** | `zod` + `jose` / `jsonwebtoken` + `bcryptjs` | Stateless JWT + RBAC Middleware |
| **Hosting Topology** | **Dual-Project Monorepo on Vercel** | Vercel Project 1 (`/frontend` Static CDN) + Vercel Project 2 (`/api` Node Serverless) |
| **CI Pipeline** | GitHub Actions | Lint, Typecheck, Unit/Integration Tests & Build Verification |

---

## 1. End-to-End Architecture Overview

The platform uses a **Dual-Project Monorepo** architecture hosted on **GitHub** and deployed to **Vercel** as two independent Vercel projects sharing one repository:
1. **`nuit2027-support-web` (`/frontend`):** Compiled Angular Single-Page Application served globally from Vercel's Edge CDN with immutable asset caching and SPA fallback routing.
2. **`nuit2027-support-api` (`/api`):** Stateless Express.js REST API compiled to TypeScript/ESM and executed on **Vercel Serverless Functions (`nodejs22.x` runtime)**, backed by **MongoDB Atlas**.

### 1.1 System Architecture Diagram

```mermaid
flowchart TD
    subgraph Clients["Client Devices (Venue Wi-Fi & 4G/5G)"]
        AdminUI["Admin Laptop Browser (Angular Portal)"]
        TeamUI["Competing Team Laptop (Angular Portal)"]
        SupportUI["Tech Support Mobile Phone (Angular Mobile-First Queue)"]
    end

    subgraph VercelWeb["Vercel Project 1: Frontend (/frontend)"]
        EdgeCDN["Vercel Global Edge CDN (Static Angular v20+ SPA)"]
    end

    subgraph VercelAPI["Vercel Project 2: Backend API (/api)"]
        CORS["CORS & Helmet Security Layer"]
        RateLimit["Auth & Mutation Rate Limiter"]
        ZodVal["Zod Request Validation Middleware"]
        AuthRBAC["JWT Verification & RBAC Guard (ADMIN | SUPPORT | TEAM)"]
        ExpressSvc["Express Controllers & Domain Services"]
        ETagEngine["Weak ETag Watermark Responder (200 OK / 304 Not Modified)"]
        MongoPool["Global Cached Mongoose Singleton (globalThis.__mongooseConn)"]
    end

    subgraph Atlas["MongoDB Atlas Cluster (Cloud Region: eu-west-3 Paris)"]
        UsersCol[("users Collection")]
        TicketsCol[("tickets Collection (FIFO + Atomic Lock)")]
        EventsCol[("ticket_events Collection (Audit Trail)")]
        CountersCol[("counters Collection (Ticket # Seq)")]
    end

    AdminUI -->|"HTTPS Page Load"| EdgeCDN
    TeamUI -->|"HTTPS Page Load"| EdgeCDN
    SupportUI -->|"HTTPS Page Load"| EdgeCDN

    AdminUI -->|"REST + Bearer JWT"| CORS
    TeamUI -->|"REST + Bearer JWT + If-None-Match"| CORS
    SupportUI -->|"REST + Bearer JWT + If-None-Match"| CORS

    CORS --> RateLimit --> ZodVal --> AuthRBAC --> ExpressSvc
    ExpressSvc --> ETagEngine
    ExpressSvc --> MongoPool

    MongoPool -->|"TLS Pool (maxPoolSize=5)"| UsersCol
    MongoPool -->|"Atomic findOneAndUpdate"| TicketsCol
    MongoPool -->|"Append-Only Audit"| EventsCol
    MongoPool -->|"Atomic $inc"| CountersCol
```

---

## 2. Frontend Architecture (Angular v20+)

### 2.1 Core Modern Angular Pillars
1. **100% Standalone Architecture:** Zero `NgModule` files. Bootstrapped via `bootstrapApplication(AppComponent, appConfig)` with `provideRouter(routes, withComponentInputBinding())` and `provideHttpClient(withInterceptors([...]))`.
2. **Zoneless Change Detection:** Enabled via `provideZonelessChangeDetection()`. Eliminates `zone.js` overhead (~15 KB bundle reduction), prevents unnecessary global dirty checks during polling intervals, and guarantees crisp mobile battery efficiency for roaming mentors.
3. **Strict `OnPush` + Signals Everywhere:** Every component sets `changeDetection: ChangeDetectionStrategy.OnPush`, uses `input()` / `output()` functions, modern control flow (`@if`, `@for (...; track ticket._id)`, `@empty`, `@defer`), and `inject()` for dependency injection.

### 2.2 Signal-Based State Management
Rather than heavy Redux boilerplate, state is organized into domain-focused **Signal Stores** (`@Injectable({ providedIn: 'root' })` or route-scoped):

| Store | State Signals (Private Writable → Public `asReadonly()` / `computed()`) | Responsibilities |
| :--- | :--- | :--- |
| **`AuthStore`** | `user`, `accessToken`, `status` (`'idle' \| 'authenticating' \| 'authenticated' \| 'unauthenticated'`), `role` (computed) | Holds active session, schedules silent token refresh before expiry, routes user to role home (`/admin`, `/support`, `/team`). |
| **`QueueStore`** | `pendingTickets`, `myActiveTicket`, `priorityFilter` (`'ALL' \| 'URGENT' \| 'MEDIUM' \| 'NORMAL'`), `filteredQueue` (computed), `claimingTicketId`, `lastSyncedAt`, `lastETag` | Drives the Tech Support portal; manages visibility-aware polling, optimistic claim/release/finish updates, and `409 Conflict` rollbacks. |
| **`TeamTicketStore`** | `tickets`, `activeTickets` (computed), `historyTickets` (computed), `canCreateTicket` (computed `< 2` active), `submitting` | Drives the Team portal; tracks queue position, live mentor assignment, and pending ticket edits/cancellations. |
| **`AdminStore`** | `stats`, `users`, `stuckTickets` (computed), `filters`, `loading` | Drives the Admin dashboard; manages account provisioning, status toggles, password resets, and stuck-ticket interventions. |

### 2.3 Functional Guards & HTTP Interceptors
- **`authGuard` (`CanActivateFn`):** Verifies `AuthStore.isAuthenticated()`. On initial hard reload, attempts silent session restoration via `/api/auth/refresh` before redirecting to `/login?returnUrl=...`.
- **`roleGuard(allowedRoles: UserRole[])` (`CanActivateFn`):** Enforces strict client-side route isolation (`/admin/**` → `['ADMIN']`, `/support/**` → `['SUPPORT', 'ADMIN']`, `/team/**` → `['TEAM']`). Redirects unauthorized roles to their own home portal.
- **`apiBaseUrlInterceptor`:** Prepends `environment.apiBaseUrl` (pointing to the separate Vercel API domain in Staging/Production, or `http://localhost:3000` in Development).
- **`authTokenInterceptor`:** Attaches `Authorization: Bearer <accessToken>`. Intercepts `401 TOKEN_EXPIRED` responses using a shared single-flight refresh observable (`shareReplay(1)`) so concurrent requests wait for one refresh call rather than stampeding `/api/auth/refresh`.
- **`conditionalETagInterceptor`:** Stores response `ETag` headers per GET URL in an in-memory `Map<string, { etag: string; body: unknown }>`. Sends `If-None-Match` on subsequent polls and transparently resolves `304 Not Modified` without triggering redundant DOM re-renders.

---

## 3. Backend Architecture (Node.js + Express on Vercel Serverless)

### 3.1 Layered Directory & Responsibility Boundaries
Inside `/api`, the Express application strictly separates HTTP transport from business invariants and database queries:

```text
/api
├── api/
│   └── index.ts                 # Thin Vercel Serverless entry point exporting Express app
├── src/
│   ├── app.ts                   # Express app factory (CORS, Helmet, JSON limit, routes, error handler)
│   ├── config/
│   │   ├── env.ts               # Zod-validated environment variables (fail-fast on cold start)
│   │   └── database.ts          # Cached globalThis Mongoose connection singleton
│   ├── middlewares/
│   │   ├── authenticate.ts      # Verifies Bearer JWT & attaches req.user
│   │   ├── authorize.ts         # requireRole('ADMIN' | 'SUPPORT' | 'TEAM')
│   │   ├── validate.ts          # Zod schema validator for body, query, params
│   │   ├── corsConfig.ts        # Dual-Project strict origin & preflight handler
│   │   ├── rateLimiter.ts       # Login & ticket creation rate protection
│   │   └── errorHandler.ts      # Maps AppError / ZodError / MongooseError to JSON envelope
│   ├── modules/
│   │   ├── auth/                # auth.routes, auth.controller, auth.service, auth.schemas
│   │   ├── admin/               # admin.routes, admin.controller, admin.service, admin.schemas
│   │   └── tickets/             # tickets.routes, tickets.controller, tickets.service, tickets.schemas
│   ├── models/
│   │   ├── user.model.ts        # User Mongoose schema & indexes
│   │   ├── ticket.model.ts      # Ticket Mongoose schema & compound FIFO indexes
│   │   ├── ticketEvent.model.ts # Immutable audit log schema
│   │   └── counter.model.ts     # Atomic sequence generator for ticketNumber
│   └── shared/
│       ├── errors.ts            # AppError hierarchy (ConflictError, ForbiddenError, etc.)
│       ├── etag.ts              # Weak ETag generator for queue/ticket lists
│       └── response.ts          # Standardized JSON envelope helpers
```

### 3.2 Why Vercel `nodejs` Runtime (Not Edge Runtime)
Vercel offers both `edge` (V8 isolates) and `nodejs` runtimes. The `/api` project **must explicitly target `nodejs` (`nodejs22.x`)** because:
1. **Mongoose / MongoDB Wire Protocol** requires native Node.js `net`, `tls`, `dns`, and `crypto` modules unavailable in Edge isolates.
2. **Connection Reuse Across Warm Invocations** relies on persistent Node.js module/global scope (`globalThis.__mongooseConn`).

---

## 4. Vercel Serverless Adaptation Deep Dive

### 4.1 MongoDB Atlas Connection Singleton Pattern
In Vercel Serverless, traffic spikes spin up multiple warm function instances. Creating a new `mongoose.connect()` per request would exhaust MongoDB Atlas connection limits (`500` connections on M0/M10 tiers) within minutes.

**Architectural Solution:**
- Cache both the active `connection` and the in-flight `promise` on `globalThis.__mongooseCache = { conn: null, promise: null }`.
- Configure conservative per-instance pool parameters tuned for serverless concurrency:
  - `maxPoolSize: 5` (allows 50+ concurrent warm serverless instances within a standard Atlas connection budget)
  - `minPoolSize: 1`
  - `serverSelectionTimeoutMS: 5000` (fail fast rather than hanging until Vercel's 10s/60s function timeout)
  - `socketTimeoutMS: 30000`
  - `bufferCommands: false` (immediately surfaces connection errors instead of silently queueing operations)
- Co-locate Vercel Serverless region (`cdg1` — Paris, France) with MongoDB Atlas region (`AWS eu-west-3` — Paris) so TCP/TLS handshakes and atomic `findOneAndUpdate` roundtrips take `< 5ms`.

### 4.2 Dual-Project CORS Strategy
Because `/frontend` (`nuit2027-support-web`) and `/api` (`nuit2027-support-api`) deploy as **two separate Vercel projects on distinct origins**, explicit CORS governance is mandatory:
- **Allowed Origins (`CORS_ALLOWED_ORIGINS`):** Comma-separated exact origins (`https://support.nuitdelinfo2027.fr`, `http://localhost:4200`) plus an optional controlled Preview regex (`^https://nuit2027-support-web-[a-z0-9-]+-<team-slug>\.vercel\.app$`) enabled only when `ALLOW_VERCEL_PREVIEW_CORS=true`.
- **Allowed Methods:** `GET, POST, PATCH, DELETE, OPTIONS`
- **Allowed Headers:** `Content-Type, Authorization, If-None-Match, X-Request-Id`
- **Exposed Headers:** `ETag, X-Request-Id, Retry-After` (critical so Angular's `HttpClient` can read `ETag` cross-origin!)
- **Preflight Caching:** `Access-Control-Max-Age: 86400` (24 hours) eliminates repetitive `OPTIONS` preflight roundtrips on mobile networks during polling and ticket claims!

### 4.3 Live Queue Updates Without Stateful WebSockets
Vercel Serverless Functions terminate or freeze between HTTP requests and cannot hold long-lived stateful WebSocket rooms across instances without external paid pub/sub brokers. To stay **100% self-contained on MEAN + Vercel**, we combine **Adaptive Visibility-Aware Signal Polling** with **Weak ETag Watermarks**:

| Portal | Active Foreground Poll Interval | Background Tab (`visibilityState === 'hidden'`) | Instant Trigger Events |
| :--- | :--- | :--- | :--- |
| **Tech Support Queue (`/support`)** | Every **`3 seconds`** | Paused / slowed to **`30 seconds`** | Immediately on tab focus, network `online`, and after `take` / `release` / `finish` |
| **Team Dashboard (`/team`)** | Every **`5 seconds`** (when active ticket exists; `20s` when idle) | Paused | Immediately on tab focus and after `create` / `edit` / `cancel` |
| **Admin Dashboard (`/admin`)** | Every **`10 seconds`** | Paused | Immediately on tab focus and manual refresh / admin action |

**How Weak ETag Watermarking Keeps MongoDB Load Tiny:**
1. Before fetching full documents—or right after an index-covered projection—the API computes a deterministic watermark: `W/"<totalMatching>-<maxUpdatedAtEpochMs>-<myActiveState>"`.
2. If the client's `If-None-Match` header matches the current watermark, Express immediately returns **`304 Not Modified`** with an empty `0-byte` body.
3. Angular preserves its existing Signal reference, causing **zero component re-renders** and **near-zero mobile data consumption** over 16 hours.

---

## 5. Authentication & RBAC Security Strategy

### 5.1 Dual-Project Token Architecture
Cross-domain `*.vercel.app` deployments sit on the browser Public Suffix List, meaning Safari iOS (Intelligent Tracking Prevention) and modern Chromium block third-party cookies between `project-a.vercel.app` and `project-b.vercel.app`. Because Tech Support mentors walk the venue using iPhones and Android phones:
- **Access Token (`15 minutes` TTL):** Signed `HS256` JWT containing `{ sub: userId, username, role, tv: tokenVersion }`. Held in Angular `AuthStore` memory Signal and sent via `Authorization: Bearer <accessToken>`.
- **Refresh Token (`24 hours` TTL — spans the entire overnight hackathon):** Signed with a separate `JWT_REFRESH_SECRET` (`{ sub: userId, tv: tokenVersion, jti }`).
  - Stored in `sessionStorage` on cross-origin Preview deployments (survives page refreshes within the tab, isolated from other tabs, wiped on logout) and optionally mirrored in an `HttpOnly; Secure; SameSite=Lax` cookie when Production shares a parent custom domain (`support.<domain>` + `api.<domain>`).
  - On every `POST /api/auth/refresh`, the backend verifies `user.isActive === true` and `payload.tv === user.tokenVersion`, issuing a rotated token pair.

### 5.2 Password & Secret Security
- Passwords hashed with **`bcryptjs` (`12` salt rounds)**—pure JavaScript implementation avoiding native C++ addon ABI mismatches across Windows dev machines and Linux Vercel Serverless containers.
- Minimum password policy enforced by Zod: `>= 8` characters for provisioned team/mentor credentials; initial Super-Admin bootstrapped via a one-time idempotent CLI seed script reading `INITIAL_ADMIN_USERNAME` and `INITIAL_ADMIN_PASSWORD` from environment variables (never hardcoded).

---

## 6. Observability, Resilience & Rate Limiting

- **Structured JSON Logging (`pino`):** Every request logs `{ requestId, method, path, role, userId, statusCode, durationMs }` to `stdout` for instant inspection in Vercel Runtime Logs—never logging passwords, tokens, or Authorization headers.
- **Serverless Rate Limiting:**
  - `/api/auth/login`: Strict brute-force protection (max `10` failed attempts per `username + IP` window over `15 minutes`, backed by a lightweight MongoDB TTL collection `auth_attempts` so rate limits work across all serverless instances without Redis!).
- **Idempotency & Optimistic Concurrency:** All ticket state mutations (`take`, `release`, `finish`, `cancel`) are atomic single-document conditional transitions returning deterministic `409 Conflict` payloads on state mismatch.
