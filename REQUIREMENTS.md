# VEYRA Workspace — Product Requirements (`REQUIREMENTS.md`)

**Document Version:** 1.0 (Planning Phase — Awaiting Owner Approval)  
**Product:** VEYRA Workspace (Internal Founding Team Management Platform)  
**Brand Rule:** Always render the complete brand name as **VEYRA** — never `EYRA` (including accessible labels, metadata, copy, emails, and fallback states).  
**Default Timezone:** `Asia/Kolkata` (configurable per workspace in `workspace_settings`).  
**Status:** Mandatory Planning Phase — no application source code written yet.

---

## 1. Product Purpose & Scope

VEYRA connects experienced retired professionals with students, founders, and small businesses. **VEYRA Workspace** is a secure, invitation-only internal productivity platform for VEYRA's founding team to manage:

- Tasks, deadlines, priorities, blockers, comments, files, and activity trails
- Departments (initial 3 teams: **Tech & Product**, **Business Development**, **Marketing**) and team goals
- Content production calendar for Official VEYRA accounts and Founder accounts (manual posting only)
- Weekly member updates (`Done`, `Doing`, `Stuck`) with configurable deadlines and review flows
- Meetings, agendas, notes, decisions, and action-item conversion into tasks
- Organisation-wide and team-scoped announcements
- In-app notifications, email alerts (Resend), and deduplicated scheduled reminders
- Role-based access control (Workspace Owner, Team Head, Team Member)

### Explicitly Out of Scope (This Release)
- Public marketing website or modification/embedding of `https://veyra-prototype-sigma.vercel.app/`
- Unrestricted public user registration / self-signup
- Automatic publishing to external social media APIs (posting stays manual)
- Inventing real VEYRA member identities, emails, or real organisational assignments
- Hardcoded/mocked dashboard metrics or fabricated statistics in production views
- Rendering functional forms, task text, tables, or calendar controls inside WebGL

---

## 2. Functional Requirements Matrix

### FR-01 — Authentication & Invitations (Invitation Only)
- **FR-01.1:** Public registration (`signUp` exposed to uninvited visitors) MUST be disabled at both Supabase Auth and application layers.
- **FR-01.2:** Only the Workspace Owner can invite new users via email (specifying initial role and optional initial team(s)).
- **FR-01.3:** Invitations carry a cryptographically random opaque token (stored as SHA-256 hash in `invitations.token_hash`), expiration timestamp (default 72 hours, configurable), single-use consumption (`accepted_at`), and revocation (`revoked_at`).
- **FR-01.4:** Dedicated invitation acceptance route (`/invite/[token]`) with clear states: valid, expired, revoked, already used, invalid, loading, and success.
- **FR-01.5:** Secure login (`/login`), session refresh (`@supabase/ssr` cookie-based), logout, and password reset / magic-link or password-based sign-in (see Section 5 — Open Decision OD-01).
- **FR-01.6:** Authenticated route protection on every workspace route via Next.js `proxy.ts` (Next.js 16 convention) AND server-side session + active `workspace_members` status validation in layouts/actions/route handlers.
- **FR-01.7:** Suspended or removed members (`status IN ('suspended', 'removed')`) immediately lose workspace access in RLS and server checks (session revoked/blocked on next request).
- **FR-01.8:** Secure initial Workspace Owner bootstrap procedure documented using an environment-gated one-time CLI/server script (never a public HTTP endpoint and never hardcoded credentials).

### FR-02 — Application Navigation & Shell
- **FR-02.1:** Desktop collapsible navy sidebar containing all 9 primary routes:
  1. Home (`/`)
  2. Task Board (`/tasks`)
  3. My Tasks (`/my-tasks`)
  4. Teams (`/teams`)
  5. Content Calendar (`/content`)
  6. Weekly Updates (`/updates`)
  7. Meetings (`/meetings`)
  8. Notifications (`/notifications`)
  9. Settings (`/settings`)
