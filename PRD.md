# Product Requirements Document (PRD)
## Nuit de l'Info 2027 — Technical Support & Help Ticket Reservation System

| Metadata | Value |
| :--- | :--- |
| **Document Status** | Approved Baseline (Phase 1–3 Complete — Ready for Review) |
| **Event** | Nuit de l'Info 2027 (Overnight Student Coding Competition, ~16 Hours Continuous Operation) |
| **Architecture Pattern** | Dual-Project Monorepo (`/frontend` Angular SPA + `/api` Express Serverless REST API) |
| **Database** | MongoDB Atlas (Mongoose ODM) |
| **Queue Policy** | Strict Chronological FIFO (`createdAt` Ascending) + Priority Badges & One-Tap Filters |
| **UI Theme** | Cyber Night Operations (Dark-First `#0B0F19` Canvas) |

---

## 1. Executive Summary & Problem Statement

### 1.1 The Operational Challenge
During **Nuit de l'Info 2027**, dozens to hundreds of student teams compete overnight (typically 16:30 to 08:00 the next morning) spread across multiple university buildings, floors, classrooms, and numbered desks. When teams hit technical blockers—framework bugs, deployment issues, database configuration errors, or Git merge crises—they need on-site help from roaming **Technical Support Mentors**.

Without a dedicated, concurrency-safe dispatch platform, hackathon mentoring suffers from four predictable failure modes:
1. **Mentor Collisions:** Two mentors read the same chat message on Discord/Slack and walk across campus to the same table, wasting scarce mentor time while other teams wait.
2. **Queue Starvation & Unfairness:** Loud teams or teams sitting near the mentor desk monopolize help while quieter teams in distant rooms wait over an hour.
3. **Vague Physical Locations:** Messages like *"Need help with Angular!"* omit the building, room, or table number, forcing back-and-forth messages before a mentor can physically walk over.
4. **Zero Operational Visibility:** Event organizers cannot see real-time queue depth, average wait times, stuck/abandoned tickets, or mentor utilization.

### 1.2 Product Vision
Build a **fast, mobile-ergonomic, zero-collision Technical Support & Ticket Reservation System** purpose-built for Nuit de l'Info 2027. Competing teams submit structured support requests specifying **Urgency**, **Physical Emplacement**, and **Technical Problem Note**. Roaming Tech Support mentors view a **strictly fair chronological FIFO queue**, atomically lock (`TAKEN`) a ticket on their phone before walking to the team's table, and mark it resolved (`FINISHED`) once assistance concludes—all overseen by an **Admin** control portal with closed-access account provisioning.

---

## 2. Goals, Success Metrics & Non-Goals

### 2.1 Product Goals & KPIs
| Goal | Target Metric / KPI | Verification Mechanism |
| :--- | :--- | :--- |
| **Zero Double-Claim Collisions** | `0` duplicate mentor claims across 100% of tickets | MongoDB single-document atomic `findOneAndUpdate` lock + `409 Conflict` handling |
| **Fair First-Come, First-Served Dispatch** | 100% of unfiltered queue views ordered by `createdAt ASC` | Compound index `{ status: 1, createdAt: 1 }` + server-enforced sort |
| **Fast Queue Freshness on Serverless** | `< 4 seconds` queue state propagation across connected mentors | Visibility-aware Signal polling + HTTP `ETag` / `304 Not Modified` |
| **Frictionless Venue Navigation** | `< 15 seconds` for a Team to submit a ticket; 100% include physical `emplacement` | Pre-filled `defaultEmplacement` from Admin-provisioned Team profile |
| **Scalable Mentor Concurrency** | Scales seamlessly from `2` mentors at kickoff to `25+` concurrent mentors | Stateless Express serverless functions + cached MongoDB connection pool |

