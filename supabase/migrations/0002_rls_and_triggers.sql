-- ==============================================================================
-- VEYRA Workspace — Migration 0002: Triggers, Helper Functions & Strict RLS
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- Generic updated_at Trigger
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles',
    'workspace_settings',
    'workspace_members',
    'teams',
    'team_goals',
    'meetings',
    'meeting_action_items',
    'tasks',
    'announcements',
    'content_accounts',
    'content_items',
    'weekly_updates',
    'notification_deliveries'
  ]
  LOOP
    EXECUTE format(
      'CREATE TRIGGER %I_set_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at();',
      t, t
    );
  END LOOP;
END;
$$;

-- ------------------------------------------------------------------------------
-- Security-Definer RLS Helper Functions (fixed search_path)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION current_member_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT wm.id
  FROM workspace_members wm
  WHERE wm.user_id = auth.uid()
    AND wm.status = 'active'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION is_active_member()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT current_member_id() IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION is_workspace_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM workspace_members wm
    WHERE wm.user_id = auth.uid()
      AND wm.status = 'active'
      AND wm.role = 'owner'
  );
$$;

CREATE OR REPLACE FUNCTION is_member_of_team(p_team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM team_members tm
    JOIN workspace_members wm ON wm.id = tm.member_id
    WHERE tm.team_id = p_team_id
      AND wm.user_id = auth.uid()
      AND wm.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION is_team_head_of(p_team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM team_members tm
    JOIN workspace_members wm ON wm.id = tm.member_id
    WHERE tm.team_id = p_team_id
      AND wm.user_id = auth.uid()
      AND wm.status = 'active'
      AND tm.is_head = true
      AND wm.role IN ('team_head', 'owner')
  );
$$;

CREATE OR REPLACE FUNCTION is_marketing_member()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM team_members tm
    JOIN teams t ON t.id = tm.team_id
    JOIN workspace_members wm ON wm.id = tm.member_id
    WHERE t.slug = 'marketing'
      AND wm.user_id = auth.uid()
      AND wm.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION is_marketing_head()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM team_members tm
    JOIN teams t ON t.id = tm.team_id
    JOIN workspace_members wm ON wm.id = tm.member_id
    WHERE t.slug = 'marketing'
      AND wm.user_id = auth.uid()
      AND wm.status = 'active'
      AND tm.is_head = true
      AND wm.role IN ('team_head', 'owner')
  );
$$;

CREATE OR REPLACE FUNCTION shares_team_with_member(p_target_member_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM team_members my_tm
    JOIN team_members other_tm ON other_tm.team_id = my_tm.team_id
    JOIN workspace_members wm ON wm.id = my_tm.member_id
    WHERE wm.user_id = auth.uid()
      AND wm.status = 'active'
      AND other_tm.member_id = p_target_member_id
  );
$$;

CREATE OR REPLACE FUNCTION is_head_of_member(p_target_member_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM team_members my_tm
    JOIN team_members target_tm ON target_tm.team_id = my_tm.team_id
    JOIN workspace_members wm ON wm.id = my_tm.member_id
    WHERE wm.user_id = auth.uid()
      AND wm.status = 'active'
      AND my_tm.is_head = true
      AND wm.role IN ('team_head', 'owner')
      AND target_tm.member_id = p_target_member_id
  );
$$;

CREATE OR REPLACE FUNCTION can_view_task(p_task_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM tasks tk
    WHERE tk.id = p_task_id
      AND (
        is_workspace_owner()
        OR is_team_head_of(tk.team_id)
        OR is_member_of_team(tk.team_id)
        OR tk.owner_id = current_member_id()
      )
  );
$$;

CREATE OR REPLACE FUNCTION can_view_meeting(p_meeting_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM meetings m
    WHERE m.id = p_meeting_id
      AND (
        is_workspace_owner()
        OR m.created_by = current_member_id()
        OR (m.team_id IS NOT NULL AND (is_team_head_of(m.team_id) OR is_member_of_team(m.team_id)))
        OR EXISTS (
          SELECT 1
          FROM meeting_participants mp
          WHERE mp.meeting_id = m.id
            AND mp.member_id = current_member_id()
        )
      )
  );
$$;

