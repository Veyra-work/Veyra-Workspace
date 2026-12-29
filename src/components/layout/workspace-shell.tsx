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
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { NAV_ITEMS, ROLE_LABELS } from '@/lib/constants';
import { cn, getInitials } from '@/lib/utils';
import { signOutAction } from '@/app/actions/auth';
import { searchWorkspaceAction, type SearchResultItem } from '@/app/actions/search';
import { updateSidebarPrefAction } from '@/app/actions/settings';
import { markAllNotificationsReadAction, markNotificationReadAction } from '@/app/actions/workspace';
import { createClient } from '@/lib/supabase/client';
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
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [searching, setSearching] = useState(false);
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

  // Debounced RLS-enforced workspace search across Tasks, Teams, Members, Content & Meetings
  useEffect(() => {
    const q = cmdQuery.trim();
    if (!cmdOpen || q.length < 2) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      setSearching(true);
      try {
        const res = await searchWorkspaceAction(q);
        if (!cancelled && res.ok) setSearchResults(res.results);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cmdOpen, cmdQuery]);

  // Lightweight Supabase Realtime listener for authorized notification updates
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`veyra-notifs-${ctx.memberId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${ctx.memberId}`,
        },
        () => {
          router.refresh();
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [ctx.memberId, router]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setNotifOpen(false);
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
    <div className="flex min-h-svh w-full overflow-x-clip bg-[#F4EFE3]">
      {/* Deep Navy Persistent Sidebar (236px expanded / 72px collapsed) */}
      <aside
        aria-label="Workspace navigation"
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
          <Link href="/" aria-label="VEYRA Workspace home" className="min-w-0">
            <VeyraLogo size={19} compact={collapsed} variant="on-dark" />
          </Link>
          {!collapsed ? (
            <button
              type="button"
              onClick={toggleCollapse}
              aria-label="Collapse sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9EB0B8] transition-colors hover:bg-[#F4EFE3]/10 hover:text-[#F4EFE3] cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3.5">
          {NAV_ITEMS.map((item) => {
            const Icon = ICON_MAP[item.icon];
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
                    layoutId="sidebar-active-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-xl border border-[#C9A96B]/28 bg-gradient-to-r from-[#194152] to-[#143542]/85 shadow-[inset_0_1px_0_rgba(255,252,238,0.12)]"
                  >
                    <span className="absolute left-0 top-2.5 bottom-2.5 w-[2.5px] rounded-full bg-[#C9A96B]" />
                  </motion.span>
                ) : null}
                <Icon
                  strokeWidth={1.75}
                  className={cn(
                    'relative z-10 h-[17px] w-[17px] shrink-0 transition-colors',
                    active ? 'text-[#E6D29F]' : 'text-[#8FA5AF] group-hover:text-[#D5DFE2]'
                  )}
                />
                {!collapsed ? (
                  <span className="relative z-10 truncate">{item.label}</span>
                ) : null}
                {!collapsed && item.href === '/notifications' && localUnread > 0 ? (
                  <span className="relative z-10 ml-auto inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#C9A96B] px-1.5 py-0.5 text-[10px] font-bold text-[#0B1D27] tabular-nums">
                    {localUnread > 9 ? '9+' : localUnread}
                  </span>
                ) : null}
                {collapsed && item.href === '/notifications' && localUnread > 0 ? (
                  <span className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-[#C9A96B]" />
                ) : null}
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="border-t border-[#F4EFE3]/8 p-2.5 space-y-1.5">
          {collapsed ? (
            <button
              type="button"
              onClick={toggleCollapse}
              aria-label="Expand sidebar"
              className="flex h-9 w-full items-center justify-center rounded-lg text-[#9EB0B8] hover:bg-[#F4EFE3]/10 hover:text-[#F4EFE3] cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          ) : null}

          <div
            className={cn(
              'flex items-center gap-2.5 rounded-xl bg-[#122B39]/75 px-2.5 py-2',
              collapsed && 'justify-center px-0'
            )}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#C9A96B]/40 bg-[#143542] text-[11px] font-semibold text-[#E6D29F]">
              {initials}
            </div>
            {!collapsed ? (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#F4EFE3]">
                  {ctx.profile.display_name || ctx.profile.full_name}
                </p>
                <p className="truncate text-[11px] text-[#C9A96B]">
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
                'flex min-h-[36px] w-full items-center gap-2.5 rounded-xl px-3 text-xs font-medium text-[#9EB0B8] transition-colors hover:bg-[#8E2723]/25 hover:text-[#F5B0AA] cursor-pointer',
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
        {/* Single Slim 52px Optical Liquid Glass Header */}
        <header className="veyra-lg-nav sticky top-0 z-30 flex h-[52px] w-full items-center justify-between gap-3 border-b border-[#0B1D27]/8 px-4 sm:px-5 lg:px-7 xl:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/" className="lg:hidden shrink-0" aria-label="VEYRA Workspace home">
              <VeyraLogo size={18} variant="on-light" />
            </Link>
            <span
              className="hidden truncate text-xs font-semibold text-[#143542] lg:inline"
              style={{ fontFamily: 'var(--font-ui)' }}
            >
              {ctx.workspaceName}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="veyra-lg-control inline-flex min-h-[34px] items-center gap-2 rounded-full px-3 text-xs text-[#475A63] hover:text-[#0B1D27] cursor-pointer"
              aria-label="Quick navigation search"
            >
              <Search className="h-3.5 w-3.5 text-[#143542]" />
              <span className="hidden sm:inline">Jump to…</span>
              <kbd className="hidden rounded bg-[#EAE3D3] px-1.5 py-0.5 text-[10px] font-medium text-[#475A63] md:inline">
                ⌘K
              </kbd>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label={`Notifications (${localUnread} unread)`}
                className="veyra-lg-control relative flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#143542] hover:bg-[#FCF9F2] cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {localUnread > 0 ? (
                  <span className="absolute -right-0.5 -top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#C9A96B] px-1 text-[10px] font-bold text-[#0B1D27] tabular-nums shadow-sm">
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
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute right-0 top-[42px] z-50 w-[min(348px,calc(100vw-2rem))]"
                  >
                    <LiquidGlass preset="modal" className="rounded-2xl border border-[#0B1D27]/10 p-3">
                      <div className="flex items-center justify-between border-b border-[#0B1D27]/8 pb-2 px-1">
                        <span className="text-xs font-semibold text-[#0B1D27]" style={{ fontFamily: 'var(--font-ui)' }}>
                          Notifications
                        </span>
                        {localUnread > 0 ? (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7A5C27] hover:text-[#0B1D27] cursor-pointer"
                          >
                            <CheckCheck className="h-3.5 w-3.5" />
                            Mark all read
                          </button>
                        ) : null}
                      </div>
                      <div className="mt-1.5 max-h-[280px] space-y-1 overflow-y-auto">
                        {recentNotifications.length === 0 ? (
                          <p className="px-2 py-6 text-center text-xs text-[#54666E]">
                            You&apos;re all caught up.
                          </p>
                        ) : (
                          recentNotifications.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => handleOpenNotif(n)}
                              className={cn(
                                'w-full rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[#DCEBE7]/55 cursor-pointer',
                                !n.read_at && 'bg-[#DCEBE7]/35'
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-xs font-semibold text-[#0B1D27]">
                                  {n.title}
                                </span>
                                {!n.read_at ? (
                                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#C9A96B]" />
                                ) : null}
                              </div>
                              <p className="mt-0.5 line-clamp-2 text-[11px] text-[#475A63]">
                                {n.body}
                              </p>
                            </button>
                          ))
                        )}
                      </div>
                      <Link
                        href="/notifications"
                        className="mt-2 block rounded-xl bg-[#EAE3D3]/65 py-2 text-center text-xs font-semibold text-[#143542] hover:bg-[#DCEBE7]"
                      >
                        Open notifications
                      </Link>
                    </LiquidGlass>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Warm Cream Canvas Content */}
        <main className="mx-auto w-full max-w-[1560px] flex-1 px-4 pb-24 pt-5 sm:px-5 lg:px-7 lg:pb-10 lg:pt-6 xl:px-8">
          {children}
        </main>
      </div>

      {/* Floating Glass Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="veyra-lg-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[#0B1D27]/10 px-1 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {NAV_ITEMS.filter((i) => i.mobilePrimary).map((item) => {
          const Icon = ICON_MAP[item.icon];
          const active = isActive(item.href);
          const shortLabel =
            item.href === '/tasks'
              ? 'Board'
              : item.href === '/my-tasks'
              ? 'Tasks'
              : item.href === '/notifications'
              ? 'Alerts'
              : item.label;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'relative flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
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
              <span className="leading-none">{shortLabel}</span>
              {item.href === '/notifications' && localUnread > 0 ? (
                <span className="absolute right-[24%] top-2 h-2 w-2 rounded-full bg-[#C9A96B]" />
              ) : null}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#54666E] cursor-pointer"
          aria-label="More navigation links"
        >
          <span className="flex h-7 w-11 items-center justify-center rounded-full">
            <Menu className="h-[18px] w-[18px]" />
          </span>
          <span className="leading-none">More</span>
        </button>
      </nav>

      {/* Mobile More Bottom Sheet */}
      <AnimatePresence>
        {mobileMenuOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end bg-[#0B1D27]/45 backdrop-blur-[3px] lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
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
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-[#475A63] hover:bg-[#0B1D27]/8 cursor-pointer"
                    aria-label="Close menu"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mb-4 flex items-center gap-3 rounded-2xl bg-[#EAE3D3]/65 p-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#143542] text-xs font-semibold text-[#F4EFE3]">
                    {initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#0B1D27]">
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
                          'flex min-h-[48px] items-center gap-2.5 rounded-xl bg-[#FCF9F2] px-3.5 text-sm font-medium text-[#0B1D27] shadow-xs',
                          isActive(item.href) && 'bg-[#DCEBE7] text-[#143542]'
                        )}
                      >
                        <Icon className="h-4 w-4 text-[#143542]" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>

                <form action={signOutAction} className="mt-4">
                  <button
                    type="submit"
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#8E2723]/22 bg-[#FCE8E6] text-sm font-semibold text-[#8E2723] cursor-pointer"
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

      {/* Accessible Radix Command Palette (Cmd/Ctrl+K) */}
      <Dialog open={cmdOpen} onOpenChange={setCmdOpen}>
        <DialogContent hideClose className="top-[18vh] translate-y-0 p-3 max-w-md">
          <DialogTitle className="sr-only">Quick navigation</DialogTitle>
          <div className="flex items-center gap-2.5 border-b border-[#0B1D27]/10 px-2 pb-2.5">
            <Search className="h-4 w-4 text-[#143542]" />
            <input
              autoFocus
              placeholder="Search tasks, teams, members, content, meetings…"
              value={cmdQuery}
              onChange={(e) => setCmdQuery(e.target.value)}
              className="w-full bg-transparent text-sm text-[#0B1D27] placeholder:text-[#54666E] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setCmdOpen(false)}
              className="rounded bg-[#EAE3D3] px-1.5 py-0.5 text-[11px] font-medium text-[#475A63] cursor-pointer"
            >
              Esc
            </button>
          </div>
          <div className="mt-2 max-h-[340px] space-y-1 overflow-y-auto">
            {cmdQuery.trim().length >= 2 ? (
              <div className="space-y-0.5 pb-2 border-b border-[#0B1D27]/8">
                <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7A5C27]">
                  {searching ? 'Searching workspace…' : 'Authorised results'}
                </p>
                {!searching && searchResults.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-[#54666E]">No matching records found.</p>
                ) : (
                  searchResults.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setCmdOpen(false);
                        setCmdQuery('');
                        router.push(r.href);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors hover:bg-[#DCEBE7]/70 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#0B1D27]">{r.title}</p>
                        <p className="truncate text-[11px] text-[#54666E]">{r.subtitle}</p>
                      </div>
                      <Badge tone="neutral" className="shrink-0 capitalize">{r.entity}</Badge>
                    </button>
                  ))
                )}
              </div>
            ) : null}
            <p className="px-3 pt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#54666E]">
              Navigation
            </p>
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
                  className="flex w-full min-h-[40px] items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#0B1D27] transition-colors hover:bg-[#DCEBE7]/70 cursor-pointer"
                >
                  <Icon className="h-4 w-4 text-[#143542]" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
