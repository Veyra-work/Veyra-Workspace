'use client';

import React, { useState } from 'react';
import { Box, LayoutGrid, Users } from 'lucide-react';
import { DEMO_TEAMS, INITIAL_DEMO_TASKS } from '@/lib/demo/sample-data';
import { TeamsConstellationCanvas } from '@/components/three/lazy-scenes';
import { Badge, PageHeader } from '@/components/ui/primitives';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { cn } from '@/lib/utils';

export default function DemoTeamsPage() {
  const [view, setView] = useState<'constellation' | 'grid'>('constellation');
  const [hovered, setHovered] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>('tech-product');

  const activeTeam = DEMO_TEAMS.find((t) => t.slug === (hovered ?? selected)) ?? DEMO_TEAMS[0]!;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Teams"
        description={
          view === 'constellation'
            ? 'Select a sculpture or department pill below to inspect goals and sample progress.'
            : 'Department overview showing leads, members, and active goals.'
        }
        actions={
          <SegmentedControl
            layoutId="demo-teams-view"
            ariaLabel="Teams view mode"
            value={view}
            onValueChange={setView}
            options={[
              { value: 'constellation', label: '3D Constellation', icon: <Box className="h-3.5 w-3.5" /> },
              { value: 'grid', label: 'Grid', icon: <LayoutGrid className="h-3.5 w-3.5" /> },
            ]}
          />
        }
      />

      {view === 'constellation' ? (
        <div className="space-y-4">
          {/* Deep Navy Showcase framing luminous gold & sapphire sculptures */}
          <div className="veyra-navy-banner overflow-hidden rounded-[22px]">
            <div className="h-[250px] w-full sm:h-[290px]">
              <TeamsConstellationCanvas
                teams={DEMO_TEAMS.map((t) => ({ slug: t.slug, name: t.name, motifKey: t.motifKey }))}
                selectedSlug={selected}
                hoveredSlug={hovered}
                onHoverTeam={setHovered}
                onSelectTeam={setSelected}
              />
            </div>

            {/* Synchronized clickable HTML department pills directly beneath each sculpture (UI-08 fix!) */}
            <div className="grid grid-cols-1 gap-2 border-t border-[#F4EFE3]/10 bg-[#08151D]/65 p-3 sm:grid-cols-3">
              {DEMO_TEAMS.map((t) => {
                const active = activeTeam.slug === t.slug;
                const tTasks = INITIAL_DEMO_TASKS.filter((x) => x.teamSlug === t.slug);
                const tDone = tTasks.filter((x) => x.status === 'done').length;
                const pct = Math.round((tDone / Math.max(1, tTasks.length)) * 100);
                return (
                  <button
                    key={t.slug}
                    type="button"
                    onClick={() => setSelected(t.slug)}
                    onMouseEnter={() => setHovered(t.slug)}
                    onMouseLeave={() => setHovered(null)}
                    className={cn(
                      'flex min-h-[44px] items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-left transition-all cursor-pointer',
                      active
                        ? 'border border-[#C9A96B]/45 bg-[#194152] text-[#F4EFE3]'
                        : 'border border-transparent bg-[#F4EFE3]/5 text-[#B8C5CA] hover:bg-[#F4EFE3]/10 hover:text-[#F4EFE3]'
                    )}
                  >
                    <span className="truncate text-xs font-semibold">{t.name}</span>
                    <span className="shrink-0 text-[11px] font-medium text-[#E6D29F] tabular-nums">
                      {pct}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Single Focused Selected Department Panel (zero duplicate 3-card row!) */}
          <section className="veyra-card rounded-[18px] p-5 sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-xl">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    className="text-3xl font-medium text-[#0B1D27]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {activeTeam.name}
                  </h2>
                  <Badge tone="info">
                    <Users className="h-3 w-3" /> {activeTeam.memberLabels.length} members
                  </Badge>
                </div>
                <p className="mt-1.5 text-sm text-[#475A63]">{activeTeam.description}</p>
                <p className="mt-2 text-xs text-[#54666E]">
                  <strong className="font-semibold text-[#143542]">Head:</strong> {activeTeam.headLabel}
                </p>
              </div>
              <div className="w-full space-y-3 lg:max-w-md">
                {activeTeam.goals.map((g) => (
                  <div key={g.id}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#0B1D27] truncate">{g.title}</span>
                      <span className="shrink-0 font-semibold text-[#143542] tabular-nums">
                        {g.progressPct}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#DCEBE7]">
                      <div
                        className="h-full rounded-full bg-[#143542]"
                        style={{ width: `${g.progressPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {DEMO_TEAMS.map((t) => (
            <section key={t.slug} className="veyra-card rounded-[18px] p-5 flex flex-col">
              <span className="text-xs font-medium text-[#7A5C27]">
                {t.memberLabels.length} fictional members
              </span>
              <h2
                className="mt-1 text-2xl font-medium text-[#0B1D27]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {t.name}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#475A63] flex-1">{t.description}</p>
              <div className="mt-4 space-y-2.5 border-t border-[#0B1D27]/8 pt-3.5">
                {t.goals.map((g) => (
                  <div key={g.id} className="text-xs">
                    <div className="flex justify-between gap-2 text-[#0B1D27]">
                      <span className="truncate font-medium">{g.title}</span>
                      <span className="shrink-0 font-semibold text-[#143542] tabular-nums">
                        {g.progressPct}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#DCEBE7]">
                      <div
                        className="h-full rounded-full bg-[#143542]"
                        style={{ width: `${g.progressPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
