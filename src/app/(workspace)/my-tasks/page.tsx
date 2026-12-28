import React from 'react';
import { requireActiveMember } from '@/lib/auth/session';
import {
  fetchAuthorizedTeams,
  fetchMemberDirectory,
  fetchTasksWithRelations,
} from '@/lib/data/workspace-queries';
import { TaskBoardClient } from '@/components/features/tasks/task-board-client';

export const metadata = {
  title: 'My Tasks',
};

export default async function MyTasksPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const ctx = await requireActiveMember();
  const sp = await searchParams;
  const [tasks, teams, members] = await Promise.all([
    fetchTasksWithRelations({ ownerId: ctx.memberId }),
    fetchAuthorizedTeams(),
    fetchMemberDirectory(),
  ]);

  return (
    <TaskBoardClient
      initialTasks={tasks}
      teams={teams}
      members={members}
      currentMemberId={ctx.memberId}
      role={ctx.role}
      headTeamIds={ctx.headTeamIds}
      timezone={ctx.timezone}
      defaultFilter={sp.filter}
      pageTitle="My Tasks"
      eyebrow="Personal Focus"
    />
  );
}
