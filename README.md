# Nuit de l'Info 2027 — Technical Support & Help Ticket Reservation System (`TekNovaTicket`)

<p align="center">
  <img src="./img/TekNova.jpeg" alt="TekNova — Data · Intelligence · Innovation" height="110" />
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="./img/nuitdinfologo.png" alt="La Nuit de l'Info Official Logo" height="110" />
</p>

![Stack](https://img.shields.io/badge/Stack-MongoDB%20%7C%20Express%20%7C%20Angular%20v20%2B%20%7C%20Node%2022-38BDF8?style=flat-square&labelColor=0B0F19)
![Hosting](https://img.shields.io/badge/Hosting-Vercel%20Dual--Project%20Monorepo-6366F1?style=flat-square&labelColor=0B0F19)
![Queue](https://img.shields.io/badge/Dispatch-Strict%20FIFO%20%2B%20Atomic%20Locking-10B981?style=flat-square&labelColor=0B0F19)
![Phase](https://img.shields.io/badge/Status-Architecture%20Spec%20Complete%20(Zero%20Code%20Gate)-F59E0B?style=flat-square&labelColor=0B0F19)

---

## 1. Executive Overview

**TekNovaTicket** is the real-time on-site technical mentoring dispatch and ticket reservation platform designed for **Nuit de l'Info 2027**. During the 16-hour overnight coding competition, student teams distributed across university buildings, rooms, and numbered tables submit structured technical assistance tickets, while roaming **Tech Support Mentors** claim and resolve them from their smartphones without collisions or queue starvation.

### Key Architectural Highlights
- **Closed Admin-Provisioned RBAC (`ADMIN` | `SUPPORT` | `TEAM`):** Zero public sign-up spam. Administrators provision team and mentor accounts, pre-assigning default physical venue `emplacement` locations to teams.
- **Fair Chronological FIFO Queue (`createdAt ASC`):** Incoming `PENDING` tickets are ordered strictly oldest-waiting first by default—eliminating priority inflation—paired with high-contrast **`Urgent`**, **`Medium`**, and **`Normal`** badges and one-tap priority filter pills.
- **Zero-Collision Atomic Claiming:** MongoDB single-document conditional `findOneAndUpdate({ _id, status: 'PENDING' })` locks guarantee two mentors tapping **Claim** at the exact same millisecond never double-claim a ticket (`200 OK` winner vs. `409 TICKET_ALREADY_TAKEN` graceful optimistic UI rollback).
- **Vercel-Native Live Updates (Zero Stateful WebSockets):** Visibility-aware Angular Signal polling (`3s` foreground Support queue) combined with Weak `ETag` (`If-None-Match` → `304 Not Modified`) delivers `< 3–4s` live updates with near-zero bandwidth and zero paid pub/sub dependencies.
- **Cyber Night Operations Theme:** Dark-first `#0B0F19` obsidian-slate design system engineered for low eye strain overnight, WCAG 2.1 AA contrast compliance, and `48px` one-handed mobile ergonomics for roaming mentors.

---

## 2. Role Summary

| Role | Enum | Portal Route | Core Capabilities |
| :--- | :--- | :--- | :--- |
| **Administrator** | `ADMIN` | `/admin/*` | Provision/edit/deactivate `TEAM` and `SUPPORT` accounts; assign default team locations; monitor live wait-time KPIs; force-release stuck `TAKEN` tickets. |
| **Competing Team** | `TEAM` | `/team/*` | Reserve support tickets (`URGENT` / `MEDIUM` / `NORMAL` + physical `emplacement` + problem `note`); track live FIFO queue position & claiming mentor's name; edit or cancel while `PENDING`. |
| **Tech Support** | `SUPPORT` | `/support/*` | View live chronological FIFO queue on mobile/desktop; filter by priority; atomically claim (`TAKEN`) one ticket at a time; walk to `emplacement`; mark `FINISHED` or release back to `PENDING` (preserving original `createdAt`). |

---

## 3. Dual-Project Monorepo Topology (`GitHub + Vercel`)

- **Repository:** `https://github.com/dj-555/TekNovaTicket.git`
- **Database:** MongoDB Atlas (`cluster0.5a0wmdc.mongodb.net`) isolated per environment via `MONGODB_DB_NAME` (`teknova_dev`, `teknova_preview`, `teknova_prod`).

```text
TekNovaTicket/
├── .github/workflows/ci.yml    # GitHub Actions CI (Secret check + API tests + Angular prod build)
├── api/                        # Vercel Project 2 (teknova-ticket-api): Node 22 + Express + Mongoose Serverless
├── frontend/                   # Vercel Project 1 (teknova-ticket-web): Angular v20+ Standalone/Zoneless/Signals SPA
└── *.md                        # Complete Principal-Architect specification suite (indexed below)
```

---

## 4. Architecture & Specification Index

Read these living source-of-truth documents in order before writing or modifying any code:

| # | Document | Scope & Contents |
| :-: | :--- | :--- |
| **1** | [**PRD.md**](./PRD.md) | Problem statement, KPIs, non-goals, RBAC matrix, user stories with acceptance criteria, concurrency invariants & edge cases |
| **2** | [**TechSpec.md**](./TechSpec.md) | End-to-end MEAN-on-Vercel system architecture, Angular v20+ Signal stores, Express layers, `globalThis` MongoDB pool, CORS & ETag polling |
| **3** | [**Schema.md**](./Schema.md) | Mongoose schemas (`users`, `tickets`, `ticket_events`, `counters`, `auth_attempts`), ESR compound indexes, atomic lock queries & Mermaid ERD |
| **4** | [**API.md**](./API.md) | Full `/api/*` REST contract, envelopes, error catalog, concrete JSON payloads & concurrent claim `409 Conflict` sequence diagram |
| **5** | [**AppFlow.md**](./AppFlow.md) | Angular route & functional guard matrix, navigation flowchart, `stateDiagram-v2` ticket lifecycle & step-by-step role journeys |
| **6** | [**Design.md**](./Design.md) | *Cyber Night Operations* hex tokens, multi-cue badges, mobile-first mentor layout, Angular component tree & WCAG 2.1 AA checklist |
| **7** | [**Deployment.md**](./Deployment.md) | Dual-Project Vercel settings, `vercel.json` designs, Atlas serverless connection math, env variable matrix & GitHub Actions `ci.yml` |
| **8** | [**ADRs.md**](./ADRs.md) | Formal Architecture Decision Records (`ADR-0001` to `ADR-0005`) capturing trade-offs and rationale |
| **9** | [**Rules.md**](./Rules.md) | Strict engineering, Angular v20+, Express/Zod, atomic MongoDB, and zero-secret security rules |
| **10** | [**ImplementationPlan.md**](./ImplementationPlan.md) | 5-phase atomic build roadmap with exit verification gates |
| **11** | [**Tracker.md**](./Tracker.md) | Append-only milestone & task completion log |

---

## 5. Current Status

All **12 Markdown specification and planning documents** (`README.md` + 11 architecture/planning documents) are complete. Per project guardrails, **zero application code has been generated** pending architectural review and approval to start **Phase 1** of [`ImplementationPlan.md`](./ImplementationPlan.md).
