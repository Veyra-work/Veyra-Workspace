'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import {
  canManageContent,
  canManageContentAccounts,
  canManageTeam,
  requireActiveMember,
  requireWorkspaceOwner,
} from '@/lib/auth/session';
import {
  announcementSchema,
  contentAccountSchema,
  contentItemSchema,
  createTeamSchema,
  meetingActionItemSchema,
  meetingSchema,
  teamGoalSchema,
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
    const ctx = await requireWorkspaceOwner();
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
  const ctx = await requireActiveMember();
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

  const { error } = parsed.data.id
    ? await supabase.from('team_goals').update(payload).eq('id', parsed.data.id)
    : await supabase.from('team_goals').insert({ ...payload, created_by: ctx.memberId });

  if (error) return { ok: false, error: safeErrorMessage(error) };
  revalidatePath('/teams');
  return { ok: true };
}

// ------------------------------------------------------------------------------
// Announcements
// ------------------------------------------------------------------------------
export async function createAnnouncementAction(input: unknown): Promise<ActionResult> {
  const ctx = await requireActiveMember();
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
  const { error } = await supabase.from('announcements').insert({
    title: parsed.data.title,
    body: parsed.data.body,
    author_id: ctx.memberId,
    scope: parsed.data.scope,
    team_id: parsed.data.scope === 'team' ? parsed.data.teamId : null,
    is_pinned: parsed.data.isPinned,
  });

  if (error) return { ok: false, error: safeErrorMessage(error) };
  revalidatePath('/');
  revalidatePath('/teams');
  return { ok: true };
}

export async function toggleAnnouncementPinAction(id: string, isPinned: boolean): Promise<ActionResult> {
  await requireActiveMember();
  const supabase = await createClient();
  const { error } = await supabase.from('announcements').update({ is_pinned: isPinned }).eq('id', id);
  if (error) return { ok: false, error: safeErrorMessage(error, 'Not authorised.') };
  revalidatePath('/');
  return { ok: true };
}

// ------------------------------------------------------------------------------
// Content Accounts & Items (manual posting only)
// ------------------------------------------------------------------------------
export async function createContentAccountAction(input: unknown): Promise<ActionResult> {
  const ctx = await requireActiveMember();
  if (!canManageContentAccounts(ctx)) {
    return { ok: false, error: 'Only the Workspace Owner or Marketing Head may add accounts.' };
  }
  const parsed = contentAccountSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid account.' };
  }
  const supabase = await createClient();
  const { error } = await supabase.from('content_accounts').insert({
    name: parsed.data.name,
    account_type: parsed.data.accountType,
    platform: parsed.data.platform,
    handle: parsed.data.handle ?? null,
    owner_member_id: parsed.data.ownerMemberId ?? null,
  });
  if (error) return { ok: false, error: safeErrorMessage(error) };
  revalidatePath('/content');
  return { ok: true };
}

export async function upsertContentItemAction(input: unknown): Promise<ActionResult> {
  const ctx = await requireActiveMember();
  if (!canManageContent(ctx)) {
    return { ok: false, error: 'Only the Workspace Owner or Marketing team can edit content.' };
  }
  const parsed = contentItemSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid content item.' };
  }

  const supabase = await createClient();
  const payload = {
    title: parsed.data.title,
    account_id: parsed.data.accountId,
    platform: parsed.data.platform,
    assignee_id: parsed.data.assigneeId ?? null,
    caption: parsed.data.caption ?? null,
    script_notes: parsed.data.scriptNotes ?? null,
    external_link: parsed.data.externalLink ?? null,
    scheduled_for: parsed.data.scheduledFor ? new Date(parsed.data.scheduledFor).toISOString() : null,
    stage: parsed.data.stage,
    posted_at: parsed.data.stage === 'posted' ? new Date().toISOString() : null,
  };

  const { error } = parsed.data.id
    ? await supabase.from('content_items').update(payload).eq('id', parsed.data.id)
    : await supabase.from('content_items').insert({ ...payload, created_by: ctx.memberId });

  if (error) return { ok: false, error: safeErrorMessage(error) };
  revalidatePath('/content');
  return { ok: true };
}

