'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, CheckCircle2, Loader2, Plus } from 'lucide-react';
import {
  addMeetingActionItemAction,
  convertActionItemToTaskAction,
  upsertMeetingAction,
} from '@/app/actions/workspace';
import { formatReadableDate, formatZonedDateTime } from '@/lib/timezone';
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
  MeetingActionItemRow,
  MeetingRow,
  MemberSummary,
  TeamRow,
} from '@/types/database';

export function MeetingDetailClient({
  meeting,
  participantIds,
  actionItems,
  teams,
  members,
  canEdit,
  timezone,
}: {
  meeting: MeetingRow;
  participantIds: string[];
  actionItems: MeetingActionItemRow[];
  teams: TeamRow[];
  members: MemberSummary[];
  canEdit: boolean;
  timezone: string;
}) {
  const router = useRouter();
  const [agendaMd, setAgendaMd] = useState(meeting.agenda_md);
  const [notesMd, setNotesMd] = useState(meeting.notes_md);
  const [decisionsMd, setDecisionsMd] = useState(meeting.decisions_md);

  const [itemDesc, setItemDesc] = useState('');
  const [itemResp, setItemResp] = useState('');
  const [itemTeam, setItemTeam] = useState(meeting.team_id ?? teams[0]?.id ?? '');
  const [itemDue, setItemDue] = useState('');

  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSaveNotes = () => {
    setFeedback(null);
    startTransition(async () => {
      const res = await upsertMeetingAction({
        id: meeting.id,
        title: meeting.title,
        startsAt: meeting.starts_at,
        endsAt: meeting.ends_at,
        locationOrUrl: meeting.location_or_url,
        teamId: meeting.team_id,
        agendaMd,
        notesMd,
        decisionsMd,
        participantIds,
      });
      if (!res.ok) {
        setFeedback({ kind: 'err', msg: res.error ?? 'Could not save notes.' });
        return;
      }
      setFeedback({ kind: 'ok', msg: 'Meeting notes saved.' });
      router.refresh();
    });
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await addMeetingActionItemAction({
        meetingId: meeting.id,
        description: itemDesc,
        responsibleMemberId: itemResp || null,
        teamId: itemTeam || null,
        dueDate: itemDue || null,
      });
      if (!res.ok) {
        setFeedback({ kind: 'err', msg: res.error ?? 'Could not add action item.' });
        return;
      }
      setItemDesc('');
      setItemResp('');
      setItemDue('');
      router.refresh();
    });
  };

  const handleConvert = (actionItemId: string) => {
    if (convertingId) return; // Prevent double-click race on client; RPC also locks DB row
    setConvertingId(actionItemId);
    setFeedback(null);
    startTransition(async () => {
      const res = await convertActionItemToTaskAction(actionItemId, meeting.id);
      setConvertingId(null);
      if (!res.ok || !res.data) {
        setFeedback({ kind: 'err', msg: res.error ?? 'Conversion failed.' });
        return;
      }
      setFeedback({
        kind: 'ok',
        msg: res.data.alreadyConverted
          ? `Already linked to task ${res.data.taskCode}.`
          : `Converted into task ${res.data.taskCode}.`,
      });
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <Link
        href="/meetings"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C9A96B] hover:text-[#EBE0A0]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Meetings
      </Link>

      <LiquidGlass preset="vessel" className="rounded-[22px] border border-[#C9A96B]/22 p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">{meeting.team_name ?? 'Cross-team'}</Badge>
          <span className="text-xs text-[#C8C2B4] tabular-nums">
            {formatZonedDateTime(meeting.starts_at, timezone)}
          </span>
        </div>
        <h1 className="mt-2 text-3xl font-medium text-[#F4EFE3] sm:text-4xl" style={{ fontFamily: 'var(--font-display)' }}>
          {meeting.title}
        </h1>
        {meeting.location_or_url ? (
          <p className="mt-1 text-xs text-[#C9A96B]">{meeting.location_or_url}</p>
        ) : null}
      </LiquidGlass>

      {feedback ? (
        <div
          role={feedback.kind === 'err' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-2.5 text-xs ${
            feedback.kind === 'err'
              ? 'border-[#F5928C]/40 bg-[#B43A34]/20 text-[#F5928C]'
              : 'border-[#6ED3A7]/35 bg-[#26805C]/20 text-[#6ED3A7]'
          }`}
        >
          {feedback.msg}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Notes & Decisions */}
        <div className="space-y-4 xl:col-span-7">
          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 p-5 space-y-4">
            <Eyebrow>Record</Eyebrow>
            <div className="space-y-1.5">
              <Label htmlFor="md-agenda">Agenda</Label>
              <Textarea id="md-agenda" rows={3} disabled={!canEdit} value={agendaMd} onChange={(e) => setAgendaMd(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="md-notes">Meeting Notes</Label>
              <Textarea id="md-notes" rows={6} disabled={!canEdit} value={notesMd} onChange={(e) => setNotesMd(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="md-decisions">Key Decisions</Label>
              <Textarea id="md-decisions" rows={4} disabled={!canEdit} value={decisionsMd} onChange={(e) => setDecisionsMd(e.target.value)} />
            </div>
            {canEdit ? (
              <div className="flex justify-end">
                <Button size="sm" disabled={isPending} onClick={handleSaveNotes}>
                  Save meeting record
                </Button>
              </div>
            ) : null}
          </LiquidGlass>
        </div>

        {/* Action Items -> Task Conversion */}
        <div className="xl:col-span-5">
          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 p-5 space-y-4">
            <div>
              <Eyebrow>Follow-Through</Eyebrow>
              <h2 className="text-base font-semibold text-[#F4EFE3]">Action Items</h2>
            </div>

            {actionItems.length === 0 ? (
              <p className="text-xs text-[#9AA2A3]">No action items added yet.</p>
            ) : (
              <div className="space-y-3">
                {actionItems.map((item) => (
                  <div key={item.id} className="rounded-xl border border-[#F4EFE3]/10 bg-[#09171E]/55 p-3.5 space-y-2">
                    <p className="text-sm text-[#F4EFE3]">{item.description}</p>
                    <p className="text-[11px] text-[#9AA2A3]">
                      {item.responsible_member_name ?? 'Unassigned'} · {item.team_name ?? 'No team'}
                      {item.due_date ? ` · Due ${formatReadableDate(item.due_date)}` : ''}
                    </p>
                    {item.converted_task_id ? (
                      <Link
                        href={`/tasks/${item.converted_task_id}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#6ED3A7]/35 bg-[#26805C]/20 px-2.5 py-1 text-[11px] font-medium text-[#6ED3A7]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Linked task {item.converted_task_code}
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    ) : canEdit ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={convertingId === item.id || isPending}
                        onClick={() => handleConvert(item.id)}
                      >
                        {convertingId === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Plus className="h-3.5 w-3.5" />
                        )}
                        Convert to task
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}

            {canEdit ? (
              <form onSubmit={handleAddItem} className="space-y-2.5 border-t border-[#F4EFE3]/10 pt-4">
                <Label htmlFor="ai-desc">Add action item</Label>
                <Input
                  id="ai-desc"
                  required
                  placeholder="Describe concrete follow-up action…"
                  value={itemDesc}
                  onChange={(e) => setItemDesc(e.target.value)}
                />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Select value={itemResp} onChange={(e) => setItemResp(e.target.value)}>
                    <option value="">Responsible member</option>
                    {members.map((m) => (
                      <option key={m.memberId} value={m.memberId}>{m.fullName}</option>
                    ))}
                  </Select>
                  <Select value={itemTeam} onChange={(e) => setItemTeam(e.target.value)}>
                    <option value="">Select team</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </Select>
                </div>
                <div className="flex gap-2">
                  <Input type="date" value={itemDue} onChange={(e) => setItemDue(e.target.value)} />
                  <Button type="submit" size="sm" disabled={isPending} className="shrink-0">
                    Add
                  </Button>
                </div>
              </form>
            ) : null}
          </LiquidGlass>
        </div>
      </div>
    </div>
  );
}
