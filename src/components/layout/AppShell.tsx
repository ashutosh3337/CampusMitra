import React, { useCallback, useState } from 'react';
import { motion } from 'motion/react';
import {
  BarChart3,
  ClipboardList,
  Home,
  Inbox,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  UserCircle2,
} from 'lucide-react';
import { Link, useRouter } from '../../hooks/useRouter';
import { useAuth } from '../../hooks/useAuth';
import { useTickets } from '../../hooks/useTickets';
import {
  canAccessRoute,
  canReportIssue,
  getDefaultRouteForRole,
  MOBILE_NAV_BY_ROLE,
  ROLE_LABELS,
  SIDEBAR_NAV_BY_ROLE,
  type NavIconKey,
} from '../../lib/rbac';
import type { UserRole } from '../../types';
import { cn, getInitials } from '../../lib/utils';
import { BrandLogo } from './BrandLogo';
import { ThemeToggle } from './ThemeToggle';
import { Button } from '../ui/button';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '../ui/motion';

interface AppShellProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

const ICON_MAP: Record<NavIconKey, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  report: PlusCircle,
  'my-tickets': ClipboardList,
  'department-tickets': Inbox,
  admin: ShieldCheck,
  analytics: BarChart3,
  profile: UserCircle2,
};

const DEV_ROLES: Array<{ role: UserRole; label: string }> = [
  { role: 'student', label: 'Student' },
  { role: 'staff', label: 'Staff' },
  { role: 'admin', label: 'Admin' },
];

