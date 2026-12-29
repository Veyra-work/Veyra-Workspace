# VEYRA Workspace — Database Schema (`DATABASE_SCHEMA.md`)

**Engine:** Supabase PostgreSQL 15+  
**Migration Strategy:** Version-controlled sequential SQL files under `supabase/migrations/`.  
**Timestamps:** All instant columns use `timestamptz` stored in UTC; calendar-day deadlines use `date` evaluated against `workspace_settings.timezone` (`Asia/Kolkata` default).  
**RLS:** Enabled on **every single table** (default deny). Zero client reads/writes bypass RLS.

---

## 1. Entity-Relationship Overview

```mermaid
erDiagram
    profiles ||--|| workspace_members : "extends auth.users"
    workspace_members ||--o{ team_members : "joins"
    teams ||--o{ team_members : "contains"
    teams ||--o{ team_goals : "tracks"
    teams ||--o{ tasks : "owns"
    workspace_members ||--o{ tasks : "assigned / created"
    tasks ||--o{ task_comments : "has"
    tasks ||--o{ task_attachments : "has"
    tasks ||--o{ task_activity : "logs"
    meetings ||--o{ meeting_participants : "includes"
    meetings ||--o{ meeting_action_items : "produces"
    meeting_action_items ||--o| tasks : "converts to (unique)"
    content_accounts ||--o{ content_items : "publishes"
    workspace_members ||--o{ weekly_updates : "submits"
    workspace_members ||--o{ notifications : "receives"
    notifications ||--o{ notification_deliveries : "tracks email"
```

---

## 2. Enums

```sql
CREATE TYPE workspace_role AS ENUM ('owner', 'team_head', 'member');
CREATE TYPE member_status AS ENUM ('active', 'suspended', 'removed');
CREATE TYPE task_status AS ENUM ('todo', 'in_progress', 'review', 'done');
CREATE TYPE task_priority AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE goal_status AS ENUM ('not_started', 'on_track', 'at_risk', 'completed');
CREATE TYPE content_account_type AS ENUM ('official', 'founder');
CREATE TYPE content_platform AS ENUM ('linkedin', 'instagram', 'x', 'youtube', 'newsletter', 'other');
CREATE TYPE content_stage AS ENUM ('idea', 'script', 'edit', 'approval', 'posted');
CREATE TYPE announcement_scope AS ENUM ('workspace', 'team');
CREATE TYPE notification_type AS ENUM (
  'task_assigned',
  'task_due_tomorrow',
  'task_overdue',
  'task_blocked',
  'weekly_update_missing'
);
CREATE TYPE delivery_channel AS ENUM ('in_app', 'email');
CREATE TYPE delivery_status AS ENUM ('queued', 'sent', 'failed', 'suppressed_dev_filter');
```

---

## 3. Core Tables & Constraints

### 3.1 `workspace_settings` (Singleton config row, `id = 1`)
| Column | Type | Constraints / Notes |
|---|---|---|
| `id` | `smallint PK` | `CHECK (id = 1)` |
| `workspace_name` | `text NOT NULL` | Default `'VEYRA Workspace'` |
| `timezone` | `text NOT NULL` | Default `'Asia/Kolkata'` |
| `week_start_day` | `smallint NOT NULL` | Default `1` (ISO Monday, `1..7`) |
| `weekly_update_due_day` | `smallint NOT NULL` | Default `5` (Friday, `1..7`) |
| `weekly_update_due_hour` | `smallint NOT NULL` | Default `18` (`0..23`) |
| `weekly_update_due_minute` | `smallint NOT NULL` | Default `0` (`0..59`) |
| `allow_edit_after_submit` | `boolean NOT NULL` | Default `true` |
| `invite_expiry_hours` | `integer NOT NULL` | Default `72`, `CHECK (invite_expiry_hours BETWEEN 1 AND 336)` |
| `email_reminders_enabled` | `boolean NOT NULL` | Default `true` |
| `updated_by` | `uuid FK → profiles(id)` | Nullable on seed |
| `updated_at` | `timestamptz NOT NULL` | Default `now()` |

