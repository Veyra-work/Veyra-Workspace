'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Bell, CheckCheck, Clock } from 'lucide-react';
import { markAllNotificationsReadAction, markNotificationReadAction } from '@/app/actions/workspace';
import { formatZonedDateTime } from '@/lib/timezone';
import { cn } from '@/lib/utils';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import { Badge, Button, EmptyState, PageHeader } from '@/components/ui/primitives';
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
  const [, startTransition] = useTransition();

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
    <div className="space-y-5">
      <PageHeader
        eyebrow="Alerts & Reminders"
        title="Notifications"
        description={`${unreadCount} unread in-app alert${unreadCount === 1 ? '' : 's'}.`}
        actions={
          <>
            <div className="inline-flex rounded-full border border-[#F4EFE3]/15 bg-[#09171E]/80 p-1">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'unread', label: 'Unread' },
                  { id: 'task_blocked', label: 'Blocked' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFilter(t.id)}
                  className={cn(
                    'min-h-[34px] rounded-full px-3 text-xs font-medium cursor-pointer',
                    filter === t.id ? 'bg-[#C9A96B] text-[#091319]' : 'text-[#C8C2B4]'
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {unreadCount > 0 ? (
              <Button size="sm" variant="secondary" onClick={handleMarkAll}>
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </Button>
            ) : null}
          </>
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title="All caught up."
          description="Assignments, deadline reminders, overdue alerts, blocked escalations, and missing update notices appear here."
        />
      ) : (
        <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 divide-y divide-[#F4EFE3]/10">
          {filtered.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => handleRead(n)}
              className={cn(
                'flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-[#194152]/40 cursor-pointer',
                !n.read_at && 'bg-[#C9A96B]/8'
              )}
            >
              <div className="mt-0.5 shrink-0">
                {n.type === 'task_blocked' ? (
                  <AlertTriangle className="h-4 w-4 text-[#FFAC6B]" />
                ) : n.type === 'task_overdue' ? (
                  <Clock className="h-4 w-4 text-[#F5928C]" />
                ) : (
                  <Bell className="h-4 w-4 text-[#C9A96B]" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#F4EFE3]">{n.title}</span>
                  <div className="flex items-center gap-2">
                    <Badge tone={n.type === 'task_blocked' ? 'blocked' : n.type === 'task_overdue' ? 'overdue' : 'neutral'}>
                      {n.type.replace(/_/g, ' ')}
                    </Badge>
                    {!n.read_at ? <span className="h-2 w-2 rounded-full bg-[#C9A96B]" /> : null}
                  </div>
                </div>
                <p className="mt-1 text-xs text-[#C8C2B4]">{n.body}</p>
                <p className="mt-1 text-[11px] text-[#9AA2A3] tabular-nums">
                  {formatZonedDateTime(n.created_at, timezone)}
                </p>
              </div>
            </button>
          ))}
        </LiquidGlass>
      )}
    </div>
  );
}
