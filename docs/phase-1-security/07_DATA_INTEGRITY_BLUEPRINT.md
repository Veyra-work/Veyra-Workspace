# Phase 1 — Data Integrity, Concurrency & Validation Blueprint (`07_DATA_INTEGRITY_BLUEPRINT.md`)

---

## 1. Critical Multi-Step Operations & Concurrency Controls

| Operation | Race / Failure Risk | Control |
|---|---|---|
| **Invitation Acceptance** | Double-click / concurrent redeem of same link; partial failure after Auth user created | Atomic `UPDATE invitations SET accepted_at=now() WHERE id=$1 AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>now() RETURNING id`; full rollback on `profiles`, `workspace_members`, or `team_members` insert error (`TD-11`) |
| **Task Assignment** | Team Head assigning to non-member, suspended member, or moving task to unauthorised team | Server checks `canManageTeam` on **both** `OLD.team_id` and `NEW.team_id` (`NEW-05`); DB trigger `enforce_task_write_guards()` enforces active team membership |
| **Team Head Designation** | Setting `team_members.is_head = true` on a `member` role creates mismatch between RLS & alerts | `setMemberTeamAssignmentAction` checks `workspace_members.role IN ('team_head','owner')` when `isHead = true` (rejecting mismatched requests cleanly); `notifyTaskBlocked` also filters `wm.role IN ('team_head','owner')` (`TD-14`) |
| **Meeting Action Item → Task** | Concurrent double-click creating 2 tasks; converting to invalid/inactive assignee | `convert_action_item_to_task` locks row with `FOR UPDATE`, checks `converted_task_id`, relies on `source_action_item_id UNIQUE` + `converted_task_id UNIQUE`, validates target team head/owner, and validates `responsible_member_id` is an active member of `v_target_team_id` (`NEW-03`) |
| **Attachment Register & Delete** | Orphaned objects, registering victim's path, zero-row RLS delete erasing Storage file | Two-phase `attachment_upload_intents` (`TD-01`), delete-then-remove strictly from `.select().maybeSingle()` returned row (`TD-02`), idempotent reconciliation |
| **Weekly Update Submission** | Concurrent draft/submit overwriting `submitted_at` or `revision_count` | Trigger `enforce_weekly_update_guards()` manages `submitted_at`, `revision_count`, and `allow_edit_after_submit`; unique constraint `(member_id, week_start_date)` |
| **Notification Dispatch & Cron** | Duplicate alerts on retries / double cron runs; alerting suspended owners | `notifications.dedupe_key UNIQUE` (`23505` handled cleanly), cron filters `workspace_members.status = 'active'` (`TD-07`), deterministic transition/day-scoped keys (`TD-14`), `APP_EMAIL_MODE=test` + `EMAIL_ALLOWLIST` |

---

## 2. Server Action & API Validation Matrix (`TD-09`, `TD-10`, `TD-12`)

