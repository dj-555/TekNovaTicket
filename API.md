# REST API Contract (`API.md`)
## Nuit de l'Info 2027 — Backend Service Interface Specification

---

## 1. Transport, Base URLs & Cross-Origin Headers

### 1.1 Environment Base URLs (Dual-Project Vercel Setup)
| Environment | Frontend Origin (`nuit2027-support-web`) | Backend API Base URL (`nuit2027-support-api`) |
| :--- | :--- | :--- |
| **Development** | `http://localhost:4200` | `http://localhost:3000/api` |
| **Preview (PRs)** | `https://nuit2027-support-web-git-<branch>-<org>.vercel.app` | `https://nuit2027-support-api-git-<branch>-<org>.vercel.app/api` |
| **Production** | `https://support.nuitdelinfo2027.fr` *(or `.vercel.app`)* | `https://api-support.nuitdelinfo2027.fr/api` *(or `.vercel.app/api`)* |

### 1.2 Request & Conditional Polling Headers
| Header | Direction | Required? | Purpose |
| :--- | :---: | :---: | :--- |
| `Authorization` | Request | Protected routes | `Bearer <accessToken>` (15-minute signed JWT) |
| `Content-Type` | Request | `POST` / `PATCH` | `application/json; charset=utf-8` |
| `If-None-Match` | Request | Optional (`GET`) | Sends cached Weak `ETag` (`W/"..."`); returns `304 Not Modified` when unchanged |
| `ETag` | Response | Queue & list `GET` | Weak watermark tag exposed via `Access-Control-Expose-Headers: ETag` |
| `X-Request-Id` | Both | Auto-generated | Correlation UUID echoed in responses and error envelopes for Vercel log tracing |

---

## 2. Standard JSON Envelopes & Error Codes

### 2.1 Success Envelope (`200 OK`, `201 Created`)
```json
{
  "success": true,
  "data": {},
  "meta": {
    "timestamp": "2027-12-03T23:20:00.000Z",
    "requestId": "req_9f82c1a4e7b0"
  }
}
```

### 2.2 Error Envelope (`4xx`, `5xx`)
Internal stack traces and raw Mongoose errors are **never** leaked to clients.
```json
{
  "success": false,
  "error": {
    "code": "TICKET_ALREADY_TAKEN",
    "message": "Ticket #1042 has already been claimed by Sarah M. (Backend/Cloud).",
    "details": {
      "ticketId": "674df880a1b2c3d4e5f60999",
      "currentStatus": "TAKEN",
      "takenBy": {
        "_id": "674df100a1b2c3d4e5f60055",
        "displayName": "Sarah M. (Backend/Cloud)"
      }
    },
    "requestId": "req_4b19d820f311"
  }
}
```

### 2.3 Canonical Error Code Catalog
| HTTP Status | `error.code` | Trigger Condition |
| :---: | :--- | :--- |
| `400` | `MALFORMED_JSON` | Invalid JSON request body or malformed MongoDB `ObjectId` parameter |
| `401` | `INVALID_CREDENTIALS` | Wrong username or password on `/api/auth/login` |
| `401` | `TOKEN_EXPIRED` | Access JWT expired (triggers Angular interceptor silent refresh) |
| `401` | `UNAUTHORIZED` | Missing or invalid Bearer/Refresh token, or revoked `tokenVersion` |
| `403` | `ACCOUNT_DISABLED` | User `isActive === false` |
| `403` | `FORBIDDEN_ROLE` | Authenticated user's role is not permitted on this endpoint |
| `403` | `NOT_TICKET_OWNER` | Team trying to mutate another team's ticket, or Mentor releasing/finishing another mentor's ticket |
| `404` | `RESOURCE_NOT_FOUND` | Requested User or Ticket `_id` does not exist |
| `409` | `USERNAME_ALREADY_EXISTS` | Admin creating a user with an existing `username` |
| `409` | `ACTIVE_TICKET_LIMIT_REACHED` | Team already holds `MAX_ACTIVE_TICKETS_PER_TEAM` (`2`) open (`PENDING` + `TAKEN`) tickets |
| `409` | `TICKET_ALREADY_TAKEN` | Concurrent claim lost race; ticket was already claimed by another mentor |
| `409` | `TICKET_NOT_PENDING` | Team tried to edit/cancel a ticket already `TAKEN`, `FINISHED`, or `CANCELED` |
| `409` | `TICKET_NOT_TAKEN` | Mentor tried to release or finish a ticket not currently in `TAKEN` state |
| `409` | `MENTOR_WORKLOAD_LIMIT_REACHED` | Mentor already holds `MAX_TAKEN_PER_SUPPORT` (`1`) active `TAKEN` ticket |
| `422` | `VALIDATION_ERROR` | Zod schema validation failed (`details.fieldErrors` contains per-field messages) |
| `429` | `RATE_LIMIT_EXCEEDED` | Too many login attempts (`Retry-After` header included) |
| `500` | `INTERNAL_SERVER_ERROR` | Unexpected server or database fault |

