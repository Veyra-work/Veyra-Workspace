'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, Clock, Loader2 } from 'lucide-react';
import { reviewWeeklyUpdateAction, saveWeeklyUpdateAction } from '@/app/actions/workspace';
import { formatReadableDate, formatZonedDateTime } from '@/lib/timezone';
import { Badge, Button, Label, PageHeader, Textarea } from '@/components/ui/primitives';
import type { WeeklyUpdateRow } from '@/types/database';

function shiftWeek(isoMonday: string, deltaDays: number): string {
  const [y, m, d] = isoMonday.split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, (d ?? 1) + deltaDays));
  return dt.toISOString().slice(0, 10);
}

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
  const [prevWeek, setPrevWeek] = useState(currentWeekStart);
  const [prevUpdateId, setPrevUpdateId] = useState(myCurrentUpdate?.id ?? null);
  const [doneMd, setDoneMd] = useState(myCurrentUpdate?.done_md ?? '');
  const [doingMd, setDoingMd] = useState(myCurrentUpdate?.doing_md ?? '');
  const [stuckMd, setStuckMd] = useState(myCurrentUpdate?.stuck_md ?? '');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Re-sync composer cleanly whenever ?week= changes (UI-18 fix)
  if (prevWeek !== currentWeekStart || prevUpdateId !== (myCurrentUpdate?.id ?? null)) {
    setPrevWeek(currentWeekStart);
    setPrevUpdateId(myCurrentUpdate?.id ?? null);
    setDoneMd(myCurrentUpdate?.done_md ?? '');
    setDoingMd(myCurrentUpdate?.doing_md ?? '');
    setStuckMd(myCurrentUpdate?.stuck_md ?? '');
    setFeedback(null);
  }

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
    <div className="space-y-5">
      <PageHeader
        title="Weekly Updates"
        description={`Submit Done, Doing, and Stuck by ${deadlineLabel} (${timezone}).`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {/* Week Picker driving existing ?week=YYYY-MM-DD server param */}
            <div className="veyra-lg-control inline-flex items-center gap-1 rounded-full p-1">
              <button
                type="button"
                aria-label="Previous week"
                onClick={() => router.push(`/updates?week=${shiftWeek(currentWeekStart, -7)}`)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#143542] hover:bg-[#DCEBE7] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 text-xs font-semibold text-[#0B1D27] tabular-nums">
                Week of {formatReadableDate(currentWeekStart)}
              </span>
              <button
                type="button"
                aria-label="Next week"
                onClick={() => router.push(`/updates?week=${shiftWeek(currentWeekStart, 7)}`)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#143542] hover:bg-[#DCEBE7] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            {myCurrentUpdate?.status === 'submitted' ? (
              <Badge tone="success">
                <CheckCircle2 className="h-3.5 w-3.5" /> Submitted
              </Badge>
            ) : (
              <Badge tone="warning">
                <Clock className="h-3.5 w-3.5" /> {myCurrentUpdate ? 'Draft' : 'Pending'}
              </Badge>
            )}
          </div>
        }
      />

      {feedback ? (
        <div
          role={feedback.kind === 'err' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            feedback.kind === 'err'
              ? 'border-[#8E2723]/25 bg-[#FCE8E6] text-[#8E2723]'
              : 'border-[#165E44]/25 bg-[#E1F2EB] text-[#165E44]'
          }`}
        >
          {feedback.msg}
        </div>
      ) : null}

      {/* Editorial 3-column Writing Canvas */}
      <section className="veyra-card rounded-[20px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-[#143542]" />
            <h2 className="text-base font-semibold text-[#0B1D27]">Your Report</h2>
          </div>
          {myCurrentUpdate ? (
            <span className="text-xs text-[#54666E] tabular-nums">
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
          <p className="text-xs font-medium text-[#7A520B]">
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
      </section>

      {canReview && missingMembers.length > 0 ? (
        <section className="veyra-card rounded-[18px] border-l-[3px] border-l-[#9A3B12] p-5">
          <p className="text-sm font-semibold text-[#9A3B12]">
            {missingMembers.length} active {missingMembers.length === 1 ? 'member has' : 'members have'} not submitted for week of {formatReadableDate(currentWeekStart)}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {missingMembers.map((m) => (
              <Badge key={m.memberId} tone="blocked">
                {m.fullName}
              </Badge>
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <h2
          className="text-2xl font-medium text-[#0B1D27]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Submission History
        </h2>
        {allUpdates.length === 0 ? (
          <p className="text-sm text-[#54666E]">No submitted updates recorded yet.</p>
        ) : (
          <div className="space-y-4">
            {allUpdates.map((u) => (
              <article key={u.id} className="veyra-card rounded-[18px] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-[#0B1D27]">{u.member_name}</h3>
                    <p className="text-xs text-[#54666E]">
                      Week of {formatReadableDate(u.week_start_date)}
                      {u.submitted_at ? ` · Submitted ${formatZonedDateTime(u.submitted_at, timezone)}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={u.status === 'submitted' ? 'success' : 'warning'}>
                      {u.status === 'submitted' ? 'Submitted' : 'Draft'}
                    </Badge>
                    {u.reviewed_at ? <Badge tone="gold">Reviewed</Badge> : null}
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
                  <div className="rounded-xl bg-[#EAE3D3]/45 p-3.5">
                    <p className="font-bold text-[#165E44]">Done</p>
                    <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[#0B1D27]">{u.done_md || '—'}</p>
                  </div>
                  <div className="rounded-xl bg-[#EAE3D3]/45 p-3.5">
                    <p className="font-bold text-[#143542]">Doing</p>
                    <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[#0B1D27]">{u.doing_md || '—'}</p>
                  </div>
                  <div className="rounded-xl bg-[#EAE3D3]/45 p-3.5">
                    <p className="font-bold text-[#9A3B12]">Stuck</p>
                    <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[#0B1D27]">{u.stuck_md || '—'}</p>
                  </div>
                </div>
                {u.review_note ? (
                  <p className="rounded-xl bg-[#FBF3E0] p-3 text-xs text-[#7A5C27]">
                    <strong>Review ({u.reviewer_name ?? 'Reviewer'}):</strong> {u.review_note}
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
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
