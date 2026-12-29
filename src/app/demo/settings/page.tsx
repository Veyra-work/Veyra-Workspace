import React from 'react';
import { Award, Lock } from 'lucide-react';
import { THREE_D_CREDITS } from '@/lib/constants';
import { Badge, PageHeader } from '@/components/ui/primitives';

export default function DemoSettingsPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        description="Administration controls (invitations, roles, workspace preferences, and audit logs) are restricted to the Workspace Owner."
      />

      <section className="veyra-card flex items-start gap-3.5 rounded-[18px] border-l-[3px] border-l-[#C9A96B] p-5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FAF0D7] text-[#7A520B]">
          <Lock className="h-4 w-4" />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-[#0B1D27]">Demo isolation active</h2>
          <p className="mt-1 text-sm leading-relaxed text-[#475A63]">
            This preview runs entirely in your browser using fictional sample data. Live member records, invitations, file uploads, and notifications stay protected behind invitation-only authentication.
          </p>
        </div>
      </section>

      <section className="veyra-card rounded-[18px] p-5 sm:p-6">
        <div className="flex items-center gap-2 pb-3 border-b border-[#0B1D27]/8">
          <Award className="h-4 w-4 text-[#7A5C27]" />
          <h2 className="text-base font-semibold text-[#0B1D27]" style={{ fontFamily: 'var(--font-ui)' }}>
            Credits & Licences
          </h2>
        </div>
        <div className="divide-y divide-[#0B1D27]/7">
          {THREE_D_CREDITS.map((c) => (
            <div key={c.title} className="py-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#0B1D27]">{c.title}</span>
                <Badge tone="gold">{c.licence}</Badge>
              </div>
              <p className="mt-0.5 text-xs font-medium text-[#143542]">{c.creator}</p>
              <p className="mt-1 text-xs leading-relaxed text-[#475A63]">{c.note}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
