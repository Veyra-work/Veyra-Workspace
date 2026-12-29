# VEYRA Workspace — Technical Debt & Risk Ledger (`TECHNICAL_DEBT.md`)

**Updated:** 2026-12-29 (IST) — Post-Phase 1.1 Live Supabase Cloud Staging Verification (`feat/phase-1-security-hardening`)

---

## 1. Phase 1 & 1.1 Security Findings (Verified Against Live Staging — `36/36` + `11/11` `0005` Isolation)

| ID | Original Issue | Phase 1 Status |
|---|---|---|
| **TD-01** | `registerTaskAttachmentAction` deleted Storage objects on any DB error | **Resolved** (`attachment_upload_intents` + `{ intentId }` only; zero Storage delete on failed insert) |
| **TD-02** | `deleteTaskAttachmentAction` removed Storage object on 0-row RLS delete | **Resolved** (`.delete().select().maybeSingle()` first; zero side effects on 0-row/error) |
| **TD-03** | `proxy.ts` dropped cleared sign-out cookies on redirect/`403` | **Resolved** (`copyResponseCookies` on all error/redirect exits) |
| **TD-04** | Non-canonical `parseStorageEntity` validation | **Resolved** (`src/lib/storage/paths.ts` + removed legacy `storagePath` download mode) |
| **TD-05** | Content upload permission wider than RLS | **Resolved** (aligned with `content_items_update` RLS) |
| **TD-06** | Missing immutability/cross-team RLS & triggers | **Resolved & Live-Verified (`0004`/`0005`)** (`TD-06a` meeting move + `TD-06b` comment `author_id` + `0005` isolation `11/11` PASS) |
| **TD-07** | Cron reminders alerted suspended/removed task owners | **Resolved** (active-owner join + `dispatchNotification` guard) |
| **TD-08** | Daily cron (`0 3 * * *` / `08:30 IST`) delays Friday `18:00 IST` alerts | **Deferred to Phase 5** (Hobby compatibility — documented in `PHASE_1_REMAINING_RISKS.md`) |
| **TD-09** | Silent 0-row RLS updates returned `{ ok: true }` | **Resolved** (`.select('id').maybeSingle()` across all mutating actions) |
| **TD-10** | Missing Zod runtime validation on Owner/misc actions | **Resolved** (strict schemas added in `src/lib/validation/schemas.ts`) |
| **TD-11** | Ignored errors in `acceptInvitationAction` | **Resolved** (rollback on `team_members`/`accepted_user_id`, explicit `signedIn` flag) |
| **TD-12** | `upsertContentItemAction` overwrote `posted_at` on edit | **Resolved** (preserves original `posted_at`) |
| **TD-13** | `inviteMemberAction` returned `inviteUrl` on prod failures | **Resolved** (strictly non-prod `suppressed_dev_filter` only) |
| **TD-14** | `Date.now()` dedupe key & missing role check in `notifyTaskBlocked` | **Resolved** (`wm.role IN ('team_head','owner')` + DB `blocked_at` / `updated_at` key) |
| **TD-15** | Missing head-team subset check on invites | **Resolved** (`createInviteSchema` `.refine()` + DB `invitations_head_teams_subset_chk`) |
| **NEW-01..10** | Unregistered Storage paths, `SECURITY DEFINER` grants, RPC assignee check, meeting/task cross-team checks, `/\` redirect, `search_path`, `NEXT_REDIRECT` in `try/catch`, `isSupabaseConfigured`, audit redaction | **Resolved & Live-Verified** (see `PHASE_1_SECURITY_CLOSURE_REPORT.md`) |
| **NEW-11** | `meetings_select` called `STABLE` `can_view_meeting(id)` querying `meetings`, blocking `INSERT ... RETURNING` with `42501` | **Resolved & Live-Verified (`0005`)** (`is_meeting_participant(uuid)` + direct predicates; `11/11` isolation checks PASS) |

---

## 2. Open Frontend, 3D, Liquid Glass & Demo Bugs (Scheduled for Phase 3)

| ID | Issue | Location |
|---|---|---|
| **TD-16** | **Confirmed live in browser (desktop & mobile):** Literal `\n` characters rendered inside Demo Weekly Updates `Done` and `Doing` textareas (JSX double-quoted strings) | `src/app/demo/updates/page.tsx:18,22,26` |
| **TD-17** | `item.scheduled_for.slice(0, 16)` passes UTC ISO timestamp into `<input type="datetime-local">`, shifting times for `Asia/Kolkata` | `src/components/features/content/content-calendar-client.tsx:128` |
| **TD-18** | Kanban reorder computes `targetTask.position + 1` without reordering array or sorting columns by `position` | `src/components/features/tasks/task-board-client.tsx:392-395` |
| **TD-19** | Create Task modal retains stale input values when cancelled/dismissed | `src/components/features/tasks/task-board-client.tsx:447,680,700,806` |
| **TD-20** | `gsap.to` tweens in S1 scene are not killed on unmount; pointer parallax stops when paused (`frameloop="demand"`) | `src/components/three/auth-relic-scene.tsx:50-71,125` |
| **TD-21** | New teams default to `motifKey: 'default'`, rendering the Marketing stacked-discs sculpture; `createVeyraMaterials` allocated per node | `src/components/features/teams/teams-overview-client.tsx:111`, `src/components/three/teams-constellation-scene.tsx:36,99,128` |
| **TD-22** | `useIdleTier` and `LiquidGlass` refraction detection do not react to resize or media-query changes | `src/components/three/lazy-scenes.tsx:25-56`, `src/components/ui/liquid-glass.tsx:66` |
| **TD-23** | Demo Dashboard hardcodes KPIs (`Due This Week: 3`, `Overdue: 0`); Demo Meetings hardcodes `'DEMO-107'` on convert | `src/app/demo/page.tsx:50-51`, `src/app/demo/meetings/page.tsx:52` |
| **TD-24** | Minor UI mismatches: sidebar unread badge caps at `99+` vs header bell `9+`; invite link label hardcodes `(dev filter suppressed email)` | `src/components/layout/workspace-shell.tsx:192,292`, `src/components/features/settings/settings-client.tsx:252` |

---

## 3. Tooling, Dependencies & Documentation Drift

- **Unused packages (`package.json`):** `react-hook-form`, `@hookform/resolvers`, and 8 of 9 `@radix-ui/*` packages (only `@radix-ui/react-slot` imported).
- **Non-blocking warnings:** `eslint@9.39.5` deprecation, Vite CJS notice on `vitest.config.ts`, parent lockfile notice (`C:\Users\taras\Documents`).
- **Doc drift:** `DEPLOYMENT_GUIDE.md:95` mentions hourly cron; `DATABASE_SCHEMA.md` predates `0004_phase1_security_hardening.sql` and `0005_meetings_select_returning_fix.sql`.
