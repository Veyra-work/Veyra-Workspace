'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireActionMember, requireActionOwner } from '@/lib/auth/session';
import { getServerEnv } from '@/lib/env';
import {
  createInviteSchema,
  profilePrefsSchema,
  setMemberTeamAssignmentSchema,
  updateMemberRoleStatusSchema,
  uuidSchema,
  workspaceSettingsSchema,
} from '@/lib/validation/schemas';
import { escapeHtml, renderVeyraEmailHtml, sendVeyraEmail } from '@/lib/email/resend';
import { recordAuditLog } from '@/lib/audit';
import { safeErrorMessage } from '@/lib/utils';
import type { ActionResult } from '@/app/actions/auth';
import type { MemberStatus, WorkspaceRole } from '@/types/database';

export async function updateProfileAction(input: unknown): Promise<ActionResult> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };
  const ctx = auth.ctx;

  const parsed = profilePrefsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid profile values.' };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('profiles')
    .update({
      full_name: parsed.data.fullName,
      display_name: parsed.data.displayName || null,
      title: parsed.data.title || null,
      email_notifications: parsed.data.emailNotifications,
      quality_tier_pref: parsed.data.qualityTierPref,
    })
    .eq('id', ctx.userId)
    .select('id')
    .maybeSingle();

  if (error || !data) return { ok: false, error: safeErrorMessage(error, 'Failed to update profile.') };
  revalidatePath('/settings');
  revalidatePath('/');
  return { ok: true };
}

export async function updateSidebarPrefAction(collapsed: boolean): Promise<void> {
  const auth = await requireActionMember();
  if (!auth.ok) return;
  const supabase = await createClient();
  await supabase
    .from('profiles')
    .update({ sidebar_collapsed_pref: Boolean(collapsed) })
    .eq('id', auth.ctx.userId);
}

export async function updateWorkspaceSettingsAction(input: unknown): Promise<ActionResult> {
  try {
    const auth = await requireActionOwner();
    if (!auth.ok) return { ok: false, error: auth.error };
    const ctx = auth.ctx;

    const parsed = workspaceSettingsSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid settings.' };
    }

    const supabase = await createClient();
    const { data, error } = await supabase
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
      .eq('id', 1)
      .select('id')
      .maybeSingle();

    if (error || !data) return { ok: false, error: safeErrorMessage(error, 'Settings update failed.') };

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
    const auth = await requireActionOwner();
    if (!auth.ok) return { ok: false, error: auth.error };
    const ctx = auth.ctx;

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
    // Under PD-02 (APP_EMAIL_MODE='test', no external email provider configured) or dev filter,
    // surface the short-lived one-time invitation link ONLY to the authenticated Workspace Owner.
    // Preserves TD-13: never expose inviteUrl when APP_EMAIL_MODE === 'production'.
    const surfaceManualLink =
      env.APP_EMAIL_MODE !== 'production' && emailRes.status !== 'sent';

    return {
      ok: true,
      data: {
        emailStatus: emailRes.status,
        inviteUrl: surfaceManualLink ? inviteUrl : undefined,
      },
    };
  } catch (err) {
    return { ok: false, error: safeErrorMessage(err) };
  }
}

