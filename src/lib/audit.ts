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

const SENSITIVE_KEY_PATTERN = /(password|secret|token|hash|apikey|api_key|service_role|authorization|cookie|credential)/i;

/**
 * Recursively redacts sensitive credential/token fields before persisting audit records.
 */
export function redactAuditData(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map((item) => redactAuditData(item));
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactAuditData(v);
      }
    }
    return out;
  }
  return value;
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
      before_data: entry.beforeData ? (redactAuditData(entry.beforeData) as Record<string, unknown>) : null,
      after_data: entry.afterData ? (redactAuditData(entry.afterData) as Record<string, unknown>) : null,
    });
    if (error) {
      console.error('[audit] Failed to record audit log:', error.message);
    }
  } catch (err) {
    console.error('[audit] Audit logging error:', err instanceof Error ? err.message : err);
  }
}
