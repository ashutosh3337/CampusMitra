import { useCallback, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Camera, Inbox, MapPin, Search } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useTickets } from '../../hooks/useTickets';
import { getVisibleTicketsForUser } from '../../lib/rbac';
import { CATEGORY_LABELS, formatRelativeTime } from '../../lib/utils';
import type { TicketStatus } from '../../types';
import { AppShell } from '../../components/layout/AppShell';
import { Card } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Select } from '../../components/ui/select';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { TicketListSkeleton } from '../../components/ui/skeleton';
import {
  TicketPriorityBadge,
  TicketStatusBadge,
} from '../../components/tickets/TicketStatusBadge';
import { TicketDetailDrawer } from '../../components/tickets/TicketDetailDrawer';
import { TicketSlaBar } from '../../components/tickets/TicketSlaBar';
import { SPRING_SNAPPY, StaggerContainer, StaggerItem } from '../../components/ui/motion';

export function DepartmentTicketsPage() {
  const { user } = useAuth();
  const { tickets, isLoading, updateTicketStatus, upvoteTicket } = useTickets();

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  const deptTickets = useMemo(
    () => getVisibleTicketsForUser(tickets, user),
    [tickets, user]
  );

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deptTickets.filter((ticket) => {
      if (statusFilter !== 'all' && ticket.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && ticket.priority !== priorityFilter) return false;
      if (q) {
        const hay =
          `${ticket.id} ${ticket.title} ${ticket.location.building} ${ticket.location.roomOrArea}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [deptTickets, statusFilter, priorityFilter, searchQuery]);

  const { activeCount, resolvedCount } = useMemo(() => {
    const active = deptTickets.filter(
      (t) => t.status !== 'resolved' && t.status !== 'closed'
    ).length;
    return {
      activeCount: active,
      resolvedCount: deptTickets.length - active,
    };
  }, [deptTickets]);

  const selectedTicket = useMemo(
    () => deptTickets.find((t) => t.id === selectedTicketId) ?? null,
    [deptTickets, selectedTicketId]
  );

  const handleResetFilters = useCallback(() => {
    setStatusFilter('all');
    setPriorityFilter('all');
    setSearchQuery('');
  }, []);

  const handleSelectTicket = useCallback((ticketId: string) => {
    setSelectedTicketId(ticketId);
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setSelectedTicketId(null);
  }, []);

  const handleStatusChange = useCallback(
    (ticketId: string, status: TicketStatus) => {
      updateTicketStatus(ticketId, status, user.fullName);
    },
    [updateTicketStatus, user.fullName]
  );

  const handleUpvote = useCallback(
    (ticketId: string) => {
      upvoteTicket(ticketId, user.id);
    },
    [upvoteTicket, user.id]
  );

  return (
    <AppShell
      title="Department Tickets"
      subtitle={`Work orders routed to ${user.department ?? 'your department'}. Inspect photo evidence and update resolution progress directly to keep SLA targets on track.`}
    >
      {/* Compact Department Metrics */}
      <StaggerContainer className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
        <StaggerItem>
          <Card className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Assigned to Department
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-blue-700 dark:text-sky-400">
              {deptTickets.length}
            </p>
          </Card>
        </StaggerItem>
        <StaggerItem>
          <Card className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Active Queue
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {activeCount}
            </p>
          </Card>
        </StaggerItem>
        <StaggerItem className="col-span-2 sm:col-span-1">
          <Card className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Resolved by Team
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {resolvedCount}
            </p>
          </Card>
        </StaggerItem>
      </StaggerContainer>

      {/* Filter Bar */}
      <Card className="p-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Search department tickets"
              placeholder="Search ticket ID, building, or room..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-10"
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="w-full sm:w-40">
              <Select
                aria-label="Filter department tickets by priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="h-10"
              >
                <option value="all">All Priorities</option>
                <option value="critical">Critical (4h)</option>
                <option value="high">High (12h)</option>
                <option value="medium">Medium (24h)</option>
                <option value="low">Low (48h)</option>
              </Select>
            </div>
            <div className="w-full sm:w-44">
              <Select
                aria-label="Filter department tickets by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10"
              >
                <option value="all">All Statuses</option>
                <option value="open">Open</option>
                <option value="routed">Auto-Routed</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </Select>
            </div>
          </div>
        </div>
      </Card>

      {/* Queue List */}
      {isLoading ? (
        <TicketListSkeleton rows={3} />
      ) : filteredTickets.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-6 w-6" />}
          title="No department tickets in this filter"
          description="All matching issues for your department are clear. Try switching the status or priority filter to inspect other work orders."
          action={
            <Button variant="outline" onClick={handleResetFilters}>
              Reset Filters
            </Button>
          }
        />
      ) : (
        <StaggerContainer className="space-y-3">
          {filteredTickets.map((ticket) => {
            const photoCount = ticket.photos?.length ?? 0;
            return (
              <StaggerItem key={ticket.id}>
                <motion.div
                  whileHover={{ y: -2.5 }}
                  whileTap={{ scale: 0.995 }}
                  transition={SPRING_SNAPPY}
                >
                  <Card className="p-5 hover:border-blue-700/25 dark:hover:border-sky-400/30">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="flex items-start gap-4 min-w-0 flex-1">
                        {photoCount > 0 && ticket.photos?.[0] && (
                          <button
                            type="button"
                            onClick={() => handleSelectTicket(ticket.id)}
                            aria-label={`View photo attached to ${ticket.id}`}
                            className="hidden sm:block h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-900/[0.08] dark:border-white/[0.1] bg-slate-100 dark:bg-[#060913] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70"
                          >
                            <img
                              src={ticket.photos[0].dataUrl}
                              alt={ticket.photos[0].name}
                              className="h-full w-full object-cover"
                            />
                          </button>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono font-semibold text-blue-700 dark:text-sky-400 tabular-nums">
                              {ticket.id}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{CATEGORY_LABELS[ticket.category]}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatRelativeTime(ticket.createdAt)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {ticket.upvotes} student reports
                            </span>
                            {photoCount > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                                  <Camera className="h-3 w-3" aria-hidden="true" />
                                  {photoCount} photo{photoCount > 1 ? 's' : ''}
                                </span>
                              </>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleSelectTicket(ticket.id)}
                            className="mt-1.5 block text-left text-base font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-700 dark:hover:text-sky-400 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70 rounded"
                          >
                            {ticket.title}
                          </button>

                          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              {ticket.location.building} · {ticket.location.floor} ·{' '}
                              {ticket.location.roomOrArea}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <TicketPriorityBadge priority={ticket.priority} showSlaTarget />
                        <TicketStatusBadge status={ticket.status} />
                        <Select
                          aria-label={`Update status for ${ticket.id}`}
                          value={ticket.status}
                          onChange={(e) =>
                            handleStatusChange(ticket.id, e.target.value as TicketStatus)
                          }
                          className="h-9 w-36 text-xs"
                        >
                          <option value="open">Open</option>
                          <option value="routed">Auto-Routed</option>
                          <option value="in_progress">In Progress</option>
                          <option value="resolved">Resolved</option>
                          <option value="closed">Closed</option>
                        </Select>
                      </div>
                    </div>

                    <div className="mt-3.5 pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
                      <TicketSlaBar ticket={ticket} />
                    </div>
                  </Card>
                </motion.div>
              </StaggerItem>
            );
          })}
        </StaggerContainer>
      )}

      <TicketDetailDrawer
        ticket={selectedTicket}
        onClose={handleCloseDrawer}
        currentUserId={user.id}
        canManageStatus
        onUpvote={handleUpvote}
        onUpdateStatus={handleStatusChange}
      />
    </AppShell>
  );
}
