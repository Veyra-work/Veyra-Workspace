-- ==============================================================================
-- VEYRA Workspace — Migration 0006: Recoverable Archiving & Final Completion
-- ==============================================================================
-- Forward-only migration. Migrations 0001..0005 are preserved untouched.
--
-- Adds recoverable archive/restore support (never destructive deletion) for:
--   - public.tasks          (archived_at, archived_by)
--   - public.content_items  (archived_at, archived_by)
--   - public.meetings       (archived_at, archived_by)
--
-- Updates write-guard & activity triggers so:
--   - Only Workspace Owner or Team Head may archive/restore tasks
--   - Only Workspace Owner or Marketing Head may archive/restore content items
--   - Task activity logs record 'archived' and 'restored' transitions
--   - Action items on archived meetings cannot be converted until restored
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Recoverable archive columns + partial indexes
-- ------------------------------------------------------------------------------
ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid REFERENCES public.workspace_members(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS tasks_active_team_status_pos_idx
  ON public.tasks (team_id, status, position)
  WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS tasks_archived_at_idx
  ON public.tasks (archived_at DESC)
  WHERE archived_at IS NOT NULL;

ALTER TABLE public.content_items
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid REFERENCES public.workspace_members(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS content_items_active_scheduled_idx
  ON public.content_items (scheduled_for)
  WHERE archived_at IS NULL;

ALTER TABLE public.meetings
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid REFERENCES public.workspace_members(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS meetings_active_starts_at_idx
  ON public.meetings (starts_at DESC)
  WHERE archived_at IS NULL;

-- ------------------------------------------------------------------------------
-- 2. Harden task write guards — members cannot archive/restore tasks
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

  -- Auto-manage archive actor metadata
  IF TG_OP = 'UPDATE' THEN
    IF OLD.archived_at IS NULL AND NEW.archived_at IS NOT NULL THEN
      NEW.archived_by := COALESCE(NEW.archived_by, actor);
    ELSIF NEW.archived_at IS NULL THEN
      NEW.archived_by := NULL;
    END IF;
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
      OR NEW.archived_at IS DISTINCT FROM OLD.archived_at
      OR NEW.archived_by IS DISTINCT FROM OLD.archived_by
    THEN
      RAISE EXCEPTION 'Team members cannot modify protected task ownership, archive, or scheduling fields.'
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
-- 3. Extend task activity trigger to log archive / restore events
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.log_task_activity_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor uuid := public.current_member_id();
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.task_activity (task_id, actor_id, action, metadata)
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
    INSERT INTO public.task_activity (task_id, actor_id, action, metadata)
    VALUES (NEW.id, actor, 'status_changed', jsonb_build_object('from', OLD.status, 'to', NEW.status));
  END IF;

  IF OLD.is_blocked IS DISTINCT FROM NEW.is_blocked THEN
    INSERT INTO public.task_activity (task_id, actor_id, action, metadata)
    VALUES (
      NEW.id,
      actor,
      CASE WHEN NEW.is_blocked THEN 'blocked' ELSE 'unblocked' END,
      jsonb_build_object(
        'reason', CASE WHEN NEW.is_blocked THEN NEW.blocker_reason ELSE OLD.blocker_reason END
      )
    );
  ELSIF NEW.is_blocked AND OLD.blocker_reason IS DISTINCT FROM NEW.blocker_reason THEN
    INSERT INTO public.task_activity (task_id, actor_id, action, metadata)
    VALUES (
      NEW.id,
      actor,
      'blocker_reason_updated',
      jsonb_build_object('from', OLD.blocker_reason, 'to', NEW.blocker_reason)
    );
  END IF;

  IF OLD.owner_id IS DISTINCT FROM NEW.owner_id THEN
    INSERT INTO public.task_activity (task_id, actor_id, action, metadata)
    VALUES (NEW.id, actor, 'reassigned', jsonb_build_object('from', OLD.owner_id, 'to', NEW.owner_id));
  END IF;

  IF OLD.priority IS DISTINCT FROM NEW.priority THEN
    INSERT INTO public.task_activity (task_id, actor_id, action, metadata)
    VALUES (NEW.id, actor, 'priority_changed', jsonb_build_object('from', OLD.priority, 'to', NEW.priority));
  END IF;

  IF OLD.due_date IS DISTINCT FROM NEW.due_date THEN
    INSERT INTO public.task_activity (task_id, actor_id, action, metadata)
    VALUES (NEW.id, actor, 'due_date_changed', jsonb_build_object('from', OLD.due_date, 'to', NEW.due_date));
  END IF;

  IF OLD.archived_at IS NULL AND NEW.archived_at IS NOT NULL THEN
    INSERT INTO public.task_activity (task_id, actor_id, action, metadata)
    VALUES (NEW.id, actor, 'archived', '{}'::jsonb);
  ELSIF OLD.archived_at IS NOT NULL AND NEW.archived_at IS NULL THEN
    INSERT INTO public.task_activity (task_id, actor_id, action, metadata)
    VALUES (NEW.id, actor, 'restored', '{}'::jsonb);
  END IF;

  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------------------------
-- 4. Content items guard — only Owner / Marketing Head may archive or restore
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_content_item_guards()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor uuid := public.current_member_id();
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.archived_at IS NULL AND NEW.archived_at IS NOT NULL THEN
      NEW.archived_by := COALESCE(NEW.archived_by, actor);
    ELSIF NEW.archived_at IS NULL THEN
      NEW.archived_by := NULL;
    END IF;
  END IF;

  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT (public.is_workspace_owner() OR public.is_marketing_head()) THEN
    IF NEW.created_by IS DISTINCT FROM OLD.created_by
      OR NEW.account_id IS DISTINCT FROM OLD.account_id
      OR NEW.assignee_id IS DISTINCT FROM OLD.assignee_id
      OR NEW.archived_at IS DISTINCT FROM OLD.archived_at
      OR NEW.archived_by IS DISTINCT FROM OLD.archived_by
    THEN
      RAISE EXCEPTION 'Only the Workspace Owner or Marketing Head may change content ownership, account, or archive status.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------------------------
-- 5. Meetings guard — auto-populate archived_by cleanly
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_meeting_write_guards()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor uuid := public.current_member_id();
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.archived_at IS NULL AND NEW.archived_at IS NOT NULL THEN
      NEW.archived_by := COALESCE(NEW.archived_by, actor);
    ELSIF NEW.archived_at IS NULL THEN
      NEW.archived_by := NULL;
    END IF;
  END IF;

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

-- ------------------------------------------------------------------------------
-- 6. Prevent converting action items from archived meetings until restored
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

  IF v_meeting.archived_at IS NOT NULL THEN
    RAISE EXCEPTION 'Restore this archived meeting before converting action items.'
      USING ERRCODE = '22023';
  END IF;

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
  WHERE team_id = v_target_team_id AND status = 'todo' AND archived_at IS NULL;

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

-- Re-assert least-privilege grants
REVOKE ALL ON FUNCTION public.convert_action_item_to_task(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.convert_action_item_to_task(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.enforce_task_write_guards() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_task_activity_trigger() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_content_item_guards() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_meeting_write_guards() FROM PUBLIC, anon, authenticated;
