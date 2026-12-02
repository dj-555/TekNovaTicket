# Architecture Decision Records (`ADRs.md`)
## Nuit de l'Info 2027 — Key Architectural Trade-Offs & Decisions

| ADR ID | Title | Status | Date |
| :--- | :--- | :---: | :---: |
| **ADR-0001** | Dual-Project Vercel Monorepo with Express Serverless & Cached MongoDB Connection Pool | Accepted | 2026-12-02 |
| **ADR-0002** | Single-Document Atomic `findOneAndUpdate` Locking for Multi-Mentor Ticket Claiming | Accepted | 2026-12-02 |
| **ADR-0003** | Visibility-Aware Signal Polling + Weak `ETag` (`304`) Over Stateful WebSockets | Accepted | 2026-12-02 |
| **ADR-0004** | Strict Chronological FIFO Queue (`createdAt ASC`) with Priority Badges & Filters | Accepted | 2026-12-02 |
| **ADR-0005** | Closed Admin-Provisioned RBAC with Short-Lived JWTs & `tokenVersion` Revocation | Accepted | 2026-12-02 |

---

## ADR-0001: Dual-Project Vercel Monorepo with Express Serverless & Cached MongoDB Connection Pool

- **Status:** Accepted
- **Context:** The platform uses Angular (`frontend`) + Node.js/Express (`api`) + MongoDB Atlas (`cluster0.5a0wmdc.mongodb.net`), hosted in a single GitHub repository (`https://github.com/dj-555/TekNovaTicket.git`) and deployed on **Vercel** as two independent Vercel projects (`nuit2027-support-web` and `nuit2027-support-api`). Express expects a persistent Node process by default, whereas Vercel executes backend routes as stateless, autoscaling Serverless Functions that freeze between invocations and spawn parallel instances under load.
- **Decision Drivers:**
  - Independent frontend and backend build/deploy lifecycles within one Git repository.
  - Prevent MongoDB Atlas connection exhaustion (`MongooseServerSelectionError` / `TooManyConnections`) during traffic bursts.
  - Full compatibility with Mongoose TCP/TLS sockets (impossible on Vercel Edge V8 runtime).
- **Considered Options:**
  1. **Two Vercel Projects (`/frontend` Static CDN + `/api` Node.js Serverless with `globalThis` Mongoose Singleton & Explicit CORS)** *(Selected)*
  2. Single Vercel Project unifying static SPA + `/api` rewrites under one domain.
  3. Hosting Express on a separate stateful VPS/container host (Render/Railway) while keeping Angular on Vercel.
- **Decision:** Deploy `/frontend` and `/api` as **two separate Vercel projects** linked to the same GitHub monorepo (using Root Directory settings `frontend` and `api`), pin `/api` to Vercel's `nodejs22.x` runtime in `cdg1` (Paris), cache the Mongoose connection in `globalThis.__mongooseCache` with `maxPoolSize: 5` and `bufferCommands: false`, and enforce an explicit origin-allowlisted CORS middleware with `Access-Control-Max-Age: 86400`.
- **Consequences:**
  - **Positive:** Clean CI/CD separation (frontend CSS tweaks do not redeploy the API); zero server maintenance; bounded Atlas connection count (`5` sockets per warm instance); fast local regional latency.
  - **Negative / Mitigations:** Cross-origin requests require explicit CORS headers (`Access-Control-Expose-Headers: ETag`) and preflight caching, plus a token refresh mechanism resilient to browser third-party cookie restrictions on `*.vercel.app` domains (addressed in ADR-0005).

---

## ADR-0002: Single-Document Atomic `findOneAndUpdate` Locking for Multi-Mentor Ticket Claiming

- **Status:** Accepted
- **Context:** Starting with 2 Tech Support mentors and scaling to 20+ concurrent roaming mentors during peak hackathon hours, multiple mentors viewing the same top FIFO ticket on their phones will inevitably tap **"Claim Ticket"** within milliseconds of each other.
- **Decision Drivers:**
  - Zero double-claim collisions (two mentors must never walk to the same table).
  - Sub-`50ms` database execution without multi-document distributed lock overhead or external Redis locks.
- **Considered Options:**
  1. **Read-Modify-Write in Application Code (`findById` → check `status === 'PENDING'` → `ticket.save()`):** *Rejected* — classic TOCTOU (Time-of-Check to Time-of-Use) race condition allowing duplicate claims.
  2. **MongoDB Multi-Document ACID Transactions (`session.withTransaction()`):** *Rejected* — unnecessary network roundtrips and lock contention when state lives on a single `Ticket` document.
  3. **Single-Document Conditional Atomic `findOneAndUpdate({ _id, status: 'PENDING' }, { $set: { status: 'TAKEN', takenBy, takenAt } })`:** *(Selected)*
