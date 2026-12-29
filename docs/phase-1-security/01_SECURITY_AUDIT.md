# Phase 1 — Independent Security Audit (`01_SECURITY_AUDIT.md`)

**Audit Date:** 2026-12-28 (IST)  
**Baseline Verified:** commit `5cc940345127df53e4b53cc37a5e1cfa2dcbc81f` / tag `v0.1.0-handover-baseline` (clean tree)  
**Method:** Independent line-by-line inspection of all SQL migrations (`0001`–`0003`), `seed.sql`, `config.toml`, `src/proxy.ts`, all 4 server action modules, all 3 API route handlers, `src/lib/*`, `scripts/bootstrap-owner.ts`, `task-detail-client.tsx`, and existing test files.  
**Environment Note:** `docker`, `psql`, `postgres`, and `pg_ctl` are **not installed** locally (`supabase.exe` CLI is present via scoop). Therefore, findings below are statically/code-verified; live PostgreSQL/RLS execution remains **UNVERIFIED** pending a disposable local/staging Postgres instance (see `08_TESTING_STRATEGY.md`).

---

## Executive Summary

| Severity | Count | Identifiers |
|---|---|---|
| **Critical / High (P0–P1)** | 4 | `TD-01`, `TD-02`, `TD-03`, `NEW-01` (`storage_attachments_select` + download API serving unregistered paths) |
| **Medium** | 12 | `TD-04`, `TD-05`, `TD-06a`..`d`, `TD-07`, `TD-08`, `TD-09`, `TD-10`, `TD-11`, `TD-12`, `TD-13`, `TD-14`, `TD-15`, `NEW-02`..`NEW-05` |
| **Low / Defense-in-Depth** | 5 | `NEW-06`..`NEW-10` |

Every previously reported item (`TD-01` through `TD-15`) was **independently reproduced and confirmed** in source code, plus **10 additional findings (`NEW-01`–`NEW-10`)** were discovered.

---

## Detailed Findings

### P0 / Critical & High Findings

#### `TD-01` — Unauthorised Storage Deletion & Unbound Upload Registration (`P0-A`)
- **Affected:** `src/app/actions/tasks.ts:236-278` (`registerTaskAttachmentAction`)
- **Root Cause:** Accepts client-supplied `storagePath`, `fileName`, `mimeType`, and `sizeBytes` without binding them to a server-issued upload intent. Only checks `startsWith('tasks/' + taskId + '/') && !includes('..')`. On **any** DB insert error (RLS denial, `23505` duplicate `storage_path`, FK error, transient DB failure), executes `await createAdminClient().storage.from('workspace-attachments').remove([input.storagePath])`.
- **Exploit / Failure Scenario:** Any active member (even read-only or from another team) who guesses or knows an existing `storage_path` calls `registerTaskAttachmentAction` with that path; the DB insert fails (RLS or `UNIQUE` constraint), and the catch path deletes the victim's file using the service-role client. Also allows registering another user's uploaded object, or spoofing `mimeType`/`sizeBytes`.
- **Severity:** **Critical**
- **Proposed Remediation:** Introduce server-tracked upload intents (`attachment_upload_intents` table — see `05_STORAGE_SECURITY_BLUEPRINT.md`), issue upload URLs only after inserting an owned intent (`status = 'pending'`), require `registerTaskAttachmentAction` to accept only `{ intentId }` (deriving `taskId`, `storagePath`, `mimeType`, `sizeBytes`, `fileName` strictly from the trusted DB intent owned by `ctx.memberId`), verify the object exists in Storage and matches declared metadata, and **never** call `admin.storage.remove()` on a failed/denied DB insert unless the caller owns the `pending` intent being rolled back.
- **Migration Implications:** Forward migration `0004_phase1_security_hardening.sql` adds `attachment_upload_intents` (RLS-enabled) and optional soft-state/cleanup tracking.
- **Regression Test:** (1) Unauthorised user passing victim's `storage_path` or `intentId` → denied, zero Storage `remove()` calls; (2) Duplicate registration of same `intentId` → idempotent `ok: true` / no object deletion; (3) DB failure on `ready` promotion → intent marked `failed`/`pending` for reconciliation without destroying other users' objects.
- **Acceptance Criteria:** Zero client-supplied `storagePath` accepted in `registerTaskAttachmentAction`; zero privileged Storage deletes on RLS/constraint/duplicate failures.

