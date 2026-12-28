import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

export interface AuditEntry {
  actorId: string | null;
  actorUserId: string | null;
  action: string;
  targetTable: string;
  targetId?: string | null;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
}

export async function recordAuditLog(entry: AuditEntry): Promise<void> {
  try {
    const admin = createAdminClient();
    const { error } = await admin.from('audit_logs').insert({
      actor_id: entry.actorId,
      actor_user_id: entry.actorUserId,
      action: entry.action,
      target_table: entry.targetTable,
      target_id: entry.targetId ?? null,
      before_data: entry.beforeData ?? null,
      after_data: entry.afterData ?? null,
    });
    if (error) {
      console.error('[audit] Failed to record audit log:', error.message);
    }
  } catch (err) {
    console.error('[audit] Audit logging error:', err instanceof Error ? err.message : err);
  }
}
