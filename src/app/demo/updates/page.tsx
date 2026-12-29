import React from 'react';
import { CalendarDays, CheckCircle2 } from 'lucide-react';
import { Badge, PageHeader } from '@/components/ui/primitives';

const SAMPLE_SECTIONS = [
  {
    key: 'done',
    title: 'Done',
    accent: 'bg-[#165E44]',
    items: [
      'Finalized typography contrast tokens for cream workspace (Sample)',
      'Completed initial three-department structure draft (Sample)',
    ],
  },
  {
    key: 'doing',
    title: 'Doing',
    accent: 'bg-[#143542]',
    items: [
      'Reviewing onboarding walkthrough steps with pilot testers (Sample)',
      'Preparing founding story launch teaser script (Sample)',
    ],
  },
  {
    key: 'stuck',
    title: 'Stuck',
    accent: 'bg-[#9A3B12]',
    items: [
      'Waiting on sample copy sign-off before exporting partner briefing PDF (Sample)',
    ],
  },
] as const;

export default function DemoUpdatesPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Weekly Updates"
        description="Structured Done, Doing, and Stuck check-ins evaluated in Asia/Kolkata."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="info">
              <CalendarDays className="h-3 w-3" /> Dec 21–27, 2026
            </Badge>
            <Badge tone="success">
              <CheckCircle2 className="h-3 w-3" /> Due Fri 18:00 IST
            </Badge>
          </div>
        }
      />

      {/* Editorial 3-column sheet — zero literal "\n" escapes and zero resize handles! (UI-04 / UI-14 fix) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {SAMPLE_SECTIONS.map((sec) => (
          <section key={sec.key} className="veyra-card overflow-hidden rounded-[18px]">
            <div className={`h-1 w-full ${sec.accent}`} />
            <div className="p-5">
              <h2
                className="text-sm font-bold text-[#0B1D27]"
                style={{ fontFamily: 'var(--font-ui)' }}
              >
                {sec.title}
              </h2>
              <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#475A63]">
                {sec.items.map((line, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${sec.accent}`} />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ))}
      </div>

      <p className="text-xs text-[#54666E]">
        Demo · Fictional data — submitting live weekly updates requires an authenticated member account.
      </p>
    </div>
  );
}