-- ------------------------------------------------------------------------------
-- Prevent Last Active Owner Lockout
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION prevent_last_owner_lockout()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  remaining_owners integer;
BEGIN
  IF OLD.role = 'owner' AND OLD.status = 'active' THEN
    IF (TG_OP = 'DELETE') OR (NEW.role <> 'owner' OR NEW.status <> 'active') THEN
      SELECT count(*) INTO remaining_owners
      FROM workspace_members
      WHERE role = 'owner'
        AND status = 'active'
        AND id <> OLD.id;

      IF remaining_owners < 1 THEN
        RAISE EXCEPTION 'Cannot remove, suspend, or downgrade the last active Workspace Owner.';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER workspace_members_prevent_last_owner
  BEFORE UPDATE OR DELETE ON workspace_members
  FOR EACH ROW
  EXECUTE FUNCTION prevent_last_owner_lockout();

-- ------------------------------------------------------------------------------
-- Task Field-Level Write Guard + Automatic Timestamps
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION enforce_task_write_guards()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor uuid := current_member_id();
  is_admin_or_head boolean := false;
  is_service_call boolean := (auth.uid() IS NULL);
BEGIN
  -- Auto-manage blocker metadata
  IF NEW.is_blocked = true AND (TG_OP = 'INSERT' OR OLD.is_blocked = false) THEN
    NEW.blocked_at := COALESCE(NEW.blocked_at, now());
    NEW.blocked_by := COALESCE(NEW.blocked_by, actor);
  ELSIF NEW.is_blocked = false THEN
    NEW.blocked_at := NULL;
    NEW.blocked_by := NULL;
    NEW.blocker_reason := NULL;
  END IF;

  -- Auto-manage completion timestamp
  IF NEW.status = 'done' AND (TG_OP = 'INSERT' OR OLD.status <> 'done') THEN
    NEW.completed_at := COALESCE(NEW.completed_at, now());
  ELSIF NEW.status <> 'done' THEN
    NEW.completed_at := NULL;
  END IF;

  -- Skip auth checks for service-role / internal RPC migrations
  IF is_service_call OR TG_OP = 'INSERT' THEN
    RETURN NEW;
  END IF;

  is_admin_or_head := is_workspace_owner() OR (
    is_team_head_of(OLD.team_id) AND is_team_head_of(NEW.team_id)
  );

  IF NOT is_admin_or_head THEN
    -- Team Members may ONLY modify status, position, is_blocked, blocker_reason on their OWN tasks
    IF OLD.owner_id IS DISTINCT FROM actor THEN
      RAISE EXCEPTION 'Only the task owner, team head, or workspace owner may update this task.'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.title IS DISTINCT FROM OLD.title
      OR NEW.description IS DISTINCT FROM OLD.description
      OR NEW.team_id IS DISTINCT FROM OLD.team_id
      OR NEW.owner_id IS DISTINCT FROM OLD.owner_id
      OR NEW.created_by IS DISTINCT FROM OLD.created_by
      OR NEW.priority IS DISTINCT FROM OLD.priority
      OR NEW.due_date IS DISTINCT FROM OLD.due_date
      OR NEW.source_meeting_id IS DISTINCT FROM OLD.source_meeting_id
      OR NEW.source_action_item_id IS DISTINCT FROM OLD.source_action_item_id
      OR NEW.task_code IS DISTINCT FROM OLD.task_code
    THEN
      RAISE EXCEPTION 'Team members cannot modify protected task ownership or scheduling fields.'
        USING ERRCODE = '42501';
    END IF;
  ELSIF NOT is_workspace_owner() AND NEW.owner_id IS NOT NULL THEN
    -- Team Heads may only assign to active members of their headed team
    IF NOT EXISTS (
      SELECT 1
      FROM team_members tm
      JOIN workspace_members wm ON wm.id = tm.member_id
      WHERE tm.team_id = NEW.team_id
        AND tm.member_id = NEW.owner_id
        AND wm.status = 'active'
    ) THEN
      RAISE EXCEPTION 'Team heads can only assign tasks to active members of the task team.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER tasks_enforce_write_guards
  BEFORE INSERT OR UPDATE ON tasks
  FOR EACH ROW
  EXECUTE FUNCTION enforce_task_write_guards();

