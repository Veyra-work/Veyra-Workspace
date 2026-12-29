'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import {
  canManageContent,
  canManageContentAccounts,
  canManageTeam,
  requireActionMember,
  requireActionOwner,
} from '@/lib/auth/session';
import {
  announcementSchema,
  archiveEntitySchema,
  contentAccountSchema,
  contentItemSchema,
  convertActionItemSchema,
  createTeamSchema,
  meetingActionItemSchema,
  meetingSchema,
  teamGoalSchema,
  toggleAnnouncementPinSchema,
  uuidSchema,
  weeklyUpdateReviewSchema,
  weeklyUpdateSchema,
} from '@/lib/validation/schemas';
import { recordAuditLog } from '@/lib/audit';
import { safeErrorMessage } from '@/lib/utils';
import type { ActionResult } from '@/app/actions/auth';

// ------------------------------------------------------------------------------
// Teams & Goals
// ------------------------------------------------------------------------------
export async function createTeamAction(input: unknown): Promise<ActionResult> {
  try {
    const auth = await requireActionOwner();
    if (!auth.ok) return { ok: false, error: auth.error };
    const ctx = auth.ctx;

    const parsed = createTeamSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid team details.' };
    }
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('teams')
      .insert({
        name: parsed.data.name,
        slug: parsed.data.slug,
        description: parsed.data.description,
        motif_key: parsed.data.motifKey,
      })
      .select('id')
      .single();

    if (error || !data) return { ok: false, error: safeErrorMessage(error) };

    await recordAuditLog({
      actorId: ctx.memberId,
      actorUserId: ctx.userId,
      action: 'team.created',
      targetTable: 'teams',
      targetId: data.id,
      afterData: parsed.data,
    });

    revalidatePath('/teams');
    revalidatePath('/settings');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeErrorMessage(err) };
  }
}

export async function upsertTeamGoalAction(input: unknown): Promise<ActionResult> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };
  const ctx = auth.ctx;

  const parsed = teamGoalSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid goal.' };
  }
  if (!canManageTeam(ctx, parsed.data.teamId)) {
    return { ok: false, error: 'Only the Workspace Owner or Team Head may manage team goals.' };
  }

  const supabase = await createClient();
  const payload = {
    team_id: parsed.data.teamId,
    title: parsed.data.title,
    description: parsed.data.description ?? null,
    target_date: parsed.data.targetDate ?? null,
    progress_pct: parsed.data.progressPct,
    status: parsed.data.status,
  };

  if (parsed.data.id) {
    const { data: existing } = await supabase
      .from('team_goals')
      .select('id, team_id')
      .eq('id', parsed.data.id)
      .maybeSingle();

    if (!existing || !canManageTeam(ctx, existing.team_id)) {
      return { ok: false, error: 'Goal not found or access denied.' };
    }

    const { data: updated, error } = await supabase
      .from('team_goals')
      .update(payload)
      .eq('id', parsed.data.id)
      .select('id')
      .maybeSingle();

    if (error || !updated) {
      return { ok: false, error: safeErrorMessage(error, 'Goal not found or not authorised.') };
    }
  } else {
    const { data: created, error } = await supabase
      .from('team_goals')
      .insert({ ...payload, created_by: ctx.memberId })
      .select('id')
      .maybeSingle();
    if (error || !created) return { ok: false, error: safeErrorMessage(error) };
  }

  revalidatePath('/teams');
  return { ok: true };
}

