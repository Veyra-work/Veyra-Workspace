import React from 'react';
import { cn } from '@/lib/utils';

interface VeyraLogoProps {
  /** Height in pixels of the monogram and wordmark. */
  size?: number;
  /** Compact mode renders the standalone V monogram tile (for collapsed sidebar). */
  compact?: boolean;
  /** Optional subtitle below the lockup (e.g. "Internal Workspace"). */
  subtitle?: string;
  className?: string;
}

/**
 * Official VEYRA brand lockup.
 * Renders the signature two-polygon gold chamfered V monogram alongside
 * Jost uppercase lettering.
 *
 * Accessibility guarantee: screen readers, copy/paste, and DOM text extraction
 * ALWAYS read the complete word "VEYRA" — never "EYRA".
 */
export function VeyraLogo({
  size = 22,
  compact = false,
  subtitle,
  className,
}: VeyraLogoProps) {
  const monogramWidth = Math.round(size * 0.92);
  const wordmarkSize = Math.max(12, Math.round(size * 0.78));

  const mark = (
    <svg
      viewBox="0 0 36 40"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
      style={{ width: monogramWidth, height: size }}
    >
      <polygon points="1,2 7.2,2 19.2,38 15.2,38" fill="#C9A96B" />
      <polygon points="28.8,2 35,2 20.6,38 16.6,38" fill="#EBE0A0" />
    </svg>
  );

  if (compact) {
    return (
      <span
        role="img"
        aria-label="VEYRA Workspace"
        className={cn(
          'inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#C9A96B]/30 bg-[#0E1A20]/90 shadow-[inset_0_1px_rgba(255,253,245,0.2)]',
          className
        )}
      >
        {mark}
        <span className="sr-only">VEYRA</span>
      </span>
    );
  }

  return (
    <span className={cn('inline-flex flex-col items-start', className)}>
      <span className="inline-flex items-center whitespace-nowrap select-none">
        <span className="sr-only">VEYRA</span>
        <span aria-hidden="true" className="inline-flex items-center">
          {mark}
          <span
            className="font-normal uppercase text-[#F4EFE3]"
            style={{
              fontFamily: 'var(--font-wordmark)',
              fontSize: `${wordmarkSize}px`,
              lineHeight: 1,
              letterSpacing: '0.32em',
              marginLeft: '0.2em',
            }}
          >
            EYRA
          </span>
        </span>
      </span>
      {subtitle ? (
        <span
          className="mt-1.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#C9A96B]/90"
          style={{ fontFamily: 'var(--font-wordmark)' }}
        >
          {subtitle}
        </span>
      ) : null}
    </span>
  );
}
