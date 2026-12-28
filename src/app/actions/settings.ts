'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireActiveMember, requireWorkspaceOwner } from '@/lib/auth/session';
import { getServerEnv } from '@/lib/env';
import {
  createInviteSchema,
  profilePrefsSchema,
  workspaceSettingsSchema,
} from '@/lib/validation/schemas';
import { escapeHtml, renderVeyraEmailHtml, sendVeyraEmail } from '@/lib/email/resend';
import { recordAuditLog } from '@/lib/audit';
import { safeErrorMessage } from '@/lib/utils';
import type { ActionResult } from '@/app/actions/auth';
import type { MemberStatus, WorkspaceRole } from '@/types/database';

export async function updateProfileAction(input: unknown): Promise<ActionResult> {
  const ctx = await requireActiveMember();
  const parsed = profilePrefsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid profile values.' };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: parsed.data.fullName,
      display_name: parsed.data.displayName || null,
      title: parsed.data.title || null,
      email_notifications: parsed.data.emailNotifications,
      quality_tier_pref: parsed.data.qualityTierPref,
    })
    .eq('id', ctx.userId);

  if (error) return { ok: false, error: safeErrorMessage(error, 'Failed to update profile.') };
  revalidatePath('/settings');
  revalidatePath('/');
  return { ok: true };
}

export async function updateSidebarPrefAction(collapsed: boolean): Promise<void> {
  const ctx = await requireActiveMember();
  const supabase = await createClient();
  await supabase
    .from('profiles')
    .update({ sidebar_collapsed_pref: collapsed })
    .eq('id', ctx.userId);
}

export async function updateWorkspaceSettingsAction(input: unknown): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceOwner();
    const parsed = workspaceSettingsSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid settings.' };
    }

    const supabase = await createClient();
    const { error } = await supabase
      .from('workspace_settings')
      .update({
        workspace_name: parsed.data.workspaceName,
        timezone: parsed.data.timezone,
        week_start_day: parsed.data.weekStartDay,
        weekly_update_due_day: parsed.data.weeklyUpdateDueDay,
        weekly_update_due_hour: parsed.data.weeklyUpdateDueHour,
        weekly_update_due_minute: parsed.data.weeklyUpdateDueMinute,
        allow_edit_after_submit: parsed.data.allowEditAfterSubmit,
        invite_expiry_hours: parsed.data.inviteExpiryHours,
        email_reminders_enabled: parsed.data.emailRemindersEnabled,
        updated_by: ctx.userId,
      })
      .eq('id', 1);

    if (error) return { ok: false, error: safeErrorMessage(error) };

    await recordAuditLog({
      actorId: ctx.memberId,
      actorUserId: ctx.userId,
      action: 'workspace_settings.updated',
      targetTable: 'workspace_settings',
      afterData: parsed.data,
    });

    revalidatePath('/settings');
    revalidatePath('/updates');
    revalidatePath('/');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeErrorMessage(err) };
  }
}

export async function inviteMemberAction(
  input: unknown
): Promise<ActionResult<{ emailStatus: string; inviteUrl?: string }>> {
  try {
    const ctx = await requireWorkspaceOwner();
    const parsed = createInviteSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid invite request.' };
    }

    const admin = createAdminClient();
    const env = getServerEnv();

    const { data: ws } = await admin
      .from('workspace_settings')
      .select('invite_expiry_hours, workspace_name')
      .eq('id', 1)
      .maybeSingle();

    const expiryHours = ws?.invite_expiry_hours ?? 72;
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + expiryHours * 3600 * 1000).toISOString();

    const { data: invite, error } = await admin
      .from('invitations')
      .insert({
        email: parsed.data.email,
        token_hash: tokenHash,
        role: parsed.data.role,
        initial_team_ids: parsed.data.initialTeamIds,
        initial_head_team_ids: parsed.data.initialHeadTeamIds,
        invited_by: ctx.memberId,
        expires_at: expiresAt,
      })
      .select('id')
      .single();

    if (error || !invite) {
      if (error?.code === '23505') {
        return {
          ok: false,
          error: 'A pending invitation already exists for this email. Revoke it first to resend.',
        };
      }
      return { ok: false, error: safeErrorMessage(error, 'Could not create invitation.') };
    }

    const inviteUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/invite/${rawToken}`;
    const html = renderVeyraEmailHtml({
      eyebrow: 'Workspace Invitation',
      heading: `You’re invited to ${ws?.workspace_name ?? 'VEYRA Workspace'}`,
      bodyHtml: `<p style="margin:0 0 12px;">You have been invited to join VEYRA’s internal founding team platform as <strong>${escapeHtml(parsed.data.role.replace('_', ' '))}</strong>.</p>
                 <p style="margin:0;">This private, single-use link expires in <strong>${expiryHours} hours</strong>.</p>`,
      ctaLabel: 'Accept Invitation',
      ctaUrl: inviteUrl,
    });

    const emailRes = await sendVeyraEmail({
      to: parsed.data.email,
      subject: 'Your invitation to VEYRA Workspace',
      html,
      text: `You're invited to VEYRA Workspace.\n\nAccept your invitation (expires in ${expiryHours} hours):\n${inviteUrl}`,
    });

    await recordAuditLog({
      actorId: ctx.memberId,
      actorUserId: ctx.userId,
      action: 'invitation.created',
      targetTable: 'invitations',
      targetId: invite.id,
      afterData: {
        email: parsed.data.email,
        role: parsed.data.role,
        email_status: emailRes.status,
      },
    });

    revalidatePath('/settings');
    return {
      ok: true,
      data: {
        emailStatus: emailRes.status,
        // Surface one-time invite link in non-production mode if email was suppressed by dev filter
        inviteUrl: emailRes.status === 'sent' ? undefined : inviteUrl,
      },
    };
  } catch (err) {
    return { ok: false, error: safeErrorMessage(err) };
  }
}

