'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { canManageTeam, requireActionMember, requireActiveMember } from '@/lib/auth/session';
import {
  archiveEntitySchema,
  createTaskSchema,
  deleteTaskCommentSchema,
  editTaskCommentSchema,
  taskCommentSchema,
  updateTaskAdminSchema,
  updateTaskMemberSchema,
} from '@/lib/validation/schemas';
import { ALLOWED_ATTACHMENT_MIME_TYPES, MAX_ATTACHMENT_BYTES } from '@/lib/constants';
import { parseCanonicalStoragePath } from '@/lib/storage/paths';
import { dispatchNotification, notifyTaskBlocked } from '@/lib/notifications/service';
import { safeErrorMessage } from '@/lib/utils';
import { z } from 'zod';
import type { ActionResult } from '@/app/actions/auth';

const uuidParamSchema = z.string().uuid('Invalid identifier.');
const registerIntentSchema = z
  .object({
    intentId: z.string().uuid('Invalid upload session identifier.'),
  })
  .strict();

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
    .is('archived_at', null)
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
    .select('id, task_code, title, team_id, owner_id, blocker_reason, blocked_at, updated_at')
    .single();

  if (error || !created) {
    return { ok: false, error: safeErrorMessage(error, 'Unable to create task.') };
  }

  // Trigger assignment alert (deterministic per task/owner/updated_at)
  if (created.owner_id && created.owner_id !== ctx.memberId) {
    await dispatchNotification({
      recipientMemberId: created.owner_id,
      type: 'task_assigned',
      title: `Assigned: ${created.task_code}`,
      body: `You were assigned "${created.title}".`,
      entityType: 'task',
      entityId: created.id,
      actionUrl: `/tasks/${created.id}`,
      dedupeKey: `task_assigned:${created.id}:${created.owner_id}:${created.updated_at}`,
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
      blockedEventKey: created.blocked_at ?? created.updated_at,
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
    if (d.teamId !== undefined && d.teamId !== existing.team_id && !canManageTeam(ctx, d.teamId)) {
      return { ok: false, error: 'You are not authorised to move tasks into that department.' };
    }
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
    .select('id, task_code, title, team_id, owner_id, is_blocked, blocker_reason, blocked_at, updated_at')
    .maybeSingle();

  if (error || !updated) {
    return { ok: false, error: safeErrorMessage(error, 'Failed to update task.') };
  }

  // Notify newly assigned owner (deterministic per transition)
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
      dedupeKey: `task_assigned:${updated.id}:${updated.owner_id}:${updated.updated_at}`,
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
      blockedEventKey: updated.blocked_at ?? updated.updated_at,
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
  const { data: inserted, error } = await supabase
    .from('task_comments')
    .insert({
      task_id: parsed.data.taskId,
      author_id: ctx.memberId,
      body: parsed.data.body,
    })
    .select('id')
    .maybeSingle();

  if (error || !inserted) {
    return { ok: false, error: safeErrorMessage(error, 'Could not post comment.') };
  }

  await createAdminClient().from('task_activity').insert({
    task_id: parsed.data.taskId,
    actor_id: ctx.memberId,
    action: 'comment_added',
    metadata: { preview: parsed.data.body.slice(0, 80) },
  });

  revalidatePath(`/tasks/${parsed.data.taskId}`);
  return { ok: true };
}

export async function editTaskCommentAction(input: unknown): Promise<ActionResult> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = editTaskCommentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid comment update.' };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from('task_comments')
    .select('id, author_id, deleted_at')
    .eq('id', parsed.data.commentId)
    .eq('task_id', parsed.data.taskId)
    .maybeSingle();

  if (!existing || existing.deleted_at) {
    return { ok: false, error: 'Comment not found or already deleted.' };
  }
  if (existing.author_id !== auth.ctx.memberId && auth.ctx.role !== 'owner') {
    return { ok: false, error: 'You can only edit your own comments.' };
  }

  const { data: updated, error } = await supabase
    .from('task_comments')
    .update({ body: parsed.data.body, edited_at: new Date().toISOString() })
    .eq('id', parsed.data.commentId)
    .eq('task_id', parsed.data.taskId)
    .select('id')
    .maybeSingle();

  if (error || !updated) {
    return { ok: false, error: safeErrorMessage(error, 'Could not edit comment.') };
  }

  await createAdminClient().from('task_activity').insert({
    task_id: parsed.data.taskId,
    actor_id: auth.ctx.memberId,
    action: 'comment_edited',
    metadata: { comment_id: parsed.data.commentId },
  });

  revalidatePath(`/tasks/${parsed.data.taskId}`);
  return { ok: true };
}

export async function deleteTaskCommentAction(input: unknown): Promise<ActionResult> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = deleteTaskCommentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid comment reference.' };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from('task_comments')
    .select('id, author_id, deleted_at')
    .eq('id', parsed.data.commentId)
    .eq('task_id', parsed.data.taskId)
    .maybeSingle();

  if (!existing || existing.deleted_at) {
    return { ok: false, error: 'Comment not found or already deleted.' };
  }
  if (existing.author_id !== auth.ctx.memberId && auth.ctx.role !== 'owner') {
    return { ok: false, error: 'You can only delete your own comments.' };
  }

  // Soft-delete preserves immutable audit trail
  const { data: deleted, error } = await supabase
    .from('task_comments')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', parsed.data.commentId)
    .eq('task_id', parsed.data.taskId)
    .select('id')
    .maybeSingle();

  if (error || !deleted) {
    return { ok: false, error: safeErrorMessage(error, 'Could not delete comment.') };
  }

  await createAdminClient().from('task_activity').insert({
    task_id: parsed.data.taskId,
    actor_id: auth.ctx.memberId,
    action: 'comment_deleted',
    metadata: { comment_id: parsed.data.commentId },
  });

  revalidatePath(`/tasks/${parsed.data.taskId}`);
  return { ok: true };
}

