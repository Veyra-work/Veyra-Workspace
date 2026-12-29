# VEYRA Workspace — System Architecture (`ARCHITECTURE.md`)

> **Takeover Baseline Note (2026-12-28 — Updated Post-Phase 1):** Original architecture blueprint below is preserved intact. Verified implementation variances vs. the blueprint:
> - **App routes:** `27` total compiled routes including the isolated client-only `/demo/*` preview (`8` routes, gated by `NEXT_PUBLIC_DEMO_PREVIEW !== 'false'`).
> - **3D assets:** Active scenes (**S1**, **S2**, **S3**) render 100% procedural Three.js/R3F geometry with Drei `<Lightformer>` studio lighting. `public/models/`, `public/hdri/`, and `public/textures/` are **not bundled** yet (`public/` contains `icon.svg` and `glass/veyra_squircle_normal_128.png`).
> - **Cron schedule:** `vercel.json` is set to daily `0 3 * * *` (`08:30 IST`) for Vercel Hobby/Pro compatibility (see `TECHNICAL_DEBT.md` `TD-08`).
> - **Migrations:** `0001_init_schema.sql`, `0002_rls_and_triggers.sql`, `0003_rpcs.sql`, forward hardening migration `0004_phase1_security_hardening.sql`, `0005_meetings_select_returning_fix.sql` (live-verified on Supabase Cloud staging `iikxkqtjupjmdvlypozy`: `33/33` DB + `22/22` E2E workflow checks passing), and forward migration `0006_final_completion.sql` (recoverable archive/restore for `tasks`, `content_items`, `meetings` — ready to apply via SQL Editor).
> - **Final Completion Features (`v1.0` candidate):** RLS-enforced PostgreSQL `ILIKE` workspace search (`src/app/actions/search.ts`), task comment edit/soft-delete, recoverable archive/restore across tasks/content/meetings, Owner-visible suspended member management + one-time manual invitation/recovery link workflow (`PD-02`), `cleanupExpiredUploadIntents()` wired into `/api/cron/reminders`, lightweight Supabase Realtime notification updates, and shared `DemoWorkspaceProvider` state across `/demo/*`.
> - **Storage upload/download lifecycle:** Two-phase `attachment_upload_intents` (`src/lib/storage/paths.ts`, `src/lib/storage/reconcile.ts`); download mode resolves strictly by `attachmentId`/`entityId` (legacy `storagePath` download removed).
> - **Installed vs. active libraries:** Forms currently use `useState` + `useTransition` + Zod (`react-hook-form`, `@hookform/resolvers`, and 8 of 9 `@radix-ui/*` packages are installed but unused).
> - **Audit & reports:** See `EXISTING_FUNCTIONALITY_AUDIT.md`, `TECHNICAL_DEBT.md`, `DEVELOPMENT_ROADMAP.md`, `DECISIONS.md`, `docs/phase-1-security/`, and `PHASE_1_SECURITY_CLOSURE_REPORT.md`.
> - **Permanent Cloud-Only Infrastructure (`DECISIONS.md` `PD-01` & `PD-02`):** No Docker, Docker Desktop, Docker Compose, Podman, WSL2 distros, or standalone local PostgreSQL servers. Infrastructure uses **only** GitHub (`Veyra-work/Veyra-Workspace`), **Supabase Cloud** (separate staging & production projects), and **Vercel**. Notifications run **in-app only** initially (no outbound email provider enabled without explicit approval).

## 1. High-Level Architecture

VEYRA Workspace uses a clean, maintainable **Next.js App Router (v16, React 19, TypeScript strict)** full-stack architecture backed by **Supabase** (PostgreSQL + Auth + Private Storage + Realtime), **Resend** for transactional/reminder emails, and **Vercel** for hosting/scheduled jobs.

```mermaid
flowchart LR
    Browser["Browser Client (React 19 + Tailwind v4 + Liquid Glass + Lazy R3F 3D)"]
    Proxy["Next.js proxy.ts (Session Refresh & Auth Gate)"]
    RSC["Server Components & Layouts"]
    SA["Server Actions (Zod + Auth + Role Guard)"]
    RH["Route Handlers (/api/cron/reminders, /api/files/*, /api/auth/callback)"]
    SupaAuth["Supabase Auth (Public Signup Disabled)"]
    PG["Supabase PostgreSQL (RLS + Triggers + RPCs)"]
    Storage["Supabase Private Storage (Signed URLs)"]
    RT["Supabase Realtime (RLS-Filtered Broadcast/Changes)"]
    Resend["Resend Email API (EMAIL_ALLOWLIST Guard in Dev)"]

    Browser --> Proxy
    Proxy --> RSC
    Proxy --> SA
    Proxy --> RH
    RSC --> PG
    SA --> PG
    SA --> Storage
    SA --> Resend
    RH --> PG
    RH --> Storage
    RH --> Resend
    Browser <--> RT
    Browser <--> SupaAuth
    SA <--> SupaAuth
    RT --> PG
```

