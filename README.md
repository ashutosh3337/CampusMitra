# CampusMitra — Smart Campus Facility Management

> **Theme:** *Campus & Industries: Building Smarter Ecosystems*

CampusMitra is a production-grade smart campus facility operations platform built with React, TypeScript, Tailwind CSS, and Framer Motion. It eliminates untracked campus maintenance issues—spanning Wi-Fi & network outages, electrical hazards, plumbing leaks, dining & mess hygiene, hostel maintenance, and lab equipment—by combining **photo & text issue reporting**, **automated department routing**, **real-time duplicate detection**, **role-based operations portals**, and **SLA compliance analytics**.

---

## Quick Evaluation (No Login Required)

CampusMitra opens directly into the live workspace with **zero sign-in or sign-up gates**:

- **One-Click Role Switching:** Use the **Try as: Student | Staff | Admin** launcher on the landing page or the persistent **Role** switcher (`Student`, `Staff`, `Admin`) in the top workspace header (and mobile bar) to switch instantaneously between pre-configured campus personas (`Aarav Patel` — Student, `Arjun Menon` — IT & Network Staff, `Meera Deshmukh` — Facilities Admin).
- **Strict Role-Based UI & Route Guards:** `Report Issue` (`/report`, `+` actions, and mobile button) is visible and accessible **only** to the Student persona; Staff sees only their assigned department queue (`/department-tickets`); Admin sees campus-wide triage (`/admin`) and SLA analytics (`/analytics`).
- **Live Cross-Device Cloud Firestore Sync:** Every new issue, photo attachment, status transition, priority change, upvote, and duplicate merge persists in real time to **Cloud Firestore** (with automatic initial seeding of realistic campus tickets, SLA timers, and duplicate clusters if the database is empty) and syncs immediately across browsers and devices—with a silent `localStorage` fallback only if Firebase cannot be reached.
- **Structured Evaluator Telemetry:** Key lifecycle actions (`Firebase initialized`, seeding, role switches, issue submissions, duplicate merges, and status updates) emit concise `[CampusMitra]` `console.info` logs with zero console errors.

---

## Problem Statement Alignment

Traditional campus issue reporting relies on scattered emails, paper registers, or messaging groups where duplicate complaints pile up, urgent safety hazards sit unseen, and students receive no status updates. CampusMitra addresses this end-to-end:

1. **Frictionless Photo & Text Intake (Students Only):** Students submit a 3-step report with exact building/floor/room metadata, either via a quick photo upload (`JPG`, `PNG`, `WebP`, max `5 MB`, up to 3 photos) or a structured text report.
2. **Hybrid Gemini AI + Instant Deterministic Routing:** `predictIssueRoutingWithAI()` optionally calls Gemini (`@google/genai`, `gemini-4-hydrogen` via `VITE_GEMINI_API_KEY`) using both issue text and attached photo context to predict category, priority/SLA tier, semantic duplicate reasoning, and a concise 1-sentence technician diagnostic note—while automatically falling back to the zero-latency deterministic engine `predictIssueRouting()` whenever the key is unconfigured, offline, or exceeds `2.5s`.
3. **Real-Time Duplicate Suppression:** `detectDuplicateTickets()` computes Jaccard keyword similarity combined with building, room, and category proximity against open tickets—allowing students to **upvote / merge** into an active ticket (incrementing `upvotes` and `mergedCount`) instead of creating noise.
4. **Role-Scoped Operations & SLA Visibility:** Students track their own tickets, Department Staff manage only their assigned department queue, and Facilities Admins monitor campus-wide triage, building hotspots, and SLA compliance trends.

---

## Architecture Overview

```text
+-------------------------------------------------------------------------+
|                           CampusMitra Web App                           |
+-------------------------------------------------------------------------+
|  Landing Experience (Public)                                            |
|   ├── HeroTicketPreview  <── LiveSlaCountdownLeaf (React.memo 1s tick)  |
|   └── PlatformBentoGrid  (KPI rings, status pills, 6 facility domains)  |
+-------------------------------------------------------------------------+
|  Role-Scoped Portal Shell (AppShell + AccessRestricted Guard)           |
|   ├── Student (/dashboard, /report, /my-tickets, /profile)              |
|   ├── Staff   (/dashboard, /department-tickets, /profile)               |
|   └── Admin   (/dashboard, /admin, /analytics, /profile)                |
+-------------------------------------------------------------------------+
|  React State, Firebase & Persistence Hooks (src/hooks/)                  |
|   ├── useAuth    (Instant Zero-Login Student / Staff / Admin Profiles)   |
|   ├── useTickets (Firestore Sync + Storage Uploads + Local Fallback)    |
|   ├── useRouter  (Client SPA History Router)                            |
|   └── useTheme   (Light & Dark Theme Persistence)                       |
+-------------------------------------------------------------------------+
|  Pure Domain, AI, Firebase & Security Modules (src/lib/ — Node Tested)  |
|   ├── routing-engine.ts   (Hybrid Gemini AI + deterministic fallback)   |
|   ├── ticket-storage.ts   (Firestore/localStorage sync & transitions)   |
|   ├── analytics-engine.ts (SLA compliance, hotspots, dept turnaround)   |
|   ├── rbac.ts             (Route guards, nav menus, ticket visibility)  |
|   ├── photo-upload.ts     (MIME/size checks, canvas re-enc., Storage)   |
|   ├── sanitize.ts         (Text/filename sanitization, safe image src)  |
|   ├── validation.ts       (Form field validators for photo/text intake) |
|   ├── firebase.ts         (Safe Firestore & Storage client init)        |
|   ├── firebase-config.ts  (Env / applet config resolution + demo mode)  |
|   └── firebase-errors.ts  (Structured Firestore permission diagnostics) |
+-------------------------------------------------------------------------+
```