---

## 3. Complete Endpoint Summary Matrix

| Domain | Method | Endpoint Path | Allowed Roles | Description |
| :--- | :---: | :--- | :--- | :--- |
| **System** | `GET` | `/api/health` | Public | Liveness & MongoDB connection pool readiness probe |
| **Auth** | `POST` | `/api/auth/login` | Public (Rate-limited) | Authenticate credentials; issue Access + Refresh tokens |
| **Auth** | `POST` | `/api/auth/refresh` | Public (Valid Refresh Token) | Rotate Refresh Token & mint new 15m Access Token |
| **Auth** | `POST` | `/api/auth/logout` | `ADMIN`, `SUPPORT`, `TEAM` | Invalidate current session (`tokenVersion++`) |
| **Auth** | `GET` | `/api/auth/me` | `ADMIN`, `SUPPORT`, `TEAM` | Fetch current user profile, role & capabilities |
| **Admin** | `GET` | `/api/admin/users` | `ADMIN` | List/filter provisioned accounts (`role`, `isActive`, `q`) |
| **Admin** | `POST` | `/api/admin/users` | `ADMIN` | Provision new `TEAM`, `SUPPORT`, or `ADMIN` account |
| **Admin** | `GET` | `/api/admin/users/:id` | `ADMIN` | Inspect single account details |
| **Admin** | `PATCH` | `/api/admin/users/:id` | `ADMIN` | Update profile, toggle `isActive`, or reset `password` |
| **Admin** | `GET` | `/api/admin/stats` | `ADMIN` | Global KPI metrics, wait times, mentor load & stuck tickets |
| **Admin** | `GET` | `/api/admin/tickets` | `ADMIN` | Paginated global ticket list across all statuses & teams |
| **Admin** | `POST` | `/api/admin/tickets/:id/force-release` | `ADMIN` | Return stuck `TAKEN` ticket to `PENDING` (keeps `createdAt`) |
| **Tickets** | `POST` | `/api/tickets` | `TEAM` | Submit a new support ticket (`priority`, `emplacement`, `note`) |
| **Tickets** | `GET` | `/api/tickets` | `TEAM` | List authenticated team's own tickets + live queue positions |
| **Tickets** | `GET` | `/api/tickets/queue` | `SUPPORT`, `ADMIN` | **Live FIFO Queue (`createdAt ASC`)** + mentor's active ticket |
| **Tickets** | `GET` | `/api/tickets/:id` | `TEAM` (own), `SUPPORT`, `ADMIN` | Single ticket details + `ticket_events` audit timeline |
| **Tickets** | `PATCH` | `/api/tickets/:id` | `TEAM` (own) | Edit `priority`, `emplacement`, or `note` while `PENDING` |
| **Tickets** | `DELETE` | `/api/tickets/:id` | `TEAM` (own), `ADMIN` | Soft-cancel ticket (`CANCELED`) while `PENDING` |
| **Queue Ops** | `POST` | `/api/tickets/:id/take` | `SUPPORT`, `ADMIN` | **Atomically lock/claim** `PENDING` → `TAKEN` |
| **Queue Ops** | `POST` | `/api/tickets/:id/release` | `SUPPORT` (assignee), `ADMIN` | Atomically release `TAKEN` → `PENDING` (keeps `createdAt`) |
| **Queue Ops** | `POST` | `/api/tickets/:id/finish` | `SUPPORT` (assignee), `ADMIN` | Atomically complete `TAKEN` → `FINISHED` |

---

## 4. Detailed Endpoint Specifications & JSON Payloads

### 4.1 Authentication (`/api/auth`)

