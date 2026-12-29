import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  ClipboardList,
  Kanban,
  Megaphone,
  Users,
  Video,
} from 'lucide-react';
import {
  DEMO_ANNOUNCEMENTS,
  DEMO_MEETINGS,
  DEMO_TEAMS,
  INITIAL_DEMO_TASKS,
} from '@/lib/demo/sample-data';
import { formatShortDate, formatTaskStatus } from '@/lib/format/labels';
import { DashboardPulseCanvas } from '@/components/three/lazy-scenes';
import { Badge, Button } from '@/components/ui/primitives';

export default function DemoHomePage() {
  const total = INITIAL_DEMO_TASKS.length;
  const done = INITIAL_DEMO_TASKS.filter((t) => t.status === 'done').length;
  const blocked = INITIAL_DEMO_TASKS.filter((t) => t.isBlocked).length;
  const active = total - done;
  const ratio = total > 0 ? done / total : 0;

  // Derive KPI counts honestly from sample tasks relative to Dec 29, 2026 preview window (TD-23 fix)
  const previewToday = '2026-12-29';
  const weekEnd = '2027-01-05';
  const dueThisWeek = INITIAL_DEMO_TASKS.filter(
    (t) => t.status !== 'done' && t.dueDate >= previewToday && t.dueDate <= weekEnd
  ).length;
  const overdue = INITIAL_DEMO_TASKS.filter(
    (t) => t.status !== 'done' && t.dueDate < previewToday
  ).length;

  return (
    <div className="space-y-5">
      {/* Compact Deep Navy Anchor Banner with Luminous S2 Pulse Arc */}
      <section className="veyra-navy-banner relative overflow-hidden rounded-[20px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-[215px] hidden w-[300px] opacity-95 lg:block"
        >
          <DashboardPulseCanvas completionRatio={ratio} hasBlocked={blocked > 0} />
        </div>
        <div className="relative z-10 flex flex-col justify-between gap-4 px-5 py-5 sm:flex-row sm:items-end sm:px-7 sm:py-6">
          <div className="max-w-lg">
            <h1
              className="text-[28px] font-medium leading-[1.12] tracking-[-0.015em] text-[#F4EFE3] sm:text-[34px]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Good morning, Guest.
            </h1>
            <p className="mt-1.5 text-sm text-[#C8D4D8] tabular-nums">
              {done} of {total} sample tasks complete ({Math.round(ratio * 100)}%)
              {blocked > 0 ? ` · ${blocked} blocked` : ''} · Weekly update due Fri 18:00 IST
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Button asChild size="sm">
              <Link href="/demo/tasks">
                <Kanban className="h-3.5 w-3.5" /> Open Board
              </Link>
            </Button>
            <Button asChild size="sm" variant="dark-secondary">
              <Link href="/demo/teams">
                <Users className="h-3.5 w-3.5" /> Teams 3D
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Unified Single-Row KPI Strip (replaces 4 repetitive wireframe cards!) */}
      <section
        aria-label="Workspace summary"
        className="veyra-card grid grid-cols-2 divide-y divide-[#0B1D27]/8 overflow-hidden rounded-[18px] sm:grid-cols-4 sm:divide-x sm:divide-y-0"
      >
        {[
          { label: 'Active Tasks', value: active, sub: `${done} completed`, color: 'text-[#0B1D27]' },
          { label: 'Due This Week', value: dueThisWeek, sub: 'Next 7 days · IST', color: 'text-[#143542]' },
          { label: 'Overdue', value: overdue, sub: overdue === 0 ? 'All on schedule' : 'Needs attention', color: overdue > 0 ? 'text-[#8E2723]' : 'text-[#165E44]' },
          { label: 'Blocked', value: blocked, sub: blocked > 0 ? 'Reason logged' : 'No blockers', color: blocked > 0 ? 'text-[#9A3B12]' : 'text-[#165E44]' },
        ].map((k) => (
          <div key={k.label} className="px-5 py-4 odd:border-r odd:border-[#0B1D27]/8 sm:odd:border-r-0">
            <p className="text-xs font-medium text-[#475A63]">{k.label}</p>
            <div className="mt-1 flex items-baseline gap-2.5">
              <span
                className={`text-3xl font-semibold tabular-nums leading-none ${k.color}`}
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {k.value}
              </span>
              <span className="text-xs text-[#54666E]">{k.sub}</span>
            </div>
          </div>
        ))}
      </section>

      {/* Asymmetric Bento Content */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left Primary Column */}
        <div className="space-y-5 xl:col-span-8">
          <section className="veyra-card rounded-[18px] p-5">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0B1D27]" style={{ fontFamily: 'var(--font-ui)' }}>
                Focus Tasks
              </h2>
              <Link
                href="/demo/tasks"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A5C27] hover:text-[#0B1D27]"
              >
                Open board <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="divide-y divide-[#0B1D27]/7">
              {INITIAL_DEMO_TASKS.slice(0, 4).map((tk) => (
                <Link
                  key={tk.id}
                  href="/demo/tasks"
                  className="group flex flex-col gap-1.5 py-3 transition-colors hover:bg-[#EAE3D3]/35 -mx-2 px-2 rounded-xl sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-medium text-[#54666E]">{tk.code}</span>
                      <span className="text-sm font-medium text-[#0B1D27] group-hover:text-[#143542]">
                        {tk.title}
                      </span>
                      {tk.isBlocked ? (
                        <Badge tone="blocked">
                          <AlertTriangle className="h-3 w-3" /> Blocked
                        </Badge>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-xs text-[#54666E]">
                      {tk.teamName} · {tk.ownerLabel} · Due {formatShortDate(tk.dueDate)}
                    </p>
                  </div>
                  <Badge
                    tone={
                      tk.status === 'done'
                        ? 'success'
                        : tk.status === 'review'
                        ? 'warning'
                        : tk.status === 'in_progress'
                        ? 'info'
                        : 'neutral'
                    }
                  >
                    {formatTaskStatus(tk.status)}
                  </Badge>
                </Link>
              ))}
            </div>
          </section>

          <section className="veyra-card rounded-[18px] p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0B1D27]" style={{ fontFamily: 'var(--font-ui)' }}>
                Department Progress
              </h2>
              <Link
                href="/demo/teams"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A5C27] hover:text-[#0B1D27]"
              >
                View 3D constellation <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {DEMO_TEAMS.map((t) => {
                const tTasks = INITIAL_DEMO_TASKS.filter((x) => x.teamSlug === t.slug);
                const tDone = tTasks.filter((x) => x.status === 'done').length;
                const pct = Math.round((tDone / Math.max(1, tTasks.length)) * 100);
                return (
                  <Link
                    key={t.slug}
                    href="/demo/teams"
                    className="group rounded-xl bg-[#EAE3D3]/50 p-3.5 transition-colors hover:bg-[#DCEBE7]/65"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#0B1D27] truncate">{t.name}</span>
                      <span className="shrink-0 font-medium text-[#143542] tabular-nums">{pct}%</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#FCF9F2]">
                      <div
                        className="h-full rounded-full bg-[#143542] transition-transform"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#54666E] tabular-nums">
                      {tDone} of {tTasks.length} tasks done
                    </p>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Context Rail */}
        <div className="space-y-5 xl:col-span-4">
          <section className="veyra-card rounded-[18px] p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Video className="h-4 w-4 text-[#143542]" />
                <h2 className="text-base font-semibold text-[#0B1D27]" style={{ fontFamily: 'var(--font-ui)' }}>
                  Upcoming Meeting
                </h2>
              </div>
              <Link href="/demo/meetings" className="text-xs font-semibold text-[#7A5C27]">
                All
              </Link>
            </div>
            {DEMO_MEETINGS[0] ? (
              <Link
                href="/demo/meetings"
                className="block rounded-xl bg-[#EAE3D3]/55 p-3.5 transition-colors hover:bg-[#DCEBE7]/65"
              >
                <p className="text-sm font-semibold text-[#0B1D27]">{DEMO_MEETINGS[0].title}</p>
                <p className="mt-1 text-xs text-[#475A63]">{DEMO_MEETINGS[0].whenLabel}</p>
                <p className="mt-1.5 text-[11px] font-medium text-[#143542]">
                  {DEMO_MEETINGS[0].actionItems.length} action items
                </p>
              </Link>
            ) : null}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link
                href="/demo/content"
                className="flex min-h-[40px] items-center gap-2 rounded-xl bg-[#FCF9F2] border border-[#0B1D27]/8 px-3 text-xs font-medium text-[#0B1D27] hover:bg-[#DCEBE7]/55"
              >
                <Calendar className="h-3.5 w-3.5 text-[#143542]" /> Content
              </Link>
              <Link
                href="/demo/updates"
                className="flex min-h-[40px] items-center gap-2 rounded-xl bg-[#FCF9F2] border border-[#0B1D27]/8 px-3 text-xs font-medium text-[#0B1D27] hover:bg-[#DCEBE7]/55"
              >
                <ClipboardList className="h-3.5 w-3.5 text-[#143542]" /> Updates
              </Link>
            </div>
          </section>

          <section className="veyra-card rounded-[18px] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-[#7A5C27]" />
              <h2 className="text-base font-semibold text-[#0B1D27]" style={{ fontFamily: 'var(--font-ui)' }}>
                Announcements
              </h2>
            </div>
            <div className="divide-y divide-[#0B1D27]/7">
              {DEMO_ANNOUNCEMENTS.map((a) => (
                <div key={a.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap gap-1.5">
                    {a.pinned ? <Badge tone="gold">Pinned</Badge> : null}
                    <Badge tone="neutral">{a.scope}</Badge>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-[#0B1D27]">{a.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#475A63]">{a.body}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
