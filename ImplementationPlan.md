# Implementation Plan (`ImplementationPlan.md`)
## Nuit de l'Info 2027 — Phased Atomic Build Roadmap

> [!IMPORTANT]
> **Execution Gate:** Per the `not-a-vibe-coder` workflow, **no source code is written until this Implementation Plan and all specification `.md` files are reviewed and approved by the user.** Once approved, execute tasks sequentially by phase, running every phase's verification gate and updating `Tracker.md` immediately after each completed task.

---

## Phase Overview

| Phase | Scope | Primary Deliverables | Gate Verification |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Repo Foundation & Serverless Backend Core | Git setup, `.gitignore`, `/api` Express + TS scaffold, Zod env loader, `globalThis` MongoDB Atlas pool, Mongoose models & ESR indexes | `npm run typecheck` + `/api/health` + index sync test |
| **Phase 2** | Closed Auth, JWT Rotation & Admin API | `bcryptjs` + JWT service, `/api/auth/*` + TTL rate limiter, RBAC middlewares, CLI Admin seed, `/api/admin/*` CRUD & telemetry | Supertest Auth + RBAC + Admin CRUD suite |
| **Phase 3** | FIFO Ticket Queue & Atomic Concurrency | Team CRUD (`/api/tickets`), FIFO queue (`/api/tickets/queue`) + Weak `ETag` `304`, atomic `/take`, `/release`, `/finish`, `TicketEvent` audit log | 10-way concurrent `POST /take` race test (`1×200`, `9×409`) |
| **Phase 4** | Angular v20+ Portals & Cyber Night UI | Zoneless Angular SPA (`/frontend`), Cyber Night tokens, `AuthStore` + interceptors, Mobile Support Queue, Team Tracker, Admin Control Center | `ng lint` + unit tests + `ng build --configuration production` |
| **Phase 5** | CI/CD, Hardening & Vercel Launch | `.github/workflows/ci.yml`, `vercel.json` configs, Dual-Project Vercel setup on `dj-555/TekNovaTicket`, Atlas `teknova_prod` index sync & E2E check | Live multi-device production verification |

---

## Phase 1: Repository Foundation & Serverless Backend Core

### Atomic Tasks
- **`1.1` — Initialize Git Workspace & Strict Root `.gitignore`:**
  - Connect workspace to `https://github.com/dj-555/TekNovaTicket.git` (when ready) and create root `.gitignore` blocking `node_modules/`, `dist/`, `.angular/`, `.vercel/`, `.env`, `.env.*` (allowing `!.env.example`), and `*credentials*`.
- **`1.2` — Scaffold `/api` TypeScript + Express Serverless Package:**
  - Configure `/api/package.json` (`express`, `mongoose`, `zod`, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `pino`; devDeps: `typescript`, `tsx`, `vitest`, `supertest`, `mongodb-memory-server`, `eslint`).
  - Configure strict `/api/tsconfig.json` and `/api/.env.example` (using sanitized placeholders only).
- **`1.3` — Implement Fail-Fast Environment Validator & Cached Mongoose Singleton:**
  - Build `api/src/config/env.ts` validating all required environment variables at startup via Zod.
  - Build `api/src/config/database.ts` implementing `globalThis.__mongooseCache` (`maxPoolSize: 5`, `minPoolSize: 1`, `serverSelectionTimeoutMS: 5000`, `bufferCommands: false`, `dbName: env.MONGODB_DB_NAME`).
- **`1.4` — Build Express App Factory, Dual-Project CORS, Helmet & Error Envelope:**
  - Implement `api/src/app.ts`, `api/api/index.ts` (Vercel serverless handler ensuring DB connection before routing), `api/src/server.ts` (local dev server), `corsConfig.ts` (exposing `ETag` and caching preflight `86400s`), `AppError` classes, and centralized `errorHandler.ts` matching `API.md`.
  - Add `GET /api/health` returning service uptime and Mongoose readyState.
- **`1.5` — Implement Mongoose Models & Compound ESR Indexes (`Schema.md`):**
  - Implement `User`, `Ticket` (`createdAt` immutable, `teamSnapshot`, `takenBySnapshot`), `TicketEvent`, `Counter`, and `AuthAttempt` (TTL index) models with all indexes defined in `Schema.md`.

### Phase 1 Exit Verification
- Run `npm run lint && npm run typecheck && npm test` inside `/api` verifying schema validation, index definitions, and `/api/health` (`200 OK`).

---

## Phase 2: Closed Authentication, JWT Rotation & Admin Provisioning API

