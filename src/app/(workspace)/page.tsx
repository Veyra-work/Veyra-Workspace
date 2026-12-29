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
import { formatTaskStatus } from '@/lib/format/labels';
import { DashboardPulseCanvas } from '@/components/three/lazy-scenes';
import { Badge, Button, EmptyState } from '@/components/ui/primitives';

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

  // Real derived My Work metrics — zero fabricated stats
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
    .slice(0, 3);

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
    <div className="space-y-5">
      {/* Compact Deep Navy Anchor Banner with Real-Data S2 Pulse */}
      <section className="veyra-navy-banner relative overflow-hidden rounded-[20px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-[280px] hidden w-[260px] opacity-95 xl:block"
        >
          <DashboardPulseCanvas
            completionRatio={completionRatio}
            hasBlocked={anyBlocked}
            pref={ctx.profile.quality_tier_pref}
          />
        </div>
        <div className="relative z-10 flex flex-col justify-between gap-4 px-5 py-5 sm:flex-row sm:items-end sm:px-7 sm:py-6">
          <div className="max-w-xl">
            <h1
              className="text-[28px] font-medium leading-[1.12] tracking-[-0.015em] text-[#F4EFE3] sm:text-[34px]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Good to see you, {ctx.profile.display_name || ctx.profile.full_name}.
            </h1>
            <p className="mt-1.5 text-sm text-[#C8D4D8] tabular-nums">
              {totalVisibleTasks === 0
                ? 'No tasks recorded yet in your authorised scope.'
                : `${doneVisibleTasks} of ${totalVisibleTasks} authorised tasks completed (${Math.round(
                    completionRatio * 100
                  )}%)${anyBlocked ? ' · blocked items require attention' : ''}.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            {canCreateTask ? (
              <Button asChild size="sm">
                <Link href="/tasks?new=1">
                  <Plus className="h-3.5 w-3.5" /> New task
                </Link>
              </Button>
            ) : null}
            <Button asChild size="sm" variant="dark-secondary">
              <Link href="/updates">
                <ClipboardList className="h-3.5 w-3.5" />
                {myUpdate?.status === 'submitted' ? 'View update' : 'Weekly update'}
              </Link>
            </Button>
            {canCreateMeeting ? (
              <Button asChild size="sm" variant="dark-secondary">
                <Link href="/meetings?new=1">
                  <Video className="h-3.5 w-3.5" /> Add meeting
                </Link>
              </Button>
            ) : null}
            {canCreateContent ? (
              <Button asChild size="sm" variant="dark-secondary">
                <Link href="/content?new=1">
                  <Calendar className="h-3.5 w-3.5" /> New content
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Unified Single-Row KPI Strip */}
      <section
        aria-label="My work metrics"
        className="veyra-card grid grid-cols-2 divide-y divide-[#0B1D27]/8 overflow-hidden rounded-[18px] sm:grid-cols-4 sm:divide-x sm:divide-y-0"
      >
        {[
          {
            label: 'Assigned to me',
            value: myActiveTasks.length,
            sub: `${myTasks.filter((t) => t.status === 'done').length} completed`,
            href: '/my-tasks',
            color: 'text-[#0B1D27]',
          },
          {
            label: 'Due this week',
            value: myDueThisWeek.length,
            sub: `Week of ${formatReadableDate(weekStart)}`,
            href: '/my-tasks?filter=week',
            color: 'text-[#143542]',
          },
          {
            label: 'Overdue',
            value: myOverdue.length,
            sub: myOverdue.length === 0 ? 'All on schedule' : 'Past deadline',
            href: '/my-tasks?filter=overdue',
            color: myOverdue.length > 0 ? 'text-[#8E2723]' : 'text-[#165E44]',
          },
          {
            label: 'Blocked',
            value: myBlocked.length,
            sub: myBlocked.length > 0 ? 'Needs resolution' : 'No blockers',
            href: '/my-tasks?filter=blocked',
            color: myBlocked.length > 0 ? 'text-[#9A3B12]' : 'text-[#165E44]',
          },
        ].map((kpi) => (
          <Link
            key={kpi.label}
            href={kpi.href}
            className="block px-5 py-4 transition-colors hover:bg-[#EAE3D3]/40 odd:border-r odd:border-[#0B1D27]/8 sm:odd:border-r-0"
          >
            <p className="text-xs font-medium text-[#475A63]">{kpi.label}</p>
            <div className="mt-1 flex items-baseline gap-2.5">
              <span
                className={`text-3xl font-semibold leading-none tabular-nums ${kpi.color}`}
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {kpi.value}
              </span>
              <span className="text-xs text-[#54666E] truncate">{kpi.sub}</span>
            </div>
          </Link>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: My Focus Tasks + Team Progress */}
        <div className="space-y-5 xl:col-span-8">
          <section className="veyra-card rounded-[18px] p-5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#0B1D27]" style={{ fontFamily: 'var(--font-ui)' }}>
                Active tasks assigned to you
              </h2>
              <Link
                href="/my-tasks"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A5C27] hover:text-[#0B1D27]"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {myActiveTasks.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="You're clear."
                description="No active tasks are currently assigned to you."
                action={
                  <Button asChild size="sm" variant="secondary">
                    <Link href="/tasks">Open Task Board</Link>
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-[#0B1D27]/7">
                {myActiveTasks.slice(0, 6).map((tk) => {
                  const overdue = isOverdue(tk.due_date, tk.status, ctx.timezone);
                  return (
                    <Link
                      key={tk.id}
                      href={`/tasks/${tk.id}`}
                      className="flex flex-col gap-1.5 rounded-xl px-2 py-3 -mx-2 transition-colors hover:bg-[#EAE3D3]/40 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-medium text-[#54666E]">
                            {tk.task_code}
                          </span>
                          <span className="truncate text-sm font-medium text-[#0B1D27]">
                            {tk.title}
                          </span>
                          {tk.is_blocked ? (
                            <Badge tone="blocked">
                              <AlertTriangle className="h-3 w-3" /> Blocked
                            </Badge>
                          ) : null}
                          {overdue ? <Badge tone="overdue">Overdue</Badge> : null}
                        </div>
                        <p className="mt-0.5 text-xs text-[#54666E]">{tk.team_name}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge tone={tk.status === 'review' ? 'warning' : tk.status === 'in_progress' ? 'info' : 'neutral'}>
                          {formatTaskStatus(tk.status)}
                        </Badge>
                        {tk.due_date ? (
                          <span className="inline-flex items-center gap-1 text-xs text-[#475A63] tabular-nums">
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
          </section>

          <section className="veyra-card rounded-[18px] p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#0B1D27]" style={{ fontFamily: 'var(--font-ui)' }}>
                Department progress
              </h2>
              <Link
                href="/teams"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A5C27] hover:text-[#0B1D27]"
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
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {teamProgress.map(({ team, total, done, blocked, pct }) => (
                  <Link
                    key={team.id}
                    href={`/teams/${team.slug}`}
                    className="block rounded-xl bg-[#EAE3D3]/50 p-3.5 transition-colors hover:bg-[#DCEBE7]/65"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#0B1D27] truncate">{team.name}</span>
                      <span className="shrink-0 font-semibold text-[#143542] tabular-nums">{pct}%</span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#FCF9F2]">
                      <div
                        className="h-full rounded-full bg-[#143542] transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#54666E] tabular-nums">
                      {done} of {total} done{blocked > 0 ? ` · ${blocked} blocked` : ''}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Rail */}
        <div className="space-y-5 xl:col-span-4">
          <section className="veyra-card rounded-[18px] p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#0B1D27]" style={{ fontFamily: 'var(--font-ui)' }}>
                  Weekly update
                </h2>
                <p className="text-xs text-[#54666E]">Week of {formatReadableDate(weekStart)}</p>
              </div>
              {myUpdate?.status === 'submitted' ? (
                <Badge tone="success">Submitted</Badge>
              ) : myUpdate?.status === 'draft' ? (
                <Badge tone="warning">Draft</Badge>
              ) : (
                <Badge tone="overdue">Pending</Badge>
              )}
            </div>
            <Button asChild size="sm" variant="secondary" className="mt-3.5 w-full">
              <Link href="/updates">
                {myUpdate?.status === 'submitted' ? 'Review report' : 'Submit Done / Doing / Stuck'}
              </Link>
            </Button>
          </section>

          <section className="veyra-card rounded-[18px] p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-[#7A5C27]" />
                <h2 className="text-base font-semibold text-[#0B1D27]" style={{ fontFamily: 'var(--font-ui)' }}>
                  Announcements
                </h2>
              </div>
              <Link href="/teams#announcements" className="text-xs font-semibold text-[#7A5C27]">
                Manage
              </Link>
            </div>
            {announcements.length === 0 ? (
              <p className="text-xs text-[#54666E]">No announcements published yet.</p>
            ) : (
              <div className="divide-y divide-[#0B1D27]/7">
                {announcements.slice(0, 3).map((ann) => (
                  <div key={ann.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ann.is_pinned ? <Badge tone="gold">Pinned</Badge> : null}
                      <Badge tone="neutral">
                        {ann.scope === 'workspace' ? 'All teams' : ann.team_name ?? 'Team'}
                      </Badge>
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold text-[#0B1D27]">{ann.title}</h3>
                    <p className="mt-1 line-clamp-2 text-xs text-[#475A63]">{ann.body}</p>
                    <p className="mt-1 text-[11px] text-[#54666E]">
                      {ann.author_name} · {formatZonedDateTime(ann.published_at, ctx.timezone)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="veyra-card rounded-[18px] p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0B1D27]" style={{ fontFamily: 'var(--font-ui)' }}>
                Upcoming meetings
              </h2>
              <Link href="/meetings" className="text-xs font-semibold text-[#7A5C27]">
                All
              </Link>
            </div>
            {upcomingMeetings.length === 0 ? (
              <p className="text-xs text-[#54666E]">No upcoming meetings scheduled.</p>
            ) : (
              <div className="space-y-2">
                {upcomingMeetings.map((m) => (
                  <Link
                    key={m.id}
                    href={`/meetings/${m.id}`}
                    className="block rounded-xl bg-[#EAE3D3]/50 p-3 transition-colors hover:bg-[#DCEBE7]/65"
                  >
                    <p className="text-sm font-semibold text-[#0B1D27]">{m.title}</p>
                    <p className="mt-0.5 text-xs text-[#54666E] tabular-nums">
                      {formatZonedDateTime(m.starts_at, ctx.timezone)}
                      {m.team_name ? ` · ${m.team_name}` : ' · Cross-team'}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="veyra-card rounded-[18px] p-5">
            <h2 className="mb-3 text-base font-semibold text-[#0B1D27]" style={{ fontFamily: 'var(--font-ui)' }}>
              Recent activity
            </h2>
            {(recentActivity ?? []).length === 0 ? (
              <p className="text-xs text-[#54666E]">Activity will appear as tasks move.</p>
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
                      className="flex items-start justify-between gap-2 text-xs text-[#475A63] hover:text-[#143542]"
                    >
                      <span>
                        <strong className="font-semibold text-[#0B1D27]">
                          {prof?.display_name || prof?.full_name || 'System'}
                        </strong>{' '}
                        {String(ev.action).replace(/_/g, ' ')}{' '}
                        <span className="font-mono font-medium text-[#7A5C27]">
                          {(taskObj as { task_code?: string } | undefined)?.task_code}
                        </span>
                      </span>
                      <span className="shrink-0 text-[11px] text-[#54666E] tabular-nums">
                        {formatZonedDateTime(ev.created_at as string, ctx.timezone)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
