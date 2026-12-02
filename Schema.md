# Database Schema & Indexing Specification (`Schema.md`)
## Nuit de l'Info 2027 — MongoDB Atlas + Mongoose Data Layer

---

## 1. Data Modeling Philosophy

Following MongoDB + Serverless best practices (`database-architect` & `database-design`):
1. **Single-Collection Read Efficiency (Selective Denormalization):** The Tech Support live queue (`GET /api/tickets/queue`) is polled every `3s` by up to `30+` mentors. By embedding lightweight immutable/semi-static read snapshots (`teamSnapshot` and `takenBySnapshot`) directly inside each `Ticket` document, queue queries execute as **pure single-collection index scans with zero `$lookup` joins**.
2. **ESR Indexing Rule (Equality → Sort → Range):** Every hot query path (`status = 'PENDING'` sorted by `createdAt ASC`, optionally filtered by `priority`) is backed by an exact compound B-tree index matching Equality predicates first and Sort keys second—eliminating in-memory `SORT` stages in MongoDB.
3. **Document-Level Atomic Locking:** MongoDB guarantees ACID atomicity at the single-document level. All ticket claiming, releasing, finishing, editing, and canceling operations execute as conditional `findOneAndUpdate` calls with state predicates (`status: 'PENDING'` or `status: 'TAKEN'`), making race-condition collisions mathematically impossible without multi-document transactions.
4. **Immutable FIFO Timestamp (`createdAt`):** Once created, `ticket.createdAt` is never mutated—even if a ticket is edited while pending or released by a mentor back to `PENDING`.
5. **Bounded Document Growth:** Audit history is stored in a separate append-only `ticket_events` collection rather than an unbounded embedded array inside `tickets`.

---

## 2. Entity-Relationship Diagram (Mermaid `erDiagram`)

```mermaid
erDiagram
    USERS ||--o{ TICKETS : "submits (as TEAM via teamId)"
    USERS ||--o{ TICKETS : "claims (as SUPPORT via takenBy)"
    USERS ||--o{ USERS : "provisions (as ADMIN via createdBy)"
    TICKETS ||--o{ TICKET_EVENTS : "records lifecycle in"
    USERS ||--o{ TICKET_EVENTS : "triggers (actorId)"

    USERS {
        ObjectId _id PK
        string username UK "Lowercase unique login handle"
        string displayName "Visible team or mentor name"
        string passwordHash "bcryptjs hash (cost 12, select false)"
        string role "ENUM: ADMIN | SUPPORT | TEAM"
        boolean isActive "Account enabled flag"
        object teamProfile "Nullable: teamCode, defaultEmplacement"
        object supportProfile "Nullable: specialties[]"
        int tokenVersion "Incremented to revoke refresh tokens"
        date lastLoginAt "Nullable timestamp"
        ObjectId createdBy FK "Admin who provisioned user"
        date createdAt "Auto timestamp"
        date updatedAt "Auto timestamp"
    }

    TICKETS {
        ObjectId _id PK
        int ticketNumber UK "Sequential human ID (#1001+)"
        ObjectId teamId FK "Ref USERS (_id)"
        object teamSnapshot "username, displayName, teamCode"
        string priority "ENUM: URGENT | MEDIUM | NORMAL"
        string status "ENUM: PENDING | TAKEN | FINISHED | CANCELED"
        string emplacement "Physical room/floor/table location"
        string note "Technical blocker description"
        ObjectId takenBy FK "Nullable Ref USERS (_id)"
        object takenBySnapshot "Nullable: _id, displayName"
        string resolutionNote "Nullable closing summary"
        int releaseCount "Times returned from TAKEN to PENDING"
        date createdAt "Immutable FIFO queue sort key"
        date updatedAt "Watermark for ETag polling"
        date takenAt "Nullable claim timestamp"
        date finishedAt "Nullable completion timestamp"
        date canceledAt "Nullable team/admin cancel timestamp"
    }

    TICKET_EVENTS {
        ObjectId _id PK
        ObjectId ticketId FK "Ref TICKETS (_id)"
        ObjectId actorId FK "Ref USERS (_id)"
        string actorRole "ENUM: ADMIN | SUPPORT | TEAM"
        string action "CREATED | UPDATED | TAKEN | RELEASED | FINISHED | CANCELED | ADMIN_FORCE_RELEASED"
        string fromStatus "Nullable prior TicketStatus"
        string toStatus "Resulting TicketStatus"
        object metadata "Optional reason or diff summary"
        date createdAt "Immutable audit timestamp"
    }

    COUNTERS {
        string _id PK "Sequence name e.g. ticketNumber"
        int seq "Current monotonic integer"
    }
```

---

## 3. Canonical Enumerations

All layers (Mongoose schemas, Zod validators, API JSON contracts, and Angular TypeScript types) share these exact uppercase string enums:

