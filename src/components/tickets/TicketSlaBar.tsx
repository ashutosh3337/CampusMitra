import { motion } from 'motion/react';
import { CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import type { Ticket } from '../../types';
import { cn, getSlaProgress } from '../../lib/utils';
import { EASE_OUT_EXPO, LiveStatusDot } from '../ui/motion';

interface TicketSlaBarProps {
  ticket: Pick<Ticket, 'createdAt' | 'slaDueAt' | 'status'>;
  compact?: boolean;
  className?: string;
}

export function TicketSlaBar({
  ticket,
  compact = false,
  className,
}: TicketSlaBarProps) {
  const sla = getSlaProgress(ticket.createdAt, ticket.slaDueAt, ticket.status);

  const barFillClass = sla.isCompleted
    ? 'bg-emerald-500 dark:bg-emerald-400'
    : sla.isBreached
    ? 'bg-rose-600 dark:bg-rose-400'
    : sla.isUrgent
    ? 'bg-amber-500 dark:bg-amber-400'
    : 'bg-gradient-to-r from-blue-600 to-emerald-500 dark:from-sky-400 dark:to-emerald-400';

  const labelToneClass = sla.isCompleted
    ? 'text-emerald-700 dark:text-emerald-400'
    : sla.isBreached
    ? 'text-rose-600 dark:text-rose-400 font-semibold'
    : sla.isUrgent
    ? 'text-amber-700 dark:text-amber-400 font-medium'
    : 'text-slate-600 dark:text-slate-300';

  const Icon = sla.isCompleted
    ? CheckCircle2
    : sla.isBreached
    ? AlertTriangle
    : Clock;

  return (
    <div
      className={cn(compact ? 'w-28 space-y-1' : 'w-full space-y-1.5', className)}
      aria-label={`SLA status: ${sla.label}`}
    >
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className={cn('inline-flex items-center gap-1.5 font-mono tabular-nums', labelToneClass)}>
          {!sla.isCompleted && (sla.isBreached || sla.isUrgent) ? (
            <LiveStatusDot tone={sla.isBreached ? 'rose' : 'amber'} />
          ) : (
            <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
          )}
          {sla.label}
        </span>
        {!compact && (
          <span className="font-mono text-[10px] tabular-nums text-slate-400 dark:text-slate-500">
            {sla.isCompleted
              ? 'SLA Met'
              : sla.isBreached
              ? 'Breached'
              : `${sla.percentElapsed}% elapsed`}
          </span>
        )}
      </div>

      <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: Math.max(0.05, sla.percentElapsed / 100) }}
          transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
          style={{
            width: '100%',
            transformOrigin: 'left center',
          }}
          className={cn('h-full rounded-full', barFillClass)}
        />
      </div>
    </div>
  );
}