### 3.2 `profiles` (1:1 with `auth.users`)
| Column | Type | Constraints / Notes |
|---|---|---|
| `id` | `uuid PK` | `REFERENCES auth.users(id) ON DELETE CASCADE` |
| `full_name` | `text NOT NULL` | Length `1..120` |
| `display_name` | `text` | Optional short label |
| `email` | `text NOT NULL UNIQUE` | Stored lowercase |
| `avatar_path` | `text` | Private storage path |
| `title` | `text` | Optional founding role title (user-entered, never pre-seeded) |
| `email_notifications` | `boolean NOT NULL` | Default `true` |
| `quality_tier_pref` | `text NOT NULL` | `CHECK IN ('auto','high','reduced','off')`, default `'auto'` |
| `sidebar_collapsed_pref` | `boolean NOT NULL` | Default `false` |
| `created_at` / `updated_at` | `timestamptz NOT NULL` | Default `now()` |

### 3.3 `workspace_members`
| Column | Type | Constraints / Notes |
|---|---|---|
| `id` | `uuid PK` | Default `gen_random_uuid()` |
| `user_id` | `uuid NOT NULL UNIQUE` | `FK → profiles(id) ON DELETE CASCADE` |
| `role` | `workspace_role NOT NULL` | Default `'member'` |
| `status` | `member_status NOT NULL` | Default `'active'` |
| `joined_at` | `timestamptz NOT NULL` | Default `now()` |
| `suspended_at` | `timestamptz` | Set when status → `suspended` |
| `removed_at` | `timestamptz` | Soft removal preserves audit history |
| `updated_at` | `timestamptz NOT NULL` | Default `now()` |

*Index:* `(role, status)` for fast owner/head resolution.

### 3.4 `invitations`
| Column | Type | Constraints / Notes |
|---|---|---|
| `id` | `uuid PK` | Default `gen_random_uuid()` |
| `email` | `text NOT NULL` | Stored lowercase |
| `token_hash` | `text NOT NULL UNIQUE` | SHA-256 hex of raw CSPRNG token (raw token never stored!) |
| `role` | `workspace_role NOT NULL` | `CHECK (role IN ('team_head','member','owner'))` |
| `initial_team_ids` | `uuid[] NOT NULL` | Default `'{}'` |
| `initial_head_team_ids` | `uuid[] NOT NULL` | Default `'{}'` |
| `invited_by` | `uuid NOT NULL` | `FK → workspace_members(id)` |
| `expires_at` | `timestamptz NOT NULL` | Required |
| `accepted_at` | `timestamptz` | Single-use consumption |
| `accepted_user_id` | `uuid` | `FK → profiles(id)` |
| `revoked_at` | `timestamptz` | Revocation timestamp |
| `created_at` | `timestamptz NOT NULL` | Default `now()` |

*Partial unique index:* `ON invitations (lower(email)) WHERE accepted_at IS NULL AND revoked_at IS NULL` (prevents duplicate pending invites).

### 3.5 `teams`, `team_members`, `team_goals`
**`teams`:** `id (uuid PK)`, `slug (text UNIQUE NOT NULL)`, `name (text UNIQUE NOT NULL)`, `description (text NOT NULL)`, `motif_key (text NOT NULL CHECK IN ('tech','bizdev','marketing','default'))`, `sort_order (int NOT NULL DEFAULT 0)`, `is_archived (boolean NOT NULL DEFAULT false)`, `created_at`, `updated_at`.  
*Structural Seed:* `tech-product` (`Tech & Product`), `business-development` (`Business Development`), `marketing` (`Marketing`) — **zero members assigned at seed.**

**`team_members`:** `id (uuid PK)`, `team_id (uuid FK → teams ON DELETE CASCADE)`, `member_id (uuid FK → workspace_members ON DELETE CASCADE)`, `is_head (boolean NOT NULL DEFAULT false)`, `added_by (uuid FK → workspace_members)`, `created_at`.  
*Unique:* `(team_id, member_id)`.  
*Index:* `(member_id, is_head)`.

**`team_goals`:** `id (uuid PK)`, `team_id (uuid FK → teams ON DELETE CASCADE)`, `title (text NOT NULL)`, `description (text)`, `target_date (date)`, `progress_pct (smallint NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100))`, `status (goal_status NOT NULL DEFAULT 'not_started')`, `created_by (uuid FK → workspace_members)`, `created_at`, `updated_at`.