#### `POST /api/auth/login`
- **Request Body:**
```json
{
  "username": "mentor-sarah",
  "password": "Nuit2027! Mentor#9"
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": 900,
    "user": {
      "_id": "674df100a1b2c3d4e5f60055",
      "username": "mentor-sarah",
      "displayName": "Sarah M. (Backend/Cloud)",
      "role": "SUPPORT",
      "isActive": true,
      "teamProfile": null,
      "supportProfile": {
        "specialties": ["Node.js", "MongoDB", "Vercel"]
      }
    }
  },
  "meta": {
    "timestamp": "2027-12-03T22:00:00.000Z",
    "requestId": "req_login_01"
  }
}
```

#### `POST /api/auth/refresh`
- **Request Body:** `{ "refreshToken": "eyJhbG..." }` *(or read from `HttpOnly` cookie when on shared root domain)*
- **Response (`200 OK`):** Returns rotated `{ accessToken, refreshToken, expiresIn, user }`.

#### `GET /api/auth/me`
- **Response (`200 OK`):** Returns `{ user }` matching the structure above.

---

### 4.2 Admin Account Management & Global Telemetry (`/api/admin`)

#### `POST /api/admin/users` — Provision Account
- **Request Body (Creating a Competing Team):**
```json
{
  "username": "team-42-cyberowls",
  "displayName": "Team 42 — CyberOwls",
  "password": "Owl-42-ChangeMe!",
  "role": "TEAM",
  "teamProfile": {
    "teamCode": "T-042",
    "defaultEmplacement": "Building B · Floor 2 · Room B204 · Table 14"
  }
}
```
- **Response (`201 Created`):** Returns created user object (excluding `passwordHash`).

#### `PATCH /api/admin/users/:id` — Update Account / Reset Password / Deactivate
- **Request Body (Partial):**
```json
{
  "isActive": true,
  "password": "NewTempPassword#2027",
  "teamProfile": {
    "teamCode": "T-042",
    "defaultEmplacement": "Amphitheater A · Row 3 · Desk 08"
  }
}
```
- **Note:** Whenever `password` is provided or `isActive` is set to `false`, the server atomically increments `tokenVersion` by `1`.

#### `GET /api/admin/stats` — Global Operations Dashboard
- **Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "counts": {
      "pending": 11,
      "taken": 4,
      "finished": 68,
      "canceled": 5,
      "byPriorityPending": {
        "URGENT": 2,
        "MEDIUM": 4,
        "NORMAL": 5
      }
    },
    "sla": {
      "avgWaitTimeSeconds": 340,
      "oldestPendingSeconds": 810,
      "avgResolutionTimeSeconds": 690
    },
    "supportAgents": {
      "totalActiveAccounts": 6,
      "currentlyBusyCount": 4,
      "availableCount": 2
    },
    "stuckTickets": [
      {
        "_id": "674df500a1b2c3d4e5f60777",
        "ticketNumber": 1029,
        "teamDisplayName": "Team 18 — NightShift",
        "emplacement": "Building C · Room C101 · Table 03",
        "takenByDisplayName": "Marc D. (Frontend)",
        "takenAt": "2027-12-03T22:40:00.000Z",
        "takenDurationSeconds": 2400
      }
    ]
  },
  "meta": {
    "timestamp": "2027-12-03T23:20:00.000Z",
    "requestId": "req_stats_88"
  }
}
```

#### `POST /api/admin/tickets/:id/force-release`
- **Request Body:** `{ "reason": "Mentor reassigned to main stage AV emergency" }`
- **Response (`200 OK`):** Returns ticket reverted to `status: "PENDING"` with original `createdAt` intact.

---

### 4.3 Competing Team Ticket Operations (`/api/tickets`)

#### `POST /api/tickets` — Submit Support Request (`TEAM`)
- **Request Body:**
```json
{
  "priority": "URGENT",
  "emplacement": "Building B · Floor 2 · Room B204 · Table 14",
  "note": "Angular SSR build crashes on Vercel with ReferenceError: window is not defined — considering switching to SPA mode, need quick architectural check."
}
```
- **Response (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "ticket": {
      "_id": "674df880a1b2c3d4e5f60999",
      "ticketNumber": 1042,
      "teamId": "674df100a1b2c3d4e5f60101",
      "teamSnapshot": {
        "username": "team-42-cyberowls",
        "displayName": "Team 42 — CyberOwls",
        "teamCode": "T-042"
      },
      "priority": "URGENT",
      "status": "PENDING",
      "emplacement": "Building B · Floor 2 · Room B204 · Table 14",
      "note": "Angular SSR build crashes on Vercel with ReferenceError: window is not defined — considering switching to SPA mode, need quick architectural check.",
      "takenBy": null,
      "takenBySnapshot": null,
      "resolutionNote": null,
      "releaseCount": 0,
      "queuePosition": 4,
      "createdAt": "2027-12-03T23:14:10.250Z",
      "updatedAt": "2027-12-03T23:14:10.250Z",
      "takenAt": null,
      "finishedAt": null,
      "canceledAt": null
    }
  },
  "meta": {
    "timestamp": "2027-12-03T23:14:10.255Z",
    "requestId": "req_tkt_create_42"
  }
}
```

