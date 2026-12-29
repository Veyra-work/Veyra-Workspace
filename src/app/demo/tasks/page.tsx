'use client';

import React, { useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AlertTriangle, Calendar, Kanban, List, MessageSquare, Paperclip, Search, X } from 'lucide-react';
import { INITIAL_DEMO_TASKS, type DemoTask } from '@/lib/demo/sample-data';
import { TASK_STATUSES } from '@/lib/constants';
import { formatPriority, formatShortDate } from '@/lib/format/labels';
import { cn, getInitials } from '@/lib/utils';
import { Badge, Input, PageHeader, Select } from '@/components/ui/primitives';
import { SegmentedControl } from '@/components/ui/segmented-control';
import type { TaskStatus } from '@/types/database';

function DemoCard({ task, dragging = false }: { task: DemoTask; dragging?: boolean }) {
  return (
    <div
      className={cn(
        'veyra-card-interactive rounded-[14px] p-3.5',
        task.isBlocked && 'border-l-[3px] border-l-[#9A3B12]',
        dragging && 'scale-[1.025] rotate-[1.2deg] shadow-[0_22px_44px_-14px_rgba(11,29,39,0.28)] ring-2 ring-[#C9A96B]/60'
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="shrink-0 whitespace-nowrap font-mono text-[11px] font-medium text-[#54666E]">{task.code}</span>
        <div className="flex shrink-0 items-center gap-1">
          {task.isBlocked ? (
            <Badge tone="blocked" className="px-2 py-0 text-[10px]">
              <AlertTriangle className="h-2.5 w-2.5" /> Blocked
            </Badge>
          ) : null}
          <Badge
            tone={task.priority === 'urgent' ? 'overdue' : task.priority === 'high' ? 'warning' : 'info'}
            className="px-2 py-0 text-[10px]"
          >
            {formatPriority(task.priority)}
          </Badge>
        </div>
      </div>

      <p className="mt-2 text-[13.5px] font-semibold leading-snug text-[#0B1D27]">{task.title}</p>

      {task.isBlocked && task.blockerReason ? (
        <p className="mt-2 rounded-lg bg-[#FDECE2] px-2.5 py-1.5 text-[11px] leading-snug text-[#9A3B12]">
          {task.blockerReason}
        </p>
      ) : null}

      <div className="mt-3 space-y-2 border-t border-[#0B1D27]/6 pt-2.5 text-[11px] text-[#54666E]">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#DCEBE7] text-[9px] font-bold text-[#143542]">
            {getInitials(task.ownerLabel)}
          </span>
          <span className="truncate font-medium text-[#475A63]">{task.ownerLabel}</span>
        </span>
        <div className="flex items-center justify-between gap-2 tabular-nums">
          <span className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1" title="Comments">
              <MessageSquare className="h-3 w-3" />
              {task.commentsCount}
            </span>
            <span className="inline-flex items-center gap-1" title="Attachments">
              <Paperclip className="h-3 w-3" />
              {task.attachmentsCount}
            </span>
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-[#143542]">
            <Calendar className="h-3 w-3" />
            {formatShortDate(task.dueDate)}
          </span>
        </div>
      </div>
    </div>
  );
}

function SortableDemoCard({ task }: { task: DemoTask }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.35 : 1 }}
      {...attributes}
      {...listeners}
      className="cursor-grab active:cursor-grabbing rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143542]"
    >
      <DemoCard task={task} />
    </div>
  );
}

function DemoColumn({ id, label, items }: { id: TaskStatus; label: string; items: DemoTask[] }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'veyra-lane flex min-h-[360px] min-w-[260px] flex-1 flex-col rounded-[18px] p-3 transition-colors xl:min-w-0',
        isOver && 'bg-[#DCEBE7]/80 ring-2 ring-[#143542]/25'
      )}
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <span className="text-xs font-bold tracking-[0.02em] text-[#143542]" style={{ fontFamily: 'var(--font-ui)' }}>
          {label}
        </span>
        <span className="rounded-full bg-[#FCF9F2] px-2 py-0.5 text-[11px] font-semibold text-[#143542] tabular-nums shadow-xs">
          {items.length}
        </span>
      </div>
      <SortableContext items={items.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex flex-1 flex-col gap-2.5">
          {items.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-[#0B1D27]/12 p-4 text-xs text-[#54666E]">
              Drop a task here
            </div>
          ) : (
            items.map((t) => <SortableDemoCard key={t.id} task={t} />)
          )}
        </div>
      </SortableContext>
    </div>
  );
}

