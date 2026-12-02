# Project Progress Tracker (`Tracker.md`)
## Nuit de l'Info 2027 — Append-Only Milestone & Task Log

> **Tracking Rule (`not-a-vibe-coder`):** This file is strictly append-only/check-off. Never rewrite history; check items `[x]` with completion timestamps only after verification passes.

---

## Current Project Phase
- **Current Stage:** **Phase 4 Build Complete — Ready for Live Vercel & Atlas Provisioning**
- **Code Generation Status:** **BUILT & VERIFIED (`/api` + `/frontend` + CI/CD)**

---

## Milestone 0: Architecture, Design & Specification Suite (Documentation Phase)

- [x] `2026-12-02` — Activated and applied all 17 mandatory architecture, Express/Node, MongoDB, Angular v20+, UI/UX, Vercel, and GitHub Actions skills.
- [x] `2026-12-02` — Resolved Pre-Generation Clarification Gate with user:
  - Queue Ordering: **Pure chronological FIFO (`createdAt` ascending)** with high-contrast priority badges and one-tap priority filters.
  - Visual Theme: **Cyber Night Operations** (`#0B0F19` obsidian slate, `#38BDF8` cyan, `#6366F1` indigo, multi-cue priority badges).
  - Hosting Topology: **Dual-Project Monorepo** (`/frontend` Angular + `/api` Express as two independent Vercel projects from `https://github.com/dj-555/TekNovaTicket.git` with explicit CORS).
- [x] `2026-12-02` — Authored `PRD.md` (personas, RBAC matrix, user stories & acceptance criteria, FIFO & concurrency rules, edge cases, NFRs).
- [x] `2026-12-02` — Authored `TechSpec.md` (MEAN-on-Vercel Dual-Project architecture, Angular v20+ Zoneless/Signals stores, Express layered architecture, `globalThis` Mongoose pool, Weak `ETag` `304` polling, Mermaid architecture diagram).
- [x] `2026-12-02` — Authored `Schema.md` (`users`, `tickets`, `ticket_events`, `counters`, `auth_attempts` schemas, ESR compound indexes, atomic `findOneAndUpdate` locking patterns, Mermaid `erDiagram`).
- [x] `2026-12-02` — Authored `API.md` (complete `/api/*` REST contract, standard envelopes, error catalog, request/response JSON payloads, concurrent claim `409 Conflict` Mermaid `sequenceDiagram`).
- [x] `2026-12-02` — Authored `AppFlow.md` (Angular route/guard matrix, navigation Mermaid `flowchart`, ticket lifecycle Mermaid `stateDiagram-v2`, step-by-step role journeys).
- [x] `2026-12-02` — Authored `Design.md` (Cyber Night Operations tokens, contrast ratios, mobile-first Tech Support ergonomics, desktop Team/Admin layouts, Angular component hierarchy, WCAG 2.1 AA checklist).
- [x] `2026-12-02` — Authored `ADRs.md` (ADR-0001 through ADR-0005 covering Vercel Serverless + Mongoose caching, atomic locking, ETag polling vs WebSockets, FIFO fairness, and cross-origin JWT RBAC).
- [x] `2026-12-02` — Authored `Deployment.md` (Dual-Project Vercel `vercel.json` blueprints, `cluster0.5a0wmdc.mongodb.net` `MONGODB_DB_NAME` isolation & secrets hygiene, env matrix, GitHub Actions `ci.yml` spec).
- [x] `2026-12-02` — Authored `Rules.md`, `ImplementationPlan.md`, `Tracker.md`, and `README.md`.

---

## Phase 1: Repository Foundation & Serverless Backend Core
- [x] `2026-12-02` — `1.1` — Initialize Git remote (`dj-555/TekNovaTicket.git`) and strict root `.gitignore`
- [x] `2026-12-02` — `1.2` — Scaffold `/api` TypeScript + Express + Vitest + Supertest workspace & `.env.example`
- [x] `2026-12-02` — `1.3` — Implement Zod `env.ts` validator and cached `globalThis` Mongoose connection singleton (`database.ts`)
- [x] `2026-12-02` — `1.4` — Implement Express app factory, Dual-Project CORS, Helmet, `AppError` hierarchy, `errorHandler`, and `GET /api/health`
- [x] `2026-12-02` — `1.5` — Implement `User`, `Ticket`, `TicketEvent`, `Counter`, and `AuthAttempt` Mongoose models & ESR indexes