### Folder Structure

```text
.env.example                         # Firebase VITE_FIREBASE_* & optional VITE_GEMINI_API_KEY template
eslint.config.mjs                    # Security rules linter (@firebase/eslint-plugin-security-rules)
firebase-applet-config.example.json  # Safe Firebase Web SDK config template (copy locally or use .env.local)
firebase-blueprint.json              # Firestore collections & schema definitions
firestore.rules                      # Hardened field-level Firestore security rules
src/
├── app/                         # Route-level pages
│   ├── admin/                   # Admin campus-wide ticket triage
│   ├── analytics/               # Admin SLA compliance & hotspot analytics
│   ├── dashboard/               # Role-tailored overview dashboard
│   ├── department-tickets/      # Staff department-scoped ticket queue
│   ├── landing/                 # Public landing page
│   ├── my-tickets/              # Student personal & upvoted tickets
│   ├── profile/                 # Persona & department details
│   └── report/                  # Student-only 3-step Photo/Text wizard
├── components/
│   ├── dashboard/               # DashboardKpiGrid, DashboardRecentFeed (memoized role panels)
│   ├── landing/                 # HeroTicketPreview, LiveSlaCountdownLeaf, PlatformBentoGrid
│   ├── layout/                  # AppShell, AccessRestricted, BrandLogo, ErrorBoundary, LandingNavbar, ThemeToggle
│   ├── report/                  # ReportStepIndicator, ReportLocationFields, ReportPhotoDropzone, LiveRoutingPreviewCard, DuplicateMatchModal, report-constants
│   ├── tickets/                 # TicketDetailDrawer (focus-trapped), TicketSlaBar, TicketStatusBadge
│   └── ui/                      # Button, Card, Badge, Input, Select, Textarea, Motion, Skeleton, EmptyState
├── hooks/                       # useAuth, useTickets, useRouter, useTheme
├── lib/                         # Pure TypeScript engines, AI/Firebase modules & Node unit tests
│   ├── firebase.ts              # Safe Firebase Firestore & Storage initialization
│   ├── firebase-config.ts       # Env / applet config resolution & demo fallback logic
│   ├── firebase-config.test.ts  # Unit tests for config resolution & Firestore error metadata
│   ├── firebase-errors.ts       # Structured Firestore permission error diagnostics
│   ├── ticket-storage.ts        # Firestore/localStorage persistence, seeding & state transitions (+ .test.ts)
│   ├── routing-engine.ts        # Hybrid Gemini AI + deterministic routing, SLA & duplicates (+ .test.ts)
│   ├── analytics-engine.ts      # SLA compliance, building hotspots & turnaround (+ .test.ts)
│   ├── rbac.ts                  # Route guards, nav scoping & ticket permissions (+ .test.ts)
│   ├── photo-upload.ts          # MIME/size validation, EXIF-stripping re-encode & Storage (+ .test.ts)
│   ├── sanitize.ts              # Text/filename sanitization & safe image source checks
│   ├── validation.ts            # Photo/Text report & credential field validation (+ .test.ts)
│   ├── workflow.test.ts         # End-to-end & edge-case tests (XSS, photos, AI fallback, SLA, RBAC)
│   └── seed-data.ts             # Demo campus ticket & persona fixtures
└── types/                       # Shared domain TypeScript interfaces (index.ts)
```

---

## Hybrid AI Routing, Cloud Firestore & Storage Setup

CampusMitra combines **optional Gemini AI classification** (`@google/genai` with instant deterministic fallback), **Cloud Firestore** real-time cross-device ticket sync, and **Firebase Storage** photo evidence uploads—while preserving automatic offline/local fallback when credentials are unconfigured or `VITE_FIREBASE_DEMO_MODE=true`.

