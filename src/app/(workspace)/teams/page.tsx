import React from 'react';
import { requireActiveMember } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import {
  fetchAnnouncements,
  fetchAuthorizedTeams,
  fetchTasksWithRelations,
} from '@/lib/data/workspace-queries';
import { TeamsOverviewClient, type TeamCardStat } from '@/components/features/teams/teams-overview-client';

export const metadata = {
  title: 'Teams',
};

export default async function TeamsPage() {
  const ctx = await requireActiveMember();
  const supabase = await createClient();

  const [teams, tasks, announcements, { data: tmRows }] = await Promise.all([
    fetchAuthorizedTeams(),
    fetchTasksWithRelations(),
    fetchAnnouncements(),
    supabase
      .from('team_members')
      .select('team_id, is_head, workspace_members!inner(status, profiles!inner(full_name, display_name))')
      .eq('workspace_members.status', 'active'),
  ]);

  const stats: TeamCardStat[] = teams.map((team) => {
    const tMembers = (tmRows ?? []).filter((r) => r.team_id === team.id);
    const headNames = tMembers
      .filter((r) => r.is_head)
      .map((r) => {
        const wm = Array.isArray(r.workspace_members)
          ? r.workspace_members[0]
          : r.workspace_members;
        const prof = wm?.profiles
          ? Array.isArray(wm.profiles)
            ? wm.profiles[0]
            : wm.profiles
          : null;
        return prof?.display_name || prof?.full_name || 'Member';
      });

    const tTasks = tasks.filter((tk) => tk.team_id === team.id);
    const doneTasks = tTasks.filter((tk) => tk.status === 'done').length;
    const blockedTasks = tTasks.filter((tk) => tk.is_blocked && tk.status !== 'done').length;
    const progressPct = tTasks.length > 0 ? Math.round((doneTasks / tTasks.length) * 100) : 0;

    return {
      team,
      memberCount: tMembers.length,
      headNames,
      totalTasks: tTasks.length,
      doneTasks,
      blockedTasks,
      progressPct,
    };
  });

  return (
    <TeamsOverviewClient
      stats={stats}
      announcements={announcements}
      role={ctx.role}
      headTeamIds={ctx.headTeamIds}
      timezone={ctx.timezone}
      qualityPref={ctx.profile.quality_tier_pref}
    />
  );
}
