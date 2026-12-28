'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ClipboardList, Clock, Loader2 } from 'lucide-react';
import { reviewWeeklyUpdateAction, saveWeeklyUpdateAction } from '@/app/actions/workspace';
import { formatReadableDate, formatZonedDateTime } from '@/lib/timezone';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import {
  Badge,
  Button,
  Eyebrow,
  Label,
  PageHeader,
  Textarea,
} from '@/components/ui/primitives';
import type { WeeklyUpdateRow } from '@/types/database';

export function WeeklyUpdatesClient({
  currentWeekStart,
  myCurrentUpdate,
  allUpdates,
  missingMembers,
  canReview,
  allowEditAfterSubmit,
  deadlineLabel,
  timezone,
}: {
  currentWeekStart: string;
  myCurrentUpdate: WeeklyUpdateRow | null;
  allUpdates: WeeklyUpdateRow[];
  missingMembers: { memberId: string; fullName: string }[];
  canReview: boolean;
  allowEditAfterSubmit: boolean;
  deadlineLabel: string;
  timezone: string;
}) {
  const router = useRouter();
  const [doneMd, setDoneMd] = useState(myCurrentUpdate?.done_md ?? '');
  const [doingMd, setDoingMd] = useState(myCurrentUpdate?.doing_md ?? '');
  const [stuckMd, setStuckMd] = useState(myCurrentUpdate?.stuck_md ?? '');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const locked = myCurrentUpdate?.status === 'submitted' && !allowEditAfterSubmit;

  const handleSave = (submit: boolean) => {
    setFeedback(null);
    startTransition(async () => {
      const res = await saveWeeklyUpdateAction({
        weekStartDate: currentWeekStart,
        doneMd,
        doingMd,
        stuckMd,
        submit,
      });
      if (!res.ok) {
        setFeedback({ kind: 'err', msg: res.error ?? 'Could not save weekly update.' });
        return;
      }
      setFeedback({
        kind: 'ok',
        msg: submit ? 'Weekly update submitted.' : 'Draft saved.',
      });
      router.refresh();
    });
  };

  const handleReview = (updateId: string) => {
    const note = reviewNotes[updateId]?.trim();
    if (!note) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await reviewWeeklyUpdateAction({ updateId, reviewNote: note });
      if (!res.ok) {
        setFeedback({ kind: 'err', msg: res.error ?? 'Review failed.' });
        return;
      }
      setReviewNotes((prev) => ({ ...prev, [updateId]: '' }));
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Week of ${formatReadableDate(currentWeekStart)} · ${timezone}`}
        title="Weekly Updates"
        description={`Submit Done, Doing, and Stuck by ${deadlineLabel}.`}
        actions={
          myCurrentUpdate?.status === 'submitted' ? (
            <Badge tone="success">
              <CheckCircle2 className="h-3.5 w-3.5" /> Submitted
            </Badge>
          ) : (
            <Badge tone="warning">
              <Clock className="h-3.5 w-3.5" /> {myCurrentUpdate ? 'Draft' : 'Not submitted yet'}
            </Badge>
          )
        }
      />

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

      {/* My Weekly Update Composer */}
      <LiquidGlass preset="vessel" className="rounded-[22px] border border-[#C9A96B]/22 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-[#C9A96B]" />
            <h2 className="text-base font-semibold text-[#F4EFE3]">Your Report</h2>
          </div>
          {myCurrentUpdate ? (
            <span className="text-[11px] text-[#9AA2A3] tabular-nums">
              Revisions: {myCurrentUpdate.revision_count}
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="wu-done">Done — Completed this week</Label>
            <Textarea
              id="wu-done"
              rows={6}
              disabled={locked}
              value={doneMd}
              onChange={(e) => setDoneMd(e.target.value)}
              placeholder="Shipped deliverables, decisions closed, milestones reached…"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wu-doing">Doing — Current & upcoming</Label>
            <Textarea
              id="wu-doing"
              rows={6}
              disabled={locked}
              value={doingMd}
              onChange={(e) => setDoingMd(e.target.value)}
              placeholder="Top priorities for the next 7 days…"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wu-stuck">Stuck — Blockers & help needed</Label>
            <Textarea
              id="wu-stuck"
              rows={6}
              disabled={locked}
              value={stuckMd}
              onChange={(e) => setStuckMd(e.target.value)}
              placeholder="Any blockers, dependencies, or support requested…"
            />
          </div>
        </div>

        {locked ? (
          <p className="text-xs text-[#F2C97D]">
            Editing after submission is locked under current workspace policy.
          </p>
        ) : (
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" disabled={isPending} onClick={() => handleSave(false)}>
              Save draft
            </Button>
            <Button type="button" disabled={isPending} onClick={() => handleSave(true)}>
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {myCurrentUpdate?.status === 'submitted' ? 'Update submission' : 'Submit weekly update'}
            </Button>
          </div>
        )}
      </LiquidGlass>

      {/* Missing Indicators for Owner / Heads */}
      {canReview && missingMembers.length > 0 ? (
        <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#FFAC6B]/30 p-5">
          <Eyebrow>Missing This Week</Eyebrow>
          <p className="mt-1 text-sm text-[#FFAC6B]">
            {missingMembers.length} active {missingMembers.length === 1 ? 'member has' : 'members have'} not
            submitted for week of {formatReadableDate(currentWeekStart)}:
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {missingMembers.map((m) => (
              <Badge key={m.memberId} tone="blocked">
                {m.fullName}
              </Badge>
            ))}
          </div>
        </LiquidGlass>
      ) : null}

      {/* Submission History & Review */}
      <section className="space-y-3">
        <h2
          className="text-2xl font-medium text-[#F4EFE3]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Submission History
        </h2>
        {allUpdates.length === 0 ? (
          <p className="text-sm text-[#9AA2A3]">No submitted updates recorded yet.</p>
        ) : (
          <div className="space-y-4">
            {allUpdates.map((u) => (
              <LiquidGlass key={u.id} preset="vessel" className="rounded-[20px] border border-[#F4EFE3]/12 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-[#F4EFE3]">{u.member_name}</h3>
                    <p className="text-xs text-[#9AA2A3]">
                      Week of {formatReadableDate(u.week_start_date)}
                      {u.submitted_at ? ` · Submitted ${formatZonedDateTime(u.submitted_at, timezone)}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={u.status === 'submitted' ? 'success' : 'warning'}>{u.status}</Badge>
                    {u.reviewed_at ? <Badge tone="gold">Reviewed</Badge> : null}
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
                  <div className="rounded-xl bg-[#09171E]/55 p-3">
                    <p className="font-semibold text-[#6ED3A7] uppercase tracking-[0.1em]">Done</p>
                    <p className="mt-1 whitespace-pre-wrap text-[#F4EFE3]">{u.done_md || '—'}</p>
                  </div>
                  <div className="rounded-xl bg-[#09171E]/55 p-3">
                    <p className="font-semibold text-[#7CC9E6] uppercase tracking-[0.1em]">Doing</p>
                    <p className="mt-1 whitespace-pre-wrap text-[#F4EFE3]">{u.doing_md || '—'}</p>
                  </div>
                  <div className="rounded-xl bg-[#09171E]/55 p-3">
                    <p className="font-semibold text-[#FFAC6B] uppercase tracking-[0.1em]">Stuck</p>
                    <p className="mt-1 whitespace-pre-wrap text-[#F4EFE3]">{u.stuck_md || '—'}</p>
                  </div>
                </div>
                {u.review_note ? (
                  <p className="rounded-xl border border-[#C9A96B]/25 bg-[#C9A96B]/10 p-3 text-xs text-[#EBE0A0]">
                    Review ({u.reviewer_name ?? 'Reviewer'}): {u.review_note}
                  </p>
                ) : canReview && u.status === 'submitted' ? (
                  <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                    <Textarea
                      rows={1}
                      placeholder="Add Head / Owner review note…"
                      value={reviewNotes[u.id] ?? ''}
                      onChange={(e) => setReviewNotes((prev) => ({ ...prev, [u.id]: e.target.value }))}
                      className="min-h-[42px]"
                    />
                    <Button size="sm" variant="secondary" disabled={isPending} onClick={() => handleReview(u.id)}>
                      Save review
                    </Button>
                  </div>
                ) : null}
              </LiquidGlass>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