### 1. Environment Variables

Copy `.env.example` to `.env.local` to configure optional Gemini AI routing and Firebase credentials:

```env
# Optional: Gemini AI hybrid issue classifier (instant deterministic fallback when unset or >2.5s)
VITE_GEMINI_API_KEY="MY_GEMINI_API_KEY"

VITE_FIREBASE_API_KEY="YOUR_FIREBASE_API_KEY"
VITE_FIREBASE_AUTH_DOMAIN="your-project-id.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="your-project-id"
VITE_FIREBASE_STORAGE_BUCKET="your-project-id.firebasestorage.app"
VITE_FIREBASE_MESSAGING_SENDER_ID="YOUR_MESSAGING_SENDER_ID"
VITE_FIREBASE_APP_ID="1:000000000000:web:0000000000000000000000"
# Optional: named Firestore database ID (omit for "(default)")
VITE_FIREBASE_DATABASE_ID=""
# Optional: force local demo mode even when Firebase config is present
VITE_FIREBASE_DEMO_MODE="false"
```

- **Hybrid AI Routing (`src/lib/routing-engine.ts`):** When `VITE_GEMINI_API_KEY` is configured, `predictIssueRoutingWithAI()` calls `gemini-4-hydrogen` with structured JSON output (`responseSchema`), photo `inlineData` (when attached), and active duplicate candidates to generate a category, priority/SLA tier, 1-sentence technician diagnostic note, and semantic duplicate explanation. If the key is absent, offline, or latency exceeds `2.5s`, it immediately returns the deterministic keyword routing result and logs `[CampusMitra] Routing engine: Gemini AI` or `[CampusMitra] Routing engine: Deterministic fallback`. *(Production note: proxy Gemini API requests through a server-side `/api/*` route so secrets are never shipped in browser bundles.)*
- **Firebase Config Precedence (`src/lib/firebase-config.ts`):**
  1. `VITE_FIREBASE_DEMO_MODE="true"` → local demo mode (`localStorage` + seeded campus tickets).
  2. Valid `VITE_FIREBASE_*` environment variables → live Firebase (recommended for GitHub/CI and production deployments).
  3. Optional local gitignored config copied from `firebase-applet-config.example.json` (when present with non-placeholder values) → live Firebase.
  4. Missing or placeholder values → safe local demo mode so previews, CI builds, and unit tests always work out of the box without committing credentials.

### 2. Hardened Firestore Collections & Field-Level Security Rules

- **Schema Blueprint:** Defined in `firebase-blueprint.json`:
  - `/tickets/{ticketId}` — Campus facility tickets with required normalized fields (`id`, `title`, `description`, `department`, `priority`, `status`, `building`, `room`, `createdAt`, `slaDeadline`, `upvotes`, `mergedCount`) alongside auto-routing metadata, timeline audit entries, and HTTPS Storage photo references (no raw base64 blobs or reporter email PII).
  - `/meta/seed` — Write-once idempotent sentinel preventing duplicate initial seeding.
  - `/users/{userId}` and `/admins/{userId}` — Locked down (`allow read, write: if false`).
- **Hardened Security Rules (`firestore.rules`):** Enforces default-deny global fallback, strict `hasAll` / `hasOnly` field allowlists (blocking arbitrary extra fields), enum validation for `department`, `priority`, and `status`, string length caps (`title <= 140`, `description <= 2000`, `building <= 100`, `room <= 80`), non-negative integer bounds on `upvotes` and `mergedCount` (`0..500`), immutable creation metadata (`id`, `reporterId`, `createdAt`), and `allow delete: if false` to prevent unauthorized ticket deletion while preserving zero-login hackathon evaluation. Lint rules locally with `npx eslint firestore.rules`.
- **Firebase Storage:** Uploads validated, EXIF-stripped JPEG photos (max 3 per ticket, ≤ 5 MB) under sanitized `ticket-photos/{userId}/{ticketId}/{photoId}.jpg` paths with automatic local fallback.

---

## Role-Based Access Control (RBAC)

CampusMitra enforces strict route guards (`canAccessRoute`), navigation scoping (`SIDEBAR_NAV_BY_ROLE`, `MOBILE_NAV_BY_ROLE`), ticket visibility (`getVisibleTicketsForUser`), and status-transition permissions (`canManageTicketStatus`):

| Capability / Route | Student | Department Staff | Facilities Admin |
| :--- | :---: | :---: | :---: |
| **Report Issue** (button, sidebar, FAB, `/report`) | Allowed | Hidden & Blocked | Hidden & Blocked |
| **Dashboard** (`/dashboard`) | Student view | Dept summary view | Full ops overview |
| **My Tickets** (`/my-tickets`) | Own + upvoted | Blocked | Allowed |
| **Department Tickets** (`/department-tickets`) | Blocked | Assigned dept only | Allowed |
| **All Campus Tickets** (`/admin`) | Blocked | Blocked | All departments |
| **SLA Analytics** (`/analytics`) | Blocked | Blocked | Full analytics |
| **Update Ticket Status** | Denied | Own department only | Any campus ticket |