### 3.6 `tasks`, `task_comments`, `task_attachments`, `task_activity`
**`tasks`:**
| Column | Type | Constraints / Notes |
|---|---|---|
| `id` | `uuid PK` | Default `gen_random_uuid()` |
| `task_code` | `text NOT NULL UNIQUE` | Auto-generated human ID (`VYR-101`, sequence-backed) |
| `title` | `text NOT NULL` | `CHECK (char_length(trim(title)) BETWEEN 1 AND 200)` |
| `description` | `text` | Optional markdown/plain |
| `team_id` | `uuid NOT NULL` | `FK → teams(id)` |
| `owner_id` | `uuid` | `FK → workspace_members(id)` (nullable if unassigned backlog) |
| `created_by` | `uuid NOT NULL` | `FK → workspace_members(id)` |
| `status` | `task_status NOT NULL` | Default `'todo'` (**NO blocked status!**) |
| `priority` | `task_priority NOT NULL` | Default `'medium'` |
| `position` | `double precision NOT NULL` | Fractional index for Kanban column order |
| `due_date` | `date` | Optional deadline interpreted in workspace timezone |
| `is_blocked` | `boolean NOT NULL` | Default `false` |
| `blocker_reason` | `text` | **`CHECK (NOT is_blocked OR char_length(trim(coalesce(blocker_reason,''))) >= 3)`** |
| `blocked_at` | `timestamptz` | Set when `is_blocked` transitions `false → true` |
| `blocked_by` | `uuid` | `FK → workspace_members(id)` |
| `completed_at` | `timestamptz` | Set when `status` transitions to `'done'`, cleared if reopened |
| `source_meeting_id` | `uuid` | `FK → meetings(id) ON DELETE SET NULL` |
| `source_action_item_id` | `uuid UNIQUE` | `FK → meeting_action_items(id) ON DELETE SET NULL` *(prevents duplicate task conversion!)* |
| `created_at` / `updated_at` | `timestamptz NOT NULL` | Trigger-maintained |

*Indexes:* `(team_id, status, position)`, `(owner_id, status)`, `(due_date) WHERE status <> 'done'`, `(is_blocked) WHERE is_blocked = true`, GIN full-text index on `to_tsvector('english', coalesce(title,'') || ' ' || coalesce(description,''))`.

**`task_comments`:** `id (uuid PK)`, `task_id (FK → tasks ON DELETE CASCADE)`, `author_id (FK → workspace_members)`, `body (text NOT NULL CHECK (char_length(trim(body)) >= 1))`, `edited_at`, `deleted_at` (soft delete for audit), `created_at`.

**`task_attachments`:** `id (uuid PK)`, `task_id (FK → tasks ON DELETE CASCADE)`, `uploaded_by (FK → workspace_members)`, `storage_path (text NOT NULL UNIQUE)`, `file_name (text NOT NULL)`, `mime_type (text NOT NULL)`, `size_bytes (bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 26214400))`, `created_at`.

**`task_activity` (Append-Only):** `id (uuid PK)`, `task_id (FK → tasks ON DELETE CASCADE)`, `actor_id (FK → workspace_members)`, `action (text NOT NULL)` (e.g., `created`, `status_changed`, `blocked`, `unblocked`, `reassigned`, `comment_added`, `attachment_added`, `attachment_deleted`, `converted_from_meeting`), `metadata (jsonb NOT NULL DEFAULT '{}')`, `created_at`.

### 3.7 `announcements`
`id (uuid PK)`, `title (text NOT NULL)`, `body (text NOT NULL)`, `author_id (FK → workspace_members)`, `scope (announcement_scope NOT NULL)`, `team_id (uuid FK → teams)`, **`CHECK ((scope = 'workspace' AND team_id IS NULL) OR (scope = 'team' AND team_id IS NOT NULL))`**, `attachment_path (text)`, `attachment_name (text)`, `attachment_mime (text)`, `is_pinned (boolean NOT NULL DEFAULT false)`, `published_at (timestamptz NOT NULL DEFAULT now())`, `created_at`, `updated_at`.

### 3.8 `content_accounts` & `content_items`
**`content_accounts`:** `id (uuid PK)`, `name (text NOT NULL)`, `account_type (content_account_type NOT NULL)`, `platform (content_platform NOT NULL)`, `handle (text)`, `owner_member_id (FK → workspace_members)`, `is_active (boolean NOT NULL DEFAULT true)`, `created_at`, `updated_at`.  
*Unique:* `(platform, lower(coalesce(handle, name)))`.

**`content_items`:** `id (uuid PK)`, `title (text NOT NULL)`, `account_id (uuid NOT NULL FK → content_accounts)`, `platform (content_platform NOT NULL)`, `assignee_id (uuid FK → workspace_members)`, `caption (text)`, `script_notes (text)`, `external_link (text)`, `attachment_path (text)`, `attachment_name (text)`, `scheduled_for (timestamptz)`, `stage (content_stage NOT NULL DEFAULT 'idea')`, `posted_at (timestamptz)`, `created_by (uuid FK → workspace_members)`, `created_at`, `updated_at`.  
*Index:* `(scheduled_for)`, `(stage, account_id)`. *(Manual posting only — no OAuth tokens stored!)*