// ------------------------------------------------------------------------------
// Announcements
// ------------------------------------------------------------------------------
export async function createAnnouncementAction(input: unknown): Promise<ActionResult> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };
  const ctx = auth.ctx;

  const parsed = announcementSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid announcement.' };
  }

  if (parsed.data.scope === 'workspace' && ctx.role !== 'owner') {
    return { ok: false, error: 'Only the Workspace Owner can publish organisation-wide announcements.' };
  }
  if (parsed.data.scope === 'team' && (!parsed.data.teamId || !canManageTeam(ctx, parsed.data.teamId))) {
    return { ok: false, error: 'You can only announce to teams you head.' };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('announcements')
    .insert({
      title: parsed.data.title,
      body: parsed.data.body,
      author_id: ctx.memberId,
      scope: parsed.data.scope,
      team_id: parsed.data.scope === 'team' ? parsed.data.teamId : null,
      is_pinned: parsed.data.isPinned,
    })
    .select('id')
    .maybeSingle();

  if (error || !data) return { ok: false, error: safeErrorMessage(error) };
  revalidatePath('/');
  revalidatePath('/teams');
  return { ok: true };
}

export async function toggleAnnouncementPinAction(id: string, isPinned: boolean): Promise<ActionResult> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = toggleAnnouncementPinSchema.safeParse({ id, isPinned });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid announcement update.' };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('announcements')
    .update({ is_pinned: parsed.data.isPinned })
    .eq('id', parsed.data.id)
    .select('id')
    .maybeSingle();

  if (error || !data) {
    return { ok: false, error: safeErrorMessage(error, 'Announcement not found or not authorised.') };
  }
  revalidatePath('/');
  revalidatePath('/teams');
  return { ok: true };
}

export async function deleteAnnouncementAction(id: string): Promise<ActionResult> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: 'Invalid announcement identifier.' };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('announcements')
    .delete()
    .eq('id', parsedId.data)
    .select('id')
    .maybeSingle();

  if (error || !data) {
    return { ok: false, error: safeErrorMessage(error, 'Announcement not found or not authorised.') };
  }
  revalidatePath('/');
  revalidatePath('/teams');
  return { ok: true };
}

// ------------------------------------------------------------------------------
// Content Accounts & Items (manual posting only)
// ------------------------------------------------------------------------------
export async function createContentAccountAction(input: unknown): Promise<ActionResult> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };
  const ctx = auth.ctx;

  if (!canManageContentAccounts(ctx)) {
    return { ok: false, error: 'Only the Workspace Owner or Marketing Head may add accounts.' };
  }
  const parsed = contentAccountSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid account.' };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('content_accounts')
    .insert({
      name: parsed.data.name,
      account_type: parsed.data.accountType,
      platform: parsed.data.platform,
      handle: parsed.data.handle ?? null,
      owner_member_id: parsed.data.ownerMemberId ?? null,
    })
    .select('id')
    .maybeSingle();
  if (error || !data) return { ok: false, error: safeErrorMessage(error) };
  revalidatePath('/content');
  return { ok: true };
}

export async function upsertContentItemAction(input: unknown): Promise<ActionResult> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };
  const ctx = auth.ctx;

  if (!canManageContent(ctx)) {
    return { ok: false, error: 'Only the Workspace Owner or Marketing team can edit content.' };
  }
  const parsed = contentItemSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid content item.' };
  }

  const supabase = await createClient();

  if (parsed.data.id) {
    const { data: existing } = await supabase
      .from('content_items')
      .select('id, stage, posted_at')
      .eq('id', parsed.data.id)
      .maybeSingle();

    if (!existing) {
      return { ok: false, error: 'Content item not found or access denied.' };
    }

    // TD-12: Preserve original posted_at when editing an already-posted item
    const nextPostedAt =
      parsed.data.stage === 'posted'
        ? existing.stage === 'posted' && existing.posted_at
          ? existing.posted_at
          : new Date().toISOString()
        : null;

    const { data: updated, error } = await supabase
      .from('content_items')
      .update({
        title: parsed.data.title,
        account_id: parsed.data.accountId,
        platform: parsed.data.platform,
        assignee_id: parsed.data.assigneeId ?? null,
        caption: parsed.data.caption ?? null,
        script_notes: parsed.data.scriptNotes ?? null,
        external_link: parsed.data.externalLink ?? null,
        scheduled_for: parsed.data.scheduledFor
          ? new Date(parsed.data.scheduledFor).toISOString()
          : null,
        stage: parsed.data.stage,
        posted_at: nextPostedAt,
      })
      .eq('id', parsed.data.id)
      .select('id')
      .maybeSingle();

    if (error || !updated) {
      return { ok: false, error: safeErrorMessage(error, 'Content item not authorised to update.') };
    }
  } else {
    const { data: created, error } = await supabase
      .from('content_items')
      .insert({
        title: parsed.data.title,
        account_id: parsed.data.accountId,
        platform: parsed.data.platform,
        assignee_id: parsed.data.assigneeId ?? null,
        caption: parsed.data.caption ?? null,
        script_notes: parsed.data.scriptNotes ?? null,
        external_link: parsed.data.externalLink ?? null,
        scheduled_for: parsed.data.scheduledFor
          ? new Date(parsed.data.scheduledFor).toISOString()
          : null,
        stage: parsed.data.stage,
        posted_at: parsed.data.stage === 'posted' ? new Date().toISOString() : null,
        created_by: ctx.memberId,
      })
      .select('id')
      .maybeSingle();

    if (error || !created) return { ok: false, error: safeErrorMessage(error) };
  }

  revalidatePath('/content');
  return { ok: true };
}

