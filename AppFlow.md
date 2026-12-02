# Application Flow & State Machines (`AppFlow.md`)
## Nuit de l'Info 2027 — Angular Routing, Role Journeys & Lifecycle Transitions

---

## 1. Angular Route Tree & Guard Matrix

All feature routes use Angular v20+ lazy-loaded standalone components (`loadComponent` / `loadChildren`) protected by functional `CanActivateFn` guards.

| URL Path | Component (Standalone) | Functional Guards | Allowed Roles | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `/` | *(Redirect)* | `roleRedirectGuard` | Any | Redirects authenticated users to their role home (`/admin`, `/support`, `/team`) or `/login` |
| `/login` | `LoginPageComponent` | `guestGuard` | Unauthenticated | Credential sign-in; redirects already-logged-in users to their role portal |
| `/admin` | `AdminShellComponent` | `authGuard`, `roleGuard(['ADMIN'])` | `ADMIN` | Admin layout shell with top telemetry bar & sub-navigation |
| `/admin/overview` | `AdminOverviewPageComponent` | Inherited (`ADMIN`) | `ADMIN` | Live KPI cards, stuck-ticket alert banner, mentor utilization |
| `/admin/users` | `AdminUsersPageComponent` | Inherited (`ADMIN`) | `ADMIN` | Provision, edit, deactivate/activate `TEAM` & `SUPPORT` accounts; reset passwords |
| `/admin/tickets` | `AdminTicketsPageComponent` | Inherited (`ADMIN`) | `ADMIN` | Global ticket inspector across all statuses with force-release & cancel controls |
| `/support` | `SupportShellComponent` | `authGuard`, `roleGuard(['SUPPORT', 'ADMIN'])` | `SUPPORT`, `ADMIN` | Mobile-first Tech Support operations shell |
| `/support/queue` | `SupportQueuePageComponent` | Inherited (`SUPPORT`, `ADMIN`) | `SUPPORT`, `ADMIN` | Sticky active intervention card + Live FIFO (`createdAt ASC`) queue & priority filters |
| `/support/resolved` | `SupportResolvedPageComponent` | Inherited (`SUPPORT`, `ADMIN`) | `SUPPORT`, `ADMIN` | Mentor's recently completed (`FINISHED`) interventions during the night |
| `/team` | `TeamShellComponent` | `authGuard`, `roleGuard(['TEAM'])` | `TEAM` | Competing Team portal shell |
| `/team/dashboard` | `TeamDashboardPageComponent` | Inherited (`TEAM`) | `TEAM` | Submit ticket form + Live status tracker (`PENDING` → `TAKEN` → `FINISHED`) + History |
| `/**` | *(Wildcard Redirect)* | — | Any | Redirects unknown paths to `/` |

### 1.1 Deterministic Role Home Redirect Table
| Authenticated `user.role` | Default Landing Route | Unauthorized Cross-Route Attempt Behavior |
| :--- | :--- | :--- |
| **`ADMIN`** | `/admin/overview` | Allowed on `/admin/**` and `/support/**`; redirected to `/admin/overview` if visiting `/team/**` |
| **`SUPPORT`** | `/support/queue` | Redirected to `/support/queue` + toast `"Access restricted to Administrators"` if visiting `/admin/**` |
| **`TEAM`** | `/team/dashboard` | Redirected to `/team/dashboard` if visiting `/support/**` or `/admin/**` |
| **Unauthenticated** | `/login` | Redirected to `/login?returnUrl=<attempted-path>` (honored only if role permits after login) |

---

## 2. Navigation & Authorization Flowchart

