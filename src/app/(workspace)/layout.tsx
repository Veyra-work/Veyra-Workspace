import React from 'react';
import { requireActiveMember } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { WorkspaceShell } from '@/components/layout/workspace-shell';
import type { NotificationRow } from '@/types/database';

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireActiveMember();
  const supabase = await createClient();

  const [{ count }, { data: recent }] = await Promise.all([
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('recipient_id', ctx.memberId)
      .is('read_at', null),
    supabase
      .from('notifications')
      .select('*')
      .eq('recipient_id', ctx.memberId)
      .order('created_at', { ascending: false })
      .limit(6),
  ]);

  return (
    <WorkspaceShell
      ctx={ctx}
      unreadCount={count ?? 0}
      recentNotifications={(recent ?? []) as NotificationRow[]}
    >
      {children}
    </WorkspaceShell>
  );
}
