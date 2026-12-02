# Engineering, Security & Coding Standards (`Rules.md`)
## Nuit de l'Info 2027 — Project Constitutional Rules

These rules govern every line of code written once **Phase 4 (Build)** is unlocked. No pull request or implementation step is complete if it violates any standard below.

---

## 1. Source of Truth & Change Propagation Rules

1. **User Instruction > Markdown Specs > Defaults:** Live user instructions override these files; whenever an architectural decision changes mid-project, **update all affected `.md` files immediately** (`PRD.md`, `Schema.md`, `API.md`, `Tracker.md`, etc.) so documentation never drifts from code.
2. **No Silent Feature Creep:** Do not invent unrequested database collections, third-party SaaS SDKs, public sign-up pages, or WebSocket servers.
3. **Verify Before Claiming Done:** Never mark a task `[x]` in `Tracker.md` until its exact build, typecheck, lint, or test command has executed cleanly and produced passing output.

---

## 2. Secrets Hygiene & Security Mandates (ZERO TOLERANCE)

1. **Zero Committed Secrets:**
   - **NEVER** hardcode or commit MongoDB Atlas passwords, real `mongodb+srv://` URIs with credentials, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, or initial admin passwords anywhere in `/api`, `/frontend`, tests, or `.md` files.
   - `.gitignore` **must** exclude `.env`, `.env.*` (except `.env.example`), `*credentials*`, `.vercel/`, `dist/`, and `node_modules/`.
2. **Frontend Bundle Purity:**
   - Everything inside `/frontend` is public browser code. Never expose database URIs, server secrets, or internal admin tokens in Angular `environment.ts` files.
3. **Password & Token Security:**
   - Hash passwords exclusively with **async `bcryptjs` (`12` salt rounds)**—never `bcrypt.hashSync` (blocks Node event loop) and never below 10 rounds.
   - Mongoose `User.passwordHash` must specify `select: false`, and user response DTO mappers must explicitly allowlist returned fields (`_id`, `username`, `displayName`, `role`, `isActive`, `teamProfile`, `supportProfile`, `createdAt`).
   - Increment `user.tokenVersion` atomically whenever a password is changed or `isActive` becomes `false`.
4. **Boundary Validation & Injection Defense:**
   - Validate 100% of `req.body`, `req.query`, and `req.params` (including `ObjectId` format `/^[a-f\d]{24}$/i`) at the route boundary using **Zod** with `.strict()` (rejecting unknown injected keys like `$gt` or `$ne` NoSQL operator injection).
   - Enable `mongoose.set('sanitizeFilter', true)` globally.
   - Apply `helmet()` security headers and explicit origin-allowlisted CORS (`CORS_ALLOWED_ORIGINS` — never `Access-Control-Allow-Origin: *` on authenticated routes).

---

## 3. Node.js, Express & MongoDB Serverless Rules (`/api`)

1. **Strict Layered Architecture:**
   - **Routes (`*.routes.ts`):** Wire paths, rate limiters, `authenticate`, `authorize(roles)`, `validate(zodSchema)`, and controller handlers. Zero logic.
   - **Controllers (`*.controller.ts`):** Extract validated typed inputs from `req`, invoke a `Service` method, set HTTP status / `ETag` headers, and return standardized `{ success: true, data, meta }` envelopes. **Zero `Model.find()` calls in controllers.**
   - **Services (`*.service.ts`):** Enforce all domain invariants, RBAC ownership checks, and atomic MongoDB state transitions; throw typed `AppError` subclasses (`ConflictError`, `ForbiddenError`, `NotFoundError`).
   - **Models (`*.model.ts`):** Define Mongoose schemas, enums, and compound ESR indexes.
2. **Vercel Serverless Constraints:**
   - Always reuse the `globalThis.__mongooseCache` singleton in `src/config/database.ts` with `maxPoolSize: 5`, `bufferCommands: false`, and explicit `dbName: env.MONGODB_DB_NAME`.
   - Store zero mutable application state in Node.js process memory (no in-memory user sessions, no in-memory ticket caches, no `setInterval` background timers).
   - Never write temporary files to disk (only `/tmp` is writable on serverless and is ephemeral; this app requires zero filesystem writes).
