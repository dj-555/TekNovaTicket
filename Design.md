# UI/UX Design System & Angular Component Blueprint (`Design.md`)
## Nuit de l'Info 2027 — "Cyber Night Operations" Theme

| Attribute | Selection |
| :--- | :--- |
| **Approved Visual Direction** | **Cyber Night Operations** (Dark-First High-Clarity Operational Telemetry UI) |
| **Primary Environment** | Dimly lit auditoriums, classrooms, and hallways from 16:30 to 08:00 |
| **Icon System** | `lucide-angular` (Crisp `20px`/`24px` `1.75px`-stroke SVG icons — **zero emojis used as UI icons**) |
| **Typography** | `Inter` (UI & prose) + `JetBrains Mono` (`tabular-nums` for Ticket IDs, Timers & Emplacements) |
| **Accessibility Target** | WCAG 2.1 Level AA (`>= 4.5:1` body contrast, `>= 3:1` UI/badge borders, `48x48px` mobile touch targets) |

---

## 1. Visual Philosophy: "Cyber Night Operations"

During **Nuit de l'Info**, students and roaming mentors stare at screens in dark or low-light rooms for 16 consecutive hours. Pure white backgrounds cause harsh glare, while low-contrast neon gimmicks blur fatigued eyes at 04:00 AM.

**Cyber Night Operations** pairs a deep obsidian-slate canvas (`#0B0F19`) with elevated slate cards (`#111827`), crisp hairline borders (`#1F2937`), electric cyan interactive cues (`#38BDF8`), and unmistakable multi-cue semantic badges (`Icon + Bold Label + Tinted Surface + High-Contrast Border`) so urgency, status, and physical table locations register in `< 500ms`.

---

## 2. Color Palette & Semantic Design Tokens

All colors are defined once as CSS Custom Properties (`:root` in `styles/tokens.css`) and mapped to utility classes:

### 2.1 Core Surface, Text & Brand Tokens

| Token (`--tn-*`) | Hex / RGBA | Role & Usage | Contrast Check |
| :--- | :--- | :--- | :--- |
| `--tn-bg-canvas` | `#0B0F19` | Global page background | Base canvas |
| `--tn-bg-surface` | `#111827` | Standard ticket cards, forms, data tables | Elevated Tier 1 |
| `--tn-bg-elevated` | `#1E293B` | Sticky active intervention card, modals, dropdowns, hover states | Elevated Tier 2 |
| `--tn-bg-input` | `#0F172A` | Text inputs, textareas, filter bars | Inset field |
| `--tn-border-subtle` | `#1F2937` | Default card & table row dividers | `1.35:1` subtle frame |
| `--tn-border-strong` | `#334155` | Input borders, interactive card hover borders | `2.1:1` structural |
| `--tn-text-primary` | `#F8FAFC` | Headings, emplacement text, primary body copy | **`17.4:1`** on `#0B0F19` (AAA) |
| `--tn-text-secondary` | `#CBD5E1` | Problem notes, metadata, secondary labels | **`11.8:1`** on `#111827` (AAA) |
| `--tn-text-muted` | `#94A3B8` | Timestamps, helper hints, placeholders | **`6.1:1`** on `#111827` (AA) |
| `--tn-primary` | `#38BDF8` | Primary CTA buttons, active filter pill, focus ring | Paired with `#082F49` text (**`10.5:1`**) |
| `--tn-primary-hover` | `#7DD3FC` | Primary button hover state | Paired with `#082F49` text |
| `--tn-accent-indigo` | `#6366F1` | Active `TAKEN` intervention accent & mentor identity pill | Paired with `#F8FAFC` text (**`4.6:1`**) |
| `--tn-brand-gradient` | `linear-gradient(135deg, #5EEAD4 0%, #38BDF8 48%, #6366F1 100%)` | Matches official **TekNova** emblem gradient (`./img/TekNova.jpeg`) for `/login` hero accent & active top-border | Decorative accent only |
| `--tn-event-gold` | `#FACC15` | Echoes the **La Nuit de l'Info** crescent-moon stopwatch (`./img/nuitdinfologo.png`) | Paired with dark surfaces |

