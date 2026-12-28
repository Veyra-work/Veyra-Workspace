# VEYRA Workspace — Existing Functionality Audit (`EXISTING_FUNCTIONALITY_AUDIT.md`)

**Audit Date:** 2026-12-28 (IST)  
**Baseline Root:** `c:\Users\taras\Documents\veyra-workspace` (from `VEYRA_WORKSPACE_COMPLETE_SOURCE_HANDOVER.zip`)  
**Verification Scope:** Static code & SQL review, `npm ci`, `tsc --noEmit`, `eslint .`, `vitest run` (`20/20`), `next build` (`27` routes), live local HTTP probes, and headless browser checks against `http://127.0.0.1:3000`.  
**Environment Constraint:** No live Supabase project, Resend API key, or Vercel deployment is connected yet.

---

## Classification Key

| Status | Meaning |
|---|---|
| **Fully Implemented (Locally Verified)** | Real code runs cleanly and was verified locally without requiring external cloud credentials |
| **Demo-Only Functionality** | Runs exclusively in client-side React memory with fictional data; isolated from Supabase, email, and storage |
| **Implemented (Externally Unverified)** | Real backend/UI code is built and compiles cleanly, but end-to-end execution requires live Supabase, Resend, or Vercel |
| **Missing Functionality** | Documented in `RBAC_MATRIX.md` / `REQUIREMENTS.md` / blueprints, or expected for full CRUD, but not implemented yet |

---

## 1. Fully Implemented (Locally Verified)

| Area | Route(s) / Module(s) | Notes |
|---|---|---|
| **Auth Visual Shell & Branding** | `/login`, `/forgot-password`, `/invite/[token]` (`src/components/brand/veyra-logo.tsx`, `src/components/features/auth/*`) | Always exposes accessible intact `VEYRA`; Password & Magic-Link tabs; `setup=pending` hint when Supabase env is absent; invalid/unconfigured invite state renders cleanly |
| **Optical Liquid Glass & Design System** | `src/app/globals.css`, `src/app/layout.tsx`, `src/components/ui/liquid-glass.tsx` | Tailwind v4 tokens, masked prismatic rim, specular highlight, Chromium-gated SVG refraction (`public/glass/veyra_squircle_normal_128.png`), `prefers-reduced-transparency` & `prefers-reduced-motion` overrides |
| **3D Scenes & Fallback System** | `src/components/three/*` | 100% procedural Three.js/R3F/Drei scenes (**S1** Convergence Relic, **S2** Workspace Pulse, **S3** Department Constellation), lazy `next/dynamic(..., { ssr: false })`, quality tiering, `<SceneErrorBoundary>`, matched SVG fallbacks |
| **Unconfigured Route & API Guards** | `src/proxy.ts`, `/api/files/signed-url`, `/api/cron/reminders` | Verified live: `/`, `/tasks` return `307` when unconfigured; `/api/files/signed-url` returns `503` JSON; `/api/cron/reminders` returns `401` without valid Bearer `CRON_SECRET` |
| **Unit & Static SQL Integrity Tests** | `tests/unit/core.test.ts`, `tests/unit/security-and-sql.test.ts` | `20/20` passing: `Asia/Kolkata` timezone math, Zod validation, MIME allowlist & filename sanitization, HTML/XSS escaping, email dev filter, static RLS/bucket/seed checks, cron auth guard |

---

## 2. Demo-Only Functionality (`/demo/*`, Isolated Client Memory)

Gated by `NEXT_PUBLIC_DEMO_PREVIEW !== 'false'` (`src/app/demo/layout.tsx`). Zero Supabase, Resend, or Storage calls. State resets on reload.

| Route | Interactive Behavior | Notable Caveats |
|---|---|---|
| `/demo` | Welcome banner with S2 3D Pulse, KPIs, sample tasks, team progress, announcements | `Due This Week: 3` and `Overdue (Sample): 0` are hardcoded (`src/app/demo/page.tsx:50-51`) |
| `/demo/tasks` | `@dnd-kit` Kanban (`To Do` / `In Progress` / `Review` / `Done`), separate `Blocked` indicator, List toggle, search & team filter | No create-task modal or `/demo/tasks/[id]` detail page |
| `/demo/teams` | Interactive S3 3D Constellation + Grid toggle + inline preview bar | — |
| `/demo/content` | Read-only Official & Founder editorial cards/list with stage filters | — |
| `/demo/updates` | Read-only `Done` / `Doing` / `Stuck` sample report preview | Literal `\n` characters render inside textarea strings (`src/app/demo/updates/page.tsx:18-26`) |
| `/demo/meetings` | Displays `DEMO_MEETINGS[0]` with local duplicate-safe `Convert to task` toggle | Hardcodes `'DEMO-107'` on convert (`src/app/demo/meetings/page.tsx:52`) |
| `/demo/notifications` | Unread alert center with local mark-read & mark-all-read | — |
| `/demo/settings` | Demo isolation notice + 3D asset credits (`THREE_D_CREDITS`) | — |