### 3.9 `weekly_updates`
`id (uuid PK)`, `member_id (uuid NOT NULL FK → workspace_members ON DELETE CASCADE)`, `week_start_date (date NOT NULL)`, `done_md (text NOT NULL DEFAULT '')`, `doing_md (text NOT NULL DEFAULT '')`, `stuck_md (text NOT NULL DEFAULT '')`, `status (text NOT NULL CHECK (status IN ('draft','submitted')) DEFAULT 'draft')`, `submitted_at (timestamptz)`, `revision_count (integer NOT NULL DEFAULT 0)`, `reviewed_by (uuid FK → workspace_members)`, `reviewed_at (timestamptz)`, `review_note (text)`, `created_at`, `updated_at`.  
*Unique:* `(member_id, week_start_date)`.  
*Index:* `(week_start_date, status)`.

### 3.10 `meetings`, `meeting_participants`, `meeting_action_items`
**`meetings`:** `id (uuid PK)`, `title (text NOT NULL)`, `starts_at (timestamptz NOT NULL)`, `ends_at (timestamptz)`, `location_or_url (text)`, `team_id (uuid FK → teams)` (null = cross-team/leadership), `agenda_md (text DEFAULT '')`, `notes_md (text DEFAULT '')`, `decisions_md (text DEFAULT '')`, `created_by (uuid FK → workspace_members)`, `created_at`, `updated_at`.

**`meeting_participants`:** `meeting_id (FK → meetings ON DELETE CASCADE)`, `member_id (FK → workspace_members ON DELETE CASCADE)`, `PRIMARY KEY (meeting_id, member_id)`.

**`meeting_action_items`:** `id (uuid PK)`, `meeting_id (FK → meetings ON DELETE CASCADE)`, `description (text NOT NULL)`, `responsible_member_id (FK → workspace_members)`, `team_id (FK → teams)`, `due_date (date)`, `converted_task_id (uuid UNIQUE FK → tasks(id) ON DELETE SET NULL)`, `converted_at (timestamptz)`, `converted_by (FK → workspace_members)`, `created_at`, `updated_at`.

### 3.11 `notifications` & `notification_deliveries`
**`notifications`:** `id (uuid PK)`, `recipient_id (uuid NOT NULL FK → workspace_members ON DELETE CASCADE)`, `type (notification_type NOT NULL)`, `title (text NOT NULL)`, `body (text NOT NULL)`, `entity_type (text)`, `entity_id (uuid)`, `action_url (text)`, `dedupe_key (text NOT NULL UNIQUE)`, `read_at (timestamptz)`, `created_at`.  
*Index:* `(recipient_id, read_at, created_at DESC)`.

**`notification_deliveries`:** `id (uuid PK)`, `notification_id (uuid NOT NULL FK → notifications ON DELETE CASCADE)`, `channel (delivery_channel NOT NULL)`, `recipient_email (text)`, `status (delivery_status NOT NULL DEFAULT 'queued')`, `provider_message_id (text)`, `error_message (text)`, `attempts (smallint NOT NULL DEFAULT 0)`, `sent_at (timestamptz)`, `created_at`, `updated_at`.  
*Unique:* `(notification_id, channel)`.

### 3.12 `audit_logs` (Immutable, Owner-Read Only)
`id (uuid PK)`, `actor_id (uuid FK → workspace_members)`, `actor_user_id (uuid)`, `action (text NOT NULL)`, `target_table (text NOT NULL)`, `target_id (uuid)`, `before_data (jsonb)`, `after_data (jsonb)`, `ip_hash (text)`, `created_at (timestamptz NOT NULL DEFAULT now())`.  
*(No UPDATE/DELETE policies for any role — append-only via server/trigger.)*

---

## 4. Database Functions, Triggers & Atomic RPCs

1. **RLS Helper Functions (`SECURITY DEFINER`, `SET search_path = public`, `STABLE`):**
   - `current_member_id() → uuid` (returns `id` only if `status = 'active'`, else `NULL`)
   - `is_active_member() → boolean`
   - `is_workspace_owner() → boolean`
   - `is_team_head_of(p_team_id uuid) → boolean`
   - `is_member_of_team(p_team_id uuid) → boolean`
