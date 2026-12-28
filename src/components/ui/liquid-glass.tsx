'use client';

import React, { useRef, useSyncExternalStore } from 'react';
import { cn } from '@/lib/utils';

export type LiquidGlassPreset = 'sidebar' | 'nav' | 'vessel' | 'control' | 'modal';

const PRESET_CLASS: Record<LiquidGlassPreset, string> = {
  sidebar: 'veyra-lg-sidebar',
  nav: 'veyra-lg-nav',
  vessel: 'veyra-lg-vessel',
  control: 'veyra-lg-control',
  modal: 'veyra-lg-modal',
};

interface LiquidGlassProps extends React.HTMLAttributes<HTMLDivElement> {
  preset?: LiquidGlassPreset;
  /** Enables subtle SVG optical displacement refraction on capable Chromium desktops. */
  refract?: boolean;
  /** Enables subtle pointer-tracking champagne/cyan specular sheen. */
  specular?: boolean;
  /** Hides the prismatic 1px edge border if custom borders are needed. */
  prismRim?: boolean;
  /** Shows the crisp top horizontal optical highlight lip. */
  topLip?: boolean;
  /** Shows subtle loading sheen sweep along top edge. */
  loading?: boolean;
}

function canUseSvgRefraction(): boolean {
  if (typeof window === 'undefined' || typeof CSS === 'undefined' || !CSS.supports) {
    return false;
  }
  if (window.innerWidth < 768) return false;
  if (window.matchMedia('(prefers-reduced-transparency: reduce)').matches) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const ua = navigator.userAgent;
  const isChromium = /Chrome|Chromium|Edg|OPR/.test(ua) && !/Firefox/.test(ua);
  if (!isChromium) return false;
  return (
    CSS.supports('backdrop-filter', 'url(#veyra-glass-refract)') ||
    CSS.supports('-webkit-backdrop-filter', 'url(#veyra-glass-refract)')
  );
}

/**
 * Layered optical Liquid Glass surface.
 * Combines translucent depth, masked prismatic edge rim, top specular lip,
 * pointer-tracked sheen, and strictly gated SVG displacement refraction.
 * Degrades cleanly under prefers-reduced-transparency and non-Chromium engines.
 */
export function LiquidGlass({
  preset = 'vessel',
  refract = false,
  specular = true,
  prismRim = true,
  topLip = true,
  loading = false,
  className,
  children,
  onPointerMove,
  onPointerLeave,
  ...props
}: LiquidGlassProps) {
  const ref = useRef<HTMLDivElement>(null);
  const refractSupported = useSyncExternalStore(
    () => () => {},
    () => canUseSvgRefraction(),
    () => false
  );
  const useRefract = refract && refractSupported;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (specular && e.pointerType === 'mouse' && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      ref.current.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      ref.current.style.setProperty('--my', `${e.clientY - rect.top}px`);
      ref.current.style.setProperty('--spec-op', '1');
    }
    onPointerMove?.(e);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (specular && ref.current) {
      ref.current.style.setProperty('--spec-op', '0');
    }
    onPointerLeave?.(e);
  };

  return (
    <div
      ref={ref}
      data-glass-preset={preset}
      data-refract={useRefract ? 'true' : 'false'}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        'veyra-glass-shell',
        PRESET_CLASS[preset],
        loading && 'veyra-rim-loading',
        className
      )}
      {...props}
    >
      {useRefract ? (
        <span className="veyra-lg-refract-backdrop" aria-hidden="true" />
      ) : null}
      {prismRim ? <span className="veyra-lg-prism-rim" aria-hidden="true" /> : null}
      {topLip ? <span className="veyra-lg-top-lip" aria-hidden="true" /> : null}
      {specular ? <span className="veyra-glass-specular" aria-hidden="true" /> : null}
      <div className="relative z-10 h-full w-full">{children}</div>
    </div>
  );
}