export async function setTaskArchivedAction(input: unknown): Promise<ActionResult> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = archiveEntitySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid archive request.' };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from('tasks')
    .select('id, team_id')
    .eq('id', parsed.data.id)
    .maybeSingle();

  if (!existing || !canManageTeam(auth.ctx, existing.team_id)) {
    return { ok: false, error: 'Only the Workspace Owner or Team Head may archive or restore tasks.' };
  }

  const { data: updated, error } = await supabase
    .from('tasks')
    .update({
      archived_at: parsed.data.archived ? new Date().toISOString() : null,
      archived_by: parsed.data.archived ? auth.ctx.memberId : null,
    })
    .eq('id', parsed.data.id)
    .select('id')
    .maybeSingle();

  if (error || !updated) {
    return { ok: false, error: safeErrorMessage(error, 'Could not update task archive status.') };
  }

  revalidatePath('/');
  revalidatePath('/tasks');
  revalidatePath(`/tasks/${parsed.data.id}`);
  revalidatePath('/my-tasks');
  revalidatePath('/teams');
  return { ok: true };
}

export async function registerTaskAttachmentAction(
  input: unknown
): Promise<ActionResult<{ attachmentId?: string; idempotent?: boolean }>> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };
  const ctx = auth.ctx;

  const parsed = registerIntentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid upload session.' };
  }

  const admin = createAdminClient();
  const { data: intent, error: intentReadErr } = await admin
    .from('attachment_upload_intents')
    .select(
      'id, entity_type, entity_id, uploaded_by, storage_path, file_name, mime_type, size_bytes, status, expires_at, registered_attachment_id'
    )
    .eq('id', parsed.data.intentId)
    .maybeSingle();

  if (intentReadErr || !intent) {
    return { ok: false, error: 'Upload session not found.' };
  }

  // Strictly bind registration to the authenticated member who created the upload intent
  if (intent.uploaded_by !== ctx.memberId || intent.entity_type !== 'task') {
    return { ok: false, error: 'Not authorised to register this upload.' };
  }

  // Idempotent retry handling — never deletes existing Storage objects
  if (intent.status === 'registered') {
    return {
      ok: true,
      data: {
        attachmentId: intent.registered_attachment_id ?? undefined,
        idempotent: true,
      },
    };
  }

  if (intent.status !== 'pending' || new Date(intent.expires_at).getTime() <= Date.now()) {
    return { ok: false, error: 'Upload session expired or is no longer active. Please re-upload.' };
  }

  if (
    !ALLOWED_ATTACHMENT_MIME_TYPES.has(intent.mime_type) ||
    intent.size_bytes <= 0 ||
    intent.size_bytes > MAX_ATTACHMENT_BYTES
  ) {
    return { ok: false, error: 'Invalid attachment metadata.' };
  }

  const parsedPath = parseCanonicalStoragePath(intent.storage_path);
  if (!parsedPath || parsedPath.folder !== 'tasks' || parsedPath.entityId !== intent.entity_id.toLowerCase()) {
    return { ok: false, error: 'Upload session path is invalid.' };
  }

  // Re-verify caller still holds write permission to the target task via user-scoped RLS
  const supabase = await createClient();
  const { data: task } = await supabase
    .from('tasks')
    .select('id, team_id, owner_id')
    .eq('id', intent.entity_id)
    .maybeSingle();

  const canWriteTask = Boolean(
    task &&
      (ctx.role === 'owner' ||
        ctx.headTeamIds.includes(task.team_id) ||
        task.owner_id === ctx.memberId)
  );
  if (!canWriteTask) {
    return { ok: false, error: 'You are no longer authorised to attach files to this task.' };
  }

  // Verify the uploaded object actually exists in private Storage before recording metadata
  const prefix = `${parsedPath.folder}/${parsedPath.entityId}`;
  const { data: listed, error: listErr } = await admin.storage
    .from('workspace-attachments')
    .list(prefix, { limit: 10, search: parsedPath.objectName });

  const uploadedObj = listed?.find((item) => item.name === parsedPath.objectName);
  if (listErr || !uploadedObj) {
    return { ok: false, error: 'Uploaded file was not found in storage. Please try again.' };
  }

  // Record metadata strictly from the trusted server-side intent (NEVER client-supplied paths)
  const { data: created, error: insertErr } = await supabase
    .from('task_attachments')
    .insert({
      task_id: intent.entity_id,
      uploaded_by: ctx.memberId,
      storage_path: intent.storage_path,
      file_name: intent.file_name,
      mime_type: intent.mime_type,
      size_bytes: intent.size_bytes,
    })
    .select('id')
    .maybeSingle();

  if (insertErr || !created) {
    // Handle concurrent duplicate registration cleanly if already inserted
    if (insertErr?.code === '23505') {
      const { data: existingAtt } = await admin
        .from('task_attachments')
        .select('id')
        .eq('storage_path', intent.storage_path)
        .maybeSingle();
      if (existingAtt) {
        await admin
          .from('attachment_upload_intents')
          .update({ status: 'registered', registered_attachment_id: existingAtt.id })
          .eq('id', intent.id);
        return { ok: true, data: { attachmentId: existingAtt.id, idempotent: true } };
      }
    }
    // IMPORTANT (TD-01): NEVER delete a Storage object on a failed DB insert!
    // Mark only this owned pending intent as failed for deferred server-side reconciliation.
    await admin
      .from('attachment_upload_intents')
      .update({ status: 'failed' })
      .eq('id', intent.id)
      .eq('uploaded_by', ctx.memberId)
      .eq('status', 'pending');
    return { ok: false, error: safeErrorMessage(insertErr, 'Could not record attachment.') };
  }

  await admin
    .from('attachment_upload_intents')
    .update({ status: 'registered', registered_attachment_id: created.id })
    .eq('id', intent.id)
    .eq('uploaded_by', ctx.memberId);

  await admin.from('task_activity').insert({
    task_id: intent.entity_id,
    actor_id: ctx.memberId,
    action: 'attachment_added',
    metadata: { file_name: intent.file_name },
  });

  revalidatePath(`/tasks/${intent.entity_id}`);
  return { ok: true, data: { attachmentId: created.id } };
}

