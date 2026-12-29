import React from 'react';
import { notFound } from 'next/navigation';
import { canManageTeam, requireActiveMember } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import {
  fetchAnnouncements,
  fetchTasksWithRelations,
  fetchTeamGoals,
  fetchWeeklyUpdates,
} from '@/lib/data/workspace-queries';
import { TeamDetailClient } from '@/components/features/teams/team-detail-client';
import type { MemberSummary, TeamRow } from '@/types/database';

export const metadata = {
  title: 'Team Detail',
};

export default async function TeamDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const ctx = await requireActiveMember();
  const { slug } = await params;
  const supabase = await createClient();

  const { data: team } = await supabase
    .from('teams')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();

  if (!team) notFound();

  const [{ data: memberRows }, goals, tasks, allUpdates, announcements] = await Promise.all([
    supabase
      .from('team_members')
      .select(
        'is_head, workspace_members!inner(id, user_id, role, status, profiles!inner(full_name, display_name, email, title))'
      )
      .eq('team_id', team.id)
      .eq('workspace_members.status', 'active'),
    fetchTeamGoals(team.id),
    fetchTasksWithRelations({ teamId: team.id }),
    fetchWeeklyUpdates(),
    fetchAnnouncements(team.id),
  ]);

  const members: MemberSummary[] = (memberRows ?? [])
    .map((row) => {
      const wm = Array.isArray(row.workspace_members)
        ? row.workspace_members[0]
        : row.workspace_members;
      if (!wm) return null;
      const p = wm.profiles
        ? Array.isArray(wm.profiles)
          ? wm.profiles[0]
          : wm.profiles
        : null;
      return {
        memberId: wm.id as string,
        userId: wm.user_id as string,
        fullName: p?.full_name ?? 'Member',
        displayName: p?.display_name ?? null,
        email: p?.email ?? '',
        title: p?.title ?? null,
        role: wm.role as MemberSummary['role'],
        status: wm.status as MemberSummary['status'],
        isHead: Boolean(row.is_head),
      };
    })
    .filter((m): m is NonNullable<typeof m> => m !== null);

  const memberIdSet = new Set(members.map((m) => m.memberId));
  const teamUpdates = allUpdates.filter((u) => memberIdSet.has(u.member_id));

  return (
    <TeamDetailClient
      team={team as TeamRow}
      members={members}
      goals={goals}
      tasks={tasks}
      updates={teamUpdates}
      announcements={announcements}
      canManage={canManageTeam(ctx, team.id)}
      timezone={ctx.timezone}
    />
  );
}
