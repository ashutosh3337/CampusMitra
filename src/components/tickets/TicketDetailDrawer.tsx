import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera,
  Clock,
  MapPin,
  Maximize2,
  ThumbsUp,
  User as UserIcon,
  Wrench,
  X,
} from 'lucide-react';
import type { Ticket, TicketPhoto, TicketStatus } from '../../types';
import { isSafeImageSource } from '../../lib/sanitize';
import { CATEGORY_LABELS, formatRelativeTime } from '../../lib/utils';
import { Button } from '../ui/button';
import { Select } from '../ui/select';
import { TicketPriorityBadge, TicketStatusBadge } from './TicketStatusBadge';
import { TicketSlaBar } from './TicketSlaBar';
import { SPRING_DRAWER, SPRING_SNAPPY } from '../ui/motion';

export interface TicketDetailDrawerProps {
  ticket: Ticket | null;
  onClose: () => void;
  currentUserId: string;
  canManageStatus?: boolean;
  onUpvote: (ticketId: string) => void;
  onUpdateStatus?: (ticketId: string, status: TicketStatus) => void;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Accessible slide-over ticket inspection drawer with keyboard Escape handling,
 * focus trap, focus restoration on close, polite live-region announcements,
 * and an enlarged photo evidence lightbox.
 */
export function TicketDetailDrawer({
  ticket,
  onClose,
  currentUserId,
  canManageStatus = false,
  onUpvote,
  onUpdateStatus,
}: TicketDetailDrawerProps) {
  const [lightboxPhoto, setLightboxPhoto] = useState<TicketPhoto | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('');
  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const lightboxCloseRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Save triggering focus, move focus into the drawer on open, and restore on close
  useEffect(() => {
    if (!ticket) {
      setLightboxPhoto(null);
      setLiveAnnouncement('');
      if (previousFocusRef.current && previousFocusRef.current.isConnected) {
        previousFocusRef.current.focus();
      }
      previousFocusRef.current = null;
      return;
    }

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 30);

    return () => window.clearTimeout(focusTimer);
  }, [ticket]);

  // Move focus to the lightbox close control when enlarged photo opens
  useEffect(() => {
    if (lightboxPhoto) {
      const timer = window.setTimeout(() => {
        lightboxCloseRef.current?.focus();
      }, 20);
      return () => window.clearTimeout(timer);
    }
  }, [lightboxPhoto]);

  // Keyboard navigation: Escape to close and Tab/Shift+Tab focus trapping
  useEffect(() => {
    if (!ticket) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxPhoto) {
          setLightboxPhoto(null);
        } else {
          onClose();
        }
        return;
      }

      if (e.key === 'Tab' && !lightboxPhoto && panelRef.current) {
        const focusables = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [ticket, lightboxPhoto, onClose]);

  const hasUpvoted = ticket ? ticket.upvotedBy.includes(currentUserId) : false;
  const safePhotos = (ticket?.photos ?? []).filter((p) => isSafeImageSource(p.dataUrl));

