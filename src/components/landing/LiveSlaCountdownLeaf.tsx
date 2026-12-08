import { memo, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Clock } from 'lucide-react';
import { cn } from '../../lib/utils';
import { EASE_OUT_EXPO } from '../ui/motion';

export interface LiveSlaCountdownLeafProps {
  /** Unique identifier of the active preview scenario (resets elapsed tick on change). */
  scenarioId: string;
  /** Priority label displayed next to the SLA target. */
  priority: 'High' | 'Critical' | 'Medium';
  /** Total SLA window in hours (e.g., 4, 12, 24). */
  slaTotalHours: number;
  /** Initial seconds remaining on the SLA clock when the scenario mounts. */
  initialRemainingSeconds: number;
  /** Initial percentage of SLA time elapsed (0–100). */
  elapsedPercent: number;
}

/**
 * Formats a non-negative duration in seconds into zero-padded `HH:MM:SS`.
 */
export function formatCountdownClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Isolated, memoized leaf component that owns the 1-second SLA countdown interval
 * so parent preview cards and the landing page do not re-render every second.
 */
export const LiveSlaCountdownLeaf = memo(function LiveSlaCountdownLeaf({
  scenarioId,
  priority,
  slaTotalHours,
  initialRemainingSeconds,
  elapsedPercent,
}: LiveSlaCountdownLeafProps) {
  const [tickOffset, setTickOffset] = useState<number>(0);

  useEffect(() => {
    setTickOffset(0);
    const interval = window.setInterval(() => {
      setTickOffset((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [scenarioId]);

  const remainingClock = formatCountdownClock(
    Math.max(60, initialRemainingSeconds - tickOffset)
  );
  const progressRatio = Math.min(0.96, (elapsedPercent + (tickOffset % 120) * 0.04) / 100);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
          <Clock
            className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400"
            aria-hidden="true"
          />
          Live SLA Countdown ({priority} · {slaTotalHours}h)
        </span>
        <span
          aria-live="off"
          className="font-mono font-semibold tabular-nums text-blue-700 dark:text-sky-400"
        >
          {remainingClock} left
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
        <motion.div
          key={`${scenarioId}-bar`}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: progressRatio }}
          transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
          style={{
            width: '100%',
            transformOrigin: 'left center',
          }}
          className={cn(
            'h-full rounded-full',
            elapsedPercent >= 65
              ? 'bg-gradient-to-r from-amber-500 to-rose-500 dark:from-amber-400 dark:to-rose-400'
              : 'bg-gradient-to-r from-blue-600 to-emerald-500 dark:from-sky-400 dark:to-emerald-400'
          )}
        />
      </div>
    </div>
  );
});
