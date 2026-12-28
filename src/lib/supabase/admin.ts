import 'server-only';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { getServerEnv } from '@/lib/env';

/**
 * Privileged Supabase service-role client.
 * Strictly server-only — Next.js fails the build if any Client Component imports this.
 * Permitted ONLY for: owner bootstrap, invitation creation/acceptance, member suspension,
 * cron reminder dispatching, audit logging, and post-authorisation signed storage operations.
 */
export function createAdminClient() {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Supabase admin credentials are not configured in server environment.');
  }

  return createSupabaseClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
