-- ==============================================================================
-- VEYRA Workspace — Migration 0004: Phase 1 Security, RLS & Integrity Hardening
-- ==============================================================================
-- Forward-only migration. Original migrations 0001..0003 are preserved untouched.
--
-- Addresses:
--   TD-01 / NEW-01 : attachment_upload_intents lifecycle + registered-only storage RLS
--   TD-06a..d      : immutability & cross-team triggers for meetings, comments,
--                    tasks provenance, content_items, weekly_updates, profiles, goals
--   TD-15          : invitations head-team subset CHECK constraint
--   NEW-02         : explicit REVOKE/GRANT least-privilege on SECURITY DEFINER functions
--   NEW-03         : convert_action_item_to_task target team assignee validation
--   NEW-07         : set_updated_at() fixed search_path
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Upload Intent Lifecycle Table (TD-01, Decision D-01)
-- ------------------------------------------------------------------------------
CREATE TABLE public.attachment_upload_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL CHECK (entity_type IN ('task', 'announcement', 'content')),
  entity_id uuid NOT NULL,
  uploaded_by uuid NOT NULL REFERENCES public.workspace_members(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  file_name text NOT NULL CHECK (char_length(trim(file_name)) BETWEEN 1 AND 255),
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 26214400),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'registered', 'expired', 'failed', 'cleaned')),
  expires_at timestamptz NOT NULL,
  registered_attachment_id uuid REFERENCES public.task_attachments(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at > created_at)
);

CREATE INDEX attachment_upload_intents_status_expires_idx
  ON public.attachment_upload_intents (status, expires_at)
  WHERE status IN ('pending', 'failed');

CREATE INDEX attachment_upload_intents_uploader_idx
  ON public.attachment_upload_intents (uploaded_by, created_at DESC);

ALTER TABLE public.attachment_upload_intents ENABLE ROW LEVEL SECURITY;

-- Users may inspect only their own intents; Owners may inspect all.
-- Zero direct client INSERT/UPDATE/DELETE policies (server-mediated via service role).
CREATE POLICY attachment_upload_intents_select ON public.attachment_upload_intents
  FOR SELECT
  USING (
    public.is_workspace_owner()
    OR (public.is_active_member() AND uploaded_by = public.current_member_id())
  );

-- ------------------------------------------------------------------------------
-- 2. Harden set_updated_at() with fixed search_path (NEW-07)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER attachment_upload_intents_set_updated_at
  BEFORE UPDATE ON public.attachment_upload_intents
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 3. Harden storage.objects SELECT RLS to registered attachments only (NEW-01)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS storage_attachments_select ON storage.objects;

CREATE POLICY storage_attachments_select ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'workspace-attachments'
    AND public.is_active_member()
    AND (
      public.is_workspace_owner()
      OR EXISTS (
        SELECT 1
        FROM public.task_attachments ta
        WHERE ta.storage_path = storage.objects.name
          AND public.can_view_task(ta.task_id)
      )
    )
  );

-- ------------------------------------------------------------------------------
-- 4. Invitations team-head subset CHECK constraint (TD-15)
-- ------------------------------------------------------------------------------
ALTER TABLE public.invitations
  ADD CONSTRAINT invitations_head_teams_subset_chk CHECK (
    initial_head_team_ids <@ initial_team_ids
    AND (cardinality(initial_head_team_ids) = 0 OR role IN ('team_head', 'owner'))
  );

-- ------------------------------------------------------------------------------
-- 5. Harden task write guards — provenance immutable for ALL non-service updates (TD-06c)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_task_write_guards()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor uuid := public.current_member_id();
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

  IF is_service_call OR TG_OP = 'INSERT' THEN
    RETURN NEW;
  END IF;

  -- Immutable provenance fields for ALL authenticated users (including Team Heads & Owners)
  IF NEW.task_code IS DISTINCT FROM OLD.task_code
    OR NEW.created_by IS DISTINCT FROM OLD.created_by
    OR NEW.source_meeting_id IS DISTINCT FROM OLD.source_meeting_id
    OR NEW.source_action_item_id IS DISTINCT FROM OLD.source_action_item_id
  THEN
    RAISE EXCEPTION 'Task provenance fields cannot be modified.'
      USING ERRCODE = '42501';
  END IF;

  is_admin_or_head := public.is_workspace_owner() OR (
    public.is_team_head_of(OLD.team_id) AND public.is_team_head_of(NEW.team_id)
  );

  IF NOT is_admin_or_head THEN
    IF OLD.owner_id IS DISTINCT FROM actor THEN
      RAISE EXCEPTION 'Only the task owner, team head, or workspace owner may update this task.'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.title IS DISTINCT FROM OLD.title
      OR NEW.description IS DISTINCT FROM OLD.description
      OR NEW.team_id IS DISTINCT FROM OLD.team_id
      OR NEW.owner_id IS DISTINCT FROM OLD.owner_id
      OR NEW.priority IS DISTINCT FROM OLD.priority
      OR NEW.due_date IS DISTINCT FROM OLD.due_date
    THEN
      RAISE EXCEPTION 'Team members cannot modify protected task ownership or scheduling fields.'
        USING ERRCODE = '42501';
    END IF;
  ELSIF NOT public.is_workspace_owner() AND NEW.owner_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.team_members tm
      JOIN public.workspace_members wm ON wm.id = tm.member_id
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