export async function setContentItemArchivedAction(input: unknown): Promise<ActionResult> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };

  if (!(auth.ctx.role === 'owner' || auth.ctx.isMarketingHead)) {
    return { ok: false, error: 'Only the Workspace Owner or Marketing Head may archive or restore content.' };
  }

  const parsed = archiveEntitySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid archive request.' };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('content_items')
    .update({
      archived_at: parsed.data.archived ? new Date().toISOString() : null,
      archived_by: parsed.data.archived ? auth.ctx.memberId : null,
    })
    .eq('id', parsed.data.id)
    .select('id')
    .maybeSingle();

  if (error || !data) {
    return { ok: false, error: safeErrorMessage(error, 'Content item not found or not authorised.') };
  }

  revalidatePath('/content');
  return { ok: true };
}

// ------------------------------------------------------------------------------
// Weekly Updates
// ------------------------------------------------------------------------------
export async function saveWeeklyUpdateAction(input: unknown): Promise<ActionResult> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };
  const ctx = auth.ctx;

  const parsed = weeklyUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid weekly update.' };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from('weekly_updates')
    .select('id, status')
    .eq('member_id', ctx.memberId)
    .eq('week_start_date', parsed.data.weekStartDate)
    .maybeSingle();

  const nextStatus =
    parsed.data.submit || existing?.status === 'submitted' ? 'submitted' : 'draft';

  const payload = {
    done_md: parsed.data.doneMd,
    doing_md: parsed.data.doingMd,
    stuck_md: parsed.data.stuckMd,
    status: nextStatus,
    ...(parsed.data.submit && existing?.status !== 'submitted'
      ? { submitted_at: new Date().toISOString() }
      : {}),
  };

  if (existing) {
    const { data: updated, error } = await supabase
      .from('weekly_updates')
      .update(payload)
      .eq('id', existing.id)
      .select('id')
      .maybeSingle();
    if (error || !updated) {
      return { ok: false, error: safeErrorMessage(error, 'Could not save weekly update.') };
    }
  } else {
    const { data: created, error } = await supabase
      .from('weekly_updates')
      .insert({
        member_id: ctx.memberId,
        week_start_date: parsed.data.weekStartDate,
        ...payload,
      })
      .select('id')
      .maybeSingle();
    if (error || !created) return { ok: false, error: safeErrorMessage(error) };
  }

  revalidatePath('/updates');
  revalidatePath('/');
  revalidatePath('/teams');
  return { ok: true };
}