### 2.2 Explicit Non-Goals (Out of Scope)
To keep the system laser-focused, reliable overnight, and free of scope creep:
- **No Open Public Sign-Up:** Self-registration is strictly disabled. Only `ADMIN` users provision `TEAM` and `SUPPORT` accounts.
- **No Built-In Multi-Message Chat Threads:** This platform dispatches *physical, in-person* mentors to tables; it is not a replacement for Discord chat. A concise problem `note` (and optional `resolutionNote`) keeps mentors moving rather than typing.
- **No Stateful WebSocket Servers:** Vercel Serverless Functions are stateless and ephemeral; live updates use smart Signal polling + conditional `ETag` requests rather than persistent `Socket.io` servers.
- **No File/Screenshot Uploads in v1:** Avoids blob storage complexity, payload bloat, and moderation risks during an overnight hackathon.

---

## 3. User Personas & Role-Based Access Control (RBAC)

| Persona | Role Enum | Primary Device | Core Responsibilities |
| :--- | :--- | :--- | :--- |
| **Event Organizer / Ops Lead** | `ADMIN` | Laptop / Desktop | Provisions all `TEAM` and `SUPPORT` accounts before/during the event; assigns credentials and default room/table locations; monitors live wait-time KPIs; intervenes on stuck or abandoned tickets. |
| **Competing Student Team** | `TEAM` | Laptop (shared team account) | Logs in with Admin-issued team credentials; submits support tickets (`priority`, `emplacement`, `note`); monitors live ticket progress (`PENDING` → `TAKEN` by named mentor → `FINISHED`); edits or cancels `PENDING` tickets if solved independently. |
| **Roaming Tech Mentor** | `SUPPORT` | Smartphone / Tablet (walking the venue) | Monitors live incoming `PENDING` queue sorted oldest-first; filters by priority (`URGENT`, `MEDIUM`, `NORMAL`) when triaging spikes; atomically claims a ticket (`TAKEN`); walks to the team's `emplacement`; marks ticket `FINISHED` or releases it back to `PENDING`. |

### 3.1 Permission Matrix

| Capability | `ADMIN` | `SUPPORT` | `TEAM` | Unauthenticated |
| :--- | :---: | :---: | :---: | :---: |
| Log in / Refresh token / Log out | Yes | Yes | Yes | Login only |
| Create, edit, activate/deactivate `TEAM` & `SUPPORT` users | Yes | No | No | No |
| Reset user passwords | Yes | No | No | No |
| Create support ticket | No | No | Yes (own team) | No |
| View own team's active & historical tickets | N/A | N/A | Yes (own only) | No |
| Edit or cancel own ticket **while `PENDING`** | Force-cancel any `PENDING` | No | Yes (own `PENDING` only) | No |
| View live `PENDING` support queue (all teams) | Yes | Yes | No | No |
| Claim (`PENDING` → `TAKEN`) a ticket | Yes | Yes | No | No |
| Release (`TAKEN` → `PENDING`) a ticket | Force-release any `TAKEN` | Yes (own `TAKEN` only) | No | No |
| Resolve (`TAKEN` → `FINISHED`) a ticket | Yes (any `TAKEN`) | Yes (own `TAKEN` only) | No | No |
| View global KPI metrics & audit timeline | Yes | Summary queue stats only | No | No |

---

## 4. User Stories & Acceptance Criteria

### 4.1 Admin Stories (`ADMIN`)

#### `US-ADM-01` — Provision Team & Tech Support Accounts
> **As an** Admin, **I want to** create accounts for competing Teams and Tech Support mentors with initial credentials and optional metadata (team code, default physical emplacement, mentor specialties), **so that** only authorized participants access the platform and teams do not have to type their room/table from scratch every time.
- **Acceptance Criteria:**
  - Given an authenticated `ADMIN`, when submitting `POST /api/admin/users` with a unique `username`, `displayName`, `password`, and `role` (`TEAM` or `SUPPORT`), then the account is created with `isActive: true` and a hashed password (`bcryptjs` cost 12).
  - When `role === 'TEAM'`, Admin may provide `teamProfile.teamCode` and `teamProfile.defaultEmplacement` (e.g., `"Bâtiment B - Salle B204 - Table 12"`).
  - Duplicate `username` submissions return `409 Conflict` (`USERNAME_ALREADY_EXISTS`).

