import React from 'react';
import { notFound } from 'next/navigation';
import { canManageTeam, requireActiveMember } from '@/lib/auth/session';
import {
  fetchAuthorizedTeams,
  fetchMeetingDetail,
  fetchMemberDirectory,
} from '@/lib/data/workspace-queries';
import { MeetingDetailClient } from '@/components/features/meetings/meeting-detail-client';

export const metadata = {
  title: 'Meeting Notes',
};

export default async function MeetingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireActiveMember();
  const { id } = await params;

  const [{ meeting, participantIds, actionItems }, teams, members] = await Promise.all([
    fetchMeetingDetail(id),
    fetchAuthorizedTeams(),
    fetchMemberDirectory(),
  ]);

  if (!meeting) notFound();

  // Align strictly with migration 0004 meetings_update RLS policy
  const canEdit =
    ctx.role === 'owner' ||
    Boolean(meeting.team_id && canManageTeam(ctx, meeting.team_id));

  return (
    <MeetingDetailClient
      meeting={meeting}
      participantIds={participantIds}
      actionItems={actionItems}
      teams={teams}
      members={members}
      canEdit={canEdit}
      isOwner={ctx.role === 'owner'}
      timezone={ctx.timezone}
    />
  );
}