### 2.1.1 Official Brand Assets (`./img/`)
Two official brand assets are provided in the repository's `./img/` folder and will be served from `/frontend/public/brand/` via Angular `NgOptimizedImage`:
1. **`./img/TekNova.jpeg` (`TEK NOVA — DATA · INTELLIGENCE · INNOVATION`):** Dark-framed club/organizer emblem featuring the aqua-cyan to indigo-violet neural node mark—directly inspiring our Cyber Night `#38BDF8` + `#6366F1` palette. Displayed in the `/login` hero card and top navigation bar (`36px` rounded-md avatar).
2. **`./img/nuitdinfologo.png` (`LA NUIT DE L'INFO`):** Transparent PNG featuring the golden crescent-moon stopwatch (`#FACC15`) and **pure white (`#FFFFFF`) wordmark**. **Surface Rule:** Always render `nuitdinfologo.png` exclusively on dark surfaces (`#0B0F19` or `#111827`) so its white typography remains 100% legible.

### 2.2 High-Visibility Priority Badges (`URGENT` | `MEDIUM` | `NORMAL`)
Priority is **never** communicated by color alone—every badge renders `[Lucide SVG Icon] + [Uppercase Text] + [Left Card Accent Bar]`:

| Priority Enum | UI Label | Lucide Icon | Text Hex | Accent / Border Hex | Pill Background | Card Left Accent Strip |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`URGENT`** | `URGENT` | `flame` / `triangle-alert` | `#FECDD3` | `#F43F5E` (Rose-500) | `rgba(244, 63, 94, 0.18)` | `4px solid #F43F5E` |
| **`MEDIUM`** | `MEDIUM` | `zap` | `#FDE68A` | `#F59E0B` (Amber-500) | `rgba(245, 158, 11, 0.18)` | `4px solid #F59E0B` |
| **`NORMAL`** | `NORMAL` | `life-buoy` | `#A7F3D0` | `#10B981` (Emerald-500) | `rgba(16, 185, 129, 0.16)` | `4px solid #10B981` |

### 2.3 Semantic Ticket Status Badges (`PENDING` | `TAKEN` | `FINISHED` | `CANCELED`)

| Status Enum | UI Label | Lucide Icon | Text Hex | Border / Dot Hex | Pill Background |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`PENDING`** | `Pending` | Animated pulse dot + `clock` | `#7DD3FC` | `#38BDF8` | `rgba(56, 189, 248, 0.14)` |
| **`TAKEN`** | `Taken` | `user-check` | `#C7D2FE` | `#818CF8` | `rgba(99, 102, 241, 0.20)` |
| **`FINISHED`** | `Finished` | `circle-check` | `#6EE7B7` | `#10B981` | `rgba(16, 185, 129, 0.14)` |
| **`CANCELED`** | `Canceled` | `circle-x` | `#CBD5E1` | `#64748B` | `rgba(100, 116, 139, 0.16)` |

---

## 3. Typography & Spacing Scale

### 3.1 Font Pairing & Numeric Discipline
- **Primary Sans (`--tn-font-sans`):** `'Inter', system-ui, -apple-system, sans-serif`
- **Operational Mono (`--tn-font-mono`):** `'JetBrains Mono', ui-monospace, monospace` with `font-variant-numeric: tabular-nums` applied to:
  - Ticket numbers (`#1042`)
  - Live elapsed wait timers (`14m 22s`)
  - Queue positions (`#3 in queue`)
  - KPI stat counters (`11 Pending`)

### 3.2 Type Scale
| Element | Font | Size (Mobile / Desktop) | Weight | Line Height |
| :--- | :--- | :--- | :---: | :---: |
| Page Title (`h1`) | `Inter` | `1.375rem` (`22px`) / `1.75rem` (`28px`) | `700` | `1.25` |
| Section / Card Header (`h2`) | `Inter` | `1.125rem` (`18px`) / `1.25rem` (`20px`) | `600` | `1.3` |
| **Physical Emplacement Callout** | `Inter` | `1.0625rem` (`17px`) | `700` | `1.35` |
| Body / Ticket Note | `Inter` | `1rem` (`16px` — prevents iOS zoom on focus!) | `400` | `1.55` |
| Badges / Metadata / Timers | `JetBrains Mono` | `0.8125rem` (`13px`) | `600` | `1.2` |

---

## 4. Responsive Layouts & Role-Specific Ergonomics

