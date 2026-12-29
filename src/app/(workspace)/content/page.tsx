import React from 'react';
import {
  canManageContent,
  canManageContentAccounts,
  requireActiveMember,
} from '@/lib/auth/session';
import { fetchContentData, fetchMemberDirectory } from '@/lib/data/workspace-queries';
import { ContentCalendarClient } from '@/components/features/content/content-calendar-client';

export const metadata = {
  title: 'Content Calendar',
};

export default async function ContentPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string; archived?: string }>;
}) {
  const ctx = await requireActiveMember();
  const sp = await searchParams;
  const showArchived = sp.archived === '1';
  const [{ accounts, items }, members] = await Promise.all([
    fetchContentData({ includeArchived: showArchived }),
    fetchMemberDirectory(),
  ]);

  return (
    <ContentCalendarClient
      accounts={accounts}
      items={items}
      members={members}
      canEdit={canManageContent(ctx)}
      canManageAccounts={canManageContentAccounts(ctx)}
      timezone={ctx.timezone}
      showArchived={showArchived}
      openNewOnLoad={sp.new === '1'}
    />
  );
}
