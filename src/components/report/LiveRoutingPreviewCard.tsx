import { memo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, Clock, GitBranch, Sparkles } from 'lucide-react';
import type { DuplicateMatch, RoutingPrediction } from '../../types';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui/card';
import { TicketPriorityBadge } from '../tickets/TicketStatusBadge';
import { EASE_OUT_EXPO } from '../ui/motion';
import { DuplicateMatchModal } from './DuplicateMatchModal';

export interface LiveRoutingPreviewCardProps {
  routingPrediction: RoutingPrediction;
  isPhotoMode: boolean;
  photoCount: number;
  duplicateMatches: DuplicateMatch[];
  currentUserId: string;
  upvotedDuplicateId: string | null;
  onUpvoteDuplicate: (ticketId: string) => void;
  onTrackTickets: () => void;
}

/**
 * Sticky right-hand sidebar panel displaying live automated routing predictions,
 * SLA target estimates, and nearby duplicate ticket matches via DuplicateMatchModal.
 */
export const LiveRoutingPreviewCard = memo(function LiveRoutingPreviewCard({
  routingPrediction,
  isPhotoMode,
  photoCount,
  duplicateMatches,
  currentUserId,
  upvotedDuplicateId,
  onUpvoteDuplicate,
  onTrackTickets,
}: LiveRoutingPreviewCardProps) {
  return (
    <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-5" aria-label="Live routing preview">
      <Card className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute -top-12 -right-12 h-36 w-36 rounded-full bg-blue-600/12 dark:bg-sky-400/12 blur-2xl"
          aria-hidden="true"
        />
        <CardHeader className="relative pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <motion.div
              initial={{ opacity: 0.9 }}
              animate={{ opacity: 1 }}
              className="inline-flex items-center gap-1.5 rounded-full border border-blue-600/25 dark:border-sky-400/30 bg-gradient-to-r from-blue-50 via-emerald-50/70 to-blue-50 dark:from-sky-400/14 dark:via-emerald-400/10 dark:to-sky-400/14 px-2.5 py-1 text-[11px] font-semibold text-blue-700 dark:text-sky-300"
            >
              <motion.span
                animate={{ rotate: [0, 12, -10, 0], scale: [1, 1.12, 1] }}
                transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
                className="inline-flex"
              >
                <Sparkles
                  className="h-3 w-3 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
              </motion.span>
              AI Auto-Routing
            </motion.div>

            <motion.span
              key={routingPrediction.confidence}
              initial={{ scale: 0.92, opacity: 0.6 }}
              animate={{ scale: 1, opacity: 1 }}
              aria-live="polite"
              className="font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400"
            >
              {Math.round(routingPrediction.confidence * 100)}% match
            </motion.span>
          </div>

          <CardTitle className="flex items-center gap-2 text-base">
            <GitBranch
              className="h-4 w-4 text-blue-700 dark:text-sky-400"
              aria-hidden="true"
            />
            Live Routing Target
          </CardTitle>
          <CardDescription>
            Updates dynamically as you type, attach photos, or tap chips.
          </CardDescription>
        </CardHeader>

        <CardContent className="relative space-y-4 text-sm">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${routingPrediction.departmentId}-${routingPrediction.suggestedPriority}`}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
              aria-live="polite"
              className="grid grid-cols-2 gap-3 rounded-xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#060913]/80 p-4"
            >
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Category</p>
                <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {routingPrediction.categoryLabel}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Priority &amp; SLA</p>
                <div className="mt-1 flex items-center gap-2">
                  <TicketPriorityBadge priority={routingPrediction.suggestedPriority} />
                  <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                    {routingPrediction.slaResolutionHours}h
                  </span>
                </div>
              </div>
              <div className="col-span-2 pt-2.5 border-t border-slate-900/[0.07] dark:border-white/[0.07]">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Assigned Department &amp; Lead
                </p>
                <p className="mt-1 font-semibold text-blue-700 dark:text-sky-400">
                  {routingPrediction.departmentName}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {routingPrediction.assignedTechnician}
                </p>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Visual SLA Countdown Preview */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1 font-mono text-slate-600 dark:text-slate-300">
                <Clock className="h-3 w-3 text-blue-700 dark:text-sky-400" aria-hidden="true" />
                SLA Window
              </span>
              <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {routingPrediction.slaResolutionHours}h target
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
              <motion.div
                key={routingPrediction.slaResolutionHours}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
                style={{
                  width: `${Math.max(18, Math.min(100, Math.round(routingPrediction.confidence * 100)))}%`,
                  transformOrigin: 'left center',
                }}
                className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 dark:from-sky-400 dark:to-emerald-400"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Mode:{' '}
              <strong className="font-medium text-slate-800 dark:text-slate-200">
                {isPhotoMode ? 'Photo + Location' : 'Text + Location'}
              </strong>
            </span>
            {photoCount > 0 && (
              <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                {photoCount} photo{photoCount > 1 ? 's' : ''} ready
              </span>
            )}
          </div>

          {routingPrediction.matchedKeywords.length > 0 && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Detected signals:{' '}
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {routingPrediction.matchedKeywords.join(', ')}
              </span>
            </p>
          )}

          {routingPrediction.diagnosticNote && (
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Diagnostic note:{' '}
              <span className="text-slate-700 dark:text-slate-200">
                {routingPrediction.diagnosticNote}
              </span>
            </p>
          )}
        </CardContent>
      </Card>

      <DuplicateMatchModal
        duplicateMatches={duplicateMatches}
        semanticDuplicateReason={routingPrediction.semanticDuplicateReason}
        currentUserId={currentUserId}
        upvotedDuplicateId={upvotedDuplicateId}
        onUpvoteDuplicate={onUpvoteDuplicate}
        onTrackTickets={onTrackTickets}
      />
    </aside>
  );
});