export default function DemoTasksPage() {
  const [tasks, setTasks] = useState<DemoTask[]>(INITIAL_DEMO_TASKS);
  const [view, setView] = useState<'board' | 'list'>('board');
  const [search, setSearch] = useState('');
  const [team, setTeam] = useState('all');
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const filtered = useMemo(
    () =>
      tasks.filter((t) => {
        if (team !== 'all' && t.teamSlug !== team) return false;
        if (search.trim() && !`${t.title} ${t.code} ${t.ownerLabel}`.toLowerCase().includes(search.toLowerCase())) return false;
        return true;
      }),
    [tasks, team, search]
  );

  const hasFilters = Boolean(search.trim()) || team !== 'all';
  const activeTask = tasks.find((t) => t.id === activeId) ?? null;

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));
  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    if (!e.over) return;
    const draggedId = String(e.active.id);
    const overId = String(e.over.id);
    if (draggedId === overId) return;

    setTasks((prev) => {
      const draggedIdx = prev.findIndex((t) => t.id === draggedId);
      if (draggedIdx === -1) return prev;
      const dragged = prev[draggedIdx]!;
      const col = TASK_STATUSES.find((s) => s.id === overId);
      if (col) {
        if (dragged.status === col.id) return prev;
        const next = [...prev];
        next[draggedIdx] = { ...dragged, status: col.id };
        return next;
      }
      const targetIdx = prev.findIndex((t) => t.id === overId);
      if (targetIdx === -1) return prev;
      const target = prev[targetIdx]!;
      const updated = prev.map((t) => (t.id === draggedId ? { ...t, status: target.status } : t));
      return arrayMove(updated, draggedIdx, targetIdx);
    });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Task Board"
        description="Drag cards across lanes or use the list view. Local demo state resets on page reload."
        actions={
          <SegmentedControl
            layoutId="demo-tasks-view"
            ariaLabel="Task view mode"
            value={view}
            onValueChange={setView}
            options={[
              { value: 'board', label: 'Board', icon: <Kanban className="h-3.5 w-3.5" /> },
              { value: 'list', label: 'List', icon: <List className="h-3.5 w-3.5" /> },
            ]}
          />
        }
      />

      {/* Single Floating Glass Filter Strip (no heavy nested boxes!) */}
      <div className="veyra-lg-control flex flex-wrap items-center gap-2.5 rounded-2xl p-2.5">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#54666E]" />
          <Input
            className="min-h-[38px] border-0 bg-[#FCF9F2]/90 pl-9 shadow-none"
            placeholder="Search tasks, codes, or people…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select
          value={team}
          onChange={(e) => setTeam(e.target.value)}
          className="min-h-[38px] w-full border-0 bg-[#FCF9F2]/90 sm:w-[210px]"
          aria-label="Filter by department"
        >
          <option value="all">All departments</option>
          <option value="tech-product">Tech & Product</option>
          <option value="business-development">Business Development</option>
          <option value="marketing">Marketing</option>
        </Select>
        {hasFilters ? (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setTeam('all');
            }}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-semibold text-[#143542] hover:bg-[#DCEBE7] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" /> Clear
          </button>
        ) : null}
      </div>

      {view === 'board' ? (
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragEnd={onDragEnd}>
          <div className="flex gap-3.5 overflow-x-auto pb-3 xl:grid xl:grid-cols-4 xl:overflow-x-visible">
            {TASK_STATUSES.map((col) => (
              <DemoColumn
                key={col.id}
                id={col.id}
                label={col.label}
                items={filtered.filter((t) => t.status === col.id)}
              />
            ))}
          </div>
          <DragOverlay>
            {activeTask ? (
              <div className="w-[260px]">
                <DemoCard task={activeTask} dragging />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      ) : (
        <div className="veyra-card divide-y divide-[#0B1D27]/7 rounded-[18px]">
          {filtered.map((t) => (
            <div key={t.id} className="flex flex-col gap-2.5 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-medium text-[#54666E]">{t.code}</span>
                  <span className="text-sm font-semibold text-[#0B1D27]">{t.title}</span>
                  {t.isBlocked ? <Badge tone="blocked">Blocked</Badge> : null}
                </div>
                <p className="mt-0.5 text-xs text-[#54666E]">
                  {t.teamName} · {t.ownerLabel} · Due {formatShortDate(t.dueDate)}
                </p>
              </div>
              <Select
                aria-label={`Status for ${t.code}`}
                value={t.status}
                onChange={(e) =>
                  setTasks((prev) =>
                    prev.map((x) => (x.id === t.id ? { ...x, status: e.target.value as TaskStatus } : x))
                  )
                }
                className="min-h-[36px] w-full sm:w-[150px] py-1 text-xs"
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
