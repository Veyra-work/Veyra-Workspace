# Phase 1 — Database & RLS Security Blueprint (`04_DATABASE_SECURITY_BLUEPRINT.md`)

**Migration Strategy:** Preserve `0001_init_schema.sql`, `0002_rls_and_triggers.sql`, and `0003_rpcs.sql` completely unmodified. Introduce **one forward migration**:

`supabase/migrations/0004_phase1_security_hardening.sql`

*(Not applied to any live database during Phase 1.)*

---

## 1. Planned Changes in `0004_phase1_security_hardening.sql`

### A. Upload Intent Lifecycle Table (`TD-01`, `NEW-01`)
```sql
CREATE TABLE public.attachment_upload_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL CHECK (entity_type IN ('task', 'announcement', 'content')),
  entity_id uuid NOT NULL,
  uploaded_by uuid NOT NULL REFERENCES public.workspace_members(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  file_name text NOT NULL CHECK (char_length(trim(file_name)) BETWEEN 1 AND 255),
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 26214400),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'registered', 'expired', 'failed', 'cleaned')),
  expires_at timestamptz NOT NULL,
  registered_attachment_id uuid REFERENCES public.task_attachments(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
```
- Enable RLS: `SELECT` allowed only to `is_workspace_owner() OR uploaded_by = current_member_id()`. Zero direct client `INSERT`/`UPDATE`/`DELETE` policies (mediated strictly by server route/action via service role after user-scoped authorisation).
- Attach `set_updated_at` trigger.
- Index on `(status, expires_at)` for orphan reconciliation.

### B. `storage.objects` Policy Hardening (`NEW-01`)
- `DROP POLICY IF EXISTS storage_attachments_select ON storage.objects;`
- Recreate requiring an **actual registered row** in `public.task_attachments` (preventing direct reads of unregistered/pending/orphaned objects):
```sql
CREATE POLICY storage_attachments_select ON storage.objects FOR SELECT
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
```
- Note: `announcements/` and `content/` objects continue to have zero direct client `storage.objects` policies and are served strictly via `/api/files/signed-url` after registered-row RLS verification.

### C. Immutability & Cross-Team Guard Triggers (`TD-06a`–`d`)
1. **`set_updated_at()`**: Recreate with `SET search_path = public`.
2. **`enforce_task_write_guards()`** (update):
   - Always forbid changing `task_code`, `created_by`, `source_meeting_id`, `source_action_item_id` when `auth.uid() IS NOT NULL` (even for Team Heads; service role exempt).
   - Team Heads changing `team_id` must satisfy `is_team_head_of(OLD.team_id) AND is_team_head_of(NEW.team_id)`.
3. **`enforce_task_comment_immutability()`** (`BEFORE UPDATE` on `task_comments`):
   - Block changing `task_id`, `author_id`, `created_at` when `auth.uid() IS NOT NULL`.
   - Prevent non-owners from clearing `deleted_at` (undeleting) or mutating `body` after `deleted_at IS NOT NULL`.
4. **`enforce_meeting_write_guards()`** (`BEFORE UPDATE` on `meetings`):
   - Block changing `created_by` for everyone (`auth.uid() IS NOT NULL`).
   - Block non-owners from changing `team_id` (including to `NULL`).
   - Replace `meetings_update`, `meeting_participants_manage`, and `meeting_action_items_manage` policies to remove `OR created_by = current_member_id()` (Owner or current active `is_team_head_of(team_id)` only — see Decision `D-04`).
5. **`enforce_content_item_guards()`** (`BEFORE UPDATE` on `content_items`):
   - Non-owner, non-marketing-head users cannot modify `created_by`, `account_id`, or `assignee_id`.
   - Non-owner, non-marketing-head users cannot reassign `account_id` outside active marketing accounts.
6. **`enforce_weekly_update_guards()`** (update):
   - In addition to existing reviewer rules, block members from mutating `member_id`, `week_start_date`, `submitted_at` (once set), or `revision_count` directly.
7. **`enforce_profile_immutability()`** (`BEFORE UPDATE` on `profiles`):
   - Protect `id`, `email`, and `created_at` (superseding `profiles_enforce_email_immutable` or adding alongside it cleanly).
8. **`invitations` integrity constraint (`TD-15`):**
   - `ALTER TABLE public.invitations ADD CONSTRAINT invitations_head_teams_subset_chk CHECK (initial_head_team_ids <@ initial_team_ids AND (cardinality(initial_head_team_ids) = 0 OR role IN ('team_head', 'owner')));`
9. **`team_goals` cross-team guard:**
   - Ensure `team_goals_update` does not let a Head move a goal into another team they don't head (`WITH CHECK` already checks `is_team_head_of(team_id)`, verified!). Add trigger preventing `created_by` mutation.

### D. `convert_action_item_to_task` Hardening (`NEW-03`)
- Re-verify `v_item.responsible_member_id` (if non-null) is an active member of `v_target_team_id` (otherwise raise `42501` / `22023` with safe message — or set to `NULL`? Decision `D-05`: raise explicit clear error so Team Head picks an eligible member rather than silently dropping ownership).
- Preserve `FOR UPDATE` row lock, idempotent early return on `v_item.converted_task_id IS NOT NULL`, `source_action_item_id UNIQUE`, and `audit_logs` write.
- Use fully qualified `public.*` table/function references.

### E. `SECURITY DEFINER` Execution Privilege Hardening (`NEW-02`)
Explicitly revoke default `PUBLIC`/`anon` execute grants:
- **RPCs (`convert_action_item_to_task`, `mark_all_notifications_read`):** `REVOKE ALL ... FROM PUBLIC, anon; GRANT EXECUTE ... TO authenticated;`
- **RLS helper functions (`current_member_id`, `is_*`, `shares_team_with_member`, `is_head_of_member`, `can_view_*`):** `REVOKE ALL ... FROM PUBLIC, anon; GRANT EXECUTE ... TO authenticated, service_role;`
- **Trigger functions (`prevent_last_owner_lockout`, `enforce_*`, `log_task_activity_trigger`, `set_updated_at`):** `REVOKE ALL ... FROM PUBLIC, anon, authenticated;` (triggers execute internally as owner, never directly callable via RPC).

---

## 2. Post-Hardening Verification Checklist (21 + 1 Tables)
- Every table has `ENABLE ROW LEVEL SECURITY`.
- Every `SECURITY DEFINER` function pins `SET search_path = public` and revokes `PUBLIC`/`anon` `EXECUTE`.
- Every `audit_logs`, `task_activity`, `notification_deliveries`, and `attachment_upload_intents` write path is default-deny for clients.
- Static SQL tests verify all new constraints, triggers, policies, and `REVOKE`/`GRANT` lines.
- Executable Postgres tests verify actual enforcement (blocked until Docker/disposable Postgres is available — see `08_TESTING_STRATEGY.md`).