- **Decision:** Enforce all ticket state transitions via single-document conditional `findOneAndUpdate` predicates matching the required source `status`. When `POST /api/tickets/:id/take` returns `null`, perform a lightweight read to distinguish `404` from `409 TICKET_ALREADY_TAKEN` (returning the winning mentor's `displayName`) so the Angular `QueueStore` cleanly rolls back its optimistic UI state.
- **Consequences:**
  - **Positive:** Mathematically atomic via MongoDB's WiredTiger document-level write latch; single network roundtrip on the happy path; scales horizontally across unlimited Vercel Serverless instances.
  - **Negative / Mitigations:** Audit event insertion into `ticket_events` occurs right after the atomic lock; if a serverless instance crashes mid-flight after locking, the ticket state itself remains 100% consistent.

---

## ADR-0003: Visibility-Aware Signal Polling + Weak `ETag` (`304`) Over Stateful WebSockets

- **Status:** Accepted
- **Context:** Teams and Tech Support mentors need live visibility into new `PENDING` tickets and status changes (`PENDING` → `TAKEN` → `FINISHED`). However, Vercel Serverless Functions are stateless, impose execution duration caps (`10s` Hobby / `60s` Pro), and cannot share in-memory WebSocket connection registries across parallel instances.
- **Decision Drivers:**
  - Zero paid third-party realtime SaaS dependencies (Pusher, Ably, Upstash) required to run the event.
  - `< 3–5s` perceived live responsiveness on foreground screens.
  - Minimal MongoDB Atlas read load and mobile battery/data usage over 16 hours.
- **Considered Options:**
  1. **Stateful `Socket.io` / `ws` Server:** *Rejected* — incompatible with Vercel Serverless Functions.
  2. **Long-Lived Server-Sent Events (SSE) on Vercel:** *Rejected* — hits Vercel Hobby `10s` / Pro `60s` function timeouts, holds concurrent serverless invocations open continuously, and multiplies MongoDB Change Stream connections across lambdas.
  3. **Visibility-Aware Angular Signal Polling (`3s` Support / `5s` Team / `10s` Admin) + Weak `ETag` (`If-None-Match` → `304 Not Modified`):** *(Selected)*
- **Decision:** Implement an Angular `createVisibilityAwarePoller()` utility driven by `document.visibilityState` and browser `online` events, paired with server-side Weak `ETag` watermarks (`W/"<count>-<maxUpdatedAtMs>-<activeId>"`). Unchanged polls return `304 Not Modified` with empty bodies, preserving Angular Signal identity and skipping DOM re-renders.
- **Consequences:**
  - **Positive:** 100% stateless and native to Vercel Hobby & Pro tiers; automatically recovers from basement Wi-Fi drops without WebSocket reconnection storms; pauses background tab traffic automatically.
  - **Negative:** Up to `3 seconds` average propagation delay compared to `< 200ms` WebSocket push—completely imperceptible for physical in-person venue mentoring where walking to a table takes `1–4 minutes`.

---

## ADR-0004: Strict Chronological FIFO Queue (`createdAt ASC`) with Priority Badges & Filters

- **Status:** Accepted
- **Context:** In hackathons, if `URGENT` tickets automatically jump ahead of `NORMAL` tickets in the default queue sort, teams quickly learn to mark *every* ticket `URGENT` ("priority inflation"), starving honest teams who selected `NORMAL` or `MEDIUM`.
- **Decision Drivers:**
  - Provable fairness: first team to ask for help is at the top of the default queue.
  - High visibility for genuine emergencies via visual badges and one-tap mentor filtering.
- **Considered Options:**
  1. **Strict Chronological FIFO (`createdAt: 1` ascending) by default + High-Contrast `Urgent`/`Medium`/`Normal` Badges + One-Tap Priority Filter Pills** *(Selected)*
  2. Priority-grouped sorting (`priorityWeight DESC, createdAt ASC`) by default.
- **Decision:** Sort `GET /api/tickets/queue` strictly by `{ createdAt: 1 }` (backed by `{ status: 1, createdAt: 1 }` and `{ status: 1, priority: 1, createdAt: 1 }` compound indexes), keep `createdAt` immutable across edits and mentor releases, and provide instant one-tap filter pills (`All FIFO`, `Urgent`, `Medium`, `Normal`) in the Tech Support UI.
- **Consequences:**
  - **Positive:** Eliminates priority gaming and queue starvation; released tickets return fairly to their original wait-time position; mentors still retain instant one-tap triage of `URGENT` tickets during critical spikes.
  - **Negative:** A genuine `URGENT` ticket sits chronologically behind older `NORMAL` tickets in the `All FIFO` view unless a mentor spots its crimson `URGENT` badge or taps the `Urgent` filter pill—mitigated by displaying a live `Urgent (N)` counter pill at the top of the queue.

---

## ADR-0005: Closed Admin-Provisioned RBAC with Short-Lived JWTs & `tokenVersion` Revocation

- **Status:** Accepted
- **Context:** Only registered Nuit de l'Info 2027 teams and vetted Tech Support mentors should access the platform. Furthermore, because the frontend and backend live on separate Vercel projects (`*.vercel.app` during Preview/Testing), Safari on iOS blocks third-party cookies across distinct `.vercel.app` origins due to the Public Suffix List.
- **Decision Drivers:**
  - Zero unauthorized ticket spam (no public sign-up).
  - Seamless authentication on iOS Safari and Android Chrome for roaming mentors across both `*.vercel.app` and custom domains.
  - Immediate revocation capability when an Admin disables an account or resets a forgotten password at 03:00 AM.
- **Decision:** Disable public registration; provision all `TEAM` and `SUPPORT` accounts via `ADMIN` endpoints (`bcryptjs` cost 12). Issue a `15-minute` Access JWT (`Authorization: Bearer`) held in Angular memory Signals and a `24-hour` Refresh JWT validated against `user.isActive` and `user.tokenVersion` on rotation (`POST /api/auth/refresh`), persisted in `sessionStorage` for cross-origin `.vercel.app` compatibility (with optional `HttpOnly; Secure; SameSite=Lax` cookie support when deployed on sibling subdomains of a custom root domain).
- **Consequences:**
  - **Positive:** Works reliably on iOS Safari, Android Chrome, and desktop browsers across Dual-Project Vercel Preview and Production URLs; revoking a user or resetting their password takes effect immediately on refresh (`<= 15m` max access window, or instant if checked).
  - **Negative:** Requires strict XSS hygiene (enforced naturally by Angular's built-in DOM sanitization, zero `innerHTML` usage, and strict Content-Security-Policy headers).
