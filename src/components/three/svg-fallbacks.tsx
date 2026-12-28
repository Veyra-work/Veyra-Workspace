import React from 'react';
import { cn } from '@/lib/utils';

/** Matched vector silhouette for S1 Convergence Relic (Auth stage) */
export function AuthRelicFallback({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 800 800"
      fill="none"
      aria-hidden="true"
      className={cn('h-full w-full object-contain', className)}
    >
      <defs>
        <radialGradient id="vy-auth-halo" cx="50%" cy="50%" r="48%">
          <stop offset="0%" stopColor="#1F5B70" stopOpacity="0.45" />
          <stop offset="55%" stopColor="#102A36" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#071015" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="vy-gold-left" x1="15%" y1="10%" x2="80%" y2="90%">
          <stop offset="0%" stopColor="#EBE0A0" stopOpacity="0.92" />
          <stop offset="48%" stopColor="#C9A96B" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#7A5D28" stopOpacity="0.72" />
        </linearGradient>
        <linearGradient id="vy-gold-right" x1="85%" y1="12%" x2="20%" y2="88%">
          <stop offset="0%" stopColor="#F5EBC4" stopOpacity="0.88" />
          <stop offset="50%" stopColor="#C9A96B" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#8E6C30" stopOpacity="0.65" />
        </linearGradient>
        <linearGradient id="vy-sapphire-core" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#8CD5EA" stopOpacity="0.48" />
          <stop offset="46%" stopColor="#194B5E" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#091C24" stopOpacity="0.52" />
        </linearGradient>
      </defs>
      <circle cx="400" cy="400" r="340" fill="url(#vy-auth-halo)" />
      {/* Inner sapphire optical torus silhouette */}
      <ellipse
        cx="400"
        cy="400"
        rx="168"
        ry="120"
        transform="rotate(-24 400 400)"
        stroke="url(#vy-sapphire-core)"
        strokeWidth="44"
      />
      <ellipse
        cx="400"
        cy="400"
        rx="168"
        ry="120"
        transform="rotate(-24 400 400)"
        stroke="#9CE0F4"
        strokeOpacity="0.26"
        strokeWidth="1.5"
      />
      {/* Dual converging brushed gold ribbons */}
      <path
        d="M 190 215 C 245 410, 325 545, 425 628 C 350 510, 295 365, 255 200 Z"
        fill="url(#vy-gold-left)"
        opacity="0.9"
      />
      <path
        d="M 610 198 C 560 405, 480 545, 378 628 C 448 510, 505 365, 545 205 Z"
        fill="url(#vy-gold-right)"
        opacity="0.88"
      />
      <circle cx="400" cy="400" r="218" stroke="#C9A96B" strokeOpacity="0.24" strokeWidth="1.2" />
      <circle cx="400" cy="400" r="248" stroke="#6EC0D8" strokeOpacity="0.16" strokeWidth="1" strokeDasharray="4 8" />
    </svg>
  );
}

/** Matched compact vector silhouette for S2 Dashboard Pulse */
export function DashboardPulseFallback({
  completionRatio = 0,
  className,
}: {
  completionRatio?: number;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(1, completionRatio));
  const circumference = 2 * Math.PI * 56;
  const dashOffset = circumference * (1 - clamped);

  return (
    <svg
      viewBox="0 0 420 200"
      fill="none"
      aria-hidden="true"
      className={cn('h-full w-full', className)}
      preserveAspectRatio="xMaxYMid slice"
    >
      <defs>
        <linearGradient id="vy-pulse-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#EBE0A0" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#9F834E" stopOpacity="0.45" />
        </linearGradient>
        <linearGradient id="vy-pulse-teal" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#6EC0D8" stopOpacity="0.06" />
          <stop offset="60%" stopColor="#3E839B" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#C9A96B" stopOpacity="0.28" />
        </linearGradient>
      </defs>
      <path
        d="M 40 165 C 145 140, 225 45, 395 62"
        stroke="url(#vy-pulse-teal)"
        strokeWidth="2.5"
      />
      <path
        d="M 85 180 C 185 135, 250 115, 410 120"
        stroke="url(#vy-pulse-gold)"
        strokeWidth="1.5"
        opacity="0.7"
      />
      <circle cx="315" cy="100" r="56" stroke="#F4EFE3" strokeOpacity="0.1" strokeWidth="4" />
      <circle
        cx="315"
        cy="100"
        r="56"
        stroke="#C9A96B"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
        transform="rotate(-90 315 100)"
      />
      <circle cx="315" cy="100" r="24" fill="#1F4A5A" fillOpacity="0.35" stroke="#6EC0D8" strokeOpacity="0.3" />
    </svg>
  );
}

/** Matched static vector fallback for S3 Teams Constellation */
export function TeamsConstellationFallback({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 900 300"
      fill="none"
      aria-hidden="true"
      className={cn('h-full w-full', className)}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id="vy-c-gold" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#C9A96B" stopOpacity="0.15" />
          <stop offset="50%" stopColor="#EBE0A0" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#C9A96B" stopOpacity="0.15" />
        </linearGradient>
      </defs>
      <ellipse cx="450" cy="155" rx="330" ry="62" stroke="url(#vy-c-gold)" strokeWidth="1.4" />
      {/* Tech */}
      <g transform="translate(215 150)">
        <circle r="48" fill="#133443" fillOpacity="0.7" stroke="#6EC0D8" strokeOpacity="0.45" />
        <polygon points="0,-28 24,0 0,28 -24,0" stroke="#EBE0A0" strokeWidth="1.6" fill="#1F4A5A" fillOpacity="0.45" />
      </g>
      {/* Biz Dev */}
      <g transform="translate(450 132)">
        <circle r="54" fill="#133443" fillOpacity="0.76" stroke="#C9A96B" strokeOpacity="0.6" />
        <path d="M -22 -24 C -4 8, 8 18, 22 -24" stroke="#EBE0A0" strokeWidth="2.5" fill="none" />
        <circle r="14" fill="#6EC0D8" fillOpacity="0.22" stroke="#6EC0D8" strokeOpacity="0.45" />
      </g>
      {/* Marketing */}
      <g transform="translate(685 150)">
        <circle r="48" fill="#133443" fillOpacity="0.7" stroke="#D8BD82" strokeOpacity="0.45" />
        <ellipse rx="28" ry="10" stroke="#EBE0A0" strokeWidth="1.3" />
        <ellipse rx="18" ry="6" cy="-12" stroke="#6EC0D8" strokeWidth="1.2" />
        <line x1="0" y1="-30" x2="0" y2="28" stroke="#C9A96B" strokeWidth="2" />
      </g>
    </svg>
  );
}