### Atomic Tasks
- **`2.1` — Password Hashing & Dual-Secret JWT Utility:**
  - Implement `bcryptjs` (`12` rounds) helpers and JWT sign/verify helpers (`15m` Access Token + `24h` Refresh Token carrying `{ sub, username, role, tv }`).
- **`2.2` — Authentication Endpoints & Serverless Login Rate Limiter:**
  - Implement `POST /api/auth/login` (guarded by `AuthAttempt` MongoDB TTL rate limiter), `POST /api/auth/refresh` (verifies `isActive` and `tokenVersion`), `POST /api/auth/logout` (`$inc: { tokenVersion: 1 }`), and `GET /api/auth/me`.
- **`2.3` — `authenticate` & `authorize` RBAC Middlewares:**
  - Implement Bearer token extraction, signature/expiry differentiation (`TOKEN_EXPIRED` vs `UNAUTHORIZED`), and `requireRole(...roles)` enforcement (`403 FORBIDDEN_ROLE`).
- **`2.4` — Idempotent Super-Admin Bootstrap Script:**
  - Create `api/src/scripts/seed-admin.ts` (`npm run seed:admin`) reading `INITIAL_ADMIN_USERNAME` and `INITIAL_ADMIN_PASSWORD` from env to upsert the initial `ADMIN` account safely without overwriting existing data.
- **`2.5` — Admin User Management & Global Telemetry Endpoints:**
  - Implement `GET /api/admin/users`, `POST /api/admin/users` (provisioning `TEAM` with `defaultEmplacement` and `SUPPORT` with `specialties`), `GET /api/admin/users/:id`, `PATCH /api/admin/users/:id` (auto-incrementing `tokenVersion` on password reset or deactivation), and `GET /api/admin/stats` (open/taken/finished counts, wait-time averages, mentor availability, stuck `TAKEN > 25m` detection).

### Phase 2 Exit Verification
- Automated Supertest integration suite covering: valid/invalid login, rate-limit `429`, deactivated user `403 ACCOUNT_DISABLED`, token refresh rotation, role boundary `403` checks, and Admin provisioning of `TEAM` and `SUPPORT` accounts.

---

## Phase 3: Ticket Lifecycle, Chronological FIFO Queue & Atomic Concurrency

