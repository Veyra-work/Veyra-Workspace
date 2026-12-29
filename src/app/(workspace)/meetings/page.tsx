import React from 'react';
import { requireActiveMember } from '@/lib/auth/session';
import { fetchAuthorizedTeams, fetchMeetings, fetchMemberDirectory } from '@/lib/data/workspace-queries';
import { MeetingsListClient } from '@/components/features/meetings/meetings-list-client';

export const metadata = {
  title: 'Meetings',
};

export default async function MeetingsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string; archived?: string }>;
}) {
  const ctx = await requireActiveMember();
  const sp = await searchParams;
  const showArchived = sp.archived === '1';
  const [meetings, teams, members] = await Promise.all([
    fetchMeetings({ includeArchived: showArchived }),
    fetchAuthorizedTeams(),
    fetchMemberDirectory(),
  ]);

  const manageableTeams =
    ctx.role === 'owner' ? teams : teams.filter((t) => ctx.headTeamIds.includes(t.id));

  return (
    <MeetingsListClient
      meetings={meetings}
      teams={manageableTeams}
      members={members}
      canCreate={ctx.role === 'owner' || ctx.headTeamIds.length > 0}
      isOwner={ctx.role === 'owner'}
      timezone={ctx.timezone}
      showArchived={showArchived}
      openNewOnLoad={sp.new === '1'}
    />
  );
}