```mermaid
flowchart TD
    Start(["User Opens App URL"]) --> Restore["AuthStore Bootstrap: Check Memory / Refresh Session"]
    Restore --> IsAuth{"Authenticated & isActive?"}

    IsAuth -->|"No"| LoginScreen["/login — LoginPageComponent"]
    LoginScreen --> SubmitCreds["POST /api/auth/login (username + password)"]
    SubmitCreds --> LoginValid{"200 OK?"}
    LoginValid -->|"401 / 403 / 429"| LoginErr["Inline Error Banner (Invalid Credentials / Disabled / Rate Limit)"]
    LoginErr --> LoginScreen
    LoginValid -->|"Yes"| RoleSwitch{"Inspect user.role"}

    IsAuth -->|"Yes"| RoleSwitch

    RoleSwitch -->|"ADMIN"| AdminHome["/admin/overview — Global KPIs & Stuck Ticket Alerts"]
    RoleSwitch -->|"SUPPORT"| SupportHome["/support/queue — Mobile Live FIFO Queue"]
    RoleSwitch -->|"TEAM"| TeamHome["/team/dashboard — Ticket Reservation & Live Tracker"]

    AdminHome --> AdminUsers["/admin/users — Provision TEAM & SUPPORT Accounts"]
    AdminHome --> AdminTickets["/admin/tickets — Global Queue & Force-Release"]
    AdminHome --> SupportHome

    SupportHome --> ClaimFlow["Tap Claim -> POST /api/tickets/:id/take"]
    ClaimFlow --> ClaimResult{"200 OK or 409 Conflict?"}
    ClaimResult -->|"200 OK"| ActiveBanner["Pinned Active Intervention Card (Walk to Emplacement)"]
    ClaimResult -->|"409 Conflict"| RollbackToast["Optimistic Rollback + Toast: Claimed by Other Mentor"]
    RollbackToast --> SupportHome
    ActiveBanner --> FinishOrRelease{"Mentor Action at Table"}
    FinishOrRelease -->|"POST /finish"| SupportResolved["/support/resolved — Ticket Marked FINISHED"]
    FinishOrRelease -->|"POST /release"| SupportHome

    TeamHome --> CreateTicket["Submit Form (Priority + Emplacement + Note)"]
    CreateTicket --> PendingCard["Live Active Card: PENDING (Shows FIFO Queue Position)"]
    PendingCard --> TeamMutate{"Team Solved It Early?"}
    TeamMutate -->|"Edit (PATCH)"| PendingCard
    TeamMutate -->|"Cancel (DELETE)"| TeamHistory["History List (Status: CANCELED)"]
    PendingCard -->|"Mentor Claims"| TakenCard["Live Active Card: TAKEN (Shows Mentor Display Name)"]
    TakenCard -->|"Mentor Finishes"| TeamHistoryDone["History List (Status: FINISHED)"]
```

---

## 3. Ticket Lifecycle State Machine (`stateDiagram-v2`)

Every ticket follows a strict, server-enforced state machine backed by MongoDB conditional predicates:

```mermaid
stateDiagram-v2
    [*] --> PENDING : TEAM submits POST /api/tickets (createdAt locked)

    state PENDING {
        [*] --> WaitingInFIFO
        WaitingInFIFO --> WaitingInFIFO : TEAM edits note / priority / emplacement (PATCH)
    }

    PENDING --> TAKEN : SUPPORT or ADMIN claims (POST /api/tickets/:id/take)
    PENDING --> CANCELED : TEAM owner or ADMIN cancels (DELETE /api/tickets/:id)

    TAKEN --> PENDING : SUPPORT releases (POST /release) [createdAt preserved, releaseCount++]
    TAKEN --> PENDING : ADMIN force-releases stuck ticket (POST /force-release) [createdAt preserved]
    TAKEN --> FINISHED : SUPPORT assignee or ADMIN completes (POST /api/tickets/:id/finish)

    FINISHED --> [*]
    CANCELED --> [*]
```

### 3.1 State Transition Guard Summary
| From State | To State | Trigger Endpoint | Required Guard Conditions | Timestamp Updated |
| :--- | :--- | :--- | :--- | :--- |
| *(None)* | `PENDING` | `POST /api/tickets` | `role === 'TEAM'` AND team's active (`PENDING` + `TAKEN`) count `< 2` | `createdAt = now` |
| `PENDING` | `PENDING` | `PATCH /api/tickets/:id` | `teamId === user.sub` AND `status === 'PENDING'` | `updatedAt = now` (`createdAt` unchanged) |
| `PENDING` | `CANCELED` | `DELETE /api/tickets/:id` | (`teamId === user.sub` OR `role === 'ADMIN'`) AND `status === 'PENDING'` | `canceledAt = now` |
| `PENDING` | `TAKEN` | `POST /api/tickets/:id/take` | `role in ['SUPPORT','ADMIN']`, mentor active `TAKEN` count `< 1`, `status === 'PENDING'` | `takenAt = now` |
| `TAKEN` | `PENDING` | `POST /api/tickets/:id/release` | (`takenBy === user.sub` OR `role === 'ADMIN'`) AND `status === 'TAKEN'` | `takenAt = null` (`createdAt` unchanged) |
| `TAKEN` | `PENDING` | `POST /api/admin/tickets/:id/force-release` | `role === 'ADMIN'` AND `status === 'TAKEN'` | `takenAt = null` (`createdAt` unchanged) |
| `TAKEN` | `FINISHED` | `POST /api/tickets/:id/finish` | (`takenBy === user.sub` OR `role === 'ADMIN'`) AND `status === 'TAKEN'` | `finishedAt = now` |

---

## 4. Step-by-Step User Journeys

