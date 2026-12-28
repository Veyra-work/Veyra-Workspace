'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Calendar,
  CheckSquare,
  ClipboardList,
  Home,
  Kanban,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldAlert,
  Users,
  Video,
  X,
} from 'lucide-react';
import { VeyraLogo } from '@/components/brand/veyra-logo';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import { Badge } from '@/components/ui/primitives';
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
    <div className="flex min-h-svh w-full overflow-x-clip">
      {/* Collapsible Navy Sidebar */}
      <aside
        aria-label="Demo navigation"
        className={cn(
          'veyra-lg-sidebar sticky top-0 hidden h-svh shrink-0 flex-col transition-[width] duration-250 lg:flex',
          collapsed ? 'w-[76px]' : 'w-[252px]'
        )}
      >
        <div
          className={cn(
            'flex h-[68px] shrink-0 items-center border-b border-[#F4EFE3]/10',
            collapsed ? 'justify-center px-2' : 'justify-between px-5'
          )}
        >
          <Link href="/demo" aria-label="VEYRA Demo Home">
            <VeyraLogo size={20} compact={collapsed} />
          </Link>
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9AA2A3] hover:bg-[#F4EFE3]/10 hover:text-[#F4EFE3] cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {DEMO_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  'relative flex min-h-[42px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors',
                  collapsed && 'justify-center px-0',
                  active ? 'text-[#EBE0A0]' : 'text-[#C8C2B4] hover:bg-[#F4EFE3]/8 hover:text-[#F4EFE3]'
                )}
                style={{ fontFamily: 'var(--font-ui)' }}
              >
                {active ? (
                  <motion.span
                    layoutId="demo-sidebar-pill"
                    className="absolute inset-0 rounded-xl border border-[#C9A96B]/35 bg-gradient-to-r from-[#C9A96B]/18 to-[#1F4A5A]/38"
                  />
                ) : null}
                <Icon className={cn('relative z-10 h-[18px] w-[18px] shrink-0', active && 'text-[#C9A96B]')} />
                {!collapsed ? <span className="relative z-10 truncate">{item.label}</span> : null}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[#F4EFE3]/10 p-3 space-y-2">
          {collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              className="flex h-9 w-full items-center justify-center rounded-lg text-[#9AA2A3] hover:bg-[#F4EFE3]/10 cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          ) : (
            <div className="rounded-xl border border-[#F2C97D]/25 bg-[#BA862A]/12 p-2.5 text-[11px] text-[#F2C97D]">
              <p className="font-semibold">Demo Viewer (Read-Only)</p>
              <p className="mt-0.5 text-[#C8C2B4]">Isolated fictional preview</p>
            </div>
          )}
          <Link
            href="/login"
            className={cn(
              'flex min-h-[38px] items-center gap-2 rounded-xl px-3 text-xs font-medium text-[#C8C2B4] hover:bg-[#F4EFE3]/8 hover:text-[#EBE0A0]',
              collapsed && 'justify-center px-0'
            )}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed ? <span>Exit Demo / Sign In</span> : null}
          </Link>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Persistent clear Demo Isolation Banner */}
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2C97D]/30 bg-[#1B2B2D]/95 px-4 py-2 text-[11px] text-[#F2C97D] sm:px-6 lg:px-8"
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            <span>
              <strong>DEMO PREVIEW</strong> · Fictional sample data · Isolated from the live workspace · Privileged actions disabled
            </span>
          </span>
          <Link href="/login" className="shrink-0 font-semibold text-[#EBE0A0] underline">
            Member Sign In
          </Link>
        </div>

        {/* Sticky Top Header */}
        <header className="veyra-lg-nav sticky top-0 z-30 flex h-[54px] items-center justify-between gap-3 border-b border-[#F4EFE3]/10 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link href="/demo" className="lg:hidden" aria-label="VEYRA Demo Home">
              <VeyraLogo size={18} />
            </Link>
            <span className="hidden text-xs font-medium uppercase tracking-[0.16em] text-[#9AA2A3] lg:inline">
              VEYRA Workspace · Interactive Preview
            </span>
          </div>
          <Badge tone="warning">
            <CheckSquare className="h-3 w-3" /> Demo Mode
          </Badge>
        </header>

        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile demo navigation"
        className="veyra-lg-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[#F4EFE3]/12 px-1 pb-[env(safe-area-inset-bottom)] lg:hidden"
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
                'flex min-h-[60px] flex-col items-center justify-center gap-1 text-[10px] font-medium',
                active ? 'text-[#EBE0A0]' : 'text-[#9AA2A3]'
              )}
            >
              <Icon className={cn('h-5 w-5', active && 'text-[#C9A96B]')} />
              <span>{short}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="More demo routes"
          className="flex min-h-[60px] flex-col items-center justify-center gap-1 text-[10px] font-medium text-[#9AA2A3] cursor-pointer"
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>

      <AnimatePresence>
        {mobileOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-50 flex items-end bg-black/65 backdrop-blur-xs lg:hidden"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.24 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full"
            >
              <LiquidGlass preset="modal" className="rounded-t-[26px] border-t border-[#F4EFE3]/18 p-5 pb-8">
                <div className="mb-4 flex items-center justify-between">
                  <VeyraLogo size={18} />
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    className="flex h-10 w-10 items-center justify-center text-[#C8C2B4] cursor-pointer"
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
                        className="flex min-h-[48px] items-center gap-2 rounded-xl border border-[#F4EFE3]/12 bg-[#133443]/60 px-3.5 text-sm text-[#F4EFE3]"
                      >
                        <Icon className="h-4 w-4 text-[#C9A96B]" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
                <Link
                  href="/login"
                  className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#C9A96B]/40 bg-[#C9A96B]/15 text-sm font-medium text-[#EBE0A0]"
                >
                  <LogOut className="h-4 w-4" />
                  Exit Demo / Sign In
                </Link>
              </LiquidGlass>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
