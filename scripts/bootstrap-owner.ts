/**
 * VEYRA Workspace — Secure One-Time Initial Workspace Owner Bootstrap
 *
 * Usage:
 *   1. Disable public sign-ups in Supabase Auth Dashboard (`enable_signup = false`).
 *   2. Ensure .env.local contains NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
 *      and NEXT_PUBLIC_APP_URL (never commit .env.local).
 *   3. Run:
 *        node --env-file=.env.local --experimental-strip-types scripts/bootstrap-owner.ts --email="owner@yourdomain.com" --name="Your Name"
 *
 * Safety:
 *   - Idempotent: aborts cleanly if an active Workspace Owner already exists.
 *   - Never prints secrets or stores hardcoded credentials.
 *   - Sends a secure password-setup/recovery link instead of taking plaintext passwords on CLI args.
 */
import { createClient } from '@supabase/supabase-js';

function readArg(flag: string): string | undefined {
  const prefix = `--${flag}=`;
  const hit = process.argv.find((arg) => arg.startsWith(prefix));
  return hit ? hit.slice(prefix.length).trim() : undefined;
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  if (!url || !serviceKey) {
    console.error('Error: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.');
    process.exit(1);
  }

  const email = readArg('email')?.toLowerCase();
  const fullName = readArg('name');

  if (!email || !email.includes('@')) {
    console.error('Error: Pass --email="owner@domain.com"');
    process.exit(1);
  }
  if (!fullName || fullName.length < 2) {
    console.error('Error: Pass --name="Full Name"');
    process.exit(1);
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Refuse if an active owner already exists
  const { data: existingOwners, error: ownerCheckErr } = await admin
    .from('workspace_members')
    .select('id, role, status')
    .eq('role', 'owner')
    .eq('status', 'active')
    .limit(1);

  if (ownerCheckErr) {
    console.error('Error checking existing owners:', ownerCheckErr.message);
    process.exit(1);
  }
  if (existingOwners && existingOwners.length > 0) {
    console.log('Bootstrap aborted safely: an active Workspace Owner already exists.');
    return;
  }

  // Find or create Auth user
  const { data: listData, error: listErr } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listErr) {
    console.error('Error listing auth users:', listErr.message);
    process.exit(1);
  }

  let userId = listData.users.find((u) => u.email?.toLowerCase() === email)?.id;

  if (!userId) {
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (createErr || !created.user) {
      console.error('Error creating owner auth user:', createErr?.message ?? 'Unknown error');
      process.exit(1);
    }
    userId = created.user.id;
  }

  const { error: profileErr } = await admin.from('profiles').upsert(
    {
      id: userId,
      full_name: fullName,
      display_name: fullName.split(/\s+/)[0] ?? fullName,
      email,
    },
    { onConflict: 'id' }
  );
  if (profileErr) {
    console.error('Error upserting owner profile:', profileErr.message);
    process.exit(1);
  }

  const { data: member, error: memberErr } = await admin
    .from('workspace_members')
    .upsert(
      {
        user_id: userId,
        role: 'owner',
        status: 'active',
        suspended_at: null,
        removed_at: null,
      },
      { onConflict: 'user_id' }
    )
    .select('id')
    .single();

  if (memberErr || !member) {
    console.error('Error creating owner workspace membership:', memberErr?.message);
    process.exit(1);
  }

  await admin.from('audit_logs').insert({
    actor_id: member.id,
    actor_user_id: userId,
    action: 'workspace.owner_bootstrapped',
    target_table: 'workspace_members',
    target_id: member.id,
    after_data: { email, role: 'owner' },
  });

  // Generate recovery/setup link without exposing password on CLI
  const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
    type: 'recovery',
    email,
    options: {
      redirectTo: `${appUrl.replace(/\/$/, '')}/api/auth/callback?next=/forgot-password%3Fmode%3Dreset`,
    },
  });

  if (linkErr) {
    console.warn('Owner created, but recovery link generation failed:', linkErr.message);
  } else if (linkData?.properties?.hashed_token) {
    const setupUrl = `${appUrl.replace(/\/$/, '')}/api/auth/callback?token_hash=${encodeURIComponent(
      linkData.properties.hashed_token
    )}&type=recovery&next=${encodeURIComponent('/forgot-password?mode=reset')}`;
    console.log('Initial Workspace Owner provisioned.');
    console.log('Open this one-time link to set your password and sign in:');
    console.log(setupUrl);
  } else {
    console.log('Initial Workspace Owner provisioned.');
  }
}

main().catch((err) => {
  console.error('Bootstrap failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
