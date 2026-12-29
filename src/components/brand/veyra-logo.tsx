import React from 'react';
import { cn } from '@/lib/utils';

interface VeyraLogoProps {
  /** Optical cap-height in pixels of the monogram and wordmark. */
  size?: number;
  /** Compact mode renders the standalone V monogram tile (for collapsed sidebar). */
  compact?: boolean;
  /** Optional subtitle below the lockup (e.g. "Internal Workspace"). */
  subtitle?: string;
  /** Surface polarity: on-dark (navy sidebar / auth) or on-light (cream headers). */
  variant?: 'on-dark' | 'on-light';
  className?: string;
}

/**
 * Official VEYRA brand lockup.
 * Optically aligns the two-polygon gold chamfered V monogram to Jost cap-height.
 * Screen readers, copy/paste, and DOM text extraction ALWAYS yield "VEYRA".
 */
export function VeyraLogo({
  size = 20,
  compact = false,
  subtitle,
  variant = 'on-dark',
  className,
}: VeyraLogoProps) {
  const isLight = variant === 'on-light';
  const markHeight = size;
  const markWidth = Math.round(size * 0.9);
  const wordmarkSize = Math.round(size * 0.84);

  const leftGold = isLight ? '#9E7B3A' : '#C9A96B';
  const rightGold = isLight ? '#C9A96B' : '#EBE0A0';

  const mark = (
    <svg
      viewBox="0 0 36 40"
      fill="none"
      aria-hidden="true"
      className="shrink-0 -translate-y-[0.03em]"
      style={{ width: markWidth, height: markHeight }}
    >
      <polygon points="1,2 7.2,2 19.2,38 15.2,38" fill={leftGold} />
      <polygon points="28.8,2 35,2 20.6,38 16.6,38" fill={rightGold} />
    </svg>
  );

  if (compact) {
    return (
      <span
        role="img"
        aria-label="VEYRA Workspace"
        className={cn(
          'inline-flex h-10 w-10 items-center justify-center rounded-xl border',
          isLight
            ? 'border-[#7A5C27]/25 bg-[#FCF9F2] shadow-sm'
            : 'border-[#C9A96B]/30 bg-[#122B39]/90 shadow-[inset_0_1px_rgba(255,253,245,0.16)]',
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
            className={cn(
              'font-normal uppercase',
              isLight ? 'text-[#0B1D27]' : 'text-[#F4EFE3]'
            )}
            style={{
              fontFamily: 'var(--font-wordmark)',
              fontSize: `${wordmarkSize}px`,
              lineHeight: 1,
              letterSpacing: '0.28em',
              marginLeft: '0.16em',
            }}
          >
            EYRA
          </span>
        </span>
      </span>
      {subtitle ? (
        <span
          className={cn(
            'mt-1.5 text-[10px] font-medium uppercase tracking-[0.2em]',
            isLight ? 'text-[#7A5C27]' : 'text-[#C9A96B]'
          )}
          style={{ fontFamily: 'var(--font-wordmark)' }}
        >
          {subtitle}
        </span>
      ) : null}
    </span>
  );
}
