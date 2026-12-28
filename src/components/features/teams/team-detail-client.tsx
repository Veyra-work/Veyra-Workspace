'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Plus, Target, Users } from 'lucide-react';
import { upsertTeamGoalAction } from '@/app/actions/workspace';
import { GOAL_STATUSES } from '@/lib/constants';
import { formatReadableDate } from '@/lib/timezone';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import {
  Badge,
  Button,
  EmptyState,
  Eyebrow,
  Input,
  Label,
  Select,
  Textarea,
} from '@/components/ui/primitives';
import type {
  GoalStatus,
  MemberSummary,
  TaskWithRelations,
  TeamGoalRow,
  TeamRow,
  WeeklyUpdateRow,
} from '@/types/database';

export function TeamDetailClient({
  team,
  members,
  goals,
  tasks,
  updates,
  canManage,
}: {
  team: TeamRow;
  members: MemberSummary[];
  goals: TeamGoalRow[];
  tasks: TaskWithRelations[];
  updates: WeeklyUpdateRow[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [status, setStatus] = useState<GoalStatus>('on_track');
  const [err, setErr] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const heads = members.filter((m) => m.isHead);
  const doneCount = tasks.filter((t) => t.status === 'done').length;
  const blockedCount = tasks.filter((t) => t.is_blocked && t.status !== 'done').length;
  const pendingCount = tasks.length - doneCount;
  const progress = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    startTransition(async () => {
      const res = await upsertTeamGoalAction({
        teamId: team.id,
        title,
        description: desc || null,
        targetDate: targetDate || null,
        progressPct,
        status,
      });
      if (!res.ok) {
        setErr(res.error ?? 'Could not save goal.');
        return;
      }
      setTitle('');
      setDesc('');
      setTargetDate('');
      setProgressPct(0);
      setShowGoalForm(false);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <Link
        href="/teams"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C9A96B] hover:text-[#EBE0A0]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All teams
      </Link>

      <LiquidGlass preset="vessel" className="rounded-[22px] border border-[#C9A96B]/22 p-6">
        <Eyebrow>Department Overview</Eyebrow>
        <h1
          className="mt-1 text-3xl font-medium text-[#F4EFE3] sm:text-4xl"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {team.name}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#C8C2B4]">{team.description}</p>
        <p className="mt-3 text-xs text-[#9AA2A3]">
          Team Head:{' '}
          <strong className="text-[#EBE0A0]">
            {heads.length > 0 ? heads.map((h) => h.fullName).join(', ') : 'Not yet assigned by Owner'}
          </strong>
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Completed', value: doneCount, tone: 'text-[#6ED3A7]' },
            { label: 'Pending', value: pendingCount, tone: 'text-[#F4EFE3]' },
            { label: 'Blocked', value: blockedCount, tone: blockedCount > 0 ? 'text-[#FFAC6B]' : 'text-[#6ED3A7]' },
            { label: 'Progress', value: `${progress}%`, tone: 'text-[#EBE0A0]' },
          ].map((k) => (
            <div key={k.label} className="rounded-xl border border-[#F4EFE3]/10 bg-[#09171E]/55 p-3">
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#9AA2A3]">{k.label}</p>
              <p className={`mt-1 text-2xl font-medium tabular-nums ${k.tone}`} style={{ fontFamily: 'var(--font-display)' }}>
                {k.value}
              </p>
            </div>
          ))}
        </div>
      </LiquidGlass>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-7">
          {/* Goals */}
          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-[#C9A96B]" />
                <h2 className="text-base font-semibold text-[#F4EFE3]">Team Goals</h2>
              </div>
              {canManage ? (
                <Button size="sm" variant="secondary" onClick={() => setShowGoalForm((v) => !v)}>
                  <Plus className="h-3.5 w-3.5" /> Add goal
                </Button>
              ) : null}
            </div>

            {err ? <p className="text-xs text-[#F5928C]">{err}</p> : null}

            {showGoalForm ? (
              <form onSubmit={handleSaveGoal} className="space-y-3 rounded-xl border border-[#C9A96B]/25 bg-[#09171E]/60 p-4">
                <Input required placeholder="Goal title" value={title} onChange={(e) => setTitle(e.target.value)} />
                <Textarea rows={2} placeholder="Key outcomes…" value={desc} onChange={(e) => setDesc(e.target.value)} />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div>
                    <Label htmlFor="g-date">Target Date</Label>
                    <Input id="g-date" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="g-pct">Progress %</Label>
                    <Input
                      id="g-pct"
                      type="number"
                      min={0}
                      max={100}
                      value={progressPct}
                      onChange={(e) => setProgressPct(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <Label htmlFor="g-status">Status</Label>
                    <Select id="g-status" value={status} onChange={(e) => setStatus(e.target.value as GoalStatus)}>
                      {GOAL_STATUSES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" size="sm" variant="ghost" onClick={() => setShowGoalForm(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={isPending}>
                    Save goal
                  </Button>
                </div>
              </form>
            ) : null}

            {goals.length === 0 ? (
              <EmptyState title="No goals recorded." description="Add quarterly objectives for this department." />
            ) : (
              <div className="space-y-3">
                {goals.map((g) => (
                  <div key={g.id} className="rounded-xl border border-[#F4EFE3]/10 bg-[#09171E]/45 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#F4EFE3]">{g.title}</h3>
                      <Badge
                        tone={
                          g.status === 'completed'
                            ? 'success'
                            : g.status === 'at_risk'
                            ? 'overdue'
                            : g.status === 'on_track'
                            ? 'info'
                            : 'neutral'
                        }
                      >
                        {g.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    {g.description ? <p className="mt-1 text-xs text-[#C8C2B4]">{g.description}</p> : null}
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F4EFE3]/10">
                      <div className="h-full rounded-full bg-[#C9A96B]" style={{ width: `${g.progress_pct}%` }} />
                    </div>
                    <p className="mt-1 text-[11px] text-[#9AA2A3] tabular-nums">
                      {g.progress_pct}%{g.target_date ? ` · Target ${formatReadableDate(g.target_date)}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </LiquidGlass>

          {/* Assigned Tasks */}
          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#F4EFE3]">Team Tasks</h2>
              <Link href="/tasks" className="text-xs text-[#C9A96B] hover:text-[#EBE0A0]">
                Open Kanban
              </Link>
            </div>
            {tasks.length === 0 ? (
              <p className="text-xs text-[#9AA2A3]">No tasks assigned to this team yet.</p>
            ) : (
              <div className="divide-y divide-[#F4EFE3]/10">
                {tasks.map((tk) => (
                  <Link
                    key={tk.id}
                    href={`/tasks/${tk.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm hover:text-[#EBE0A0]"
                  >
                    <span className="truncate">
                      <span className="mr-2 font-mono text-xs text-[#9AA2A3]">{tk.task_code}</span>
                      {tk.title}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {tk.is_blocked ? <Badge tone="blocked">Blocked</Badge> : null}
                      <Badge tone="neutral">{tk.status.replace('_', ' ')}</Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </LiquidGlass>
        </div>

        {/* Right: Members + Weekly Updates */}
        <div className="space-y-5 xl:col-span-5">
          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#C9A96B]" />
              <h2 className="text-base font-semibold text-[#F4EFE3]">Members</h2>
            </div>
            {members.length === 0 ? (
              <p className="text-xs text-[#9AA2A3]">
                No members assigned yet. The Workspace Owner configures real team rosters in Settings.
              </p>
            ) : (
              <div className="space-y-2.5">
                {members.map((m) => (
                  <div
                    key={m.memberId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#F4EFE3]/10 bg-[#09171E]/50 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#F4EFE3]">{m.fullName}</p>
                      <p className="truncate text-xs text-[#9AA2A3]">{m.title || m.email}</p>
                    </div>
                    {m.isHead ? <Badge tone="gold">Team Head</Badge> : null}
                  </div>
                ))}
              </div>
            )}
          </LiquidGlass>

          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 p-5 space-y-3">
            <h2 className="text-base font-semibold text-[#F4EFE3]">Team Weekly Updates</h2>
            {updates.length === 0 ? (
              <p className="text-xs text-[#9AA2A3]">No weekly updates visible yet.</p>
            ) : (
              <div className="space-y-2.5">
                {updates.slice(0, 6).map((u) => (
                  <div key={u.id} className="rounded-xl border border-[#F4EFE3]/10 bg-[#09171E]/50 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F4EFE3]">{u.member_name}</span>
                      <Badge tone={u.status === 'submitted' ? 'success' : 'warning'}>{u.status}</Badge>
                    </div>
                    <p className="mt-1 text-[#9AA2A3]">Week of {formatReadableDate(u.week_start_date)}</p>
                    {u.stuck_md ? <p className="mt-1 text-[#FFAC6B]">Stuck: {u.stuck_md}</p> : null}
                  </div>
                ))}
              </div>
            )}
          </LiquidGlass>
        </div>
      </div>
    </div>
  );
}
