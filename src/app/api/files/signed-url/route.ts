import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getActiveMemberContext } from '@/lib/auth/session';
import { ALLOWED_ATTACHMENT_MIME_TYPES, MAX_ATTACHMENT_BYTES } from '@/lib/constants';
import {
  buildCanonicalStoragePath,
  parseCanonicalStoragePath,
  type StorageEntityFolder,
} from '@/lib/storage/paths';

const BUCKET = 'workspace-attachments';
const SIGNED_URL_TTL_SECONDS = 60;
const INTENT_TTL_MS = 15 * 60 * 1000; // 15 minutes

const uploadRequestSchema = z
  .object({
    mode: z.literal('upload'),
    entityType: z.enum(['task', 'announcement', 'content']),
    entityId: z.string().uuid(),
    fileName: z.string().min(1).max(255),
    mimeType: z.string().min(1).max(160),
    sizeBytes: z.number().int().positive().max(MAX_ATTACHMENT_BYTES),
  })
  .strict();

const downloadRequestSchema = z.discriminatedUnion('entityType', [
  z
    .object({
      mode: z.literal('download'),
      entityType: z.literal('task'),
      attachmentId: z.string().uuid(),
    })
    .strict(),
  z
    .object({
      mode: z.literal('download'),
      entityType: z.enum(['announcement', 'content']),
      entityId: z.string().uuid(),
    })
    .strict(),
]);

/**
 * Issues strictly short-lived (60s) signed Storage URLs ONLY after authenticating
 * the caller and verifying access via user-scoped RLS.
 *
 * - Upload mode creates a server-owned `attachment_upload_intents` record bound to
 *   the caller, target entity, canonical path, MIME type, and size.
 * - Download mode resolves attachment IDs / entity IDs against registered DB records
 *   (legacy arbitrary `storagePath` input is completely disabled).
 */
export async function POST(request: Request) {
  const ctx = await getActiveMemberContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }

  const mode = (body as { mode?: unknown })?.mode;
  const userSupabase = await createClient();
  const admin = createAdminClient();

  if (mode === 'upload') {
    const parsed = uploadRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid upload request.' },
        { status: 400 }
      );
    }

    const { entityType, entityId, fileName, mimeType, sizeBytes } = parsed.data;

    if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: 'File type not permitted. SVG, HTML, and executable files are blocked.' },
        { status: 400 }
      );
    }

    if (sizeBytes > MAX_ATTACHMENT_BYTES) {
      return NextResponse.json({ error: 'File exceeds the 25 MB limit.' }, { status: 400 });
    }

    // Prove write access using user-scoped RLS (aligned strictly with DB policies)
    let allowed = false;
    if (entityType === 'task') {
      const { data: task } = await userSupabase
        .from('tasks')
        .select('id, team_id, owner_id')
        .eq('id', entityId)
        .maybeSingle();
      if (task) {
        allowed =
          ctx.role === 'owner' ||
          ctx.headTeamIds.includes(task.team_id) ||
          task.owner_id === ctx.memberId;
      }
    } else if (entityType === 'announcement') {
      const { data: ann } = await userSupabase
        .from('announcements')
        .select('id, scope, team_id')
        .eq('id', entityId)
        .maybeSingle();
      if (ann) {
        allowed =
          ctx.role === 'owner' ||
          (ann.scope === 'team' && Boolean(ann.team_id && ctx.headTeamIds.includes(ann.team_id)));
      }
    } else if (entityType === 'content') {
      const { data: item } = await userSupabase
        .from('content_items')
        .select('id, assignee_id, created_by')
        .eq('id', entityId)
        .maybeSingle();
      if (item) {
        allowed =
          ctx.role === 'owner' ||
          ctx.isMarketingHead ||
          (ctx.isMarketingMember &&
            (item.assignee_id === ctx.memberId || item.created_by === ctx.memberId)) ||
          item.assignee_id === ctx.memberId;
      }
    }

    if (!allowed) {
      return NextResponse.json({ error: 'Not authorised to upload to this item.' }, { status: 403 });
    }

    const folder: StorageEntityFolder =
      entityType === 'task' ? 'tasks' : entityType === 'announcement' ? 'announcements' : 'content';
    const intentId = crypto.randomUUID();
    const { storagePath, cleanName } = buildCanonicalStoragePath({
      folder,
      entityId,
      intentId,
      fileName,
    });
    const expiresAt = new Date(Date.now() + INTENT_TTL_MS).toISOString();

    const { error: intentErr } = await admin.from('attachment_upload_intents').insert({
      id: intentId,
      entity_type: entityType,
      entity_id: entityId,
      uploaded_by: ctx.memberId,
      storage_path: storagePath,
      file_name: cleanName,
      mime_type: mimeType,
      size_bytes: sizeBytes,
      status: 'pending',
      expires_at: expiresAt,
    });

    if (intentErr) {
      return NextResponse.json({ error: 'Unable to initialise file upload.' }, { status: 500 });
    }

    const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(storagePath);

    if (error || !data) {
      await admin
        .from('attachment_upload_intents')
        .update({ status: 'failed' })
        .eq('id', intentId);
      return NextResponse.json({ error: 'Unable to prepare file upload.' }, { status: 500 });
    }

    return NextResponse.json({
      intentId,
      signedUrl: data.signedUrl,
      token: data.token,
      cleanName,
    });
  }

  if (mode === 'download') {
    const parsed = downloadRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            'Invalid download request. Provide an attachment or entity identifier.',
        },
        { status: 400 }
      );
    }

    let resolvedPath: string | null = null;

    if (parsed.data.entityType === 'task') {
      const { data: att } = await userSupabase
        .from('task_attachments')
        .select('id, storage_path')
        .eq('id', parsed.data.attachmentId)
        .maybeSingle();
      resolvedPath = att?.storage_path ?? null;
    } else if (parsed.data.entityType === 'announcement') {
      const { data: ann } = await userSupabase
        .from('announcements')
        .select('id, attachment_path')
        .eq('id', parsed.data.entityId)
        .maybeSingle();
      resolvedPath = ann?.attachment_path ?? null;
    } else {
      const { data: item } = await userSupabase
        .from('content_items')
        .select('id, attachment_path')
        .eq('id', parsed.data.entityId)
        .maybeSingle();
      resolvedPath = item?.attachment_path ?? null;
    }

    if (!resolvedPath) {
      return NextResponse.json({ error: 'Attachment not found or access denied.' }, { status: 403 });
    }

    if (!parseCanonicalStoragePath(resolvedPath)) {
      return NextResponse.json({ error: 'Stored attachment path is invalid.' }, { status: 400 });
    }

    const { data, error } = await admin.storage
      .from(BUCKET)
      .createSignedUrl(resolvedPath, SIGNED_URL_TTL_SECONDS);

    if (error || !data) {
      return NextResponse.json({ error: 'Unable to generate download link.' }, { status: 500 });
    }

    return NextResponse.json({
      signedUrl: data.signedUrl,
      expiresIn: SIGNED_URL_TTL_SECONDS,
    });
  }

  return NextResponse.json({ error: 'Invalid file request mode.' }, { status: 400 });
}
