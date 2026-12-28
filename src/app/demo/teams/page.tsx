'use client';

import React, { useState } from 'react';
import { Box, LayoutGrid } from 'lucide-react';
import { DEMO_TEAMS } from '@/lib/demo/sample-data';
import { TeamsConstellationCanvas } from '@/components/three/lazy-scenes';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import { Badge, Eyebrow, PageHeader } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

export default function DemoTeamsPage() {
  const [view, setView] = useState<'constellation' | 'grid'>('constellation');
  const [hovered, setHovered] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>('tech-product');

  const activeTeam = DEMO_TEAMS.find((t) => t.slug === (hovered ?? selected)) ?? DEMO_TEAMS[0]!;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Interactive 3D Department Preview"
        title="Teams (Demo)"
        description="Hover or click a sculptural motif to inspect each fictional department roster and goals."
        actions={
          <div className="inline-flex rounded-full border border-[#F4EFE3]/15 bg-[#09171E]/80 p-1">
            <button type="button" onClick={() => setView('constellation')} className={cn('inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-xs cursor-pointer', view === 'constellation' ? 'bg-[#C9A96B] text-[#091319] font-medium' : 'text-[#C8C2B4]')}>
              <Box className="h-3.5 w-3.5" /> 3D View
            </button>
            <button type="button" onClick={() => setView('grid')} className={cn('inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-xs cursor-pointer', view === 'grid' ? 'bg-[#C9A96B] text-[#091319] font-medium' : 'text-[#C8C2B4]')}>
              <LayoutGrid className="h-3.5 w-3.5" /> Grid
            </button>
          </div>
        }
      />

      {view === 'constellation' ? (
        <LiquidGlass preset="vessel" className="rounded-[24px] border border-[#C9A96B]/22 overflow-hidden">
          <div className="h-[260px] w-full sm:h-[320px]">
            <TeamsConstellationCanvas
              teams={DEMO_TEAMS.map((t) => ({ slug: t.slug, name: t.name, motifKey: t.motifKey }))}
              selectedSlug={selected}
              hoveredSlug={hovered}
              onHoverTeam={setHovered}
              onSelectTeam={setSelected}
            />
          </div>
          <div className="border-t border-[#F4EFE3]/10 bg-[#09171E]/65 px-5 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-[#F4EFE3]">{activeTeam.name}</h2>
              <Badge tone="gold">Sample Data</Badge>
            </div>
            <p className="mt-0.5 text-xs text-[#C8C2B4]">{activeTeam.description}</p>
            <p className="mt-1 text-[11px] text-[#9AA2A3]">Head: {activeTeam.headLabel}</p>
          </div>
        </LiquidGlass>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {DEMO_TEAMS.map((t) => (
          <button
            key={t.slug}
            type="button"
            onClick={() => setSelected(t.slug)}
            onMouseEnter={() => setHovered(t.slug)}
            onMouseLeave={() => setHovered(null)}
            className="text-left cursor-pointer"
          >
            <LiquidGlass preset="vessel" specular className={cn('h-full rounded-[20px] border p-5', selected === t.slug ? 'border-[#C9A96B]/55' : 'border-[#F4EFE3]/12')}>
              <Eyebrow>{t.memberLabels.length} Fictional Members</Eyebrow>
              <h3 className="mt-1 text-2xl font-medium text-[#F4EFE3]" style={{ fontFamily: 'var(--font-display)' }}>{t.name}</h3>
              <p className="mt-1.5 text-xs text-[#C8C2B4]">{t.description}</p>
              <div className="mt-3 space-y-2">
                {t.goals.map((g) => (
                  <div key={g.id} className="text-[11px]">
                    <div className="flex justify-between text-[#C8C2B4]">
                      <span className="truncate">{g.title}</span>
                      <span className="tabular-nums">{g.progressPct}%</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#F4EFE3]/10">
                      <div className="h-full rounded-full bg-[#C9A96B]" style={{ width: `${g.progressPct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </LiquidGlass>
          </button>
        ))}
      </div>
    </div>
  );
}
