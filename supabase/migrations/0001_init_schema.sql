-- ==============================================================================
-- VEYRA Workspace — Migration 0001: Initial Normalised Schema
-- ==============================================================================
-- Notes:
--   - All instant columns use timestamptz (UTC).
--   - Calendar deadlines (due_date, target_date, week_start_date) use date and
--     are evaluated against workspace_settings.timezone (default 'Asia/Kolkata').
--   - is_blocked is a separate condition on tasks — NEVER a Kanban status.
--   - No fake member identities or demo tasks are created here.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------------------------
-- Enums
-- ------------------------------------------------------------------------------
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

-- Sequence for human-readable task codes (VYR-101, VYR-102, ...)
CREATE SEQUENCE task_code_seq START WITH 101 INCREMENT BY 1;

-- ------------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ------------------------------------------------------------------------------
CREATE TABLE profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 1 AND 120),
  display_name text CHECK (display_name IS NULL OR char_length(trim(display_name)) <= 60),
  email text NOT NULL,
  avatar_path text,
  title text CHECK (title IS NULL OR char_length(title) <= 80),
  email_notifications boolean NOT NULL DEFAULT true,
  quality_tier_pref text NOT NULL DEFAULT 'auto'
    CHECK (quality_tier_pref IN ('auto', 'high', 'reduced', 'off')),
  sidebar_collapsed_pref boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX profiles_email_lower_uidx ON profiles (lower(email));

-- ------------------------------------------------------------------------------
-- Workspace Settings (singleton row, id = 1)
-- ------------------------------------------------------------------------------
CREATE TABLE workspace_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  workspace_name text NOT NULL DEFAULT 'VEYRA Workspace'
    CHECK (char_length(trim(workspace_name)) BETWEEN 1 AND 80),
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  week_start_day smallint NOT NULL DEFAULT 1 CHECK (week_start_day BETWEEN 1 AND 7),
  weekly_update_due_day smallint NOT NULL DEFAULT 5 CHECK (weekly_update_due_day BETWEEN 1 AND 7),
  weekly_update_due_hour smallint NOT NULL DEFAULT 18 CHECK (weekly_update_due_hour BETWEEN 0 AND 23),
  weekly_update_due_minute smallint NOT NULL DEFAULT 0 CHECK (weekly_update_due_minute BETWEEN 0 AND 59),
  allow_edit_after_submit boolean NOT NULL DEFAULT true,
  invite_expiry_hours integer NOT NULL DEFAULT 72 CHECK (invite_expiry_hours BETWEEN 1 AND 336),
  email_reminders_enabled boolean NOT NULL DEFAULT true,
  updated_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------------------------
-- Workspace Members
-- ------------------------------------------------------------------------------
CREATE TABLE workspace_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  role workspace_role NOT NULL DEFAULT 'member',
  status member_status NOT NULL DEFAULT 'active',
  joined_at timestamptz NOT NULL DEFAULT now(),
  suspended_at timestamptz,
  removed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX workspace_members_role_status_idx ON workspace_members (role, status);

-- ------------------------------------------------------------------------------
-- Teams, Team Members & Team Goals
-- ------------------------------------------------------------------------------
CREATE TABLE teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text NOT NULL UNIQUE CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  description text NOT NULL DEFAULT '',
  motif_key text NOT NULL DEFAULT 'default'
    CHECK (motif_key IN ('tech', 'bizdev', 'marketing', 'default')),
  sort_order integer NOT NULL DEFAULT 0,
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES workspace_members(id) ON DELETE CASCADE,
  is_head boolean NOT NULL DEFAULT false,
  added_by uuid REFERENCES workspace_members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (team_id, member_id)
);

CREATE INDEX team_members_member_head_idx ON team_members (member_id, is_head);
CREATE INDEX team_members_team_head_idx ON team_members (team_id, is_head);

CREATE TABLE team_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
  description text,
  target_date date,
  progress_pct smallint NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  status goal_status NOT NULL DEFAULT 'not_started',
  created_by uuid REFERENCES workspace_members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX team_goals_team_idx ON team_goals (team_id, status);

-- ------------------------------------------------------------------------------
-- Invitations (hash-only token storage)
-- ------------------------------------------------------------------------------
CREATE TABLE invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL CHECK (char_length(trim(email)) BETWEEN 3 AND 254),
  token_hash text NOT NULL UNIQUE,
  role workspace_role NOT NULL DEFAULT 'member',
  initial_team_ids uuid[] NOT NULL DEFAULT '{}',
  initial_head_team_ids uuid[] NOT NULL DEFAULT '{}',
  invited_by uuid NOT NULL REFERENCES workspace_members(id) ON DELETE RESTRICT,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  accepted_user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at > created_at)
);

