'use client';

import React, { useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import { DEMO_MEETINGS, INITIAL_DEMO_TASKS } from '@/lib/demo/sample-data';
import { formatShortDate } from '@/lib/format/labels';
import { Badge, Button, PageHeader } from '@/components/ui/primitives';

export default function DemoMeetingsPage() {
  const [convertedIds, setConvertedIds] = useState<Record<string, string>>({
    'dai-1': 'DEMO-102',
  });
  const meeting = DEMO_MEETINGS[0]!;

  // Generate next sequential demo code dynamically instead of hardcoding DEMO-107 (TD-23 fix)
  const nextDemoCode = () => {
    const existingNums = [
      ...INITIAL_DEMO_TASKS.map((t) => Number(t.code.replace(/\D+/g, '')) || 0),
      ...Object.values(convertedIds).map((c) => Number(c.replace(/\D+/g, '')) || 0),
    ];
    return `DEMO-${Math.max(100, ...existingNums) + 1}`;
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Meetings"
        description="Structured agendas, decisions, and duplicate-safe conversion from action items into tasks."
      />

      <article className="veyra-card rounded-[20px] p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">{meeting.teamName}</Badge>
          <span className="text-xs font-medium text-[#54666E]">{meeting.whenLabel}</span>
        </div>
        <h2
          className="mt-2 text-3xl font-medium text-[#0B1D27]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {meeting.title}
        </h2>

        {/* Clean 2-column split using subtle hairline & cream wash (zero 3-level nested borders!) */}
        <div className="mt-5 grid grid-cols-1 gap-6 border-t border-[#0B1D27]/8 pt-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#7A5C27]">
                Agenda
              </h3>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#0B1D27]">
                {meeting.agenda}
              </p>
            </div>
            <div className="border-t border-[#0B1D27]/8 pt-4">
              <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#143542]">
                Decisions
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#475A63]">{meeting.decisions}</p>
            </div>
          </div>

          <div className="lg:col-span-6">
            <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#143542]">
              Action Items
            </h3>
            <div className="mt-2 divide-y divide-[#0B1D27]/8 rounded-2xl bg-[#EAE3D3]/45 px-4">
              {meeting.actionItems.map((item) => {
                const code = convertedIds[item.id];
                return (
                  <div key={item.id} className="py-4 space-y-2">
                    <p className="text-sm font-medium text-[#0B1D27]">{item.description}</p>
                    <p className="text-xs text-[#54666E]">
                      {item.ownerLabel} · {item.teamName} · Due {formatShortDate(item.dueDate)}
                    </p>
                    {code ? (
                      <Badge tone="success">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Linked {code}
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="teal"
                        onClick={() =>
                          setConvertedIds((p) => ({ ...p, [item.id]: nextDemoCode() }))
                        }
                      >
                        <Plus className="h-3.5 w-3.5" /> Convert to task
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
