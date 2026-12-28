import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Inter, Jost, Manrope } from 'next/font/google';
import { MotionConfig } from 'motion/react';
import './globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-cormorant',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-manrope',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-inter',
  display: 'swap',
});

const jost = Jost({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-jost',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'VEYRA Workspace — Internal Team Management',
    template: '%s · VEYRA Workspace',
  },
  description:
    'Invitation-only internal workspace for VEYRA’s founding team to manage tasks, departments, content production, meetings, and weekly updates.',
  robots: { index: false, follow: false },
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#0E1A20',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${cormorant.variable} ${manrope.variable} ${inter.variable} ${jost.variable}`}
    >
      <body className="min-h-svh bg-[#071015] text-[#F4EFE3] antialiased">
        {/* Global hidden SVG optical displacement filter used by Chromium-gated LiquidGlass */}
        <svg
          width="0"
          height="0"
          aria-hidden="true"
          className="pointer-events-none fixed h-0 w-0 overflow-hidden"
        >
          <defs>
            <filter
              id="veyra-glass-refract"
              x="-6%"
              y="-10%"
              width="112%"
              height="120%"
              colorInterpolationFilters="sRGB"
            >
              <feImage
                href="/glass/veyra_squircle_normal_128.png"
                x="0"
                y="0"
                width="100%"
                height="100%"
                preserveAspectRatio="none"
                result="normalMap"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="normalMap"
                scale="10"
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
          </defs>
        </svg>
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
      </body>
    </html>
  );
}
