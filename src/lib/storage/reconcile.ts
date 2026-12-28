import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

const BUCKET = 'workspace-attachments';

/**
 * Server-only idempotent reconciliation helper for expired pending/failed upload intents.
 * Never exposed directly to users. Guarantees that objects referenced by registered
 * `task_attachments`, `announcements`, or `content_items` rows are NEVER deleted.
 */
export async function cleanupExpiredUploadIntents(limit = 50): Promise<{
  scanned: number;
  cleaned: number;
  skippedReferenced: number;
  failed: number;
}> {
  const admin = createAdminClient();
  const nowIso = new Date().toISOString();

  const { data: intents, error } = await admin
    .from('attachment_upload_intents')
    .select('id, entity_type, storage_path')
    .in('status', ['pending', 'failed'])
    .lt('expires_at', nowIso)
    .order('expires_at', { ascending: true })
    .limit(limit);

  if (error || !intents?.length) {
    return { scanned: 0, cleaned: 0, skippedReferenced: 0, failed: error ? 1 : 0 };
  }

  let cleaned = 0;
  let skippedReferenced = 0;
  let failed = 0;

  for (const intent of intents) {
    const [{ data: taskRef }, { data: annRef }, { data: contentRef }] = await Promise.all([
      admin
        .from('task_attachments')
        .select('id')
        .eq('storage_path', intent.storage_path)
        .maybeSingle(),
      admin
        .from('announcements')
        .select('id')
        .eq('attachment_path', intent.storage_path)
        .maybeSingle(),
      admin
        .from('content_items')
        .select('id')
        .eq('attachment_path', intent.storage_path)
        .maybeSingle(),
    ]);

    if (taskRef || annRef || contentRef) {
      await admin
        .from('attachment_upload_intents')
        .update({ status: 'registered' })
        .eq('id', intent.id)
        .in('status', ['pending', 'failed']);
      skippedReferenced += 1;
      continue;
    }

    const { error: rmErr } = await admin.storage.from(BUCKET).remove([intent.storage_path]);
    if (rmErr) {
      console.error('[storage-reconcile] Failed removing orphan object:', intent.id, rmErr.message);
      failed += 1;
      continue;
    }

    await admin
      .from('attachment_upload_intents')
      .update({ status: 'cleaned' })
      .eq('id', intent.id)
      .in('status', ['pending', 'failed']);
    cleaned += 1;
  }

  return { scanned: intents.length, cleaned, skippedReferenced, failed };
}
