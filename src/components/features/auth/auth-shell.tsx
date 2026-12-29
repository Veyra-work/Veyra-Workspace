'use client';

import React, { useState } from 'react';
import { Pause, Play, ShieldCheck } from 'lucide-react';
import { VeyraLogo } from '@/components/brand/veyra-logo';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import { AuthRelicCanvas } from '@/components/three/lazy-scenes';

export function AuthShell({
  mode = 'login',
  children,
}: {
  mode?: 'login' | 'invite';
  children: React.ReactNode;
}) {
  const [paused, setPaused] = useState(false);

  return (
    <div className="veyra-nocturne relative min-h-svh w-full overflow-x-clip">
      <div className="mx-auto grid min-h-svh w-full max-w-[1520px] grid-cols-1 lg:grid-cols-12">
        {/* Left sculptural 3D stage (compactly proportioned so 1280x720 fits with ZERO scroll!) */}
        <section
          aria-label="VEYRA visual showcase"
          className="relative flex flex-col justify-between overflow-hidden px-5 pt-4 pb-2 sm:px-8 lg:col-span-6 lg:min-h-svh lg:px-10 lg:py-6 xl:col-span-7 xl:py-8"
        >
          <div className="relative z-20 flex flex-wrap items-center justify-between gap-2">
            <VeyraLogo size={20} subtitle="Internal Workspace" variant="on-dark" />
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#C9A96B]/30 bg-[#102A36]/75 px-2.5 py-1 text-[11px] font-medium text-[#E6D29F]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#C9A96B]" />
              Invitation only
            </span>
          </div>

          {/* 3D Canvas — bounded height avoids top clipping & vertical overflow at 1280x720 */}
          <div className="relative mx-auto my-1 h-[150px] w-full max-w-[320px] sm:h-[210px] lg:my-auto lg:h-[min(410px,54svh)] lg:max-w-[560px] xl:h-[min(480px,58svh)] xl:max-w-[640px]">
            <AuthRelicCanvas mode={mode} paused={paused} />
            <div className="veyra-scrim-auth pointer-events-none absolute inset-0" />
          </div>

          <div className="relative z-20 hidden lg:flex lg:items-end lg:justify-between lg:gap-5">
            <div className="max-w-md">
              <p className="text-xs font-medium text-[#C9A96B]" style={{ fontFamily: 'var(--font-ui)' }}>
                Where experience continues
              </p>
              <h2
                className="mt-1 text-[28px] font-medium leading-[1.1] text-[#F4EFE3] xl:text-[34px]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Focused execution for VEYRA&apos;s founding team.
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#B8C5CA]">
                Tasks, departments, content cadence, meetings, and weekly updates in one quiet command room.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="veyra-lg-control-dark inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-[#D6CFC0] hover:text-[#F4EFE3] cursor-pointer"
              aria-pressed={paused}
              aria-label={paused ? 'Resume 3D animation' : 'Pause 3D animation'}
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {paused ? 'Play' : 'Pause'}
            </button>
          </div>
        </section>

        {/* Right unobstructed Liquid Glass authentication vessel */}
        <main className="relative z-20 flex items-center justify-center px-4 pb-8 pt-1 sm:px-8 lg:col-span-6 lg:min-h-svh lg:px-8 lg:py-6 xl:col-span-5">
          <LiquidGlass
            preset="modal-dark"
            refract
            specular
            className="w-full max-w-[440px] rounded-[24px] border border-[#F4EFE3]/14 p-5 sm:p-7"
          >
            {children}
          </LiquidGlass>
        </main>
      </div>
    </div>
  );
}
