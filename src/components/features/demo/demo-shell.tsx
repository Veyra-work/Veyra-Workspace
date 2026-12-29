'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Calendar,
  ClipboardList,
  Home,
  Kanban,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sparkles,
  Users,
  Video,
  X,
} from 'lucide-react';
import { VeyraLogo } from '@/components/brand/veyra-logo';
import { useDemoWorkspace } from '@/components/features/demo/demo-context';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import { cn } from '@/lib/utils';

const DEMO_NAV = [
  { href: '/demo', label: 'Home', icon: Home, primary: true },
  { href: '/demo/tasks', label: 'Task Board', icon: Kanban, primary: true },
  { href: '/demo/teams', label: 'Teams', icon: Users, primary: true },
  { href: '/demo/content', label: 'Content Calendar', icon: Calendar, primary: false },
  { href: '/demo/updates', label: 'Weekly Updates', icon: ClipboardList, primary: false },
  { href: '/demo/meetings', label: 'Meetings', icon: Video, primary: false },
  { href: '/demo/notifications', label: 'Notifications', icon: Bell, primary: true },
  { href: '/demo/settings', label: 'Settings', icon: Settings, primary: false },
] as const;

export function DemoShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { unreadCount } = useDemoWorkspace();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setMobileOpen(false);
  }

  const isActive = (href: string) =>
    href === '/demo' ? pathname === '/demo' : pathname.startsWith(href);

  return (
    <div className="flex min-h-svh w-full overflow-x-clip bg-[#F4EFE3]">
      {/* Persistent Deep Navy Sidebar (236px expanded / 72px collapsed) */}
      <aside
        aria-label="Demo navigation"
        className={cn(
          'veyra-lg-sidebar sticky top-0 hidden h-svh shrink-0 flex-col transition-[width] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] lg:flex',
          collapsed ? 'w-[72px]' : 'w-[236px]'
        )}
      >
        <div
          className={cn(
            'flex h-[60px] shrink-0 items-center border-b border-[#F4EFE3]/8',
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          )}
        >
          <Link href="/demo" aria-label="VEYRA Demo Home">
            <VeyraLogo size={19} compact={collapsed} variant="on-dark" />
          </Link>
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9EB0B8] hover:bg-[#F4EFE3]/10 hover:text-[#F4EFE3] cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3.5">
          {DEMO_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  'group relative flex min-h-[40px] items-center gap-2.5 rounded-xl px-3 text-[13.5px] font-medium transition-colors',
                  collapsed && 'justify-center px-0',
                  active
                    ? 'text-[#F4EFE3]'
                    : 'text-[#B8C5CA] hover:bg-[#F4EFE3]/7 hover:text-[#F4EFE3]'
                )}
                style={{ fontFamily: 'var(--font-ui)' }}
              >
                {active ? (
                  <motion.span
                    layoutId="demo-sidebar-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-xl border border-[#C9A96B]/28 bg-gradient-to-r from-[#194152] to-[#143542]/85 shadow-[inset_0_1px_0_rgba(255,252,238,0.12)]"
                  >
                    <span className="absolute left-0 top-2.5 bottom-2.5 w-[2.5px] rounded-full bg-[#C9A96B]" />
                  </motion.span>
                ) : null}
                <Icon
                  strokeWidth={1.75}
                  className={cn(
                    'relative z-10 h-[17px] w-[17px] shrink-0',
                    active ? 'text-[#E6D29F]' : 'text-[#8FA5AF] group-hover:text-[#D5DFE2]'
                  )}
                />
                {!collapsed ? <span className="relative z-10 truncate">{item.label}</span> : null}
                {!collapsed && item.href === '/demo/notifications' && unreadCount > 0 ? (
                  <span className="relative z-10 ml-auto inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#C9A96B] px-1.5 py-0.5 text-[10px] font-bold text-[#0B1D27] tabular-nums">
                    {unreadCount}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[#F4EFE3]/8 p-2.5 space-y-1.5">
          {collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              className="flex h-9 w-full items-center justify-center rounded-lg text-[#9EB0B8] hover:bg-[#F4EFE3]/10 cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          ) : (
            <div className="rounded-xl bg-[#122B39]/80 px-3 py-2.5 text-[11px] text-[#E6D29F]">
              <p className="font-semibold">Demo · Fictional data</p>
              <p className="mt-0.5 text-[#B8C5CA]">Local preview · No live writes</p>
            </div>
          )}
          <Link
            href="/login"
            className={cn(
              'flex min-h-[36px] items-center gap-2 rounded-xl px-3 text-xs font-medium text-[#B8C5CA] hover:bg-[#F4EFE3]/8 hover:text-[#E6D29F]',
              collapsed && 'justify-center px-0'
            )}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed ? <span>Member Sign In</span> : null}
          </Link>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Single Slim 52px Optical Liquid Glass Header (D2-03: replaces stacked double banner!) */}
        <header className="veyra-lg-nav sticky top-0 z-30 flex h-[52px] items-center justify-between gap-2 border-b border-[#0B1D27]/8 px-4 sm:px-5 lg:px-7 xl:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link href="/demo" className="lg:hidden shrink-0" aria-label="VEYRA Demo Home">
              <VeyraLogo size={17} variant="on-light" />
            </Link>
            <span
              className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-[#7A520B]/20 bg-[#FAF0D7] px-2.5 py-1 text-[11px] font-semibold text-[#7A520B]"
              role="status"
            >
              <Sparkles className="h-3 w-3 shrink-0" />
              <span className="truncate">Demo · Fictional data</span>
            </span>
            <span className="hidden text-xs text-[#54666E] md:inline">
              Isolated from live workspace · Changes stay in this browser
            </span>
          </div>
          <Link
            href="/login"
            className="veyra-lg-control shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold text-[#143542] hover:bg-[#FCF9F2]"
          >
            Sign in
          </Link>
        </header>

        <main className="mx-auto w-full max-w-[1560px] flex-1 px-4 pb-24 pt-5 sm:px-5 lg:px-7 lg:pb-10 lg:pt-6 xl:px-8">
          {children}
        </main>
      </div>

      {/* Floating Glass Mobile Bottom Nav */}
      <nav
        aria-label="Mobile demo navigation"
        className="veyra-lg-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[#0B1D27]/10 px-1 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {DEMO_NAV.filter((i) => i.primary).map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          const short =
            item.href === '/demo/tasks'
              ? 'Board'
              : item.href === '/demo/notifications'
              ? 'Alerts'
              : item.label;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
                active ? 'text-[#143542] font-semibold' : 'text-[#54666E]'
              )}
            >
              <span
                className={cn(
                  'flex h-7 w-11 items-center justify-center rounded-full transition-colors',
                  active && 'bg-[#DCEBE7]'
                )}
              >
                <Icon className={cn('h-[18px] w-[18px]', active ? 'text-[#143542]' : 'text-[#54666E]')} />
              </span>
              <span className="leading-none">{short}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="More demo routes"
          className="flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#54666E] cursor-pointer"
        >
          <span className="flex h-7 w-11 items-center justify-center rounded-full">
            <Menu className="h-[18px] w-[18px]" />
          </span>
          <span className="leading-none">More</span>
        </button>
      </nav>

      <AnimatePresence>
        {mobileOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-50 flex items-end bg-[#0B1D27]/45 backdrop-blur-[3px] lg:hidden"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full"
            >
              <LiquidGlass preset="modal" className="rounded-t-[24px] border-t border-[#0B1D27]/10 p-5 pb-8">
                <div className="mb-4 flex items-center justify-between">
                  <VeyraLogo size={18} variant="on-light" />
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-[#475A63] hover:bg-[#0B1D27]/8 cursor-pointer"
                    aria-label="Close menu"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {DEMO_NAV.filter((i) => !i.primary).map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          'flex min-h-[48px] items-center gap-2 rounded-xl bg-[#FCF9F2] px-3.5 text-sm font-medium text-[#0B1D27] shadow-xs',
                          isActive(item.href) && 'bg-[#DCEBE7] text-[#143542]'
                        )}
                      >
                        <Icon className="h-4 w-4 text-[#143542]" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
                <Link
                  href="/login"
                  className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#143542] text-sm font-semibold text-[#F4EFE3]"
                >
                  <LogOut className="h-4 w-4" />
                  Member Sign In
                </Link>
              </LiquidGlass>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