#### `GET /api/tickets` — List Team's Own Tickets (`TEAM`)
- **Query Params:** `?status=ACTIVE|HISTORY|ALL` (default `ALL`)
- **Response (`200 OK` or `304 Not Modified`):** Returns team's tickets newest-first; any `PENDING` ticket dynamically includes `queuePosition` (`1`-based position in the global FIFO queue).

#### `PATCH /api/tickets/:id` — Edit Pending Ticket (`TEAM`)
- **Request Body (at least 1 field required):**
```json
{
  "priority": "MEDIUM",
  "emplacement": "Building B · Floor 2 · Hallway Sofa Zone",
  "note": "Moved to hallway sofa outside B204. Still blocked on Angular build config."
}
```
- **Response:** `200 OK` if still `PENDING`, or `409 TICKET_NOT_PENDING` if already claimed.

#### `DELETE /api/tickets/:id` — Cancel Pending Ticket (`TEAM` / `ADMIN`)
- **Response (`200 OK`):** Soft-cancels ticket (`status: "CANCELED"`, `canceledAt` populated). Returns `409 TICKET_NOT_PENDING` if already `TAKEN`.

---

### 4.4 Tech Support Queue Operations (`/api/tickets/queue` & Lifecycle Actions)

#### `GET /api/tickets/queue` — Live Chronological FIFO Queue (`SUPPORT`, `ADMIN`)
- **Query Params:**
  - `priority` *(optional)*: `'URGENT' | 'MEDIUM' | 'NORMAL'` (omitted = all priorities)
  - `limit` *(optional)*: `1–100` (default `50`)
- **Sorting Guarantee:** Always sorted strictly by **`createdAt: 1` (oldest waiting first — FIFO)**, both unfiltered and when filtered by a specific priority.
- **Response (`200 OK` with `ETag: W/"11-1733268012400-674df880"` or `304 Not Modified`):**
```json
{
  "success": true,
  "data": {
    "myActiveTickets": [
      {
        "_id": "674df880a1b2c3d4e5f60999",
        "ticketNumber": 1042,
        "teamSnapshot": {
          "username": "team-42-cyberowls",
          "displayName": "Team 42 — CyberOwls",
          "teamCode": "T-042"
        },
        "priority": "URGENT",
        "status": "TAKEN",
        "emplacement": "Building B · Floor 2 · Room B204 · Table 14",
        "note": "Vercel serverless deployment failing with MongooseServerSelectionError...",
        "takenBy": "674df100a1b2c3d4e5f60055",
        "takenBySnapshot": {
          "_id": "674df100a1b2c3d4e5f60055",
          "displayName": "Sarah M. (Backend/Cloud)"
        },
        "releaseCount": 0,
        "createdAt": "2027-12-03T23:14:10.250Z",
        "takenAt": "2027-12-03T23:16:02.800Z"
      }
    ],
    "queue": [
      {
        "_id": "674df710a1b2c3d4e5f60880",
        "ticketNumber": 1038,
        "teamSnapshot": {
          "username": "team-09-pixelcraft",
          "displayName": "Team 09 — PixelCraft",
          "teamCode": "T-009"
        },
        "priority": "NORMAL",
        "status": "PENDING",
        "emplacement": "Building A · Ground Floor · Room A002 · Table 04",
        "note": "Need guidance wiring Angular Signal computed filter with reactive search input.",
        "takenBy": null,
        "takenBySnapshot": null,
        "releaseCount": 0,
        "createdAt": "2027-12-03T23:02:45.100Z"
      },
      {
        "_id": "674df790a1b2c3d4e5f60912",
        "ticketNumber": 1040,
        "teamSnapshot": {
          "username": "team-27-nullpointers",
          "displayName": "Team 27 — NullPointers",
          "teamCode": "T-027"
        },
        "priority": "URGENT",
        "status": "PENDING",
        "emplacement": "Building B · Floor 1 · Room B105 · Table 19",
        "note": "Git rebase accidentally dropped 3 hours of commits — have reflog open, afraid to touch anything!",
        "takenBy": null,
        "takenBySnapshot": null,
        "releaseCount": 1,
        "createdAt": "2027-12-03T23:08:19.600Z"
      }
    ],
    "summary": {
      "totalPending": 2,
      "urgentPending": 1,
      "mediumPending": 0,
      "normalPending": 1
    }
  },
  "meta": {
    "timestamp": "2027-12-03T23:20:00.000Z",
    "requestId": "req_queue_204"
  }
}
```

