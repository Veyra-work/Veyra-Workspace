'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Megaphone, Pencil, Plus, Target, Trash2, Users } from 'lucide-react';
import {
  createAnnouncementAction,
  deleteAnnouncementAction,
  upsertTeamGoalAction,
} from '@/app/actions/workspace';
import { GOAL_STATUSES } from '@/lib/constants';
import { formatReadableDate, formatZonedDateTime } from '@/lib/timezone';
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
  AnnouncementRow,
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
  announcements = [],
  canManage,
  timezone = 'Asia/Kolkata',
}: {
  team: TeamRow;
  members: MemberSummary[];
  goals: TeamGoalRow[];
  tasks: TaskWithRelations[];
  updates: WeeklyUpdateRow[];
  announcements?: AnnouncementRow[];
  canManage: boolean;
  timezone?: string;
}) {
  const router = useRouter();
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [status, setStatus] = useState<GoalStatus>('on_track');
  const [showAnnForm, setShowAnnForm] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annPinned, setAnnPinned] = useState(false);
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
        id: editingGoalId,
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
      setEditingGoalId(undefined);
      setTitle('');
      setDesc('');
      setTargetDate('');
      setProgressPct(0);
      setShowGoalForm(false);
      router.refresh();
    });
  };

  const handleEditGoal = (g: TeamGoalRow) => {
    setEditingGoalId(g.id);
    setTitle(g.title);
    setDesc(g.description ?? '');
    setTargetDate(g.target_date ?? '');
    setProgressPct(g.progress_pct);
    setStatus(g.status);
    setShowGoalForm(true);
  };

  const handleCreateAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    startTransition(async () => {
      const res = await createAnnouncementAction({
        title: annTitle,
        body: annBody,
        scope: 'team',
        teamId: team.id,
        isPinned: annPinned,
      });
      if (!res.ok) {
        setErr(res.error ?? 'Could not publish announcement.');
        return;
      }
      setAnnTitle('');
      setAnnBody('');
      setAnnPinned(false);
      setShowAnnForm(false);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <Link
        href="/teams"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7A5C27] hover:text-[#7A5C27]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All teams
      </Link>

      <LiquidGlass preset="vessel" className="rounded-[22px] border border-[#C9A96B]/22 p-6">
        <Eyebrow>Department Overview</Eyebrow>
        <h1
          className="mt-1 text-3xl font-medium text-[#0B1D27] sm:text-4xl"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {team.name}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#475A63]">{team.description}</p>
        <p className="mt-3 text-xs text-[#54666E]">
          Team Head:{' '}
          <strong className="text-[#7A5C27]">
            {heads.length > 0 ? heads.map((h) => h.fullName).join(', ') : 'Not yet assigned by Owner'}
          </strong>
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Completed', value: doneCount, tone: 'text-[#165E44]' },
            { label: 'Pending', value: pendingCount, tone: 'text-[#0B1D27]' },
            { label: 'Blocked', value: blockedCount, tone: blockedCount > 0 ? 'text-[#9A3B12]' : 'text-[#165E44]' },
            { label: 'Progress', value: `${progress}%`, tone: 'text-[#7A5C27]' },
          ].map((k) => (
            <div key={k.label} className="rounded-xl border border-[#0B1D27]/8 bg-[#EAE3D3]/45 p-3">
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#54666E]">{k.label}</p>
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
          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#0B1D27]/8 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-[#7A5C27]" />
                <h2 className="text-base font-semibold text-[#0B1D27]">Team Goals</h2>
              </div>
              {canManage ? (
                <Button size="sm" variant="secondary" onClick={() => setShowGoalForm((v) => !v)}>
                  <Plus className="h-3.5 w-3.5" /> Add goal
                </Button>
              ) : null}
            </div>

            {err ? <p className="text-xs text-[#8E2723]">{err}</p> : null}

            {showGoalForm ? (
              <form onSubmit={handleSaveGoal} className="space-y-3 rounded-xl border border-[#143542]/16 bg-[#EAE3D3]/50 p-4">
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
                  <div key={g.id} className="rounded-xl border border-[#0B1D27]/8 bg-[#EAE3D3]/40 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#0B1D27]">{g.title}</h3>
                      <div className="flex items-center gap-2">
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
                        {canManage ? (
                          <button
                            type="button"
                            aria-label={`Edit ${g.title}`}
                            onClick={() => handleEditGoal(g)}
                            className="text-[#475A63] hover:text-[#143542] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                    {g.description ? <p className="mt-1 text-xs text-[#475A63]">{g.description}</p> : null}
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#0B1D27]/8">
                      <div className="h-full rounded-full bg-[#C9A96B]" style={{ width: `${g.progress_pct}%` }} />
                    </div>
                    <p className="mt-1 text-[11px] text-[#54666E] tabular-nums">
                      {g.progress_pct}%{g.target_date ? ` · Target ${formatReadableDate(g.target_date)}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </LiquidGlass>

          {/* Assigned Tasks */}
          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#0B1D27]/8 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0B1D27]">Team Tasks</h2>
              <Link href="/tasks" className="text-xs text-[#7A5C27] hover:text-[#7A5C27]">
                Open Kanban
              </Link>
            </div>
            {tasks.length === 0 ? (
              <p className="text-xs text-[#54666E]">No tasks assigned to this team yet.</p>
            ) : (
              <div className="divide-y divide-[#0B1D27]/7">
                {tasks.map((tk) => (
                  <Link
                    key={tk.id}
                    href={`/tasks/${tk.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm hover:text-[#7A5C27]"
                  >
                    <span className="truncate">
                      <span className="mr-2 font-mono text-xs text-[#54666E]">{tk.task_code}</span>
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
          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#0B1D27]/8 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#7A5C27]" />
              <h2 className="text-base font-semibold text-[#0B1D27]">Members</h2>
            </div>
            {members.length === 0 ? (
              <p className="text-xs text-[#54666E]">
                No members assigned yet. The Workspace Owner configures real team rosters in Settings.
              </p>
            ) : (
              <div className="space-y-2.5">
                {members.map((m) => (
                  <div
                    key={m.memberId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#0B1D27]/8 bg-[#EAE3D3]/45 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#0B1D27]">{m.fullName}</p>
                      <p className="truncate text-xs text-[#54666E]">{m.title || m.email}</p>
                    </div>
                    {m.isHead ? <Badge tone="gold">Team Head</Badge> : null}
                  </div>
                ))}
              </div>
            )}
          </LiquidGlass>

          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#0B1D27]/8 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-[#7A5C27]" />
                <h2 className="text-base font-semibold text-[#0B1D27]">Announcements</h2>
              </div>
              {canManage ? (
                <Button size="sm" variant="secondary" onClick={() => setShowAnnForm((v) => !v)}>
                  <Plus className="h-3.5 w-3.5" /> Post
                </Button>
              ) : null}
            </div>
            {showAnnForm ? (
              <form onSubmit={handleCreateAnnouncement} className="space-y-2.5 rounded-xl bg-[#EAE3D3]/55 p-3.5">
                <Input required placeholder="Announcement title" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} />
                <Textarea required rows={2} placeholder="Message for this department…" value={annBody} onChange={(e) => setAnnBody(e.target.value)} />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs text-[#475A63] cursor-pointer">
                    <input type="checkbox" checked={annPinned} onChange={(e) => setAnnPinned(e.target.checked)} className="accent-[#143542]" />
                    Pin to top
                  </label>
                  <Button type="submit" size="sm" disabled={isPending}>Publish</Button>
                </div>
              </form>
            ) : null}
            {announcements.length === 0 ? (
              <p className="text-xs text-[#54666E]">No announcements visible for this department.</p>
            ) : (
              <div className="space-y-2.5">
                {announcements.slice(0, 6).map((a) => (
                  <div key={a.id} className="rounded-xl bg-[#EAE3D3]/45 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {a.is_pinned ? <Badge tone="gold">Pinned</Badge> : null}
                        <Badge tone="neutral">{a.scope === 'workspace' ? 'All teams' : 'Team'}</Badge>
                      </div>
                      {canManage && a.scope === 'team' ? (
                        <button
                          type="button"
                          aria-label={`Delete ${a.title}`}
                          onClick={() => {
                            if (!window.confirm('Delete this announcement?')) return;
                            startTransition(async () => {
                              await deleteAnnouncementAction(a.id);
                              router.refresh();
                            });
                          }}
                          className="text-[#8E2723] hover:opacity-75 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                    <p className="font-semibold text-[#0B1D27]">{a.title}</p>
                    <p className="text-[#475A63]">{a.body}</p>
                    <p className="text-[10px] text-[#54666E] tabular-nums">
                      {a.author_name} · {formatZonedDateTime(a.published_at, timezone)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </LiquidGlass>

          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#0B1D27]/8 p-5 space-y-3">
            <h2 className="text-base font-semibold text-[#0B1D27]">Team Weekly Updates</h2>
            {updates.length === 0 ? (
              <p className="text-xs text-[#54666E]">No weekly updates visible yet.</p>
            ) : (
              <div className="space-y-2.5">
                {updates.slice(0, 6).map((u) => (
                  <div key={u.id} className="rounded-xl border border-[#0B1D27]/8 bg-[#EAE3D3]/45 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#0B1D27]">{u.member_name}</span>
                      <Badge tone={u.status === 'submitted' ? 'success' : 'warning'}>{u.status}</Badge>
                    </div>
                    <p className="mt-1 text-[#54666E]">Week of {formatReadableDate(u.week_start_date)}</p>
                    {u.stuck_md ? <p className="mt-1 text-[#9A3B12]">Stuck: {u.stuck_md}</p> : null}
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