export async function deleteTaskAttachmentAction(attachmentId: string): Promise<ActionResult> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };
  const ctx = auth.ctx;

  const parsedId = uuidParamSchema.safeParse(attachmentId);
  if (!parsedId.success) {
    return { ok: false, error: 'Invalid attachment identifier.' };
  }

  const supabase = await createClient();
  // IMPORTANT (TD-02): Perform RLS-enforced DELETE ... RETURNING first.
  // PostgREST returns error=null with data=null when RLS blocks a delete (0 rows).
  const { data: deleted, error } = await supabase
    .from('task_attachments')
    .delete()
    .eq('id', parsedId.data)
    .select('id, task_id, storage_path, file_name')
    .maybeSingle();

  if (error) {
    return { ok: false, error: safeErrorMessage(error, 'Not authorised to delete file.') };
  }
  if (!deleted) {
    return { ok: false, error: 'Attachment not found or not authorised to delete.' };
  }

  const admin = createAdminClient();
  const { error: rmErr } = await admin.storage
    .from('workspace-attachments')
    .remove([deleted.storage_path]);
  if (rmErr) {
    console.error('[attachments] Storage removal failed after DB delete:', deleted.id, rmErr.message);
  }

  await admin.from('task_activity').insert({
    task_id: deleted.task_id,
    actor_id: ctx.memberId,
    action: 'attachment_deleted',
    metadata: { file_name: deleted.file_name },
  });

  revalidatePath(`/tasks/${deleted.task_id}`);
  return { ok: true };
}