| Enum Name | Exact Allowed Values | Notes |
| :--- | :--- | :--- |
| **`UserRole`** | `'ADMIN' \| 'SUPPORT' \| 'TEAM'` | Closed RBAC roles; immutable after creation. |
| **`TicketPriority`** | `'URGENT' \| 'MEDIUM' \| 'NORMAL'` | Visualized as `Urgent`, `Medium`, `Normal` badges. |
| **`TicketStatus`** | `'PENDING' \| 'TAKEN' \| 'FINISHED' \| 'CANCELED'` | Core workflow: `PENDING → TAKEN → FINISHED`. `CANCELED` is the soft-cancel terminal state from `PENDING`. |
| **`TicketEventAction`** | `'CREATED' \| 'UPDATED' \| 'TAKEN' \| 'RELEASED' \| 'FINISHED' \| 'CANCELED' \| 'ADMIN_FORCE_RELEASED'` | Append-only audit trail actions. |

---

## 4. Collection Specifications

### 4.1 `users` Collection (`User` Model)

| Field | Mongoose / BSON Type | Req? | Default | Validation / Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | Auto | PK | Unique user identifier |
| `username` | `String` | Yes | — | `unique`, `lowercase`, `trim`, `/^[a-z0-9_-]{3,32}$/` | Login handle provisioned by Admin (e.g., `team-cyberowls`, `mentor-sarah`) |
| `displayName` | `String` | Yes | — | `trim`, `minlength: 2`, `maxlength: 80` | Human-friendly name shown on cards & headers |
| `passwordHash` | `String` | Yes | — | `select: false` | `bcryptjs` hash (`12` rounds); never serialized in queries by default |
| `role` | `String` | Yes | — | `enum: ['ADMIN', 'SUPPORT', 'TEAM']` | Role determining portal and API permissions |
| `isActive` | `Boolean` | Yes | `true` | — | If `false`, blocks login and token refresh immediately |
| `teamProfile` | `Subdocument \| null` | Cond. | `null` | Populated when `role === 'TEAM'` | `{ teamCode?: string (max 20), defaultEmplacement?: string (max 120) }` |
| `supportProfile` | `Subdocument \| null` | Cond. | `null` | Populated when `role === 'SUPPORT'` | `{ specialties: string[] (max 8 items, max 30 chars each) }` |
| `tokenVersion` | `Number` | Yes | `0` | Integer `>= 0` | Incremented on password change or account deactivation |
| `lastLoginAt` | `Date \| null` | No | `null` | — | Updated asynchronously on successful login |
| `createdBy` | `ObjectId \| null` | No | `null` | `ref: 'User'` | `ADMIN` user who provisioned the account (`null` for CLI-seeded initial admin) |
| `createdAt` | `Date` | Auto | `now` | Immutable | Mongoose timestamp |
| `updatedAt` | `Date` | Auto | `now` | Auto-updated | Mongoose timestamp |

#### Example `TEAM` Document in `users`
```json
{
  "_id": "674df100a1b2c3d4e5f60101",
  "username": "team-42-cyberowls",
  "displayName": "Team 42 — CyberOwls",
  "role": "TEAM",
  "isActive": true,
  "teamProfile": {
    "teamCode": "T-042",
    "defaultEmplacement": "Building B · Floor 2 · Room B204 · Table 14"
  },
  "supportProfile": null,
  "tokenVersion": 0,
  "lastLoginAt": "2027-12-03T18:12:04.110Z",
  "createdBy": "674df100a1b2c3d4e5f60001",
  "createdAt": "2027-12-03T15:30:00.000Z",
  "updatedAt": "2027-12-03T18:12:04.110Z"
}
```

---

### 4.2 `tickets` Collection (`Ticket` Model)

