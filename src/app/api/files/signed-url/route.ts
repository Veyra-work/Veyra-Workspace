import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getActiveMemberContext } from '@/lib/auth/session';
import { ALLOWED_ATTACHMENT_MIME_TYPES, MAX_ATTACHMENT_BYTES } from '@/lib/constants';
import { sanitizeFileName } from '@/lib/utils';

const BUCKET = 'workspace-attachments';
const SIGNED_URL_TTL_SECONDS = 60;

const uploadRequestSchema = z.object({
  mode: z.literal('upload'),
  entityType: z.enum(['task', 'announcement', 'content']),
  entityId: z.string().uuid(),
  fileName: z.string().min(1).max(255),
  mimeType: z.string().min(1).max(160),
  sizeBytes: z.number().int().positive().max(MAX_ATTACHMENT_BYTES),
});

const downloadRequestSchema = z.object({
  mode: z.literal('download'),
  storagePath: z.string().min(5).max(500),
});

const requestSchema = z.discriminatedUnion('mode', [uploadRequestSchema, downloadRequestSchema]);

function parseStorageEntity(storagePath: string): {
  folder: 'tasks' | 'announcements' | 'content';
  entityId: string;
} | null {
  const parts = storagePath.split('/');
  if (parts.length < 3) return null;
  const [folder, entityId] = parts;
  if (folder !== 'tasks' && folder !== 'announcements' && folder !== 'content') return null;
  if (!entityId || !/^[0-9a-fA-F-]{36}$/.test(entityId)) return null;
  return { folder, entityId };
}

/**
 * Issues strictly short-lived (60s) signed Storage upload/download URLs ONLY after
 * authenticating the caller and proving access to the parent record via user-scoped RLS.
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

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid file request.' },
      { status: 400 }
    );
  }

  const userSupabase = await createClient();
  const admin = createAdminClient();

  if (parsed.data.mode === 'upload') {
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

    // Prove write access using user-scoped RLS (never bypassing with service role!)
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
        .select('id, assignee_id')
        .eq('id', entityId)
        .maybeSingle();
      if (item) {
        allowed =
          ctx.role === 'owner' || ctx.isMarketingMember || item.assignee_id === ctx.memberId;
      }
    }

    if (!allowed) {
      return NextResponse.json({ error: 'Not authorised to upload to this item.' }, { status: 403 });
    }

    const folder =
      entityType === 'task' ? 'tasks' : entityType === 'announcement' ? 'announcements' : 'content';
    const cleanName = sanitizeFileName(fileName);
    const storagePath = `${folder}/${entityId}/${crypto.randomUUID()}-${cleanName}`;

    const { data, error } = await admin.storage
      .from(BUCKET)
      .createSignedUploadUrl(storagePath);

    if (error || !data) {
      return NextResponse.json({ error: 'Unable to prepare file upload.' }, { status: 500 });
    }

    return NextResponse.json({
      signedUrl: data.signedUrl,
      token: data.token,
      storagePath,
      cleanName,
    });
  }

  // Download mode — verify read access via user-scoped RLS first!
  const target = parseStorageEntity(parsed.data.storagePath);
  if (!target) {
    return NextResponse.json({ error: 'Invalid storage path.' }, { status: 400 });
  }

  let canRead = false;
  if (target.folder === 'tasks') {
    const { data } = await userSupabase
      .from('tasks')
      .select('id')
      .eq('id', target.entityId)
      .maybeSingle();
    canRead = Boolean(data);
  } else if (target.folder === 'announcements') {
    const { data } = await userSupabase
      .from('announcements')
      .select('id')
      .eq('id', target.entityId)
      .maybeSingle();
    canRead = Boolean(data);
  } else {
    const { data } = await userSupabase
      .from('content_items')
      .select('id')
      .eq('id', target.entityId)
      .maybeSingle();
    canRead = Boolean(data);
  }

  if (!canRead) {
    return NextResponse.json({ error: 'Access denied to this attachment.' }, { status: 403 });
  }

  const { data, error } = await admin.storage
    .from(BUCKET)
    .createSignedUrl(parsed.data.storagePath, SIGNED_URL_TTL_SECONDS);

  if (error || !data) {
    return NextResponse.json({ error: 'Unable to generate download link.' }, { status: 500 });
  }

  return NextResponse.json({
    signedUrl: data.signedUrl,
    expiresIn: SIGNED_URL_TTL_SECONDS,
  });
}