---

## 3. Implemented (Externally Unverified — Requires Live Supabase / Resend / Vercel)

| Area | Route(s) / Module(s) | Pending Live Verification |
|---|---|---|
| **Auth, Magic Link & Invitations** | `src/app/actions/auth.ts`, `src/app/api/auth/callback/route.ts`, `scripts/bootstrap-owner.ts` | Public sign-up disabled test, real invite email → accept → login roundtrip, rollback verification, suspended user revocation |
| **Database Schema, RLS & RPCs** | `supabase/migrations/0001..0003.sql`, `supabase/seed.sql`, `supabase/config.toml` | 21 tables, 12 enums, RLS, triggers, `convert_action_item_to_task`, `mark_all_notifications_read`, `workspace-attachments` private bucket (`npm run test:live-rls`) |
| **Task Management & Realtime Kanban** | `/tasks`, `/tasks/[id]`, `/my-tasks`, `src/app/actions/tasks.ts` | 2-session Supabase Realtime sync, persistence, member field-tamper denial trigger, blocked escalation alerts |
| **Private File Attachments** | `/api/files/signed-url`, `TaskDetailClient` | Real XHR upload, 60s signed download URLs, SVG/HTML rejection, unauthorised denial, orphan cleanup *(see High-severity bugs in `TECHNICAL_DEBT.md` before enabling live!)* |
| **Teams, Goals & Announcements** | `/teams`, `/teams/[slug]`, `src/app/actions/workspace.ts` | Team creation, head/member assignment, goals creation, workspace vs team announcement scoping & pinning |
| **Content Calendar** | `/content`, `src/components/features/content/content-calendar-client.tsx` | Official & Founder account CRUD, manual stage pipeline (`idea → script → edit → approval → posted`) |
| **Weekly Updates** | `/updates`, `src/components/features/updates/weekly-updates-client.tsx` | `Asia/Kolkata` week boundaries & Friday 18:00 deadline, draft/submit/revision, missing-update badges, review flow |
| **Meetings & Action Items** | `/meetings`, `/meetings/[id]`, `convert_action_item_to_task` RPC | Concurrent double-click conversion atomicity & meeting link preservation |
| **Notifications & Scheduled Reminders** | `/notifications`, `/api/cron/reminders`, `src/lib/email/resend.ts`, `src/lib/notifications/service.ts` | Live Resend delivery (`APP_EMAIL_MODE=test` + `EMAIL_ALLOWLIST`), delivery logging, double-run cron idempotency |
| **Owner Settings & Audit Logs** | `/settings`, `src/app/actions/settings.ts` | Invites, role/status/team matrix, `Asia/Kolkata` settings update, immutable `audit_logs` reads |

---

## 4. Missing Functionality

| Category | Missing Item | Reference |
|---|---|---|
| **Tasks** | Delete / archive task action & UI | `RBAC_MATRIX.md` |
| **Tasks** | Edit / soft-delete task comments | `RBAC_MATRIX.md` |
| **Teams** | Archive team action & UI; edit/delete existing team goals | `RBAC_MATRIX.md`, `team-detail-client.tsx` |
| **Announcements** | Edit / delete announcement actions & UI | `RBAC_MATRIX.md` |
| **Content Calendar** | Delete content items/accounts; prev/next month navigation (locked to current month) | `RBAC_MATRIX.md`, `content-calendar-client.tsx` |
| **Weekly Updates** | Week picker UI (server reads `?week=` but client lacks picker) | `weekly-updates-client.tsx` |
| **Meetings** | Delete meeting; edit/delete meeting action items | `meeting-detail-client.tsx` |
| **Settings / Audit** | Audit log actor name lookup/display; timezone dropdown/datalist helper | `settings/page.tsx:32`, `settings-client.tsx:423` |
| **Global Search** | Command palette (`⌘K`) searches only 9 static nav links (no task/team/meeting search) | `workspace-shell.tsx:126` |
| **External 3D Assets** | Optional CC BY 4.0 GLB models (`Quantum Knot`, `Torus Knot`), Poly Haven HDRIs, ambientCG metal PBR maps not downloaded/bundled | `3D_ASSET_MANIFEST.md` |
| **Demo Parity** | Demo mirrors of task creation modal, `/demo/tasks/[id]`, `/demo/teams/[slug]`, `/demo/meetings/[id]`, and valid-token invite preview | `REVIEW_EVIDENCE/README.md` |
| **Automated E2E** | No Playwright E2E suite in repository (only unit/SQL tests + opt-in `live-rls-verify.mjs`) | `IMPLEMENTATION_PLAN.md` |
