'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { canManageTeam, requireActiveMember } from '@/lib/auth/session';
import {
  createTaskSchema,
  taskCommentSchema,
  updateTaskAdminSchema,
  updateTaskMemberSchema,
} from '@/lib/validation/schemas';
import { ALLOWED_ATTACHMENT_MIME_TYPES, MAX_ATTACHMENT_BYTES } from '@/lib/constants';
import { dispatchNotification, notifyTaskBlocked } from '@/lib/notifications/service';
import { safeErrorMessage } from '@/lib/utils';
import type { ActionResult } from '@/app/actions/auth';

export async function createTaskAction(
  input: unknown
): Promise<ActionResult<{ id: string; taskCode: string }>> {
  const ctx = await requireActiveMember();
  const parsed = createTaskSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid task fields.' };
  }

  if (!canManageTeam(ctx, parsed.data.teamId)) {
    return { ok: false, error: 'You are not authorised to create tasks in this team.' };
  }

  const supabase = await createClient();

  const { data: maxRow } = await supabase
    .from('tasks')
    .select('position')
    .eq('team_id', parsed.data.teamId)
    .eq('status', parsed.data.status)
    .order('position', { ascending: false })
    .limit(1)
    .maybeSingle();

  const position = (maxRow?.position ?? 0) + 1000;

  const { data: created, error } = await supabase
    .from('tasks')
    .insert({
      title: parsed.data.title,
      description: parsed.data.description || null,
      team_id: parsed.data.teamId,
      owner_id: parsed.data.ownerId ?? null,
      created_by: ctx.memberId,
      status: parsed.data.status,
      priority: parsed.data.priority,
      position,
      due_date: parsed.data.dueDate ?? null,
      is_blocked: parsed.data.isBlocked,
      blocker_reason: parsed.data.isBlocked ? parsed.data.blockerReason?.trim() ?? null : null,
    })
    .select('id, task_code, title, team_id, owner_id, blocker_reason')
    .single();

  if (error || !created) {
    return { ok: false, error: safeErrorMessage(error, 'Unable to create task.') };
  }

  // Trigger assignment alert
  if (created.owner_id && created.owner_id !== ctx.memberId) {
    await dispatchNotification({
      recipientMemberId: created.owner_id,
      type: 'task_assigned',
      title: `Assigned: ${created.task_code}`,
      body: `You were assigned "${created.title}".`,
      entityType: 'task',
      entityId: created.id,
      actionUrl: `/tasks/${created.id}`,
      dedupeKey: `task_assigned:${created.id}:${created.owner_id}:${Date.now()}`,
    });
  }

  if (parsed.data.isBlocked && created.blocker_reason) {
    await notifyTaskBlocked({
      taskId: created.id,
      taskCode: created.task_code,
      taskTitle: created.title,
      teamId: created.team_id,
      blockerReason: created.blocker_reason,
      actorMemberId: ctx.memberId,
    });
  }

  revalidatePath('/');
  revalidatePath('/tasks');
  revalidatePath('/my-tasks');
  revalidatePath('/teams');
  return { ok: true, data: { id: created.id, taskCode: created.task_code } };
}

export async function updateTaskAction(input: unknown): Promise<ActionResult> {
  const ctx = await requireActiveMember();
  const raw = input as { taskId?: string };
  if (!raw?.taskId) return { ok: false, error: 'Missing task identifier.' };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from('tasks')
    .select('id, task_code, title, team_id, owner_id, is_blocked, status')
    .eq('id', raw.taskId)
    .maybeSingle();

  if (!existing) {
    return { ok: false, error: 'Task not found or access denied.' };
  }

  const isManager = canManageTeam(ctx, existing.team_id);

  let patch: Record<string, unknown> = {};
  if (isManager) {
    const parsed = updateTaskAdminSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid task update.' };
    }
    const d = parsed.data;
    if (d.title !== undefined) patch.title = d.title;
    if (d.description !== undefined) patch.description = d.description;
    if (d.teamId !== undefined) patch.team_id = d.teamId;
    if (d.ownerId !== undefined) patch.owner_id = d.ownerId;
    if (d.priority !== undefined) patch.priority = d.priority;
    if (d.status !== undefined) patch.status = d.status;
    if (d.position !== undefined) patch.position = d.position;
    if (d.dueDate !== undefined) patch.due_date = d.dueDate;
    if (d.isBlocked !== undefined) {
      patch.is_blocked = d.isBlocked;
      patch.blocker_reason = d.isBlocked ? d.blockerReason?.trim() ?? null : null;
    }
  } else {
    // Strict Member whitelist (DB trigger also enforces independently!)
    if (existing.owner_id !== ctx.memberId) {
      return { ok: false, error: 'You can only update tasks assigned to you.' };
    }
    const parsed = updateTaskMemberSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ??
          'Members cannot modify protected ownership or scheduling fields.',
      };
    }
    const d = parsed.data;
    patch = {};
    if (d.status !== undefined) patch.status = d.status;
    if (d.position !== undefined) patch.position = d.position;
    if (d.isBlocked !== undefined) {
      patch.is_blocked = d.isBlocked;
      patch.blocker_reason = d.isBlocked ? d.blockerReason?.trim() ?? null : null;
    }
  }

  const { data: updated, error } = await supabase
    .from('tasks')
    .update(patch)
    .eq('id', existing.id)
    .select('id, task_code, title, team_id, owner_id, is_blocked, blocker_reason')
    .single();

  if (error || !updated) {
    return { ok: false, error: safeErrorMessage(error, 'Failed to update task.') };
  }

  // Notify newly assigned owner
  if (
    patch.owner_id !== undefined &&
    updated.owner_id &&
    updated.owner_id !== existing.owner_id &&
    updated.owner_id !== ctx.memberId
  ) {
    await dispatchNotification({
      recipientMemberId: updated.owner_id,
      type: 'task_assigned',
      title: `Assigned: ${updated.task_code}`,
      body: `You were assigned "${updated.title}".`,
      entityType: 'task',
      entityId: updated.id,
      actionUrl: `/tasks/${updated.id}`,
      dedupeKey: `task_assigned:${updated.id}:${updated.owner_id}:${Date.now()}`,
    });
  }

  // Mandatory blocked notification routing -> Team Head(s) + Workspace Owner(s)
  if (!existing.is_blocked && updated.is_blocked && updated.blocker_reason) {
    await notifyTaskBlocked({
      taskId: updated.id,
      taskCode: updated.task_code,
      taskTitle: updated.title,
      teamId: updated.team_id,
      blockerReason: updated.blocker_reason,
      actorMemberId: ctx.memberId,
    });
  }

  revalidatePath('/');
  revalidatePath('/tasks');
  revalidatePath(`/tasks/${existing.id}`);
  revalidatePath('/my-tasks');
  revalidatePath('/teams');
  return { ok: true };
}

