import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Megaphone,
  Plus,
  Users,
  Video,
} from 'lucide-react';
import { requireActiveMember } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import {
  fetchAnnouncements,
  fetchAuthorizedTeams,
  fetchMeetings,
  fetchTasksWithRelations,
} from '@/lib/data/workspace-queries';
import {
  formatReadableDate,
  formatZonedDateTime,
  getWeekStartDateString,
  isDueThisWeek,
  isOverdue,
} from '@/lib/timezone';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import { DashboardPulseCanvas } from '@/components/three/lazy-scenes';
import { Badge, Button, EmptyState, Eyebrow } from '@/components/ui/primitives';

export const metadata = {
  title: 'Home Dashboard',
};

export default async function HomeDashboardPage() {
  const ctx = await requireActiveMember();
  const supabase = await createClient();
  const weekStart = getWeekStartDateString(ctx.timezone);

  const [allTasks, teams, announcements, meetings, { data: myUpdate }, { data: recentActivity }] =
    await Promise.all([
      fetchTasksWithRelations(),
      fetchAuthorizedTeams(),
      fetchAnnouncements(),
      fetchMeetings(),
      supabase
        .from('weekly_updates')
        .select('status, submitted_at')
        .eq('member_id', ctx.memberId)
        .eq('week_start_date', weekStart)
        .maybeSingle(),
      supabase
        .from('task_activity')
        .select('id, action, created_at, task_id, tasks!inner(task_code, title), actor:workspace_members(profiles(display_name, full_name))')
        .order('created_at', { ascending: false })
        .limit(6),
    ]);

  // Real derived My Work metrics — zero hardcoded stats
  const myTasks = allTasks.filter((t) => t.owner_id === ctx.memberId);
  const myActiveTasks = myTasks.filter((t) => t.status !== 'done');
  const myDueThisWeek = myActiveTasks.filter((t) => isDueThisWeek(t.due_date, ctx.timezone));
  const myOverdue = myActiveTasks.filter((t) => isOverdue(t.due_date, t.status, ctx.timezone));
  const myBlocked = myActiveTasks.filter((t) => t.is_blocked);

  const totalVisibleTasks = allTasks.length;
  const doneVisibleTasks = allTasks.filter((t) => t.status === 'done').length;
  const completionRatio = totalVisibleTasks > 0 ? doneVisibleTasks / totalVisibleTasks : 0;
  const anyBlocked = allTasks.some((t) => t.is_blocked && t.status !== 'done');

  const nowIso = new Date().toISOString();
  const upcomingMeetings = meetings
    .filter((m) => m.starts_at >= nowIso)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .slice(0, 4);

  const teamProgress = teams.map((team) => {
    const tTasks = allTasks.filter((tk) => tk.team_id === team.id);
    const done = tTasks.filter((tk) => tk.status === 'done').length;
    const blocked = tTasks.filter((tk) => tk.is_blocked && tk.status !== 'done').length;
    const pct = tTasks.length > 0 ? Math.round((done / tTasks.length) * 100) : 0;
    return { team, total: tTasks.length, done, blocked, pct };
  });

  const canCreateTask = ctx.role === 'owner' || ctx.headTeamIds.length > 0;
  const canCreateMeeting = ctx.role === 'owner' || ctx.headTeamIds.length > 0;
  const canCreateContent = ctx.role === 'owner' || ctx.isMarketingMember;

  return (
    <div className="space-y-6">
      {/* Compact 3D Convergence Welcome Banner */}
      <LiquidGlass
        preset="vessel"
        specular
        className="min-h-[168px] rounded-[22px] border border-[#C9A96B]/22 sm:min-h-[192px]"
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[22px] opacity-35 sm:opacity-100">
          <DashboardPulseCanvas
            completionRatio={completionRatio}
            hasBlocked={anyBlocked}
            pref={ctx.profile.quality_tier_pref}
          />
          <div className="veyra-scrim-banner absolute inset-0" />
        </div>

        <div className="relative z-10 flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-end sm:p-7">
          <div className="max-w-xl">
            <Eyebrow>
              {ctx.workspaceName} · {ctx.timezone}
            </Eyebrow>
            <h1
              className="mt-1.5 text-3xl font-medium tracking-[-0.015em] text-[#F4EFE3] sm:text-4xl"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Good to see you, {ctx.profile.display_name || ctx.profile.full_name}.
            </h1>
            <p className="mt-1.5 text-sm text-[#C8C2B4] tabular-nums">
              {totalVisibleTasks === 0
                ? 'No tasks recorded yet in your authorised scope.'
                : `${doneVisibleTasks} of ${totalVisibleTasks} authorised tasks completed (${Math.round(
                    completionRatio * 100
                  )}%).`}
            </p>
          </div>

          {/* Role-Gated Quick Actions */}
          <div className="flex flex-wrap gap-2">
            {canCreateTask ? (
              <Button asChild size="sm">
                <Link href="/tasks?new=1">
                  <Plus className="h-3.5 w-3.5" />
                  Create task
                </Link>
              </Button>
            ) : null}
            <Button asChild size="sm" variant="secondary">
              <Link href="/updates">
                <ClipboardList className="h-3.5 w-3.5" />
                {myUpdate?.status === 'submitted' ? 'View update' : 'Weekly update'}
              </Link>
            </Button>
            {canCreateMeeting ? (
              <Button asChild size="sm" variant="secondary">
                <Link href="/meetings?new=1">
                  <Video className="h-3.5 w-3.5" />
                  Add meeting
                </Link>
              </Button>
            ) : null}
            {canCreateContent ? (
              <Button asChild size="sm" variant="secondary">
                <Link href="/content?new=1">
                  <Calendar className="h-3.5 w-3.5" />
                  New content
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      </LiquidGlass>

      {/* My Work — Real Database KPIs */}
      <section aria-label="My work metrics" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[
          {
            label: 'Assigned to me',
            value: myActiveTasks.length,
            sub: `${myTasks.filter((t) => t.status === 'done').length} completed`,
            href: '/my-tasks',
            accent: 'text-[#F4EFE3]',
          },
          {
            label: 'Due this week',
            value: myDueThisWeek.length,
            sub: `Week of ${formatReadableDate(weekStart)}`,
            href: '/my-tasks?filter=week',
            accent: 'text-[#EBE0A0]',
          },
          {
            label: 'Overdue',
            value: myOverdue.length,
            sub: 'Incomplete past deadline',
            href: '/my-tasks?filter=overdue',
            accent: myOverdue.length > 0 ? 'text-[#F5928C]' : 'text-[#6ED3A7]',
          },
          {
            label: 'Blocked',
            value: myBlocked.length,
            sub: 'Waiting on resolution',
            href: '/my-tasks?filter=blocked',
            accent: myBlocked.length > 0 ? 'text-[#FFAC6B]' : 'text-[#6ED3A7]',
          },
        ].map((kpi) => (
          <Link key={kpi.label} href={kpi.href} className="group block">
            <LiquidGlass
              preset="vessel"
              specular
              className="h-full rounded-[18px] border border-[#F4EFE3]/12 p-4 transition-transform duration-200 group-hover:-translate-y-0.5 sm:p-5"
            >
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#9AA2A3]">
                {kpi.label}
              </p>
              <p
                className={`mt-2 text-3xl font-medium tabular-nums sm:text-4xl ${kpi.accent}`}
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {kpi.value}
              </p>
              <p className="mt-1 text-xs text-[#C8C2B4]">{kpi.sub}</p>
            </LiquidGlass>
          </Link>
        ))}
      </section>

      {/* Main 2-Column Workspace Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: My Focus Tasks + Team Progress */}
        <div className="space-y-5 xl:col-span-7">
          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <Eyebrow>My Work</Eyebrow>
                <h2 className="text-lg font-semibold text-[#F4EFE3]" style={{ fontFamily: 'var(--font-ui)' }}>
                  Active tasks assigned to you
                </h2>
              </div>
              <Link
                href="/my-tasks"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#C9A96B] hover:text-[#EBE0A0]"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {myActiveTasks.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="You’re clear."
                description="No active tasks are currently assigned to you."
                action={
                  <Button asChild size="sm" variant="secondary">
                    <Link href="/tasks">Open Task Board</Link>
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-[#F4EFE3]/10">
                {myActiveTasks.slice(0, 6).map((tk) => {
                  const overdue = isOverdue(tk.due_date, tk.status, ctx.timezone);
                  return (
                    <Link
                      key={tk.id}
                      href={`/tasks/${tk.id}`}
                      className="flex flex-col gap-2 py-3 transition-colors hover:bg-[#F4EFE3]/[0.03] sm:flex-row sm:items-center sm:justify-between sm:px-2 sm:rounded-xl"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-mono text-[#9AA2A3]">{tk.task_code}</span>
                          <span className="truncate text-sm font-medium text-[#F4EFE3]">{tk.title}</span>
                          {tk.is_blocked ? (
                            <Badge tone="blocked">
                              <AlertTriangle className="h-3 w-3" /> Blocked
                            </Badge>
                          ) : null}
                          {overdue ? <Badge tone="overdue">Overdue</Badge> : null}
                        </div>
                        <p className="mt-0.5 text-xs text-[#9AA2A3]">{tk.team_name}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge tone="neutral">{tk.status.replace('_', ' ')}</Badge>
                        {tk.due_date ? (
                          <span className="inline-flex items-center gap-1 text-xs text-[#C8C2B4] tabular-nums">
                            <Clock className="h-3 w-3" />
                            {formatReadableDate(tk.due_date)}
                          </span>
                        ) : null}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </LiquidGlass>

          {/* Team Progress */}
          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <Eyebrow>Departments</Eyebrow>
                <h2 className="text-lg font-semibold text-[#F4EFE3]" style={{ fontFamily: 'var(--font-ui)' }}>
                  Team progress
                </h2>
              </div>
              <Link
                href="/teams"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#C9A96B] hover:text-[#EBE0A0]"
              >
                Explore teams <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {teamProgress.length === 0 ? (
              <EmptyState
                icon={<Users className="h-5 w-5" />}
                title="No teams visible yet."
                description="Ask the Workspace Owner to assign you to a VEYRA team."
              />
            ) : (
              <div className="space-y-4">
                {teamProgress.map(({ team, total, done, blocked, pct }) => (
                  <Link
                    key={team.id}
                    href={`/teams/${team.slug}`}
                    className="block rounded-xl border border-[#F4EFE3]/10 bg-[#09171E]/45 p-3.5 transition-colors hover:border-[#C9A96B]/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#F4EFE3]">{team.name}</span>
                      <span className="text-xs text-[#C8C2B4] tabular-nums">
                        {done}/{total} done · {pct}%
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#F4EFE3]/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#9F834E] via-[#C9A96B] to-[#EBE0A0] transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    {blocked > 0 ? (
                      <p className="mt-1.5 text-[11px] text-[#FFAC6B] tabular-nums">
                        {blocked} blocked {blocked === 1 ? 'task' : 'tasks'} needing attention
                      </p>
                    ) : null}
                  </Link>
                ))}
              </div>
            )}
          </LiquidGlass>
        </div>

        {/* Right: Weekly Update Status + Announcements + Upcoming Meetings + Activity */}
        <div className="space-y-5 xl:col-span-5">
          {/* Weekly Update Status */}
          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 p-5">
            <Eyebrow>Weekly Cadence</Eyebrow>
            <div className="mt-2 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#F4EFE3]">Weekly Update</h2>
                <p className="text-xs text-[#C8C2B4]">
                  Week of {formatReadableDate(weekStart)}
                </p>
              </div>
              {myUpdate?.status === 'submitted' ? (
                <Badge tone="success">Submitted</Badge>
              ) : myUpdate?.status === 'draft' ? (
                <Badge tone="warning">Draft saved</Badge>
              ) : (
                <Badge tone="overdue">Pending</Badge>
              )}
            </div>
            <div className="mt-4">
              <Button asChild size="sm" variant="secondary" className="w-full">
                <Link href="/updates">
                  {myUpdate?.status === 'submitted' ? 'Review or update report' : 'Submit Done / Doing / Stuck'}
                </Link>
              </Button>
            </div>
          </LiquidGlass>

          {/* Announcements */}
          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-[#C9A96B]" />
                <h2 className="text-base font-semibold text-[#F4EFE3]">Announcements</h2>
              </div>
              <Link href="/teams#announcements" className="text-xs text-[#C9A96B] hover:text-[#EBE0A0]">
                Manage
              </Link>
            </div>
            {announcements.length === 0 ? (
              <p className="text-xs text-[#9AA2A3]">No announcements published yet.</p>
            ) : (
              <div className="space-y-3">
                {announcements.slice(0, 3).map((ann) => (
                  <div
                    key={ann.id}
                    className="rounded-xl border border-[#F4EFE3]/10 bg-[#09171E]/50 p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      {ann.is_pinned ? <Badge tone="gold">Pinned</Badge> : null}
                      <Badge tone="neutral">
                        {ann.scope === 'workspace' ? 'All teams' : ann.team_name ?? 'Team'}
                      </Badge>
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold text-[#F4EFE3]">{ann.title}</h3>
                    <p className="mt-1 line-clamp-2 text-xs text-[#C8C2B4]">{ann.body}</p>
                    <p className="mt-1.5 text-[11px] text-[#9AA2A3]">
                      {ann.author_name} · {formatZonedDateTime(ann.published_at, ctx.timezone)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </LiquidGlass>

          {/* Upcoming Meetings */}
          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#F4EFE3]">Upcoming meetings</h2>
              <Link href="/meetings" className="text-xs text-[#C9A96B] hover:text-[#EBE0A0]">
                All meetings
              </Link>
            </div>
            {upcomingMeetings.length === 0 ? (
              <p className="text-xs text-[#9AA2A3]">No upcoming meetings scheduled.</p>
            ) : (
              <div className="space-y-2.5">
                {upcomingMeetings.map((m) => (
                  <Link
                    key={m.id}
                    href={`/meetings/${m.id}`}
                    className="block rounded-xl border border-[#F4EFE3]/10 bg-[#09171E]/45 p-3 hover:border-[#C9A96B]/40"
                  >
                    <p className="text-sm font-medium text-[#F4EFE3]">{m.title}</p>
                    <p className="mt-0.5 text-xs text-[#C8C2B4] tabular-nums">
                      {formatZonedDateTime(m.starts_at, ctx.timezone)}
                      {m.team_name ? ` · ${m.team_name}` : ' · Cross-team'}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </LiquidGlass>

          {/* Recent Activity */}
          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 p-5">
            <h2 className="mb-3 text-base font-semibold text-[#F4EFE3]">Recent activity</h2>
            {(recentActivity ?? []).length === 0 ? (
              <p className="text-xs text-[#9AA2A3]">Activity will appear as tasks move.</p>
            ) : (
              <div className="space-y-2.5">
                {(recentActivity ?? []).map((ev) => {
                  const taskObj = Array.isArray(ev.tasks) ? ev.tasks[0] : ev.tasks;
                  const actorObj = Array.isArray(ev.actor) ? ev.actor[0] : ev.actor;
                  const prof = actorObj?.profiles
                    ? Array.isArray(actorObj.profiles)
                      ? actorObj.profiles[0]
                      : actorObj.profiles
                    : null;
                  return (
                    <Link
                      key={ev.id as string}
                      href={`/tasks/${ev.task_id as string}`}
                      className="flex items-start justify-between gap-2 text-xs hover:text-[#EBE0A0]"
                    >
                      <span className="text-[#C8C2B4]">
                        <strong className="text-[#F4EFE3]">
                          {prof?.display_name || prof?.full_name || 'System'}
                        </strong>{' '}
                        {String(ev.action).replace(/_/g, ' ')}{' '}
                        <span className="font-mono text-[#C9A96B]">
                          {(taskObj as { task_code?: string } | undefined)?.task_code}
                        </span>
                      </span>
                      <span className="shrink-0 text-[11px] text-[#9AA2A3] tabular-nums">
                        {formatZonedDateTime(ev.created_at as string, ctx.timezone)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </LiquidGlass>
        </div>
      </div>
    </div>
  );
}
