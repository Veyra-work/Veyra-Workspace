'use client';

import React, { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Calendar,
  CheckCheck,
  CheckSquare,
  ClipboardList,
  Home,
  Kanban,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Users,
  Video,
  X,
} from 'lucide-react';
import { VeyraLogo } from '@/components/brand/veyra-logo';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import { Badge } from '@/components/ui/primitives';
import { NAV_ITEMS, ROLE_LABELS } from '@/lib/constants';
import { cn, getInitials } from '@/lib/utils';
import { signOutAction } from '@/app/actions/auth';
import { updateSidebarPrefAction } from '@/app/actions/settings';
import { markAllNotificationsReadAction, markNotificationReadAction } from '@/app/actions/workspace';
import type { AuthenticatedMemberContext, NotificationRow } from '@/types/database';

const ICON_MAP = {
  home: Home,
  kanban: Kanban,
  'check-square': CheckSquare,
  users: Users,
  calendar: Calendar,
  'clipboard-list': ClipboardList,
  video: Video,
  bell: Bell,
  settings: Settings,
} as const;

export function WorkspaceShell({
  ctx,
  unreadCount,
  recentNotifications,
  children,
}: {
  ctx: AuthenticatedMemberContext;
  unreadCount: number;
  recentNotifications: NotificationRow[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(ctx.profile.sidebar_collapsed_pref);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [unreadReadDelta, setUnreadReadDelta] = useState(0);
  const [prevUnreadProp, setPrevUnreadProp] = useState(unreadCount);
  const [prevPathname, setPrevPathname] = useState(pathname);
  const [, startTransition] = useTransition();

  if (prevUnreadProp !== unreadCount) {
    setPrevUnreadProp(unreadCount);
    setUnreadReadDelta(0);
  }
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setMobileMenuOpen(false);
    setNotifOpen(false);
  }

  const localUnread = Math.max(0, unreadCount - unreadReadDelta);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setNotifOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  const toggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    startTransition(() => {
      void updateSidebarPrefAction(next);
    });
  };

  const handleMarkAllRead = () => {
    setUnreadReadDelta(unreadCount);
    startTransition(() => {
      void markAllNotificationsReadAction();
    });
  };

  const handleOpenNotif = (n: NotificationRow) => {
    setNotifOpen(false);
    if (!n.read_at) {
      setUnreadReadDelta((d) => d + 1);
      startTransition(() => {
        void markNotificationReadAction(n.id);
      });
    }
    router.push(n.action_url || '/notifications');
  };

  const filteredCmdItems = NAV_ITEMS.filter((item) =>
    item.label.toLowerCase().includes(cmdQuery.trim().toLowerCase())
  );

  const initials = getInitials(ctx.profile.display_name || ctx.profile.full_name);

  return (
    <div className="flex min-h-svh w-full overflow-x-clip bg-transparent">
      {/* Desktop Collapsible Midnight Navy Sidebar */}
      <aside
        aria-label="Workspace navigation"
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
          <Link href="/" aria-label="VEYRA Workspace home" className="min-w-0">
            <VeyraLogo size={20} compact={collapsed} />
          </Link>
          {!collapsed ? (
            <button
              type="button"
              onClick={toggleCollapse}
              aria-label="Collapse sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9AA2A3] hover:bg-[#F4EFE3]/10 hover:text-[#F4EFE3] cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = ICON_MAP[item.icon];
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  'group relative flex min-h-[42px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors',
                  collapsed && 'justify-center px-0',
                  active ? 'text-[#EBE0A0]' : 'text-[#C8C2B4] hover:bg-[#F4EFE3]/8 hover:text-[#F4EFE3]'
                )}
                style={{ fontFamily: 'var(--font-ui)' }}
              >
                {active ? (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
                    className="absolute inset-0 rounded-xl border border-[#C9A96B]/35 bg-gradient-to-r from-[#C9A96B]/18 to-[#1F4A5A]/38"
                  />
                ) : null}
                <Icon className={cn('relative z-10 h-[18px] w-[18px] shrink-0', active && 'text-[#C9A96B]')} />
                {!collapsed ? (
                  <span className="relative z-10 truncate">{item.label}</span>
                ) : null}
                {!collapsed && item.href === '/notifications' && localUnread > 0 ? (
                  <span className="relative z-10 ml-auto inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#C9A96B] px-1.5 py-0.5 text-[10px] font-bold text-[#091319] tabular-nums">
                    {localUnread > 99 ? '99+' : localUnread}
                  </span>
                ) : null}
                {collapsed && item.href === '/notifications' && localUnread > 0 ? (
                  <span className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-[#C9A96B]" />
                ) : null}
              </Link>
            );
          })}
        </nav>

        {/* Expand toggle when collapsed + User Profile Footer */}
        <div className="border-t border-[#F4EFE3]/10 p-3 space-y-2">
          {collapsed ? (
            <button
              type="button"
              onClick={toggleCollapse}
              aria-label="Expand sidebar"
              className="flex h-9 w-full items-center justify-center rounded-lg text-[#9AA2A3] hover:bg-[#F4EFE3]/10 hover:text-[#F4EFE3] cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          ) : null}

          <div
            className={cn(
              'flex items-center gap-2.5 rounded-xl border border-[#F4EFE3]/10 bg-[#09171E]/60 p-2',
              collapsed && 'justify-center'
            )}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#C9A96B]/45 bg-[#194152] text-xs font-semibold text-[#EBE0A0]">
              {initials}
            </div>
            {!collapsed ? (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#F4EFE3]">
                  {ctx.profile.display_name || ctx.profile.full_name}
                </p>
                <p className="truncate text-[10px] uppercase tracking-[0.1em] text-[#C9A96B]">
                  {ROLE_LABELS[ctx.role]}
                </p>
              </div>
            ) : null}
          </div>

          <form action={signOutAction}>
            <button
              type="submit"
              title="Sign out"
              className={cn(
                'flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 text-xs font-medium text-[#9AA2A3] transition-colors hover:bg-[#F5928C]/12 hover:text-[#F5928C] cursor-pointer',
                collapsed && 'justify-center px-0'
              )}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {!collapsed ? <span>Sign out</span> : null}
            </button>
          </form>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Slim Top Header */}
        <header className="veyra-lg-nav sticky top-0 z-30 flex h-[56px] w-full items-center justify-between gap-3 border-b border-[#F4EFE3]/10 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/" className="lg:hidden shrink-0" aria-label="VEYRA Workspace home">
              <VeyraLogo size={18} />
            </Link>
            <span className="hidden text-xs font-medium uppercase tracking-[0.16em] text-[#9AA2A3] lg:inline">
              {ctx.workspaceName}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Command / Quick Jump */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="veyra-lg-control inline-flex min-h-[38px] items-center gap-2 rounded-full px-3 text-xs text-[#C8C2B4] hover:text-[#F4EFE3] cursor-pointer"
              aria-label="Quick navigation search"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Jump to…</span>
              <kbd className="hidden rounded border border-[#F4EFE3]/18 bg-black/25 px-1.5 py-0.5 text-[10px] text-[#9AA2A3] md:inline">
                ⌘K
              </kbd>
            </button>

            {/* Notifications Popover Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label={`Notifications (${localUnread} unread)`}
                className="veyra-lg-control relative flex h-[38px] w-[38px] items-center justify-center rounded-full text-[#C8C2B4] hover:text-[#F4EFE3] cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {localUnread > 0 ? (
                  <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#C9A96B] px-1 text-[10px] font-bold text-[#091319] tabular-nums">
                    {localUnread > 9 ? '9+' : localUnread}
                  </span>
                ) : null}
              </button>

              <AnimatePresence>
                {notifOpen ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96, y: 6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 6 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute right-0 top-[46px] z-50 w-[min(360px,calc(100vw-2rem))]"
                  >
                    <LiquidGlass preset="modal" className="rounded-2xl border border-[#F4EFE3]/16 p-3">
                      <div className="flex items-center justify-between border-b border-[#F4EFE3]/10 pb-2.5 px-1">
                        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#F4EFE3]">
                          Notifications
                        </span>
                        {localUnread > 0 ? (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="inline-flex items-center gap-1 text-[11px] text-[#C9A96B] hover:text-[#EBE0A0] cursor-pointer"
                          >
                            <CheckCheck className="h-3.5 w-3.5" />
                            Mark all read
                          </button>
                        ) : null}
                      </div>
                      <div className="mt-2 max-h-[300px] space-y-1 overflow-y-auto">
                        {recentNotifications.length === 0 ? (
                          <p className="px-2 py-6 text-center text-xs text-[#9AA2A3]">
                            No notifications yet.
                          </p>
                        ) : (
                          recentNotifications.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => handleOpenNotif(n)}
                              className={cn(
                                'w-full rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[#194152]/65 cursor-pointer',
                                !n.read_at && 'bg-[#C9A96B]/10'
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-xs font-semibold text-[#F4EFE3]">
                                  {n.title}
                                </span>
                                {!n.read_at ? (
                                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#C9A96B]" />
                                ) : null}
                              </div>
                              <p className="mt-0.5 line-clamp-2 text-[11px] text-[#C8C2B4]">
                                {n.body}
                              </p>
                            </button>
                          ))
                        )}
                      </div>
                      <Link
                        href="/notifications"
                        className="mt-2 block rounded-xl border border-[#F4EFE3]/10 py-2 text-center text-xs font-medium text-[#C9A96B] hover:bg-[#F4EFE3]/5"
                      >
                        Open Notification Centre
                      </Link>
                    </LiquidGlass>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="veyra-lg-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[#F4EFE3]/12 px-1 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {NAV_ITEMS.filter((i) => i.mobilePrimary).map((item) => {
          const Icon = ICON_MAP[item.icon];
          const active = isActive(item.href);
          const shortLabel =
            item.href === '/tasks'
              ? 'Board'
              : item.href === '/notifications'
              ? 'Alerts'
              : item.label;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'relative flex min-h-[60px] flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors',
                active ? 'text-[#EBE0A0]' : 'text-[#9AA2A3]'
              )}
            >
              <Icon className={cn('h-5 w-5', active && 'text-[#C9A96B]')} />
              <span>{shortLabel}</span>
              {item.href === '/notifications' && localUnread > 0 ? (
                <span className="absolute right-[22%] top-2.5 h-2 w-2 rounded-full bg-[#C9A96B]" />
              ) : null}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex min-h-[60px] flex-col items-center justify-center gap-1 text-[10px] font-medium text-[#9AA2A3] cursor-pointer"
          aria-label="More navigation links"
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More Drawer */}
      <AnimatePresence>
        {mobileMenuOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end bg-black/65 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full"
            >
              <LiquidGlass preset="modal" className="rounded-t-[26px] border-t border-[#F4EFE3]/18 p-5 pb-8">
                <div className="mb-4 flex items-center justify-between">
                  <VeyraLogo size={18} />
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-[#C8C2B4] cursor-pointer"
                    aria-label="Close menu"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mb-4 flex items-center gap-3 rounded-2xl border border-[#F4EFE3]/10 bg-[#09171E]/60 p-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#C9A96B]/45 bg-[#194152] text-xs font-semibold text-[#EBE0A0]">
                    {initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#F4EFE3]">
                      {ctx.profile.full_name}
                    </p>
                    <Badge tone="gold" className="mt-1">
                      {ROLE_LABELS[ctx.role]}
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {NAV_ITEMS.filter((i) => !i.mobilePrimary).map((item) => {
                    const Icon = ICON_MAP[item.icon];
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          'flex min-h-[48px] items-center gap-2.5 rounded-xl border border-[#F4EFE3]/12 bg-[#133443]/55 px-3.5 text-sm text-[#F4EFE3]',
                          isActive(item.href) && 'border-[#C9A96B]/45 bg-[#C9A96B]/15 text-[#EBE0A0]'
                        )}
                      >
                        <Icon className="h-4 w-4 text-[#C9A96B]" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>

                <form action={signOutAction} className="mt-4">
                  <button
                    type="submit"
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#F5928C]/35 bg-[#B43A34]/15 text-sm font-medium text-[#F5928C] cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </form>
              </LiquidGlass>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Command Palette (Cmd/Ctrl+K) */}
      <AnimatePresence>
        {cmdOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCmdOpen(false)}
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-[12vh] backdrop-blur-xs"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md"
            >
              <LiquidGlass preset="modal" className="rounded-2xl border border-[#F4EFE3]/18 p-3">
                <div className="flex items-center gap-2.5 border-b border-[#F4EFE3]/12 px-2 pb-2.5">
                  <Search className="h-4 w-4 text-[#C9A96B]" />
                  <input
                    autoFocus
                    placeholder="Jump to workspace section…"
                    value={cmdQuery}
                    onChange={(e) => setCmdQuery(e.target.value)}
                    className="w-full bg-transparent text-sm text-[#F4EFE3] placeholder:text-[#9AA2A3] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setCmdOpen(false)}
                    className="text-xs text-[#9AA2A3] hover:text-[#F4EFE3] cursor-pointer"
                  >
                    Esc
                  </button>
                </div>
                <div className="mt-2 max-h-[280px] space-y-1 overflow-y-auto">
                  {filteredCmdItems.map((item) => {
                    const Icon = ICON_MAP[item.icon];
                    return (
                      <button
                        key={item.href}
                        type="button"
                        onClick={() => {
                          setCmdOpen(false);
                          setCmdQuery('');
                          router.push(item.href);
                        }}
                        className="flex w-full min-h-[42px] items-center gap-3 rounded-xl px-3 text-sm text-[#F4EFE3] hover:bg-[#194152]/75 cursor-pointer"
                      >
                        <Icon className="h-4 w-4 text-[#C9A96B]" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </LiquidGlass>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
