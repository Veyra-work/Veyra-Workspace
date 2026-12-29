'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Download,
  History,
  Loader2,
  MessageSquare,
  Paperclip,
  Pencil,
  RotateCcw,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import {
  addTaskCommentAction,
  deleteTaskAttachmentAction,
  deleteTaskCommentAction,
  editTaskCommentAction,
  registerTaskAttachmentAction,
  setTaskArchivedAction,
  updateTaskAction,
} from '@/app/actions/tasks';
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  BLOCKED_MIME_NOTE,
  MAX_ATTACHMENT_BYTES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '@/lib/constants';
import { formatReadableDate, formatZonedDateTime, isOverdue } from '@/lib/timezone';
import { formatFileSize } from '@/lib/utils';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import {
  Badge,
  Button,
  Eyebrow,
  Input,
  Label,
  Select,
  Textarea,
} from '@/components/ui/primitives';
import type {
  MemberSummary,
  TaskActivityRow,
  TaskAttachmentRow,
  TaskCommentRow,
  TaskPriority,
  TaskStatus,
  TaskWithRelations,
  TeamRow,
} from '@/types/database';

export function TaskDetailClient({
  task,
  comments,
  attachments,
  activity,
  teams,
  members,
  canManage,
  isAssignee,
  currentMemberId,
  isOwner,
  timezone,
}: {
  task: TaskWithRelations;
  comments: TaskCommentRow[];
  attachments: TaskAttachmentRow[];
  activity: TaskActivityRow[];
  teams: TeamRow[];
  members: MemberSummary[];
  canManage: boolean;
  isAssignee: boolean;
  currentMemberId: string;
  isOwner: boolean;
  timezone: string;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? '');
  const [teamId, setTeamId] = useState(task.team_id);
  const [ownerId, setOwnerId] = useState(task.owner_id ?? '');
  const [priority, setPriority] = useState<TaskPriority>(task.priority);
  const [dueDate, setDueDate] = useState(task.due_date ?? '');
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [isBlocked, setIsBlocked] = useState(task.is_blocked);
  const [blockerReason, setBlockerReason] = useState(task.blocker_reason ?? '');
  const [commentBody, setCommentBody] = useState('');
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentBody, setEditingCommentBody] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<{ url: string; name: string; mime: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const canEditStatus = canManage || isAssignee;
  const overdue = isOverdue(task.due_date, task.status, timezone);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (isBlocked && blockerReason.trim().length < 3) {
      setFeedback({ kind: 'err', msg: 'Enter a clear blocker reason before saving.' });
      return;
    }

    startTransition(async () => {
      const payload = canManage
        ? {
            taskId: task.id,
            title,
            description: description || null,
            teamId,
            ownerId: ownerId || null,
            priority,
            dueDate: dueDate || null,
            status,
            isBlocked,
            blockerReason: isBlocked ? blockerReason : null,
          }
        : {
            taskId: task.id,
            status,
            isBlocked,
            blockerReason: isBlocked ? blockerReason : null,
          };

      const res = await updateTaskAction(payload);
      if (!res.ok) {
        setFeedback({ kind: 'err', msg: res.error ?? 'Failed to save changes.' });
        return;
      }
      setFeedback({ kind: 'ok', msg: 'Task updated.' });
      router.refresh();
    });
  };

  const handleComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await addTaskCommentAction({ taskId: task.id, body: commentBody });
      if (!res.ok) {
        setFeedback({ kind: 'err', msg: res.error ?? 'Could not post comment.' });
        return;
      }
      setCommentBody('');
      router.refresh();
    });
  };

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setFeedback(null);
    if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(file.type)) {
      setFeedback({ kind: 'err', msg: BLOCKED_MIME_NOTE });
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setFeedback({ kind: 'err', msg: 'File exceeds 25 MB maximum.' });
      return;
    }

    setUploadPct(5);
    const prep = await fetch('/api/files/signed-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'upload',
        entityType: 'task',
        entityId: task.id,
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
      }),
    });

    if (!prep.ok) {
      setUploadPct(null);
      const body = (await prep.json().catch(() => ({}))) as { error?: string };
      setFeedback({ kind: 'err', msg: body.error ?? 'Upload authorisation failed.' });
      return;
    }

    const { intentId, signedUrl, cleanName } = (await prep.json()) as {
      intentId: string;
      signedUrl: string;
      cleanName: string;
    };

    // Upload directly via XMLHttpRequest to expose real progress %
    const uploadedOk = await new Promise<boolean>((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', signedUrl, true);
      xhr.setRequestHeader('Content-Type', file.type);
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) {
          setUploadPct(Math.round((ev.loaded / ev.total) * 100));
        }
      };
      xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
      xhr.onerror = () => resolve(false);
      xhr.send(file);
    });

    if (!uploadedOk) {
      setUploadPct(null);
      setFeedback({ kind: 'err', msg: 'File upload failed. No broken record was saved.' });
      return;
    }

    const reg = await registerTaskAttachmentAction({ intentId });

    setUploadPct(null);
    if (!reg.ok) {
      setFeedback({ kind: 'err', msg: reg.error ?? 'Failed to record file.' });
      return;
    }
    setFeedback({ kind: 'ok', msg: `Attachment "${cleanName}" uploaded privately.` });
    router.refresh();
  };

  const handlePreview = async (att: TaskAttachmentRow) => {
    setFeedback(null);
    const res = await fetch('/api/files/signed-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'download',
        entityType: 'task',
        attachmentId: att.id,
      }),
    });
    if (!res.ok) {
      setFeedback({ kind: 'err', msg: 'Not authorised to preview this file.' });
      return;
    }
    const { signedUrl } = (await res.json()) as { signedUrl: string };
    setPreviewUrl({ url: signedUrl, name: att.file_name, mime: att.mime_type });
  };

  const handleDownload = async (attachmentId: string) => {
    const res = await fetch('/api/files/signed-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'download',
        entityType: 'task',
        attachmentId,
      }),
    });
    if (!res.ok) {
      setFeedback({ kind: 'err', msg: 'Not authorised to download this file.' });
      return;
    }
    const { signedUrl } = (await res.json()) as { signedUrl: string };
    window.open(signedUrl, '_blank', 'noopener,noreferrer');
  };

  const handleDeleteAttachment = (attachmentId: string) => {
    if (!window.confirm('Remove this private attachment permanently?')) return;
    startTransition(async () => {
      const res = await deleteTaskAttachmentAction(attachmentId);
      if (!res.ok) {
        setFeedback({ kind: 'err', msg: res.error ?? 'Delete failed.' });
        return;
      }
      router.refresh();
    });
  };

  const handleToggleArchive = () => {
    const nextArchived = !task.archived_at;
    if (nextArchived && !window.confirm('Archive this task? It can be restored later.')) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await setTaskArchivedAction({ id: task.id, archived: nextArchived });
      if (!res.ok) {
        setFeedback({ kind: 'err', msg: res.error ?? 'Archive update failed.' });
        return;
      }
      setFeedback({ kind: 'ok', msg: nextArchived ? 'Task archived.' : 'Task restored.' });
      router.refresh();
    });
  };

  const handleSaveCommentEdit = (commentId: string) => {
    if (!editingCommentBody.trim()) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await editTaskCommentAction({
        commentId,
        taskId: task.id,
        body: editingCommentBody,
      });
      if (!res.ok) {
        setFeedback({ kind: 'err', msg: res.error ?? 'Could not edit comment.' });
        return;
      }
      setEditingCommentId(null);
      setEditingCommentBody('');
      router.refresh();
    });
  };

  const handleDeleteComment = (commentId: string) => {
    if (!window.confirm('Delete this comment?')) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteTaskCommentAction({ commentId, taskId: task.id });
      if (!res.ok) {
        setFeedback({ kind: 'err', msg: res.error ?? 'Could not delete comment.' });
        return;
      }
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/tasks"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7A5C27] hover:text-[#7A5C27]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Task Board
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-[#54666E]">{task.task_code}</span>
          {task.archived_at ? <Badge tone="neutral">Archived</Badge> : null}
          {task.is_blocked ? (
            <Badge tone="blocked">
              <AlertTriangle className="h-3 w-3" /> Blocked
            </Badge>
          ) : null}
          {overdue ? <Badge tone="overdue">Overdue</Badge> : null}
          {task.source_meeting_id ? (
            <Link href={`/meetings/${task.source_meeting_id}`}>
              <Badge tone="info">
                <Video className="h-3 w-3" />
                From meeting{task.source_meeting_title ? `: ${task.source_meeting_title}` : ''}
              </Badge>
            </Link>
          ) : null}
          {canManage ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={isPending}
              onClick={handleToggleArchive}
            >
              {task.archived_at ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5" /> Restore
                </>
              ) : (
                <>
                  <Archive className="h-3.5 w-3.5" /> Archive
                </>
              )}
            </Button>
          ) : null}
        </div>
      </div>

      {feedback ? (
        <div
          role={feedback.kind === 'err' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-2.5 text-xs ${
            feedback.kind === 'err'
              ? 'border-[#8E2723]/25 bg-[#FCE8E6] text-[#8E2723]'
              : 'border-[#165E44]/25 bg-[#E1F2EB] text-[#165E44]'
          }`}
        >
          {feedback.msg}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Editable Task Vessel + Attachments + Comments */}
        <div className="space-y-5 xl:col-span-8">
          <LiquidGlass preset="vessel" className="rounded-[22px] border border-[#0B1D27]/8 p-5 sm:p-6">
            <form onSubmit={handleSave} className="space-y-4">
              <Eyebrow>Task Details</Eyebrow>
              {canManage ? (
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="text-lg font-medium"
                  aria-label="Task title"
                />
              ) : (
                <h1
                  className="text-3xl font-medium text-[#0B1D27]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {task.title}
                </h1>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="dt-desc">Description</Label>
                {canManage ? (
                  <Textarea
                    id="dt-desc"
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                ) : (
                  <p className="whitespace-pre-wrap rounded-xl border border-[#0B1D27]/8 bg-[#EAE3D3]/45 p-3.5 text-sm text-[#475A63]">
                    {task.description || 'No description provided.'}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="dt-status">Workflow Status</Label>
                  <Select
                    id="dt-status"
                    value={status}
                    disabled={!canEditStatus}
                    onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  >
                    {TASK_STATUSES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="dt-team">Team</Label>
                  <Select
                    id="dt-team"
                    value={teamId}
                    disabled={!canManage}
                    onChange={(e) => setTeamId(e.target.value)}
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="dt-owner">Owner</Label>
                  <Select
                    id="dt-owner"
                    value={ownerId}
                    disabled={!canManage}
                    onChange={(e) => setOwnerId(e.target.value)}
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
                  <Label htmlFor="dt-priority">Priority</Label>
                  <Select
                    id="dt-priority"
                    value={priority}
                    disabled={!canManage}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  >
                    {TASK_PRIORITIES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="dt-due">Deadline</Label>
                  <Input
                    id="dt-due"
                    type="date"
                    disabled={!canManage}
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>

              {/* Separate Blocked Condition */}
              <div className="rounded-xl border border-[#FFAC6B]/28 bg-[#C4521C]/12 p-4 space-y-3">
                <label className="flex items-center gap-2.5 text-sm font-medium text-[#9A3B12] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isBlocked}
                    disabled={!canEditStatus}
                    onChange={(e) => setIsBlocked(e.target.checked)}
                    className="h-4 w-4 accent-[#FFAC6B]"
                  />
                  Mark task as blocked (alerts Team Head &amp; Workspace Owner)
                </label>
                {isBlocked ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="dt-blocker">Blocker Reason (Mandatory)</Label>
                    <Textarea
                      id="dt-blocker"
                      required
                      disabled={!canEditStatus}
                      value={blockerReason}
                      onChange={(e) => setBlockerReason(e.target.value)}
                      placeholder="Explain what is blocking progress and who can unblock it…"
                    />
                  </div>
                ) : null}
              </div>

              {canEditStatus ? (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <p className="text-[11px] text-[#54666E] tabular-nums">
                    Created {formatZonedDateTime(task.created_at, timezone)} · Updated{' '}
                    {formatZonedDateTime(task.updated_at, timezone)}
                  </p>
                  <Button type="submit" disabled={isPending}>
                    {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    Save changes
                  </Button>
                </div>
              ) : null}
            </form>
          </LiquidGlass>

          {/* Private Attachments */}
          <LiquidGlass preset="vessel" className="rounded-[22px] border border-[#0B1D27]/8 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Paperclip className="h-4 w-4 text-[#7A5C27]" />
                <h2 className="text-base font-semibold text-[#0B1D27]">Private Attachments</h2>
              </div>
              {canEditStatus ? (
                <label className="veyra-lg-control inline-flex min-h-[38px] items-center gap-2 rounded-full px-3.5 text-xs font-medium text-[#0B1D27] hover:border-[#143542]/30 cursor-pointer">
                  <Upload className="h-3.5 w-3.5 text-[#7A5C27]" />
                  Upload file
                  <input
                    type="file"
                    className="sr-only"
                    onChange={(e) => void handleUpload(e.target.files?.[0])}
                  />
                </label>
              ) : null}
            </div>
            <p className="text-[11px] text-[#54666E]">{BLOCKED_MIME_NOTE}</p>

            {uploadPct !== null ? (
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-[#7A5C27] tabular-nums">
                  <span>Uploading securely…</span>
                  <span>{uploadPct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#0B1D27]/8">
                  <div
                    className="h-full rounded-full bg-[#C9A96B] transition-all"
                    style={{ width: `${uploadPct}%` }}
                  />
                </div>
              </div>
            ) : null}

            {previewUrl ? (
              <div className="rounded-xl border border-[#143542]/18 bg-[#EAE3D3]/65 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-semibold text-[#143542]">{previewUrl.name}</span>
                  <button
                    type="button"
                    onClick={() => setPreviewUrl(null)}
                    className="font-medium text-[#475A63] hover:text-[#0B1D27] cursor-pointer"
                  >
                    Close preview
                  </button>
                </div>
                {previewUrl.mime.startsWith('image/') ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={previewUrl.url}
                    alt={previewUrl.name}
                    className="max-h-[360px] w-auto rounded-lg object-contain"
                  />
                ) : (
                  <object
                    data={previewUrl.url}
                    type="application/pdf"
                    aria-label={previewUrl.name}
                    className="h-[380px] w-full rounded-lg border border-[#0B1D27]/10 bg-[#FCF9F2]"
                  >
                    <p className="p-4 text-xs text-[#475A63]">
                      Inline PDF preview is unavailable in this browser.{' '}
                      <a
                        href={previewUrl.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#7A5C27] underline"
                      >
                        Open PDF in a new tab
                      </a>
                    </p>
                  </object>
                )}
              </div>
            ) : null}

            {attachments.length === 0 ? (
              <p className="text-xs text-[#54666E]">No attachments uploaded yet.</p>
            ) : (
              <div className="divide-y divide-[#0B1D27]/7">
                {attachments.map((att) => (
                  <div key={att.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm text-[#0B1D27]">{att.file_name}</p>
                      <p className="text-[11px] text-[#54666E] tabular-nums">
                        {formatFileSize(att.size_bytes)} · {att.mime_type}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {att.mime_type.startsWith('image/') || att.mime_type === 'application/pdf' ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handlePreview(att)}
                        >
                          Preview
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void handleDownload(att.id)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </Button>
                      {canEditStatus ? (
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Delete ${att.file_name}`}
                          onClick={() => handleDeleteAttachment(att.id)}
                          className="text-[#8E2723]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </LiquidGlass>

          {/* Comments */}
          <LiquidGlass preset="vessel" className="rounded-[22px] border border-[#0B1D27]/8 p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#7A5C27]" />
              <h2 className="text-base font-semibold text-[#0B1D27]">Comments</h2>
            </div>

            <div className="space-y-3">
              {comments.length === 0 ? (
                <p className="text-xs text-[#54666E]">No comments yet.</p>
              ) : (
                comments.map((c) => {
                  const canModify = c.author_id === currentMemberId || isOwner;
                  const isEditing = editingCommentId === c.id;
                  return (
                    <div
                      key={c.id}
                      className="rounded-xl border border-[#0B1D27]/8 bg-[#EAE3D3]/45 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#7A5C27]">
                          {c.author_name}
                          {c.edited_at ? (
                            <span className="ml-1.5 font-normal text-[#54666E]">(edited)</span>
                          ) : null}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-[#54666E] tabular-nums">
                            {formatZonedDateTime(c.created_at, timezone)}
                          </span>
                          {canModify && !isEditing ? (
                            <>
                              <button
                                type="button"
                                aria-label="Edit comment"
                                onClick={() => {
                                  setEditingCommentId(c.id);
                                  setEditingCommentBody(c.body);
                                }}
                                className="text-[#475A63] hover:text-[#143542] cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Delete comment"
                                onClick={() => handleDeleteComment(c.id)}
                                className="text-[#8E2723] hover:opacity-75 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          ) : null}
                        </div>
                      </div>
                      {isEditing ? (
                        <div className="mt-2 space-y-2">
                          <Textarea
                            rows={2}
                            value={editingCommentBody}
                            onChange={(e) => setEditingCommentBody(e.target.value)}
                          />
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setEditingCommentId(null);
                                setEditingCommentBody('');
                              }}
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isPending || !editingCommentBody.trim()}
                              onClick={() => handleSaveCommentEdit(c.id)}
                            >
                              Save
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-1.5 whitespace-pre-wrap text-sm text-[#0B1D27]">{c.body}</p>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleComment} className="space-y-2.5 pt-2">
              <Textarea
                rows={3}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder="Write a comment or update…"
              />
              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={isPending || !commentBody.trim()}>
                  Post comment
                </Button>
              </div>
            </form>
          </LiquidGlass>
        </div>

        {/* Right: Activity Timeline */}
        <div className="xl:col-span-4">
          <LiquidGlass preset="vessel" className="rounded-[22px] border border-[#0B1D27]/8 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#7A5C27]" />
              <h2 className="text-base font-semibold text-[#0B1D27]">Activity History</h2>
            </div>
            <div className="space-y-3">
              {activity.map((ev) => (
                <div
                  key={ev.id}
                  className="border-l border-[#143542]/18 pl-3 text-xs"
                >
                  <p className="text-[#0B1D27]">
                    <strong>{ev.actor_name}</strong>{' '}
                    <span className="text-[#475A63]">{ev.action.replace(/_/g, ' ')}</span>
                  </p>
                  {typeof ev.metadata.reason === 'string' && ev.metadata.reason ? (
                    <p className="mt-0.5 text-[#9A3B12]">Reason: {ev.metadata.reason}</p>
                  ) : null}
                  {typeof ev.metadata.to === 'string' ? (
                    <p className="mt-0.5 text-[#54666E]">
                      {typeof ev.metadata.from === 'string' ? `${ev.metadata.from} → ` : ''}
                      {ev.metadata.to}
                    </p>
                  ) : null}
                  <p className="mt-0.5 text-[10px] text-[#54666E] tabular-nums">
                    {formatZonedDateTime(ev.created_at, timezone)}
                  </p>
                </div>
              ))}
            </div>
            {task.due_date ? (
              <div className="border-t border-[#0B1D27]/8 pt-3 text-xs text-[#54666E]">
                Target deadline:{' '}
                <strong className={overdue ? 'text-[#8E2723]' : 'text-[#0B1D27]'}>
                  {formatReadableDate(task.due_date)}
                </strong>
              </div>
            ) : null}
          </LiquidGlass>
        </div>
      </div>
    </div>
  );
}