export async function addTaskCommentAction(input: unknown): Promise<ActionResult> {
  const ctx = await requireActiveMember();
  const parsed = taskCommentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid comment.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.from('task_comments').insert({
    task_id: parsed.data.taskId,
    author_id: ctx.memberId,
    body: parsed.data.body,
  });

  if (error) return { ok: false, error: safeErrorMessage(error, 'Could not post comment.') };

  await createAdminClient().from('task_activity').insert({
    task_id: parsed.data.taskId,
    actor_id: ctx.memberId,
    action: 'comment_added',
    metadata: { preview: parsed.data.body.slice(0, 80) },
  });

  revalidatePath(`/tasks/${parsed.data.taskId}`);
  return { ok: true };
}

export async function registerTaskAttachmentAction(input: {
  taskId: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}): Promise<ActionResult> {
  const ctx = await requireActiveMember();
  if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(input.mimeType)) {
    return { ok: false, error: 'Unsupported file type.' };
  }
  if (input.sizeBytes <= 0 || input.sizeBytes > MAX_ATTACHMENT_BYTES) {
    return { ok: false, error: 'File must be between 1 byte and 25 MB.' };
  }
  if (!input.storagePath.startsWith(`tasks/${input.taskId}/`) || input.storagePath.includes('..')) {
    return { ok: false, error: 'Invalid attachment path.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.from('task_attachments').insert({
    task_id: input.taskId,
    uploaded_by: ctx.memberId,
    storage_path: input.storagePath,
    file_name: input.fileName.slice(0, 255),
    mime_type: input.mimeType,
    size_bytes: input.sizeBytes,
  });

  if (error) {
    // Clean up orphaned object if metadata registration fails
    await createAdminClient().storage.from('workspace-attachments').remove([input.storagePath]);
    return { ok: false, error: safeErrorMessage(error, 'Could not record attachment.') };
  }

  await createAdminClient().from('task_activity').insert({
    task_id: input.taskId,
    actor_id: ctx.memberId,
    action: 'attachment_added',
    metadata: { file_name: input.fileName },
  });

  revalidatePath(`/tasks/${input.taskId}`);
  return { ok: true };
}

export async function deleteTaskAttachmentAction(attachmentId: string): Promise<ActionResult> {
  const ctx = await requireActiveMember();
  const supabase = await createClient();
  const { data: att } = await supabase
    .from('task_attachments')
    .select('id, task_id, storage_path, file_name')
    .eq('id', attachmentId)
    .maybeSingle();

  if (!att) return { ok: false, error: 'Attachment not found or access denied.' };

  const { error } = await supabase.from('task_attachments').delete().eq('id', attachmentId);
  if (error) return { ok: false, error: safeErrorMessage(error, 'Not authorised to delete file.') };

  const admin = createAdminClient();
  await admin.storage.from('workspace-attachments').remove([att.storage_path]);
  await admin.from('task_activity').insert({
    task_id: att.task_id,
    actor_id: ctx.memberId,
    action: 'attachment_deleted',
    metadata: { file_name: att.file_name },
  });

  revalidatePath(`/tasks/${att.task_id}`);
  return { ok: true };
}