-- ------------------------------------------------------------------------------
-- Immutable Task Activity Logging Trigger
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION log_task_activity_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor uuid := current_member_id();
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO task_activity (task_id, actor_id, action, metadata)
    VALUES (
      NEW.id,
      COALESCE(actor, NEW.created_by),
      CASE WHEN NEW.source_meeting_id IS NOT NULL THEN 'converted_from_meeting' ELSE 'created' END,
      jsonb_build_object(
        'status', NEW.status,
        'priority', NEW.priority,
        'owner_id', NEW.owner_id,
        'team_id', NEW.team_id,
        'source_meeting_id', NEW.source_meeting_id
      )
    );
    RETURN NEW;
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO task_activity (task_id, actor_id, action, metadata)
    VALUES (NEW.id, actor, 'status_changed', jsonb_build_object('from', OLD.status, 'to', NEW.status));
  END IF;

  IF OLD.is_blocked IS DISTINCT FROM NEW.is_blocked THEN
    INSERT INTO task_activity (task_id, actor_id, action, metadata)
    VALUES (
      NEW.id,
      actor,
      CASE WHEN NEW.is_blocked THEN 'blocked' ELSE 'unblocked' END,
      jsonb_build_object(
        'reason', CASE WHEN NEW.is_blocked THEN NEW.blocker_reason ELSE OLD.blocker_reason END
      )
    );
  ELSIF NEW.is_blocked AND OLD.blocker_reason IS DISTINCT FROM NEW.blocker_reason THEN
    INSERT INTO task_activity (task_id, actor_id, action, metadata)
    VALUES (
      NEW.id,
      actor,
      'blocker_reason_updated',
      jsonb_build_object('from', OLD.blocker_reason, 'to', NEW.blocker_reason)
    );
  END IF;

  IF OLD.owner_id IS DISTINCT FROM NEW.owner_id THEN
    INSERT INTO task_activity (task_id, actor_id, action, metadata)
    VALUES (NEW.id, actor, 'reassigned', jsonb_build_object('from', OLD.owner_id, 'to', NEW.owner_id));
  END IF;

  IF OLD.priority IS DISTINCT FROM NEW.priority THEN
    INSERT INTO task_activity (task_id, actor_id, action, metadata)
    VALUES (NEW.id, actor, 'priority_changed', jsonb_build_object('from', OLD.priority, 'to', NEW.priority));
  END IF;

  IF OLD.due_date IS DISTINCT FROM NEW.due_date THEN
    INSERT INTO task_activity (task_id, actor_id, action, metadata)
    VALUES (NEW.id, actor, 'due_date_changed', jsonb_build_object('from', OLD.due_date, 'to', NEW.due_date));
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER tasks_log_activity
  AFTER INSERT OR UPDATE ON tasks
  FOR EACH ROW
  EXECUTE FUNCTION log_task_activity_trigger();

-- ------------------------------------------------------------------------------
-- Enable RLS on ALL Application Tables
-- ------------------------------------------------------------------------------
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE meeting_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE meeting_action_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE weekly_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- RLS Policies: profiles
-- ------------------------------------------------------------------------------
CREATE POLICY profiles_select ON profiles FOR SELECT USING (
  is_active_member() AND (
    id = auth.uid()
    OR is_workspace_owner()
    OR EXISTS (
      SELECT 1 FROM workspace_members wm
      WHERE wm.user_id = profiles.id
        AND wm.status = 'active'
        AND (wm.role IN ('owner', 'team_head') OR shares_team_with_member(wm.id))
    )
  )
);

CREATE POLICY profiles_update_self ON profiles FOR UPDATE
  USING (is_active_member() AND id = auth.uid())
  WITH CHECK (is_active_member() AND id = auth.uid());

-- ------------------------------------------------------------------------------
-- RLS Policies: workspace_settings
-- ------------------------------------------------------------------------------
CREATE POLICY workspace_settings_select ON workspace_settings FOR SELECT
  USING (is_active_member());

CREATE POLICY workspace_settings_update_owner ON workspace_settings FOR UPDATE
  USING (is_workspace_owner())
  WITH CHECK (is_workspace_owner());

-- ------------------------------------------------------------------------------
-- RLS Policies: workspace_members (NO self-escalation!)
-- ------------------------------------------------------------------------------
CREATE POLICY workspace_members_select ON workspace_members FOR SELECT USING (
  is_active_member() AND (
    is_workspace_owner()
    OR user_id = auth.uid()
    OR role IN ('owner', 'team_head')
    OR shares_team_with_member(id)
  )
);

CREATE POLICY workspace_members_insert_owner ON workspace_members FOR INSERT
  WITH CHECK (is_workspace_owner());

