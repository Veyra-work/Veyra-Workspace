-- ==============================================================================
-- VEYRA Workspace — Migration 0003: Atomic RPCs & Helper Procedures
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- Atomic Meeting Action Item -> Task Conversion (Duplicate-Safe)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION convert_action_item_to_task(p_action_item_id uuid)
RETURNS TABLE (task_id uuid, task_code text, already_converted boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := current_member_id();
  v_item meeting_action_items%ROWTYPE;
  v_meeting meetings%ROWTYPE;
  v_target_team_id uuid;
  v_existing_code text;
  v_new_task_id uuid;
  v_new_code text;
  v_next_pos double precision;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  -- Lock row to prevent concurrent duplicate task creation
  SELECT * INTO v_item
  FROM meeting_action_items
  WHERE id = p_action_item_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Action item not found.' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_meeting
  FROM meetings
  WHERE id = v_item.meeting_id;

  v_target_team_id := COALESCE(v_item.team_id, v_meeting.team_id);

  IF v_target_team_id IS NULL THEN
    RAISE EXCEPTION 'Assign a team to this action item before converting it into a task.'
      USING ERRCODE = '22023';
  END IF;

  IF NOT (is_workspace_owner() OR is_team_head_of(v_target_team_id)) THEN
    RAISE EXCEPTION 'Only the Workspace Owner or the target Team Head can convert this action item.'
      USING ERRCODE = '42501';
  END IF;

  -- Return existing task if already converted (idempotent)
  IF v_item.converted_task_id IS NOT NULL THEN
    SELECT t.task_code INTO v_existing_code
    FROM tasks t
    WHERE t.id = v_item.converted_task_id;

    RETURN QUERY SELECT v_item.converted_task_id, v_existing_code, true;
    RETURN;
  END IF;

  SELECT COALESCE(MAX(position), 0) + 1000 INTO v_next_pos
  FROM tasks
  WHERE team_id = v_target_team_id AND status = 'todo';

  INSERT INTO tasks (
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
  RETURNING id, tasks.task_code INTO v_new_task_id, v_new_code;

  UPDATE meeting_action_items
  SET converted_task_id = v_new_task_id,
      converted_at = now(),
      converted_by = v_actor
  WHERE id = v_item.id;

  INSERT INTO audit_logs (actor_id, actor_user_id, action, target_table, target_id, after_data)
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
-- Mark All Own Notifications Read
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION mark_all_notifications_read()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := current_member_id();
  v_count integer;
BEGIN
  IF v_actor IS NULL THEN
    RETURN 0;
  END IF;

  UPDATE notifications
  SET read_at = now()
  WHERE recipient_id = v_actor
    AND read_at IS NULL;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- ------------------------------------------------------------------------------
-- Enforce Weekly Update Review Guard (Prevent self-review unless Owner)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION enforce_weekly_update_guards()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := current_member_id();
  v_allow_edit boolean := true;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    SELECT allow_edit_after_submit INTO v_allow_edit
    FROM workspace_settings WHERE id = 1;

    -- Team Heads reviewing another member cannot alter the member's report content or status
    IF NOT is_workspace_owner() AND OLD.member_id <> v_actor THEN
      IF NOT is_head_of_member(OLD.member_id) THEN
        RAISE EXCEPTION 'Not authorised to modify this weekly update.' USING ERRCODE = '42501';
      END IF;
      IF NEW.done_md IS DISTINCT FROM OLD.done_md
        OR NEW.doing_md IS DISTINCT FROM OLD.doing_md
        OR NEW.stuck_md IS DISTINCT FROM OLD.stuck_md
        OR NEW.status IS DISTINCT FROM OLD.status
        OR NEW.member_id IS DISTINCT FROM OLD.member_id
        OR NEW.week_start_date IS DISTINCT FROM OLD.week_start_date
      THEN
        RAISE EXCEPTION 'Reviewers can only add review metadata and cannot alter member report content.'
          USING ERRCODE = '42501';
      END IF;
    END IF;

    -- Track submission & revisions
    IF NEW.status = 'submitted' AND OLD.status = 'draft' THEN
      NEW.submitted_at := COALESCE(NEW.submitted_at, now());
      NEW.revision_count := OLD.revision_count + 1;
    ELSIF NEW.status = 'submitted' AND OLD.status = 'submitted'
      AND (NEW.done_md IS DISTINCT FROM OLD.done_md
        OR NEW.doing_md IS DISTINCT FROM OLD.doing_md
        OR NEW.stuck_md IS DISTINCT FROM OLD.stuck_md)
    THEN
      IF NOT v_allow_edit AND NOT is_workspace_owner() THEN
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
      IF NOT (is_workspace_owner() OR (is_head_of_member(OLD.member_id) AND OLD.member_id <> v_actor)) THEN
        RAISE EXCEPTION 'Only an authorised Team Head or Workspace Owner can review weekly updates.'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER weekly_updates_enforce_guards
  BEFORE UPDATE ON weekly_updates
  FOR EACH ROW
  EXECUTE FUNCTION enforce_weekly_update_guards();

-- ------------------------------------------------------------------------------
-- Restrict notification client updates strictly to read_at
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION enforce_notification_read_only()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.recipient_id IS DISTINCT FROM OLD.recipient_id
    OR NEW.type IS DISTINCT FROM OLD.type
    OR NEW.title IS DISTINCT FROM OLD.title
    OR NEW.body IS DISTINCT FROM OLD.body
    OR NEW.entity_type IS DISTINCT FROM OLD.entity_type
    OR NEW.entity_id IS DISTINCT FROM OLD.entity_id
    OR NEW.action_url IS DISTINCT FROM OLD.action_url
    OR NEW.dedupe_key IS DISTINCT FROM OLD.dedupe_key
  THEN
    RAISE EXCEPTION 'Only read_at can be modified on notifications.' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER notifications_enforce_read_only
  BEFORE UPDATE ON notifications
  FOR EACH ROW
  EXECUTE FUNCTION enforce_notification_read_only();

-- ------------------------------------------------------------------------------
-- Prevent direct client tampering with profiles.email
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION enforce_profile_email_immutable()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NEW.email IS DISTINCT FROM OLD.email THEN
    RAISE EXCEPTION 'Email address cannot be modified directly.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_enforce_email_immutable
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION enforce_profile_email_immutable();
