import { memo } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, ThumbsUp } from 'lucide-react';
import type { DuplicateMatch } from '../../types';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui/card';
import { Button } from '../ui/button';

export interface DuplicateMatchModalProps {
  duplicateMatches: DuplicateMatch[];
  semanticDuplicateReason?: string;
  currentUserId: string;
  upvotedDuplicateId: string | null;
  onUpvoteDuplicate: (ticketId: string) => void;
  onTrackTickets: () => void;
}

/**
 * Real-time duplicate ticket detection card surfaced during issue submission,
 * allowing students to merge/endorse an existing active report with one click.
 */
export const DuplicateMatchModal = memo(function DuplicateMatchModal({
  duplicateMatches,
  semanticDuplicateReason,
  currentUserId,
  upvotedDuplicateId,
  onUpvoteDuplicate,
  onTrackTickets,
}: DuplicateMatchModalProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          {duplicateMatches.length > 0 ? (
            <AlertTriangle
              className="h-4 w-4 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2
              className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          )}
          Duplicate Issue Detection
        </CardTitle>
        <CardDescription>
          {duplicateMatches.length > 0
            ? semanticDuplicateReason ||
              'Similar active reports found nearby. Upvote an existing ticket instead.'
            : 'No active duplicate reports found for this building and room.'}
        </CardDescription>
      </CardHeader>

      {duplicateMatches.length > 0 && (
        <CardContent className="space-y-3" role="status" aria-live="polite">
          {duplicateMatches.map((match) => {
            const alreadyUpvoted =
              match.ticket.upvotedBy.includes(currentUserId) ||
              upvotedDuplicateId === match.ticket.id;
            return (
              <motion.div
                key={match.ticket.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-amber-500/20 bg-amber-50/80 dark:bg-amber-400/10 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                    {match.ticket.id} · {Math.round(match.similarityScore * 100)}% match
                  </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    {match.ticket.location.roomOrArea}
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {match.ticket.title}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {match.matchReason}
                </p>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <Button
                    variant={alreadyUpvoted ? 'secondary' : 'primary'}
                    size="sm"
                    aria-pressed={alreadyUpvoted}
                    onClick={() => onUpvoteDuplicate(match.ticket.id)}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                    {alreadyUpvoted
                      ? `Upvoted (${match.ticket.upvotes})`
                      : `Upvote Existing (${match.ticket.upvotes})`}
                  </Button>
                  {alreadyUpvoted && (
                    <Button variant="ghost" size="sm" onClick={onTrackTickets}>
                      Track Ticket
                    </Button>
                  )}
                </div>
              </motion.div>
            );
          })}
        </CardContent>
      )}
    </Card>
  );
});