CREATE POLICY workspace_members_update_owner ON workspace_members FOR UPDATE
  USING (is_workspace_owner())
  WITH CHECK (is_workspace_owner());

-- ------------------------------------------------------------------------------
-- RLS Policies: teams, team_members, team_goals
-- ------------------------------------------------------------------------------
CREATE POLICY teams_select ON teams FOR SELECT USING (
  is_workspace_owner() OR is_member_of_team(id) OR is_team_head_of(id)
);

CREATE POLICY teams_manage_owner ON teams FOR ALL
  USING (is_workspace_owner())
  WITH CHECK (is_workspace_owner());

CREATE POLICY team_members_select ON team_members FOR SELECT USING (
  is_workspace_owner()
  OR member_id = current_member_id()
  OR is_member_of_team(team_id)
  OR is_team_head_of(team_id)
);

CREATE POLICY team_members_manage_owner ON team_members FOR ALL
  USING (is_workspace_owner())
  WITH CHECK (is_workspace_owner());

CREATE POLICY team_goals_select ON team_goals FOR SELECT USING (
  is_workspace_owner() OR is_team_head_of(team_id) OR is_member_of_team(team_id)
);

CREATE POLICY team_goals_insert ON team_goals FOR INSERT WITH CHECK (
  is_workspace_owner() OR is_team_head_of(team_id)
);

CREATE POLICY team_goals_update ON team_goals FOR UPDATE
  USING (is_workspace_owner() OR is_team_head_of(team_id))
  WITH CHECK (is_workspace_owner() OR is_team_head_of(team_id));

CREATE POLICY team_goals_delete ON team_goals FOR DELETE USING (
  is_workspace_owner() OR is_team_head_of(team_id)
);

-- ------------------------------------------------------------------------------
-- RLS Policies: invitations (Owner only; acceptance happens via server-only admin)
-- ------------------------------------------------------------------------------
CREATE POLICY invitations_select_owner ON invitations FOR SELECT
  USING (is_workspace_owner());

CREATE POLICY invitations_insert_owner ON invitations FOR INSERT
  WITH CHECK (is_workspace_owner());

CREATE POLICY invitations_update_owner ON invitations FOR UPDATE
  USING (is_workspace_owner())
  WITH CHECK (is_workspace_owner());

-- ------------------------------------------------------------------------------
-- RLS Policies: tasks, comments, attachments, activity
-- ------------------------------------------------------------------------------
CREATE POLICY tasks_select ON tasks FOR SELECT USING (
  is_workspace_owner()
  OR is_team_head_of(team_id)
  OR is_member_of_team(team_id)
  OR owner_id = current_member_id()
);

CREATE POLICY tasks_insert ON tasks FOR INSERT WITH CHECK (
  is_workspace_owner() OR (
    is_team_head_of(team_id)
    AND (
      owner_id IS NULL OR EXISTS (
        SELECT 1 FROM team_members tm
        JOIN workspace_members wm ON wm.id = tm.member_id
        WHERE tm.team_id = tasks.team_id
          AND tm.member_id = tasks.owner_id
          AND wm.status = 'active'
      )
    )
  )
);

CREATE POLICY tasks_update ON tasks FOR UPDATE
  USING (
    is_workspace_owner()
    OR is_team_head_of(team_id)
    OR owner_id = current_member_id()
  )
  WITH CHECK (
    is_workspace_owner()
    OR is_team_head_of(team_id)
    OR owner_id = current_member_id()
  );

CREATE POLICY tasks_delete ON tasks FOR DELETE USING (
  is_workspace_owner() OR is_team_head_of(team_id)
);

CREATE POLICY task_comments_select ON task_comments FOR SELECT USING (
  can_view_task(task_id)
);

CREATE POLICY task_comments_insert ON task_comments FOR INSERT WITH CHECK (
  is_active_member()
  AND author_id = current_member_id()
  AND can_view_task(task_id)
);

CREATE POLICY task_comments_update ON task_comments FOR UPDATE
  USING (is_workspace_owner() OR author_id = current_member_id())
  WITH CHECK (is_workspace_owner() OR author_id = current_member_id());

CREATE POLICY task_attachments_select ON task_attachments FOR SELECT USING (
  can_view_task(task_id)
);

