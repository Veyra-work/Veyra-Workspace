'use client';

import type { QualityTierPref } from '@/types/database';

export type ResolvedQualityTier = 'high' | 'reduced' | 'off';

export function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

export function resolveQualityTier(pref: QualityTierPref = 'auto'): ResolvedQualityTier {
  if (typeof window === 'undefined') return 'off';
  if (pref === 'off') return 'off';
  if (!detectWebGLSupport()) return 'off';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion) return 'off';

  if (pref === 'high') return 'high';
  if (pref === 'reduced') return 'reduced';

  // Auto-detect based on viewport, memory, and logical cores
  const nav = navigator as Navigator & { deviceMemory?: number };
  const isSmall = window.innerWidth < 1024;
  const lowMemory = typeof nav.deviceMemory === 'number' && nav.deviceMemory < 4;
  const lowCores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency < 4;

  if (isSmall || lowMemory || lowCores) return 'reduced';
  return 'high';
}

export function getDprRange(tier: ResolvedQualityTier): [number, number] {
  return tier === 'high' ? [1, 1.75] : [1, 1.25];
}
