# VEYRA Workspace — Technical Debt & Risk Ledger (`TECHNICAL_DEBT.md`)

**Recorded:** 2026-12-28 (IST) — Takeover Baseline Audit  
**Policy:** None of the items below were patched during the handover baseline checkpoint to preserve the original developer's implementation untouched. Prioritize **High** items before connecting live Supabase or onboarding real users.

---

## 1. High Severity (Security & Session Integrity)

| ID | Issue | Location | Impact |
|---|---|---|---|
| **TD-01** | `registerTaskAttachmentAction` calls `admin.storage.from('workspace-attachments').remove(...)` on **any** DB insert error (including RLS denial or duplicate `storage_path` unique violation) | `src/app/actions/tasks.ts:266` | Unauthorized caller who knows/guesses an existing attachment path can delete the underlying Storage file |
| **TD-02** | `deleteTaskAttachmentAction` deletes via user-scoped RLS (`error: null` when 0 rows deleted), then unconditionally removes the Storage file via admin client and logs `attachment_deleted` | `src/app/actions/tasks.ts:296` | Read-only team member who can view a task can permanently delete its Storage file and forge activity history |
| **TD-03** | Suspension redirect builds a fresh `NextResponse.redirect(url)` without copying cleared auth cookies from `supabaseResponse` after `supabase.auth.signOut()` | `src/proxy.ts:89-96` | Stale auth cookies may persist in browser after suspension redirect; refreshed cookies on redirects are also dropped |

---

## 2. Medium Severity (Backend, RLS, Validation & Cron)

| ID | Issue | Location | Impact |
|---|---|---|---|
| **TD-04** | `parseStorageEntity` does not reject `..` traversal segments after `<folder>/<uuid>/` in `download` mode | `src/app/api/files/signed-url/route.ts:29-39` | Hardening gap in signed download path validation |
| **TD-05** | Content upload permission check allows any marketing member (`ctx.isMarketingMember`), broader than `content_items_update` RLS (own assigned/created) | `src/app/api/files/signed-url/route.ts:106-114` | Authorization mismatch between upload URL issuance and DB policy |
| **TD-06** | `meetings_update` RLS allows `created_by` to change `team_id` to `NULL` or another team; `task_comments_update` lacks column-immutability trigger (`task_id`, `author_id`, `created_at`) | `supabase/migrations/0002_rls_and_triggers.sql:623,772` | Possible unintended cross-team reassignment or comment metadata tampering |
| **TD-07** | Cron reminders query does not filter `workspace_members.status = 'active'` for task owners | `src/app/api/cron/reminders/route.ts:69-103` | Suspended/removed owners still get in-app notification rows (emails are skipped) |
| **TD-08** | Daily cron schedule (`0 3 * * *` = `08:30 IST`) delays Friday `18:00 IST` missing-update reminders until Saturday `08:30 IST` | `vercel.json` | 14.5h notification delay on Hobby-compatible daily schedule |
| **TD-09** | Silent 0-row RLS updates can return `{ ok: true }` | `toggleAnnouncementPinAction`, `upsertContentItemAction`, `reviewWeeklyUpdateAction`, `upsertMeetingAction`, `revokeInvitationAction` | UI reports success when DB rejected update due to missing row or RLS |
| **TD-10** | Missing Zod validation on Owner management actions | `updateMemberRoleStatusAction`, `setMemberTeamAssignmentAction`, `revokeInvitationAction` (`src/app/actions/settings.ts`) | Relies on TypeScript types instead of runtime input validation |
| **TD-11** | `acceptInvitationAction` ignores errors from `team_members` insert, `accepted_user_id` update, and final `signInWithPassword` | `src/app/actions/auth.ts:242,254,268` | Partial onboarding state may succeed silently |
| **TD-12** | `upsertContentItemAction` overwrites `posted_at` with `now()` on every edit of an already-`posted` item | `src/app/actions/workspace.ts:185` | Corrupts original publish timestamp on minor edits |
| **TD-13** | `inviteMemberAction` returns raw `inviteUrl` whenever `emailRes.status !== 'sent'` (contradicting comment claiming non-production only) | `src/app/actions/settings.ts:181-182` | Surfaces invite URL on production email failures as well |
| **TD-14** | `Date.now()` inside notification `dedupeKey` for `task_assigned` / `task_blocked`; `notifyTaskBlocked` omits `workspace_members.role IN ('team_head', 'owner')` check | `src/app/actions/tasks.ts:76,185`, `src/lib/notifications/service.ts:133-156` | Weakens deduplication to same-ms collisions and relies only on `is_head = true` |
| **TD-15** | `createInviteSchema` does not enforce `initialHeadTeamIds ⊆ initialTeamIds` or require `role === 'team_head'` when head teams are supplied | `src/lib/validation/schemas.ts` | Allows inconsistent initial invite team/role flags |