export async function revokeInvitationAction(inviteId: string): Promise<ActionResult> {
  try {
    const auth = await requireActionOwner();
    if (!auth.ok) return { ok: false, error: auth.error };
    const ctx = auth.ctx;

    const parsedId = uuidSchema.safeParse(inviteId);
    if (!parsedId.success) {
      return { ok: false, error: 'Invalid invitation identifier.' };
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from('invitations')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', parsedId.data)
      .is('accepted_at', null)
      .is('revoked_at', null)
      .select('id')
      .maybeSingle();

    if (error) return { ok: false, error: safeErrorMessage(error) };
    if (!data) {
      return { ok: false, error: 'Pending invitation not found or already accepted/revoked.' };
    }

    await recordAuditLog({
      actorId: ctx.memberId,
      actorUserId: ctx.userId,
      action: 'invitation.revoked',
      targetTable: 'invitations',
      targetId: parsedId.data,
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
    const auth = await requireActionOwner();
    if (!auth.ok) return { ok: false, error: auth.error };
    const ctx = auth.ctx;

    const parsed = updateMemberRoleStatusSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid member update.' };
    }

    const admin = createAdminClient();
    const { data: before } = await admin
      .from('workspace_members')
      .select('role, status, user_id')
      .eq('id', parsed.data.memberId)
      .maybeSingle();

    if (!before) {
      return { ok: false, error: 'Workspace member not found.' };
    }

    const patch: Record<string, unknown> = {
      role: parsed.data.role,
      status: parsed.data.status,
    };
    if (parsed.data.status === 'suspended') patch.suspended_at = new Date().toISOString();
    if (parsed.data.status === 'removed') patch.removed_at = new Date().toISOString();
    if (parsed.data.status === 'active') {
      patch.suspended_at = null;
      patch.removed_at = null;
    }

    const { data: updated, error } = await admin
      .from('workspace_members')
      .update(patch)
      .eq('id', parsed.data.memberId)
      .select('id')
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        error: error.message.includes('last active Workspace Owner')
          ? error.message
          : safeErrorMessage(error),
      };
    }
    if (!updated) {
      return { ok: false, error: 'Workspace member update did not apply.' };
    }

    await recordAuditLog({
      actorId: ctx.memberId,
      actorUserId: ctx.userId,
      action: 'workspace_member.updated',
      targetTable: 'workspace_members',
      targetId: parsed.data.memberId,
      beforeData: before,
      afterData: { role: parsed.data.role, status: parsed.data.status },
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
    const auth = await requireActionOwner();
    if (!auth.ok) return { ok: false, error: auth.error };
    const ctx = auth.ctx;

    const parsed = setMemberTeamAssignmentSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid team assignment.' };
    }

    const admin = createAdminClient();

    if (!parsed.data.assigned) {
      const { error } = await admin
        .from('team_members')
        .delete()
        .eq('team_id', parsed.data.teamId)
        .eq('member_id', parsed.data.memberId);
      if (error) return { ok: false, error: safeErrorMessage(error) };
    } else {
      // Ensure department head flag stays consistent with workspace role
      if (parsed.data.isHead) {
        const { data: targetMember } = await admin
          .from('workspace_members')
          .select('role, status')
          .eq('id', parsed.data.memberId)
          .maybeSingle();

        if (!targetMember || targetMember.status !== 'active') {
          return { ok: false, error: 'Only active workspace members can be designated as Team Head.' };
        }
        if (targetMember.role === 'member') {
          return {
            ok: false,
            error: 'Promote this user to Team Head role before assigning department head permissions.',
          };
        }
      }

      const { error } = await admin.from('team_members').upsert(
        {
          team_id: parsed.data.teamId,
          member_id: parsed.data.memberId,
          is_head: parsed.data.isHead,
          added_by: ctx.memberId,
        },
        { onConflict: 'team_id,member_id' }
      );
      if (error) return { ok: false, error: safeErrorMessage(error) };
    }

    await recordAuditLog({
      actorId: ctx.memberId,
      actorUserId: ctx.userId,
      action: parsed.data.assigned ? 'team_member.assigned' : 'team_member.removed',
      targetTable: 'team_members',
      afterData: parsed.data,
    });

    revalidatePath('/teams');
    revalidatePath('/settings');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeErrorMessage(err) };
  }
}

/**
 * Generates a short-lived one-time Supabase password recovery link for an active member.
 * Strictly Owner-only. Never logs or stores the generated link in audit_logs.
 */
export async function generatePasswordResetLinkAction(
  memberId: string
): Promise<ActionResult<{ resetUrl: string }>> {
  try {
    const auth = await requireActionOwner();
    if (!auth.ok) return { ok: false, error: auth.error };

    const parsedId = uuidSchema.safeParse(memberId);
    if (!parsedId.success) {
      return { ok: false, error: 'Invalid member identifier.' };
    }

    const admin = createAdminClient();
    const env = getServerEnv();
    const { data: member } = await admin
      .from('workspace_members')
      .select('id, status, profiles!inner(email)')
      .eq('id', parsedId.data)
      .maybeSingle();

    if (!member || member.status !== 'active') {
      return { ok: false, error: 'Only active workspace members can receive a recovery link.' };
    }

    const prof = Array.isArray(member.profiles) ? member.profiles[0] : member.profiles;
    const email = (prof as { email?: string } | undefined)?.email;
    if (!email) {
      return { ok: false, error: 'Member email address not found.' };
    }

    const appUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');
    const { data, error } = await admin.auth.admin.generateLink({
      type: 'recovery',
      email,
      options: {
        redirectTo: `${appUrl}/api/auth/callback?next=/forgot-password%3Fmode%3Dreset`,
      },
    });

    if (error || !data?.properties?.hashed_token) {
      return { ok: false, error: safeErrorMessage(error, 'Could not generate recovery link.') };
    }

    const resetUrl = `${appUrl}/api/auth/callback?token_hash=${encodeURIComponent(
      data.properties.hashed_token
    )}&type=recovery&next=${encodeURIComponent('/forgot-password?mode=reset')}`;

    await recordAuditLog({
      actorId: auth.ctx.memberId,
      actorUserId: auth.ctx.userId,
      action: 'auth.recovery_link_generated',
      targetTable: 'workspace_members',
      targetId: parsedId.data,
      afterData: { member_id: parsedId.data },
    });

    return { ok: true, data: { resetUrl } };
  } catch (err) {
    return { ok: false, error: safeErrorMessage(err) };
  }
}
