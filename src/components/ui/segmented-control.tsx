'use client';

import React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  layoutId: string;
  ariaLabel: string;
  surface?: 'light' | 'dark';
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Accessible Radix Tabs-backed animated segmented control with spring-gliding thumb.
 * Supports full arrow-key roving focus out of the box.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onValueChange,
  layoutId,
  ariaLabel,
  surface = 'light',
  size = 'sm',
  className,
}: SegmentedControlProps<T>) {
  const isDark = surface === 'dark';

  return (
    <TabsPrimitive.Root
      value={value}
      onValueChange={(v) => onValueChange(v as T)}
      className={cn('inline-flex', className)}
    >
      <TabsPrimitive.List
        aria-label={ariaLabel}
        className={cn(
          'inline-flex items-center rounded-full p-1',
          isDark
            ? 'border border-[#F4EFE3]/14 bg-[#07131A]/80'
            : 'veyra-lg-control border border-[#0B1D27]/10 bg-[#EAE3D3]/75'
        )}
      >
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <TabsPrimitive.Trigger
              key={opt.value}
              value={opt.value}
              className={cn(
                'relative inline-flex items-center justify-center gap-1.5 rounded-full font-medium transition-colors cursor-pointer select-none whitespace-nowrap focus-visible:outline-none focus-visible:ring-2',
                size === 'sm' ? 'min-h-[32px] px-3 text-xs' : 'min-h-[36px] px-3.5 text-xs',
                isDark
                  ? active
                    ? 'text-[#0B1D27] focus-visible:ring-[#C9A96B]'
                    : 'text-[#C8C2B4] hover:text-[#F4EFE3] focus-visible:ring-[#C9A96B]'
                  : active
                  ? 'text-[#143542] font-semibold focus-visible:ring-[#143542]'
                  : 'text-[#475A63] hover:text-[#0B1D27] focus-visible:ring-[#143542]'
              )}
              style={{ fontFamily: 'var(--font-ui)' }}
            >
              {active ? (
                <motion.span
                  layoutId={layoutId}
                  transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                  className={cn(
                    'absolute inset-0 rounded-full',
                    isDark
                      ? 'bg-gradient-to-br from-[#E6D29F] via-[#C9A96B] to-[#B6924F] shadow-[inset_0_1px_0_rgba(255,253,245,0.78),0_4px_14px_-6px_rgba(201,169,107,0.55)]'
                      : 'border border-[#0B1D27]/8 bg-[#FCF9F2] shadow-[0_2px_8px_-2px_rgba(11,29,39,0.16),inset_0_1px_0_rgba(255,253,248,0.95)]'
                  )}
                />
              ) : null}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {opt.icon}
                {opt.label}
              </span>
            </TabsPrimitive.Trigger>
          );
        })}
      </TabsPrimitive.List>
    </TabsPrimitive.Root>
  );
}