  return (
    <AnimatePresence>
      {ticket && (
        <motion.div
          key="ticket-drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 dark:bg-black/65"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-ticket-title"
          onClick={onClose}
        >
          <span className="sr-only" role="status" aria-live="polite">
            {liveAnnouncement}
          </span>

          <motion.div
            ref={panelRef}
            key="ticket-drawer-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={SPRING_DRAWER}
            className="relative h-full w-full max-w-lg overflow-y-auto border-l border-slate-900/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#0B1222] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-900/[0.08] dark:border-white/[0.08]">
              <div>
                <p className="font-mono text-xs font-medium text-blue-700 dark:text-sky-400 tabular-nums">
                  {ticket.id} · {CATEGORY_LABELS[ticket.category]}
                </p>
                <h2
                  id="drawer-ticket-title"
                  className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug"
                >
                  {ticket.title}
                </h2>
              </div>
              <Button
                ref={closeButtonRef}
                variant="ghost"
                size="icon"
                onClick={onClose}
                aria-label="Close ticket details"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </Button>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <TicketStatusBadge status={ticket.status} />
              <TicketPriorityBadge priority={ticket.priority} showSlaTarget />
              {ticket.reportMethod && (
                <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">
                  · {ticket.reportMethod === 'photo' ? 'Photo Report' : 'Text Report'}
                </span>
              )}
            </div>

            <div className="mt-4 rounded-xl border border-slate-900/[0.07] dark:border-white/[0.08] bg-slate-50/80 dark:bg-white/[0.02] p-3.5">
              <TicketSlaBar ticket={ticket} />
            </div>

            <p className="mt-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {ticket.description}
            </p>

            {/* Attached Photo Evidence Gallery */}
            {safePhotos.length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5 mb-2.5">
                  <Camera className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" aria-hidden="true" />
                  Attached Photo Evidence ({safePhotos.length})
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {safePhotos.map((photo, index) => (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => setLightboxPhoto(photo)}
                      aria-label={`Inspect photo ${index + 1} of ${safePhotos.length}: ${photo.name}`}
                      className="group relative aspect-4/3 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 cursor-pointer"
                    >
                      <img
                        src={photo.dataUrl}
                        alt={`Evidence photo ${index + 1} for ${ticket.id}: ${photo.name}`}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-slate-950/0 group-hover:bg-slate-950/40 transition-colors">
                        <Maximize2
                          className="h-4 w-4 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                          aria-hidden="true"
                        />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-slate-50/80 dark:bg-white/[0.03] p-4 text-xs">
              <div>
                <dt className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  Location
                </dt>
                <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                  {ticket.location.building}
                  <span className="block text-slate-600 dark:text-slate-400 font-normal">
                    {ticket.location.floor} · {ticket.location.roomOrArea}
                  </span>
                </dd>
              </div>

              <div>
                <dt className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                  Routed Department
                </dt>
                <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                  {ticket.departmentName}
                  <span className="block text-slate-600 dark:text-slate-400 font-normal">
                    {ticket.assignedTechnician}
                  </span>
                </dd>
              </div>

              <div>
                <dt className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  Reported By
                </dt>
                <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                  {ticket.reporterName}
                  <span className="block text-slate-600 dark:text-slate-400 font-normal">
                    {formatRelativeTime(ticket.createdAt)}
                  </span>
                </dd>
              </div>

              <div>
                <dt className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  Routing Engine
                </dt>
                <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                  {ticket.autoCategorized
                    ? `Auto-routed (${Math.round(ticket.routingConfidence * 100)}% match)`
                    : 'Manual category'}
                </dd>
              </div>
            </dl>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <Button
                variant={hasUpvoted ? 'primary' : 'outline'}
                size="sm"
                onClick={() => {
                  onUpvote(ticket.id);
                  setLiveAnnouncement(
                    hasUpvoted
                      ? `Removed upvote from ${ticket.id}.`
                      : `Upvoted ${ticket.id} to confirm the same campus issue.`
                  );
                }}
                aria-pressed={hasUpvoted}
              >
                <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                {hasUpvoted ? 'Upvoted' : 'Confirm same issue'} ({ticket.upvotes})
              </Button>

              {canManageStatus && onUpdateStatus && (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="drawer-status-select"
                    className="text-xs font-medium text-slate-600 dark:text-slate-400"
                  >
                    Status:
                  </label>
                  <Select
                    id="drawer-status-select"
                    value={ticket.status}
                    onChange={(e) => {
                      const nextStatus = e.target.value as TicketStatus;
                      onUpdateStatus(ticket.id, nextStatus);
                      setLiveAnnouncement(
                        `Ticket ${ticket.id} status updated to ${nextStatus.replace('_', ' ')}.`
                      );
                    }}
                    className="h-9 w-40 text-xs"
                  >
                    <option value="open">Open</option>
                    <option value="routed">Auto-Routed</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </Select>
                </div>
              )}
            </div>

            <div className="mt-7 pt-6 border-t border-slate-900/[0.08] dark:border-white/[0.08]">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Activity Timeline
              </h3>
              <ol className="mt-4 space-y-4">
                {ticket.timeline.map((entry) => (
                  <li
                    key={entry.id}
                    className="relative pl-4 border-l border-slate-900/[0.1] dark:border-white/[0.1]"
                  >
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {entry.action}
                    </p>
                    {entry.note && (
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {entry.note}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">
                      {entry.actor} · {formatRelativeTime(entry.timestamp)}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </motion.div>

          {/* Photo Lightbox Overlay */}
          <AnimatePresence>
            {lightboxPhoto && isSafeImageSource(lightboxPhoto.dataUrl) && (
              <motion.div
                key="photo-lightbox"
                role="dialog"
                aria-modal="true"
                aria-label={`Enlarged photo preview: ${lightboxPhoto.name}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxPhoto(null);
                }}
                className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/90 p-4"
              >
                <motion.div
                  initial={{ scale: 0.94, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.94, opacity: 0 }}
                  transition={SPRING_SNAPPY}
                  onClick={(e) => e.stopPropagation()}
                  className="relative max-w-3xl w-full rounded-2xl overflow-hidden border border-slate-700 bg-slate-900 shadow-2xl"
                >
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 text-xs text-slate-200">
                    <span className="truncate font-medium">{lightboxPhoto.name}</span>
                    <button
                      ref={lightboxCloseRef}
                      type="button"
                      onClick={() => setLightboxPhoto(null)}
                      aria-label="Close enlarged photo"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <img
                    src={lightboxPhoto.dataUrl}
                    alt={`Enlarged facility evidence photo for ${ticket.id}: ${lightboxPhoto.name}`}
                    className="max-h-[75vh] w-full object-contain bg-black"
                  />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