### 4.1 Tech Support Mobile-First Layout (`360px–767px` Primary, Scales to Tablet/Desktop)
Roaming mentors hold phones one-handed while walking corridors and stairs:
1. **Compact Sticky Top Header (`56px` height):** App mark, live connection pulse dot (`Synced 2s ago`), mentor name pill, logout icon button (`44x44px`).
2. **Pinned "My Active Intervention" Hero Card (Visible when holding a `TAKEN` ticket):**
   - Elevated `#1E293B` surface with `#6366F1` indigo border glow.
   - Displays `#1042` + Priority Badge + Team Name + **High-Contrast Location Box** (`map-pin` SVG + `Building B · Floor 2 · Room B204 · Table 14`).
   - Two thumb-friendly action buttons (`min-height: 48px` each):
     - Primary Emerald CTA: **`Mark Finished`** (`circle-check`)
     - Secondary Outlined Button: **`Release to Queue`** (`rotate-ccw`)
3. **Sticky Priority Filter Bar:**
   - Horizontally scrollable pill group (`min-height: 44px`):
     - `All FIFO (11)` *(Active default)* | `Urgent (2)` | `Medium (4)` | `Normal (5)`
   - Explicit microcopy label beneath bar: *"Sorted oldest waiting first (`FIFO`)"*.
4. **Chronological Ticket Cards (`@for (ticket of store.filteredQueue(); track ticket._id)`):**
   - Header Row: `#1038` (`JetBrains Mono`) · Priority Badge · Live Wait Timer (`18m waiting`, turns amber `> 15m`, rose `> 30m`).
   - Location Row: Highlighted `#0F172A` pill with `map-pin` icon + bold `emplacement`.
   - Body Row: Team `displayName` + full `note` (`line-clamp-4` expandable on tap).
   - Footer Action: Full-width **`Claim Ticket #1038`** button (`height: 48px`, `#38BDF8` cyan fill, `#082F49` bold text).

### 4.2 Competing Team Desktop/Laptop Dashboard (`1024px+` Two-Column Split)
- **Left Column (5 cols — Action & Live Status):**
  - If `< 2` active tickets: **"Request Mentor Assistance"** card with 3-pill Priority Selector (`Normal`, `Medium`, `Urgent`), pre-filled `Emplacement` input (with *"Loaded from your team profile"* hint), character-counted `Note` textarea (`10–1000` chars), and Submit button.
  - **Live Active Ticket Tracker Card(s):** Stepper progress bar (`1. Pending in Queue` → `2. Mentor Claimed & Walking Over` → `3. Resolved`) with Edit/Cancel actions unlocked while `PENDING`.
