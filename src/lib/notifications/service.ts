import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { getServerEnv } from '@/lib/env';
import { escapeHtml, renderVeyraEmailHtml, sendVeyraEmail } from '@/lib/email/resend';
import type { NotificationType } from '@/types/database';

interface DispatchInput {
  recipientMemberId: string;
  type: NotificationType;
  title: string;
  body: string;
  entityType?: string;
  entityId?: string;
  actionUrl?: string;
  dedupeKey: string;
  sendEmail?: boolean;
}

/**
 * Inserts a deduplicated in-app notification and optionally dispatches an email
 * via Resend while recording exact delivery status in `notification_deliveries`.
 * Returns true if newly created, false if deduplicated (already existed).
 */
export async function dispatchNotification(input: DispatchInput): Promise<boolean> {
  const admin = createAdminClient();
  const env = getServerEnv();

  const { data: inserted, error: insertErr } = await admin
    .from('notifications')
    .insert({
      recipient_id: input.recipientMemberId,
      type: input.type,
      title: input.title,
      body: input.body,
      entity_type: input.entityType ?? null,
      entity_id: input.entityId ?? null,
      action_url: input.actionUrl ?? null,
      dedupe_key: input.dedupeKey,
    })
    .select('id')
    .maybeSingle();

  // Unique violation (23505) means this exact reminder already ran — suppress spam cleanly
  if (insertErr) {
    if (insertErr.code === '23505') return false;
    console.error('[notifications] Insert error:', insertErr.message);
    return false;
  }
  if (!inserted) return false;

  // Track in-app delivery
  await admin.from('notification_deliveries').insert({
    notification_id: inserted.id,
    channel: 'in_app',
    status: 'sent',
    attempts: 1,
    sent_at: new Date().toISOString(),
  });

  if (input.sendEmail !== false) {
    const { data: ws } = await admin
      .from('workspace_settings')
      .select('email_reminders_enabled')
      .eq('id', 1)
      .maybeSingle();

    const { data: member } = await admin
      .from('workspace_members')
      .select('status, profiles!inner(email, email_notifications, full_name)')
      .eq('id', input.recipientMemberId)
      .maybeSingle();

    if (!member || member.status !== 'active') {
      return false;
    }

    const profileObj = member?.profiles as
      | { email: string; email_notifications: boolean; full_name: string }
      | { email: string; email_notifications: boolean; full_name: string }[]
      | undefined;
    const profile = Array.isArray(profileObj) ? profileObj[0] : profileObj;

    if (
      ws?.email_reminders_enabled &&
      member?.status === 'active' &&
      profile?.email &&
      profile.email_notifications
    ) {
      const ctaUrl = input.actionUrl
        ? `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}${input.actionUrl}`
        : env.NEXT_PUBLIC_APP_URL;

      const html = renderVeyraEmailHtml({
        eyebrow: input.type.replace(/_/g, ' '),
        heading: input.title,
        bodyHtml: `<p style="margin:0;">${escapeHtml(input.body)}</p>`,
        ctaLabel: 'Open in VEYRA Workspace',
        ctaUrl,
      });

      const result = await sendVeyraEmail({
        to: profile.email,
        subject: `[VEYRA] ${input.title}`,
        html,
        text: `${input.title}\n\n${input.body}\n\nOpen: ${ctaUrl}`,
      });

      await admin.from('notification_deliveries').insert({
        notification_id: inserted.id,
        channel: 'email',
        recipient_email: profile.email,
        status: result.status,
        provider_message_id: result.providerMessageId ?? null,
        error_message: result.errorMessage ?? null,
        attempts: 1,
        sent_at: result.status === 'sent' ? new Date().toISOString() : null,
      });
    }
  }

  return true;
}

/**
 * Notifies BOTH the task's Team Head(s) AND all active Workspace Owner(s)
 * when a task is marked blocked. Deduplicates if a user holds both roles.
 */
export async function notifyTaskBlocked(params: {
  taskId: string;
  taskCode: string;
  taskTitle: string;
  teamId: string;
  blockerReason: string;
  actorMemberId: string;
  blockedEventKey?: string;
}): Promise<void> {
  const admin = createAdminClient();

  const [{ data: heads }, { data: owners }] = await Promise.all([
    admin
      .from('team_members')
      .select('member_id, workspace_members!inner(status, role)')
      .eq('team_id', params.teamId)
      .eq('is_head', true)
      .eq('workspace_members.status', 'active')
      .in('workspace_members.role', ['team_head', 'owner']),
    admin
      .from('workspace_members')
      .select('id')
      .eq('role', 'owner')
      .eq('status', 'active'),
  ]);

  const recipientIds = new Set<string>();
  for (const h of heads ?? []) {
    recipientIds.add(h.member_id);
  }
  for (const o of owners ?? []) {
    recipientIds.add(o.id);
  }
  // Avoid notifying the actor of their own click unless they're the sole recipient
  if (recipientIds.size > 1) {
    recipientIds.delete(params.actorMemberId);
  }

  // Prefer deterministic DB blocked_at timestamp (D-08) over Date.now()
  const eventKey = params.blockedEventKey ?? new Date().toISOString();
  await Promise.all(
    Array.from(recipientIds).map((recipientId) =>
      dispatchNotification({
        recipientMemberId: recipientId,
        type: 'task_blocked',
        title: `Task blocked: ${params.taskCode}`,
        body: `"${params.taskTitle}" was marked blocked. Reason: ${params.blockerReason}`,
        entityType: 'task',
        entityId: params.taskId,
        actionUrl: `/tasks/${params.taskId}`,
        dedupeKey: `task_blocked:${params.taskId}:${eventKey}:${recipientId}`,
      })
    )
  );
}
