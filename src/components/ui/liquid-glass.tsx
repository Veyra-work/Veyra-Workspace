'use client';

import React, { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export type LiquidGlassPreset =
  | 'sidebar'
  | 'nav'
  | 'vessel'
  | 'control'
  | 'modal'
  | 'modal-dark'
  | 'control-dark';

const PRESET_CLASS: Record<LiquidGlassPreset, string> = {
  sidebar: 'veyra-lg-sidebar veyra-glass-dark-rim',
  nav: 'veyra-lg-nav',
  vessel: 'veyra-lg-vessel',
  control: 'veyra-lg-control',
  modal: 'veyra-lg-modal',
  'modal-dark': 'veyra-lg-modal-dark veyra-glass-dark-rim',
  'control-dark': 'veyra-lg-control-dark veyra-glass-dark-rim',
};

interface LiquidGlassProps extends React.HTMLAttributes<HTMLDivElement> {
  preset?: LiquidGlassPreset;
  /** Enables subtle SVG contour refraction on Chromium desktops >= 1024px (empty backdrop only). */
  refract?: boolean;
  /** Enables pointer-tracked soft directional sheen on mouse devices (zero React re-renders). */
  specular?: boolean;
  /** Shows the 1px masked prismatic edge rim. */
  prismRim?: boolean;
  /** Shows the crisp top horizontal optical highlight lip. */
  topLip?: boolean;
  /** Shows subtle loading sheen sweep along top edge. */
  loading?: boolean;
}

function evaluateRefractionSupport(): boolean {
  if (typeof window === 'undefined' || typeof CSS === 'undefined' || !CSS.supports) {
    return false;
  }
  if (window.innerWidth < 1024) return false;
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
 * Selective Optical Liquid Glass surface.
 * Dynamically reacts to resize, prefers-reduced-transparency, and prefers-reduced-motion.
 * Never applies SVG displacement to text, icons, or inputs — only to an empty backdrop layer.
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
  const [refractSupported, setRefractSupported] = useState(false);

  useEffect(() => {
    if (!refract || typeof window === 'undefined') return;
    const mqTrans = window.matchMedia('(prefers-reduced-transparency: reduce)');
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setRefractSupported(evaluateRefractionSupport());
    update();
    mqTrans.addEventListener('change', update);
    mqMotion.addEventListener('change', update);
    window.addEventListener('resize', update, { passive: true });
    return () => {
      mqTrans.removeEventListener('change', update);
      mqMotion.removeEventListener('change', update);
      window.removeEventListener('resize', update);
    };
  }, [refract]);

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
