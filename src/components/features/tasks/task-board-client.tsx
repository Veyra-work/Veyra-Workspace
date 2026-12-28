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
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AnimatePresence, motion } from 'motion/react';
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
import { formatReadableDate, isOverdue } from '@/lib/timezone';
import { cn } from '@/lib/utils';
import { LiquidGlass } from '@/components/ui/liquid-glass';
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
        'relative rounded-[14px] border bg-[#102A36]/90 p-3.5 transition-all',
        task.is_blocked
          ? 'border-l-[3px] border-l-[#FFAC6B] border-[#FFAC6B]/30'
          : overdue
          ? 'border-[#F5928C]/35'
          : 'border-[#F4EFE3]/12 hover:border-[#C9A96B]/40',
        isDragging &&
          'scale-[1.03] rotate-[1.2deg] border-[#C9A96B]/65 shadow-[0_24px_48px_-14px_rgba(0,0,0,0.78)]'
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] text-[#9AA2A3]">{task.task_code}</span>
        <div className="flex items-center gap-1.5">
          {task.is_blocked ? (
            <Badge tone="blocked" className="px-2 py-0 text-[10px]">
              <AlertTriangle className="h-2.5 w-2.5" />
              Blocked
            </Badge>
          ) : null}
          <Badge tone={priorityTone(task.priority)} className="px-2 py-0 text-[10px] capitalize">
            {task.priority}
          </Badge>
        </div>
      </div>

      <p className="mt-2 text-sm font-medium leading-snug text-[#F4EFE3]">{task.title}</p>

      {task.is_blocked && task.blocker_reason ? (
        <p className="mt-1.5 line-clamp-2 rounded-lg bg-[#C4521C]/15 px-2 py-1 text-[11px] text-[#FFAC6B]">
          {task.blocker_reason}
        </p>
      ) : null}

      <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-[#9AA2A3]">
        <span className="min-w-0 truncate">{task.owner_name ?? 'Unassigned'}</span>
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap tabular-nums">
          {task.comment_count > 0 ? (
            <span className="inline-flex items-center gap-0.5">
              <MessageSquare className="h-3 w-3" />
              {task.comment_count}
            </span>
          ) : null}
          {task.attachment_count > 0 ? (
            <span className="inline-flex items-center gap-0.5">
              <Paperclip className="h-3 w-3" />
              {task.attachment_count}
            </span>
          ) : null}
          {task.due_date ? (
            <span
              className={cn(
                'inline-flex items-center gap-1',
                overdue && 'font-semibold text-[#F5928C]'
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
        'text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A96B] rounded-[14px]',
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
        'flex min-h-[420px] min-w-[270px] flex-1 flex-col rounded-[20px] border bg-[#133443]/45 p-3 transition-colors',
        isOver ? 'border-[#C9A96B]/60 bg-[#133443]/70' : 'border-[#F4EFE3]/10'
      )}
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <span
          className="text-xs font-semibold uppercase tracking-[0.14em] text-[#F4EFE3]"
          style={{ fontFamily: 'var(--font-ui)' }}
        >
          {label}
        </span>
        <span className="rounded-full bg-[#09171E]/80 px-2 py-0.5 text-[11px] font-medium text-[#C9A96B] tabular-nums">
          {tasks.length}
        </span>
      </div>

      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex flex-1 flex-col gap-2.5">
          {tasks.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-[#F4EFE3]/12 p-4 text-center text-xs text-[#9AA2A3]">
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

export function TaskBoardClient({
  initialTasks,
  teams,
  members,
  currentMemberId,
  role,
  headTeamIds,
  timezone,
  defaultFilter,
  openNewOnLoad = false,
  pageTitle = 'Task Board',
  eyebrow = 'Execution',
}: {
  initialTasks: TaskWithRelations[];
  teams: TeamRow[];
  members: MemberSummary[];
  currentMemberId: string;
  role: 'owner' | 'team_head' | 'member';
  headTeamIds: string[];
  timezone: string;
  defaultFilter?: string;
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

  // Create form state
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newTeamId, setNewTeamId] = useState(headTeamIds[0] ?? teams[0]?.id ?? '');
  const [newOwnerId, setNewOwnerId] = useState('');
  const [newPriority, setNewPriority] = useState<TaskPriority>('medium');
  const [newDue, setNewDue] = useState('');
  const [newBlocked, setNewBlocked] = useState(false);
  const [newBlockerReason, setNewBlockerReason] = useState('');

  // Default to accessible list view on narrow phone screens via media listener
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

  // Realtime sync filtered by RLS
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

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (q && !`${t.title} ${t.description ?? ''} ${t.task_code}`.toLowerCase().includes(q)) {
        return false;
      }
      if (teamFilter !== 'all' && t.team_id !== teamFilter) return false;
      if (ownerFilter !== 'all' && (t.owner_id ?? 'unassigned') !== ownerFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (conditionFilter === 'blocked' && !t.is_blocked) return false;
      if (conditionFilter === 'overdue' && !isOverdue(t.due_date, t.status, timezone)) return false;
      return true;
    });
  }, [tasks, search, teamFilter, ownerFilter, priorityFilter, conditionFilter, timezone]);

  const activeTask = useMemo(
    () => tasks.find((t) => t.id === activeId) ?? null,
    [tasks, activeId]
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;

    const draggedId = String(active.id);
    const overId = String(over.id);
    const dragged = tasks.find((t) => t.id === draggedId);
    if (!dragged || !canDragTask(dragged)) return;

    const isColumn = TASK_STATUSES.some((s) => s.id === overId);
    const targetTask = isColumn ? null : tasks.find((t) => t.id === overId);
    const targetStatus: TaskStatus = isColumn
      ? (overId as TaskStatus)
      : (targetTask?.status ?? dragged.status);

    if (dragged.status === targetStatus && !targetTask) return;

    const snapshot = tasks;
    const nextPos = targetTask ? targetTask.position + 1 : dragged.position + 500;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === draggedId ? { ...t, status: targetStatus, position: nextPos } : t
      )
    );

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
      setCreateOpen(false);
      setNewTitle('');
      setNewDesc('');
      setNewOwnerId('');
      setNewDue('');
      setNewBlocked(false);
      setNewBlockerReason('');
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={eyebrow}
        title={pageTitle}
        description="To Do → In Progress → Review → Done. Blocked is tracked separately with a mandatory reason."
        actions={
          <>
            <div className="inline-flex rounded-full border border-[#F4EFE3]/15 bg-[#09171E]/80 p-1">
              <button
                type="button"
                onClick={() => setView('board')}
                className={cn(
                  'inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-xs font-medium cursor-pointer',
                  view === 'board' ? 'bg-[#C9A96B] text-[#091319]' : 'text-[#C8C2B4]'
                )}
              >
                <Kanban className="h-3.5 w-3.5" />
                Board
              </button>
              <button
                type="button"
                onClick={() => setView('list')}
                className={cn(
                  'inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-xs font-medium cursor-pointer',
                  view === 'list' ? 'bg-[#C9A96B] text-[#091319]' : 'text-[#C8C2B4]'
                )}
              >
                <List className="h-3.5 w-3.5" />
                List
              </button>
            </div>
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
          className="flex items-center justify-between gap-2 rounded-xl border border-[#F5928C]/40 bg-[#B43A34]/20 px-4 py-2.5 text-xs text-[#F5928C]"
        >
          <span>{errorToast}</span>
          <button type="button" onClick={() => setErrorToast(null)} className="cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Filter Bar */}
      <LiquidGlass preset="vessel" className="rounded-[18px] border border-[#F4EFE3]/12 p-3.5">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA2A3]" />
            <Input
              placeholder="Search title, code, or description…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)} aria-label="Filter by team">
            <option value="all">All teams</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
          <Select value={ownerFilter} onChange={(e) => setOwnerFilter(e.target.value)} aria-label="Filter by owner">
            <option value="all">All owners</option>
            <option value="unassigned">Unassigned</option>
            {members.map((m) => (
              <option key={m.memberId} value={m.memberId}>
                {m.displayName || m.fullName}
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-2">
            <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} aria-label="Filter by priority">
              <option value="all">Priority</option>
              {TASK_PRIORITIES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </Select>
            <Select value={conditionFilter} onChange={(e) => setConditionFilter(e.target.value)} aria-label="Filter by condition">
              <option value="all">All</option>
              <option value="blocked">Blocked</option>
              <option value="overdue">Overdue</option>
            </Select>
          </div>
        </div>
      </LiquidGlass>

      {/* Board or Accessible List View */}
      {filteredTasks.length === 0 && !createOpen ? (
        <EmptyState
          icon={<Kanban className="h-5 w-5" />}
          title="No tasks match these filters."
          description={
            tasks.length === 0
              ? 'Create your first task to populate the VEYRA execution board.'
              : 'Adjust your search or filters to see tasks.'
          }
          action={
            canCreate ? (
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
          <div className="flex gap-4 overflow-x-auto pb-3">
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
              <div className="w-[270px]">
                <KanbanCardBody task={activeTask} timezone={timezone} isDragging />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      ) : (
        <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 overflow-hidden">
          <div className="divide-y divide-[#F4EFE3]/10">
            {filteredTasks.map((tk) => {
              const overdue = isOverdue(tk.due_date, tk.status, timezone);
              const editable = canDragTask(tk);
              return (
                <div
                  key={tk.id}
                  className={cn(
                    'flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between',
                    tk.is_blocked && 'border-l-[3px] border-l-[#FFAC6B]'
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/tasks/${tk.id}`}
                      className="inline-flex flex-wrap items-center gap-2 hover:text-[#EBE0A0]"
                    >
                      <span className="font-mono text-xs text-[#9AA2A3]">{tk.task_code}</span>
                      <span className="text-sm font-medium text-[#F4EFE3]">{tk.title}</span>
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#9AA2A3]">
                      <span>{tk.team_name}</span>
                      <span>·</span>
                      <span>{tk.owner_name ?? 'Unassigned'}</span>
                      {tk.due_date ? (
                        <>
                          <span>·</span>
                          <span className={overdue ? 'font-semibold text-[#F5928C]' : ''}>
                            Due {formatReadableDate(tk.due_date)}
                          </span>
                        </>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {tk.is_blocked ? <Badge tone="blocked">Blocked</Badge> : null}
                    {overdue ? <Badge tone="overdue">Overdue</Badge> : null}
                    <Badge tone={priorityTone(tk.priority)} className="capitalize">
                      {tk.priority}
                    </Badge>
                    {editable ? (
                      <Select
                        aria-label={`Change status for ${tk.title}`}
                        value={tk.status}
                        onChange={(e) =>
                          handleListStatusChange(tk.id, e.target.value as TaskStatus)
                        }
                        className="min-h-[36px] w-[140px] py-1 text-xs"
                      >
                        {TASK_STATUSES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <Badge tone="neutral">{tk.status.replace('_', ' ')}</Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </LiquidGlass>
      )}

      {/* Create Task Modal */}
      <AnimatePresence>
        {createOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCreateOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[90svh] overflow-y-auto"
            >
              <LiquidGlass preset="modal" className="rounded-[24px] border border-[#F4EFE3]/18 p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h2
                    className="text-2xl font-medium text-[#F4EFE3]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Create Task
                  </h2>
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-[#9AA2A3] hover:text-[#F4EFE3] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleCreate} className="space-y-4">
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

                  <label className="flex items-center gap-2.5 text-sm text-[#FFAC6B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newBlocked}
                      onChange={(e) => setNewBlocked(e.target.checked)}
                      className="h-4 w-4 accent-[#FFAC6B]"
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
                    <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={isPending}>
                      {isPending ? 'Creating…' : 'Create Task'}
                    </Button>
                  </div>
                </form>
              </LiquidGlass>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