---

## 2. Verified Dependency Matrix & Versions

Confirm exact lockfile resolution in Phase 1 before installing. All choices avoid experimental/unnecessary packages:

| Package | Target Version Band | Role | Compatibility Notes |
|---|---|---|---|
| `next` | `^16.5` *(or pinned latest 16.x)* | App Router, RSC, Server Actions, Turbopack | Uses `proxy.ts` instead of legacy `middleware.ts`; async `cookies()`/`headers()`/`params` |
| `react` / `react-dom` | `^19.2–19.3` | UI runtime | Required for Next 16 & R3F v9 |
| `typescript` | `^5.x` (`strict: true`) | Static type safety | Enable `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` where practical |
| `tailwindcss` | `^4.3` | CSS-first design tokens (`@theme inline`) | Paired with `@tailwindcss/postcss` |
| `shadcn/ui` | Latest CLI (`React 19` / `TW v4`) | Accessible Radix primitives | Customised in `src/components/ui/` with `data-slot`, zero `forwardRef` |
| `lucide-react` | `^1.x` *(verify peer compat with React 19)* | Consistent 1.75px stroke icons | Tree-shaken named imports |
| `react-hook-form` | `^7.x` | Form state management | Paired with `@hookform/resolvers` |
| `zod` | `^4.x` *(verify `@hookform/resolvers` v4 support; fall back to `zod@^3.25` if resolver mismatch)* | Shared client/server validation & env schema | Critical: check resolver compatibility in Phase 1 |
| `three` + `@types/three` | Compatible with R3F v9 | WebGL engine | Add `transpilePackages: ['three', '@react-three/drei']` in `next.config.ts` |
| `@react-three/fiber` | `^9.8` | Declarative React 19 Three.js renderer | **Must be v9** (v8 breaks on React 19; v10 is pre-release — avoid) |
| `@react-three/drei` | `^10.7` | HDRI `Environment`, `Lightformer`, `useGLTF` | Matches R3F v9 / React 19 |
| `gsap` | `^3.15` | Camera/ribbon timeline orchestration | Dynamic import or client-only |
| `motion` | `^15.x` | Micro-interactions, `layoutId`, drawers, springs | Import from `motion/react`; wrap in `<MotionConfig reducedMotion="user">` |
| `@dnd-kit/core` + `@dnd-kit/sortable` + `@dnd-kit/utilities` | `@dnd-kit/core@^6.3`, `@dnd-kit/sortable@^10.0` | Accessible Kanban drag-and-drop | Client-island only (`'use client'`); verify React 19 warnings cleanly |
| `@supabase/supabase-js` | `^2.x` | DB/Auth/Storage/Realtime SDK | Server + browser typed clients (`Database` generated types) |
| `@supabase/ssr` | `^0.12` | Cookie-based SSR session management | Async `await cookies()` factory |
| `resend` | `^6.x` | Transactional & reminder emails | Server-only module; gated by `EMAIL_ALLOWLIST` in dev |
| `date-fns` + `@date-fns/tz` | Latest stable | Timezone-safe `Asia/Kolkata` math | Avoids DST/server-UTC drift bugs |

*(Note: Testing stack — `vitest`, `@testing-library/react`, `@playwright/test` — added as `devDependencies` for Phase 9 and incremental unit/RLS verification.)*

---

## 3. Repository & Directory Structure

