'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Box, LayoutGrid, Megaphone, Pin, Plus, Users } from 'lucide-react';
import { createAnnouncementAction, createTeamAction, toggleAnnouncementPinAction } from '@/app/actions/workspace';
import { TeamsConstellationCanvas } from '@/components/three/lazy-scenes';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import {
  Badge,
  Button,
  EmptyState,
  Eyebrow,
  Input,
  Label,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui/primitives';
import { formatZonedDateTime } from '@/lib/timezone';
import { cn } from '@/lib/utils';
import type { AnnouncementRow, QualityTierPref, TeamRow } from '@/types/database';

export interface TeamCardStat {
  team: TeamRow;
  memberCount: number;
  headNames: string[];
  totalTasks: number;
  doneTasks: number;
  blockedTasks: number;
  progressPct: number;
}

export function TeamsOverviewClient({
  stats,
  announcements,
  role,
  headTeamIds,
  timezone,
  qualityPref,
}: {
  stats: TeamCardStat[];
  announcements: AnnouncementRow[];
  role: 'owner' | 'team_head' | 'member';
  headTeamIds: string[];
  timezone: string;
  qualityPref: QualityTierPref;
}) {
  const router = useRouter();
  const [view, setView] = useState<'constellation' | 'grid'>('constellation');
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(stats[0]?.team.slug ?? null);
  const [showAnnForm, setShowAnnForm] = useState(false);
  const [showTeamForm, setShowTeamForm] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annScope, setAnnScope] = useState<'workspace' | 'team'>(
    role === 'owner' ? 'workspace' : 'team'
  );
  const [annTeamId, setAnnTeamId] = useState(headTeamIds[0] ?? stats[0]?.team.id ?? '');
  const [annPinned, setAnnPinned] = useState(false);

  // Team create form (Owner)
  const [teamName, setTeamName] = useState('');
  const [teamSlug, setTeamSlug] = useState('');
  const [teamDesc, setTeamDesc] = useState('');

  const canAnnounce = role === 'owner' || headTeamIds.length > 0;
  const manageableTeams =
    role === 'owner' ? stats.map((s) => s.team) : stats.filter((s) => headTeamIds.includes(s.team.id)).map((s) => s.team);

  const activeStat =
    stats.find((s) => s.team.slug === (hoveredSlug ?? selectedSlug)) ?? stats[0] ?? null;

  const handlePublishAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    startTransition(async () => {
      const res = await createAnnouncementAction({
        title: annTitle,
        body: annBody,
        scope: annScope,
        teamId: annScope === 'team' ? annTeamId : null,
        isPinned: annPinned,
      });
      if (!res.ok) {
        setMsg(res.error ?? 'Failed to publish announcement.');
        return;
      }
      setAnnTitle('');
      setAnnBody('');
      setAnnPinned(false);
      setShowAnnForm(false);
      router.refresh();
    });
  };

  const handleCreateTeam = (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    startTransition(async () => {
      const res = await createTeamAction({
        name: teamName,
        slug: teamSlug,
        description: teamDesc,
        motifKey: 'default',
      });
      if (!res.ok) {
        setMsg(res.error ?? 'Could not create team.');
        return;
      }
      setTeamName('');
      setTeamSlug('');
      setTeamDesc('');
      setShowTeamForm(false);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation"
        title="Teams & Departments"
        description={
          view === 'constellation'
            ? 'Select a sculpture or department pill below to explore goals and authorised progress.'
            : 'Department overview showing leads, members, and active goals.'
        }
        actions={
          <>
            <div className="inline-flex rounded-full border border-[#0B1D27]/12 bg-[#EAE3D3]/80 p-1">
              <button
                type="button"
                onClick={() => setView('constellation')}
                className={cn(
                  'inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-xs font-medium cursor-pointer',
                  view === 'constellation' ? 'bg-[#143542] text-[#F4EFE3]' : 'text-[#475A63]'
                )}
              >
                <Box className="h-3.5 w-3.5" />
                3D View
              </button>
              <button
                type="button"
                onClick={() => setView('grid')}
                className={cn(
                  'inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-xs font-medium cursor-pointer',
                  view === 'grid' ? 'bg-[#143542] text-[#F4EFE3]' : 'text-[#475A63]'
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Grid
              </button>
            </div>
            {role === 'owner' ? (
              <Button size="sm" variant="secondary" onClick={() => setShowTeamForm((v) => !v)}>
                <Plus className="h-4 w-4" />
                Add Team
              </Button>
            ) : null}
          </>
        }
      />

      {msg ? (
        <div role="alert" className="rounded-xl border border-[#8E2723]/25 bg-[#FCE8E6] px-4 py-2.5 text-xs text-[#8E2723]">
          {msg}
        </div>
      ) : null}

      {showTeamForm ? (
        <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#143542]/18 p-5">
          <form onSubmit={handleCreateTeam} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="tm-name">Team Name</Label>
              <Input
                id="tm-name"
                required
                value={teamName}
                onChange={(e) => {
                  setTeamName(e.target.value);
                  setTeamSlug(
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/^-|-$/g, '')
                  );
                }}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="tm-slug">URL Slug</Label>
              <Input id="tm-slug" required value={teamSlug} onChange={(e) => setTeamSlug(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="tm-desc">Description</Label>
              <Input id="tm-desc" value={teamDesc} onChange={(e) => setTeamDesc(e.target.value)} />
            </div>
            <div className="sm:col-span-3 flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowTeamForm(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isPending}>
                Create team
              </Button>
            </div>
          </form>
        </LiquidGlass>
      ) : null}

      {stats.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No teams assigned yet."
          description="The Workspace Owner configures team memberships in Settings."
        />
      ) : (
        <>
          {view === 'constellation' ? (
            <div className="veyra-navy-banner rounded-[22px] overflow-hidden">
              <div className="h-[250px] w-full sm:h-[290px]">
                <TeamsConstellationCanvas
                  teams={stats.map((s) => ({
                    slug: s.team.slug,
                    name: s.team.name,
                    motifKey: s.team.motif_key,
                  }))}
                  selectedSlug={selectedSlug}
                  hoveredSlug={hoveredSlug}
                  onHoverTeam={setHoveredSlug}
                  onSelectTeam={(slug) => {
                    setSelectedSlug(slug);
                    router.push(`/teams/${slug}`);
                  }}
                  pref={qualityPref}
                />
              </div>

              {/* Synchronized clickable HTML department pills directly beneath each sculpture (UI-08 fix!) */}
              <div className="grid grid-cols-1 gap-2 border-t border-[#F4EFE3]/10 bg-[#08151D]/65 p-3 sm:grid-cols-3">
                {stats.map((s) => {
                  const active = activeStat?.team.slug === s.team.slug;
                  return (
                    <button
                      key={s.team.slug}
                      type="button"
                      onClick={() => setSelectedSlug(s.team.slug)}
                      onMouseEnter={() => setHoveredSlug(s.team.slug)}
                      onMouseLeave={() => setHoveredSlug(null)}
                      className={cn(
                        'flex min-h-[42px] items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-left transition-all cursor-pointer',
                        active
                          ? 'border border-[#C9A96B]/45 bg-[#194152] text-[#F4EFE3]'
                          : 'border border-transparent bg-[#F4EFE3]/5 text-[#B8C5CA] hover:bg-[#F4EFE3]/10 hover:text-[#F4EFE3]'
                      )}
                    >
                      <span className="truncate text-xs font-semibold">{s.team.name}</span>
                      <span className="shrink-0 text-[11px] font-medium text-[#E6D29F] tabular-nums">
                        {s.progressPct}%
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeStat ? (
                <div className="flex flex-col gap-3 border-t border-[#F4EFE3]/10 bg-[#0B1D27] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-[#F4EFE3]">{activeStat.team.name}</h2>
                      <Badge tone="dark-gold">{activeStat.progressPct}% complete</Badge>
                      {activeStat.blockedTasks > 0 ? (
                        <Badge tone="blocked">{activeStat.blockedTasks} blocked</Badge>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-xs text-[#C8D4D8]">{activeStat.team.description}</p>
                  </div>
                  <Button asChild size="sm">
                    <Link href={`/teams/${activeStat.team.slug}`}>
                      Open team <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Always-present accessible non-3D team cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {stats.map((s) => (
              <Link
                key={s.team.id}
                href={`/teams/${s.team.slug}`}
                onMouseEnter={() => setHoveredSlug(s.team.slug)}
                onMouseLeave={() => setHoveredSlug(null)}
                onFocus={() => setSelectedSlug(s.team.slug)}
                className="group block"
              >
                <LiquidGlass
                  preset="vessel"
                  specular
                  className={cn(
                    'h-full rounded-[20px] border p-5 transition-all group-hover:-translate-y-0.5',
                    selectedSlug === s.team.slug ? 'border-[#143542]/28' : 'border-[#0B1D27]/8'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Eyebrow>{s.memberCount} members</Eyebrow>
                      <h3
                        className="mt-1 text-2xl font-medium text-[#0B1D27]"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {s.team.name}
                      </h3>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#7A5C27] transition-transform group-hover:translate-x-1" />
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs text-[#475A63]">{s.team.description}</p>
                  <p className="mt-3 text-[11px] text-[#54666E]">
                    Head:{' '}
                    <span className="text-[#0B1D27]">
                      {s.headNames.length > 0 ? s.headNames.join(', ') : 'Unassigned'}
                    </span>
                  </p>
                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] text-[#475A63] tabular-nums">
                      <span>
                        {s.doneTasks}/{s.totalTasks} tasks done
                      </span>
                      <span>{s.progressPct}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#0B1D27]/8">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#143542] to-[#3A6674]"
                        style={{ width: `${s.progressPct}%` }}
                      />
                    </div>
                  </div>
                </LiquidGlass>
              </Link>
            ))}
          </div>
        </>
      )}

      {/* Announcements Section */}
      <section id="announcements" className="space-y-4 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-[#7A5C27]" />
            <h2
              className="text-2xl font-medium text-[#0B1D27]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Announcements
            </h2>
          </div>
          {canAnnounce ? (
            <Button size="sm" variant="secondary" onClick={() => setShowAnnForm((v) => !v)}>
              <Plus className="h-3.5 w-3.5" />
              Publish announcement
            </Button>
          ) : null}
        </div>

        {showAnnForm ? (
          <LiquidGlass preset="vessel" className="rounded-[20px] border border-[#143542]/18 p-5">
            <form onSubmit={handlePublishAnnouncement} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="ann-title">Title</Label>
                  <Input id="ann-title" required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="ann-scope">Scope</Label>
                    <Select
                      id="ann-scope"
                      value={annScope}
                      disabled={role !== 'owner'}
                      onChange={(e) => setAnnScope(e.target.value as 'workspace' | 'team')}
                    >
                      {role === 'owner' ? <option value="workspace">All teams</option> : null}
                      <option value="team">Specific team</option>
                    </Select>
                  </div>
                  {annScope === 'team' ? (
                    <div className="space-y-1">
                      <Label htmlFor="ann-team">Team</Label>
                      <Select id="ann-team" value={annTeamId} onChange={(e) => setAnnTeamId(e.target.value)}>
                        {manageableTeams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                  ) : null}
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="ann-body">Message</Label>
                <Textarea id="ann-body" required rows={3} value={annBody} onChange={(e) => setAnnBody(e.target.value)} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs text-[#7A5C27] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={annPinned}
                    onChange={(e) => setAnnPinned(e.target.checked)}
                    className="h-4 w-4 accent-[#C9A96B]"
                  />
                  Pin announcement
                </label>
                <div className="flex gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setShowAnnForm(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={isPending}>
                    Publish
                  </Button>
                </div>
              </div>
            </form>
          </LiquidGlass>
        ) : null}

        {announcements.length === 0 ? (
          <EmptyState
            icon={<Megaphone className="h-5 w-5" />}
            title="No announcements yet."
            description="Organisation-wide and team updates published by owners and heads appear here."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {announcements.map((ann) => (
              <LiquidGlass key={ann.id} preset="vessel" className="rounded-[18px] border border-[#0B1D27]/8 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {ann.is_pinned ? (
                      <Badge tone="gold">
                        <Pin className="h-3 w-3" /> Pinned
                      </Badge>
                    ) : null}
                    <Badge tone="info">
                      {ann.scope === 'workspace' ? 'Organisation-wide' : ann.team_name ?? 'Team'}
                    </Badge>
                  </div>
                  {role === 'owner' || (ann.team_id && headTeamIds.includes(ann.team_id)) ? (
                    <button
                      type="button"
                      onClick={() =>
                        startTransition(async () => {
                          await toggleAnnouncementPinAction(ann.id, !ann.is_pinned);
                          router.refresh();
                        })
                      }
                      className="text-xs text-[#54666E] hover:text-[#7A5C27] cursor-pointer"
                    >
                      {ann.is_pinned ? 'Unpin' : 'Pin'}
                    </button>
                  ) : null}
                </div>
                <h3 className="mt-2 text-lg font-semibold text-[#0B1D27]">{ann.title}</h3>
                <p className="mt-1.5 whitespace-pre-wrap text-sm text-[#475A63]">{ann.body}</p>
                <p className="mt-3 text-[11px] text-[#54666E]">
                  Posted by {ann.author_name} · {formatZonedDateTime(ann.published_at, timezone)}
                </p>
              </LiquidGlass>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