### Atomic Tasks
- **`3.1` — Competing Team Ticket Endpoints (`/api/tickets`):**
  - Implement `POST /api/tickets` (atomic `#ticketNumber` increment via `Counter`, `MAX_ACTIVE_TICKETS_PER_TEAM=2` check, `teamSnapshot` capture, `CREATED` event).
  - Implement `GET /api/tickets` (returns team's own tickets + live `queuePosition` for `PENDING` items + Weak `ETag`).
  - Implement `PATCH /api/tickets/:id` and `DELETE /api/tickets/:id` using atomic `{ _id, teamId, status: 'PENDING' }` predicates (`409 TICKET_NOT_PENDING` if already claimed).
- **`3.2` — Tech Support Chronological FIFO Queue & Weak `ETag` Engine:**
  - Implement `GET /api/tickets/queue` (`SUPPORT`, `ADMIN`) returning `myActiveTickets`, `queue` sorted strictly by `{ createdAt: 1 }` (with optional `?priority=URGENT|MEDIUM|NORMAL`), `summary` counts, and Weak `ETag` (`304 Not Modified` when `If-None-Match` matches).
- **`3.3` — Atomic Claim, Release, Finish & Admin Force-Release:**
  - Implement `POST /api/tickets/:id/take` enforcing `MAX_TAKEN_PER_SUPPORT=1` and atomic `{ _id, status: 'PENDING' }` lock, returning `409 TICKET_ALREADY_TAKEN` (with winner's `takenBySnapshot`) on collision.
  - Implement `POST /api/tickets/:id/release` and `POST /api/admin/tickets/:id/force-release` (`TAKEN → PENDING`, `$inc: { releaseCount: 1 }`, preserving original `createdAt`).
  - Implement `POST /api/tickets/:id/finish` (`TAKEN → FINISHED` with `finishedAt` and optional `resolutionNote`) and `GET /api/tickets/:id` + `GET /api/admin/tickets`.
- **`3.4` — Concurrency Race-Condition Proof Suite:**
  - Write dedicated Supertest concurrency test firing `10` parallel `Promise.all` requests to `POST /api/tickets/:id/take` from `10` distinct `SUPPORT` mentors at the same instant, asserting **exactly `1` response is `200 OK`**, **exactly `9` responses are `409 TICKET_ALREADY_TAKEN`**, and `ticket_events` records a single `TAKEN` transition.

### Phase 3 Exit Verification
- Full `/api` test suite green (`100%` of endpoints and concurrency invariants verified).

---

## Phase 4: Modern Angular v20+ Portals & Cyber Night Operations UI

### Atomic Tasks
- **`4.1` — Angular v20+ Zoneless Workspace, Brand Assets & Cyber Night Design Tokens:**
  - Initialize `/frontend` standalone Angular v20+ project (`provideZonelessChangeDetection()`), copy official logos (`./img/TekNova.jpeg` and `./img/nuitdinfologo.png`) into `/frontend/public/brand/`, install `lucide-angular`, configure `Inter` + `JetBrains Mono` fonts, and author `src/styles/tokens.css` implementing all Cyber Night Operations hex & gradient tokens from `Design.md`.
- **`4.2` — Core Auth Store, Guards, Interceptors & Visibility-Aware Poller:**
  - Implement `AuthStore` (Signals), `authGuard`, `roleGuard`, `guestGuard`, `apiBaseUrlInterceptor`, single-flight `authTokenInterceptor` (`401` refresh queue), `conditionalETagInterceptor` (`If-None-Match` / `304` cache), and `createVisibilityAwarePoller()`.
- **`4.3` — Shared UI Primitives (`shared/ui/`):**
  - Build `PriorityBadgeComponent` (`URGENT`/`MEDIUM`/`NORMAL` with icons + borders), `StatusBadgeComponent`, `ElapsedTimerComponent` (`tabular-nums`), `EmplacementTagComponent`, `SkeletonCardComponent`, `EmptyStateComponent`, `ConfirmDialogComponent`, and `ToastContainerComponent` (`aria-live="polite"`).
- **`4.4` — Login Portal (`/login`):**
  - Build `LoginPageComponent` with Cyber Night branding, `16px` mobile-friendly inputs, inline error banners (`401`, `403`, `429`), disabled loading button, and automatic role-home redirect.
- **`4.5` — Tech Support Mobile-First Portal (`/support/queue` & `/support/resolved`):**
  - Build `QueueStore` (`3s` active polling) + `ActiveInterventionCardComponent` (sticky top `TAKEN` banner with large `emplacement`, `Mark Finished`, and `Release to Queue` buttons) + `QueueFilterBarComponent` (`All FIFO`, `Urgent`, `Medium`, `Normal`) + `QueueTicketCardComponent` (`48px` Claim CTA with optimistic update & `409` toast rollback).
- **`4.6` — Competing Team Portal (`/team/dashboard`):**
  - Build `TeamTicketStore` (`5s` active polling) + `TicketCreateFormComponent` (pre-filling `defaultEmplacement` from `AuthStore.user()`) + `ActiveTicketTrackerComponent` (FIFO queue position, assigned mentor banner, pending Edit/Cancel modals) + Team History list.
- **`4.7` — Admin Operations Control Center (`/admin/overview`, `/admin/users`, `/admin/tickets`):**
  - Build `AdminStore` (`10s` polling) + `KpiStatsStripComponent` + `StuckTicketsBannerComponent` (one-click Force-Release) + `UserProvisionDrawerComponent` (with one-click Copy Credentials helper) + Global Ticket & Audit Timeline inspector.

### Phase 4 Exit Verification
- `npm run lint`, `npm run test:ci`, and `npm run build -- --configuration production` pass with zero warnings/errors; responsive layout verified at `375px` (mobile mentor) and `1440px` (team/admin laptop).

---

## Phase 5: CI/CD Automation & Dual-Project Vercel Production Deployment

### Atomic Tasks
- **`5.1` — GitHub Actions CI Pipeline & Vercel Config Files:**
  - Create `.github/workflows/ci.yml` (`secret-hygiene-check`, `verify-api`, `verify-frontend`), `frontend/vercel.json`, and `api/vercel.json`.
- **`5.2` — MongoDB Atlas Index Sync & Seed Readiness:**
  - Add `npm run db:sync-indexes` in `/api` to build all ESR indexes on `teknova_preview` and `teknova_prod` cleanly before opening traffic.
- **`5.3` — Dual-Project Vercel Provisioning & End-to-End Smoke Verification:**
  - Connect `dj-555/TekNovaTicket` to Vercel Project 1 (`Root: frontend`) and Vercel Project 2 (`Root: api`), configure encrypted environment variables (`Deployment.md` Section 5), seed initial `ADMIN`, and validate the full `ADMIN` → `TEAM` → `SUPPORT` lifecycle across desktop and mobile browsers.