```text
c:/veyra project 1/
├── *.md                           # 14 planning & tracking documents
├── next.config.ts
├── tsconfig.json
├── package.json
├── vercel.json                    # Cron schedule (if OD-05 = Vercel Cron)
├── supabase/
│   ├── config.toml
│   ├── migrations/                # Version-controlled SQL migrations (0001..000N)
│   └── seed.sql                   # Structural seed ONLY (3 empty teams, default settings — NO fake users)
├── scripts/
│   ├── bootstrap-owner.ts         # One-time secure CLI bootstrap for first Workspace Owner
│   └── generate-normal-map.ts     # Generates public/glass/veyra_squircle_normal_128.png
├── public/
│   ├── icon.svg                   # VEYRA chamfered gold V favicon
│   ├── glass/                     # Squircle normal map
│   ├── models/                    # Optimised CC BY 4.0 GLB models
│   ├── hdri/                      # Adaptive Poly Haven CC0 HDRIs
│   └── textures/                  # 512x512 WebP ambientCG CC0 metal maps
├── src/
│   ├── proxy.ts                   # Next.js 16 session refresh + unauthenticated redirect
│   ├── app/
│   │   ├── globals.css            # TW v4 @theme + Liquid Glass CSS + a11y media rules
│   │   ├── layout.tsx             # Fonts (Cormorant, Manrope, Inter, Jost), SVG refract filter, MotionConfig
│   │   ├── (auth)/
│   │   │   ├── layout.tsx         # Cinematic split 3D auth shell
│   │   │   ├── login/page.tsx
│   │   │   ├── forgot-password/page.tsx
│   │   │   └── invite/[token]/page.tsx
│   │   ├── (workspace)/
│   │   │   ├── layout.tsx         # Server auth + active member check, Sidebar, TopBar, MobileNav
│   │   │   ├── page.tsx           # Home Dashboard (My Work, Pulse 3D banner, Activity)
│   │   │   ├── tasks/
│   │   │   │   ├── page.tsx       # Kanban Board + List View + Filters
│   │   │   │   └── [id]/page.tsx  # Full Task Detail Page
│   │   │   ├── my-tasks/page.tsx
│   │   │   ├── teams/
│   │   │   │   ├── page.tsx       # Interactive 3D Constellation + Card Grid
│   │   │   │   └── [slug]/page.tsx
│   │   │   ├── content/page.tsx   # Content Calendar (Month/Week/List) + Preview Drawer
│   │   │   ├── updates/page.tsx   # Weekly Updates + Team Review
│   │   │   ├── meetings/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [id]/page.tsx  # Agenda, Notes, Decisions, Action Items → Task
│   │   │   ├── notifications/page.tsx
│   │   │   └── settings/page.tsx  # Profile, Workspace Settings, Members, Audit Logs, 3D Credits
│   │   └── api/
│   │       ├── auth/callback/route.ts
│   │       ├── files/signed-url/route.ts
│   │       └── cron/reminders/route.ts
│   ├── components/
│   │   ├── brand/                 # VeyraLogo (always accessible "VEYRA")
│   │   ├── ui/                    # Customised shadcn/ui + LiquidGlass
│   │   ├── layout/                # Sidebar, TopBar, MobileBottomNav, CommandPalette
│   │   ├── three/                 # Lazy R3F scenes, quality tiering, ErrorBoundary, SVG fallbacks
│   │   └── features/              # tasks, teams, content, updates, meetings, announcements, notifications, settings
│   ├── lib/
│   │   ├── env.ts                 # Zod-validated server/client env access
│   │   ├── supabase/
│   │   │   ├── client.ts          # Browser client (anon key only)
│   │   │   ├── server.ts          # Async SSR cookie client (anon key + user JWT)
│   │   │   └── admin.ts           # Service-role client (`import 'server-only'`) — ONLY for invite/bootstrap/cron/storage cleanup
│   │   ├── auth/                  # Session helpers, requireActiveMember(), requireRole()
│   │   ├── email/                 # Resend wrapper + EMAIL_ALLOWLIST guard + VEYRA HTML templates
│   │   ├── timezone.ts            # Asia/Kolkata week/day/overdue utilities
│   │   ├── validation/            # Shared Zod schemas (tasks, teams, content, updates, meetings, invites)
│   │   └── audit.ts               # Helper to write immutable audit_logs
│   └── types/
│       └── database.ts            # Generated via Supabase CLI
└── tests/
    ├── unit/                      # Zod schemas, timezone math, RBAC helpers
    ├── integration/               # RLS policy tests (Owner, Team Head, Member, Suspended, Unauth)
    └── e2e/                       # Playwright desktop + mobile breakpoint flows
```

---

## 4. Security Architecture

### 4.1 Environment Variable Validation (`src/lib/env.ts`)
- **Public (`NEXT_PUBLIC_*`):** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`.
- **Server-Only (`import 'server-only'`):** `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `CRON_SECRET`, `EMAIL_ALLOWLIST` (comma-separated test recipients during dev; empty in dev suppresses all outbound email!), `NODE_ENV`, `APP_EMAIL_MODE` (`test` | `production`).
- `.env.local` is strictly gitignored; `.env.example` documents names only with zero real keys.

### 4.2 Service-Role Isolation
- `src/lib/supabase/admin.ts` starts with `import 'server-only';` — Next.js build fails immediately if any Client Component imports it.
- Used **ONLY** in:
  1. `scripts/bootstrap-owner.ts` (initial Owner creation)
  2. Invitation creation/acceptance & member suspension (`auth.admin.*`)
  3. `/api/cron/reminders` (authenticated via constant-time `CRON_SECRET` Bearer verification)
  4. Auditing & cleanup operations where RLS intentionally forbids direct client writes

