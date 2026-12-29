'use server';

import crypto from 'node:crypto';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getServerEnv, isSupabaseConfigured } from '@/lib/env';
import { inviteAcceptSchema, loginSchema, magicLinkSchema, resetPasswordSchema } from '@/lib/validation/schemas';
import { recordAuditLog } from '@/lib/audit';

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function signInWithPasswordAction(input: unknown): Promise<ActionResult<{ redirectTo: string }>> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error: 'Workspace backend is not configured yet. Add Supabase credentials to .env.local.',
    };
  }

  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid credentials.' };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email.toLowerCase(),
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return { ok: false, error: 'Invalid email or password.' };
  }

  // Enforce active workspace membership immediately on sign-in
  const { data: member } = await supabase
    .from('workspace_members')
    .select('status')
    .eq('user_id', data.user.id)
    .maybeSingle();

  if (!member || member.status !== 'active') {
    await supabase.auth.signOut();
    return {
      ok: false,
      error: 'Your workspace access is inactive or has been revoked. Contact the Workspace Owner.',
    };
  }

  return { ok: true, data: { redirectTo: '/' } };
}

export async function sendMagicLinkAction(
  input: unknown
): Promise<ActionResult<{ emailDeliveryConfigured: boolean }>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Workspace backend is not configured yet.' };
  }

  const parsed = magicLinkSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Enter a valid email.' };
  }

  const env = getServerEnv();
  const emailDeliveryConfigured =
    env.APP_EMAIL_MODE === 'production' && Boolean(env.RESEND_API_KEY && env.RESEND_FROM_EMAIL);

  if (!emailDeliveryConfigured) {
    // Be completely honest under PD-02: never pretend an email was dispatched when email is disabled
    return {
      ok: true,
      data: { emailDeliveryConfigured: false },
    };
  }

  // Always return a calm generic message to prevent member email enumeration
  const supabase = await createClient();
  const appUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');

  await supabase.auth.signInWithOtp({
    email: parsed.data.email.toLowerCase(),
    options: {
      shouldCreateUser: false, // CRITICAL: NEVER allow public registration!
      emailRedirectTo: `${appUrl}/api/auth/callback`,
    },
  });

  return { ok: true, data: { emailDeliveryConfigured: true } };
}

export async function updateOwnPasswordAction(input: unknown): Promise<ActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Workspace backend is not configured yet.' };
  }

  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid password.' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: 'Recovery session expired. Ask the Workspace Owner for a new link.' };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return { ok: false, error: 'Unable to update password. Please try again.' };
  }
  return { ok: true };
}

export async function signOutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect('/login');
}

export async function inspectInvitationToken(rawToken: string): Promise<
  | { state: 'unconfigured' }
  | { state: 'invalid' }
  | { state: 'expired' }
  | { state: 'revoked' }
  | { state: 'accepted' }
  | { state: 'valid'; email: string; role: string; expiresAt: string; teamNames: string[] }
> {
  if (!isSupabaseConfigured()) return { state: 'unconfigured' };
  if (!rawToken || rawToken.length < 20) return { state: 'invalid' };

  const admin = createAdminClient();
  const tokenHash = hashToken(rawToken);

  const { data: invite } = await admin
    .from('invitations')
    .select('id, email, role, initial_team_ids, expires_at, accepted_at, revoked_at')
    .eq('token_hash', tokenHash)
    .maybeSingle();

  if (!invite) return { state: 'invalid' };
  if (invite.revoked_at) return { state: 'revoked' };
  if (invite.accepted_at) return { state: 'accepted' };
  if (new Date(invite.expires_at).getTime() <= Date.now()) return { state: 'expired' };

  let teamNames: string[] = [];
  if (invite.initial_team_ids?.length) {
    const { data: teams } = await admin
      .from('teams')
      .select('name')
      .in('id', invite.initial_team_ids);
    teamNames = (teams ?? []).map((t) => t.name);
  }

  return {
    state: 'valid',
    email: invite.email,
    role: invite.role,
    expiresAt: invite.expires_at,
    teamNames,
  };
}

