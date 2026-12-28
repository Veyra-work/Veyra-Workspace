'use client';

import React, { useState } from 'react';
import { Calendar as CalendarIcon, List } from 'lucide-react';
import { DEMO_CONTENT_ITEMS } from '@/lib/demo/sample-data';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import { Badge, PageHeader } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

export default function DemoContentPage() {
  const [stage, setStage] = useState('all');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const filtered = DEMO_CONTENT_ITEMS.filter((c) => stage === 'all' || c.stage === stage);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Editorial Preview · Manual Posting Only"
        title="Content Calendar (Demo)"
        description="Official VEYRA and Founder accounts across Idea → Script → Edit → Approval → Posted."
        actions={
          <div className="inline-flex rounded-full border border-[#F4EFE3]/15 bg-[#09171E]/80 p-1">
            <button type="button" onClick={() => setView('grid')} className={cn('inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 text-xs cursor-pointer', view === 'grid' ? 'bg-[#C9A96B] text-[#091319] font-medium' : 'text-[#C8C2B4]')}>
              <CalendarIcon className="h-3.5 w-3.5" /> Cards
            </button>
            <button type="button" onClick={() => setView('list')} className={cn('inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 text-xs cursor-pointer', view === 'list' ? 'bg-[#C9A96B] text-[#091319] font-medium' : 'text-[#C8C2B4]')}>
              <List className="h-3.5 w-3.5" /> List
            </button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-2">
        {['all', 'idea', 'script', 'edit', 'approval', 'posted'].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStage(s)}
            className={cn(
              'min-h-[36px] rounded-full border px-3 text-xs capitalize cursor-pointer',
              stage === s ? 'border-[#C9A96B]/60 bg-[#C9A96B]/20 text-[#EBE0A0]' : 'border-[#F4EFE3]/15 text-[#C8C2B4]'
            )}
          >
            {s}
          </button>
        ))}
      </div>

      <div className={view === 'grid' ? 'grid grid-cols-1 gap-4 md:grid-cols-2' : 'space-y-3'}>
        {filtered.map((item) => (
          <LiquidGlass key={item.id} preset="vessel" className="rounded-[18px] border border-[#F4EFE3]/12 p-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <Badge tone={item.stage === 'posted' ? 'success' : item.stage === 'approval' ? 'warning' : 'info'} className="capitalize">
                  {item.stage}
                </Badge>
                <Badge tone="gold">{item.accountType}</Badge>
              </div>
              <span className="text-xs text-[#9AA2A3] tabular-nums">{item.scheduledDate}</span>
            </div>
            <h2 className="text-lg font-semibold text-[#F4EFE3]">{item.title}</h2>
            <p className="text-xs text-[#C8C2B4]">{item.caption}</p>
            <p className="text-[11px] text-[#9AA2A3]">{item.accountName} · {item.platform} · {item.assigneeLabel}</p>
          </LiquidGlass>
        ))}
      </div>
    </div>
  );
}
