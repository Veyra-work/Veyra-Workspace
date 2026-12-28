import React from 'react';
import { requireActiveMember } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { fetchMemberDirectory, fetchWeeklyUpdates } from '@/lib/data/workspace-queries';
import { getWeekStartDateString } from '@/lib/timezone';
import { WEEKDAYS } from '@/lib/constants';
import { WeeklyUpdatesClient } from '@/components/features/updates/weekly-updates-client';

export const metadata = {
  title: 'Weekly Updates',
};

export default async function WeeklyUpdatesPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  const ctx = await requireActiveMember();
  const sp = await searchParams;
  const supabase = await createClient();

  const { data: ws } = await supabase
    .from('workspace_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  const tz = ws?.timezone ?? ctx.timezone;
  const weekStart =
    sp.week && /^\d{4}-\d{2}-\d{2}$/.test(sp.week)
      ? sp.week
      : getWeekStartDateString(tz, ws?.week_start_day ?? 1);

  const [updates, members] = await Promise.all([
    fetchWeeklyUpdates(),
    fetchMemberDirectory(),
  ]);

  const myCurrentUpdate =
    updates.find((u) => u.member_id === ctx.memberId && u.week_start_date === weekStart) ?? null;

  const canReview = ctx.role === 'owner' || ctx.headTeamIds.length > 0;
  const submittedIds = new Set(
    updates
      .filter((u) => u.week_start_date === weekStart && u.status === 'submitted')
      .map((u) => u.member_id)
  );
  const missingMembers = canReview
    ? members
        .filter((m) => !submittedIds.has(m.memberId))
        .map((m) => ({ memberId: m.memberId, fullName: m.fullName }))
    : [];

  const dayLabel =
    WEEKDAYS.find((d) => d.value === (ws?.weekly_update_due_day ?? 5))?.label ?? 'Friday';
  const hh = String(ws?.weekly_update_due_hour ?? 18).padStart(2, '0');
  const mm = String(ws?.weekly_update_due_minute ?? 0).padStart(2, '0');

  return (
    <WeeklyUpdatesClient
      currentWeekStart={weekStart}
      myCurrentUpdate={myCurrentUpdate}
      allUpdates={updates}
      missingMembers={missingMembers}
      canReview={canReview}
      allowEditAfterSubmit={ws?.allow_edit_after_submit ?? true}
      deadlineLabel={`${dayLabel} ${hh}:${mm} (${tz})`}
      timezone={tz}
    />
  );
}