CREATE UNIQUE INDEX invitations_pending_email_uidx
  ON invitations (lower(email))
  WHERE accepted_at IS NULL AND revoked_at IS NULL;

CREATE INDEX invitations_expires_idx ON invitations (expires_at)
  WHERE accepted_at IS NULL AND revoked_at IS NULL;

-- ------------------------------------------------------------------------------
-- Meetings (defined before tasks so tasks can link source_meeting_id)
-- ------------------------------------------------------------------------------
CREATE TABLE meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 180),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz CHECK (ends_at IS NULL OR ends_at >= starts_at),
  location_or_url text,
  team_id uuid REFERENCES teams(id) ON DELETE SET NULL,
  agenda_md text NOT NULL DEFAULT '',
  notes_md text NOT NULL DEFAULT '',
  decisions_md text NOT NULL DEFAULT '',
  created_by uuid REFERENCES workspace_members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX meetings_starts_at_idx ON meetings (starts_at DESC);
CREATE INDEX meetings_team_idx ON meetings (team_id);

CREATE TABLE meeting_participants (
  meeting_id uuid NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES workspace_members(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (meeting_id, member_id)
);

CREATE INDEX meeting_participants_member_idx ON meeting_participants (member_id);

CREATE TABLE meeting_action_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id uuid NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  description text NOT NULL CHECK (char_length(trim(description)) BETWEEN 1 AND 500),
  responsible_member_id uuid REFERENCES workspace_members(id) ON DELETE SET NULL,
  team_id uuid REFERENCES teams(id) ON DELETE SET NULL,
  due_date date,
  converted_task_id uuid UNIQUE,
  converted_at timestamptz,
  converted_by uuid REFERENCES workspace_members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX meeting_action_items_meeting_idx ON meeting_action_items (meeting_id);

-- ------------------------------------------------------------------------------
-- Tasks, Comments, Attachments & Activity
-- ------------------------------------------------------------------------------
CREATE TABLE tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_code text NOT NULL UNIQUE DEFAULT ('VYR-' || nextval('task_code_seq')::text),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  description text,
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
  owner_id uuid REFERENCES workspace_members(id) ON DELETE SET NULL,
  created_by uuid REFERENCES workspace_members(id) ON DELETE SET NULL,
  status task_status NOT NULL DEFAULT 'todo',
  priority task_priority NOT NULL DEFAULT 'medium',
  position double precision NOT NULL DEFAULT 1000,
  due_date date,
  is_blocked boolean NOT NULL DEFAULT false,
  blocker_reason text,
  blocked_at timestamptz,
  blocked_by uuid REFERENCES workspace_members(id) ON DELETE SET NULL,
  completed_at timestamptz,
  source_meeting_id uuid REFERENCES meetings(id) ON DELETE SET NULL,
  source_action_item_id uuid UNIQUE REFERENCES meeting_action_items(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Blocked requires a meaningful reason
  CONSTRAINT tasks_blocked_reason_required_chk
    CHECK (NOT is_blocked OR char_length(trim(coalesce(blocker_reason, ''))) >= 3)
);

ALTER TABLE meeting_action_items
  ADD CONSTRAINT meeting_action_items_converted_task_fk
  FOREIGN KEY (converted_task_id) REFERENCES tasks(id) ON DELETE SET NULL;

CREATE INDEX tasks_team_status_pos_idx ON tasks (team_id, status, position);
CREATE INDEX tasks_owner_status_idx ON tasks (owner_id, status);
CREATE INDEX tasks_due_incomplete_idx ON tasks (due_date) WHERE status <> 'done';
CREATE INDEX tasks_blocked_active_idx ON tasks (is_blocked) WHERE is_blocked = true;
CREATE INDEX tasks_source_meeting_idx ON tasks (source_meeting_id) WHERE source_meeting_id IS NOT NULL;
CREATE INDEX tasks_fts_idx ON tasks USING gin (
  to_tsvector('english', coalesce(title, '') || ' ' || coalesce(description, ''))
);

CREATE TABLE task_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  author_id uuid REFERENCES workspace_members(id) ON DELETE SET NULL,
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 5000),
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX task_comments_task_created_idx ON task_comments (task_id, created_at);

CREATE TABLE task_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  uploaded_by uuid REFERENCES workspace_members(id) ON DELETE SET NULL,
  storage_path text NOT NULL UNIQUE,
  file_name text NOT NULL CHECK (char_length(trim(file_name)) BETWEEN 1 AND 255),
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 26214400),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX task_attachments_task_idx ON task_attachments (task_id, created_at DESC);

