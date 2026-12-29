# Phase 1 — Implementation Plan & Checkpoints (`09_IMPLEMENTATION_PLAN.md`)

**Branch (created ONLY after plan approval):** `feat/phase-1-security-hardening` (from `v0.1.0-handover-baseline` / `5cc940345127df53e4b53cc37a5e1cfa2dcbc81f`)  
**Scope Rule:** Zero UI redesign, zero new features, zero unrelated dependency upgrades, zero live DB migrations, zero Vercel deploy, zero merges/pushes without explicit approval.

---

## Checkpoint 1 — Authentication, Session Cookies & Permission Helpers
- Create branch `feat/phase-1-security-hardening`.
- Fix **TD-03** in `src/proxy.ts` (`copyCookies` on `403`, `/login?error=access_revoked`, and unauthenticated redirect; redirect-loop guard).
- Fix **NEW-06** (`sanitizeNextPath` shared helper used by `/api/auth/callback/route.ts` and `/login/page.tsx`).
- Fix **NEW-08** (`requireActiveMemberForAction()` / structured auth failure helper avoiding `NEXT_REDIRECT` inside `try/catch`).
- Fix **NEW-09** (tighten `isSupabaseConfigured()`).
- Fix **NEW-10** (recursive secret redaction in `src/lib/audit.ts`).
- Fix **TD-11** (error checks + rollback on `team_members.insert`, `accepted_user_id` update, and post-activation `signInWithPassword` in `src/app/actions/auth.ts`).
- **Gate:** Unit tests for proxy cookies, `sanitizeNextPath`, `acceptInvitationAction` rollback, and audit redaction pass; `typecheck` + `lint` pass; update `PROJECT_STATUS.md` & `RECOVERY_STATE.md`; commit Checkpoint 1.

## Checkpoint 2 — Critical Attachment & Storage Security (`TD-01`, `TD-02`, `TD-04`, `TD-05`, `NEW-01`)
- Add `attachment_upload_intents` type to `src/types/database.ts`.
- Create forward-compatible canonical path validator & attachment-ID resolver in `src/lib/storage/paths.ts` (rejects `..`, `%`, `\`, extra segments, non-canonical UUIDs).
- Harden `POST /api/files/signed-url`:
  - `upload` mode creates `attachment_upload_intents` (`status='pending'`) and aligns `content` permission with RLS (**TD-05**).
  - `download` mode resolves `attachmentId` (or strictly validated registered legacy `storagePath`) via user-scoped RLS (**TD-04**, **NEW-01**).
- Rewrite `registerTaskAttachmentAction` (**TD-01**): accepts `{ intentId }`, validates ownership/status/entity, verifies Storage object exists & metadata matches, registers `task_attachments`, updates intent to `'registered'`, **never** deletes Storage objects on failed DB insert.
- Rewrite `deleteTaskAttachmentAction` (**TD-02**): Zod UUID, `.delete().eq('id', ...).select(...).maybeSingle()`, removes Storage object & logs `task_activity` **only** when a row was actually deleted.
- Update `src/components/features/tasks/task-detail-client.tsx` minimally to pass `intentId` on register and `attachmentId` on preview/download (zero visual changes!).
- **Gate:** Unit tests verifying zero `admin.storage.remove` calls on unauthorised/0-row/failed operations; `typecheck` + `lint` pass; update status docs; commit Checkpoint 2.

## Checkpoint 3 — Forward Migration `0004_phase1_security_hardening.sql` (`TD-06`, `NEW-02`, `NEW-03`)
- Create `supabase/migrations/0004_phase1_security_hardening.sql` (leaving `0001`–`0003` untouched):
  - `attachment_upload_intents` table + RLS + index
  - Hardened `storage_attachments_select` policy requiring registered `task_attachments` row
  - `set_updated_at()` with `SET search_path = public`
  - `enforce_task_write_guards()` provenance immutability (`task_code`, `created_by`, `source_meeting_id`, `source_action_item_id`)
  - `enforce_task_comment_immutability()` trigger
  - `enforce_meeting_write_guards()` trigger + updated `meetings_update`, `meeting_participants_manage`, `meeting_action_items_manage` policies (Decision `D-04`)
  - `enforce_content_item_guards()` trigger
  - Updated `enforce_weekly_update_guards()` (protecting `member_id`, `week_start_date`, `submitted_at`, `revision_count`)
  - `enforce_profile_immutability()` (`id`, `email`, `created_at`)
  - `invitations_head_teams_subset_chk`
  - Hardened `convert_action_item_to_task` (validating target team membership of `responsible_member_id` — Decision `D-05`)
  - Explicit `REVOKE ALL ... FROM PUBLIC, anon` / least-privilege `GRANT EXECUTE` on all functions/RPCs
- **Gate:** Static SQL integrity tests pass; update status docs; commit Checkpoint 3.

## Checkpoint 4 — Server Action Validation & Notification Safety (`TD-07`, `TD-09`, `TD-10`, `TD-12`–`TD-15`, `NEW-04`, `NEW-05`)
- Add missing Zod schemas in `src/lib/validation/schemas.ts` (`revokeInviteSchema`, `updateMemberRoleStatusSchema`, `setMemberTeamAssignmentSchema`, `togglePinSchema`, `convertActionItemSchema`, `registerAttachmentIntentSchema`, `uuidSchema`, plus `createInviteSchema` `.refine()`).
- Fix `src/app/actions/settings.ts` (**TD-09**, **TD-10**, **TD-13** `inviteUrl` non-prod suppression only, head-role consistency check).
- Fix `src/app/actions/workspace.ts` (**TD-09**, **TD-10**, **TD-12** preserve `posted_at`, **NEW-04** verify old+new `team_id` and participant sync errors).
- Fix `src/app/actions/tasks.ts` (**NEW-05** check `canManageTeam` on new `teamId` when moving task, **TD-14** deterministic assignment dedupe key).
- Fix `src/lib/notifications/service.ts` (**TD-14** filter `wm.role IN ('team_head','owner')` in `notifyTaskBlocked`, skip inactive recipients).
- Fix `src/app/api/cron/reminders/route.ts` (**TD-07** filter `workspace_members.status = 'active'` for due-tomorrow & overdue tasks).
- **Gate:** Full unit regression suite passes; `typecheck` + `lint` pass; update status docs; commit Checkpoint 4.

## Checkpoint 5 — Security Test Suite, Build, Smoke Test & Closure Reports
- Create `tests/unit/phase1-security.test.ts` covering all confirmed P0/Medium/Low regressions.
- Expand `tests/integration/live-rls-verify.mjs` with all required actors & adversarial cases (honestly noting Docker/local Postgres absence if still unavailable).
- Run `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`.
- Perform desktop (`1440×900`) & mobile (`390×844`) browser smoke test confirming `/login` and `/demo/*` unchanged and working.
- Reconcile & produce closure docs:
  - `PHASE_1_SECURITY_CLOSURE_REPORT.md`
  - `PHASE_1_TEST_REPORT.md`
  - `PHASE_1_REMAINING_RISKS.md`
  - Updated `ARCHITECTURE.md`, `TECHNICAL_DEBT.md`, `PROJECT_STATUS.md`, `RECOVERY_STATE.md`.
- Commit Checkpoint 5 on `feat/phase-1-security-hardening`. **Pause — do NOT merge into `main`, push, connect live Supabase, or deploy.**
