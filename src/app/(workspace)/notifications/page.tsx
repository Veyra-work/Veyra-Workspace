import React from 'react';
import { requireActiveMember } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { NotificationsClient } from '@/components/features/notifications/notifications-client';
import type { NotificationRow } from '@/types/database';

export const metadata = {
  title: 'Notifications',
};

export default async function NotificationsPage() {
  const ctx = await requireActiveMember();
  const supabase = await createClient();
  const { data } = await supabase
    .from('notifications')
    .select('*')
    .eq('recipient_id', ctx.memberId)
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <NotificationsClient
      initialItems={(data ?? []) as NotificationRow[]}
      timezone={ctx.timezone}
    />
  );
}
