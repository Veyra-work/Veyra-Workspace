import 'server-only';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import type { AuthenticatedMemberContext, ProfileRow, WorkspaceRole } from '@/types/database';

/**
 * Resolves the currently authenticated active VEYRA Workspace member per request.
 * Returns null if unauthenticated, Supabase unconfigured, or member is suspended/removed.
 */
export const getActiveMemberContext = cache(
  async (): Promise<AuthenticatedMemberContext | null> => {
    if (!isSupabaseConfigured()) return null;

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) return null;

    const { data: member } = await supabase
      .from('workspace_members')
      .select('id, user_id, role, status')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!member || member.status !== 'active') return null;

    const [{ data: profile }, { data: memberships }, { data: settings }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase
        .from('team_members')
        .select('team_id, is_head, teams!inner(slug)')
        .eq('member_id', member.id),
      supabase
        .from('workspace_settings')
        .select('workspace_name, timezone')
        .eq('id', 1)
        .maybeSingle(),
    ]);

    if (!profile) return null;

    const typedRows = (memberships ?? []) as unknown as Array<{
      team_id: string;
      is_head: boolean;
      teams: { slug: string } | { slug: string }[];
    }>;

    const teamIds: string[] = [];
    const headTeamIds: string[] = [];
    let isMarketingMember = false;
    let isMarketingHead = false;

    for (const row of typedRows) {
      teamIds.push(row.team_id);
      if (row.is_head) headTeamIds.push(row.team_id);
      const slug = Array.isArray(row.teams) ? row.teams[0]?.slug : row.teams?.slug;
      if (slug === 'marketing') {
        isMarketingMember = true;
        if (row.is_head) isMarketingHead = true;
      }
    }

    return {
      userId: user.id,
      memberId: member.id,
      role: member.role as WorkspaceRole,
      status: member.status,
      profile: profile as ProfileRow,
      teamIds,
      headTeamIds,
      timezone: settings?.timezone ?? 'Asia/Kolkata',
      workspaceName: settings?.workspace_name ?? 'VEYRA Workspace',
      isMarketingMember,
      isMarketingHead,
    };
  }
);

export async function requireActiveMember(): Promise<AuthenticatedMemberContext> {
  const ctx = await getActiveMemberContext();
  if (!ctx) {
    redirect('/login');
  }
  return ctx;
}

export async function requireWorkspaceOwner(): Promise<AuthenticatedMemberContext> {
  const ctx = await requireActiveMember();
  if (ctx.role !== 'owner') {
    throw new Error('Only the Workspace Owner can perform this action.');
  }
  return ctx;
}

/**
 * Structured auth guard for Server Actions wrapped in try/catch blocks.
 * Avoids throwing Next.js redirect sentinels that try/catch could turn into error messages.
 */
export async function requireActionMember(): Promise<
  | { ok: true; ctx: AuthenticatedMemberContext }
  | { ok: false; error: string }
> {
  const ctx = await getActiveMemberContext();
  if (!ctx) {
    return { ok: false, error: 'Authentication required. Please sign in again.' };
  }
  return { ok: true, ctx };
}

export async function requireActionOwner(): Promise<
  | { ok: true; ctx: AuthenticatedMemberContext }
  | { ok: false; error: string }
> {
  const auth = await requireActionMember();
  if (!auth.ok) return auth;
  if (auth.ctx.role !== 'owner') {
    return { ok: false, error: 'Only the Workspace Owner can perform this action.' };
  }
  return auth;
}

export function canManageTeam(ctx: AuthenticatedMemberContext, teamId: string): boolean {
  return ctx.role === 'owner' || (ctx.role === 'team_head' && ctx.headTeamIds.includes(teamId));
}

export function canManageContent(ctx: AuthenticatedMemberContext): boolean {
  return ctx.role === 'owner' || ctx.isMarketingMember;
}

export function canManageContentAccounts(ctx: AuthenticatedMemberContext): boolean {
  return ctx.role === 'owner' || ctx.isMarketingHead;
}