- **FR-02.2:** Sidebar displays official VEYRA brand mark (with intact accessible wordmark), collapse/expand toggle (persisted per user/device), authenticated user profile summary, avatar/initials, and role badge.
- **FR-02.3:** Mobile navigation (`< 1024px` / `< 768px`) provides a bottom navigation bar for the 5 highest-frequency destinations (`Home`, `Board`, `My Tasks`, `Alerts`, `More`) opening a Liquid Glass drawer for the remaining sections (`Teams`, `Content Calendar`, `Weekly Updates`, `Meetings`, `Settings`, `Log out`).
- **FR-02.4:** Every critical workflow is fully usable at 320px–1920px viewports.

### FR-03 — Home Dashboard
All metrics MUST be derived from real PostgreSQL queries scoped to the authenticated user's permissions.
- **FR-03.1 (My Work):** Tasks assigned to the current user, due this week (evaluated in workspace timezone `Asia/Kolkata`), overdue tasks, and blocked tasks.
- **FR-03.2 (Workspace Information):** Pinned/recent authorised announcements, upcoming meetings, current week's update submission status, relevant team progress indicators, and recent activity stream.
- **FR-03.3 (Quick Actions — role-gated):** Create task (Owner / Team Head), Submit weekly update (all active members), View team (all authorised members), Add meeting (Owner / Team Head — confirm in OD-02), Create content item (Owner / Marketing / authorised roles).
- **FR-03.4:** Compact, non-obstructive 3D convergence welcome header paired with immediate above-the-fold task visibility (and full non-WebGL fallback).
- **FR-03.5:** Real empty states when no records exist (never placeholder fabricated metrics).

### FR-04 — Task Board & Kanban
- **FR-04.1:** Workflow columns: `todo` (To Do) → `in_progress` (In Progress) → `review` (Review) → `done` (Done).
- **FR-04.2:** `is_blocked` is a **separate condition/flag**, NEVER an additional Kanban stage.
- **FR-04.3:** Setting `is_blocked = true` REQUIRES a non-empty `blocker_reason` (enforced via Zod, server action, AND PostgreSQL `CHECK` constraint). Clearing `is_blocked` clears or archives the active reason into `task_activity`.
- **FR-04.4:** Drag-and-drop via `dnd-kit` between permitted stages with keyboard-accessible drag/move alternatives and accessible List View toggle (mandatory alternative on mobile).
- **FR-04.5:** Filter by team, owner, priority (`low`, `medium`, `high`, `urgent`), deadline range, and blocked/overdue status; full-text search across title and description.
- **FR-04.6:** Real-time updates via Supabase Realtime (filtered by RLS) across connected sessions.
- **FR-04.7:** Visual overdue and blocked indicators on cards and rows.
- **FR-04.8:** Complete mutation persistence and immutable `task_activity` history logging.
- **FR-04.9:** Duplicate-submission protection (idempotency keys / disabled pending state / optimistic rollback on error).

### FR-05 — Task Details & Attachments
- **FR-05.1:** Dedicated route `/tasks/[id]` AND responsive slide-over Liquid Glass task inspector from board/list views (deep-linkable URL).
- **FR-05.2:** Fields: `title`, `description`, `owner_id`, `team_id`, `due_at` / `due_date`, `priority`, `status`, `is_blocked`, `blocker_reason`, `source_meeting_id` (if converted), attachments, comments, `created_at`, `updated_at`, and activity history.
- **FR-05.3:** Private Supabase Storage uploads with upload progress indicator, client + server MIME/extension/size validation (default max 25 MB, strict allowlist), safe preview for images/PDFs/text, authenticated short-lived signed download URLs, and authorised deletion.
- **FR-05.4:** Field-level authorisation: Team Members may NOT reassign `owner_id`, change `team_id`, modify `due_at`/`priority` (protected fields — confirm exact writable subset in `RBAC_MATRIX.md`), or edit tasks belonging to other members.
- **FR-05.5:** Comments support creation, edit/delete by author (or Owner moderation), timestamps, and activity entries.