## Phase 2: Closed Authentication, JWT Rotation & Admin API
- [x] `2026-12-02` — `2.1` — Implement async `bcryptjs` (cost 12) & dual-secret Access/Refresh JWT service
- [x] `2026-12-02` — `2.2` — Implement `/api/auth/login`, `/refresh`, `/logout`, `/me` + MongoDB TTL login rate limiter
- [x] `2026-12-02` — `2.3` — Implement `authenticate` and `authorize(roles)` middlewares
- [x] `2026-12-02` — `2.4` — Implement idempotent `seed-admin.ts` CLI bootstrap script
- [x] `2026-12-02` — `2.5` — Implement `/api/admin/users` CRUD, `/api/admin/stats` KPIs & stuck-ticket detection, and Supertest auth/admin tests

## Phase 3: Ticket Lifecycle, Chronological FIFO Queue & Atomic Concurrency
- [x] `2026-12-02` — `3.1` — Implement Team endpoints (`POST /api/tickets`, `GET /api/tickets`, `PATCH /api/tickets/:id`, `DELETE /api/tickets/:id`) with active ticket cap
- [x] `2026-12-02` — `3.2` — Implement Support FIFO Queue (`GET /api/tickets/queue` sorted `createdAt: 1`) + priority filter + Weak `ETag` (`304 Not Modified`)
- [x] `2026-12-02` — `3.3` — Implement atomic `POST /take`, `POST /release`, `POST /finish`, `POST /api/admin/tickets/:id/force-release`, and `TicketEvent` audit logging
- [x] `2026-12-02` — `3.4` — Pass 10-way simultaneous `POST /api/tickets/:id/take` race-condition integration test (`1 × 200 OK`, `9 × 409 Conflict`)

## Phase 4: Modern Angular v20+ Portals & Cyber Night UI
- [x] `2026-12-02` — `4.1` — Scaffold `/frontend` Angular v20+ Standalone + Zoneless app, Lucide icons, official `/brand/` logos & Cyber Night `tokens.css`
- [x] `2026-12-02` — `4.2` — Implement `AuthStore`, functional guards (`authGuard`, `roleGuard`, `guestGuard`, `roleRedirectGuard`), JWT refresh & ETag interceptors, and visibility-aware poller
- [x] `2026-12-02` — `4.3` — Implement shared UI components (`PriorityBadge`, `StatusBadge`, `ElapsedTimer`, `EmplacementTag`, `SkeletonCard`, `EmptyState`, `ToastContainer`)
- [x] `2026-12-02` — `4.4` — Implement `/login` page with role-based landing redirect and TekNova + Nuit de l'Info brand lockup
- [x] `2026-12-02` — `4.5` — Implement Tech Support mobile portal (`/support/queue`, `/support/resolved`) with `QueueStore`, sticky active intervention banner, priority filter pills & `409` optimistic rollback
- [x] `2026-12-02` — `4.6` — Implement Competing Team portal (`/team/dashboard`) with pre-filled emplacement, live queue tracker & pending edit/cancel controls
- [x] `2026-12-02` — `4.7` — Implement Admin Control Center (`/admin/overview`, `/admin/users`, `/admin/tickets`) with KPI strip, stuck-ticket force-release & account provisioning

## Phase 5: CI/CD Automation & Dual-Project Vercel Launch
- [x] `2026-12-02` — `5.1` — Author `.github/workflows/ci.yml`, `frontend/vercel.json`, `api/vercel.json`, and `api/src/scripts/sync-indexes.ts`
- [x] `2026-12-02` — `5.2` — Run `db:sync-indexes`, `seed:admin`, and `seed:teams` (42 teams) against live Atlas (`teknova_prod`)
- [ ] `5.3` — Connect `dj-555/TekNovaTicket` to Vercel Project 1 (`teknova-ticket-web`) and Project 2 (`teknova-ticket-api`) and run live E2E verification