-- ------------------------------------------------------------------------------
-- 6. Task comments immutability trigger (TD-06b)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_task_comment_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.task_id IS DISTINCT FROM OLD.task_id
    OR NEW.author_id IS DISTINCT FROM OLD.author_id
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
  THEN
    RAISE EXCEPTION 'Comment ownership and task reference cannot be modified.'
      USING ERRCODE = '42501';
  END IF;

  IF OLD.deleted_at IS NOT NULL AND NOT public.is_workspace_owner() THEN
    RAISE EXCEPTION 'Deleted comments cannot be modified or restored.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER task_comments_enforce_immutability
  BEFORE UPDATE ON public.task_comments
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_task_comment_immutability();

-- ------------------------------------------------------------------------------
-- 7. Meetings RLS & write-guard hardening (TD-06a, Decision D-04)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_meeting_write_guards()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'Meeting creator cannot be modified.'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.team_id IS DISTINCT FROM OLD.team_id AND NOT public.is_workspace_owner() THEN
    RAISE EXCEPTION 'Only the Workspace Owner can move a meeting between departments.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER meetings_enforce_write_guards
  BEFORE UPDATE ON public.meetings
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_meeting_write_guards();

DROP POLICY IF EXISTS meetings_update ON public.meetings;
CREATE POLICY meetings_update ON public.meetings
  FOR UPDATE
  USING (
    public.is_workspace_owner()
    OR (team_id IS NOT NULL AND public.is_team_head_of(team_id))
  )
  WITH CHECK (
    public.is_workspace_owner()
    OR (team_id IS NOT NULL AND public.is_team_head_of(team_id))
  );

DROP POLICY IF EXISTS meeting_participants_manage ON public.meeting_participants;
CREATE POLICY meeting_participants_manage ON public.meeting_participants
  FOR ALL
  USING (
    public.is_workspace_owner() OR EXISTS (
      SELECT 1 FROM public.meetings m
      WHERE m.id = meeting_participants.meeting_id
        AND m.team_id IS NOT NULL
        AND public.is_team_head_of(m.team_id)
    )
  )
  WITH CHECK (
    public.is_workspace_owner() OR EXISTS (
      SELECT 1 FROM public.meetings m
      WHERE m.id = meeting_participants.meeting_id
        AND m.team_id IS NOT NULL
        AND public.is_team_head_of(m.team_id)
    )
  );

DROP POLICY IF EXISTS meeting_action_items_manage ON public.meeting_action_items;
CREATE POLICY meeting_action_items_manage ON public.meeting_action_items
  FOR ALL
  USING (
    public.is_workspace_owner() OR EXISTS (
      SELECT 1 FROM public.meetings m
      WHERE m.id = meeting_action_items.meeting_id
        AND m.team_id IS NOT NULL
        AND public.is_team_head_of(m.team_id)
    )
  )
  WITH CHECK (
    public.is_workspace_owner() OR EXISTS (
      SELECT 1 FROM public.meetings m
      WHERE m.id = meeting_action_items.meeting_id
        AND m.team_id IS NOT NULL
        AND public.is_team_head_of(m.team_id)
    )
  );

-- ------------------------------------------------------------------------------
-- 8. Content items, Weekly Updates, Profiles & Team Goals column guards (TD-06d)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_content_item_guards()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT (public.is_workspace_owner() OR public.is_marketing_head()) THEN
    IF NEW.created_by IS DISTINCT FROM OLD.created_by
      OR NEW.account_id IS DISTINCT FROM OLD.account_id
      OR NEW.assignee_id IS DISTINCT FROM OLD.assignee_id
    THEN
      RAISE EXCEPTION 'Only the Workspace Owner or Marketing Head may change content ownership or account.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER content_items_enforce_guards
  BEFORE UPDATE ON public.content_items
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_content_item_guards();