### FR-06 — Teams & Goals
- **FR-06.1:** Seed three structural initial teams (with **no** invented member identities or fake assignments):
  - **Tech & Product** — technology, development, engineering, product design, technical delivery
  - **Business Development** — partnerships, growth opportunities, stakeholder relationships, business strategy
  - **Marketing** — branding, content, social media, campaigns, communications
- **FR-06.2:** Team Overview includes an interactive 3D three-department sculptural constellation AND an equally functional non-3D card/list selector alternative.
- **FR-06.3:** Each team detail page (`/teams/[slug]`) displays: name, description, team head (unassigned until Owner configures), members, goals (`team_goals` with status/progress/target date), assigned tasks, completed/pending/blocked counts, completion percentage derived from real tasks, and team weekly updates.
- **FR-06.4:** Workspace Owner can create/archive teams and assign/remove team heads and members.

### FR-07 — Content Calendar
- **FR-07.1:** Accounts managed in `content_accounts` covering both **Official VEYRA accounts** (`account_type = 'official'`) and **Founder accounts** (`account_type = 'founder'`).
- **FR-07.2:** Content fields: `title`, `account_id`, `platform`, `assignee_id`, `caption`, `script_notes`, `attachment_url` / private attachment link, `scheduled_for` (displayed in workspace timezone), `stage`.
- **FR-07.3:** Stages: `idea` (Idea) → `script` (Script) → `edit` (Edit) → `approval` (Approval) → `posted` (Posted).
- **FR-07.4:** Views: Monthly calendar, Weekly view, and List view (responsive; List/Week default on narrow phones).
- **FR-07.5:** Filters by stage, account, platform, and assignee.
- **FR-07.6:** Content preview side panel and responsive create/edit form. Manual posting only — moving to `posted` records timestamp/actor without calling external social APIs.

### FR-08 — Weekly Updates
- **FR-08.1:** Weekly reporting per active member keyed by `(workspace_member_id, week_start_date)` where week boundaries follow workspace timezone (`Asia/Kolkata`, ISO week Monday–Sunday unless changed in `workspace_settings`).
- **FR-08.2:** Three mandatory sections: `done_md` (Done), `doing_md` (Doing), `stuck_md` (Stuck).
- **FR-08.3:** Supports draft save, submission (`submitted_at`), edit policy configurable in `workspace_settings` (`allow_edit_after_submit`, lock after deadline or allow amended edits tracked with `updated_at` / revision count), submission history, missing-update indicators, Owner/Team Head review (`reviewed_by`, `reviewed_at`, `review_note`), and weekly team/workspace completion summaries.
- **FR-08.4:** Configurable weekly submission deadline day & time in `workspace_settings` (default Friday 18:00 `Asia/Kolkata`, configurable).

### FR-09 — Meetings & Action-Item Conversion
- **FR-09.1:** Meeting fields: `title`, `starts_at`, `ends_at`, `location_or_url`, `participants` (`meeting_participants`), `agenda`, `notes`, `decisions`, and `action_items` (`meeting_action_items`).
- **FR-09.2:** Each action item supports: `description`, `responsible_member_id`, `team_id`, `due_date`, and one-click conversion into a workspace task.
- **FR-09.3:** Converting an action item creates a `tasks` row with `source_meeting_id` AND `source_action_item_id`, updates `meeting_action_items.converted_task_id`, and executes inside an atomic PostgreSQL RPC/transaction with a `UNIQUE` constraint preventing accidental duplicate task creation even on double-click or race condition.

### FR-10 — Announcements
- **FR-10.1:** Workspace Owner publishes organisation-wide (`scope = 'workspace'`) or team-specific (`scope = 'team'`) announcements.
- **FR-10.2:** Team Heads publish announcements restricted strictly to teams they head (`scope = 'team'`).
- **FR-10.3:** Fields: `title`, `body`, `author_id`, `published_at`, `scope`, `team_id`, optional private attachment, `is_pinned`.
- **FR-10.4:** Members read only workspace-wide announcements and announcements for teams they belong to.

