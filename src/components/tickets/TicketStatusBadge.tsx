import { AlertTriangle, ArrowDown, ArrowUp, Minus } from 'lucide-react';
import type { TicketPriority, TicketStatus } from '../../types';
import { PRIORITY_LABELS, STATUS_LABELS } from '../../lib/utils';
import { Badge } from '../ui/badge';

const SLA_HOURS_BY_PRIORITY: Record<TicketPriority, string> = {
  low: '48h',
  medium: '24h',
  high: '12h',
  critical: '4h',
};

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const variantMap: Record<
    TicketStatus,
    'neutral' | 'primary' | 'accent' | 'success' | 'warning'
  > = {
    open: 'warning',
    routed: 'primary',
    in_progress: 'accent',
    resolved: 'success',
    closed: 'neutral',
  };

  return <Badge variant={variantMap[status]}>{STATUS_LABELS[status]}</Badge>;
}

export function TicketPriorityBadge({
  priority,
  showSlaTarget = false,
}: {
  priority: TicketPriority;
  showSlaTarget?: boolean;
}) {
  const variantMap: Record<
    TicketPriority,
    'neutral' | 'primary' | 'warning' | 'danger'
  > = {
    low: 'neutral',
    medium: 'primary',
    high: 'warning',
    critical: 'danger',
  };

  const Icon =
    priority === 'critical'
      ? AlertTriangle
      : priority === 'high'
      ? ArrowUp
      : priority === 'low'
      ? ArrowDown
      : Minus;

  return (
    <Badge variant={variantMap[priority]}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{PRIORITY_LABELS[priority]}</span>
      {showSlaTarget && (
        <span className="font-mono text-[10px] opacity-80 tabular-nums">
          · {SLA_HOURS_BY_PRIORITY[priority]}
        </span>
      )}
    </Badge>
  );
}
