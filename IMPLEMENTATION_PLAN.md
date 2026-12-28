# VEYRA Workspace — Phased Implementation Plan (`IMPLEMENTATION_PLAN.md`)

**Execution Rule:** Do not skip phases, do not mark partial features complete, and update `PROJECT_STATUS.md` and `RECOVERY_STATE.md` at the end of every phase. Implementation begins **only after Owner approval** of this blueprint.

---

## Phase 1 — Foundation & Design Tokens
- **Objectives:** Scaffold Next.js 16 + React 19 + TS strict + Tailwind v4 + shadcn/ui; verify `zod`/`@hookform/resolvers`/`lucide-react`/`@react-three/fiber@9`/`@react-three/drei@10`/`@dnd-kit` peer compatibility; implement `src/lib/env.ts`, `globals.css` design tokens, `LiquidGlass`, `VeyraLogo` (accessible intact `VEYRA`), typography, and Supabase local/remote SQL migrations (`0001_init_schema.sql`, `0002_rls_and_triggers.sql`, `0003_rpcs.sql`, `seed.sql` structural-only).
- **Exit Gate:** `typecheck`, `lint`, `build` green; migrations apply cleanly to Supabase; zero secrets committed; `PROJECT_STATUS.md` & `RECOVERY_STATE.md` updated.

## Phase 2 — Authentication, Invitations & Permissions
- **Objectives:** Disable public signup; build `scripts/bootstrap-owner.ts`; implement `@supabase/ssr` client/server/admin boundaries, `proxy.ts`, `/login`, `/forgot-password`, `/invite/[token]` (all states: valid/expired/revoked/used/invalid), logout, suspension kill-switch, Owner member/invite management server actions, and `audit_logs`.
- **Exit Gate:** Real automated RLS/HTTP tests prove unauth/suspended denied, public signup blocked, invite single-use + hash-only storage works, Owner bootstrap succeeds idempotently.

## Phase 3 — Application Shell, Liquid Glass & 3D Architecture
- **Objectives:** Build collapsible navy desktop sidebar (9 routes + user profile/role), sticky slim top bar (`Cmd/Ctrl+K` trigger, bell), mobile bottom nav + drawer; fetch & optimize verified CC0/CC-BY assets (updating `3D_ASSET_MANIFEST.md` with exact measured byte/poly stats); generate original `veyra_squircle_normal_128.png`; build quality-tier detector, `<SceneErrorBoundary>`, SVG fallbacks, **S1 Convergence Relic** on Auth, **S2 Workspace Pulse** compact header banner on Dashboard, and **Settings → 3D Credits & Quality** dialog.
- **Exit Gate:** Login & shell verified with WebGL ON and WebGL OFF; mobile nav verified at `320px` & `390px`; zero horizontal overflow; reduced-motion/transparency verified.

## Phase 4 — Task Management & Kanban
- **Objectives:** Build `/tasks` (Kanban via `dnd-kit` + List View toggle + search + multi-filters), real-time Supabase subscriptions, `/tasks/[id]` + slide-over Liquid Glass Task Inspector, `is_blocked` conditional toggle with mandatory `blocker_reason`, private Storage attachments with progress bar/preview/signed download/delete, comments, `task_activity` timeline, `/my-tasks`, and `Home Dashboard` real DB metrics.
- **Exit Gate:** Drag-and-drop & list status updates persist; blocked requires reason & triggers Head+Owner alerts; Member cannot reassign/tamper protected fields (verified via direct server/DB tests); private attachments blocked from unauthorised users.

## Phase 5 — Teams, Goals & Announcements
- **Objectives:** Build `/teams` with **S3 Department Constellation** (3 motifs) + synced non-3D card grid toggle; `/teams/[slug]` showing head, members, goals CRUD, real task progress breakdown, pending/blocked counts, and team weekly updates; Owner team assignment tools; organisation-wide & team-scoped Announcements with pinning and optional private attachment.
- **Exit Gate:** Owner creates team goals/assigns head/members; Team Head posts only to headed team; Member sees only authorised teams & announcements; Constellation click/hover matches HTML card parity.

## Phase 6 — Content Calendar & Weekly Updates
- **Objectives:** Build `/content` with `content_accounts` (`official` / `founder`), Monthly/Weekly/List views, stage pipeline (`Idea → Script → Edit → Approval → Posted`, manual only), filters, preview drawer, responsive form; build `/updates` with `Done` / `Doing` / `Stuck` editor, autosave draft, submission history, `Asia/Kolkata` deadline calculation, missing-update badges, Owner/Head review workflow, and configurable policy settings.
- **Exit Gate:** Full CRUD across Month/Week/List; manual `Posted` never calls external APIs; weekly update boundaries respect `Asia/Kolkata`; review access restricted to Head/Owner.

## Phase 7 — Meetings, Notifications & Scheduled Jobs
- **Objectives:** Build `/meetings` & `/meetings/[id]` (agenda, notes, decisions, participants, action items) with atomic RPC `"Convert to Task"` preserving meeting link & preventing duplicates; build `/notifications` + top-bar popover (unread count, mark read, mark all read, filters, deep links); wire Resend email wrapper with `EMAIL_ALLOWLIST` dev safety filter, `notification_deliveries` logging, and `/api/cron/reminders` (`CRON_SECRET` protected) + Vercel Cron config.
- **Exit Gate:** Double-clicking Convert creates exactly 1 task; all 5 alert events fire once per `dedupe_key`; dev emails never leave allowlist; cron rejects missing/bad secret with `401`.

## Phase 8 — Responsive Refinement, Accessibility & Motion Polish
- **Objectives:** Audit and polish **all 9 breakpoints** (`320`, `360`, `390`, `414`, `768`, `1024`, `1366`, `1440`, `1920`); audit WCAG AA contrast, focus traps, keyboard Kanban navigation, ARIA labels (`VEYRA` intact everywhere), motion choreography consistency, `prefers-reduced-motion` / `prefers-reduced-transparency`, and visual polish across every empty/loading/error state.
- **Exit Gate:** Zero clipping/overflow/contrast defects across all 9 widths; visual review confirms cohesive luxury craftsmanship.

## Phase 9 — Testing & Deployment Preparation
- **Objectives:** Run unit tests (Zod, timezone math, RBAC helpers), integration/RLS matrix tests using real Owner/Team Head/Member/Suspended accounts, Playwright E2E suite (desktop + mobile + WebGL-disabled mode), `tsc --noEmit`, `eslint`, `next build`, security header & secret-scan check, complete `README` / deployment env guide, and capture desktop & mobile verification screenshots.
- **Exit Gate:** All checks in `ACCEPTANCE_CRITERIA.md` pass with recorded evidence.