#### `US-ADM-02` — Deactivate / Reactivate Accounts & Reset Passwords
> **As an** Admin, **I want to** deactivate an account or reset a forgotten password immediately, **so that** teams who lose their credentials at 03:00 AM can get back in within seconds and revoked users lose access immediately.
- **Acceptance Criteria:**
  - Setting `isActive: false` or resetting `password` increments the user's `tokenVersion`, immediately rejecting subsequent `/api/auth/refresh` calls and blocking new logins with `403 ACCOUNT_DISABLED` or `401 INVALID_CREDENTIALS`.

#### `US-ADM-03` — Monitor Live Event Telemetry & Intervene on Stuck Tickets
> **As an** Admin, **I want to** view global live metrics (open `PENDING`, active `TAKEN`, resolved `FINISHED`, average wait time, active mentors, and tickets stuck in `TAKEN` for > 25 minutes) and force-release stuck tickets, **so that** no team is stranded if a mentor steps away or loses phone battery.
- **Acceptance Criteria:**
  - Dashboard displays live counts by status and priority, median/mean wait time (`takenAt - createdAt`), and highlights any ticket in `TAKEN` where `now - takenAt > 25 minutes`.
  - Admin can trigger `POST /api/admin/tickets/:id/force-release` with an optional reason, atomically returning the ticket to `PENDING` **while preserving its original `createdAt` timestamp** and logging an `ADMIN_FORCE_RELEASED` audit event.

---

### 4.2 Competing Team Stories (`TEAM`)

#### `US-TEAM-01` — Submit a Technical Support Ticket
> **As a** Competing Team, **I want to** submit a support ticket with Urgency (`URGENT`, `MEDIUM`, `NORMAL`), Physical Emplacement, and a Problem Note, **so that** a mentor knows what technology we need help with and exactly which table to walk to.
- **Acceptance Criteria:**
  - `emplacement` is pre-populated from `user.teamProfile.defaultEmplacement` if configured, and remains editable per ticket (in case a team moves to a lounge or war room).
  - Validation enforces: `priority` in `['URGENT', 'MEDIUM', 'NORMAL']`, `emplacement` (3–120 chars), `note` (10–1000 chars).
  - Ticket is saved with `status: 'PENDING'`, sequential human-readable `ticketNumber` (e.g., `#1042`), and server-assigned `createdAt`.
  - If the team already has `2` active tickets (`status` in `['PENDING', 'TAKEN']`), submission returns `429` / `409 ACTIVE_TICKET_LIMIT_REACHED` with a clear message instructing them to wait or cancel a pending ticket.

#### `US-TEAM-02` — Track Live Ticket Status & Assigned Mentor
> **As a** Competing Team, **I want to** see my ticket's live status (`PENDING` with queue position, `TAKEN` with the claiming mentor's name, and `FINISHED`), **so that** we know whether help is on the way.
- **Acceptance Criteria:**
  - While `PENDING`, the Team card displays elapsed wait time and approximate queue position ahead of them (`count of PENDING tickets with createdAt < ticket.createdAt`).
  - As soon as a mentor claims the ticket, the Team dashboard updates automatically within one polling cycle (`<= 5s`) to show `TAKEN` along with `takenBySnapshot.displayName` (e.g., *"Mentor Sarah M. is heading to Table 12"*).
  - Once marked `FINISHED`, the ticket moves to the Team's History list with `finishedAt` and any `resolutionNote`.

#### `US-TEAM-03` — Edit or Cancel a `PENDING` Ticket
> **As a** Competing Team, **I want to** update the note/priority/emplacement or cancel my ticket while it is still `PENDING`, **so that** if we fix the bug ourselves we free up the queue for other students.
- **Acceptance Criteria:**
  - `PATCH /api/tickets/:id` updates `priority`, `emplacement`, or `note` **only if** `teamId === currentUser.id` AND `status === 'PENDING'`.
  - `DELETE /api/tickets/:id` soft-cancels the ticket (`status: 'CANCELED'`, `canceledAt: now`) **only if** `teamId === currentUser.id` AND `status === 'PENDING'`.
  - If a mentor claimed the ticket moments before the team clicked Edit or Cancel, the server rejects the mutation with `409 Conflict` (`TICKET_NOT_PENDING`) and refreshes the UI to show `TAKEN`.

