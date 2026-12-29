-- ==============================================================================
-- VEYRA Workspace — Migration 0005: Fix meetings_select for INSERT ... RETURNING
-- ==============================================================================
-- Forward-only migration discovered during Phase 1.1 live Supabase Cloud staging
-- verification (2026-12-29).
--
-- Root cause:
--   `meetings_select` called `can_view_meeting(id)`, a STABLE SECURITY DEFINER
--   SQL function that queries `FROM public.meetings WHERE id = p_meeting_id`.
--   In PostgreSQL, a STABLE function reads using the statement's pre-INSERT
--   snapshot, so `INSERT ... RETURNING` (used by createMeeting / saveMeetingAction
--   via `.insert(...).select('id')`) failed with HTTP 403 / 42501 even for the
--   Workspace Owner and Team Heads.
--
-- Fix:
--   1. Add `public.is_meeting_participant(p_meeting_id uuid)` SECURITY DEFINER
--      helper so checking `meeting_participants` avoids any policy recursion.
--   2. Replace `meetings_select` to evaluate the row's own columns directly
--      (matching `tasks_select`) with an explicit `is_active_member()` guard.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.is_meeting_participant(p_meeting_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.meeting_participants mp
    WHERE mp.meeting_id = p_meeting_id
      AND mp.member_id = public.current_member_id()
  );
$$;

REVOKE ALL ON FUNCTION public.is_meeting_participant(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_meeting_participant(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS meetings_select ON public.meetings;

CREATE POLICY meetings_select ON public.meetings
  FOR SELECT
  USING (
    public.is_active_member()
    AND (
      public.is_workspace_owner()
      OR created_by = public.current_member_id()
      OR (
        team_id IS NOT NULL
        AND (public.is_team_head_of(team_id) OR public.is_member_of_team(team_id))
      )
      OR public.is_meeting_participant(id)
    )
  );