// ------------------------------------------------------------------------------
// Weekly Updates
// ------------------------------------------------------------------------------
export async function saveWeeklyUpdateAction(input: unknown): Promise<ActionResult> {
  const ctx = await requireActiveMember();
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

  const { error } = existing
    ? await supabase.from('weekly_updates').update(payload).eq('id', existing.id)
    : await supabase.from('weekly_updates').insert({
        member_id: ctx.memberId,
        week_start_date: parsed.data.weekStartDate,
        ...payload,
      });

  if (error) return { ok: false, error: safeErrorMessage(error) };
  revalidatePath('/updates');
  revalidatePath('/');
  revalidatePath('/teams');
  return { ok: true };
}

export async function reviewWeeklyUpdateAction(input: unknown): Promise<ActionResult> {
  const ctx = await requireActiveMember();
  const parsed = weeklyUpdateReviewSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid review note.' };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('weekly_updates')
    .update({
      reviewed_by: ctx.memberId,
      reviewed_at: new Date().toISOString(),
      review_note: parsed.data.reviewNote,
    })
    .eq('id', parsed.data.updateId);

  if (error) return { ok: false, error: safeErrorMessage(error, 'Not authorised to review this update.') };
  revalidatePath('/updates');
  return { ok: true };
}

// ------------------------------------------------------------------------------
// Meetings & Atomic Action-Item Conversion
// ------------------------------------------------------------------------------
export async function upsertMeetingAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  const parsed = meetingSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid meeting details.' };
  }

  if (parsed.data.teamId) {
    if (!canManageTeam(ctx, parsed.data.teamId)) {
      return { ok: false, error: 'Only the Workspace Owner or Team Head can manage team meetings.' };
    }
  } else if (ctx.role !== 'owner') {
    return { ok: false, error: 'Only the Workspace Owner can create cross-team meetings.' };
  }

  const supabase = await createClient();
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
    const { error } = await supabase.from('meetings').update(payload).eq('id', meetingId);
    if (error) return { ok: false, error: safeErrorMessage(error) };
  } else {
    const { data, error } = await supabase
      .from('meetings')
      .insert({ ...payload, created_by: ctx.memberId })
      .select('id')
      .single();
    if (error || !data) return { ok: false, error: safeErrorMessage(error) };
    meetingId = data.id;
  }

  const resolvedMeetingId = meetingId;
  if (!resolvedMeetingId) return { ok: false, error: 'Missing meeting identifier.' };

  // Sync participants
  await supabase.from('meeting_participants').delete().eq('meeting_id', resolvedMeetingId);
  if (parsed.data.participantIds.length > 0) {
    await supabase.from('meeting_participants').insert(
      parsed.data.participantIds.map((memberId) => ({
        meeting_id: resolvedMeetingId,
        member_id: memberId,
      }))
    );
  }

  revalidatePath('/meetings');
  revalidatePath(`/meetings/${resolvedMeetingId}`);
  revalidatePath('/');
  return { ok: true, data: { id: resolvedMeetingId } };
}

export async function addMeetingActionItemAction(input: unknown): Promise<ActionResult> {
  await requireActiveMember();
  const parsed = meetingActionItemSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid action item.' };
  }
  const supabase = await createClient();
  const { error } = await supabase.from('meeting_action_items').insert({
    meeting_id: parsed.data.meetingId,
    description: parsed.data.description,
    responsible_member_id: parsed.data.responsibleMemberId ?? null,
    team_id: parsed.data.teamId ?? null,
    due_date: parsed.data.dueDate ?? null,
  });
  if (error) return { ok: false, error: safeErrorMessage(error) };
  revalidatePath(`/meetings/${parsed.data.meetingId}`);
  return { ok: true };
}

export async function convertActionItemToTaskAction(
  actionItemId: string,
  meetingId: string
): Promise<ActionResult<{ taskId: string; taskCode: string; alreadyConverted: boolean }>> {
  await requireActiveMember();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('convert_action_item_to_task', {
    p_action_item_id: actionItemId,
  });

  if (error) {
    return { ok: false, error: safeErrorMessage(error, 'Could not convert action item.') };
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return { ok: false, error: 'Conversion returned no task.' };

  revalidatePath(`/meetings/${meetingId}`);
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
  await requireActiveMember();
  const supabase = await createClient();
  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', notificationId);
  if (error) return { ok: false, error: safeErrorMessage(error) };
  revalidatePath('/notifications');
  revalidatePath('/');
  return { ok: true };
}

export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  await requireActiveMember();
  const supabase = await createClient();
  const { error } = await supabase.rpc('mark_all_notifications_read');
  if (error) return { ok: false, error: safeErrorMessage(error) };
  revalidatePath('/notifications');
  revalidatePath('/');
  return { ok: true };
}