CREATE POLICY task_attachments_insert ON task_attachments FOR INSERT WITH CHECK (
  uploaded_by = current_member_id()
  AND EXISTS (
    SELECT 1 FROM tasks tk
    WHERE tk.id = task_attachments.task_id
      AND (is_workspace_owner() OR is_team_head_of(tk.team_id) OR tk.owner_id = current_member_id())
  )
);

CREATE POLICY task_attachments_delete ON task_attachments FOR DELETE USING (
  is_workspace_owner()
  OR EXISTS (
    SELECT 1 FROM tasks tk
    WHERE tk.id = task_attachments.task_id AND is_team_head_of(tk.team_id)
  )
  OR (
    uploaded_by = current_member_id()
    AND EXISTS (
      SELECT 1 FROM tasks tk
      WHERE tk.id = task_attachments.task_id AND tk.owner_id = current_member_id()
    )
  )
);

CREATE POLICY task_activity_select ON task_activity FOR SELECT USING (
  can_view_task(task_id)
);

-- ------------------------------------------------------------------------------
-- RLS Policies: announcements
-- ------------------------------------------------------------------------------
CREATE POLICY announcements_select ON announcements FOR SELECT USING (
  is_active_member() AND (
    is_workspace_owner()
    OR scope = 'workspace'
    OR (scope = 'team' AND (is_member_of_team(team_id) OR is_team_head_of(team_id)))
  )
);

CREATE POLICY announcements_insert ON announcements FOR INSERT WITH CHECK (
  is_workspace_owner() OR (
    scope = 'team'
    AND team_id IS NOT NULL
    AND is_team_head_of(team_id)
    AND author_id = current_member_id()
  )
);

CREATE POLICY announcements_update ON announcements FOR UPDATE
  USING (
    is_workspace_owner() OR (scope = 'team' AND is_team_head_of(team_id))
  )
  WITH CHECK (
    is_workspace_owner() OR (scope = 'team' AND is_team_head_of(team_id))
  );

CREATE POLICY announcements_delete ON announcements FOR DELETE USING (
  is_workspace_owner() OR (scope = 'team' AND is_team_head_of(team_id))
);

-- ------------------------------------------------------------------------------
-- RLS Policies: content_accounts & content_items
-- ------------------------------------------------------------------------------
CREATE POLICY content_accounts_select ON content_accounts FOR SELECT USING (
  is_workspace_owner()
  OR is_marketing_member()
  OR owner_member_id = current_member_id()
);

CREATE POLICY content_accounts_manage ON content_accounts FOR ALL
  USING (is_workspace_owner() OR is_marketing_head())
  WITH CHECK (is_workspace_owner() OR is_marketing_head());

CREATE POLICY content_items_select ON content_items FOR SELECT USING (
  is_workspace_owner()
  OR is_marketing_member()
  OR assignee_id = current_member_id()
);

CREATE POLICY content_items_insert ON content_items FOR INSERT WITH CHECK (
  is_workspace_owner() OR is_marketing_member()
);

CREATE POLICY content_items_update ON content_items FOR UPDATE
  USING (
    is_workspace_owner()
    OR is_marketing_head()
    OR (is_marketing_member() AND (assignee_id = current_member_id() OR created_by = current_member_id()))
    OR assignee_id = current_member_id()
  )
  WITH CHECK (
    is_workspace_owner()
    OR is_marketing_head()
    OR (is_marketing_member() AND (assignee_id = current_member_id() OR created_by = current_member_id()))
    OR assignee_id = current_member_id()
  );

CREATE POLICY content_items_delete ON content_items FOR DELETE USING (
  is_workspace_owner() OR is_marketing_head()
);

-- ------------------------------------------------------------------------------
-- RLS Policies: weekly_updates
-- ------------------------------------------------------------------------------
CREATE POLICY weekly_updates_select ON weekly_updates FOR SELECT USING (
  is_workspace_owner()
  OR member_id = current_member_id()
  OR is_head_of_member(member_id)
);

CREATE POLICY weekly_updates_insert_self ON weekly_updates FOR INSERT WITH CHECK (
  is_active_member() AND member_id = current_member_id()
);

CREATE POLICY weekly_updates_update ON weekly_updates FOR UPDATE
  USING (
    is_workspace_owner()
    OR member_id = current_member_id()
    OR is_head_of_member(member_id)
  )
  WITH CHECK (
    is_workspace_owner()
    OR member_id = current_member_id()
    OR is_head_of_member(member_id)
  );