#### `POST /api/tickets/:id/take` — Atomic Claim (`SUPPORT`, `ADMIN`)
- **Request Body:** `{}` *(empty JSON object)*
- **Success Response (`200 OK`):** Returns updated `TAKEN` ticket with `takenBy`, `takenBySnapshot`, and `takenAt`.
- **Collision Response (`409 Conflict`):** Returns `TICKET_ALREADY_TAKEN` error envelope (shown in Section 2.2) with the winning mentor's `takenBy` details.

#### `POST /api/tickets/:id/release` — Release Back to FIFO Queue (`SUPPORT`, `ADMIN`)
- **Request Body (Optional):**
```json
{
  "reason": "Team needs Docker/Linux networking specialist"
}
```
- **Response (`200 OK`):** Returns ticket reverted to `PENDING` (`releaseCount` incremented, `createdAt` unchanged).

#### `POST /api/tickets/:id/finish` — Mark Resolved (`SUPPORT`, `ADMIN`)
- **Request Body (Optional):**
```json
{
  "resolutionNote": "Recovered commits via git reflog and created backup branch."
}
```
- **Response (`200 OK`):** Returns ticket in `FINISHED` state with `finishedAt` populated.

---

## 5. Concurrent Claim Collision Sequence Diagram

The diagram below illustrates how two Tech Support mentors (`Mentor Sarah` and `Mentor Alex`) tapping **"Claim Ticket #1042"** at the exact same millisecond are serialized safely without double-dispatching:

```mermaid
sequenceDiagram
    autonumber
    actor Sarah as Mentor Sarah (Mobile SPA)
    actor Alex as Mentor Alex (Mobile SPA)
    participant API as Express Serverless (/api)
    participant Mongo as MongoDB Atlas (tickets)

    Note over Sarah,Alex: Both phones see Ticket #1042 as PENDING in FIFO Queue

    par Simultaneous Tap at t = 0ms
        Sarah->>Sarah: Optimistic Signal Update (claimingTicketId = #1042)
        Sarah->>API: POST /api/tickets/674df...999/take (Bearer Sarah)
    and
        Alex->>Alex: Optimistic Signal Update (claimingTicketId = #1042)
        Alex->>API: POST /api/tickets/674df...999/take (Bearer Alex)
    end

    API->>Mongo: findOneAndUpdate({_id: 999, status: "PENDING"}, {$set: {status: "TAKEN", takenBy: Sarah}})
    Note over Mongo: WiredTiger document-level write lock acquired for Sarah
    Mongo-->>API: Updated Document (status: "TAKEN", takenBy: Sarah)
    API->>Mongo: Insert ticket_events (action: "TAKEN", actor: Sarah)
    API-->>Sarah: 200 OK { data: { ticket (TAKEN by Sarah) } }
    Sarah->>Sarah: Pin #1042 to "My Active Intervention" card + Toast "Claimed #1042!"

    API->>Mongo: findOneAndUpdate({_id: 999, status: "PENDING"}, {$set: {status: "TAKEN", takenBy: Alex}})
    Note over Mongo: Predicate {status: "PENDING"} fails (doc is now "TAKEN")
    Mongo-->>API: null (0 documents matched)
    API->>Mongo: findById(999).lean() (Inspect winner)
    Mongo-->>API: { status: "TAKEN", takenBySnapshot: { displayName: "Sarah M." } }
    API-->>Alex: 409 Conflict { code: "TICKET_ALREADY_TAKEN", details: { takenBy: "Sarah M." } }
    Alex->>Alex: Rollback optimistic state + Remove #1042 from PENDING Signal
    Alex->>Alex: Show Toast "Ticket #1042 was just claimed by Sarah M."
```