### 4.1 Journey A — Admin Pre-Event & Live Operations (`ADMIN`)
1. **Sign In:** Organizer logs into `/login` using initial seeded `ADMIN` credentials and lands on `/admin/overview`.
2. **Account Provisioning (`/admin/users`):**
   - Clicks **"New Account"**, selects role `TEAM` or `SUPPORT`.
   - For a **Team**: enters `username` (`team-12`), `displayName` (`Team 12 — NightCoders`), temporary `password`, `teamCode` (`T-012`), and `defaultEmplacement` (`Bâtiment A · Salle A104 · Table 07`).
   - For **Tech Support**: enters `username` (`mentor-amine`), `displayName` (`Amine K.`), temporary `password`, and `specialties` (`["Angular", "TypeScript", "CSS"]`).
   - Clicks **"Copy Credentials Card"** to hand/distribute login credentials to the team or mentor.
3. **Overnight Supervision (`/admin/overview`):**
   - Watches real-time pending queue count, average wait time, and mentor availability every `10s`.
   - At `03:40 AM`, a warning banner flags Ticket `#1029` as `TAKEN` for `40 minutes`. Admin verifies the mentor stepped out, clicks **"Force Release to Queue"**, enters a brief reason, and Ticket `#1029` immediately re-enters the top of the `PENDING` FIFO queue at its original `createdAt` timestamp.

---

### 4.2 Journey B — Competing Team Requesting Help (`TEAM`)
1. **Sign In:** Team logs into `/login` on their laptop and lands on `/team/dashboard`.
2. **Submit Ticket:**
   - Sees `emplacement` already pre-populated with `"Bâtiment A · Salle A104 · Table 07"` (editable if a teammate is working from another area).
   - Selects Priority pill: **`Urgent`**, **`Medium`**, or **`Normal`** (defaults to `Normal` with clear helper text describing when to use `Urgent`, e.g., production/deployment down or total team blocker).
   - Enters `note`: *"CORS preflight failing between Vercel frontend preview and Express API when sending Authorization header."*
   - Clicks **"Reserve Tech Support"**. Button disables with inline spinner until `201 Created` returns (`< 200ms`).
3. **Live Tracking (`PENDING` → `TAKEN` → `FINISHED`):**
   - Active Ticket Card appears immediately showing **`#1045 · PENDING`**, live elapsed timer (`00:12`), and **`Queue Position: #3 in line`**.
   - While still `PENDING`, **Edit Details** and **Cancel Ticket** buttons remain enabled.
   - When Mentor Amine claims `#1045`, the next `5s` poll updates the card with a subtle cyan/indigo highlight: **`TAKEN — Amine K. is heading to Bâtiment A · Salle A104 · Table 07`**; Edit/Cancel buttons lock automatically.
   - Once Amine resolves the CORS config at their desk and taps **Finish**, the card transitions to **`FINISHED`** and moves smoothly into **"Resolved Tonight"**.

---

### 4.3 Journey C — Tech Support Roaming Venue Dispatch (`SUPPORT`)
1. **Mobile Sign In:** Mentor opens the Vercel web app on their smartphone, logs in, and lands on `/support/queue`.
2. **FIFO Triage & Filtering:**
   - Sees incoming `PENDING` tickets ordered **strictly oldest-waiting first (`createdAt ASC`)**: e.g., `#1038 (Waiting 18m · Normal)`, `#1040 (Waiting 12m · Urgent)`, `#1045 (Waiting 2m · Medium)`.
   - Taps **`All (11)`** (default FIFO) or taps **`Urgent (2)`** during a midnight crisis spike to filter only `URGENT` tickets (still ordered oldest-urgent first).
3. **Zero-Collision Claim:**
   - Taps **"Claim Ticket #1038"** (`48px` full-width button).
   - `QueueStore` marks `claimingTicketId = '674df...880'` and optimistically promotes the card.
   - **If `200 OK`:** Ticket pins into the sticky top **"Active Intervention"** drawer with extra-large `emplacement` text (`Room A002 · Table 04`) so the mentor can glance at their screen while walking stairs. Remaining queue `"Claim"` buttons show a subtle helper state (*"Finish or release #1038 to claim next"*).
   - **If `409 Conflict` (`TICKET_ALREADY_TAKEN`):** Optimistic state immediately reverts, `#1038` disappears from `PENDING`, and an amber toast announces who claimed it—allowing the mentor to tap `#1040` within 1 second without wasted footsteps.
4. **On-Site Resolution or Specialist Handover:**
   - Arrives at `Table 04`, helps the students fix their Signal computed logic, optionally types a quick `resolutionNote`, and taps **"Mark Finished"**.
   - Sticky drawer clears and the mentor is immediately ready to claim the next oldest ticket in line.
