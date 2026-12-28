'use client';

import React, { useState } from 'react';
import { AlertTriangle, Bell, CheckCheck } from 'lucide-react';
import { INITIAL_DEMO_NOTIFICATIONS } from '@/lib/demo/sample-data';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import { Badge, Button, PageHeader } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

export default function DemoNotificationsPage() {
  const [items, setItems] = useState(INITIAL_DEMO_NOTIFICATIONS);
  const unread = items.filter((n) => !n.read).length;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Alerts Preview (Local Only)"
        title="Notifications (Demo)"
        description={`${unread} unread sample alert${unread === 1 ? '' : 's'}.`}
        actions={
          unread > 0 ? (
            <Button size="sm" variant="secondary" onClick={() => setItems((p) => p.map((n) => ({ ...n, read: true })))}>
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </Button>
          ) : null
        }
      />
      <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 divide-y divide-[#F4EFE3]/10">
        {items.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => setItems((p) => p.map((x) => (x.id === n.id ? { ...x, read: true } : x)))}
            className={cn('flex w-full items-start gap-3 p-4 text-left cursor-pointer', !n.read && 'bg-[#C9A96B]/8')}
          >
            {n.type === 'task_blocked' ? <AlertTriangle className="mt-0.5 h-4 w-4 text-[#FFAC6B]" /> : <Bell className="mt-0.5 h-4 w-4 text-[#C9A96B]" />}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#F4EFE3]">{n.title}</span>
                <Badge tone={n.type === 'task_blocked' ? 'blocked' : 'neutral'}>{n.type.replace(/_/g, ' ')}</Badge>
              </div>
              <p className="mt-1 text-xs text-[#C8C2B4]">{n.body}</p>
              <p className="mt-1 text-[11px] text-[#9AA2A3]">{n.when}</p>
            </div>
          </button>
        ))}
      </LiquidGlass>
    </div>
  );
}
