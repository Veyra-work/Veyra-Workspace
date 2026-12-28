import React from 'react';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import { Badge, Label, PageHeader, Textarea } from '@/components/ui/primitives';

export default function DemoUpdatesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Asia/Kolkata · Friday 18:00 IST (Sample)"
        title="Weekly Updates (Demo)"
        description="Read-only preview of the Done / Doing / Stuck reporting workflow. Submissions are disabled in demo mode."
        actions={<Badge tone="warning">Read-Only Sample</Badge>}
      />
      <LiquidGlass preset="vessel" className="rounded-[22px] border border-[#F4EFE3]/12 p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label>Done</Label>
            <Textarea readOnly rows={5} value="• Finalized typography contrast tokens (Sample)\n• Completed initial team structure draft (Sample)" />
          </div>
          <div className="space-y-1.5">
            <Label>Doing</Label>
            <Textarea readOnly rows={5} value="• Reviewing onboarding walkthrough steps (Sample)\n• Preparing launch teaser script (Sample)" />
          </div>
          <div className="space-y-1.5">
            <Label>Stuck</Label>
            <Textarea readOnly rows={5} value="• Waiting on sample copy sign-off before PDF export (Sample)" />
          </div>
        </div>
      </LiquidGlass>
    </div>
  );
}
