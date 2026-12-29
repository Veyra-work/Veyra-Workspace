'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Bell, CheckCheck, Clock } from 'lucide-react';
import { markAllNotificationsReadAction, markNotificationReadAction } from '@/app/actions/workspace';
import { formatZonedDateTime } from '@/lib/timezone';
import { formatNotificationType } from '@/lib/format/labels';
import { cn } from '@/lib/utils';
import { Badge, Button, EmptyState, PageHeader } from '@/components/ui/primitives';
import { SegmentedControl } from '@/components/ui/segmented-control';
import type { NotificationRow } from '@/types/database';

export function NotificationsClient({
  initialItems,
  timezone,
}: {
  initialItems: NotificationRow[];
  timezone: string;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<'all' | 'unread' | 'task_blocked'>('all');
  const [items, setItems] = useState(initialItems);
  const [prevInitial, setPrevInitial] = useState(initialItems);
  const [, startTransition] = useTransition();

  // Re-sync whenever server props refresh (UI-18 fix)
  if (prevInitial !== initialItems) {
    setPrevInitial(initialItems);
    setItems(initialItems);
  }

  const unreadCount = items.filter((n) => !n.read_at).length;

  const filtered = items.filter((n) => {
    if (filter === 'unread') return !n.read_at;
    if (filter === 'task_blocked') return n.type === 'task_blocked';
    return true;
  });

  const handleRead = (n: NotificationRow) => {
    if (!n.read_at) {
      setItems((prev) =>
        prev.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x))
      );
      startTransition(() => {
        void markNotificationReadAction(n.id);
      });
    }
    if (n.action_url) router.push(n.action_url);
  };

  const handleMarkAll = () => {
    const now = new Date().toISOString();
    setItems((prev) => prev.map((x) => ({ ...x, read_at: x.read_at ?? now })));
    startTransition(() => {
      void markAllNotificationsReadAction();
    });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Notifications"
        description={`${unreadCount} unread in-app alert${unreadCount === 1 ? '' : 's'}.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              layoutId="notif-filter-pill"
              ariaLabel="Filter notifications"
              value={filter}
              onValueChange={setFilter}
              options={[
                { value: 'all', label: 'All' },
                { value: 'unread', label: 'Unread' },
                { value: 'task_blocked', label: 'Blocked' },
              ]}
            />
            {unreadCount > 0 ? (
              <Button size="sm" variant="secondary" onClick={handleMarkAll}>
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </Button>
            ) : null}
          </div>
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title="All caught up."
          description="Assignments, deadline reminders, overdue alerts, blocked escalations, and missing update notices appear here."
        />
      ) : (
        <div className="veyra-card divide-y divide-[#0B1D27]/7 rounded-[18px] overflow-hidden">
          {filtered.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => handleRead(n)}
              className={cn(
                'flex w-full items-start gap-3.5 px-5 py-4 text-left transition-colors hover:bg-[#EAE3D3]/45 cursor-pointer',
                !n.read_at && 'bg-[#DCEBE7]/30'
              )}
            >
              <span
                className={cn(
                  'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                  n.type === 'task_blocked'
                    ? 'bg-[#FDECE2] text-[#9A3B12]'
                    : n.type === 'task_overdue'
                    ? 'bg-[#FCE8E6] text-[#8E2723]'
                    : 'bg-[#DCEBE7] text-[#143542]'
                )}
              >
                {n.type === 'task_blocked' ? (
                  <AlertTriangle className="h-4 w-4" />
                ) : n.type === 'task_overdue' ? (
                  <Clock className="h-4 w-4" />
                ) : (
                  <Bell className="h-4 w-4" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-semibold text-[#0B1D27]">
                    {!n.read_at ? (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#C9A96B]" aria-label="Unread" />
                    ) : null}
                    {n.title}
                  </span>
                  <Badge tone={n.type === 'task_blocked' ? 'blocked' : n.type === 'task_overdue' ? 'overdue' : 'neutral'}>
                    {formatNotificationType(n.type)}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-[#475A63]">{n.body}</p>
                <p className="mt-1 text-xs text-[#54666E] tabular-nums">
                  {formatZonedDateTime(n.created_at, timezone)}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
