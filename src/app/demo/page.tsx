import React from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Calendar, ClipboardList, Kanban, Megaphone, Users, Video } from 'lucide-react';
import { DEMO_ANNOUNCEMENTS, DEMO_MEETINGS, DEMO_TEAMS, INITIAL_DEMO_TASKS } from '@/lib/demo/sample-data';
import { DashboardPulseCanvas } from '@/components/three/lazy-scenes';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import { Badge, Button, Eyebrow } from '@/components/ui/primitives';

export default function DemoHomePage() {
  const total = INITIAL_DEMO_TASKS.length;
  const done = INITIAL_DEMO_TASKS.filter((t) => t.status === 'done').length;
  const blocked = INITIAL_DEMO_TASKS.filter((t) => t.isBlocked).length;
  const ratio = total > 0 ? done / total : 0;

  return (
    <div className="space-y-6">
      <LiquidGlass preset="vessel" specular className="min-h-[178px] rounded-[22px] border border-[#C9A96B]/22 sm:min-h-[200px]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[22px] opacity-35 sm:opacity-100">
          <DashboardPulseCanvas completionRatio={ratio} hasBlocked={blocked > 0} />
          <div className="veyra-scrim-banner absolute inset-0" />
        </div>
        <div className="relative z-10 flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-end sm:p-7">
          <div className="max-w-xl">
            <Eyebrow>Interactive Preview · Asia/Kolkata (Sample)</Eyebrow>
            <h1 className="mt-1.5 text-3xl font-medium tracking-[-0.015em] text-[#F4EFE3] sm:text-4xl" style={{ fontFamily: 'var(--font-display)' }}>
              Explore VEYRA Workspace.
            </h1>
            <p className="mt-1.5 text-sm text-[#C8C2B4] tabular-nums">
              {done} of {total} fictional sample tasks completed ({Math.round(ratio * 100)}%). Live team records stay private behind invitation-only login.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm">
              <Link href="/demo/tasks">
                <Kanban className="h-3.5 w-3.5" /> Try Kanban Board
              </Link>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link href="/demo/teams">
                <Users className="h-3.5 w-3.5" /> 3D Team Constellation
              </Link>
            </Button>
          </div>
        </div>
      </LiquidGlass>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[
          { label: 'Sample Active', value: total - done, sub: `${done} completed`, accent: 'text-[#F4EFE3]' },
          { label: 'Due This Week', value: 3, sub: 'Fictional preview', accent: 'text-[#EBE0A0]' },
          { label: 'Overdue (Sample)', value: 0, sub: 'Zero overdue items', accent: 'text-[#6ED3A7]' },
          { label: 'Blocked (Sample)', value: blocked, sub: 'Mandatory reason set', accent: 'text-[#FFAC6B]' },
        ].map((k) => (
          <LiquidGlass key={k.label} preset="vessel" specular className="rounded-[18px] border border-[#F4EFE3]/12 p-4 sm:p-5">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#9AA2A3]">{k.label}</p>
            <p className={`mt-2 text-3xl font-medium tabular-nums sm:text-4xl ${k.accent}`} style={{ fontFamily: 'var(--font-display)' }}>
              {k.value}
            </p>
            <p className="mt-1 text-xs text-[#C8C2B4]">{k.sub}</p>
          </LiquidGlass>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-7">
          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#F4EFE3]">Sample Tasks</h2>
              <Link href="/demo/tasks" className="inline-flex items-center gap-1 text-xs text-[#C9A96B]">
                Open board <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="divide-y divide-[#F4EFE3]/10">
              {INITIAL_DEMO_TASKS.slice(0, 4).map((tk) => (
                <div key={tk.id} className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] text-[#9AA2A3]">{tk.code}</span>
                      <span className="text-sm font-medium text-[#F4EFE3]">{tk.title}</span>
                      {tk.isBlocked ? (
                        <Badge tone="blocked">
                          <AlertTriangle className="h-3 w-3" /> Blocked
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-xs text-[#9AA2A3]">{tk.teamName} · {tk.ownerLabel}</p>
                  </div>
                  <Badge tone={tk.status === 'done' ? 'success' : 'neutral'}>{tk.status.replace('_', ' ')}</Badge>
                </div>
              ))}
            </div>
          </LiquidGlass>

          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 p-5 space-y-3">
            <h2 className="text-lg font-semibold text-[#F4EFE3]">Department Progress (Sample)</h2>
            {DEMO_TEAMS.map((t) => {
              const tTasks = INITIAL_DEMO_TASKS.filter((x) => x.teamSlug === t.slug);
              const tDone = tTasks.filter((x) => x.status === 'done').length;
              const pct = Math.round((tDone / Math.max(1, tTasks.length)) * 100);
              return (
                <Link key={t.slug} href="/demo/teams" className="block rounded-xl border border-[#F4EFE3]/10 bg-[#09171E]/45 p-3.5 hover:border-[#C9A96B]/40">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-[#F4EFE3]">{t.name}</span>
                    <span className="text-[#C8C2B4] tabular-nums">{tDone}/{tTasks.length} · {pct}%</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#F4EFE3]/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-[#9F834E] to-[#EBE0A0]" style={{ width: `${pct}%` }} />
                  </div>
                </Link>
              );
            })}
          </LiquidGlass>
        </div>

        <div className="space-y-5 xl:col-span-5">
          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-[#C9A96B]" />
              <h2 className="text-base font-semibold text-[#F4EFE3]">Announcements (Sample)</h2>
            </div>
            {DEMO_ANNOUNCEMENTS.map((a) => (
              <div key={a.id} className="rounded-xl border border-[#F4EFE3]/10 bg-[#09171E]/50 p-3">
                <div className="flex gap-2">
                  {a.pinned ? <Badge tone="gold">Pinned</Badge> : null}
                  <Badge tone="neutral">{a.scope}</Badge>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[#F4EFE3]">{a.title}</p>
                <p className="mt-1 text-xs text-[#C8C2B4]">{a.body}</p>
              </div>
            ))}
          </LiquidGlass>

          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#F4EFE3]">Quick Preview Links</h2>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Link href="/demo/content" className="flex items-center gap-2 rounded-xl border border-[#F4EFE3]/10 bg-[#09171E]/45 p-3 text-xs text-[#F4EFE3] hover:border-[#C9A96B]/40">
                <Calendar className="h-4 w-4 text-[#C9A96B]" /> Content
              </Link>
              <Link href="/demo/updates" className="flex items-center gap-2 rounded-xl border border-[#F4EFE3]/10 bg-[#09171E]/45 p-3 text-xs text-[#F4EFE3] hover:border-[#C9A96B]/40">
                <ClipboardList className="h-4 w-4 text-[#C9A96B]" /> Updates
              </Link>
              <Link href="/demo/meetings" className="col-span-2 flex items-center gap-2 rounded-xl border border-[#F4EFE3]/10 bg-[#09171E]/45 p-3 text-xs text-[#F4EFE3] hover:border-[#C9A96B]/40">
                <Video className="h-4 w-4 text-[#C9A96B]" /> {DEMO_MEETINGS[0]?.title}
              </Link>
            </div>
          </LiquidGlass>
        </div>
      </div>
    </div>
  );
}
