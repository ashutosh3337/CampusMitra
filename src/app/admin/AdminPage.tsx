import { useCallback, useMemo, useState } from 'react';
import { Camera, RotateCcw, Search, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useTickets } from '../../hooks/useTickets';
import { CAMPUS_DEPARTMENTS } from '../../lib/seed-data';
import { CATEGORY_LABELS } from '../../lib/utils';
import type { TicketPriority, TicketStatus } from '../../types';
import { AppShell } from '../../components/layout/AppShell';
import { Card } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Select } from '../../components/ui/select';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { TicketListSkeleton } from '../../components/ui/skeleton';
import { TicketStatusBadge } from '../../components/tickets/TicketStatusBadge';
import { TicketDetailDrawer } from '../../components/tickets/TicketDetailDrawer';
import { TicketSlaBar } from '../../components/tickets/TicketSlaBar';
import { StaggerContainer, StaggerItem } from '../../components/ui/motion';

export function AdminPage() {
  const { user } = useAuth();
  const {
    tickets,
    analytics,
    isLoading,
    updateTicketStatus,
    updateTicketPriority,
    upvoteTicket,
    resetDemoData,
  } = useTickets();

  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  const filteredTickets = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (departmentFilter !== 'all' && t.departmentId !== departmentFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (query) {
        const hay =
          `${t.id} ${t.title} ${t.location.building} ${t.assignedTechnician} ${t.departmentName}`.toLowerCase();
        return hay.includes(query);
      }
      return true;
    });
  }, [tickets, departmentFilter, priorityFilter, statusFilter, searchQuery]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) ?? null,
    [tickets, selectedTicketId]
  );

  const summaryMetrics = useMemo(
    () => [
      {
        label: 'Queued / Auto-Routed',
        value: analytics.openTickets,
        accent: 'text-blue-700 dark:text-sky-400',
      },
      {
        label: 'In Progress',
        value: analytics.inProgressTickets,
        accent: 'text-amber-600 dark:text-amber-400',
      },
      {
        label: 'Resolved',
        value: analytics.resolvedTickets,
        accent: 'text-emerald-600 dark:text-emerald-400',
      },
      {
        label: 'SLA Breaches',
        value: analytics.slaBreachedCount,
        accent: 'text-rose-600 dark:text-rose-400',
      },
    ],
    [
      analytics.openTickets,
      analytics.inProgressTickets,
      analytics.resolvedTickets,
      analytics.slaBreachedCount,
    ]
  );

  const handleClearFilters = useCallback(() => {
    setDepartmentFilter('all');
    setPriorityFilter('all');
    setStatusFilter('all');
    setSearchQuery('');
  }, []);

  const handleSelectTicket = useCallback((ticketId: string) => {
    setSelectedTicketId(ticketId);
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setSelectedTicketId(null);
  }, []);

  const handlePriorityChange = useCallback(
    (ticketId: string, priority: TicketPriority) => {
      updateTicketPriority(ticketId, priority, user.fullName);
    },
    [updateTicketPriority, user.fullName]
  );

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
      title="All Campus Tickets"
      subtitle="Manage incoming auto-routed facility tickets, inspect photo evidence, adjust SLA priority tiers, and verify departmental resolution."
    >
      {/* Compact Operations Summary Row */}
      <StaggerContainer className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {summaryMetrics.map((metric) => (
          <StaggerItem key={metric.label}>
            <Card className="p-4 sm:p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">{metric.label}</p>
              <p className={`mt-1.5 text-2xl font-bold tabular-nums ${metric.accent}`}>
                {metric.value}
              </p>
            </Card>
          </StaggerItem>
        ))}
      </StaggerContainer>

      {/* Filter Bar */}
      <Card className="p-4 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
          <div className="relative sm:col-span-2 lg:col-span-4">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Search triage queue"
              placeholder="Filter by ID, title, technician, building..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-10"
            />
          </div>

          <div className="lg:col-span-3">
            <Select
              aria-label="Filter by department"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="h-10"
            >
              <option value="all">All 6 Departments</option>
              {CAMPUS_DEPARTMENTS.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="lg:col-span-2">
            <Select
              aria-label="Filter by priority"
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

          <div className="lg:col-span-2">
            <Select
              aria-label="Filter by ticket status"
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

          <div className="sm:col-span-2 lg:col-span-1 flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={resetDemoData}
              title="Reset demo dataset"
              aria-label="Reset demo data"
              className="w-full lg:w-auto h-10"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="lg:sr-only">Reset Data</span>
            </Button>
          </div>
        </div>
      </Card>

      {/* Triage Table */}
      {isLoading ? (
        <TicketListSkeleton rows={5} />
      ) : filteredTickets.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-6 w-6" />}
          title="No tickets match these triage filters"
          description="Adjust your department, priority, status, or search filters to view active campus dispatch items."
          action={
            <Button variant="outline" onClick={handleClearFilters}>
              Clear All Filters
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-900/[0.08] dark:border-white/[0.08] bg-slate-50/80 dark:bg-white/[0.02] text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4 whitespace-nowrap">Ticket</th>
                  <th className="py-3.5 px-4">Issue &amp; Location</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Department</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Priority</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">SLA</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Status Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/[0.07] dark:divide-white/[0.07] text-sm">
                {filteredTickets.map((ticket) => {
                  const photoCount = ticket.photos?.length ?? 0;
                  return (
                    <tr
                      key={ticket.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-white/[0.025] transition-colors"
                    >
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSelectTicket(ticket.id)}
                          className="font-mono text-xs font-semibold text-blue-700 dark:text-sky-400 hover:underline tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70 rounded"
                        >
                          {ticket.id}
                        </button>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {ticket.upvotes} votes
                        </p>
                      </td>

                      <td className="py-3.5 px-4 align-top min-w-[240px]">
                        <button
                          type="button"
                          onClick={() => handleSelectTicket(ticket.id)}
                          className="text-left font-medium text-slate-900 dark:text-slate-100 hover:text-blue-700 dark:hover:text-sky-400 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70 rounded"
                        >
                          {ticket.title}
                        </button>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                          <span>
                            {ticket.location.building} · {ticket.location.roomOrArea} ·{' '}
                            {CATEGORY_LABELS[ticket.category]}
                          </span>
                          {photoCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                              · <Camera className="h-3 w-3" aria-hidden="true" /> {photoCount}
                            </span>
                          )}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                          {ticket.departmentName}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {ticket.assignedTechnician}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <Select
                          aria-label={`Priority for ${ticket.id}`}
                          value={ticket.priority}
                          onChange={(e) =>
                            handlePriorityChange(ticket.id, e.target.value as TicketPriority)
                          }
                          className="h-8 w-28 text-xs pl-2.5 pr-8"
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                          <option value="critical">Critical</option>
                        </Select>
                      </td>

                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <TicketSlaBar ticket={ticket} compact />
                      </td>

                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Select
                            aria-label={`Status for ${ticket.id}`}
                            value={ticket.status}
                            onChange={(e) =>
                              handleStatusChange(ticket.id, e.target.value as TicketStatus)
                            }
                            className="h-8 w-36 text-xs pl-2.5 pr-8"
                          >
                            <option value="open">Open</option>
                            <option value="routed">Auto-Routed</option>
                            <option value="in_progress">In Progress</option>
                            <option value="resolved">Resolved</option>
                            <option value="closed">Closed</option>
                          </Select>
                          <TicketStatusBadge status={ticket.status} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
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
