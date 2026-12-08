import { useCallback, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  CopyCheck,
  Plus,
} from 'lucide-react';
import { useRouter } from '../../hooks/useRouter';
import { useAuth } from '../../hooks/useAuth';
import { useTickets } from '../../hooks/useTickets';
import {
  canManageTicketStatus,
  canReportIssue,
  getVisibleTicketsForUser,
} from '../../lib/rbac';
import type { Ticket, TicketStatus } from '../../types';
import { AppShell } from '../../components/layout/AppShell';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { TicketDetailDrawer } from '../../components/tickets/TicketDetailDrawer';
import { AnimatedProgressBar } from '../../components/ui/motion';
import {
  DashboardKpiGrid,
  type DashboardKpiItem,
} from '../../components/dashboard/DashboardKpiGrid';
import { DashboardRecentFeed } from '../../components/dashboard/DashboardRecentFeed';

const SLA_COMMITMENTS = [
  {
    tier: 'Critical Safety Hazards',
    target: '4h SLA',
    desc: 'Electrical sparks, major leaks',
  },
  {
    tier: 'High Priority Outages',
    target: '12h SLA',
    desc: 'Lab Wi-Fi, lecture hall power',
  },
  {
    tier: 'Standard Maintenance',
    target: '24h SLA',
    desc: 'Hostel fixtures, lab instruments',
  },
  {
    tier: 'Routine Requests',
    target: '48h SLA',
    desc: 'General cosmetic or minor fixes',
  },
] as const;