---

### 4.3 Tech Support Stories (`SUPPORT`)

#### `US-SUP-01` — View Live Chronological FIFO Queue with Priority Badges & Filters
> **As a** Tech Support Mentor, **I want to** view all `PENDING` tickets ordered chronologically from oldest waiting to newest (`createdAt` ascending), with unmistakable `Urgent`, `Medium`, and `Normal` badges and one-tap priority filter pills, **so that** teams are served fairly in arrival order while critical blockers stay visually prominent.
- **Acceptance Criteria:**
  - Default queue view queries `status = 'PENDING'` sorted by `createdAt ASC` (oldest waiting at the very top).
  - Each ticket card clearly displays: `ticketNumber` (`#1042`), live waiting timer (e.g., `14m waiting`), Priority Badge (`URGENT` crimson, `MEDIUM` amber, `NORMAL` emerald), Team Name, Physical `emplacement` in high-visibility bold text, and Problem `note`.
  - Mentor can tap filter pills (`All (FIFO)`, `Urgent Only`, `Medium Only`, `Normal Only`). Within any selected priority filter, ordering remains strictly chronological (`createdAt ASC`).

#### `US-SUP-02` — Atomically Claim (`TAKEN`) a Ticket Without Collisions
> **As a** Tech Support Mentor, **I want to** claim a `PENDING` ticket with a single tap and be guaranteed no other mentor can claim it simultaneously, **so that** two of us never walk to the same table by mistake.
- **Acceptance Criteria:**
  - Tapping **"Claim Ticket"** sends `POST /api/tickets/:id/take`.
  - Backend executes an atomic conditional update (`_id: id, status: 'PENDING'`).
  - **Winner:** Receives `200 OK` with updated `TAKEN` ticket; ticket moves into the mentor's sticky **"My Active Intervention"** banner at the top of their mobile screen.
  - **Concurrent Runner-Up:** Receives `409 Conflict` (`TICKET_ALREADY_TAKEN`) containing `takenBySnapshot.displayName`. The UI immediately rolls back the optimistic state, removes the ticket from `PENDING`, and displays a non-blocking toast: *"Ticket #1042 was just claimed by Alex R."*
  - **Workload Guardrail:** By default (`MAX_TAKEN_PER_SUPPORT=1`), a mentor must finish or release their current `TAKEN` ticket before claiming another, preventing ticket hoarding (`409 MENTOR_WORKLOAD_LIMIT_REACHED`).

#### `US-SUP-03` — Resolve (`FINISHED`) or Release (`PENDING`) a Claimed Ticket
> **As a** Tech Support Mentor, **I want to** mark my claimed ticket `FINISHED` once the team is unblocked—or release it back to `PENDING` if it requires a different specialist (e.g., Rust/DevOps)—**so that** the ticket lifecycle stays accurate and teams needing specialist help do not lose their place in line.
- **Acceptance Criteria:**
  - `POST /api/tickets/:id/finish` transitions `TAKEN` → `FINISHED` (only by the `takenBy` mentor or an `ADMIN`), recording `finishedAt` and an optional `resolutionNote`.
  - `POST /api/tickets/:id/release` transitions `TAKEN` → `PENDING`, clearing `takenBy`, incrementing `releaseCount`, **keeping original `createdAt` unchanged** (so the ticket returns to its rightful FIFO position at the top of the queue), and optionally appending context to the audit log.

---

## 5. Business Rules & Concurrency Invariants

1. **Strict Chronological Fairness (`createdAt ASC`):**
   - `createdAt` is set once by the backend upon `POST /api/tickets` and is **immutable** for the lifetime of the ticket.
   - Editing a pending ticket or releasing a taken ticket back to `PENDING` **never resets `createdAt`**.
2. **State Machine Integrity:**
   - Valid transitions:
     - `PENDING` → `TAKEN` (`SUPPORT`, `ADMIN`)
     - `PENDING` → `CANCELED` (`TEAM` owner, `ADMIN`)
     - `TAKEN` → `FINISHED` (`SUPPORT` owner, `ADMIN`)
     - `TAKEN` → `PENDING` (`SUPPORT` owner via Release, `ADMIN` via Force-Release)
   - Terminal states (`FINISHED`, `CANCELED`) are immutable; no further state transitions are permitted.