### FR-11 — Alerts, Notifications & Scheduled Reminders
- **FR-11.1:** Required events:
  1. `task_assigned` (in-app + optional email)
  2. `task_due_tomorrow` (scheduled, in-app + email)
  3. `task_overdue` (scheduled, in-app + email)
  4. `task_blocked` (immediate — notifies task owner's **team head(s)** AND **workspace owner(s)**)
  5. `weekly_update_missing` (scheduled after configured deadline in `Asia/Kolkata`, in-app + email)
- **FR-11.2:** Notification centre (`/notifications` + compact bell popover in top bar) with unread count, mark-as-read, mark-all-as-read, entity deep links, and timestamps.
- **FR-11.3:** Deduplication via unique `dedupe_key` on `notifications` and `notification_deliveries` so repeated cron runs never spam duplicates.
- **FR-11.4:** Email delivery status tracking (`queued`, `sent`, `failed`, `suppressed_dev_filter`) and error capture in `notification_deliveries`.
- **FR-11.5:** Safety guard during development: `EMAIL_ALLOWLIST` env var restricts outbound Resend emails strictly to explicitly configured test recipients (any other address logged as `suppressed_dev_filter`).
- **FR-11.6:** Scheduled jobs invoked via Vercel Cron (authenticated with `CRON_SECRET` Bearer check, constant-time compare) — or Supabase `pg_cron` option documented in OD-04.

### FR-12 — Workspace Settings & Governance
- **FR-12.1:** Profile preferences (display name, avatar, notification email preferences, reduced-motion override, 3D visual quality tier: `Auto` / `High` / `Reduced` / `Off`).
- **FR-12.2:** Owner-only Workspace Settings: workspace name, timezone (`Asia/Kolkata`), weekly update deadline (day/hour/minute), post-submit edit policy, invitation expiry hours, email notification toggles.
- **FR-12.3:** Owner-only Member Management: invite, resend/revoke invitation, assign/change role, activate/suspend/remove member, manage team memberships and team head designations.
- **FR-12.4:** Owner-only Audit Log viewer (`audit_logs`) for privileged mutations.

---

## 3. Non-Functional Requirements

| Category | Requirement |
|---|---|
| **Security** | RLS enabled on every application table; server-side role verification; zero service-role key exposure to client; private Storage buckets with signed URLs (short TTL); strict Zod validation; file MIME/size caps; audit logs; CSPRNG tokens hashed at rest; safe generic error messages; env validation at startup (`src/lib/env.ts`). |
| **Performance** | Initial HTML/data interactive without waiting for WebGL; lazy-loaded 3D via `next/dynamic({ ssr: false })` + idle mount; DPR capped (`[1, 1.75]` desktop, `[1, 1.25]` mobile); frameloop paused on hidden tab / offscreen viewport / inactive route; compressed GLBs & 512px/1K adaptive HDRIs/maps; indexed SQL queries; paginated lists. |
| **Reliability** | 100% of essential workflows function when WebGL is disabled or crashes (`ErrorBoundary` + `webglcontextlost` recovery + static SVG/CSS luxury fallback). |
| **Accessibility** | WCAG 2.1 AA contrast (`>= 4.5:1` for body/labels, `>= 3:1` for large text/UI controls); full keyboard navigation; visible gold focus rings; screen-reader labels ensuring "VEYRA" is never announced as "EYRA"; `prefers-reduced-motion` and `prefers-reduced-transparency` honoured globally. |
| **Responsiveness** | Zero horizontal overflow and full usability verified across `320px`, `360px`, `390px`, `414px`, `768px`, `1024px`, `1366px`, `1440px`, and `1920px`. Touch targets `>= 44×44px` on touch/mobile viewports. |
| **Maintainability** | TypeScript `strict: true`, no `any` leaks, version-controlled Supabase SQL migrations, modular domain services, automated unit/integration/RLS/E2E test coverage. |

---

## 4. Documented Assumptions

1. **Single-Organisation Deployment:** VEYRA Workspace serves a single internal organisation (`VEYRA`) rather than multi-tenant SaaS billing, though schemas remain clean and extensible.
2. **Initial Team Names:** The three seeded teams are `Tech & Product`, `Business Development`, and `Marketing`. No member accounts or fake org data are seeded.
3. **Final Line of User Prompt:** The user prompt's Delivery Requirements section ended at `- Desktop and mobile` — interpreted as **desktop and mobile screenshots/verification evidence** across the required breakpoints.
4. **3D Asset Reuse Policy:** External assets are used strictly under verified CC0 or CC BY 4.0 licences with full attribution in the in-app Credits view and `3D_ASSET_MANIFEST.md`.
5. **Timezone Handling:** Stored timestamps use `timestamptz` (UTC) in PostgreSQL; business logic for "due today", "due tomorrow", "due this week", "overdue", and ISO week boundaries evaluates against `workspace_settings.timezone` (`Asia/Kolkata` initially).
6. **External MCP Note:** `21st.dev` / UI Discovery MCP tools were not installed in this session, and Mobbin MCP returned a paid-plan requirement; UI pattern synthesis is therefore documented from verified public design research and direct inspection of the live VEYRA prototype.

---

## 5. Unresolved Decisions (For Owner Approval Before Phase 1/2)

| ID | Decision | Options / Proposed Default | Impact |
|---|---|---|---|
| **OD-01** | Primary Sign-In Method after Invite Acceptance | **Proposed default:** Email + Password set during `/invite/[token]` acceptance (with optional Magic Link toggle in `/login`). Alternative: Magic Link / OTP only. | Affects Supabase Auth templates & `/invite/[token]` UX |
| **OD-02** | Who can create Meetings & Content Items? | **Proposed default:** Meetings created by Owner & Team Heads (Members can view & comment/add notes when participating); Content Items created/edited by Owner, Marketing Team Head & Marketing members (other teams read-only unless assigned). Confirm if all members should create meetings. | Affects `RBAC_MATRIX.md` & RLS policies |
| **OD-03** | Cross-Team Task Visibility | **Proposed default:** Owner sees all teams; Team Heads see their headed team(s) + tasks they own/are mentioned on; Members see tasks belonging to their assigned team(s) + tasks they own. Confirm whether ALL authenticated team members should have read-only visibility across all 3 teams (transparency mode) vs strict team isolation (privacy mode). | Critical for RLS policies on `tasks`, `team_goals`, `weekly_updates`, `announcements` |
| **OD-04** | Weekly Update Edit Policy after Submission | **Proposed default:** Editable until review or deadline; after submission revisions are logged (`revision_count`, `updated_at`), with optional Owner lock toggle in Settings. | Affects `weekly_updates` RLS |
| **OD-05** | Scheduled Job Runner | **Proposed default:** Vercel Cron (`vercel.json`) hitting protected `/api/cron/reminders` every 15–60 min with `CRON_SECRET`. Alternative: Supabase `pg_cron` + Edge Function (note: Vercel Hobby limits cron frequency to daily; confirm Vercel Pro vs Supabase `pg_cron`). | Affects deployment setup & reminder precision |
| **OD-06** | Official Brand Logo Assets | We extracted the exact inline SVG `V` chamfered monogram & `icon.svg` from the prototype. Please confirm if high-res official vector lockup files exist or if this exact two-polygon mark + `Jost` wordmark is the canonical logo. | Affects header, login, email templates, favicon |
| **OD-07** | Initial Task Visibility Scope on Attachment Upload | **Proposed default:** Attachments max 25 MB; allowed types: PDF, PNG, JPG, JPEG, WebP, GIF, SVG-disallowed (security), DOCX, XLSX, PPTX, TXT, MD, CSV, ZIP. Confirm if video/audio uploads are needed. | Affects Storage validation & previewers |