Unauthorized URLs display a clean `AccessRestricted` fallback with a one-click redirect back to the user's dashboard.

---

## SLA Policy Tiers

| Priority | Trigger Examples | Resolution Target |
| :--- | :--- | :---: |
| **Critical** | Sparks, short circuit, smoke, flooding, gas leak, emergency | `4 hours` |
| **High** | Outage, Wi-Fi dropping, tripped breaker, water leak, offline equipment | `12 hours` |
| **Medium** | Standard hardware faults, dining/mess maintenance, room repairs | `24 hours` |
| **Low** | Minor requests and low-impact upkeep | `48 hours` |

---

## Security Architecture, Performance & Accessibility

- **Database Security Rules (`firestore.rules`):** Default-deny rules enforcing strict field-level schema validation (`hasAll` + `hasOnly`), enum checks (`department`, `priority`, `status`), string length caps (`title <= 140`, `description <= 2000`), non-negative integer bounds (`upvotes`, `mergedCount` in `0..500`), `allow delete: if false`, locked `/users` and `/admins` collections, and bounded `limit <= 50` list queries—linted with `@firebase/eslint-plugin-security-rules`.
- **Safe Firebase Configuration (`src/lib/firebase-config.ts`):** Rejects unconfigured or placeholder env strings (`MY_*`, `my-project*`, `remixed-project-id`), respects `VITE_FIREBASE_DEMO_MODE=true`, and cleanly isolates Node unit tests from browser SDK globals.
- **Safe Photo Upload Pipeline (`src/lib/photo-upload.ts`):** Enforces a strict MIME allowlist (`image/jpeg`, `image/png`, `image/webp`), a `5 MB` per-file ceiling, and a maximum of 3 photos per issue. Images are re-encoded through an off-screen `<canvas>` to strip EXIF metadata, uploaded to Firebase Storage under sanitized `ticket-photos/{userId}/` paths (with graceful local fallback), and transient `blob:` preview object URLs are revoked immediately on removal and component unmount.
- **Input Sanitization & Safe Rendering (`src/lib/sanitize.ts`):** All user-entered text fields and filenames pass through `sanitizeText()` and `sanitizeFileName()` before persistence. Rendered thumbnails and lightboxes verify every image URI with `isSafeImageSource()` (permitting only raster base64 data URLs, `blob:` URLs, and verified HTTPS Firebase Storage URLs).
- **Resilient Runtime Error Handling (`src/components/layout/ErrorBoundary.tsx`):** Wraps the application root to catch unexpected render or permission errors gracefully with a clean recovery action instead of an unhandled crash screen.
- **Zero Unnecessary Re-Renders:** Derived ticket filters, department counts, SLA summaries, and context values are memoized via `useMemo`/`useCallback` alongside `React.memo` leaves (`LiveSlaCountdownLeaf`, `DashboardKpiGrid`, `DashboardRecentFeed`, `ReportStepIndicator`, `ReportLocationFields`, `DuplicateMatchModal`, `ThemeToggle`).
- **Keyboard & Screen-Reader Ready:** Visually-hidden `Skip to main content` links in `AppShell` and `LandingNavbar`, explicit `aria-label`/`aria-pressed`/`aria-current` attributes and visible keyboard focus rings on all icon buttons, theme toggles, and role switchers, full `Tab` focus trapping and `Escape` dismissal in `TicketDetailDrawer`, `aria-live="polite"` status announcements, and `prefers-reduced-motion` support.

---

## Development, Testing & Build Commands

```bash
# 1. Install dependencies
npm install

# 2. Start local development server (http://localhost:3000)
npm run dev

# 3. Run all 64 automated unit & workflow tests (hybrid AI routing, ticket storage, XSS/photo security, SLA, analytics, RBAC, Firebase config)
npm test

# 4. Run strict TypeScript type-check (strict, noUnusedLocals, noUnusedParameters)
npm run lint

# 5. Lint Firestore security rules
npx eslint firestore.rules

# 6. Build production bundle
npm run build
```

### Verification Status

| Check | Command | Status |
| :--- | :--- | :--- |
| Automated Unit & Workflow Tests | `npm test` | Passing (64/64 tests across 8 test files) |
| Strict TypeScript Check | `npm run lint` | Passing (0 errors) |
| Firestore Security Rules Lint | `npx eslint firestore.rules` | Passing (0 errors, 0 warnings) |
| Production Bundle Build | `npm run build` | Passing |