export function DashboardPage() {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const { tickets, analytics, isLoading, upvoteTicket, updateTicketStatus } = useTickets();
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  const selectedTicket: Ticket | null = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) ?? null,
    [tickets, selectedTicketId]
  );

  const isStudent = canReportIssue(user.role);

  const roleScopedTickets = useMemo(
    () => getVisibleTicketsForUser(tickets, user),
    [tickets, user]
  );

  const feedTickets = useMemo(() => {
    const active = roleScopedTickets.filter(
      (t) => t.status !== 'resolved' && t.status !== 'closed'
    );
    return (active.length > 0 ? active : roleScopedTickets).slice(0, 5);
  }, [roleScopedTickets]);

  const roleConfig = useMemo<{
    title: string;
    subtitle: string;
    feedHeading: string;
    feedCtaLabel: string;
    feedCtaHref: string;
    kpis: DashboardKpiItem[];
  }>(() => {
    if (user.role === 'admin') {
      return {
        title: 'Admin Dashboard',
        subtitle: `Campus-wide command center for ${user.fullName}. Monitor SLA health, active dispatches, and recurring building hotspots.`,
        feedHeading: 'Active Campus Dispatch Feed',
        feedCtaLabel: 'Manage All Tickets',
        feedCtaHref: '/admin',
        kpis: [
          {
            label: 'Active Campus Issues',
            value: `${analytics.openTickets + analytics.inProgressTickets}`,
            subtext: `${analytics.inProgressTickets} in progress · ${analytics.openTickets} queued`,
            icon: Clock,
            accent: 'text-blue-700 dark:text-sky-400',
          },
          {
            label: 'SLA Compliance Rate',
            value: `${analytics.slaComplianceRate}%`,
            subtext:
              analytics.slaBreachedCount === 0
                ? 'All active tickets within SLA'
                : `${analytics.slaBreachedCount} ticket past SLA target`,
            icon: CheckCircle2,
            accent: 'text-emerald-600 dark:text-emerald-400',
          },
          {
            label: 'Avg. Resolution Time',
            value: `${analytics.avgResolutionHours}h`,
            subtext: 'Across 6 engineering departments',
            icon: AlertTriangle,
            accent: 'text-amber-600 dark:text-amber-400',
          },
          {
            label: 'Duplicates Prevented',
            value: `${analytics.duplicatesPreventedCount}`,
            subtext: 'Merged via student upvotes',
            icon: CopyCheck,
            accent: 'text-blue-700 dark:text-sky-400',
          },
        ],
      };
    }

    if (user.role === 'staff') {
      const deptActive = roleScopedTickets.filter(
        (t) => t.status !== 'resolved' && t.status !== 'closed'
      ).length;
      const deptResolved = roleScopedTickets.length - deptActive;
      const deptHigh = roleScopedTickets.filter(
        (t) =>
          (t.priority === 'high' || t.priority === 'critical') &&
          t.status !== 'resolved' &&
          t.status !== 'closed'
      ).length;

      return {
        title: 'Department Dashboard',
        subtitle: `${user.department ?? 'Department'} overview for ${user.fullName}. Track tickets assigned to your team.`,
        feedHeading: `${user.department ?? 'Department'} Active Queue`,
        feedCtaLabel: 'Open Department Tickets',
        feedCtaHref: '/department-tickets',
        kpis: [
          {
            label: 'Department Queue',
            value: `${deptActive}`,
            subtext: `${roleScopedTickets.length} total routed tickets`,
            icon: Clock,
            accent: 'text-blue-700 dark:text-sky-400',
          },
          {
            label: 'Urgent / High SLA',
            value: `${deptHigh}`,
            subtext: 'Priority issues needing attention',
            icon: AlertTriangle,
            accent: 'text-amber-600 dark:text-amber-400',
          },
          {
            label: 'Team Resolved',
            value: `${deptResolved}`,
            subtext: 'Completed work orders',
            icon: CheckCircle2,
            accent: 'text-emerald-600 dark:text-emerald-400',
          },
          {
            label: 'Campus Avg. Fix',
            value: `${analytics.avgResolutionHours}h`,
            subtext: 'Current turnaround benchmark',
            icon: CopyCheck,
            accent: 'text-blue-700 dark:text-sky-400',
          },
        ],
      };
    }

    const myActive = roleScopedTickets.filter(
      (t) => t.status !== 'resolved' && t.status !== 'closed'
    ).length;
    const myResolved = roleScopedTickets.length - myActive;
    const myUpvotes = tickets.filter((t) => t.upvotedBy.includes(user.id)).length;

    return {
      title: 'Student Dashboard',
      subtitle: `Welcome back, ${user.fullName}. Report campus facility issues by photo or text and track live technician progress.`,
      feedHeading: 'My Active & Upvoted Tickets',
      feedCtaLabel: 'View My Tickets',
      feedCtaHref: '/my-tickets',
      kpis: [
        {
          label: 'My Active Issues',
          value: `${myActive}`,
          subtext: 'Currently routed or in progress',
          icon: Clock,
          accent: 'text-blue-700 dark:text-sky-400',
        },
        {
          label: 'Resolved Issues',
          value: `${myResolved}`,
          subtext: 'Verified campus fixes',
          icon: CheckCircle2,
          accent: 'text-emerald-600 dark:text-emerald-400',
        },
        {
          label: 'Issues Supported',
          value: `${myUpvotes}`,
          subtext: 'Upvoted to prevent duplicates',
          icon: CopyCheck,
          accent: 'text-amber-600 dark:text-amber-400',
        },
        {
          label: 'Typical Fix Time',
          value: `${analytics.avgResolutionHours}h`,
          subtext: 'Average resolution turnaround',
          icon: AlertTriangle,
          accent: 'text-blue-700 dark:text-sky-400',
        },
      ],
    };
  }, [user, roleScopedTickets, tickets, analytics]);

  const topHotspots = useMemo(
    () =>
      analytics.buildingHotspots.slice(0, 4).map((spot) => ({
        ...spot,
        percent: Math.max(
          14,
          Math.min(
            100,
            Math.round((spot.totalIssues / Math.max(1, analytics.totalTickets)) * 100 * 2.5)
          )
        ),
      })),
    [analytics.buildingHotspots, analytics.totalTickets]
  );

  const handleNavigateFeedCta = useCallback(
    () => navigate(roleConfig.feedCtaHref),
    [navigate, roleConfig.feedCtaHref]
  );
  const handleNavigateReport = useCallback(() => navigate('/report'), [navigate]);
  const handleSelectTicket = useCallback((id: string) => setSelectedTicketId(id), []);
  const handleCloseDrawer = useCallback(() => setSelectedTicketId(null), []);
  const handleUpvoteTicket = useCallback(
    (id: string) => upvoteTicket(id, user.id),
    [upvoteTicket, user.id]
  );
  const handleUpdateStatus = useCallback(
    (id: string, status: TicketStatus) => updateTicketStatus(id, status, user.fullName),
    [updateTicketStatus, user.fullName]
  );

  const canManageSelected = useMemo(
    () => (selectedTicket ? canManageTicketStatus(user, selectedTicket) : false),
    [user, selectedTicket]
  );

  return (
    <AppShell title={roleConfig.title} subtitle={roleConfig.subtitle}>
      <DashboardKpiGrid kpis={roleConfig.kpis} />

      {/* Main Split Grid */}
      <div className="mt-7 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <DashboardRecentFeed
          heading={roleConfig.feedHeading}
          ctaLabel={roleConfig.feedCtaLabel}
          tickets={feedTickets}
          isLoading={isLoading}
          isStudent={isStudent}
          currentUserId={user.id}
          onNavigateCta={handleNavigateFeedCta}
          onNavigateReport={handleNavigateReport}
          onSelectTicket={handleSelectTicket}
          onUpvoteTicket={handleUpvoteTicket}
        />

        {/* Right Column: Role-Scoped Quick Actions & Context Panel */}
        <aside className="lg:col-span-4 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {user.role === 'student' && (
                <>
                  <Button
                    variant="primary"
                    className="w-full justify-between"
                    onClick={handleNavigateReport}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Report New Facility Issue
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-between"
                    onClick={() => navigate('/my-tickets')}
                  >
                    <span>Track My Tickets</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-between"
                    onClick={() => navigate('/profile')}
                  >
                    <span>Manage My Profile</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </>
              )}

              {user.role === 'staff' && (
                <>
                  <Button
                    variant="primary"
                    className="w-full justify-between"
                    onClick={() => navigate('/department-tickets')}
                  >
                    <span>Open Department Queue</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-between"
                    onClick={() => navigate('/profile')}
                  >
                    <span>Staff Profile &amp; Alerts</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </>
              )}

              {user.role === 'admin' && (
                <>
                  <Button
                    variant="primary"
                    className="w-full justify-between"
                    onClick={() => navigate('/admin')}
                  >
                    <span>Open All Tickets Triage</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-between"
                    onClick={() => navigate('/analytics')}
                  >
                    <span>Inspect SLA Analytics</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-between"
                    onClick={() => navigate('/profile')}
                  >
                    <span>Administrator Profile</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </>
              )}
            </CardContent>
          </Card>

          {user.role === 'admin' ? (
            <Card>
              <CardHeader>
                <CardTitle>Campus Building Hotspots</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {topHotspots.map((spot) => (
                  <div key={spot.building} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {spot.building}
                      </span>
                      <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400 shrink-0">
                        {spot.activeIssues} active
                      </span>
                    </div>
                    <AnimatedProgressBar percent={spot.percent} />
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>SLA Response Commitments</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {SLA_COMMITMENTS.map((row) => (
                  <div
                    key={row.tier}
                    className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800/80 last:border-0 last:pb-0"
                  >
                    <div>
                      <p className="font-medium text-slate-800 dark:text-slate-200">{row.tier}</p>
                      <p className="text-slate-500 dark:text-slate-400 mt-0.5">{row.desc}</p>
                    </div>
                    <span className="font-mono font-semibold tabular-nums text-blue-700 dark:text-sky-400 shrink-0">
                      {row.target}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </aside>
      </div>

      <TicketDetailDrawer
        ticket={selectedTicket}
        onClose={handleCloseDrawer}
        currentUserId={user.id}
        canManageStatus={canManageSelected}
        onUpvote={handleUpvoteTicket}
        onUpdateStatus={handleUpdateStatus}
      />
    </AppShell>
  );
}
