'use client';

import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, List } from 'lucide-react';
import { type DemoContentItem } from '@/lib/demo/sample-data';
import { useDemoWorkspace } from '@/components/features/demo/demo-context';
import { formatAccountKind, formatContentStage, formatPlatform, formatShortDate } from '@/lib/format/labels';
import { Badge, PageHeader } from '@/components/ui/primitives';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { cn } from '@/lib/utils';
import type { ContentStage } from '@/types/database';

const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function stageTone(stage: DemoContentItem['stage']) {
  if (stage === 'posted') return 'success' as const;
  if (stage === 'approval') return 'warning' as const;
  if (stage === 'edit' || stage === 'script') return 'info' as const;
  return 'neutral' as const;
}

export default function DemoContentPage() {
  const { contentItems, updateContentStage } = useDemoWorkspace();
  const [stage, setStage] = useState('all');
  const [view, setView] = useState<'month' | 'list'>('month');
  const [monthOffset, setMonthOffset] = useState(0); // Centered on Dec 2026 sample data
  const [selectedItemId, setSelectedItemId] = useState<string | null>(contentItems[0]?.id ?? null);
  const selectedItem = contentItems.find((c) => c.id === selectedItemId) ?? contentItems[0] ?? null;

  const baseYear = 2026;
  const baseMonth = 11 + monthOffset; // 0-indexed: 11 = December
  const viewDate = useMemo(() => new Date(Date.UTC(baseYear, baseMonth, 1)), [baseMonth]);
  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(viewDate);

  const filtered = useMemo(
    () =>
      [...contentItems]
        .filter((c) => stage === 'all' || c.stage === stage)
        .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate)),
    [contentItems, stage]
  );

  // Build 35/42 Mon-Sun month cells
  const calendarCells = useMemo(() => {
    const year = viewDate.getUTCFullYear();
    const month = viewDate.getUTCMonth();
    const first = new Date(Date.UTC(year, month, 1));
    const startOffset = (first.getUTCDay() + 6) % 7; // Mon = 0
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
    return Array.from({ length: totalCells }, (_, i) => {
      const dt = new Date(Date.UTC(year, month, i - startOffset + 1));
      const iso = dt.toISOString().slice(0, 10);
      return {
        iso,
        day: dt.getUTCDate(),
        inMonth: dt.getUTCMonth() === month,
        isToday: iso === '2026-12-29',
        items: filtered.filter((c) => c.scheduledDate === iso),
      };
    });
  }, [viewDate, filtered]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Content Calendar"
        description="Editorial pipeline across VEYRA Official and Founder channels. Manual publishing only."
        actions={
          <SegmentedControl
            layoutId="demo-content-view"
            ariaLabel="Content view mode"
            value={view}
            onValueChange={setView}
            options={[
              { value: 'month', label: 'Month', icon: <CalendarIcon className="h-3.5 w-3.5" /> },
              { value: 'list', label: 'Pipeline', icon: <List className="h-3.5 w-3.5" /> },
            ]}
          />
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['all', 'idea', 'script', 'edit', 'approval', 'posted'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStage(s)}
              className={cn(
                'min-h-[34px] rounded-full px-3 text-xs font-medium transition-colors cursor-pointer',
                stage === s
                  ? 'bg-[#143542] text-[#F4EFE3]'
                  : 'bg-[#EAE3D3]/80 text-[#475A63] hover:bg-[#DCEBE7] hover:text-[#143542]'
              )}
            >
              {s === 'all' ? 'All stages' : formatContentStage(s)}
            </button>
          ))}
        </div>

        {view === 'month' ? (
          <div className="veyra-lg-control inline-flex items-center gap-1 rounded-full p-1">
            <button
              type="button"
              onClick={() => setMonthOffset((m) => m - 1)}
              aria-label="Previous month"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#143542] hover:bg-[#DCEBE7] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setMonthOffset(0)}
              className="min-w-[132px] px-2 text-center text-xs font-semibold text-[#0B1D27] cursor-pointer"
            >
              {monthLabel}
            </button>
            <button
              type="button"
              onClick={() => setMonthOffset((m) => m + 1)}
              aria-label="Next month"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#143542] hover:bg-[#DCEBE7] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        ) : null}
      </div>

      {view === 'month' ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div className="veyra-card overflow-x-auto rounded-[18px] xl:col-span-8">
            <div className="min-w-[640px]">
              <div className="grid grid-cols-7 border-b border-[#0B1D27]/8 bg-[#EAE3D3]/55">
                {WEEKDAYS_SHORT.map((d) => (
                  <div key={d} className="px-2.5 py-2 text-[11px] font-semibold text-[#475A63]">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-[#0B1D27]/7">
                {calendarCells.map((cell) => (
                  <div
                    key={cell.iso}
                    className={cn(
                      'min-h-[92px] p-2 transition-colors',
                      cell.inMonth ? 'bg-[#FCF9F2]' : 'bg-[#EAE3D3]/38 text-[#54666E]'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium tabular-nums',
                          cell.isToday
                            ? 'bg-[#143542] font-semibold text-[#F4EFE3]'
                            : cell.inMonth
                            ? 'text-[#0B1D27]'
                            : 'text-[#54666E]'
                        )}
                      >
                        {cell.day}
                      </span>
                    </div>
                    <div className="mt-1.5 space-y-1">
                      {cell.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedItemId(item.id)}
                          className={cn(
                            'w-full rounded-lg px-1.5 py-1 text-left text-[11px] font-medium leading-tight transition-colors cursor-pointer truncate',
                            selectedItem?.id === item.id
                              ? 'bg-[#143542] text-[#F4EFE3]'
                              : item.stage === 'posted'
                              ? 'bg-[#E1F2EB] text-[#165E44] hover:bg-[#CBE8DC]'
                              : item.stage === 'approval'
                              ? 'bg-[#FAF0D7] text-[#7A520B] hover:bg-[#F3E2B8]'
                              : 'bg-[#DCEBE7] text-[#143542] hover:bg-[#C6DFD8]'
                          )}
                          title={item.title}
                        >
                          {item.title.replace(' (Sample)', '')}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <aside className="veyra-card rounded-[18px] p-5 xl:col-span-4">
            {selectedItem ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={stageTone(selectedItem.stage)}>
                    {formatContentStage(selectedItem.stage)}
                  </Badge>
                  <Badge tone="gold">{formatAccountKind(selectedItem.accountType)}</Badge>
                </div>
                <h2
                  className="text-2xl font-medium leading-snug text-[#0B1D27]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {selectedItem.title}
                </h2>
                <p className="text-sm leading-relaxed text-[#475A63]">{selectedItem.caption}</p>
                <dl className="grid grid-cols-2 gap-3 border-t border-[#0B1D27]/8 pt-3 text-xs">
                  <div>
                    <dt className="text-[#54666E]">Scheduled</dt>
                    <dd className="mt-0.5 font-semibold text-[#0B1D27] tabular-nums">
                      {formatShortDate(selectedItem.scheduledDate)} IST
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#54666E]">Platform</dt>
                    <dd className="mt-0.5 font-semibold text-[#0B1D27]">
                      {formatPlatform(selectedItem.platform)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#54666E]">Account</dt>
                    <dd className="mt-0.5 font-semibold text-[#0B1D27]">{selectedItem.accountName}</dd>
                  </div>
                  <div>
                    <dt className="text-[#54666E]">Assignee</dt>
                    <dd className="mt-0.5 font-semibold text-[#0B1D27]">{selectedItem.assigneeLabel}</dd>
                  </div>
                </dl>
                <div className="border-t border-[#0B1D27]/8 pt-3">
                  <label htmlFor="demo-stage-sel" className="text-[11px] font-semibold text-[#54666E]">
                    Move editorial stage (syncs Month &amp; Pipeline)
                  </label>
                  <select
                    id="demo-stage-sel"
                    value={selectedItem.stage}
                    onChange={(e) => updateContentStage(selectedItem.id, e.target.value as ContentStage)}
                    className="mt-1.5 w-full rounded-xl border border-[#0B1D27]/12 bg-[#EAE3D3]/60 px-3 py-2 text-xs font-medium text-[#0B1D27]"
                  >
                    {(['idea', 'script', 'edit', 'approval', 'posted'] as const).map((s) => (
                      <option key={s} value={s}>{formatContentStage(s)}</option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <p className="text-sm text-[#54666E]">Select a scheduled item to preview details.</p>
            )}
          </aside>
        </div>
      ) : (
        <div className="veyra-card divide-y divide-[#0B1D27]/7 rounded-[18px]">
          {filtered.map((item) => (
            <div key={item.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={stageTone(item.stage)}>{formatContentStage(item.stage)}</Badge>
                  <Badge tone="gold">{formatAccountKind(item.accountType)}</Badge>
                  <span className="text-sm font-semibold text-[#0B1D27]">{item.title}</span>
                </div>
                <p className="mt-1 text-xs text-[#54666E]">
                  {item.accountName} · {formatPlatform(item.platform)} · {item.assigneeLabel}
                </p>
              </div>
              <span className="shrink-0 text-xs font-semibold text-[#143542] tabular-nums">
                {formatShortDate(item.scheduledDate)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
