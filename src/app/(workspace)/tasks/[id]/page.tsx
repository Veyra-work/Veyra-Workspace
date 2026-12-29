import React from 'react';
import { notFound } from 'next/navigation';
import { canManageTeam, requireActiveMember } from '@/lib/auth/session';
import {
  fetchAuthorizedTeams,
  fetchMemberDirectory,
  fetchTaskDetail,
} from '@/lib/data/workspace-queries';
import { TaskDetailClient } from '@/components/features/tasks/task-detail-client';

export const metadata = {
  title: 'Task Detail',
};

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireActiveMember();
  const { id } = await params;

  const [{ task, comments, attachments, activity }, teams, members] = await Promise.all([
    fetchTaskDetail(id),
    fetchAuthorizedTeams(),
    fetchMemberDirectory(),
  ]);

  if (!task) notFound();

  return (
    <TaskDetailClient
      task={task}
      comments={comments}
      attachments={attachments}
      activity={activity}
      teams={teams}
      members={members}
      canManage={canManageTeam(ctx, task.team_id)}
      isAssignee={task.owner_id === ctx.memberId}
      currentMemberId={ctx.memberId}
      isOwner={ctx.role === 'owner'}
      timezone={ctx.timezone}
    />
  );
}