---

## 3. Frontend, 3D, Liquid Glass & Demo Bugs

| ID | Issue | Location |
|---|---|---|
| **TD-16** | **Confirmed live in browser (desktop & mobile):** Literal `\n` characters rendered inside Demo Weekly Updates `Done` and `Doing` textareas (JSX double-quoted strings) | `src/app/demo/updates/page.tsx:18,22,26` |
| **TD-17** | `item.scheduled_for.slice(0, 16)` passes UTC ISO timestamp into `<input type="datetime-local">`, shifting times for `Asia/Kolkata` | `src/components/features/content/content-calendar-client.tsx:128` |
| **TD-18** | Kanban reorder computes `targetTask.position + 1` without reordering array or sorting columns by `position` | `src/components/features/tasks/task-board-client.tsx:392-395` |
| **TD-19** | Create Task modal retains stale input values when cancelled/dismissed | `src/components/features/tasks/task-board-client.tsx:447,680,700,806` |
| **TD-20** | `gsap.to` tweens in S1 scene are not killed on unmount; pointer parallax stops when paused (`frameloop="demand"`) | `src/components/three/auth-relic-scene.tsx:50-71,125` |
| **TD-21** | New teams default to `motifKey: 'default'`, which renders the Marketing stacked-discs sculpture; `createVeyraMaterials` is called per node instead of shared | `src/components/features/teams/teams-overview-client.tsx:111`, `src/components/three/teams-constellation-scene.tsx:36,99,128` |
| **TD-22** | `useIdleTier` and `LiquidGlass` refraction detection do not react to resize or media-query changes (`prefers-reduced-motion`, `prefers-reduced-transparency`) | `src/components/three/lazy-scenes.tsx:25-56`, `src/components/ui/liquid-glass.tsx:66` |
| **TD-23** | Demo Dashboard hardcodes KPIs (`Due This Week: 3`, `Overdue: 0`); Demo Meetings hardcodes `'DEMO-107'` on convert | `src/app/demo/page.tsx:50-51`, `src/app/demo/meetings/page.tsx:52` |
| **TD-24** | Minor UI mismatches: sidebar unread badge caps at `99+` vs header bell `9+`; invite link label hardcodes `(dev filter suppressed email)` | `src/components/layout/workspace-shell.tsx:192,292`, `src/components/features/settings/settings-client.tsx:252` |

---

## 4. Tooling, Dependencies & Documentation Drift

- **Unused packages (`package.json`):** `react-hook-form`, `@hookform/resolvers`, and 8 of 9 `@radix-ui/*` packages (`avatar`, `dialog`, `dropdown-menu`, `popover`, `select`, `switch`, `tabs`, `tooltip` — only `@radix-ui/react-slot` is imported).
- **Non-blocking warnings:**
  - `eslint@9.39.5` deprecation warning during `npm ci`.
  - Vite CJS-config notice on `vitest.config.ts` (switch to `.mts` or `"type": "module"`).
  - Next.js parent lockfile root inference warning (`C:\Users\taras\Documents\package-lock.json` and `C:\Users\taras\package-lock.json`); can pin `turbopack.root` / `outputFileTracingRoot` in `next.config.ts`.
- **Doc drift:**
  - `DEPLOYMENT_GUIDE.md:95` still mentions hourly cron (`0 * * * *`), whereas `vercel.json` is daily (`0 3 * * *`).
  - `DATABASE_SCHEMA.md` differs from actual SQL (`tasks.created_by` is nullable, `enforce_task_write_guards` is `BEFORE INSERT OR UPDATE`, and omits `0003_rpcs.sql` helper triggers).
  - `tests/integration/live-rls-verify.mjs:16` documents unused `TEST_OTHER_TEAM_MEMBER_EMAIL` / `PASSWORD`.
  - Original handover `HANDOVER.md` / `RECOVERY_STATE.md` referenced the junior developer's old folder path `c:\veyra project 1`.
