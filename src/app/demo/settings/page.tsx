import React from 'react';
import { Award, Lock } from 'lucide-react';
import { THREE_D_CREDITS } from '@/lib/constants';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import { Badge, PageHeader } from '@/components/ui/primitives';

export default function DemoSettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Read-Only Preview"
        title="Settings (Demo)"
        description="Privileged controls (invitations, role assignment, workspace settings, and audit logs) are disabled inside Demo Mode."
      />
      <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F2C97D]/30 p-5 flex items-start gap-3">
        <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#F2C97D]" />
        <div className="text-sm text-[#C8C2B4]">
          <p className="font-semibold text-[#F4EFE3]">Security Isolation Active</p>
          <p className="mt-1 text-xs">
            No Supabase database queries, invitations, file uploads, or email sends are enabled in <code className="rounded bg-black/30 px-1">/demo</code>. Configure Supabase and sign in as the Workspace Owner to access real administration.
          </p>
        </div>
      </LiquidGlass>
      <LiquidGlass preset="vessel" className="rounded-[22px] border border-[#F4EFE3]/12 p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-[#C9A96B]" />
          <h2 className="text-lg font-semibold text-[#F4EFE3]">3D Asset Attribution & Licences</h2>
        </div>
        <div className="divide-y divide-[#F4EFE3]/10 text-xs">
          {THREE_D_CREDITS.map((c) => (
            <div key={c.title} className="py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#F4EFE3]">{c.title}</span>
                <Badge tone="gold">{c.licence}</Badge>
              </div>
              <p className="mt-0.5 text-[#C8C2B4]">{c.creator}</p>
              <p className="mt-1 text-[#9AA2A3]">{c.note}</p>
            </div>
          ))}
        </div>
      </LiquidGlass>
    </div>
  );
}
