'use client';

import React, { useEffect, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
import {
  AlertTriangle,
  Calendar,
  Kanban,
  List,
  MessageSquare,
  Paperclip,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { createTaskAction, updateTaskAction } from '@/app/actions/tasks';
import { TASK_PRIORITIES, TASK_STATUSES } from '@/lib/constants';
import { formatPriority, formatTaskStatus } from '@/lib/format/labels';
import { formatReadableDate, isDueThisWeek, isOverdue } from '@/lib/timezone';
import { cn, getInitials } from '@/lib/utils';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Label,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui/primitives';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { SegmentedControl } from '@/components/ui/segmented-control';
import type {
  MemberSummary,
  TaskPriority,
  TaskStatus,
  TaskWithRelations,
  TeamRow,
} from '@/types/database';

function priorityTone(p: TaskPriority) {
  if (p === 'urgent') return 'overdue' as const;
  if (p === 'high') return 'warning' as const;
  if (p === 'medium') return 'info' as const;
  return 'neutral' as const;
}

function KanbanCardBody({
  task,
  timezone,
  isDragging = false,
}: {
  task: TaskWithRelations;
  timezone: string;
  isDragging?: boolean;
}) {
  const overdue = isOverdue(task.due_date, task.status, timezone);

  return (
    <div
      className={cn(
        'veyra-card-interactive relative rounded-[14px] p-3.5',
        task.is_blocked
          ? 'border-l-[3px] border-l-[#9A3B12]'
          : overdue
          ? 'border-l-[3px] border-l-[#8E2723]'
          : '',
        isDragging &&
          'scale-[1.025] rotate-[1.2deg] shadow-[0_22px_44px_-14px_rgba(11,29,39,0.28)] ring-2 ring-[#C9A96B]/60'
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="shrink-0 whitespace-nowrap font-mono text-[11px] font-medium text-[#54666E]">{task.task_code}</span>
        <div className="flex shrink-0 items-center gap-1">
          {task.archived_at ? (
            <Badge tone="neutral" className="px-2 py-0 text-[10px]">
              Archived
            </Badge>
          ) : null}
          {task.is_blocked ? (
            <Badge tone="blocked" className="px-2 py-0 text-[10px]">
              <AlertTriangle className="h-2.5 w-2.5" />
              Blocked
            </Badge>
          ) : null}
          <Badge tone={priorityTone(task.priority)} className="px-2 py-0 text-[10px]">
            {formatPriority(task.priority)}
          </Badge>
        </div>
      </div>

      <p className="mt-2 text-[13.5px] font-semibold leading-snug text-[#0B1D27]">{task.title}</p>

      {task.is_blocked && task.blocker_reason ? (
        <p className="mt-2 line-clamp-2 rounded-lg bg-[#FDECE2] px-2.5 py-1.5 text-[11px] leading-snug text-[#9A3B12]">
          {task.blocker_reason}
        </p>
      ) : null}

      <div className="mt-3 space-y-2 border-t border-[#0B1D27]/6 pt-2.5 text-[11px] text-[#54666E]">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#DCEBE7] text-[9px] font-bold text-[#143542]">
            {getInitials(task.owner_name ?? 'UN')}
          </span>
          <span className="truncate font-medium text-[#475A63]">
            {task.owner_name ?? 'Unassigned'}
          </span>
        </span>
        <div className="flex items-center justify-between gap-2 tabular-nums">
          <span className="flex items-center gap-2.5">
            {task.comment_count > 0 ? (
              <span className="inline-flex items-center gap-1">
                <MessageSquare className="h-3 w-3" />
                {task.comment_count}
              </span>
            ) : null}
            {task.attachment_count > 0 ? (
              <span className="inline-flex items-center gap-1">
                <Paperclip className="h-3 w-3" />
                {task.attachment_count}
              </span>
            ) : null}
          </span>
          {task.due_date ? (
            <span
              className={cn(
                'inline-flex items-center gap-1 whitespace-nowrap font-medium',
                overdue ? 'text-[#8E2723]' : 'text-[#143542]'
              )}
            >
              <Calendar className="h-3 w-3" />
              {formatReadableDate(task.due_date)}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function SortableTaskCard({
  task,
  timezone,
  canDrag,
  onSelect,
}: {
  task: TaskWithRelations;
  timezone: string;
  canDrag: boolean;
  onSelect: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: !canDrag,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={cn(
        'text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#143542] rounded-[14px]',
        canDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
      )}
    >
      <KanbanCardBody task={task} timezone={timezone} />
    </div>
  );
}

function KanbanColumn({
  id,
  label,
  tasks,
  timezone,
  canDragFn,
  onSelectTask,
}: {
  id: TaskStatus;
  label: string;
  tasks: TaskWithRelations[];
  timezone: string;
  canDragFn: (task: TaskWithRelations) => boolean;
  onSelectTask: (id: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'veyra-lane flex min-h-[400px] min-w-[260px] flex-1 flex-col rounded-[18px] p-3 transition-colors xl:min-w-0',
        isOver && 'bg-[#DCEBE7]/80 ring-2 ring-[#143542]/25'
      )}
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <span
          className="text-xs font-bold tracking-[0.02em] text-[#143542]"
          style={{ fontFamily: 'var(--font-ui)' }}
        >
          {label}
        </span>
        <span className="rounded-full bg-[#FCF9F2] px-2 py-0.5 text-[11px] font-semibold text-[#143542] tabular-nums shadow-xs">
          {tasks.length}
        </span>
      </div>

      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex flex-1 flex-col gap-2.5">
          {tasks.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-[#0B1D27]/12 p-4 text-center text-xs text-[#54666E]">
              Drop tasks here
            </div>
          ) : (
            tasks.map((t) => (
              <SortableTaskCard
                key={t.id}
                task={t}
                timezone={timezone}
                canDrag={canDragFn(t)}
                onSelect={() => onSelectTask(t.id)}
              />
            ))
          )}
        </div>
      </SortableContext>
    </div>
  );
}

/** Computes a collision-free midpoint float position inside the sorted destination lane. */
function computeMidpointPosition(
  laneTasks: TaskWithRelations[],
  insertIndex: number
): number {
  const prev = laneTasks[insertIndex - 1]?.position;
  const next = laneTasks[insertIndex]?.position;
  if (prev !== undefined && next !== undefined) return (prev + next) / 2;
  if (prev !== undefined) return prev + 1000;
  if (next !== undefined) return next - 1000;
  return 1000;
}

export function TaskBoardClient({
  initialTasks,
  teams,
  members,
  currentMemberId,
  role,
  headTeamIds,
  timezone,
  defaultFilter,
  showArchived = false,
  openNewOnLoad = false,
  pageTitle = 'Task Board',
}: {
  initialTasks: TaskWithRelations[];
  teams: TeamRow[];
  members: MemberSummary[];
  currentMemberId: string;
  role: 'owner' | 'team_head' | 'member';
  headTeamIds: string[];
  timezone: string;
  defaultFilter?: string;
  showArchived?: boolean;
  openNewOnLoad?: boolean;
  pageTitle?: string;
  eyebrow?: string;
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState<TaskWithRelations[]>(initialTasks);
  const [prevInitialTasks, setPrevInitialTasks] = useState<TaskWithRelations[]>(initialTasks);
  const [view, setView] = useState<'board' | 'list'>('board');

  if (prevInitialTasks !== initialTasks) {
    setPrevInitialTasks(initialTasks);
    setTasks(initialTasks);
  }
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState('all');
  const [ownerFilter, setOwnerFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [conditionFilter, setConditionFilter] = useState<string>(defaultFilter ?? 'all');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(openNewOnLoad);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const defaultTeamId = headTeamIds[0] ?? teams[0]?.id ?? '';
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newTeamId, setNewTeamId] = useState(defaultTeamId);
  const [newOwnerId, setNewOwnerId] = useState('');
  const [newPriority, setNewPriority] = useState<TaskPriority>('medium');
  const [newDue, setNewDue] = useState('');
  const [newBlocked, setNewBlocked] = useState(false);
  const [newBlockerReason, setNewBlockerReason] = useState('');

  // Reset Create modal state cleanly whenever closed/cancelled (TD-19 fix!)
  const closeCreateModal = () => {
    setCreateOpen(false);
    setNewTitle('');
    setNewDesc('');
    setNewTeamId(defaultTeamId);
    setNewOwnerId('');
    setNewPriority('medium');
    setNewDue('');
    setNewBlocked(false);
    setNewBlockerReason('');
  };

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setView(mq.matches ? 'list' : 'board');
    const raf = window.requestAnimationFrame(sync);
    mq.addEventListener('change', sync);
    return () => {
      window.cancelAnimationFrame(raf);
      mq.removeEventListener('change', sync);
    };
  }, []);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    const supabase = createClient();
    const channel = supabase
      .channel('veyra-tasks-board')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, () => {
        router.refresh();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [router]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const canCreate = role === 'owner' || headTeamIds.length > 0;
  const manageableTeams =
    role === 'owner' ? teams : teams.filter((t) => headTeamIds.includes(t.id));

  const canDragTask = (task: TaskWithRelations) =>
    role === 'owner' ||
    headTeamIds.includes(task.team_id) ||
    task.owner_id === currentMemberId;

  const hasFilters =
    Boolean(search.trim()) ||
    teamFilter !== 'all' ||
    ownerFilter !== 'all' ||
    priorityFilter !== 'all' ||
    conditionFilter !== 'all';

  const clearFilters = () => {
    setSearch('');
    setTeamFilter('all');
    setOwnerFilter('all');
    setPriorityFilter('all');
    setConditionFilter('all');
  };

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...tasks]
      .filter((t) => {
        if (q && !`${t.title} ${t.description ?? ''} ${t.task_code}`.toLowerCase().includes(q)) {
          return false;
        }
        if (teamFilter !== 'all' && t.team_id !== teamFilter) return false;
        if (ownerFilter !== 'all' && (t.owner_id ?? 'unassigned') !== ownerFilter) return false;
        if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
        if (conditionFilter === 'blocked' && !t.is_blocked) return false;
        if (conditionFilter === 'overdue' && !isOverdue(t.due_date, t.status, timezone)) return false;
        if (conditionFilter === 'week' && !isDueThisWeek(t.due_date, timezone)) return false;
        return true;
      })
      .sort((a, b) => a.position - b.position);
  }, [tasks, search, teamFilter, ownerFilter, priorityFilter, conditionFilter, timezone]);

  const activeTask = useMemo(
    () => tasks.find((t) => t.id === activeId) ?? null,
    [tasks, activeId]
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  };

  // Fixed snap-back & collision bug (UI-13): reorders local array cleanly with midpoint float position!
  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;

    const draggedId = String(active.id);
    const overId = String(over.id);
    if (draggedId === overId) return;

    const draggedIndex = tasks.findIndex((t) => t.id === draggedId);
    if (draggedIndex === -1) return;
    const dragged = tasks[draggedIndex]!;
    if (!canDragTask(dragged)) return;

    const isColumn = TASK_STATUSES.some((s) => s.id === overId);
    const targetTask = isColumn ? null : tasks.find((t) => t.id === overId) ?? null;
    const targetStatus: TaskStatus = isColumn
      ? (overId as TaskStatus)
      : (targetTask?.status ?? dragged.status);

    if (dragged.status === targetStatus && !targetTask) return;

    const snapshot = tasks;
    const destWithoutDragged = tasks
      .filter((t) => t.status === targetStatus && t.id !== draggedId)
      .sort((a, b) => a.position - b.position);

    const insertIdx = targetTask
      ? Math.max(0, destWithoutDragged.findIndex((t) => t.id === targetTask.id))
      : destWithoutDragged.length;

    const nextPos = computeMidpointPosition(destWithoutDragged, insertIdx);

    setTasks((prev) => {
      const updated = prev.map((t) =>
        t.id === draggedId ? { ...t, status: targetStatus, position: nextPos } : t
      );
      if (targetTask) {
        const toIdx = updated.findIndex((t) => t.id === targetTask.id);
        const fromIdx = updated.findIndex((t) => t.id === draggedId);
        if (fromIdx !== -1 && toIdx !== -1) return arrayMove(updated, fromIdx, toIdx);
      }
      return updated;
    });

    setErrorToast(null);
    startTransition(async () => {
      const res = await updateTaskAction({
        taskId: draggedId,
        status: targetStatus,
        position: nextPos,
      });
      if (!res.ok) {
        setTasks(snapshot);
        setErrorToast(res.error ?? 'Could not move task.');
      } else {
        router.refresh();
      }
    });
  };

  const handleListStatusChange = (taskId: string, status: TaskStatus) => {
    const snapshot = tasks;
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));
    startTransition(async () => {
      const res = await updateTaskAction({ taskId, status });
      if (!res.ok) {
        setTasks(snapshot);
        setErrorToast(res.error ?? 'Status update failed.');
      } else {
        router.refresh();
      }
    });
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorToast(null);
    startTransition(async () => {
      const res = await createTaskAction({
        title: newTitle,
        description: newDesc || undefined,
        teamId: newTeamId,
        ownerId: newOwnerId || null,
        priority: newPriority,
        dueDate: newDue || null,
        isBlocked: newBlocked,
        blockerReason: newBlocked ? newBlockerReason : undefined,
      });
      if (!res.ok) {
        setErrorToast(res.error ?? 'Failed to create task.');
        return;
      }
      closeCreateModal();
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={pageTitle}
        description="To Do → In Progress → Review → Done. Blocked tasks stay marked separately with a required reason."
        actions={
          <>
            <SegmentedControl
              layoutId="tasks-view-pill"
              ariaLabel="Task view mode"
              value={view}
              onValueChange={setView}
              options={[
                { value: 'board', label: 'Board', icon: <Kanban className="h-3.5 w-3.5" /> },
                { value: 'list', label: 'List', icon: <List className="h-3.5 w-3.5" /> },
              ]}
            />
            {pageTitle === 'Task Board' ? (
              <Link
                href={showArchived ? '/tasks' : '/tasks?archived=1'}
                className="veyra-lg-control inline-flex min-h-[38px] items-center rounded-full px-3 text-xs font-medium text-[#143542] hover:bg-[#DCEBE7]"
              >
                {showArchived ? 'Hide archived' : 'Archived'}
              </Link>
            ) : null}
            {canCreate ? (
              <Button size="md" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                New Task
              </Button>
            ) : null}
          </>
        }
      />

      {errorToast ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl border border-[#8E2723]/25 bg-[#FCE8E6] px-4 py-2.5 text-xs font-medium text-[#8E2723]"
        >
          <span>{errorToast}</span>
          <button type="button" onClick={() => setErrorToast(null)} className="cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Floating Glass Filter Strip */}
      <div className="veyra-lg-control rounded-2xl p-2.5">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#54666E]" />
            <Input
              placeholder="Search title, code, or description…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-h-[38px] border-0 bg-[#FCF9F2]/90 pl-9 shadow-none"
            />
          </div>
          <Select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            aria-label="Filter by team"
            className="min-h-[38px] border-0 bg-[#FCF9F2]/90 lg:col-span-2"
          >
            <option value="all">All teams</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
          <Select
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            aria-label="Filter by owner"
            className="min-h-[38px] border-0 bg-[#FCF9F2]/90 lg:col-span-2"
          >
            <option value="all">All owners</option>
            <option value="unassigned">Unassigned</option>
            {members.map((m) => (
              <option key={m.memberId} value={m.memberId}>
                {m.displayName || m.fullName}
              </option>
            ))}
          </Select>
          <Select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by priority"
            className="min-h-[38px] border-0 bg-[#FCF9F2]/90 lg:col-span-2"
          >
            <option value="all">All priorities</option>
            {TASK_PRIORITIES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </Select>
          <div className="flex items-center gap-1.5 lg:col-span-2">
            <Select
              value={conditionFilter}
              onChange={(e) => setConditionFilter(e.target.value)}
              aria-label="Filter by condition"
              className="min-h-[38px] border-0 bg-[#FCF9F2]/90 flex-1"
            >
              <option value="all">Any state</option>
              <option value="week">Due this week</option>
              <option value="blocked">Blocked</option>
              <option value="overdue">Overdue</option>
            </Select>
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                aria-label="Clear filters"
                className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-[#DCEBE7] text-[#143542] hover:bg-[#143542] hover:text-[#F4EFE3] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Board or Accessible List View */}
      {filteredTasks.length === 0 && !createOpen ? (
        <EmptyState
          icon={<Kanban className="h-5 w-5" />}
          title="No tasks match these filters."
          description={
            tasks.length === 0
              ? 'Create your first task to populate the VEYRA execution board.'
              : 'Adjust your search or clear filters to see tasks.'
          }
          action={
            hasFilters ? (
              <Button size="sm" variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : canCreate ? (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" /> Create task
              </Button>
            ) : null
          }
        />
      ) : view === 'board' ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-3.5 overflow-x-auto pb-3 xl:grid xl:grid-cols-4 xl:overflow-x-visible">
            {TASK_STATUSES.map((col) => (
              <KanbanColumn
                key={col.id}
                id={col.id}
                label={col.label}
                tasks={filteredTasks.filter((t) => t.status === col.id)}
                timezone={timezone}
                canDragFn={canDragTask}
                onSelectTask={(id) => router.push(`/tasks/${id}`)}
              />
            ))}
          </div>
          <DragOverlay>
            {activeTask ? (
              <div className="w-[260px]">
                <KanbanCardBody task={activeTask} timezone={timezone} isDragging />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      ) : (
        <div className="veyra-card divide-y divide-[#0B1D27]/7 rounded-[18px] overflow-hidden">
          {filteredTasks.map((tk) => {
            const overdue = isOverdue(tk.due_date, tk.status, timezone);
            const editable = canDragTask(tk);
            return (
              <div
                key={tk.id}
                className={cn(
                  'flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between',
                  tk.is_blocked && 'border-l-[3px] border-l-[#9A3B12]'
                )}
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/tasks/${tk.id}`}
                    className="inline-flex flex-wrap items-center gap-2 hover:text-[#143542]"
                  >
                    <span className="font-mono text-xs font-medium text-[#54666E]">
                      {tk.task_code}
                    </span>
                    <span className="text-sm font-semibold text-[#0B1D27]">{tk.title}</span>
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#54666E]">
                    <span>{tk.team_name}</span>
                    <span>·</span>
                    <span>{tk.owner_name ?? 'Unassigned'}</span>
                    {tk.due_date ? (
                      <>
                        <span>·</span>
                        <span className={overdue ? 'font-semibold text-[#8E2723]' : ''}>
                          Due {formatReadableDate(tk.due_date)}
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {tk.is_blocked ? <Badge tone="blocked">Blocked</Badge> : null}
                  {overdue ? <Badge tone="overdue">Overdue</Badge> : null}
                  <Badge tone={priorityTone(tk.priority)}>{formatPriority(tk.priority)}</Badge>
                  {editable ? (
                    <Select
                      aria-label={`Change status for ${tk.title}`}
                      value={tk.status}
                      onChange={(e) =>
                        handleListStatusChange(tk.id, e.target.value as TaskStatus)
                      }
                      className="min-h-[36px] w-[144px] py-1 text-xs"
                    >
                      {TASK_STATUSES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Badge tone="neutral">{formatTaskStatus(tk.status)}</Badge>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Accessible Radix Create Task Dialog (resets cleanly on dismiss — TD-19!) */}
      <Dialog open={createOpen} onOpenChange={(open) => (open ? setCreateOpen(true) : closeCreateModal())}>
        <DialogContent className="max-w-lg">
          <DialogTitle>Create Task</DialogTitle>
          <form onSubmit={handleCreate} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="tk-title">Title</Label>
              <Input
                id="tk-title"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Clear deliverable title"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tk-desc">Description</Label>
              <Textarea
                id="tk-desc"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Context, acceptance notes, links…"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tk-team">Team</Label>
                <Select
                  id="tk-team"
                  required
                  value={newTeamId}
                  onChange={(e) => setNewTeamId(e.target.value)}
                >
                  {manageableTeams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tk-owner">Owner</Label>
                <Select
                  id="tk-owner"
                  value={newOwnerId}
                  onChange={(e) => setNewOwnerId(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.memberId} value={m.memberId}>
                      {m.displayName || m.fullName}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tk-priority">Priority</Label>
                <Select
                  id="tk-priority"
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
                >
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tk-due">Deadline</Label>
                <Input
                  id="tk-due"
                  type="date"
                  value={newDue}
                  onChange={(e) => setNewDue(e.target.value)}
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-sm font-medium text-[#9A3B12] cursor-pointer">
              <input
                type="checkbox"
                checked={newBlocked}
                onChange={(e) => setNewBlocked(e.target.checked)}
                className="h-4 w-4 accent-[#9A3B12]"
              />
              Mark as blocked immediately
            </label>
            {newBlocked ? (
              <div className="space-y-1.5">
                <Label htmlFor="tk-reason">Blocker Reason (Mandatory)</Label>
                <Textarea
                  id="tk-reason"
                  required
                  value={newBlockerReason}
                  onChange={(e) => setNewBlockerReason(e.target.value)}
                  placeholder="Describe what is blocking this task and what help is needed."
                />
              </div>
            ) : null}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={closeCreateModal}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? 'Creating…' : 'Create Task'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