CREATE TABLE task_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES workspace_members(id) ON DELETE SET NULL,
  action text NOT NULL CHECK (char_length(trim(action)) BETWEEN 1 AND 64),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX task_activity_task_created_idx ON task_activity (task_id, created_at DESC);

-- ------------------------------------------------------------------------------
-- Announcements
-- ------------------------------------------------------------------------------
CREATE TABLE announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 180),
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 10000),
  author_id uuid REFERENCES workspace_members(id) ON DELETE SET NULL,
  scope announcement_scope NOT NULL DEFAULT 'workspace',
  team_id uuid REFERENCES teams(id) ON DELETE CASCADE,
  attachment_path text,
  attachment_name text,
  attachment_mime text,
  is_pinned boolean NOT NULL DEFAULT false,
  published_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT announcements_scope_team_chk CHECK (
    (scope = 'workspace' AND team_id IS NULL) OR
    (scope = 'team' AND team_id IS NOT NULL)
  )
);

CREATE INDEX announcements_scope_pin_pub_idx
  ON announcements (scope, is_pinned DESC, published_at DESC);
CREATE INDEX announcements_team_idx ON announcements (team_id) WHERE team_id IS NOT NULL;

-- ------------------------------------------------------------------------------
-- Content Accounts & Content Items (manual posting only)
-- ------------------------------------------------------------------------------
CREATE TABLE content_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 100),
  account_type content_account_type NOT NULL DEFAULT 'official',
  platform content_platform NOT NULL,
  handle text CHECK (handle IS NULL OR char_length(handle) <= 100),
  owner_member_id uuid REFERENCES workspace_members(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX content_accounts_platform_handle_uidx
  ON content_accounts (platform, lower(coalesce(nullif(trim(handle), ''), name)));

CREATE TABLE content_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 180),
  account_id uuid NOT NULL REFERENCES content_accounts(id) ON DELETE RESTRICT,
  platform content_platform NOT NULL,
  assignee_id uuid REFERENCES workspace_members(id) ON DELETE SET NULL,
  caption text,
  script_notes text,
  external_link text,
  attachment_path text,
  attachment_name text,
  scheduled_for timestamptz,
  stage content_stage NOT NULL DEFAULT 'idea',
  posted_at timestamptz,
  created_by uuid REFERENCES workspace_members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX content_items_scheduled_idx ON content_items (scheduled_for);
CREATE INDEX content_items_stage_account_idx ON content_items (stage, account_id);

-- ------------------------------------------------------------------------------
-- Weekly Updates
-- ------------------------------------------------------------------------------
CREATE TABLE weekly_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES workspace_members(id) ON DELETE CASCADE,
  week_start_date date NOT NULL,
  done_md text NOT NULL DEFAULT '',
  doing_md text NOT NULL DEFAULT '',
  stuck_md text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted')),
  submitted_at timestamptz,
  revision_count integer NOT NULL DEFAULT 0,
  reviewed_by uuid REFERENCES workspace_members(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (member_id, week_start_date)
);

CREATE INDEX weekly_updates_week_status_idx ON weekly_updates (week_start_date DESC, status);

-- ------------------------------------------------------------------------------
-- Notifications & Deliveries
-- ------------------------------------------------------------------------------
CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES workspace_members(id) ON DELETE CASCADE,
  type notification_type NOT NULL,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 180),
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 1000),
  entity_type text,
  entity_id uuid,
  action_url text,
  dedupe_key text NOT NULL UNIQUE,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notifications_recipient_unread_idx
  ON notifications (recipient_id, read_at, created_at DESC);

CREATE TABLE notification_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id uuid NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  channel delivery_channel NOT NULL,
  recipient_email text,
  status delivery_status NOT NULL DEFAULT 'queued',
  provider_message_id text,
  error_message text,
  attempts smallint NOT NULL DEFAULT 0,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (notification_id, channel)
);

CREATE INDEX notification_deliveries_status_idx ON notification_deliveries (status, created_at DESC);

-- ------------------------------------------------------------------------------
-- Immutable Audit Logs
-- ------------------------------------------------------------------------------
CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES workspace_members(id) ON DELETE SET NULL,
  actor_user_id uuid,
  action text NOT NULL CHECK (char_length(trim(action)) BETWEEN 1 AND 100),
  target_table text NOT NULL CHECK (char_length(trim(target_table)) BETWEEN 1 AND 64),
  target_id uuid,
  before_data jsonb,
  after_data jsonb,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX audit_logs_created_idx ON audit_logs (created_at DESC);
CREATE INDEX audit_logs_target_idx ON audit_logs (target_table, target_id);