3. **Anti-Spam Active Ticket Cap (`TEAM`):**
   - Each `TEAM` can hold at most `MAX_ACTIVE_TICKETS_PER_TEAM` (default: `2`) tickets in `PENDING` or `TAKEN` status simultaneously. Once a ticket transitions to `FINISHED` or `CANCELED`, the slot opens immediately.
4. **Anti-Hoarding Claim Cap (`SUPPORT`):**
   - Each `SUPPORT` user can hold at most `MAX_TAKEN_PER_SUPPORT` (default: `1`) ticket in `TAKEN` status simultaneously, ensuring mentors physically resolve one table before locking another.

---

## 6. Edge Cases & Failure Modes

| Scenario | System Behavior & Mitigation |
| :--- | :--- |
| **Two mentors tap "Claim" within 5ms** | MongoDB document-level write lock serializes `findOneAndUpdate({ _id, status: 'PENDING' })`. First write wins (`200 OK`); second sees `0` matched docs, queries current state, and returns `409 TICKET_ALREADY_TAKEN` with winner's name. |
| **Team clicks "Cancel" or "Edit" right as a mentor taps "Claim"** | Both mutations filter on `{ _id, status: 'PENDING' }`. Whichever reaches MongoDB second fails the `status: 'PENDING'` predicate and receives `409 Conflict`, triggering an immediate UI state refresh. |
| **Mentor claims ticket, then phone dies / mentor leaves venue** | Admin dashboard flags `TAKEN` tickets exceeding `STUCK_TICKET_THRESHOLD_MINUTES` (default `25` mins) with an amber warning badge. Admin clicks **Force Release**, returning the ticket to `PENDING` at its original `createdAt` timestamp. |
| **Mentor arrives at table, discovers problem needs a different stack mentor** | Mentor taps **Release to Queue** (with optional handover reason logged in `ticket_events`), returning the ticket to `PENDING` with `releaseCount + 1` and its original `createdAt` intact. |
| **Admin deactivates an account while user is logged in** | Short access token TTL (`15m`) + `isActive` and `tokenVersion` check on `/api/auth/refresh` (and user cache check in auth middleware) revokes access cleanly and redirects Angular client to `/login`. |
| **Spotty Wi-Fi in basement classrooms** | Angular UI disables action buttons while in-flight (preventing double-POSTs), applies a `10s` HTTP timeout, surfaces clear retry toasts on network loss, and automatically resumes Signal polling when connectivity returns (`online` browser event). |

---

## 7. Non-Functional Requirements (NFRs)

| Category | Requirement |
| :--- | :--- |
| **Performance** | Warm API p95 latency `< 150ms` (`GET /api/tickets/queue`), `< 200ms` (`POST /api/tickets/:id/take`). Cold-start serverless execution `< 1.5s`. Initial Angular gzipped bundle `< 120 KB`. |
| **Scalability** | Supports `150+` concurrent teams and `30+` concurrent roaming Tech Support mentors on Vercel Serverless + MongoDB Atlas without exhausting Atlas connection limits (`maxPoolSize: 5` per warm lambda singleton). |
| **Availability** | `99.9%` uptime target across the 16-hour Nuit de l'Info window; zero maintenance downtime required. |
| **Mobile Usability** | Tech Support views designed **mobile-first (`360px–430px` viewport)** with minimum `48x48px` touch targets for one-handed operation while walking stairs and hallways. |
| **Accessibility** | WCAG 2.1 AA compliant: `>= 4.5:1` text contrast on dark surfaces, status/priority never communicated by color alone (paired with text labels + SVG icons), full keyboard navigation, `aria-live="polite"` queue announcements. |
| **Security** | Closed RBAC, `bcryptjs` (cost 12) password hashing, Zod strict schema validation on all inputs, Helmet security headers, strict Dual-Project CORS origin allowlist, rate-limited `/api/auth/login` endpoint. |