export async function reviewWeeklyUpdateAction(input: unknown): Promise<ActionResult> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };
  const ctx = auth.ctx;

  const parsed = weeklyUpdateReviewSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid review note.' };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('weekly_updates')
    .update({
      reviewed_by: ctx.memberId,
      reviewed_at: new Date().toISOString(),
      review_note: parsed.data.reviewNote,
    })
    .eq('id', parsed.data.updateId)
    .select('id')
    .maybeSingle();

  if (error || !data) {
    return { ok: false, error: safeErrorMessage(error, 'Not authorised to review this update.') };
  }
  revalidatePath('/updates');
  return { ok: true };
}

// ------------------------------------------------------------------------------
// Meetings & Atomic Action-Item Conversion
// ------------------------------------------------------------------------------
export async function upsertMeetingAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };
  const ctx = auth.ctx;

  const parsed = meetingSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid meeting details.' };
  }

  const supabase = await createClient();

  if (parsed.data.id) {
    // NEW-04: Verify permission on BOTH existing meeting team AND requested target team
    const { data: existing } = await supabase
      .from('meetings')
      .select('id, team_id')
      .eq('id', parsed.data.id)
      .maybeSingle();

    if (!existing) {
      return { ok: false, error: 'Meeting not found or access denied.' };
    }
    const canEditExisting =
      existing.team_id ? canManageTeam(ctx, existing.team_id) : ctx.role === 'owner';
    if (!canEditExisting) {
      return { ok: false, error: 'Not authorised to update this meeting.' };
    }
    const requestedTeamId = parsed.data.teamId ?? null;
    if (requestedTeamId !== existing.team_id && ctx.role !== 'owner') {
      return { ok: false, error: 'Only the Workspace Owner can move a meeting between departments.' };
    }
  } else {
    if (parsed.data.teamId) {
      if (!canManageTeam(ctx, parsed.data.teamId)) {
        return { ok: false, error: 'Only the Workspace Owner or Team Head can manage team meetings.' };
      }
    } else if (ctx.role !== 'owner') {
      return { ok: false, error: 'Only the Workspace Owner can create cross-team meetings.' };
    }
  }

  const payload = {
    title: parsed.data.title,
    starts_at: new Date(parsed.data.startsAt).toISOString(),
    ends_at: parsed.data.endsAt ? new Date(parsed.data.endsAt).toISOString() : null,
    location_or_url: parsed.data.locationOrUrl ?? null,
    team_id: parsed.data.teamId ?? null,
    agenda_md: parsed.data.agendaMd,
    notes_md: parsed.data.notesMd,
    decisions_md: parsed.data.decisionsMd,
  };

  let meetingId = parsed.data.id;
  if (meetingId) {
    const { data: updated, error } = await supabase
      .from('meetings')
      .update(payload)
      .eq('id', meetingId)
      .select('id')
      .maybeSingle();
    if (error || !updated) {
      return { ok: false, error: safeErrorMessage(error, 'Meeting update was not authorised.') };
    }
  } else {
    const { data, error } = await supabase
      .from('meetings')
      .insert({ ...payload, created_by: ctx.memberId })
      .select('id')
      .maybeSingle();
    if (error || !data) return { ok: false, error: safeErrorMessage(error) };
    meetingId = data.id;
  }

  const resolvedMeetingId = meetingId;
  if (!resolvedMeetingId) return { ok: false, error: 'Missing meeting identifier.' };

  // Sync participants and check errors explicitly (NEW-04)
  const { error: delErr } = await supabase
    .from('meeting_participants')
    .delete()
    .eq('meeting_id', resolvedMeetingId);
  if (delErr) {
    return { ok: false, error: safeErrorMessage(delErr, 'Could not update meeting participants.') };
  }

  const uniqueParticipants = Array.from(new Set(parsed.data.participantIds));
  if (uniqueParticipants.length > 0) {
    const { error: insErr } = await supabase.from('meeting_participants').insert(
      uniqueParticipants.map((memberId) => ({
        meeting_id: resolvedMeetingId,
        member_id: memberId,
      }))
    );
    if (insErr) {
      return { ok: false, error: safeErrorMessage(insErr, 'Could not save meeting participants.') };
    }
  }

  revalidatePath('/meetings');
  revalidatePath(`/meetings/${resolvedMeetingId}`);
  revalidatePath('/');
  return { ok: true, data: { id: resolvedMeetingId } };
}

