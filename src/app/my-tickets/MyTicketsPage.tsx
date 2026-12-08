import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Camera, ClipboardList, MapPin, Plus, Search, ThumbsUp } from 'lucide-react';
import { useRouter } from '../../hooks/useRouter';
import { useAuth } from '../../hooks/useAuth';
import { useTickets } from '../../hooks/useTickets';
import { canReportIssue } from '../../lib/rbac';
import {
  CATEGORY_LABELS,
  cn,
  formatRelativeTime,
} from '../../lib/utils';
import type { TicketStatus } from '../../types';
import { AppShell } from '../../components/layout/AppShell';
import { Card } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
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

type FilterTab = 'all' | 'active' | 'resolved';

export function MyTicketsPage() {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const { tickets, isLoading, upvoteTicket, updateTicketStatus } = useTickets();

  const [scope, setScope] = useState<'mine' | 'campus'>('mine');
  const [statusTab, setStatusTab] = useState<FilterTab>('all');
  const [photosOnly, setPhotosOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  const isStudent = canReportIssue(user.role);

  const filteredTickets = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return tickets.filter((ticket) => {
      if (scope === 'mine') {
        const isMine =
          ticket.reporterId === user.id ||
          ticket.reporterEmail.toLowerCase() === user.email.toLowerCase() ||
          ticket.upvotedBy.includes(user.id);
        if (!isMine) return false;
      }

      if (statusTab === 'active') {
        if (ticket.status === 'resolved' || ticket.status === 'closed') return false;
      } else if (statusTab === 'resolved') {
        if (ticket.status !== 'resolved' && ticket.status !== 'closed') return false;
      }

      if (photosOnly && (!ticket.photos || ticket.photos.length === 0)) {
        return false;
      }

      if (query) {
        const haystack =
          `${ticket.id} ${ticket.title} ${ticket.location.building} ${ticket.location.roomOrArea} ${ticket.departmentName}`.toLowerCase();
        return haystack.includes(query);
      }

      return true;
    });
  }, [tickets, scope, statusTab, photosOnly, searchQuery, user.id, user.email]);

  const selectedTicket = tickets.find((t) => t.id === selectedTicketId) ?? null;

  return (
    <AppShell
      title="My Tickets"
      subtitle="Track every issue you reported or upvoted with real-time department updates, attached photo evidence, and SLA countdowns."
    >
      {/* Controls Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 mb-5">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Scope Segmented Control */}
          <div
            role="group"
            aria-label="Ticket ownership scope"
            className="inline-flex rounded-xl bg-slate-200/70 dark:bg-[#0C1324] border border-slate-900/[0.06] dark:border-white/[0.08] p-1"
          >
            {(
              [
                { id: 'mine', label: 'My Reports & Upvotes' },
                { id: 'campus', label: 'Campus Active Issues' },
              ] as const
            ).map((option) => {
              const active = scope === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setScope(option.id)}
                  aria-pressed={active}
                  className={cn(
                    'relative rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer',
                    active
                      ? 'text-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="my-tickets-scope-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-lg bg-white dark:bg-white/[0.12] border border-slate-900/[0.06] dark:border-white/[0.1] shadow-xs"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{option.label}</span>
                </button>
              );
            })}
          </div>

          {/* Status Filter Tabs */}
          <div
            role="tablist"
            aria-label="Filter tickets by status"
            className="inline-flex rounded-xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#0C1324] p-1"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'active', label: 'Active' },
                { id: 'resolved', label: 'Resolved' },
              ] as const
            ).map((tab) => {
              const active = statusTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setStatusTab(tab.id)}
                  className={cn(
                    'relative rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer',
                    active
                      ? 'text-white dark:text-[#060913] dark:font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="my-tickets-status-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-lg bg-blue-700 dark:bg-sky-400 shadow-xs"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Photo Evidence Filter Toggle */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={SPRING_SNAPPY}
            aria-pressed={photosOnly}
            onClick={() => setPhotosOnly((prev) => !prev)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer',
              photosOnly
                ? 'border-emerald-600/40 dark:border-emerald-400/40 bg-emerald-50 dark:bg-emerald-400/12 text-emerald-700 dark:text-emerald-300 shadow-xs'
                : 'border-slate-900/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#0C1324] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            )}
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            With Photos
          </motion.button>
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Search tickets"
            placeholder="Search ID, title, or building..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-10"
          />
        </div>
      </div>

      <p className="mb-4 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
        Showing <strong className="font-semibold text-slate-800 dark:text-slate-200">{filteredTickets.length}</strong>{' '}
        {filteredTickets.length === 1 ? 'ticket' : 'tickets'}
        {photosOnly ? ' with attached photos' : ''}
      </p>

      {/* Results List */}
      {isLoading ? (
        <TicketListSkeleton rows={4} />
      ) : filteredTickets.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title="No matching facility tickets"
          description={
            searchQuery
              ? `No tickets matched "${searchQuery}". Try clearing your search filter or switching to Campus Active Issues.`
              : 'You have no tickets in this view yet. Report a campus facility issue by photo or text and CampusMitra will route it immediately.'
          }
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {searchQuery && (
                <Button variant="outline" onClick={() => setSearchQuery('')}>
                  Clear Search
                </Button>
              )}
              {isStudent && (
                <Button variant="primary" onClick={() => navigate('/report')}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Report an Issue
                </Button>
              )}
            </div>
          }
        />
      ) : (
        <StaggerContainer className="space-y-3" data-testid="tickets-list">
          {filteredTickets.map((ticket) => {
            const hasUpvoted = ticket.upvotedBy.includes(user.id);
            const photoCount = ticket.photos?.length ?? 0;
            return (
              <StaggerItem key={ticket.id}>
                <motion.div
                  whileHover={{ y: -2.5 }}
                  whileTap={{ scale: 0.995 }}
                  transition={SPRING_SNAPPY}
                >
                  <Card className="p-5 hover:border-blue-700/25 dark:hover:border-sky-400/30">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-start gap-4 min-w-0 flex-1">
                        {photoCount > 0 && ticket.photos?.[0] && (
                          <button
                            type="button"
                            onClick={() => setSelectedTicketId(ticket.id)}
                            aria-label={`View photo attached to ${ticket.id}`}
                            className="hidden sm:block h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 cursor-pointer"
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
                            <span>{ticket.departmentName}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatRelativeTime(ticket.createdAt)}</span>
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
                            onClick={() => setSelectedTicketId(ticket.id)}
                            className="mt-1.5 block text-left text-base font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-700 dark:hover:text-sky-400 transition-colors cursor-pointer"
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
                        <Button
                          variant={hasUpvoted ? 'primary' : 'outline'}
                          size="sm"
                          onClick={() => upvoteTicket(ticket.id, user.id)}
                          aria-label={`Upvote ${ticket.id}`}
                        >
                          <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="tabular-nums">{ticket.upvotes}</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedTicketId(ticket.id)}
                        >
                          Details
                        </Button>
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
        onClose={() => setSelectedTicketId(null)}
        currentUserId={user.id}
        canManageStatus={user.role === 'admin'}
        onUpvote={(id) => upvoteTicket(id, user.id)}
        onUpdateStatus={(id, status: TicketStatus) =>
          updateTicketStatus(id, status, user.fullName)
        }
      />
    </AppShell>
  );
}
