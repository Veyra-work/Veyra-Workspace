'use client';

import React, { createContext, useContext, useMemo, useState } from 'react';
import {
  DEMO_CONTENT_ITEMS,
  DEMO_MEETINGS,
  INITIAL_DEMO_NOTIFICATIONS,
  INITIAL_DEMO_TASKS,
  type DemoContentItem,
  type DemoMeeting,
  type DemoNotification,
  type DemoTask,
} from '@/lib/demo/sample-data';
import type { ContentStage, TaskStatus } from '@/types/database';

interface DemoContextValue {
  tasks: DemoTask[];
  contentItems: DemoContentItem[];
  meetings: DemoMeeting[];
  notifications: DemoNotification[];
  unreadCount: number;
  moveTask: (taskId: string, nextStatus: TaskStatus) => void;
  setTaskBlocked: (taskId: string, isBlocked: boolean, reason?: string) => void;
  convertActionItem: (meetingId: string, actionItemId: string) => string | null;
  updateContentStage: (itemId: string, stage: ContentStage) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
}

const DemoContext = createContext<DemoContextValue | null>(null);

export function DemoWorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [tasks, setTasks] = useState<DemoTask[]>(INITIAL_DEMO_TASKS);
  const [contentItems, setContentItems] = useState<DemoContentItem[]>(DEMO_CONTENT_ITEMS);
  const [meetings, setMeetings] = useState<DemoMeeting[]>(DEMO_MEETINGS);
  const [notifications, setNotifications] = useState<DemoNotification[]>(INITIAL_DEMO_NOTIFICATIONS);

  const value = useMemo<DemoContextValue>(() => {
    const moveTask = (taskId: string, nextStatus: TaskStatus) => {
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)));
    };

    const setTaskBlocked = (taskId: string, isBlocked: boolean, reason?: string) => {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? { ...t, isBlocked, blockerReason: isBlocked ? (reason?.trim() || 'Blocked (demo)') : null }
            : t
        )
      );
    };

    const convertActionItem = (meetingId: string, actionItemId: string): string | null => {
      const meeting = meetings.find((m) => m.id === meetingId);
      const item = meeting?.actionItems.find((a) => a.id === actionItemId);
      if (!meeting || !item) return null;
      if (item.convertedCode) return item.convertedCode;

      const maxNum = tasks.reduce(
        (acc, t) => Math.max(acc, Number(t.code.replace(/\D+/g, '')) || 0),
        100
      );
      const nextCode = `DEMO-${maxNum + 1}`;
      const slug =
        item.teamName === 'Marketing'
          ? 'marketing'
          : item.teamName === 'Business Development'
          ? 'business-development'
          : 'tech-product';

      const newTask: DemoTask = {
        id: `dt-conv-${Date.now()}`,
        code: nextCode,
        title: `${item.description} (Sample)`,
        description: `Converted from ${meeting.title} (in-browser demo state only).`,
        teamSlug: slug,
        teamName: item.teamName,
        ownerLabel: item.ownerLabel,
        priority: 'medium',
        status: 'todo',
        dueDate: item.dueDate,
        isBlocked: false,
        blockerReason: null,
        commentsCount: 0,
        attachmentsCount: 0,
        sourceMeeting: meeting.title,
      };

      setTasks((prev) => [newTask, ...prev]);
      setMeetings((prev) =>
        prev.map((m) =>
          m.id !== meetingId
            ? m
            : {
                ...m,
                actionItems: m.actionItems.map((a) =>
                  a.id === actionItemId ? { ...a, convertedCode: nextCode } : a
                ),
              }
        )
      );
      setNotifications((prev) => [
        {
          id: `dn-conv-${Date.now()}`,
          type: 'task_assigned',
          title: `Converted: ${nextCode}`,
          body: `Action item from "${meeting.title}" added to the Demo Task Board.`,
          when: 'Just now (Sample)',
          read: false,
        },
        ...prev,
      ]);
      return nextCode;
    };

    const updateContentStage = (itemId: string, stage: ContentStage) => {
      setContentItems((prev) => prev.map((c) => (c.id === itemId ? { ...c, stage } : c)));
    };

    const markNotificationRead = (id: string) => {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    };

    const markAllNotificationsRead = () => {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    };

    return {
      tasks,
      contentItems,
      meetings,
      notifications,
      unreadCount: notifications.filter((n) => !n.read).length,
      moveTask,
      setTaskBlocked,
      convertActionItem,
      updateContentStage,
      markNotificationRead,
      markAllNotificationsRead,
    };
  }, [tasks, contentItems, meetings, notifications]);

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemoWorkspace() {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error('useDemoWorkspace must be used inside DemoWorkspaceProvider');
  return ctx;
}