#### `TD-02` — Unauthorised Attachment File Deletion on Zero-Row RLS Delete (`P0-B`)
- **Affected:** `src/app/actions/tasks.ts:281-306` (`deleteTaskAttachmentAction`)
- **Root Cause:** Selects `task_attachments` via user-scoped client (`task_attachments_select` grants read to *any* member who can view the task). Calls `supabase.from('task_attachments').delete().eq('id', attachmentId)` without `.select('id').maybeSingle()`. Under PostgREST/RLS, a blocked `DELETE` returns `{ error: null, data: null }` (0 rows deleted). Execution proceeds directly to `admin.storage.from('workspace-attachments').remove([att.storage_path])` and logs `attachment_deleted` in `task_activity`.
- **Exploit / Failure Scenario:** A read-only member who can view a task calls `deleteTaskAttachmentAction(victimAttachmentId)`. The DB row remains intact (RLS blocked deletion), but the actual file in private Storage is permanently erased and a forged `attachment_deleted` activity row is appended.
- **Severity:** **Critical**
- **Proposed Remediation:** Validate `attachmentId` as UUID. Execute `DELETE FROM task_attachments WHERE id = $1 RETURNING id, task_id, storage_path, file_name` (via `.select('id, task_id, storage_path, file_name').maybeSingle()`). **Only if** `error === null && deletedRow !== null` proceed to enqueue/delete `deletedRow.storage_path` (derived from the deleted DB row, never a pre-read or client value) and record `task_activity`. If `deletedRow === null`, return `{ ok: false, error: 'Attachment not found or not authorised to delete.' }` with zero Storage or activity side effects. Support safe retries cleanly.
- **Migration Implications:** None required (remediation is server-side + DB `task_attachments_delete` RLS verification).
- **Regression Test:** Read-only member deletes another member's attachment → returns `ok: false`, Storage `remove()` called `0` times, `task_activity` insert count `0`. Authorised deletion → row deleted first, Storage `remove()` called once with DB-returned path. Repeated deletion → `ok: false` (or idempotent safe no-op without Storage calls).
- **Acceptance Criteria:** Zero privileged Storage removals or activity inserts on unauthorised, missing, or 0-row DB deletes.

#### `TD-03` — Dropped Sign-Out & Refreshed Cookies on Proxy Redirects (`P0-C`)
- **Affected:** `src/proxy.ts:68-98`
- **Root Cause:** When `member.status !== 'active'`, `await supabase.auth.signOut()` writes cookie-clearing headers onto `supabaseResponse`. Lines 91 (`NextResponse.json(..., { status: 403 })`) and 96 (`NextResponse.redirect(url)`) construct brand-new `NextResponse` instances without copying `supabaseResponse.cookies.getAll()`. Unauthenticated redirects at line 76 also drop any refreshed cookies.
- **Exploit / Failure Scenario:** A suspended user's browser retains valid/stale Supabase session cookies after being redirected to `/login?error=access_revoked` (or receiving `403`), causing stale session confusion, potential redirect loops on `/login`, or retained cookies in shared browsers.
- **Severity:** **High**
- **Proposed Remediation:** Add `copyCookies(from: NextResponse, to: NextResponse)` helper in `src/proxy.ts` preserving cookie attributes (`name`, `value`, `path`, `domain`, `httpOnly`, `sameSite`, `secure`, `maxAge`, `expires`). Apply it to the `403` JSON response, the `/login?error=access_revoked` redirect, and the unauthenticated `/login?next=...` redirect. Also ensure `/login` does not redirect suspended users back into `/` (preventing redirect loops), and verify `signInWithPasswordAction`, `getActiveMemberContext()`, `requireActiveMember()`, and `/api/files/signed-url` all independently deny suspended users.
- **Migration Implications:** None.
- **Regression Test:** Unit test mocking `proxy()` with a suspended user verifies `Set-Cookie` clearing headers survive on both the `307` redirect and the `403` API response; unauthenticated redirect forwards refreshed cookies; `/login?error=access_revoked` does not loop.
- **Acceptance Criteria:** Cookie clearing headers preserved on every redirect/error exit path after `signOut()`.