| Action / Route | Auth | Authorisation | Zod Schema (New/Updated) | Zero-Row Handling | Audit / Activity |
|---|---|---|---|---|---|
| `signInWithPasswordAction` | Public | Active member check post-auth | `loginSchema` | N/A | — |
| `sendMagicLinkAction` | Public | `shouldCreateUser: false` | `magicLinkSchema` | Uniform ok | — |
| `inspectInvitationToken` | Public | Hash lookup only | Token length check | `{ state: 'invalid' }` | — |
| `acceptInvitationAction` | Public | Valid unredeemed hash | `inviteAcceptSchema` | Atomic claim returns error | `invitation.accepted` |
| `updateProfileAction` | Active | Self (`ctx.userId`) | `profilePrefsSchema` | `.select('id').maybeSingle()` | — |
| `updateWorkspaceSettingsAction` | Active | Owner only | `workspaceSettingsSchema` | `.select('id').maybeSingle()` | `workspace_settings.updated` |
| `inviteMemberAction` | Active | Owner only | `createInviteSchema` (+ head subset refine) | `23505` handled | `invitation.created` |
| `revokeInvitationAction` | Active | Owner only | **New:** `revokeInviteSchema` (UUID) | `.select('id').maybeSingle()` | `invitation.revoked` (only if updated) |
| `updateMemberRoleStatusAction` | Active | Owner only | **New:** `updateMemberRoleStatusSchema` | Fetch before + `.select('id').maybeSingle()` | `workspace_member.updated` |
| `setMemberTeamAssignmentAction` | Active | Owner only | **New:** `setMemberTeamAssignmentSchema` (+ head role check) | Verify row deleted/upserted | `team_member.assigned`/`removed` |
| `createTaskAction` | Active | `canManageTeam(teamId)` | `createTaskSchema` | `.select(...).single()` | Trigger `created` |
| `updateTaskAction` | Active | Manager (old & new team) or own assignee | `updateTaskAdminSchema` / `updateTaskMemberSchema.strict()` | `.select(...).maybeSingle()` | Trigger `task_activity` |
| `addTaskCommentAction` | Active | `can_view_task` (RLS) | `taskCommentSchema` | `.select('id').single()` | `comment_added` (only if inserted) |
| `registerTaskAttachmentAction` | Active | Intent owner (`uploaded_by === ctx.memberId`) | **New:** `registerAttachmentIntentSchema` (`{ intentId }`) | Check intent lock & status | `attachment_added` |
| `deleteTaskAttachmentAction` | Active | RLS `task_attachments_delete` | **New:** `uuidSchema` | `.select(...).maybeSingle()` → abort if null | `attachment_deleted` (only if deleted) |
| `createTeamAction` | Active | Owner only | `createTeamSchema` | `.select('id').single()` | `team.created` |
| `upsertTeamGoalAction` | Active | `canManageTeam(teamId)` (old & new on update) | `teamGoalSchema` | `.select('id').maybeSingle()` | — |
| `createAnnouncementAction` | Active | Owner (`workspace`) / Head (`team`) | `announcementSchema` | `.select('id').single()` | — |
| `toggleAnnouncementPinAction` | Active | RLS (`owner` / headed `team`) | **New:** `togglePinSchema` (`{ id: uuid, isPinned: bool }`) | `.select('id').maybeSingle()` | — |
| `createContentAccountAction` | Active | `canManageContentAccounts` | `contentAccountSchema` | `.select('id').single()` | — |
| `upsertContentItemAction` | Active | `canManageContent` + preserve `posted_at` (`TD-12`) | `contentItemSchema` | `.select('id').maybeSingle()` | — |
| `saveWeeklyUpdateAction` | Active | Self (`ctx.memberId`) | `weeklyUpdateSchema` | `.select('id').maybeSingle()` | — |
| `reviewWeeklyUpdateAction` | Active | RLS + trigger (Owner / Head of member) | `weeklyUpdateReviewSchema` | `.select('id').maybeSingle()` | — |
| `upsertMeetingAction` | Active | Manager on **both** old & new `team_id` (`NEW-04`) | `meetingSchema` | `.select('id').maybeSingle()` before participant sync | — |
| `addMeetingActionItemAction` | Active | RLS `meeting_action_items_manage` | `meetingActionItemSchema` | `.select('id').single()` | — |
| `convertActionItemToTaskAction` | Active | RPC (Owner / target team Head) | **New:** `convertActionItemSchema` | RPC raises/returns idempotent | `meeting_action_item.converted_to_task` |
| `markNotificationReadAction` | Active | Self (`recipient_id`) | **New:** `uuidSchema` | `.select('id').maybeSingle()` | — |
| `markAllNotificationsReadAction` | Active | Self (RPC) | None | Returns integer count | — |
| `POST /api/files/signed-url` | Active (`401`) | User-scoped RLS (aligned `TD-05`) | Discriminated union (preferred `attachmentId`) | `400`/`403`/`404` JSON | Intent record created on upload |
| `GET /api/cron/reminders` | `CRON_SECRET` (`401`) | Constant-time Bearer check | Env validation | Idempotent `dedupe_key` | `notification_deliveries` |

---

## 3. Audit Log Redaction & Error Safety (`NEW-10`)
- `recordAuditLog()` strips keys matching `/(password|secret|token|hash|key|authorization|cookie)/i` recursively from `beforeData` and `afterData` before insertion.
- `safeErrorMessage()` suppresses raw SQL/PostgREST/schema messages (already tested, keep & verify against new codes).

## 4. Vercel Cron Limitation (`TD-08`)
- `vercel.json` remains `"0 3 * * *"` (`08:30 IST` daily) for Hobby compatibility.
- Friday `18:00 IST` weekly update deadline notifications are therefore delayed up to `14.5h` (firing Saturday `08:30 IST`).
- No hosting plan changes or external schedulers in Phase 1; revisit Vercel Pro hourly cron or Supabase `pg_cron` in Phase 5.
