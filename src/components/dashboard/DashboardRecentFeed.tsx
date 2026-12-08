import { memo } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Camera,
  ClipboardList,
  MapPin,
  Plus,
  ThumbsUp,
} from 'lucide-react';
import { CATEGORY_LABELS, formatRelativeTime } from '../../lib/utils';
import type { Ticket } from '../../types';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { TicketListSkeleton } from '../ui/skeleton';
import { EmptyState } from '../ui/empty-state';
import {
  TicketPriorityBadge,
  TicketStatusBadge,
} from '../tickets/TicketStatusBadge';
import { TicketSlaBar } from '../tickets/TicketSlaBar';
import { SPRING_SNAPPY, StaggerContainer, StaggerItem } from '../ui/motion';

export interface DashboardRecentFeedProps {
  heading: string;
  ctaLabel: string;
  tickets: Ticket[];
  isLoading: boolean;
  isStudent: boolean;
  currentUserId: string;
  onNavigateCta: () => void;
  onNavigateReport: () => void;
  onSelectTicket: (ticketId: string) => void;
  onUpvoteTicket: (ticketId: string) => void;
}

/**
 * Role-scoped recent facility ticket feed with live SLA bars, photo counts,
 * and one-click upvote endorsements.
 */
export const DashboardRecentFeed = memo(function DashboardRecentFeed({
  heading,
  ctaLabel,
  tickets,
  isLoading,
  isStudent,
  currentUserId,
  onNavigateCta,
  onNavigateReport,
  onSelectTicket,
  onUpvoteTicket,
}: DashboardRecentFeedProps) {
  return (
    <section className="lg:col-span-8 space-y-4" aria-label={heading}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {heading}
        </h2>
        <Button variant="ghost" size="sm" onClick={onNavigateCta}>
          {ctaLabel}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>

      {isLoading ? (
        <TicketListSkeleton rows={4} />
      ) : tickets.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title="No active tickets right now"
          description={
            isStudent
              ? 'Everything in your queue is clear. Report a new campus issue by photo or text whenever something needs attention.'
              : 'All active tickets in this queue have been addressed.'
          }
          action={
            isStudent ? (
              <Button variant="primary" onClick={onNavigateReport}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Report Facility Issue
              </Button>
            ) : undefined
          }
        />
      ) : (
        <StaggerContainer className="space-y-3">
          {tickets.map((ticket) => {
            const voted = ticket.upvotedBy.includes(currentUserId);
            const photoCount = ticket.photos?.length ?? 0;
            return (
              <StaggerItem key={ticket.id}>
                <motion.div
                  whileHover={{ y: -2.5 }}
                  whileTap={{ scale: 0.995 }}
                  transition={SPRING_SNAPPY}
                >
                  <Card className="p-5 hover:border-blue-700/25 dark:hover:border-sky-400/30">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono font-semibold text-blue-700 dark:text-sky-400 tabular-nums">
                            {ticket.id}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{CATEGORY_LABELS[ticket.category]}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatRelativeTime(ticket.createdAt)}</span>
                          {photoCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                                <Camera className="h-3 w-3" aria-hidden="true" />
                                {photoCount} photo{photoCount > 1 ? 's' : ''}
                              </span>
                            </>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onSelectTicket(ticket.id)}
                          className="mt-1.5 text-left text-base font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-700 dark:hover:text-sky-400 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70 rounded"
                        >
                          {ticket.title}
                        </button>

                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {ticket.location.building} · {ticket.location.roomOrArea}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Routed to {ticket.departmentName}</span>
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <div className="flex items-center gap-2">
                          <TicketPriorityBadge priority={ticket.priority} showSlaTarget />
                          <TicketStatusBadge status={ticket.status} />
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant={voted ? 'primary' : 'outline'}
                            size="sm"
                            aria-pressed={voted}
                            onClick={() => onUpvoteTicket(ticket.id)}
                            aria-label={`Upvote ticket ${ticket.id} (${ticket.upvotes} upvotes)`}
                            className="h-8 px-2.5 text-xs"
                          >
                            <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="tabular-nums">{ticket.upvotes}</span>
                          </Button>
                        </div>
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
    </section>
  );
});
