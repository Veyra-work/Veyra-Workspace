import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getServerEnv, isSupabaseConfigured } from '@/lib/env';
import { dispatchNotification } from '@/lib/notifications/service';
import { cleanupExpiredUploadIntents } from '@/lib/storage/reconcile';
import {
  addDaysToDateString,
  getTodayDateString,
  getWeekStartDateString,
  isPastWeeklyDeadline,
} from '@/lib/timezone';

function isAuthorizedCron(request: Request): boolean {
  const secret = getServerEnv().CRON_SECRET;
  if (!secret) return false;
  const authHeader = request.headers.get('authorization') ?? '';
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(authHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Scheduled reminder job for:
 *  1. Tasks due tomorrow (in workspace timezone)
 *  2. Overdue incomplete tasks (max once per calendar day per task/recipient)
 *  3. Missing weekly updates (after configured weekly deadline in workspace TZ)
 *
 * Protected by constant-time CRON_SECRET verification. Deduplication guarantees
 * repeated invocations never send duplicate notification spam.
 */
export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Supabase not configured' }, { status: 503 });
  }

  const admin = createAdminClient();
  const { data: ws } = await admin
    .from('workspace_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  const tz = ws?.timezone ?? 'Asia/Kolkata';
  const weekStartDay = ws?.week_start_day ?? 1;
  const dueDay = ws?.weekly_update_due_day ?? 5;
  const dueHour = ws?.weekly_update_due_hour ?? 18;
  const dueMinute = ws?.weekly_update_due_minute ?? 0;

  const now = new Date();
  const today = getTodayDateString(tz, now);
  const tomorrow = addDaysToDateString(today, 1);
  const weekStart = getWeekStartDateString(tz, weekStartDay, now);

  const summary = {
    timezone: tz,
    today,
    dueTomorrowCreated: 0,
    overdueCreated: 0,
    missingUpdatesCreated: 0,
    orphanedUploadsCleaned: 0,
    orphanedUploadsSkipped: 0,
  };

  // 1. Tasks due tomorrow (active owners & non-archived tasks only — TD-07)
  const { data: dueTomorrowTasks } = await admin
    .from('tasks')
    .select('id, task_code, title, owner_id, workspace_members!tasks_owner_id_fkey!inner(status)')
    .eq('due_date', tomorrow)
    .neq('status', 'done')
    .is('archived_at', null)
    .not('owner_id', 'is', null)
    .eq('workspace_members.status', 'active');

  for (const tk of dueTomorrowTasks ?? []) {
    if (!tk.owner_id) continue;
    const created = await dispatchNotification({
      recipientMemberId: tk.owner_id,
      type: 'task_due_tomorrow',
      title: `Due tomorrow: ${tk.task_code}`,
      body: `"${tk.title}" is due tomorrow (${tomorrow}).`,
      entityType: 'task',
      entityId: tk.id,
      actionUrl: `/tasks/${tk.id}`,
      dedupeKey: `task_due_tomorrow:${tk.id}:${tomorrow}:${tk.owner_id}`,
    });
    if (created) summary.dueTomorrowCreated += 1;
  }

  // 2. Overdue incomplete tasks (deduped once per calendar day; active owners & non-archived only — TD-07)
  const { data: overdueTasks } = await admin
    .from('tasks')
    .select(
      'id, task_code, title, owner_id, due_date, workspace_members!tasks_owner_id_fkey!inner(status)'
    )
    .lt('due_date', today)
    .neq('status', 'done')
    .is('archived_at', null)
    .not('owner_id', 'is', null)
    .eq('workspace_members.status', 'active');

  for (const tk of overdueTasks ?? []) {
    if (!tk.owner_id || !tk.due_date) continue;
    const created = await dispatchNotification({
      recipientMemberId: tk.owner_id,
      type: 'task_overdue',
      title: `Overdue: ${tk.task_code}`,
      body: `"${tk.title}" passed its deadline (${tk.due_date}). Please update its status or report a blocker.`,
      entityType: 'task',
      entityId: tk.id,
      actionUrl: `/tasks/${tk.id}`,
      dedupeKey: `task_overdue:${tk.id}:${today}:${tk.owner_id}`,
    });
    if (created) summary.overdueCreated += 1;
  }

  // 3. Weekly update missing (only after configured deadline in workspace TZ)
  if (isPastWeeklyDeadline(dueDay, dueHour, dueMinute, weekStartDay, tz, now)) {
    const [{ data: activeMembers }, { data: submittedUpdates }] = await Promise.all([
      admin.from('workspace_members').select('id').eq('status', 'active'),
      admin
        .from('weekly_updates')
        .select('member_id')
        .eq('week_start_date', weekStart)
        .eq('status', 'submitted'),
    ]);

    const submittedSet = new Set((submittedUpdates ?? []).map((u) => u.member_id));

    for (const member of activeMembers ?? []) {
      if (submittedSet.has(member.id)) continue;
      const created = await dispatchNotification({
        recipientMemberId: member.id,
        type: 'weekly_update_missing',
        title: 'Weekly update missing',
        body: `Your Done / Doing / Stuck update for the week of ${weekStart} is past its deadline.`,
        entityType: 'weekly_update',
        actionUrl: `/updates?week=${weekStart}`,
        dedupeKey: `weekly_update_missing:${weekStart}:${member.id}`,
      });
      if (created) summary.missingUpdatesCreated += 1;
    }
  }

  // 4. Reconcile expired/failed unreferenced Storage upload intents safely (TD-01)
  try {
    const reconcile = await cleanupExpiredUploadIntents(50);
    summary.orphanedUploadsCleaned = reconcile.cleaned;
    summary.orphanedUploadsSkipped = reconcile.skippedReferenced;
  } catch (err) {
    console.error('[cron] Orphaned upload cleanup failed:', err instanceof Error ? err.message : err);
  }

  return NextResponse.json({ ok: true, ...summary });
}