export async function setMeetingArchivedAction(input: unknown): Promise<ActionResult> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = archiveEntitySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid archive request.' };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from('meetings')
    .select('id, team_id')
    .eq('id', parsed.data.id)
    .maybeSingle();

  if (!existing) return { ok: false, error: 'Meeting not found or access denied.' };

  const canArchive = existing.team_id
    ? canManageTeam(auth.ctx, existing.team_id)
    : auth.ctx.role === 'owner';
  if (!canArchive) {
    return { ok: false, error: 'Only the Workspace Owner or Team Head may archive or restore meetings.' };
  }

  const { data, error } = await supabase
    .from('meetings')
    .update({
      archived_at: parsed.data.archived ? new Date().toISOString() : null,
      archived_by: parsed.data.archived ? auth.ctx.memberId : null,
    })
    .eq('id', parsed.data.id)
    .select('id')
    .maybeSingle();

  if (error || !data) {
    return { ok: false, error: safeErrorMessage(error, 'Meeting update was not authorised.') };
  }

  revalidatePath('/meetings');
  revalidatePath(`/meetings/${parsed.data.id}`);
  revalidatePath('/');
  return { ok: true };
}

export async function addMeetingActionItemAction(input: unknown): Promise<ActionResult> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = meetingActionItemSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid action item.' };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('meeting_action_items')
    .insert({
      meeting_id: parsed.data.meetingId,
      description: parsed.data.description,
      responsible_member_id: parsed.data.responsibleMemberId ?? null,
      team_id: parsed.data.teamId ?? null,
      due_date: parsed.data.dueDate ?? null,
    })
    .select('id')
    .maybeSingle();
  if (error || !data) return { ok: false, error: safeErrorMessage(error, 'Could not add action item.') };
  revalidatePath(`/meetings/${parsed.data.meetingId}`);
  return { ok: true };
}

export async function convertActionItemToTaskAction(
  actionItemId: string,
  meetingId: string
): Promise<ActionResult<{ taskId: string; taskCode: string; alreadyConverted: boolean }>> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = convertActionItemSchema.safeParse({ actionItemId, meetingId });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid action item reference.' };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('convert_action_item_to_task', {
    p_action_item_id: parsed.data.actionItemId,
  });

  if (error) {
    return { ok: false, error: safeErrorMessage(error, 'Could not convert action item.') };
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return { ok: false, error: 'Conversion returned no task.' };

  revalidatePath(`/meetings/${parsed.data.meetingId}`);
  revalidatePath('/tasks');
  revalidatePath('/');
  return {
    ok: true,
    data: {
      taskId: row.task_id as string,
      taskCode: row.task_code as string,
      alreadyConverted: Boolean(row.already_converted),
    },
  };
}

// ------------------------------------------------------------------------------
// Notifications
// ------------------------------------------------------------------------------
export async function markNotificationReadAction(notificationId: string): Promise<ActionResult> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsedId = uuidSchema.safeParse(notificationId);
  if (!parsedId.success) {
    return { ok: false, error: 'Invalid notification identifier.' };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', parsedId.data)
    .select('id')
    .maybeSingle();

  if (error || !data) {
    return { ok: false, error: safeErrorMessage(error, 'Notification not found or access denied.') };
  }
  revalidatePath('/notifications');
  revalidatePath('/');
  return { ok: true };
}

export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase.rpc('mark_all_notifications_read');
  if (error) return { ok: false, error: safeErrorMessage(error) };
  revalidatePath('/notifications');
  revalidatePath('/');
  return { ok: true };
}