-- ------------------------------------------------------------------------------
-- RLS Policies: meetings, participants, action items
-- ------------------------------------------------------------------------------
CREATE POLICY meetings_select ON meetings FOR SELECT USING (
  can_view_meeting(id)
);

CREATE POLICY meetings_insert ON meetings FOR INSERT WITH CHECK (
  is_workspace_owner() OR (
    created_by = current_member_id()
    AND team_id IS NOT NULL
    AND is_team_head_of(team_id)
  )
);

CREATE POLICY meetings_update ON meetings FOR UPDATE
  USING (
    is_workspace_owner()
    OR (team_id IS NOT NULL AND is_team_head_of(team_id))
    OR created_by = current_member_id()
  )
  WITH CHECK (
    is_workspace_owner()
    OR (team_id IS NOT NULL AND is_team_head_of(team_id))
    OR created_by = current_member_id()
  );

CREATE POLICY meetings_delete ON meetings FOR DELETE USING (
  is_workspace_owner() OR (team_id IS NOT NULL AND is_team_head_of(team_id))
);

CREATE POLICY meeting_participants_select ON meeting_participants FOR SELECT USING (
  can_view_meeting(meeting_id)
);

CREATE POLICY meeting_participants_manage ON meeting_participants FOR ALL
  USING (
    is_workspace_owner() OR EXISTS (
      SELECT 1 FROM meetings m
      WHERE m.id = meeting_participants.meeting_id
        AND ((m.team_id IS NOT NULL AND is_team_head_of(m.team_id)) OR m.created_by = current_member_id())
    )
  )
  WITH CHECK (
    is_workspace_owner() OR EXISTS (
      SELECT 1 FROM meetings m
      WHERE m.id = meeting_participants.meeting_id
        AND ((m.team_id IS NOT NULL AND is_team_head_of(m.team_id)) OR m.created_by = current_member_id())
    )
  );

CREATE POLICY meeting_action_items_select ON meeting_action_items FOR SELECT USING (
  can_view_meeting(meeting_id)
);

CREATE POLICY meeting_action_items_manage ON meeting_action_items FOR ALL
  USING (
    is_workspace_owner() OR EXISTS (
      SELECT 1 FROM meetings m
      WHERE m.id = meeting_action_items.meeting_id
        AND ((m.team_id IS NOT NULL AND is_team_head_of(m.team_id)) OR m.created_by = current_member_id())
    )
  )
  WITH CHECK (
    is_workspace_owner() OR EXISTS (
      SELECT 1 FROM meetings m
      WHERE m.id = meeting_action_items.meeting_id
        AND ((m.team_id IS NOT NULL AND is_team_head_of(m.team_id)) OR m.created_by = current_member_id())
    )
  );

-- ------------------------------------------------------------------------------
-- RLS Policies: notifications & deliveries
-- ------------------------------------------------------------------------------
CREATE POLICY notifications_select_own ON notifications FOR SELECT
  USING (is_active_member() AND recipient_id = current_member_id());

CREATE POLICY notifications_update_own ON notifications FOR UPDATE
  USING (is_active_member() AND recipient_id = current_member_id())
  WITH CHECK (is_active_member() AND recipient_id = current_member_id());

CREATE POLICY notification_deliveries_select_owner ON notification_deliveries FOR SELECT
  USING (is_workspace_owner());

-- ------------------------------------------------------------------------------
-- RLS Policies: audit_logs (immutable, owner read only)
-- ------------------------------------------------------------------------------
CREATE POLICY audit_logs_select_owner ON audit_logs FOR SELECT
  USING (is_workspace_owner());

-- ------------------------------------------------------------------------------
-- Private Storage Bucket: workspace-attachments
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'workspace-attachments',
  'workspace-attachments',
  false,
  26214400,
  ARRAY[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/gif',
    'text/plain',
    'text/markdown',
    'text/csv',
    'application/zip',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage objects RLS: no public read; only authorised signed URL access / active owners/members
CREATE POLICY storage_attachments_select ON storage.objects FOR SELECT
  USING (
    bucket_id = 'workspace-attachments'
    AND is_active_member()
    AND (
      is_workspace_owner()
      OR (
        (storage.foldername(name))[1] = 'tasks'
        AND (storage.foldername(name))[2] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
        AND can_view_task(((storage.foldername(name))[2])::uuid)
      )
    )
  );