export async function acceptInvitationAction(
  input: unknown
): Promise<ActionResult<{ signedIn: boolean }>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Workspace backend is not configured yet.' };
  }

  const parsed = inviteAcceptSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid invitation details.' };
  }

  const admin = createAdminClient();
  const tokenHash = hashToken(parsed.data.token);

  const { data: invite } = await admin
    .from('invitations')
    .select('*')
    .eq('token_hash', tokenHash)
    .maybeSingle();

  if (!invite) return { ok: false, error: 'This invitation link is invalid.' };
  if (invite.revoked_at) return { ok: false, error: 'This invitation has been revoked.' };
  if (invite.accepted_at) return { ok: false, error: 'This invitation has already been used.' };
  if (new Date(invite.expires_at).getTime() <= Date.now()) {
    return { ok: false, error: 'This invitation has expired. Ask the Workspace Owner for a new invite.' };
  }

  const email = invite.email.toLowerCase();

  // Atomically claim the single-use invitation BEFORE creating auth user to prevent race reuse
  const { data: claimed, error: claimErr } = await admin
    .from('invitations')
    .update({ accepted_at: new Date().toISOString() })
    .eq('id', invite.id)
    .is('accepted_at', null)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .select('id')
    .maybeSingle();

  if (claimErr || !claimed) {
    return { ok: false, error: 'This invitation has already been used, revoked, or expired.' };
  }

  const releaseClaim = async () => {
    await admin
      .from('invitations')
      .update({ accepted_at: null, accepted_user_id: null })
      .eq('id', invite.id);
  };

  // Create Auth user with verified email (public signup remains disabled globally)
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: { full_name: parsed.data.fullName },
  });

  if (createErr || !created.user) {
    await releaseClaim();
    return {
      ok: false,
      error: createErr?.message.includes('already')
        ? 'An account already exists for this email. Try signing in or contact the Workspace Owner.'
        : 'Unable to complete invitation right now. Please try again.',
    };
  }

  const userId = created.user.id;

  const { error: profileErr } = await admin.from('profiles').insert({
    id: userId,
    full_name: parsed.data.fullName,
    display_name: parsed.data.fullName.split(/\s+/)[0] ?? parsed.data.fullName,
    email,
    title: parsed.data.title || null,
  });

  if (profileErr) {
    await admin.auth.admin.deleteUser(userId);
    await releaseClaim();
    return { ok: false, error: 'Could not initialise member profile.' };
  }

  const { data: member, error: memberErr } = await admin
    .from('workspace_members')
    .insert({
      user_id: userId,
      role: invite.role,
      status: 'active',
    })
    .select('id')
    .single();

  if (memberErr || !member) {
    await admin.auth.admin.deleteUser(userId);
    await releaseClaim();
    return { ok: false, error: 'Could not activate workspace membership.' };
  }

  const headSet = new Set<string>(invite.initial_head_team_ids ?? []);
  const teamIds = new Set<string>([...(invite.initial_team_ids ?? []), ...headSet]);

  if (teamIds.size > 0) {
    const { error: teamErr } = await admin.from('team_members').insert(
      Array.from(teamIds).map((teamId) => ({
        team_id: teamId,
        member_id: member.id,
        is_head: headSet.has(teamId) && invite.role !== 'member',
        added_by: invite.invited_by,
      }))
    );
    if (teamErr) {
      await admin.auth.admin.deleteUser(userId);
      await releaseClaim();
      return { ok: false, error: 'Could not assign initial department membership.' };
    }
  }

  const { error: linkErr } = await admin
    .from('invitations')
    .update({ accepted_user_id: userId })
    .eq('id', invite.id);

  if (linkErr) {
    await admin.auth.admin.deleteUser(userId);
    await releaseClaim();
    return { ok: false, error: 'Could not finalise invitation record.' };
  }

  await recordAuditLog({
    actorId: member.id,
    actorUserId: userId,
    action: 'invitation.accepted',
    targetTable: 'invitations',
    targetId: invite.id,
    afterData: { email, role: invite.role },
  });

  // Sign user directly into session; report clearly if manual sign-in is needed
  let signedIn = false;
  try {
    const supabase = await createClient();
    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email,
      password: parsed.data.password,
    });
    signedIn = !signInErr;
  } catch {
    signedIn = false;
  }

  return { ok: true, data: { signedIn } };
}
