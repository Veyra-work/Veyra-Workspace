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
    <div className="relative min-h-svh w-full overflow-x-clip bg-[#071015]">
      <div className="mx-auto grid min-h-svh w-full max-w-[1600px] grid-cols-1 lg:grid-cols-12">
        {/* Left sculptural 3D stage (Desktop) / subtle header crown (Mobile) */}
        <section
          aria-label="VEYRA visual showcase"
          className="relative flex flex-col justify-between overflow-hidden px-6 pt-6 pb-4 lg:col-span-6 lg:min-h-svh lg:px-12 lg:py-10 xl:col-span-7"
        >
          <div className="relative z-20 flex flex-wrap items-center justify-between gap-2.5">
            <VeyraLogo size={22} subtitle="Internal Workspace" />
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#C9A96B]/30 bg-[#102A36]/70 px-2.5 py-1 text-[10px] sm:px-3 sm:text-[11px] uppercase tracking-[0.12em] text-[#EBE0A0]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#C9A96B]" />
              Invitation Only
            </span>
          </div>

          {/* 3D Canvas — strictly behind scrim and never overlapping form */}
          <div className="relative mx-auto my-2 h-[180px] w-full max-w-[340px] sm:h-[240px] lg:my-0 lg:h-[520px] lg:max-w-[680px]">
            <AuthRelicCanvas mode={mode} paused={paused} />
            <div className="veyra-scrim-auth pointer-events-none absolute inset-0" />
          </div>

          <div className="relative z-20 hidden lg:flex lg:items-end lg:justify-between lg:gap-6">
            <div className="max-w-md">
              <p
                className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#C9A96B]"
                style={{ fontFamily: 'var(--font-wordmark)' }}
              >
                Where Experience Continues
              </p>
              <h2
                className="mt-2 text-3xl font-medium leading-[1.1] text-[#F4EFE3] xl:text-4xl"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Focused execution for VEYRA’s founding team.
              </h2>
              <p className="mt-2 text-sm text-[#C8C2B4]">
                Tasks, departments, content cadence, meetings, and weekly updates in one quiet command room.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="veyra-lg-control inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#C8C2B4] hover:text-[#F4EFE3] cursor-pointer"
              aria-pressed={paused}
              aria-label={paused ? 'Resume 3D animation' : 'Pause 3D animation'}
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {paused ? 'Play' : 'Pause'}
            </button>
          </div>
        </section>

        {/* Right unobstructed Liquid Glass authentication vessel */}
        <main className="relative z-20 flex items-center justify-center px-4 pb-10 pt-2 sm:px-8 lg:col-span-6 lg:min-h-svh lg:px-10 lg:py-12 xl:col-span-5">
          <LiquidGlass
            preset="modal"
            refract
            specular
            className="w-full max-w-[460px] rounded-[26px] border border-[#F4EFE3]/12 p-6 sm:p-8"
          >
            {children}
          </LiquidGlass>
        </main>
      </div>
    </div>
  );
}
