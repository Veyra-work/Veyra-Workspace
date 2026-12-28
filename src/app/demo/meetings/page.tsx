'use client';

import React, { useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import { DEMO_MEETINGS } from '@/lib/demo/sample-data';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import { Badge, Button, PageHeader } from '@/components/ui/primitives';

export default function DemoMeetingsPage() {
  const [convertedIds, setConvertedIds] = useState<Record<string, string>>({
    'dai-1': 'DEMO-102',
  });
  const meeting = DEMO_MEETINGS[0]!;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Action-Item Conversion Preview"
        title="Meetings (Demo)"
        description="Click Convert to Task on a sample item to preview duplicate-safe local conversion (no database writes)."
      />
      <LiquidGlass preset="vessel" className="rounded-[22px] border border-[#F4EFE3]/12 p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">{meeting.teamName}</Badge>
          <span className="text-xs text-[#C8C2B4]">{meeting.whenLabel}</span>
        </div>
        <h2 className="text-3xl font-medium text-[#F4EFE3]" style={{ fontFamily: 'var(--font-display)' }}>
          {meeting.title}
        </h2>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl bg-[#09171E]/55 p-4 text-xs">
            <p className="font-semibold uppercase tracking-[0.12em] text-[#C9A96B]">Agenda</p>
            <p className="mt-2 whitespace-pre-wrap text-[#F4EFE3]">{meeting.agenda}</p>
            <p className="mt-4 font-semibold uppercase tracking-[0.12em] text-[#C9A96B]">Decisions</p>
            <p className="mt-1 text-[#C8C2B4]">{meeting.decisions}</p>
          </div>
          <div className="space-y-3">
            {meeting.actionItems.map((item) => {
              const code = convertedIds[item.id];
              return (
                <div key={item.id} className="rounded-xl border border-[#F4EFE3]/10 bg-[#09171E]/55 p-4 space-y-2">
                  <p className="text-sm text-[#F4EFE3]">{item.description}</p>
                  <p className="text-[11px] text-[#9AA2A3]">{item.ownerLabel} · {item.teamName} · Due {item.dueDate}</p>
                  {code ? (
                    <Badge tone="success">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Linked {code} (Duplicate Prevented)
                    </Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setConvertedIds((p) => ({ ...p, [item.id]: 'DEMO-107' }))}
                    >
                      <Plus className="h-3.5 w-3.5" /> Convert to task (local demo)
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </LiquidGlass>
    </div>
  );
}