- **Right Column (7 cols — Tonight's Team Ticket History):**
  - Chronological list of the team's `FINISHED` and `CANCELED` tickets with resolution timestamps and mentor notes.

### 4.3 Admin Operations Control Center (`1280px+` Bento Dashboard)
- **Top KPI Telemetry Strip (4 Cards):**
  1. `Pending in Queue` (with Urgent/Medium/Normal mini breakdown)
  2. `Active Interventions (TAKEN)` vs `Available Mentors`
  3. `Avg Wait Time` (`JetBrains Mono`, e.g., `05m 40s`)
  4. `Resolved Tonight` (`FINISHED` total)
- **Stuck Ticket Alert Banner (Conditional `@if (store.stuckTickets().length > 0)`):**
  - High-visibility amber alert listing any ticket `TAKEN > 25m` with one-click **`Force Release`** action.
- **Main Workspace Tabs:**
  - **Tab 1 — Account Provisioning (`/admin/users`):** Search/role filter bar + **"Provision Account"** slide-over drawer + User table with instant `Active/Disabled` switch and `Reset Password` modal.
  - **Tab 2 — Global Live Queue & Audit (`/admin/tickets`):** Filterable master table with expandable `ticket_events` drawer.

---

## 5. Angular v20+ Standalone Component Hierarchy

```text
/frontend/src/app
├── app.component.ts                        # Root shell + ToastContainerComponent
├── app.config.ts                           # Zoneless + Router + HttpClient Interceptors
├── app.routes.ts                           # Top-level lazy routes & functional guards
├── core/
│   ├── auth/                               # AuthStore, authGuard, roleGuard, guestGuard, authTokenInterceptor
│   ├── http/                               # apiBaseUrlInterceptor, conditionalETagInterceptor
│   └── polling/                            # createVisibilityAwarePoller() Signal utility
├── shared/
│   └── ui/
│       ├── priority-badge/                 # <app-priority-badge [priority]="..." />
│       ├── status-badge/                   # <app-status-badge [status]="..." />
│       ├── elapsed-timer/                  # <app-elapsed-timer [since]="ticket.createdAt" /> (1s local tick)
│       ├── emplacement-tag/                # <app-emplacement-tag [location]="..." />
│       ├── empty-state/                    # <app-empty-state ... />
│       ├── error-banner/                   # <app-error-banner (retry)="..." />
│       ├── skeleton-card/                  # <app-skeleton-card />
│       ├── confirm-dialog/                 # Accessible modal for Cancel / Release / Deactivate
│       └── toast-container/                # Non-blocking aria-live toast stack
└── features/
    ├── auth/
    │   └── login-page/                     # LoginPageComponent
    ├── support/
    │   ├── support.store.ts                # QueueStore (FIFO + ETag + Optimistic Take/Rollback)
    │   ├── support-shell/                  # Mobile-first header + bottom/top nav
    │   ├── active-intervention-card/       # Sticky TAKEN ticket banner with Finish/Release CTAs
    │   ├── queue-filter-bar/               # All FIFO | Urgent | Medium | Normal pills
    │   ├── queue-ticket-card/              # Individual FIFO ticket card with 48px Claim button
    │   └── support-queue-page/             # Composes active banner + filter bar + @for queue
    ├── team/
    │   ├── team-ticket.store.ts            # TeamTicketStore
    │   ├── ticket-create-form/             # Priority cards + pre-filled Emplacement + Note
    │   ├── active-ticket-tracker/          # Live stepper + Pending Edit/Cancel modal triggers
    │   └── team-dashboard-page/            # 2-column team workspace
    └── admin/
        ├── admin.store.ts                  # AdminStore
        ├── kpi-stats-strip/                # 4 real-time metric cards
        ├── stuck-tickets-banner/           # >25m TAKEN warning & Force-Release trigger
        ├── user-provision-drawer/          # Create/Edit TEAM & SUPPORT accounts
        ├── admin-users-page/               # Account table & credential copy helper
        └── admin-tickets-page/             # Global queue & audit log drawer
```

---

## 6. UI States: Loading, Empty, Error & Optimistic Concurrency

Following `angular-ui-patterns` **Golden Rule** (*"Show loading indicator ONLY when there is no data to display"*):

1. **Initial Cold Load (`loading() && tickets().length === 0`):** Render 3 `<app-skeleton-card />` placeholders matching exact card dimensions (`min-height: 168px`) to prevent Cumulative Layout Shift (CLS).
2. **Background Polling Refresh (`loading() && tickets().length > 0`):** Never replace existing cards with a spinner! Update only the subtle header sync indicator (`Synced just now`).
3. **Contextual Empty States (`@empty`):**
   - Support Queue (`ALL`): `circle-check` SVG + *"Queue is clear! Zero teams waiting right now."*
   - Support Queue (`URGENT` filter): *"No Urgent tickets waiting. Switch to All FIFO to help Normal/Medium teams."*
   - Team History: *"No support tickets submitted tonight yet."*
4. **Mutation Button States:** Every submit/claim/finish/cancel button binds `[disabled]="isBusy()"` and swaps its icon for a `16px` inline SVG spinner while in-flight, preventing accidental double-taps on laggy venue Wi-Fi.
5. **`409 Conflict` Optimistic Rollback UX:** When a concurrent claim returns `409 TICKET_ALREADY_TAKEN`, the card smoothly exits the queue and a `4000ms` amber toast announces: *"Ticket #1042 was just claimed by Sarah M."*

---

## 7. WCAG 2.1 AA & UX Quality Checklist

- [x] **Contrast:** Body text `#F8FAFC` (`17.4:1`) and secondary text `#CBD5E1` (`11.8:1`) exceed WCAG AAA; muted text `#94A3B8` (`6.1:1`) exceeds WCAG AA.
- [x] **Non-Color Redundancy:** Every priority and status state pairs color with a distinct Lucide SVG icon and explicit text label.
- [x] **Touch Ergonomics:** All mobile interactive controls (`Claim`, `Finish`, `Release`, filter pills) enforce `min-height: 44px–48px` and `cursor: pointer`.
- [x] **iOS Input Zoom Prevention:** All `<input>`, `<select>`, and `<textarea>` elements use `font-size: 16px` (`1rem`) minimum so iOS Safari never auto-zooms the viewport when mentors or students tap a field.
- [x] **Screen Reader & Keyboard Support:** Visible `2px solid #38BDF8` `:focus-visible` outlines (`offset: 2px`), `<label for="...">` on every form control, and `aria-live="polite"` regions for queue updates and toasts.
- [x] **Motion Sensitivity:** Respects `@media (prefers-reduced-motion: reduce)` by disabling pulse animations and slide transitions.