| Field | Mongoose / BSON Type | Req? | Default | Validation / Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | Auto | PK | Unique MongoDB ticket ID |
| `ticketNumber` | `Number` | Yes | — | `unique`, `>= 1001` | Sequential number generated via atomic `counters` `$inc` (`#1001`, `#1002`...) |
| `teamId` | `ObjectId` | Yes | — | `ref: 'User'`, immutable | Owning team's `_id` |
| `teamSnapshot` | `Subdocument` | Yes | — | `{ username, displayName, teamCode }` | Denormalized read snapshot avoiding `$lookup` on queue polls |
| `priority` | `String` | Yes | `'NORMAL'` | `enum: ['URGENT', 'MEDIUM', 'NORMAL']` | Visual urgency tier chosen by the team |
| `status` | `String` | Yes | `'PENDING'` | `enum: ['PENDING', 'TAKEN', 'FINISHED', 'CANCELED']` | Lifecycle state |
| `emplacement` | `String` | Yes | — | `trim`, `minlength: 3`, `maxlength: 120` | Exact physical venue location (Building, Floor, Room, Desk/Table) |
| `note` | `String` | Yes | — | `trim`, `minlength: 10`, `maxlength: 1000` | Description of technical problem, framework, and error |
| `takenBy` | `ObjectId \| null` | No | `null` | `ref: 'User'` | Tech Support mentor currently holding or having resolved the ticket |
| `takenBySnapshot` | `Subdocument \| null` | No | `null` | `{ _id: ObjectId, displayName: string }` | Mentor badge displayed immediately to Teams & other Mentors |
| `resolutionNote` | `String \| null` | No | `null` | `trim`, `maxlength: 500` | Optional closing note when marking `FINISHED` |
| `releaseCount` | `Number` | Yes | `0` | Integer `>= 0` | Number of times ticket was released back to `PENDING` |
| `createdAt` | `Date` | Auto | `now` | **`immutable: true`** | **Canonical chronological FIFO ordering timestamp** |
| `updatedAt` | `Date` | Auto | `now` | Auto-updated | Drives ETag watermark generation |
| `takenAt` | `Date \| null` | No | `null` | — | Timestamp of most recent `PENDING → TAKEN` claim |
| `finishedAt` | `Date \| null` | No | `null` | — | Timestamp of `TAKEN → FINISHED` completion |
| `canceledAt` | `Date \| null` | No | `null` | — | Timestamp of `PENDING → CANCELED` withdrawal |

#### Example `TAKEN` Document in `tickets`
```json
{
  "_id": "674df880a1b2c3d4e5f60999",
  "ticketNumber": 1042,
  "teamId": "674df100a1b2c3d4e5f60101",
  "teamSnapshot": {
    "username": "team-42-cyberowls",
    "displayName": "Team 42 — CyberOwls",
    "teamCode": "T-042"
  },
  "priority": "URGENT",
  "status": "TAKEN",
  "emplacement": "Building B · Floor 2 · Room B204 · Table 14",
  "note": "Vercel serverless deployment failing with MongooseServerSelectionError on cold start despite Atlas URI set.",
  "takenBy": "674df100a1b2c3d4e5f60055",
  "takenBySnapshot": {
    "_id": "674df100a1b2c3d4e5f60055",
    "displayName": "Sarah M. (Backend/Cloud)"
  },
  "resolutionNote": null,
  "releaseCount": 0,
  "createdAt": "2027-12-03T23:14:10.250Z",
  "updatedAt": "2027-12-03T23:16:02.800Z",
  "takenAt": "2027-12-03T23:16:02.800Z",
  "finishedAt": null,
  "canceledAt": null
}
```

---

### 4.3 `ticket_events` Collection (`TicketEvent` Model — Audit Trail)

| Field | Mongoose / BSON Type | Req? | Description |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Auto | Event ID |
| `ticketId` | `ObjectId` | Yes | Reference to `tickets._id` |
| `actorId` | `ObjectId` | Yes | Reference to `users._id` who performed the action |
| `actorRole` | `String` | Yes | `'ADMIN' \| 'SUPPORT' \| 'TEAM'` |
| `action` | `String` | Yes | `'CREATED' \| 'UPDATED' \| 'TAKEN' \| 'RELEASED' \| 'FINISHED' \| 'CANCELED' \| 'ADMIN_FORCE_RELEASED'` |
| `fromStatus` | `String \| null` | No | Prior status (`null` on `'CREATED'`) |
| `toStatus` | `String` | Yes | New status |
| `metadata` | `Mixed / Object` | No | Optional context (`{ reason?: string, updatedFields?: string[] }`) |
| `createdAt` | `Date` | Auto | Immutable event timestamp (`updatedAt: false`) |

---

### 4.4 `counters` Collection (`Counter` Model) & `auth_attempts` Collection (Rate Limit)

1. **`counters`:** `{ _id: 'ticketNumber', seq: 1000 }` — Atomically incremented on ticket creation via `findOneAndUpdate({ _id: 'ticketNumber' }, { $inc: { seq: 1 } }, { upsert: true, new: true })`.
2. **`auth_attempts`:** `{ _id, key: '<ip>:<username>', count: Number, expiresAt: Date }` — Backed by a MongoDB TTL index (`{ expiresAt: 1 }, { expireAfterSeconds: 0 }`) to enforce serverless-safe login rate limiting across cold/warm instances without external Redis.

---

## 5. MongoDB Index Strategy

