'use client';

import React from 'react';
import Link from 'next/link';
import { CheckCircle2, Plus } from 'lucide-react';
import { useDemoWorkspace } from '@/components/features/demo/demo-context';
import { formatShortDate } from '@/lib/format/labels';
import { Badge, Button, PageHeader } from '@/components/ui/primitives';

export default function DemoMeetingsPage() {
  const { meetings, convertActionItem } = useDemoWorkspace();
  const meeting = meetings[0]!;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Meetings"
        description="Structured agendas, decisions, and duplicate-safe conversion from action items into live demo tasks."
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
              {meeting.actionItems.map((item) => (
                <div key={item.id} className="py-4 space-y-2">
                  <p className="text-sm font-medium text-[#0B1D27]">{item.description}</p>
                  <p className="text-xs text-[#54666E]">
                    {item.ownerLabel} · {item.teamName} · Due {formatShortDate(item.dueDate)}
                  </p>
                  {item.convertedCode ? (
                    <Link href="/demo/tasks" className="inline-block">
                      <Badge tone="success">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Linked {item.convertedCode} (view board)
                      </Badge>
                    </Link>
                  ) : (
                    <Button
                      size="sm"
                      variant="teal"
                      onClick={() => convertActionItem(meeting.id, item.id)}
                    >
                      <Plus className="h-3.5 w-3.5" /> Convert to task
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