3. **Atomic Concurrency & FIFO Fairness Rules:**
   - **NEVER** implement `take`, `release`, `finish`, `edit`, or `cancel` via `findById()` followed by `doc.save()`. Always execute a single conditional `Ticket.findOneAndUpdate({ _id, status: '<EXPECTED>' }, ...)` to guarantee atomic document-level locking.
   - **NEVER** mutate `ticket.createdAt` after creation (`immutable: true` in Mongoose schema). Releasing a `TAKEN` ticket back to `PENDING` must preserve its original `createdAt` so the team keeps its rightful FIFO position.
   - Default queue sorting on `GET /api/tickets/queue` must always be `{ createdAt: 1 }` (oldest waiting first).

---

## 4. Modern Angular v20+ & UI/UX Rules (`/frontend`)

1. **Modern Angular Architecture Only:**
   - **100% Standalone Components** (`standalone: true` / Angular v20 default); **zero `NgModule`s**.
   - **Zoneless Change Detection** (`provideZonelessChangeDetection()`) + **`ChangeDetectionStrategy.OnPush`** on every single component.
   - **Signals First:** Use `signal()`, `computed()`, `input()`, `input.required()`, `output()`, and Signal Stores for state. Do not use legacy `@Input()` / `@Output()` decorators or `BehaviorSubject` stores.
   - **Modern Template Control Flow:** Use `@if`, `@else`, `@for (item of items(); track item._id)`, `@empty`, and `@defer`. **Never** use `*ngIf`, `*ngFor`, or `*ngSwitch`, and **never** use `track $index` on mutable ticket or user lists.
   - **Modern DI & Tree-Shaking:** Use `inject()` instead of constructor injection, lazy-load all feature routes (`loadComponent` / `loadChildren`), and use direct file imports (avoid giant `shared/index.ts` barrel files).
   - **Subscription Hygiene:** Prefer `toSignal()` or `firstValueFrom()`; any manual RxJS `.subscribe()` must pipe `takeUntilDestroyed()`.
2. **UI State & Visual Standards (`Design.md` Compliance):**
   - **No Stale/Flickering Spinners:** Show skeleton loaders **only** when `loading() && items().length === 0`. Background 3s/5s polling refreshes must never flash spinners or shift layout.
   - **Disable In-Flight Triggers:** Every action button (`Login`, `Reserve Support`, `Claim`, `Finish`, `Release`, `Cancel`, `Save`) must bind `[disabled]="isBusy()"` while its HTTP request is in flight.
   - **Always Surface Errors:** Never `catch` and `console.log` silently; map `error.code` values (especially `409 TICKET_ALREADY_TAKEN` and `409 ACTIVE_TICKET_LIMIT_REACHED`) to clear, actionable user toasts or inline messages.
   - **Zero Emoji Icons:** Use `lucide-angular` SVG icons exclusively (`20px`/`24px` consistent stroke).
   - **Mobile Venue Ergonomics:** Enforce `min-height: 44px–48px` touch targets on mobile actions and `font-size >= 16px` on all form inputs to prevent iOS Safari viewport zoom.

---

## 5. TypeScript, Naming & Git Conventions

| Area | Standard |
| :--- | :--- |
| **TypeScript Config** | `"strict": true`, `"noImplicitAny": true`, `"noUncheckedIndexedAccess": true`, `"exactOptionalPropertyTypes": false`. Zero `any` types (use `unknown` + Zod narrowing). |
| **Enums (Shared Domain)** | Exact uppercase string unions: `UserRole = 'ADMIN' \| 'SUPPORT' \| 'TEAM'`, `TicketPriority = 'URGENT' \| 'MEDIUM' \| 'NORMAL'`, `TicketStatus = 'PENDING' \| 'TAKEN' \| 'FINISHED' \| 'CANCELED'`. |
| **File Naming** | `kebab-case` across both `/api` and `/frontend` (e.g., `ticket-create-form.component.ts`, `tickets.service.ts`). |
| **REST Endpoints** | Plural lowercase nouns (`/api/tickets`, `/api/admin/users`), explicit lifecycle sub-actions only for atomic state transitions (`/take`, `/release`, `/finish`, `/force-release`). |
| **Commits** | Conventional Commits: `feat(api): ...`, `feat(web): ...`, `fix(api): ...`, `test(api): ...`, `ci: ...`, `docs: ...`. |