CREATE OR REPLACE FUNCTION public.enforce_weekly_update_guards()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := public.current_member_id();
  v_allow_edit boolean := true;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    SELECT allow_edit_after_submit INTO v_allow_edit
    FROM public.workspace_settings WHERE id = 1;

    -- Immutable identity/period columns for everyone
    IF NEW.member_id IS DISTINCT FROM OLD.member_id
      OR NEW.week_start_date IS DISTINCT FROM OLD.week_start_date
    THEN
      RAISE EXCEPTION 'Weekly update owner and week cannot be modified.'
        USING ERRCODE = '42501';
    END IF;

    -- Team Heads reviewing another member cannot alter report content or status
    IF NOT public.is_workspace_owner() AND OLD.member_id <> v_actor THEN
      IF NOT public.is_head_of_member(OLD.member_id) THEN
        RAISE EXCEPTION 'Not authorised to modify this weekly update.' USING ERRCODE = '42501';
      END IF;
      IF NEW.done_md IS DISTINCT FROM OLD.done_md
        OR NEW.doing_md IS DISTINCT FROM OLD.doing_md
        OR NEW.stuck_md IS DISTINCT FROM OLD.stuck_md
        OR NEW.status IS DISTINCT FROM OLD.status
      THEN
        RAISE EXCEPTION 'Reviewers can only add review metadata and cannot alter member report content.'
          USING ERRCODE = '42501';
      END IF;
    END IF;

    -- Prevent client spoofing of submitted_at once set or arbitrary revision_count resets
    IF OLD.submitted_at IS NOT NULL AND NEW.submitted_at IS DISTINCT FROM OLD.submitted_at THEN
      NEW.submitted_at := OLD.submitted_at;
    END IF;
    NEW.revision_count := OLD.revision_count;

    -- Track submission & revisions authoritatively
    IF NEW.status = 'submitted' AND OLD.status = 'draft' THEN
      NEW.submitted_at := COALESCE(OLD.submitted_at, now());
      NEW.revision_count := OLD.revision_count + 1;
    ELSIF NEW.status = 'submitted' AND OLD.status = 'submitted'
      AND (NEW.done_md IS DISTINCT FROM OLD.done_md
        OR NEW.doing_md IS DISTINCT FROM OLD.doing_md
        OR NEW.stuck_md IS DISTINCT FROM OLD.stuck_md)
    THEN
      IF NOT v_allow_edit AND NOT public.is_workspace_owner() THEN
        RAISE EXCEPTION 'Weekly updates cannot be edited after submission under current workspace policy.'
          USING ERRCODE = '42501';
      END IF;
      NEW.revision_count := OLD.revision_count + 1;
    END IF;

    -- Members cannot mark their own update as reviewed (unless Owner)
    IF (NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
      OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
      OR NEW.review_note IS DISTINCT FROM OLD.review_note)
    THEN
      IF NOT (public.is_workspace_owner() OR (public.is_head_of_member(OLD.member_id) AND OLD.member_id <> v_actor)) THEN
        RAISE EXCEPTION 'Only an authorised Team Head or Workspace Owner can review weekly updates.'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_profile_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.email IS DISTINCT FROM OLD.email
      OR NEW.created_at IS DISTINCT FROM OLD.created_at
    THEN
      RAISE EXCEPTION 'Profile identity fields cannot be modified directly.'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_enforce_email_immutable ON public.profiles;
CREATE TRIGGER profiles_enforce_immutability
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_profile_immutability();

CREATE OR REPLACE FUNCTION public.enforce_team_goal_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'Team goal creator cannot be modified.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER team_goals_enforce_immutability
  BEFORE UPDATE ON public.team_goals
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_team_goal_immutability();

