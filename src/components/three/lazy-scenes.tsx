'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { SceneErrorBoundary } from '@/components/three/scene-error-boundary';
import { resolveQualityTier, type ResolvedQualityTier } from '@/components/three/quality-tier';
import {
  AuthRelicFallback,
  DashboardPulseFallback,
  TeamsConstellationFallback,
} from '@/components/three/svg-fallbacks';
import type { QualityTierPref } from '@/types/database';
import type { ConstellationTeamNode } from '@/components/three/teams-constellation-scene';

const AuthRelicDynamic = dynamic(
  () => import('@/components/three/auth-relic-scene'),
  { ssr: false }
);
const DashboardPulseDynamic = dynamic(
  () => import('@/components/three/dashboard-pulse-scene'),
  { ssr: false }
);
const TeamsConstellationDynamic = dynamic(
  () => import('@/components/three/teams-constellation-scene'),
  { ssr: false }
);

function useIdleTier(pref: QualityTierPref = 'auto'): [ResolvedQualityTier, boolean] {
  const [tier, setTier] = useState<ResolvedQualityTier>('off');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    let idleId: number | undefined;
    let timerId: number | undefined;
    const activate = () => {
      const resolved = resolveQualityTier(pref);
      setTier(resolved);
      if (resolved !== 'off') setMounted(true);
    };

    if (w.requestIdleCallback) {
      idleId = w.requestIdleCallback(activate, { timeout: 300 });
    } else {
      timerId = window.setTimeout(activate, 120);
    }

    return () => {
      if (idleId !== undefined && w.cancelIdleCallback) w.cancelIdleCallback(idleId);
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [pref]);

  return [tier, mounted];
}

export function AuthRelicCanvas({
  mode = 'login',
  paused = false,
  pref = 'auto',
}: {
  mode?: 'login' | 'invite';
  paused?: boolean;
  pref?: QualityTierPref;
}) {
  const [tier, mounted] = useIdleTier(pref);
  const [ready, setReady] = useState(false);
  const [lost, setLost] = useState(false);

  return (
    <div className="relative h-full w-full">
      <div
        className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
          ready && !lost && tier !== 'off' ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <AuthRelicFallback />
      </div>
      {mounted && !lost && tier !== 'off' ? (
        <SceneErrorBoundary fallback={<AuthRelicFallback />}>
          <AuthRelicDynamic
            tier={tier}
            mode={mode}
            paused={paused}
            onReady={() => setReady(true)}
            onContextLost={() => setLost(true)}
          />
        </SceneErrorBoundary>
      ) : null}
    </div>
  );
}

export function DashboardPulseCanvas({
  completionRatio = 0,
  hasBlocked = false,
  pref = 'auto',
}: {
  completionRatio?: number;
  hasBlocked?: boolean;
  pref?: QualityTierPref;
}) {
  const [tier, mounted] = useIdleTier(pref);
  const [ready, setReady] = useState(false);
  const [lost, setLost] = useState(false);

  return (
    <div className="relative h-full w-full">
      <div
        className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
          ready && !lost && tier !== 'off' ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <DashboardPulseFallback completionRatio={completionRatio} />
      </div>
      {mounted && !lost && tier !== 'off' ? (
        <SceneErrorBoundary
          fallback={<DashboardPulseFallback completionRatio={completionRatio} />}
        >
          <DashboardPulseDynamic
            tier={tier}
            completionRatio={completionRatio}
            hasBlocked={hasBlocked}
            onReady={() => setReady(true)}
            onContextLost={() => setLost(true)}
          />
        </SceneErrorBoundary>
      ) : null}
    </div>
  );
}

export function TeamsConstellationCanvas({
  teams,
  selectedSlug,
  hoveredSlug,
  onHoverTeam,
  onSelectTeam,
  pref = 'auto',
}: {
  teams: ConstellationTeamNode[];
  selectedSlug: string | null;
  hoveredSlug: string | null;
  onHoverTeam: (slug: string | null) => void;
  onSelectTeam: (slug: string) => void;
  pref?: QualityTierPref;
}) {
  const [tier, mounted] = useIdleTier(pref);
  const [ready, setReady] = useState(false);
  const [lost, setLost] = useState(false);

  return (
    <div className="relative h-full w-full">
      <div
        className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
          ready && !lost && tier !== 'off' ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <TeamsConstellationFallback />
      </div>
      {mounted && !lost && tier !== 'off' ? (
        <SceneErrorBoundary fallback={<TeamsConstellationFallback />}>
          <TeamsConstellationDynamic
            tier={tier}
            teams={teams}
            selectedSlug={selectedSlug}
            hoveredSlug={hoveredSlug}
            onHoverTeam={onHoverTeam}
            onSelectTeam={onSelectTeam}
            onReady={() => setReady(true)}
            onContextLost={() => setLost(true)}
          />
        </SceneErrorBoundary>
      ) : null}
    </div>
  );
}