### 4.3 Secure Initial Owner Bootstrap
1. Disable **Allow new users to sign up** in Supabase Auth Dashboard (`enable_signup = false`).
2. Populate `.env.local` with real Supabase URL, Anon Key, and Service Role Key (never committed).
3. Run `npm run bootstrap:owner -- --email="<real-owner-email>" --name="<real-owner-name>"` locally or inside a secure CI step.
4. Script checks whether any `workspace_members` row with `role = 'owner'` already exists — if yes, aborts cleanly (idempotent & non-destructive).
5. Script creates the Auth user (or attaches to existing Auth user), inserts `profiles` + `workspace_members(role='owner', status='active')`, writes an `audit_logs` record, and sends a password-setup/recovery link (or accepts interactive secure prompt). Never prints secrets or hardcodes passwords in repo.

### 4.4 Invitation Security Flow
1. Owner submits invite form → Server Action validates Owner role + Zod email/role/teamIds → generates 32-byte CSPRNG token (`crypto.randomBytes(32).toString('base64url')`).
2. Database stores **only SHA-256 hash** (`token_hash`) with `expires_at` (`now() + 72h`).
3. Raw token is embedded once in the emailed invite URL `/invite/<raw_token>` (never logged to console or stored plaintext in DB).
4. Visiting `/invite/<raw_token>` hashes token server-side, verifies not expired/revoked/accepted, and renders safe invite metadata (role, intended team names — NO sensitive internal data or other member lists!).
5. Submitting acceptance runs server-side validation, creates/activates Auth account via `admin.auth.admin.createUser({ email_confirm: true })`, inserts `profiles` + `workspace_members` + `team_members` transactionally, stamps `accepted_at`, signs user in cleanly, and logs `invitation.accepted` in `audit_logs`.

### 4.5 File Attachment Security
- Single private bucket `workspace-attachments` (no public read!).
- Path format: `tasks/<task_id>/<uuid>-<sanitized_filename>` (also `announcements/<announcement_id>/...`, `content/<content_item_id>/...`).
- Allowed MIME allowlist: `application/pdf`, `image/png`, `image/jpeg`, `image/webp`, `image/gif`, `text/plain`, `text/markdown`, `text/csv`, `application/vnd.openxmlformats-officedocument.*`, `application/zip`. **Explicitly block** `image/svg+xml`, `text/html`, executables, scripts (XSS prevention).
- Server verifies user authorisation on the parent entity before issuing a **60-second signed upload/download URL** via `/api/files/signed-url` (never exposing permanent public URLs).
- Max size: `25 MB` enforced in both Storage bucket config and server check.

### 4.6 Realtime, Caching & Reliability
- Supabase Realtime listens to `tasks`, `task_comments`, `notifications`, and `announcements` filtered strictly by RLS policies.
- Server Components fetch fresh data with targeted `revalidatePath` / `revalidateTag` on Server Action mutation (Next.js 16 explicit caching semantics — zero stale cross-user cache leaks!).
- Idempotency: action buttons disable while pending, forms carry client request UUIDs where needed (`notifications.dedupe_key`, `meeting_action_items.converted_task_id UNIQUE`).
- Safe error handling: map database/Supabase error codes to calm user-facing messages; log structured server details without leaking stack traces, SQL, or tokens to clients.
- HTTP Security Headers in `next.config.ts`: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and strict `Content-Security-Policy` tuned for Supabase + Resend assets + WebGL/fonts.

---

## 5. Scheduled Reminder Pipeline (`/api/cron/reminders`)

```mermaid
flowchart TD
    Trigger["Vercel Cron / pg_cron (Bearer CRON_SECRET)"] --> Auth["Constant-Time Secret Check"]
    Auth --> Settings["Load workspace_settings (timezone='Asia/Kolkata', deadline day/time)"]
    Settings --> Scan1["Find tasks due tomorrow (in workspace TZ)"]
    Settings --> Scan2["Find overdue incomplete tasks (in workspace TZ)"]
    Settings --> Scan3["If past weekly deadline: find active members missing weekly_updates"]
    Scan1 & Scan2 & Scan3 --> Dedupe["INSERT INTO notifications ON CONFLICT (dedupe_key) DO NOTHING"]
    Dedupe --> Email["For each new notification: check user email pref + EMAIL_ALLOWLIST"]
    Email --> Send["Send via Resend (or log suppressed_dev_filter)"]
    Send --> Track["Update notification_deliveries status & error_message"]
```

Dedupe key examples:
- `task_due_tomorrow:<task_id>:<YYYY-MM-DD>:<recipient_id>`
- `task_overdue:<task_id>:<YYYY-MM-DD>:<recipient_id>` *(daily digest/reminder max once per day, or once per threshold — confirm cadence!)*
- `task_blocked:<task_id>:<blocked_event_uuid>:<recipient_id>`
- `weekly_update_missing:<week_start_date>:<member_id>`
- `task_assigned:<task_id>:<assigned_event_uuid>:<recipient_id>`
