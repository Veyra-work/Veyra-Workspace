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
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AlertTriangle, Calendar, Kanban, List, MessageSquare, Paperclip, Search } from 'lucide-react';
import { INITIAL_DEMO_TASKS, type DemoTask } from '@/lib/demo/sample-data';
import { TASK_STATUSES } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import { Badge, Input, PageHeader, Select } from '@/components/ui/primitives';
import type { TaskStatus } from '@/types/database';

function DemoCard({ task, dragging = false }: { task: DemoTask; dragging?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-[14px] border bg-[#102A36]/90 p-3.5 transition-all',
        task.isBlocked ? 'border-l-[3px] border-l-[#FFAC6B] border-[#FFAC6B]/30' : 'border-[#F4EFE3]/12',
        dragging && 'scale-[1.03] rotate-[1.2deg] border-[#C9A96B]/65 shadow-[0_24px_48px_-14px_rgba(0,0,0,0.78)]'
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] text-[#9AA2A3]">{task.code}</span>
        <div className="flex items-center gap-1.5">
          {task.isBlocked ? (
            <Badge tone="blocked" className="px-2 py-0 text-[10px]">
              <AlertTriangle className="h-2.5 w-2.5" /> Blocked
            </Badge>
          ) : null}
          <Badge tone={task.priority === 'urgent' ? 'overdue' : task.priority === 'high' ? 'warning' : 'info'} className="px-2 py-0 text-[10px] capitalize">
            {task.priority}
          </Badge>
        </div>
      </div>
      <p className="mt-2 text-sm font-medium text-[#F4EFE3]">{task.title}</p>
      {task.isBlocked && task.blockerReason ? (
        <p className="mt-1.5 rounded-lg bg-[#C4521C]/15 px-2 py-1 text-[11px] text-[#FFAC6B]">
          {task.blockerReason}
        </p>
      ) : null}
      <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-[#9AA2A3]">
        <span className="min-w-0 truncate">{task.ownerLabel}</span>
        <span className="flex shrink-0 items-center gap-2 whitespace-nowrap tabular-nums">
          <span className="inline-flex items-center gap-0.5"><MessageSquare className="h-3 w-3" />{task.commentsCount}</span>
          <span className="inline-flex items-center gap-0.5"><Paperclip className="h-3 w-3" />{task.attachmentsCount}</span>
          <span className="inline-flex items-center gap-0.5"><Calendar className="h-3 w-3" />{task.dueDate.slice(5)}</span>
        </span>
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
      className="cursor-grab active:cursor-grabbing rounded-[14px]"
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
        'flex min-h-[380px] min-w-[260px] flex-1 flex-col rounded-[20px] border bg-[#133443]/45 p-3',
        isOver ? 'border-[#C9A96B]/60' : 'border-[#F4EFE3]/10'
      )}
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#F4EFE3]">{label}</span>
        <span className="rounded-full bg-[#09171E]/80 px-2 py-0.5 text-[11px] text-[#C9A96B] tabular-nums">{items.length}</span>
      </div>
      <SortableContext items={items.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex flex-1 flex-col gap-2.5">
          {items.map((t) => <SortableDemoCard key={t.id} task={t} />)}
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
        if (search.trim() && !`${t.title} ${t.code}`.toLowerCase().includes(search.toLowerCase())) return false;
        return true;
      }),
    [tasks, team, search]
  );

  const activeTask = tasks.find((t) => t.id === activeId) ?? null;

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));
  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    if (!e.over) return;
    const draggedId = String(e.active.id);
    const overId = String(e.over.id);
    const col = TASK_STATUSES.find((s) => s.id === overId);
    const targetTask = tasks.find((t) => t.id === overId);
    const nextStatus = col ? col.id : targetTask?.status;
    if (!nextStatus) return;
    setTasks((prev) => prev.map((t) => (t.id === draggedId ? { ...t, status: nextStatus } : t)));
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Interactive Local State · Changes Reset on Refresh"
        title="Task Board (Demo)"
        description="Try dragging sample cards between To Do, In Progress, Review, and Done. Blocked is a separate condition."
        actions={
          <div className="inline-flex rounded-full border border-[#F4EFE3]/15 bg-[#09171E]/80 p-1">
            <button type="button" onClick={() => setView('board')} className={cn('inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 text-xs cursor-pointer', view === 'board' ? 'bg-[#C9A96B] text-[#091319] font-medium' : 'text-[#C8C2B4]')}>
              <Kanban className="h-3.5 w-3.5" /> Board
            </button>
            <button type="button" onClick={() => setView('list')} className={cn('inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 text-xs cursor-pointer', view === 'list' ? 'bg-[#C9A96B] text-[#091319] font-medium' : 'text-[#C8C2B4]')}>
              <List className="h-3.5 w-3.5" /> List
            </button>
          </div>
        }
      />

      <LiquidGlass preset="vessel" className="rounded-[18px] border border-[#F4EFE3]/12 p-3.5">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA2A3]" />
            <Input className="pl-9" placeholder="Search sample tasks…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select value={team} onChange={(e) => setTeam(e.target.value)}>
            <option value="all">All teams</option>
            <option value="tech-product">Tech & Product</option>
            <option value="business-development">Business Development</option>
            <option value="marketing">Marketing</option>
          </Select>
        </div>
      </LiquidGlass>

      {view === 'board' ? (
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragEnd={onDragEnd}>
          <div className="flex gap-4 overflow-x-auto pb-3">
            {TASK_STATUSES.map((col) => (
              <DemoColumn key={col.id} id={col.id} label={col.label} items={filtered.filter((t) => t.status === col.id)} />
            ))}
          </div>
          <DragOverlay>{activeTask ? <div className="w-[260px]"><DemoCard task={activeTask} dragging /></div> : null}</DragOverlay>
        </DndContext>
      ) : (
        <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 divide-y divide-[#F4EFE3]/10">
          {filtered.map((t) => (
            <div key={t.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-[#F4EFE3]"><span className="mr-2 font-mono text-xs text-[#9AA2A3]">{t.code}</span>{t.title}</p>
                <p className="text-xs text-[#9AA2A3]">{t.teamName} · {t.ownerLabel}</p>
              </div>
              <div className="flex items-center gap-2">
                {t.isBlocked ? <Badge tone="blocked">Blocked</Badge> : null}
                <Select
                  value={t.status}
                  onChange={(e) => setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, status: e.target.value as TaskStatus } : x)))}
                  className="min-h-[36px] w-[140px] py-1 text-xs"
                >
                  {TASK_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </Select>
              </div>
            </div>
          ))}
        </LiquidGlass>
      )}
    </div>
  );
}
