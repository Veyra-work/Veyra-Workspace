'use client';

import React, { useState } from 'react';
import { AlertTriangle, Bell, CheckCheck } from 'lucide-react';
import { INITIAL_DEMO_NOTIFICATIONS } from '@/lib/demo/sample-data';
import { formatNotificationType } from '@/lib/format/labels';
import { Badge, Button, PageHeader } from '@/components/ui/primitives';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { cn } from '@/lib/utils';

export default function DemoNotificationsPage() {
  const [items, setItems] = useState(INITIAL_DEMO_NOTIFICATIONS);
  const [filter, setFilter] = useState<'all' | 'unread' | 'blocked'>('all');
  const unread = items.filter((n) => !n.read).length;

  const visible = items.filter((n) => {
    if (filter === 'unread') return !n.read;
    if (filter === 'blocked') return n.type === 'task_blocked';
    return true;
  });

  return (
    <div className="space-y-4">
      <PageHeader
        title="Notifications"
        description={`${unread} unread sample alert${unread === 1 ? '' : 's'}. Click any item to mark it read locally.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              layoutId="demo-notif-filter"
              ariaLabel="Filter notifications"
              value={filter}
              onValueChange={setFilter}
              options={[
                { value: 'all', label: 'All' },
                { value: 'unread', label: 'Unread' },
                { value: 'blocked', label: 'Blocked' },
              ]}
            />
            {unread > 0 ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setItems((p) => p.map((n) => ({ ...n, read: true })))}
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="veyra-card divide-y divide-[#0B1D27]/7 rounded-[18px] overflow-hidden">
        {visible.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-[#54666E]">
            No notifications match this filter.
          </p>
        ) : (
          visible.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() =>
                setItems((p) => p.map((x) => (x.id === n.id ? { ...x, read: true } : x)))
              }
              className={cn(
                'flex w-full items-start gap-3.5 px-5 py-4 text-left transition-colors hover:bg-[#EAE3D3]/45 cursor-pointer',
                !n.read && 'bg-[#DCEBE7]/30'
              )}
            >
              <span
                className={cn(
                  'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                  n.type === 'task_blocked'
                    ? 'bg-[#FDECE2] text-[#9A3B12]'
                    : 'bg-[#DCEBE7] text-[#143542]'
                )}
              >
                {n.type === 'task_blocked' ? (
                  <AlertTriangle className="h-4 w-4" />
                ) : (
                  <Bell className="h-4 w-4" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-semibold text-[#0B1D27]">
                    {!n.read ? (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#C9A96B]" aria-label="Unread" />
                    ) : null}
                    {n.title}
                  </span>
                  <Badge tone={n.type === 'task_blocked' ? 'blocked' : n.type === 'task_due_tomorrow' ? 'warning' : 'neutral'}>
                    {formatNotificationType(n.type)}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-[#475A63]">{n.body}</p>
                <p className="mt-1 text-xs text-[#54666E]">{n.when}</p>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
