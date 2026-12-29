'use client';

import React, { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { Archive, Calendar as CalendarIcon, ChevronLeft, ChevronRight, ExternalLink, List, Plus, RotateCcw, X } from 'lucide-react';
import { createContentAccountAction, setContentItemArchivedAction, upsertContentItemAction } from '@/app/actions/workspace';
import { CONTENT_PLATFORMS, CONTENT_STAGES } from '@/lib/constants';
import { formatAccountKind, formatContentStage, formatPlatform, toDateKeyInTz, toDateTimeLocalInTz } from '@/lib/format/labels';
import { addDaysToDateString, formatZonedDateTime, getTodayDateString, getWeekStartDateString } from '@/lib/timezone';
import { cn } from '@/lib/utils';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Label,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui/primitives';
import type {
  ContentAccountRow,
  ContentAccountType,
  ContentItemRow,
  ContentPlatform,
  ContentStage,
  MemberSummary,
} from '@/types/database';

function stageTone(stage: ContentStage) {
  if (stage === 'posted') return 'success' as const;
  if (stage === 'approval') return 'warning' as const;
  if (stage === 'edit') return 'gold' as const;
  if (stage === 'script') return 'info' as const;
  return 'neutral' as const;
}

export function ContentCalendarClient({
  accounts,
  items,
  members,
  canEdit,
  canManageAccounts,
  timezone,
  showArchived = false,
  openNewOnLoad = false,
}: {
  accounts: ContentAccountRow[];
  items: ContentItemRow[];
  members: MemberSummary[];
  canEdit: boolean;
  canManageAccounts: boolean;
  timezone: string;
  showArchived?: boolean;
  openNewOnLoad?: boolean;
}) {
  const router = useRouter();
  const [view, setView] = useState<'month' | 'week' | 'list'>('month');
  const [monthOffset, setMonthOffset] = useState(0);
  const [stageFilter, setStageFilter] = useState('all');
  const [accountFilter, setAccountFilter] = useState('all');
  const [platformFilter, setPlatformFilter] = useState('all');
  const [selectedItem, setSelectedItem] = useState<ContentItemRow | null>(null);
  const [itemModalOpen, setItemModalOpen] = useState(openNewOnLoad && canEdit && accounts.length > 0);
  const [accModalOpen, setAccModalOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Content item form state
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [platform, setPlatform] = useState<ContentPlatform>(accounts[0]?.platform ?? 'linkedin');
  const [assigneeId, setAssigneeId] = useState('');
  const [caption, setCaption] = useState('');
  const [scriptNotes, setScriptNotes] = useState('');
  const [externalLink, setExternalLink] = useState('');
  const [scheduledFor, setScheduledFor] = useState('');
  const [stage, setStage] = useState<ContentStage>('idea');

  // Account form state
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<ContentAccountType>('official');
  const [accPlatform, setAccPlatform] = useState<ContentPlatform>('linkedin');
  const [accHandle, setAccHandle] = useState('');

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (stageFilter !== 'all' && item.stage !== stageFilter) return false;
      if (accountFilter !== 'all' && item.account_id !== accountFilter) return false;
      if (platformFilter !== 'all' && item.platform !== platformFilter) return false;
      return true;
    });
  }, [items, stageFilter, accountFilter, platformFilter]);

  const todayStr = getTodayDateString(timezone);
  const [baseYear = 2026, baseMonth = 1] = todayStr.split('-').map(Number);
  const monthDays = useMemo(() => {
    const first = new Date(Date.UTC(baseYear, baseMonth - 1 + monthOffset, 1));
    const y = first.getUTCFullYear();
    const m = first.getUTCMonth() + 1;
    const last = new Date(Date.UTC(y, m, 0));
    const days: string[] = [];
    for (let d = 1; d <= last.getUTCDate(); d++) {
      days.push(
        `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      );
    }
    return {
      label: first.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
      days,
      leadOffset: (first.getUTCDay() + 6) % 7,
    };
  }, [baseYear, baseMonth, monthOffset]);

  const weekDays = useMemo(() => {
    const start = getWeekStartDateString(timezone);
    return Array.from({ length: 7 }, (_, i) => addDaysToDateString(start, i));
  }, [timezone]);

  const openEditItem = (item?: ContentItemRow) => {
    setErr(null);
    if (item) {
      setEditingId(item.id);
      setTitle(item.title);
      setAccountId(item.account_id);
      setPlatform(item.platform);
      setAssigneeId(item.assignee_id ?? '');
      setCaption(item.caption ?? '');
      setScriptNotes(item.script_notes ?? '');
      setExternalLink(item.external_link ?? '');
      setScheduledFor(item.scheduled_for ? toDateTimeLocalInTz(item.scheduled_for, timezone) : '');
      setStage(item.stage);
    } else {
      setEditingId(undefined);
      setTitle('');
      setAccountId(accounts[0]?.id ?? '');
      setPlatform(accounts[0]?.platform ?? 'linkedin');
      setAssigneeId('');
      setCaption('');
      setScriptNotes('');
      setExternalLink('');
      setScheduledFor('');
      setStage('idea');
    }
    setItemModalOpen(true);
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    startTransition(async () => {
      const res = await upsertContentItemAction({
        id: editingId,
        title,
        accountId,
        platform,
        assigneeId: assigneeId || null,
        caption: caption || null,
        scriptNotes: scriptNotes || null,
        externalLink: externalLink || null,
        scheduledFor: scheduledFor || null,
        stage,
      });
      if (!res.ok) {
        setErr(res.error ?? 'Failed to save content item.');
        return;
      }
      setItemModalOpen(false);
      setSelectedItem(null);
      router.refresh();
    });
  };

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    startTransition(async () => {
      const res = await createContentAccountAction({
        name: accName,
        accountType: accType,
        platform: accPlatform,
        handle: accHandle || null,
      });
      if (!res.ok) {
        setErr(res.error ?? 'Could not add content account.');
        return;
      }
      setAccName('');
      setAccHandle('');
      setAccModalOpen(false);
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Editorial Production · Manual Posting"
        title="Content Calendar"
        description="Plan Official VEYRA and Founder accounts across Idea → Script → Edit → Approval → Posted. Publishing stays manual."
        actions={
          <>
            <div className="inline-flex rounded-full border border-[#0B1D27]/12 bg-[#EAE3D3]/80 p-1">
              {(['month', 'week', 'list'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={cn(
                    'inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 text-xs font-medium capitalize cursor-pointer',
                    view === v ? 'bg-[#143542] text-[#F4EFE3]' : 'text-[#475A63]'
                  )}
                >
                  {v === 'list' ? <List className="h-3.5 w-3.5" /> : <CalendarIcon className="h-3.5 w-3.5" />}
                  {v}
                </button>
              ))}
            </div>
            <Link
              href={showArchived ? '/content' : '/content?archived=1'}
              className="veyra-lg-control inline-flex min-h-[38px] items-center rounded-full px-3 text-xs font-medium text-[#143542] hover:bg-[#DCEBE7]"
            >
              {showArchived ? 'Hide archived' : 'Archived'}
            </Link>
            {canManageAccounts ? (
              <Button size="sm" variant="secondary" onClick={() => setAccModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Account
              </Button>
            ) : null}
            {canEdit && accounts.length > 0 ? (
              <Button size="sm" onClick={() => openEditItem()}>
                <Plus className="h-3.5 w-3.5" /> Content Item
              </Button>
            ) : null}
          </>
        }
      />

      {err ? (
        <div role="alert" className="rounded-xl border border-[#8E2723]/25 bg-[#FCE8E6] px-4 py-2.5 text-xs text-[#8E2723]">
          {err}
        </div>
      ) : null}

      {/* Filters */}
      <LiquidGlass preset="vessel" className="rounded-[18px] border border-[#0B1D27]/8 p-3.5">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <Select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} aria-label="Filter by stage">
            <option value="all">All stages</option>
            {CONTENT_STAGES.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </Select>
          <Select value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)} aria-label="Filter by account">
            <option value="all">All accounts (Official & Founder)</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.account_type})
              </option>
            ))}
          </Select>
          <Select value={platformFilter} onChange={(e) => setPlatformFilter(e.target.value)} aria-label="Filter by platform">
            <option value="all">All platforms</option>
            {CONTENT_PLATFORMS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </Select>
        </div>
      </LiquidGlass>

      {accounts.length === 0 ? (
        <EmptyState
          icon={<CalendarIcon className="h-5 w-5" />}
          title="No content accounts configured."
          description="Add your official VEYRA or founder social accounts to begin planning posts."
          action={
            canManageAccounts ? (
              <Button size="sm" onClick={() => setAccModalOpen(true)}>
                <Plus className="h-4 w-4" /> Add first account
              </Button>
            ) : null
          }
        />
      ) : view === 'month' ? (
        <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#0B1D27]/10 p-4 overflow-x-auto">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#0B1D27]">{monthDays.label}</h2>
            <div className="veyra-lg-control inline-flex items-center gap-1 rounded-full p-1">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setMonthOffset((v) => v - 1)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#143542] hover:bg-[#DCEBE7] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setMonthOffset(0)}
                className="px-2.5 text-xs font-semibold text-[#0B1D27] cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setMonthOffset((v) => v + 1)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#143542] hover:bg-[#DCEBE7] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="min-w-[680px]">
            <div className="mb-2 grid grid-cols-7 text-center text-[11px] uppercase tracking-[0.12em] text-[#54666E]">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: monthDays.leadOffset }).map((_, i) => (
                <div key={`pad-${i}`} className="min-h-[92px] rounded-xl bg-transparent" />
              ))}
              {monthDays.days.map((dayStr) => {
                const dayItems = filtered.filter((it) => toDateKeyInTz(it.scheduled_for, timezone) === dayStr);
                const isToday = dayStr === todayStr;
                return (
                  <div
                    key={dayStr}
                    className={cn(
                      'min-h-[92px] rounded-xl border p-2',
                      isToday ? 'border-[#143542]/45 bg-[#FBF3E0]' : 'border-[#0B1D27]/8 bg-[#EAE3D3]/40'
                    )}
                  >
                    <p className="text-[11px] font-medium text-[#475A63] tabular-nums">
                      {Number(dayStr.slice(-2))}
                    </p>
                    <div className="mt-1 space-y-1">
                      {dayItems.map((it) => (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() => setSelectedItem(it)}
                          className="block w-full truncate rounded-lg border border-[#143542]/16 bg-[#DCEBE7] px-1.5 py-1 text-left text-[10px] text-[#0B1D27] hover:border-[#143542]/35 cursor-pointer"
                        >
                          {it.title}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </LiquidGlass>
      ) : view === 'week' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
          {weekDays.map((dayStr) => {
            const dayItems = filtered.filter((it) => toDateKeyInTz(it.scheduled_for, timezone) === dayStr);
            return (
              <LiquidGlass
                key={dayStr}
                preset="vessel"
                className={cn(
                  'min-h-[160px] rounded-[16px] border p-3',
                  dayStr === todayStr ? 'border-[#143542]/35' : 'border-[#0B1D27]/8'
                )}
              >
                <p className="text-xs font-semibold text-[#7A5C27] tabular-nums">{dayStr}</p>
                <div className="mt-2 space-y-2">
                  {dayItems.length === 0 ? (
                    <p className="text-[11px] text-[#54666E]">No posts</p>
                  ) : (
                    dayItems.map((it) => (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => setSelectedItem(it)}
                        className="w-full rounded-xl border border-[#0B1D27]/8 bg-[#EAE3D3]/50 p-2 text-left text-xs hover:border-[#143542]/30 cursor-pointer"
                      >
                        <p className="font-medium text-[#0B1D27]">{it.title}</p>
                        <Badge tone={stageTone(it.stage)} className="mt-1 capitalize">
                          {it.stage}
                        </Badge>
                      </button>
                    ))
                  )}
                </div>
              </LiquidGlass>
            );
          })}
        </div>
      ) : (
        <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#0B1D27]/8 divide-y divide-[#0B1D27]/7">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#54666E]">No content items match filters.</div>
          ) : (
            filtered.map((it) => (
              <button
                key={it.id}
                type="button"
                onClick={() => setSelectedItem(it)}
                className="flex w-full flex-col gap-2 p-4 text-left hover:bg-[#EAE3D3]/35 sm:flex-row sm:items-center sm:justify-between cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#0B1D27]">{it.title}</p>
                  <p className="mt-0.5 text-xs text-[#54666E]">
                    {it.account_name} ({formatAccountKind(it.account_type)}) · {formatPlatform(it.platform)} ·{' '}
                    {it.assignee_name ?? 'Unassigned'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={stageTone(it.stage)}>
                      {formatContentStage(it.stage)}
                    </Badge>
                  <span className="text-xs text-[#475A63] tabular-nums">
                    {it.scheduled_for ? formatZonedDateTime(it.scheduled_for, timezone) : 'Unscheduled'}
                  </span>
                </div>
              </button>
            ))
          )}
        </LiquidGlass>
      )}

      {/* Preview Drawer */}
      <AnimatePresence>
        {selectedItem ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedItem(null)}
            className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="h-full w-full max-w-md"
            >
              <LiquidGlass preset="modal" className="h-full overflow-y-auto border-l border-[#0B1D27]/10 p-6 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge tone={stageTone(selectedItem.stage)} className="capitalize">
                      {selectedItem.stage}
                    </Badge>
                    <h2 className="mt-2 text-2xl font-medium text-[#0B1D27]" style={{ fontFamily: 'var(--font-display)' }}>
                      {selectedItem.title}
                    </h2>
                    <p className="mt-1 text-xs text-[#54666E]">
                      {selectedItem.account_name} · {selectedItem.platform}
                    </p>
                  </div>
                  <button type="button" onClick={() => setSelectedItem(null)} className="cursor-pointer text-[#54666E]">
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {selectedItem.caption ? (
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A5C27]">Caption</p>
                    <p className="mt-1 whitespace-pre-wrap rounded-xl bg-[#EAE3D3]/50 p-3 text-sm text-[#0B1D27]">
                      {selectedItem.caption}
                    </p>
                  </div>
                ) : null}

                {selectedItem.script_notes ? (
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A5C27]">Script / Notes</p>
                    <p className="mt-1 whitespace-pre-wrap rounded-xl bg-[#EAE3D3]/50 p-3 text-xs text-[#475A63]">
                      {selectedItem.script_notes}
                    </p>
                  </div>
                ) : null}

                {selectedItem.external_link ? (
                  <a
                    href={selectedItem.external_link}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-[#7A5C27] underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Open asset link
                  </a>
                ) : null}

                <p className="text-xs text-[#54666E]">
                  Scheduled:{' '}
                  {selectedItem.scheduled_for
                    ? formatZonedDateTime(selectedItem.scheduled_for, timezone)
                    : 'Not scheduled yet'}
                </p>

                {canEdit ? (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => {
                        const target = selectedItem;
                        setSelectedItem(null);
                        openEditItem(target);
                      }}
                    >
                      Edit content item
                    </Button>
                    {canManageAccounts ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={isPending}
                        onClick={() => {
                          const target = selectedItem;
                          const nextArchived = !target.archived_at;
                          if (nextArchived && !window.confirm('Archive this content item?')) return;
                          startTransition(async () => {
                            const res = await setContentItemArchivedAction({
                              id: target.id,
                              archived: nextArchived,
                            });
                            if (!res.ok) {
                              setErr(res.error ?? 'Archive update failed.');
                              return;
                            }
                            setSelectedItem(null);
                            router.refresh();
                          });
                        }}
                      >
                        {selectedItem.archived_at ? (
                          <><RotateCcw className="h-3.5 w-3.5" /> Restore</>
                        ) : (
                          <><Archive className="h-3.5 w-3.5" /> Archive</>
                        )}
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </LiquidGlass>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Content Item Modal */}
      <AnimatePresence>
        {itemModalOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setItemModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[90svh] overflow-y-auto"
            >
              <LiquidGlass preset="modal" className="rounded-[24px] border border-[#0B1D27]/12 p-6">
                <h2 className="mb-4 text-2xl font-medium text-[#0B1D27]" style={{ fontFamily: 'var(--font-display)' }}>
                  {editingId ? 'Edit Content Item' : 'New Content Item'}
                </h2>
                <form onSubmit={handleSaveItem} className="space-y-3.5">
                  <div className="space-y-1">
                    <Label htmlFor="ci-title">Title</Label>
                    <Input id="ci-title" required value={title} onChange={(e) => setTitle(e.target.value)} />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="ci-acc">Account</Label>
                      <Select id="ci-acc" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>{a.name}</option>
                        ))}
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="ci-plat">Platform</Label>
                      <Select id="ci-plat" value={platform} onChange={(e) => setPlatform(e.target.value as ContentPlatform)}>
                        {CONTENT_PLATFORMS.map((p) => (
                          <option key={p.id} value={p.id}>{p.label}</option>
                        ))}
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="ci-stage">Stage</Label>
                      <Select id="ci-stage" value={stage} onChange={(e) => setStage(e.target.value as ContentStage)}>
                        {CONTENT_STAGES.map((s) => (
                          <option key={s.id} value={s.id}>{s.label}</option>
                        ))}
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="ci-date">Scheduled Date/Time</Label>
                      <Input
                        id="ci-date"
                        type="datetime-local"
                        value={scheduledFor}
                        onChange={(e) => setScheduledFor(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ci-assign">Assignee</Label>
                    <Select id="ci-assign" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
                      <option value="">Unassigned</option>
                      {members.map((m) => (
                        <option key={m.memberId} value={m.memberId}>{m.fullName}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ci-cap">Caption</Label>
                    <Textarea id="ci-cap" rows={2} value={caption} onChange={(e) => setCaption(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ci-script">Script / Notes</Label>
                    <Textarea id="ci-script" rows={3} value={scriptNotes} onChange={(e) => setScriptNotes(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ci-link">External Asset Link (Optional)</Label>
                    <Input id="ci-link" type="url" placeholder="https://…" value={externalLink} onChange={(e) => setExternalLink(e.target.value)} />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="ghost" onClick={() => setItemModalOpen(false)}>Cancel</Button>
                    <Button type="submit" disabled={isPending}>Save item</Button>
                  </div>
                </form>
              </LiquidGlass>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Content Account Modal */}
      <AnimatePresence>
        {accModalOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAccModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          >
            <motion.div onClick={(e) => e.stopPropagation()} className="w-full max-w-md">
              <LiquidGlass preset="modal" className="rounded-[24px] border border-[#0B1D27]/12 p-6">
                <h2 className="mb-4 text-2xl font-medium text-[#0B1D27]" style={{ fontFamily: 'var(--font-display)' }}>
                  Add Content Account
                </h2>
                <form onSubmit={handleCreateAccount} className="space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor="ac-name">Account Name</Label>
                    <Input id="ac-name" required placeholder="e.g. VEYRA Official" value={accName} onChange={(e) => setAccName(e.target.value)} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="ac-type">Type</Label>
                      <Select id="ac-type" value={accType} onChange={(e) => setAccType(e.target.value as ContentAccountType)}>
                        <option value="official">Official VEYRA</option>
                        <option value="founder">Founder</option>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="ac-plat">Platform</Label>
                      <Select id="ac-plat" value={accPlatform} onChange={(e) => setAccPlatform(e.target.value as ContentPlatform)}>
                        {CONTENT_PLATFORMS.map((p) => (
                          <option key={p.id} value={p.id}>{p.label}</option>
                        ))}
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ac-handle">Handle (Optional)</Label>
                    <Input id="ac-handle" placeholder="@veyra" value={accHandle} onChange={(e) => setAccHandle(e.target.value)} />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="ghost" onClick={() => setAccModalOpen(false)}>Cancel</Button>
                    <Button type="submit" disabled={isPending}>Add account</Button>
                  </div>
                </form>
              </LiquidGlass>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