export function AppShell({ title, subtitle, children }: AppShellProps) {
  const { pathname, navigate } = useRouter();
  const { user, switchRole } = useAuth();
  const { simulateRefresh, isLoading } = useTickets();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const sidebarItems = SIDEBAR_NAV_BY_ROLE[user.role];
  const mobileItems = MOBILE_NAV_BY_ROLE[user.role];
  const showReportAction = canReportIssue(user.role) && pathname !== '/report';

  const handleRoleSwitch = useCallback(
    (nextRole: UserRole) => {
      switchRole(nextRole);
      if (!canAccessRoute(nextRole, pathname)) {
        navigate(getDefaultRouteForRole(nextRole));
      }
    },
    [switchRole, pathname, navigate]
  );

  return (
    <div className="min-h-screen flex text-slate-900 dark:text-slate-100">
      <a
        href="#portal-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-blue-700 dark:focus:bg-sky-400 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white dark:focus:text-[#060913] focus:outline-none focus:ring-2 focus:ring-blue-600/70 dark:focus:ring-sky-400/70"
      >
        Skip to main content
      </a>

      {/* Desktop Collapsible Sidebar (Strictly Role-Filtered) */}
      <aside
        aria-label="Workspace navigation"
        className={cn(
          'hidden md:flex flex-col border-r border-slate-900/[0.08] dark:border-white/[0.08] bg-white/95 dark:bg-[#090F1E] shrink-0 transition-[width] duration-200 sticky top-0 h-screen',
          sidebarCollapsed ? 'w-[76px]' : 'w-64'
        )}
      >
        <div
          className={cn(
            'flex h-16 items-center border-b border-slate-900/[0.07] dark:border-white/[0.07] px-4',
            sidebarCollapsed ? 'justify-center' : 'justify-between'
          )}
        >
          <Link
            href="/"
            aria-label="CampusMitra home"
            className="focus-visible:rounded-lg"
          >
            <BrandLogo compact={sidebarCollapsed} />
          </Link>
          {!sidebarCollapsed && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarCollapsed(true)}
              aria-label="Collapse sidebar"
              className="h-8 w-8"
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </div>

        {sidebarCollapsed && (
          <div className="flex justify-center pt-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              className="h-9 w-9"
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {!sidebarCollapsed && (
            <p className="px-3 pb-2 text-[11px] font-medium text-slate-500 dark:text-slate-500">
              {ROLE_LABELS[user.role]} Workspace
            </p>
          )}
          {sidebarItems.map((item) => {
            const Icon = ICON_MAP[item.icon];
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                title={sidebarCollapsed ? item.label : undefined}
                className={cn(
                  'relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70',
                  sidebarCollapsed && 'justify-center px-0',
                  active
                    ? 'text-blue-800 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-slate-100'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-active-indicator"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-xl bg-blue-50/95 dark:bg-sky-400/12 border border-blue-600/15 dark:border-sky-400/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] dark:shadow-none"
                    aria-hidden="true"
                  />
                )}
                <Icon className="relative z-10 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && <span className="relative z-10">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* User Profile Footer */}
        <div className="border-t border-slate-900/[0.07] dark:border-white/[0.07] p-3">
          <div
            className={cn(
              'flex items-center gap-2.5',
              sidebarCollapsed ? 'justify-center' : 'px-1'
            )}
          >
            <Link
              href="/profile"
              aria-label={`Open profile for ${user.fullName}`}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-700 to-emerald-600 dark:from-sky-400 dark:to-emerald-400 text-xs font-semibold text-white dark:text-[#060913] shadow-xs"
            >
              {getInitials(user.fullName)}
            </Link>
            {!sidebarCollapsed && (
              <Link href="/profile" className="min-w-0 flex-1 group">
                <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-sky-400 transition-colors">
                  {user.fullName}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {ROLE_LABELS[user.role]}
                </p>
              </Link>
            )}
            {!sidebarCollapsed && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate('/')}
                aria-label="Return to landing page"
                className="h-8 w-8 shrink-0"
              >
                <Home className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Contextual Header */}
        <header className="sticky top-0 z-30 h-14 sm:h-16 border-b border-slate-900/[0.08] dark:border-white/[0.08] glass-surface">
          <div className="flex h-full items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <Link
                href="/"
                className="md:hidden shrink-0"
                aria-label="CampusMitra home"
              >
                <BrandLogo compact />
              </Link>
              <nav aria-label="Breadcrumb" className="min-w-0">
                <ol className="flex items-center gap-2 text-sm">
                  <li className="hidden sm:block text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    CampusMitra
                  </li>
                  <li
                    className="hidden sm:block text-slate-400 dark:text-slate-600"
                    aria-hidden="true"
                  >
                    /
                  </li>
                  <li className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {title}
                  </li>
                </ol>
              </nav>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {/* Desktop/Tablet One-Click Role Switcher */}
              <div
                role="group"
                aria-label="Workspace role switcher"
                className="hidden sm:inline-flex items-center rounded-xl border border-slate-900/[0.09] dark:border-white/[0.1] bg-white/90 dark:bg-white/[0.04] p-0.5 shadow-xs"
              >
                <span className="hidden lg:inline-block px-2 text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  Role
                </span>
                {DEV_ROLES.map((item) => {
                  const active = user.role === item.role;
                  return (
                    <button
                      key={item.role}
                      type="button"
                      onClick={() => handleRoleSwitch(item.role)}
                      aria-label={`Switch to ${item.label} role`}
                      aria-pressed={active}
                      className={cn(
                        'relative rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70',
                        active
                          ? 'text-white dark:text-[#060913] dark:font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="workspace-role-pill"
                          transition={SPRING_SNAPPY}
                          className="absolute inset-0 rounded-lg bg-blue-700 dark:bg-sky-400 shadow-xs"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <Button
                variant="ghost"
                size="icon"
                onClick={simulateRefresh}
                aria-label="Refresh workspace data"
                disabled={isLoading}
                className="hidden sm:inline-flex"
              >
                <RefreshCw
                  className={cn('h-4 w-4', isLoading && 'animate-spin')}
                  aria-hidden="true"
                />
              </Button>
              <ThemeToggle />

              {/* Report Issue button — visible ONLY for students */}
              {showReportAction && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => navigate('/report')}
                  className="hidden sm:inline-flex"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Report Issue
                </Button>
              )}
            </div>
          </div>
        </header>

        <main
          id="portal-main"
          className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 pb-28 md:pb-12"
        >
          {/* Mobile-only One-Click Role Switcher (non-sticky so header never crowds on narrow phones) */}
          <div className="sm:hidden mb-5 flex items-center justify-between gap-3 rounded-xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-white/90 dark:bg-[#0C1324] px-3 py-2 shadow-xs">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Switch Role
            </span>
            <div
              role="group"
              aria-label="Mobile workspace role switcher"
              className="inline-flex items-center rounded-lg bg-slate-100/90 dark:bg-white/[0.05] p-0.5"
            >
              {DEV_ROLES.map((item) => {
                const active = user.role === item.role;
                return (
                  <button
                    key={`mobile-${item.role}`}
                    type="button"
                    onClick={() => handleRoleSwitch(item.role)}
                    aria-label={`Switch to ${item.label} role`}
                    aria-pressed={active}
                    className={cn(
                      'relative rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70',
                      active
                        ? 'text-white dark:text-[#060913] dark:font-semibold'
                        : 'text-slate-600 dark:text-slate-400'
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="mobile-workspace-role-pill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-md bg-blue-700 dark:bg-sky-400 shadow-xs"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <motion.div
            key={`${pathname}-${user.role}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
          >
            <div className="mb-6 sm:mb-7">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-3xl">
                  {subtitle}
                </p>
              )}
            </div>
            {children}
          </motion.div>
        </main>
      </div>

      {/* Mobile Floating Action Button — visible ONLY for students */}
      {showReportAction && (
        <motion.button
          type="button"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => navigate('/report')}
          aria-label="Report Issue"
          className="md:hidden fixed right-4 bottom-20 z-40 inline-flex h-11 items-center gap-2 rounded-full bg-blue-700 dark:bg-sky-400 px-4 text-xs font-semibold text-white dark:text-[#070B14] shadow-lg shadow-blue-900/25 dark:shadow-sky-500/20 hover:bg-blue-800 dark:hover:bg-sky-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Report Issue</span>
        </motion.button>
      )}

      {/* Mobile Bottom Navigation (Role-Filtered) */}
      <nav
        aria-label="Mobile workspace navigation"
        className="md:hidden fixed inset-x-0 bottom-0 z-30 h-16 border-t border-slate-900/[0.08] dark:border-white/[0.08] bg-white/95 dark:bg-[#090F1E]/95 backdrop-blur-md px-2"
      >
        <ul
          className={cn(
            'grid h-full items-center',
            mobileItems.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
          )}
        >
          {mobileItems.map((item) => {
            const Icon = ICON_MAP[item.icon];
            const active = pathname === item.href;
            return (
              <li key={item.href} className="h-full">
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70',
                    active
                      ? 'text-blue-700 dark:text-sky-400'
                      : 'text-slate-500 dark:text-slate-400'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-nav-indicator"
                      transition={SPRING_SNAPPY}
                      className="absolute top-0 h-0.5 w-10 rounded-full bg-blue-700 dark:bg-sky-400"
                      aria-hidden="true"
                    />
                  )}
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  <span>{item.mobileLabel}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
