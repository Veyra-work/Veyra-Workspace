'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Plus, Video, X } from 'lucide-react';
import { upsertMeetingAction } from '@/app/actions/workspace';
import { formatZonedDateTime } from '@/lib/timezone';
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
import type { MeetingRow, MemberSummary, TeamRow } from '@/types/database';

export function MeetingsListClient({
  meetings,
  teams,
  members,
  canCreate,
  isOwner,
  timezone,
  openNewOnLoad = false,
}: {
  meetings: MeetingRow[];
  teams: TeamRow[];
  members: MemberSummary[];
  canCreate: boolean;
  isOwner: boolean;
  timezone: string;
  openNewOnLoad?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(openNewOnLoad && canCreate);
  const [title, setTitle] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [teamId, setTeamId] = useState(isOwner ? '' : teams[0]?.id ?? '');
  const [locationOrUrl, setLocationOrUrl] = useState('');
  const [agendaMd, setAgendaMd] = useState('');
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const toggleParticipant = (id: string) => {
    setSelectedParticipants((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    startTransition(async () => {
      const res = await upsertMeetingAction({
        title,
        startsAt,
        teamId: teamId || null,
        locationOrUrl: locationOrUrl || null,
        agendaMd,
        participantIds: selectedParticipants,
      });
      if (!res.ok || !res.data) {
        setErr(res.error ?? 'Could not schedule meeting.');
        return;
      }
      setOpen(false);
      router.push(`/meetings/${res.data.id}`);
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Coordination"
        title="Meetings"
        description="Track agendas, decisions, notes, and convert action items into tracked tasks without duplicates."
        actions={
          canCreate ? (
            <Button size="md" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" /> New Meeting
            </Button>
          ) : null
        }
      />

      {meetings.length === 0 ? (
        <EmptyState
          icon={<Video className="h-5 w-5" />}
          title="No meetings scheduled."
          description="Create a meeting to capture agendas, decisions, and convertible action items."
          action={
            canCreate ? (
              <Button size="sm" onClick={() => setOpen(true)}>
                <Plus className="h-4 w-4" /> Schedule meeting
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {meetings.map((m) => (
            <Link key={m.id} href={`/meetings/${m.id}`} className="group block">
              <LiquidGlass preset="vessel" specular className="h-full rounded-[20px] border border-[#F4EFE3]/12 p-5 transition-transform group-hover:-translate-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="info">{m.team_name ?? 'Cross-team'}</Badge>
                  <span className="text-xs text-[#C8C2B4] tabular-nums">
                    {formatZonedDateTime(m.starts_at, timezone)}
                  </span>
                </div>
                <h2 className="mt-2.5 text-2xl font-medium text-[#F4EFE3]" style={{ fontFamily: 'var(--font-display)' }}>
                  {m.title}
                </h2>
                {m.agenda_md ? (
                  <p className="mt-1.5 line-clamp-2 text-xs text-[#C8C2B4]">{m.agenda_md}</p>
                ) : null}
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#C9A96B]">
                  Open notes & action items <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </LiquidGlass>
            </Link>
          ))}
        </div>
      )}

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          >
            <motion.div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg max-h-[90svh] overflow-y-auto">
              <LiquidGlass preset="modal" className="rounded-[24px] border border-[#F4EFE3]/18 p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-2xl font-medium text-[#F4EFE3]" style={{ fontFamily: 'var(--font-display)' }}>
                    Schedule Meeting
                  </h2>
                  <button type="button" onClick={() => setOpen(false)} className="text-[#9AA2A3] cursor-pointer">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {err ? <p className="mb-3 text-xs text-[#F5928C]">{err}</p> : null}
                <form onSubmit={handleCreate} className="space-y-3.5">
                  <div className="space-y-1">
                    <Label htmlFor="m-title">Title</Label>
                    <Input id="m-title" required value={title} onChange={(e) => setTitle(e.target.value)} />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="m-start">Date & Time</Label>
                      <Input id="m-start" type="datetime-local" required value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="m-team">Team</Label>
                      <Select id="m-team" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
                        {isOwner ? <option value="">Cross-team / Leadership</option> : null}
                        {teams.map((t) => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                        ))}
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="m-loc">Link / Location (Optional)</Label>
                    <Input id="m-loc" value={locationOrUrl} onChange={(e) => setLocationOrUrl(e.target.value)} placeholder="Meet URL or room" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="m-agenda">Agenda</Label>
                    <Textarea id="m-agenda" rows={3} value={agendaMd} onChange={(e) => setAgendaMd(e.target.value)} />
                  </div>
                  {members.length > 0 ? (
                    <div className="space-y-1.5">
                      <Label>Participants</Label>
                      <div className="flex flex-wrap gap-2">
                        {members.map((m) => {
                          const active = selectedParticipants.includes(m.memberId);
                          return (
                            <button
                              key={m.memberId}
                              type="button"
                              onClick={() => toggleParticipant(m.memberId)}
                              className={`rounded-full border px-3 py-1 text-xs cursor-pointer ${
                                active
                                  ? 'border-[#C9A96B]/60 bg-[#C9A96B]/20 text-[#EBE0A0]'
                                  : 'border-[#F4EFE3]/15 text-[#C8C2B4]'
                              }`}
                            >
                              {m.fullName}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button type="submit" disabled={isPending}>Create meeting</Button>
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