#### `NEW-01` — Signed URL Download & Storage RLS Expose Unregistered / Arbitrary Paths
- **Affected:** `src/app/api/files/signed-url/route.ts:29-39,144-189` and `supabase/migrations/0002_rls_and_triggers.sql:876-889`
- **Root Cause:** `download` mode accepts an arbitrary `storagePath`, does not check `..` / `%2e%2e` / `\` / extra slashes, uses non-canonical UUID regex `/^[0-9a-fA-F-]{36}$/`, and **never verifies** the path matches a registered row in `task_attachments`, `announcements.attachment_path`, or `content_items.attachment_path`. Similarly, `storage_attachments_select` allows direct reads of any object under `tasks/<uuid>/...` even if unregistered or abandoned.
- **Exploit / Failure Scenario:** Any task viewer who guesses/observes an in-flight, orphaned, or encoded path under `tasks/<task_id>/...` obtains a 60-second signed URL without a valid attachment record.
- **Severity:** **High**
- **Proposed Remediation:** Prefer `{ mode: 'download', entityType, entityId | attachmentId }` resolving `storage_path` strictly from the authorised DB record via user-scoped RLS. If legacy `storagePath` download is kept temporarily, strictly canonicalize/reject traversal (`..`, `\`, `%`), enforce strict UUID `8-4-4-4-12`, and require an exact match against a registered DB record readable via user-scoped RLS. Harden `storage_attachments_select` in `0004` to require `EXISTS (SELECT 1 FROM public.task_attachments ta WHERE ta.storage_path = name AND public.can_view_task(ta.task_id))`.
- **Migration Implications:** Replace `storage_attachments_select` policy in `0004_phase1_security_hardening.sql`.
- **Regression Test:** Requesting download for unregistered/pending/traversal/cross-team path returns `400`/`403`/`404` with zero signed URLs issued.
- **Acceptance Criteria:** Zero signed URLs issued for any path not backed by an authorised, registered DB row.

---

### Medium Findings

#### `TD-04` — Non-Canonical Storage Path Validation in `parseStorageEntity`
- **Affected:** `src/app/api/files/signed-url/route.ts:29-39`
- **Root Cause:** Weak regex `/^[0-9a-fA-F-]{36}$/`, no `..`, `%2e`, `%2f`, `\`, or segment-depth enforcement.
- **Severity:** **Medium** — **Remediation:** Merged into `NEW-01` strict canonical validator + attachment-ID resolution.

#### `TD-05` — Content Upload Scope Wider Than `content_items_update` RLS
- **Affected:** `src/app/api/files/signed-url/route.ts:106-117`
- **Root Cause:** Allows any `ctx.isMarketingMember` to obtain upload URLs for any `content_item`, whereas `content_items_update` RLS (`0002:723`) restricts non-head marketing members to rows where `assignee_id = current_member_id() OR created_by = current_member_id()`.
- **Severity:** **Medium** — **Remediation:** Query `assignee_id, created_by` via user-scoped RLS and match `ctx.role === 'owner' || ctx.isMarketingHead || (ctx.isMarketingMember && (item.assignee_id === ctx.memberId || item.created_by === ctx.memberId)) || item.assignee_id === ctx.memberId`.

#### `TD-06a` — `meetings_update` & Related Policies Allow `team_id` Reassignment / Post-Demotion Edits
- **Affected:** `supabase/migrations/0002_rls_and_triggers.sql:772-826`
- **Root Cause:** `OR created_by = current_member_id()` allows a meeting creator (even if later demoted to `member` or heading only Team A) to mutate `team_id` to `NULL` (cross-team) or Team B, and edit participants/action items.
- **Severity:** **Medium** — **Remediation:** In `0004`: add `enforce_meeting_write_guards()` trigger preventing non-owners from modifying `team_id` or `created_by`, and restrict `meetings_update` / `meeting_participants_manage` / `meeting_action_items_manage` to `is_workspace_owner()` or `(team_id IS NOT NULL AND is_team_head_of(team_id))` (see Decision `D-04` in `11_DECISIONS.md`).

#### `TD-06b` — `task_comments` Missing Column Immutability Trigger
- **Affected:** `supabase/migrations/0002_rls_and_triggers.sql:623-625`
- **Root Cause:** `task_comments_update` allows author (or owner) to update any column including `task_id`, `author_id`, and `created_at` directly via PostgREST.
- **Severity:** **Medium** — **Remediation:** Add `enforce_task_comment_immutability()` `BEFORE UPDATE` trigger in `0004` blocking changes to `task_id`, `author_id`, `created_at` (and forbidding non-owners from undeleting/editing soft-deleted comments).

#### `TD-06c` — `tasks` Trigger Leaves Immutable Provenance Fields Mutable for Team Heads
- **Affected:** `supabase/migrations/0002_rls_and_triggers.sql:319-355`
- **Root Cause:** `enforce_task_write_guards()` skips immutability checks when `is_admin_or_head` is true, allowing Team Heads to alter `created_by`, `source_meeting_id`, `source_action_item_id`, or `task_code`.
- **Severity:** **Medium** — **Remediation:** Enforce immutability of `task_code`, `created_by`, `source_meeting_id`, `source_action_item_id` for all non-service updates in `0004`.

#### `TD-06d` — `content_items`, `weekly_updates`, `profiles`, and `invitations` Column Guards
- **Affected:** `0002:570-577,723-736`, `0003:160-217,259-277`, `0001:129-145`
- **Root Cause:**
  - `profiles_update_self`: only `email` is immutable (`id`, `created_at` lack trigger protection).
  - `content_items_update`: non-head marketing members can rewrite `created_by`, `assignee_id`, `account_id`.
  - `weekly_updates`: self-update can mutate `member_id`, `week_start_date`, `submitted_at`, `revision_count`.
  - `invitations`: lacks DB `CHECK` ensuring `initial_head_team_ids <@ initial_team_ids` and `(cardinality(initial_head_team_ids) = 0 OR role IN ('team_head', 'owner'))`.
- **Severity:** **Medium** — **Remediation:** Forward triggers and `CHECK` constraint (using `NOT VALID` or safe validation since empty) in `0004`.

#### `TD-07` — Cron Reminders Alert Suspended/Removed Task Owners
- **Affected:** `src/app/api/cron/reminders/route.ts:69-112`
- **Root Cause:** `tasks` queries for `due_tomorrow` and `overdue` omit joining/filtering `workspace_members.status = 'active'`. Emails are skipped in `dispatchNotification`, but in-app `notifications` rows are still created.
- **Severity:** **Medium** — **Remediation:** Inner-join `workspace_members!inner(status)` with `.eq('workspace_members.status', 'active')` (and skip inside `dispatchNotification` when `member.status !== 'active'` for operational alerts).

#### `TD-08` — Daily Cron Cadence Delays Friday `18:00 IST` Missing-Update Reminders
- **Affected:** `vercel.json` (`"schedule": "0 3 * * *"` = `08:30 IST` daily)
- **Root Cause:** Deliberate Vercel Hobby compatibility (Hobby allows 1 cron/day). Causes Friday `18:00 IST` deadline alerts to fire Saturday `08:30 IST` (`14.5h` late).
- **Severity:** **Medium (Operational)** — **Remediation (Document Only in Phase 1):** Keep `vercel.json` unchanged per scope rules; document Pro hourly / `pg_cron` options for Phase 5.

#### `TD-09` — Silent Zero-Row RLS Updates Returning `{ ok: true }`
- **Affected:** `toggleAnnouncementPinAction` (`workspace.ts:130`), `upsertContentItemAction` (`workspace.ts:189`), `reviewWeeklyUpdateAction` (`workspace.ts:251`), `upsertMeetingAction` (`workspace.ts:293`), `revokeInvitationAction` (`settings.ts:194`), `markNotificationReadAction` (`workspace.ts:384`), `upsertTeamGoalAction` (`workspace.ts:90`).
- **Root Cause:** `.update(...)` without `.select('id').maybeSingle()` returns `error: null` even when 0 rows matched/were permitted by RLS.
- **Severity:** **Medium** — **Remediation:** Chain `.select('id').maybeSingle()` on every mutation; return `{ ok: false, error: '...' }` when `!data`, and abort dependent steps (e.g., participant sync, audit log).

#### `TD-10` — Missing Runtime Zod Validation on Owner Management Actions
- **Affected:** `revokeInvitationAction`, `updateMemberRoleStatusAction`, `setMemberTeamAssignmentAction` (`src/app/actions/settings.ts:190,217,275`), plus `deleteTaskAttachmentAction` (`tasks.ts:281`), `toggleAnnouncementPinAction` (`workspace.ts:130`), `convertActionItemToTaskAction` (`workspace.ts:348`), `markNotificationReadAction` (`workspace.ts:381`).
- **Root Cause:** Raw typed parameters used directly without Zod UUID/enum runtime checks.
- **Severity:** **Medium** — **Remediation:** Add Zod schemas for every action parameter in `src/lib/validation/schemas.ts`.

#### `TD-11` — Ignored Errors in `acceptInvitationAction`
- **Affected:** `src/app/actions/auth.ts:242-271`
- **Root Cause:** Return errors from `team_members.insert`, `invitations.update({ accepted_user_id })`, and final `signInWithPassword` are ignored.
- **Severity:** **Medium** — **Remediation:** Check all three errors; roll back cleanly on `team_members` / `accepted_user_id` failure; surface calm message asking user to sign in manually if post-activation `signInWithPassword` fails.

#### `TD-12` — `upsertContentItemAction` Overwrites `posted_at` on Subsequent Edits
- **Affected:** `src/app/actions/workspace.ts:185`
- **Root Cause:** Sets `posted_at: parsed.data.stage === 'posted' ? new Date().toISOString() : null` on every update.
- **Severity:** **Medium** — **Remediation:** Preserve existing `posted_at` when item is already `posted`; set `now()` only on transition into `posted`; clear on transition out of `posted`.

#### `TD-13` — `inviteMemberAction` Surfaces One-Time `inviteUrl` on Production Failures
- **Affected:** `src/app/actions/settings.ts:181-182`
- **Root Cause:** Code returns `inviteUrl: emailRes.status === 'sent' ? undefined : inviteUrl`, contradicting its comment claiming non-production suppression only.
- **Severity:** **Medium** — **Remediation:** Gate returning `inviteUrl` strictly on `env.APP_EMAIL_MODE !== 'production' && emailRes.status === 'suppressed_dev_filter'` (see Decision `D-06` in `11_DECISIONS.md`).

#### `TD-14` — Weak `Date.now()` `dedupeKey` & Missing Role Check in `notifyTaskBlocked`
- **Affected:** `src/app/actions/tasks.ts:76,185`, `src/lib/notifications/service.ts:133-156`
- **Root Cause:** `Date.now()` prevents only same-millisecond duplicates. `notifyTaskBlocked` checks `team_members.is_head = true` without verifying `workspace_members.role IN ('team_head', 'owner')` (unlike RLS `is_team_head_of`).
- **Severity:** **Medium** — **Remediation:** Filter `.in('workspace_members.role', ['team_head', 'owner'])` in `notifyTaskBlocked`; accept an optional idempotency key / event UUID (or minute-bucket / state-transition key) for task assignment & blocked alerts.

#### `TD-15` — `createInviteSchema` & DB Missing Team-Head Subset Consistency
- **Affected:** `src/lib/validation/schemas.ts:39-44`
- **Root Cause:** Doesn't reject `initialHeadTeamIds` containing IDs not in `initialTeamIds` or with `role === 'member'`.
- **Severity:** **Medium** — **Remediation:** Add Zod `.refine()` enforcing subset + `role !== 'member'` when `initialHeadTeamIds.length > 0`, paired with DB `CHECK` constraint in `0004`.

---

### Additional Independent Audit Findings (`NEW-02` – `NEW-10`)

| ID | Affected | Severity | Finding & Remediation |
|---|---|---|---|
| **NEW-02** | `supabase/migrations/0002` & `0003` | **Medium** | `SECURITY DEFINER` helpers & RPCs (`current_member_id`, `is_*`, `can_view_*`, `convert_action_item_to_task`, `mark_all_notifications_read`, trigger funcs) lack explicit `REVOKE EXECUTE FROM PUBLIC, anon` / `GRANT EXECUTE` least-privilege rules. Remediate in `0004`. |
| **NEW-03** | `supabase/migrations/0003_rpcs.sql:8-115` | **Medium** | `convert_action_item_to_task` bypasses `tasks_insert` RLS as `SECURITY DEFINER` and does **not** validate `v_item.responsible_member_id` is an active member of `v_target_team_id` (nor re-verify meeting access). Add explicit validation in `0004`. |
| **NEW-04** | `src/app/actions/workspace.ts:268-315` | **Medium** | `upsertMeetingAction` authorizes against the *submitted* `parsed.data.teamId`, not the *existing* meeting's `team_id` when updating, and ignores `meeting_participants` delete/insert errors. Load existing meeting first and check permissions on both old and new `team_id`. |
| **NEW-05** | `src/app/actions/tasks.ts:18-63` & `auth.ts` / `settings.ts` | **Medium** | `updateTaskAction` trusts `existing.team_id` on read, checks `canManageTeam(ctx, existing.team_id)`, but does **not** check `canManageTeam(ctx, d.teamId)` when moving a task to a different team (DB trigger catches it, server action should reject cleanly first). |
| **NEW-06** | `src/app/api/auth/callback/route.ts:9` | **Low** | Open-redirect check `rawNext.startsWith('/') && !rawNext.startsWith('//')` should also reject `/\`, backslashes, and control characters, plus verify `new URL(rawNext, origin).origin === origin`. Same helper shared with `/login`. |
| **NEW-07** | `supabase/migrations/0002_rls_and_triggers.sql:8` | **Low** | `set_updated_at()` lacks explicit `SET search_path = public`. Fix in `0004`. |
| **NEW-08** | `src/lib/auth/session.ts:90` | **Low** | `requireActiveMember()` calls `redirect('/login')` inside Server Actions too (which throws Next.js redirect sentinel). Good for pages, but actions called via `try/catch` (like `settings.ts`) can inadvertently turn `NEXT_REDIRECT` into `{ ok: false, error: 'NEXT_REDIRECT' }`! Separate `requireActiveMemberForAction()` returning structured auth failure without throwing redirect inside `try/catch`. |
| **NEW-09** | `src/lib/env.ts:26-30` | **Low** | `isSupabaseConfigured()` checks only `url.startsWith('http')`; harden to valid URL check (`https://` or `http://localhost` / `127.0.0.1`) and non-placeholder key length. |
| **NEW-10** | `src/app/actions/tasks.ts:17` & `src/app/actions/auth.ts` | **Low** | `supabase/migrations/0001_init_schema.sql`: `audit_logs` stores `before_data` / `after_data` without explicit secret-field redaction helper; enforce redaction in `recordAuditLog()` so tokens/hashes/passwords can never be logged accidentally. |