export async function revokeInvitationAction(inviteId: string): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceOwner();
    const admin = createAdminClient();
    const { error } = await admin
      .from('invitations')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', inviteId)
      .is('accepted_at', null);

    if (error) return { ok: false, error: safeErrorMessage(error) };

    await recordAuditLog({
      actorId: ctx.memberId,
      actorUserId: ctx.userId,
      action: 'invitation.revoked',
      targetTable: 'invitations',
      targetId: inviteId,
    });

    revalidatePath('/settings');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeErrorMessage(err) };
  }
}

export async function updateMemberRoleStatusAction(input: {
  memberId: string;
  role: WorkspaceRole;
  status: MemberStatus;
}): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceOwner();
    const admin = createAdminClient();

    const { data: before } = await admin
      .from('workspace_members')
      .select('role, status, user_id')
      .eq('id', input.memberId)
      .single();

    const patch: Record<string, unknown> = {
      role: input.role,
      status: input.status,
    };
    if (input.status === 'suspended') patch.suspended_at = new Date().toISOString();
    if (input.status === 'removed') patch.removed_at = new Date().toISOString();
    if (input.status === 'active') {
      patch.suspended_at = null;
      patch.removed_at = null;
    }

    const { error } = await admin
      .from('workspace_members')
      .update(patch)
      .eq('id', input.memberId);

    if (error) {
      return {
        ok: false,
        error: error.message.includes('last active Workspace Owner')
          ? error.message
          : safeErrorMessage(error),
      };
    }

    await recordAuditLog({
      actorId: ctx.memberId,
      actorUserId: ctx.userId,
      action: 'workspace_member.updated',
      targetTable: 'workspace_members',
      targetId: input.memberId,
      beforeData: before ?? null,
      afterData: { role: input.role, status: input.status },
    });

    revalidatePath('/settings');
    revalidatePath('/teams');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeErrorMessage(err) };
  }
}

export async function setMemberTeamAssignmentAction(input: {
  teamId: string;
  memberId: string;
  assigned: boolean;
  isHead: boolean;
}): Promise<ActionResult> {
  try {
    const ctx = await requireWorkspaceOwner();
    const admin = createAdminClient();

    if (!input.assigned) {
      const { error } = await admin
        .from('team_members')
        .delete()
        .eq('team_id', input.teamId)
        .eq('member_id', input.memberId);
      if (error) return { ok: false, error: safeErrorMessage(error) };
    } else {
      const { error } = await admin.from('team_members').upsert(
        {
          team_id: input.teamId,
          member_id: input.memberId,
          is_head: input.isHead,
          added_by: ctx.memberId,
        },
        { onConflict: 'team_id,member_id' }
      );
      if (error) return { ok: false, error: safeErrorMessage(error) };
    }

    await recordAuditLog({
      actorId: ctx.memberId,
      actorUserId: ctx.userId,
      action: input.assigned ? 'team_member.assigned' : 'team_member.removed',
      targetTable: 'team_members',
      afterData: input,
    });

    revalidatePath('/teams');
    revalidatePath('/settings');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeErrorMessage(err) };
  }
}