2. **Task Field Protection Trigger (`enforce_task_write_guards()`):**
   - Runs `BEFORE UPDATE ON tasks` for non-Owner, non-Team-Head-of-team actors.
   - Blocks changes to `owner_id`, `team_id`, `created_by`, `title`, `description`, `priority`, `due_date`, `source_meeting_id`, `source_action_item_id` (raises PostgreSQL `insufficient_privilege` exception). Allows only `status`, `position`, `is_blocked`, `blocker_reason` (on tasks owned by `current_member_id()`).
   - Auto-manages `completed_at`, `blocked_at`, `blocked_by`.
3. **Atomic Action-Item Conversion RPC (`convert_action_item_to_task(p_action_item_id uuid)`):**
   - Verifies caller is Owner or Head of the target team (or meeting creator if permitted).
   - Locks `meeting_action_items` row `FOR UPDATE`.
   - If `converted_task_id IS NOT NULL`, returns existing task id (idempotent, zero duplicates!).
   - Inserts `tasks` row with `source_meeting_id` & `source_action_item_id`, updates `meeting_action_items.converted_task_id`, logs `task_activity`, and returns new `task_id`.
4. **Immutable Task Activity Trigger:** Automatically logs creation, status transitions, block/unblock (capturing reason even after unblocking!), and reassignment.
5. **Prevent Owner Lockout Trigger:** Rejects downgrading/removing/suspending the *last active* `workspace_members` row with `role = 'owner'`.

---

## 5. Forward Migrations `0004` – `0006` (Security Hardening & Recoverable Archiving)

### Migration `0004_phase1_security_hardening.sql` *(Applied & Live-Verified on Staging)*
- Added `public.attachment_upload_intents` (`id`, `entity_type`, `entity_id`, `uploaded_by`, `storage_path UNIQUE`, `file_name`, `mime_type`, `size_bytes`, `status`, `expires_at`, `registered_attachment_id`) with RLS SELECT-only (owner or uploader) and zero direct client mutations.
- Restricted `storage.objects` SELECT policy to **registered** `task_attachments` rows only (unregistered pending uploads cannot be downloaded).
- Added `invitations_head_teams_subset_chk` CHECK constraint.
- Added immutability & cross-team write-guard triggers on `tasks`, `task_comments`, `meetings`, `content_items`, `weekly_updates`, `profiles`, and `team_goals`.
- Hardened `convert_action_item_to_task` to require the assigned member to be an active member of the target department.
- Enforced least-privilege `REVOKE`/`GRANT` on all `SECURITY DEFINER` helpers, RPCs, and trigger functions.

### Migration `0005_meetings_select_returning_fix.sql` *(Applied & Live-Verified on Staging)*
- Added `public.is_meeting_participant(p_meeting_id uuid)` `SECURITY DEFINER` helper.
- Updated `meetings_select` policy to inspect the row's columns directly (plus explicit `is_active_member()` guard), fixing PostgreSQL `INSERT ... RETURNING` failures caused by calling `STABLE` `can_view_meeting(id)` on new rows.

### Migration `0006_final_completion.sql` *(Forward Migration — Ready for Staging & Production SQL Editor)*
- Added nullable recoverable archive columns + partial indexes to:
  - `public.tasks`: `archived_at timestamptz`, `archived_by uuid REFERENCES workspace_members(id)` (`tasks_active_team_status_pos_idx`, `tasks_archived_at_idx`)
  - `public.content_items`: `archived_at timestamptz`, `archived_by uuid REFERENCES workspace_members(id)` (`content_items_active_scheduled_idx`)
  - `public.meetings`: `archived_at timestamptz`, `archived_by uuid REFERENCES workspace_members(id)` (`meetings_active_starts_at_idx`)
- Updated `enforce_task_write_guards()` so only Owners / Team Heads may archive or restore tasks (auto-manages `archived_by`).
- Extended `log_task_activity_trigger()` to record `archived` and `restored` events.
- Updated `enforce_content_item_guards()` so only Owners / Marketing Heads may archive or restore content items.
- Updated `enforce_meeting_write_guards()` to auto-manage `archived_by`.
- Updated `convert_action_item_to_task()` to reject converting action items from archived meetings and compute next position from non-archived tasks only.
- **Rollback Safety:** Additive columns and partial indexes only — zero existing rows are deleted or mutated. Older commits continue running safely against `0006`.