-- ------------------------------------------------------------------------------
-- 9. Harden convert_action_item_to_task RPC (NEW-03, Decision D-05)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.convert_action_item_to_task(p_action_item_id uuid)
RETURNS TABLE (task_id uuid, task_code text, already_converted boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := public.current_member_id();
  v_item public.meeting_action_items%ROWTYPE;
  v_meeting public.meetings%ROWTYPE;
  v_target_team_id uuid;
  v_existing_code text;
  v_new_task_id uuid;
  v_new_code text;
  v_next_pos double precision;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_item
  FROM public.meeting_action_items
  WHERE id = p_action_item_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Action item not found.' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_meeting
  FROM public.meetings
  WHERE id = v_item.meeting_id;

  v_target_team_id := COALESCE(v_item.team_id, v_meeting.team_id);

  IF v_target_team_id IS NULL THEN
    RAISE EXCEPTION 'Assign a team to this action item before converting it into a task.'
      USING ERRCODE = '22023';
  END IF;

  IF NOT (public.is_workspace_owner() OR public.is_team_head_of(v_target_team_id)) THEN
    RAISE EXCEPTION 'Only the Workspace Owner or the target Team Head can convert this action item.'
      USING ERRCODE = '42501';
  END IF;

  IF v_item.converted_task_id IS NOT NULL THEN
    SELECT t.task_code INTO v_existing_code
    FROM public.tasks t
    WHERE t.id = v_item.converted_task_id;

    RETURN QUERY SELECT v_item.converted_task_id, v_existing_code, true;
    RETURN;
  END IF;

  -- Validate responsible_member_id is an active member of the target team (Decision D-05)
  IF v_item.responsible_member_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.team_members tm
      JOIN public.workspace_members wm ON wm.id = tm.member_id
      WHERE tm.team_id = v_target_team_id
        AND tm.member_id = v_item.responsible_member_id
        AND wm.status = 'active'
    ) THEN
      RAISE EXCEPTION 'The assigned member must be an active member of the target department before converting.'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  SELECT COALESCE(MAX(position), 0) + 1000 INTO v_next_pos
  FROM public.tasks
  WHERE team_id = v_target_team_id AND status = 'todo';

  INSERT INTO public.tasks (
    title,
    description,
    team_id,
    owner_id,
    created_by,
    status,
    priority,
    position,
    due_date,
    source_meeting_id,
    source_action_item_id
  )
  VALUES (
    left(trim(v_item.description), 200),
    CASE
      WHEN char_length(trim(v_item.description)) > 200
        THEN v_item.description || E'\n\nConverted from meeting: ' || v_meeting.title
      ELSE 'Converted from meeting: ' || v_meeting.title
    END,
    v_target_team_id,
    v_item.responsible_member_id,
    v_actor,
    'todo',
    'medium',
    v_next_pos,
    v_item.due_date,
    v_meeting.id,
    v_item.id
  )
  RETURNING id, public.tasks.task_code INTO v_new_task_id, v_new_code;

  UPDATE public.meeting_action_items
  SET converted_task_id = v_new_task_id,
      converted_at = now(),
      converted_by = v_actor
  WHERE id = v_item.id;

  INSERT INTO public.audit_logs (actor_id, actor_user_id, action, target_table, target_id, after_data)
  VALUES (
    v_actor,
    auth.uid(),
    'meeting_action_item.converted_to_task',
    'meeting_action_items',
    v_item.id,
    jsonb_build_object('task_id', v_new_task_id, 'meeting_id', v_meeting.id)
  );

  RETURN QUERY SELECT v_new_task_id, v_new_code, false;
END;
$$;

-- ------------------------------------------------------------------------------
-- 10. Least-privilege EXECUTE grants on SECURITY DEFINER functions & RPCs (NEW-02)
-- ------------------------------------------------------------------------------
-- User-callable RPCs: authenticated only (never PUBLIC or anon)
REVOKE ALL ON FUNCTION public.convert_action_item_to_task(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.convert_action_item_to_task(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.mark_all_notifications_read() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_all_notifications_read() TO authenticated;

-- RLS helper functions: authenticated & service_role only (never PUBLIC or anon)
REVOKE ALL ON FUNCTION public.current_member_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_member_id() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_active_member() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_member() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_workspace_owner() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_workspace_owner() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_member_of_team(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_member_of_team(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_team_head_of(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_team_head_of(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_marketing_member() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_marketing_member() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_marketing_head() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_marketing_head() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.shares_team_with_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shares_team_with_member(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_head_of_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_head_of_member(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.can_view_task(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_task(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.can_view_meeting(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_meeting(uuid) TO authenticated, service_role;

-- Trigger functions: revoke direct RPC execution from PUBLIC, anon, authenticated
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_last_owner_lockout() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_task_write_guards() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_task_activity_trigger() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_weekly_update_guards() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_notification_read_only() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_profile_email_immutable() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_profile_immutability() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_task_comment_immutability() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_meeting_write_guards() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_content_item_guards() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_team_goal_immutability() FROM PUBLIC, anon, authenticated;