| Collection | Index Name | Key Specification | Options | Query Pattern Covered & ESR Justification |
| :--- | :--- | :--- | :--- | :--- |
| `tickets` | `idx_queue_fifo` | `{ status: 1, createdAt: 1 }` | — | **Primary Tech Support Queue:** `status = 'PENDING'` (Equality) sorted chronologically `createdAt: 1` ascending (Sort). Zero in-memory sort! |
| `tickets` | `idx_queue_priority_fifo` | `{ status: 1, priority: 1, createdAt: 1 }` | — | **Priority-Filtered Queue:** `status = 'PENDING' AND priority = 'URGENT'` (Equality) sorted `createdAt: 1` ascending (Sort). |
| `tickets` | `idx_team_tickets` | `{ teamId: 1, status: 1, createdAt: -1 }` | — | **Team Portal & Cap Check:** Fetches team's own tickets and counts active (`status in ['PENDING', 'TAKEN']`) tickets in `< 2ms`. |
| `tickets` | `idx_support_workload` | `{ takenBy: 1, status: 1, takenAt: -1 }` | — | **Mentor Active Intervention:** Finds mentor's currently `TAKEN` ticket and enforces `MAX_TAKEN_PER_SUPPORT` cap. |
| `tickets` | `idx_stuck_tickets` | `{ status: 1, takenAt: 1 }` | — | **Admin Stuck-Ticket Monitor:** Finds `status = 'TAKEN'` where `takenAt < threshold`. |
| `tickets` | `idx_ticket_number_uk` | `{ ticketNumber: 1 }` | `unique: true` | Direct lookup by `#1042` human ticket number. |
| `users` | `idx_users_username_uk` | `{ username: 1 }` | `unique: true` | Fast login lookup and duplicate username prevention. |
| `users` | `idx_users_role_active` | `{ role: 1, isActive: 1, createdAt: -1 }` | — | Admin user directory filtering by role and active status. |
| `ticket_events` | `idx_events_ticket_time` | `{ ticketId: 1, createdAt: 1 }` | — | Chronological audit timeline per ticket. |
| `auth_attempts` | `idx_auth_ttl` | `{ expiresAt: 1 }` | `expireAfterSeconds: 0` | Automatic background purge of expired login rate-limit windows. |

---

## 6. Atomic Concurrency Query Patterns (No Race Conditions)

### 6.1 Atomic Ticket Claim (`PENDING` → `TAKEN`)
Two Tech Support mentors clicking **"Claim"** at the exact same millisecond execute the following conceptual query logic inside `TicketsService`:

1. **Workload Guard Check:** Count `{ takenBy: mentorId, status: 'TAKEN' }`. If `>= MAX_TAKEN_PER_SUPPORT` (default `1`), reject with `409 MENTOR_WORKLOAD_LIMIT_REACHED`.
2. **Single-Roundtrip Conditional Lock:**
   - **Filter Predicate:** `{ _id: ticketId, status: 'PENDING' }`
   - **Atomic Update:**
     ```json
     {
       "$set": {
         "status": "TAKEN",
         "takenBy": "<mentorObjectId>",
         "takenBySnapshot": {
           "_id": "<mentorObjectId>",
           "displayName": "Sarah M. (Backend/Cloud)"
         },
         "takenAt": "<serverNowISO>"
       }
     }
     ```
   - **Options:** `{ new: true }`
3. **Deterministic Conflict Discrimination:**
   - If the returned document is **non-null**: The mentor won the lock! Append `TAKEN` to `ticket_events` and return `200 OK`.
   - If the returned document is **`null`**: Read `Ticket.findById(ticketId).lean()` once to return an exact diagnostic error:
     - Not found → `404 TICKET_NOT_FOUND`
     - `status === 'TAKEN'` → `409 TICKET_ALREADY_TAKEN` (includes `takenBySnapshot` so the runner-up mentor's UI displays who claimed it)
     - `status === 'CANCELED'` → `409 TICKET_CANCELED_BY_TEAM`
     - `status === 'FINISHED'` → `409 TICKET_ALREADY_FINISHED`

### 6.2 Atomic Release (`TAKEN` → `PENDING`) Preserving FIFO Position
- **Filter Predicate (Mentor):** `{ _id: ticketId, status: 'TAKEN', takenBy: mentorId }` (Admin Force-Release omits `takenBy`).
- **Atomic Update:**
  ```json
  {
    "$set": {
      "status": "PENDING",
      "takenBy": null,
      "takenBySnapshot": null,
      "takenAt": null
    },
    "$inc": {
      "releaseCount": 1
    }
  }
  ```
- **Crucial Invariant:** `createdAt` is untouched, so a ticket waiting since `01:10 AM` that gets released at `01:18 AM` returns straight to its `01:10 AM` slot at the head of the chronological FIFO queue.

### 6.3 Atomic Team Update or Cancel (`PENDING` Guard)
- **Filter Predicate:** `{ _id: ticketId, teamId: currentTeamId, status: 'PENDING' }`
- Prevents a team from overwriting or canceling a ticket that a mentor has already claimed and started walking toward (`409 TICKET_NOT_PENDING`).
