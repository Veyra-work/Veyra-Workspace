import React from 'react';
import { requireActiveMember } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import {
  fetchAllMembersForOwner,
  fetchAuthorizedTeams,
  fetchMemberDirectory,
} from '@/lib/data/workspace-queries';
import { getServerEnv } from '@/lib/env';
import { SettingsClient } from '@/components/features/settings/settings-client';
import type { AuditLogRow, InvitationRow, WorkspaceSettingsRow } from '@/types/database';

export const metadata = {
  title: 'Settings',
};

export default async function SettingsPage() {
  const ctx = await requireActiveMember();
  const supabase = await createClient();
  const env = getServerEnv();
  const emailDeliveryConfigured =
    env.APP_EMAIL_MODE === 'production' && Boolean(env.RESEND_API_KEY && env.RESEND_FROM_EMAIL);

  const [{ data: settings }, teams, members] = await Promise.all([
    supabase.from('workspace_settings').select('*').eq('id', 1).maybeSingle(),
    fetchAuthorizedTeams(),
    ctx.role === 'owner' ? fetchAllMembersForOwner() : fetchMemberDirectory(),
  ]);

  let invitations: InvitationRow[] = [];
  let auditLogs: AuditLogRow[] = [];
  let teamAssignments: { team_id: string; member_id: string; is_head: boolean }[] = [];

  if (ctx.role === 'owner') {
    const [{ data: inv }, { data: logs }, { data: ta }] = await Promise.all([
      supabase.from('invitations').select('id, email, role, initial_team_ids, initial_head_team_ids, expires_at, accepted_at, revoked_at, created_at').order('created_at', { ascending: false }).limit(30),
      supabase.from('audit_logs').select('id, actor_id, action, target_table, target_id, before_data, after_data, created_at').order('created_at', { ascending: false }).limit(30),
      supabase.from('team_members').select('team_id, member_id, is_head'),
    ]);
    invitations = (inv ?? []) as InvitationRow[];
    auditLogs = (logs ?? []).map((l) => ({ ...l, actor_name: null })) as AuditLogRow[];
    teamAssignments = (ta ?? []) as { team_id: string; member_id: string; is_head: boolean }[];
  }

  return (
    <SettingsClient
      ctx={ctx}
      settings={(settings ?? null) as WorkspaceSettingsRow | null}
      members={members}
      teams={teams}
      teamAssignments={teamAssignments}
      invitations={invitations}
      auditLogs={auditLogs}
      emailDeliveryConfigured={emailDeliveryConfigured}
    />
  );
}
