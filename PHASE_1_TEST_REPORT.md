# VEYRA Workspace — Phase 1 Test & Verification Report (`PHASE_1_TEST_REPORT.md`)

**Date:** 2026-12-29 (IST)  
**Branch:** `feat/phase-1-security-hardening`

---

## 1. Automated Command Results (Actual Executed Evidence)

| Check | Command | Exit Code | Result |
|---|---|---|---|
| TypeScript | `npm run typecheck` | `0` | Clean (`strict`, `noUncheckedIndexedAccess`) |
| ESLint | `npm run lint` | `0` | `0` errors, `0` warnings |
| Automated Tests | `npm run test` | `0` | **42 / 42 passed** (`core.test.ts`: 8, `phase1-security.test.ts`: 22, `security-and-sql.test.ts`: 12; non-blocking Vite CJS notice on `vitest.config.ts`) |
| Production Build | `npm run build` | `0` | **27 routes** + `ƒ Proxy (Middleware)` compiled via Turbopack (rebuilt cleanly against `.env.local`) |
| Demo Isolation Scan | PowerShell `Select-String` across `src/app/demo`, `src/components/features/demo`, `src/lib/demo` | `0` | **0 real imports** (only 2 explanatory UI prose strings referencing Supabase) |
| Live Supabase Cloud Staging | `node --env-file=.env.local tests/integration/live-rls-verify.mjs` | `0` | **36 / 36 passed, 0 failed** against `iikxkqtjupjmdvlypozy` (`ap-south-1`) + local Next.js server |

---

## 2. Phase 1.1 Live Supabase Cloud Staging Verification (`PD-01` Cloud-Only)

Per `DECISIONS.md` (`PD-01` Supabase Cloud + Vercel + GitHub only; zero Docker/WSL2/local PostgreSQL installs), verification ran against the dedicated **Supabase Cloud staging project** (`https://iikxkqtjupjmdvlypozy.supabase.co`, `ap-south-1`):
- **Schema & Seed:** All **22/22** application tables present (`attachment_upload_intents` + original 21), `workspace_settings` (`Asia/Kolkata`), 3 teams (`tech-product`, `business-development`, `marketing`), `disable_signup: true`.
- **Storage:** `workspace-attachments` bucket verified `public: false`, `26214400` byte (25 MB) limit, `12` allowed MIME types; `image/svg+xml` rejected.
- **Synthetic Test Actors (7):** Owner, Tech Head, BD Head, Marketing Head, Tech Member, Marketing Member, Suspended Member (`@veyra.invalid`, random passwords stored solely in gitignored `.env.local`). Zero leftover test rows in `tasks`, `meetings`, `notifications`, `task_attachments` after cleanup.
- **Initial Run (`30 passed, 2 failed`):** Caught genuine PostgreSQL RLS bug (`NEW-11`) — `meetings_select` called `can_view_meeting(id)` (`STABLE SECURITY DEFINER` querying `meetings`), causing `INSERT ... RETURNING` to fail with `42501` even for Owner/Team Heads.
- **Fix:** Added forward migration `supabase/migrations/0005_meetings_select_returning_fix.sql` (`is_meeting_participant(uuid)` helper + direct column predicates on `meetings_select`, least-privilege `REVOKE`/`GRANT`).
- **Re-run after `0005` (`36 passed, 0 failed`):** All Auth, RBAC, cross-team, BD/Marketing Head, suspended member, `attachment_upload_intents`, `task_attachments` impersonation & 0-row delete, comment `author_id` immutability, meeting create (`INSERT ... RETURNING`), `TD-06a` cross-team meeting reassignment, `TD-15` invitation head-team subset CHECK, notification `title` tampering, Realtime subscription, private Storage & SVG rejection, concurrent `convert_action_item_to_task` idempotency, `NEW-03` invalid cross-team assignee guard, and cron `401`/double-run idempotency checks **PASSED**.
- **Additional HTTP & RPC Probes:** `/api/files/signed-url` returns `401` (both unauth and legacy `storagePath`), `/login` `200`, `/demo` `200`, `/tasks` `307` → `/login?next=%2Ftasks`; `anon` RPC calls to `mark_all_notifications_read`, `is_workspace_owner`, `is_meeting_participant` return `42501`; suspended user `is_workspace_owner() = false`, `is_active_member() = false`, `mark_all_notifications_read() = 0`.

---

## 3. Initial Test Failure Caught & Fixed During Phase 1
- First run of `tests/unit/phase1-security.test.ts` reported `41/42` passing (`never returns inviteUrl in production mode` failed with `res.ok === false`).
- **Root cause:** The preceding `isSupabaseConfigured()` test restored unset `process.env.NEXT_PUBLIC_SUPABASE_URL = undefined`, which Node.js coerces to the literal string `"undefined"`, failing `z.string().url().optional()` inside `getServerEnv()`.
- **Fix:** Properly `delete` previously-undefined env vars during cleanup in `tests/unit/phase1-security.test.ts`.
- **Re-run:** `42/42` passing (`Duration: 2.85s`).

---

## 4. Browser Smoke Test Results (Fresh Phase 1 Build — `http://127.0.0.1:3000`)

HTTP probes (`15` endpoints): `/login`, `/forgot-password`, `/invite/invalid-test`, and all 8 `/demo/*` → `200`; `/` & `/tasks` → `307`; `/api/files/signed-url` → `503`; `/api/cron/reminders` → `401`.

| Viewport | Route | Status | Verified Checks | Console/Page Errors | Horizontal Overflow |
|---|---|---|---|---|---|
| Desktop (`1440×900`) | `/login` | **PASS** | `VEYRA` lockup, S1 3D relic (`canvas=1`), setup-pending hint, demo link | `0` | `0` |
| Desktop (`1440×900`) | `/demo` | **PASS** | Isolation banner, S2 Dashboard Pulse (`canvas=1`), 4 KPI cards (`4/3/0/1`) | `0` | `0` |
| Desktop (`1440×900`) | `/demo/tasks` | **PASS** | 4 Kanban columns, `Blocked` badge (`DEMO-102`), Board/List toggle | `0` | `0` |
| Desktop (`1440×900`) | `/demo/teams` | **PASS** | S3 3D Constellation (`canvas=1`), `3D View` / `Grid` toggle | `0` | `0` |
| Desktop (`1440×900`) | `/demo/settings` | **PASS** | Isolation notice, 3D credits (5 entries) | `0` | `0` |
| Mobile (`390×844`) | `/login` | **PASS** | Clean stacking, S1 relic, setup-pending hint, form | `0` | `0` |
| Mobile (`390×844`) | `/demo` | **PASS** | Clean stacking, bottom nav + `More` drawer open/close | `0` | `0` |
