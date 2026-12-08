import type { AnalyticsSummary, IssueCategory, Ticket } from '../types';
import { CAMPUS_DEPARTMENTS } from './seed-data';
import { CATEGORY_LABELS } from './utils';

/**
 * Aggregates campus-wide operational metrics, SLA compliance rates, average
 * resolution turnaround, duplicates prevented via upvotes, department breakdown,
 * and building hotspot rankings for a snapshot of tickets at `nowMs`.
 */
export function computeAnalyticsSummary(
  tickets: Ticket[],
  nowMs: number = Date.now()
): AnalyticsSummary {
  const totalTickets = tickets.length;
  const resolvedTicketsList = tickets.filter(
    (t) => t.status === 'resolved' || t.status === 'closed'
  );
  const inProgressTickets = tickets.filter((t) => t.status === 'in_progress').length;
  const openTickets = tickets.filter(
    (t) => t.status === 'open' || t.status === 'routed'
  ).length;

  let slaMetCount = 0;
  let slaBreachedCount = 0;
  let totalResolutionHours = 0;

  for (const ticket of tickets) {
    const dueMs = new Date(ticket.slaDueAt).getTime();
    const isResolved = ticket.status === 'resolved' || ticket.status === 'closed';

    if (isResolved) {
      const completedMs = new Date(ticket.resolvedAt ?? ticket.updatedAt).getTime();
      const durationHours = Math.max(
        0.5,
        (completedMs - new Date(ticket.createdAt).getTime()) / 3600000
      );
      totalResolutionHours += durationHours;
      if (completedMs <= dueMs) {
        slaMetCount += 1;
      } else {
        slaBreachedCount += 1;
      }
    } else if (nowMs > dueMs) {
      slaBreachedCount += 1;
    } else {
      slaMetCount += 1;
    }
  }

  const slaComplianceRate =
    totalTickets > 0 ? Math.round((slaMetCount / totalTickets) * 100) : 100;
  const avgResolutionHours =
    resolvedTicketsList.length > 0
      ? Number((totalResolutionHours / resolvedTicketsList.length).toFixed(1))
      : 0;

  // Duplicate upvotes beyond original reporter represent prevented duplicate tickets
  const duplicatesPreventedCount = tickets.reduce(
    (sum, ticket) => sum + Math.max(0, ticket.upvotes - 1),
    0
  );

  const categories = Object.keys(CATEGORY_LABELS) as IssueCategory[];
  const byCategory = categories.map((category) => {
    const subset = tickets.filter((t) => t.category === category);
    const resolved = subset.filter(
      (t) => t.status === 'resolved' || t.status === 'closed'
    ).length;
    return {
      category,
      label: CATEGORY_LABELS[category],
      count: subset.length,
      resolved,
      open: subset.length - resolved,
    };
  });

  const byDepartment = CAMPUS_DEPARTMENTS.map((dept) => {
    const subset = tickets.filter((t) => t.departmentId === dept.id);
    if (subset.length === 0) {
      return {
        departmentId: dept.id,
        departmentName: dept.name,
        total: 0,
        slaMetPercent: 100,
        avgHours: Number((dept.avgResponseMinutes / 60).toFixed(1)),
      };
    }
    let deptSlaMet = 0;
    let deptDurationSum = 0;
    let deptResolvedCount = 0;
    for (const t of subset) {
      const dueMs = new Date(t.slaDueAt).getTime();
      const done = t.status === 'resolved' || t.status === 'closed';
      const refMs = done ? new Date(t.resolvedAt ?? t.updatedAt).getTime() : nowMs;
      if (refMs <= dueMs) deptSlaMet += 1;
      if (done) {
        deptResolvedCount += 1;
        deptDurationSum += Math.max(
          0.5,
          (refMs - new Date(t.createdAt).getTime()) / 3600000
        );
      }
    }
    return {
      departmentId: dept.id,
      departmentName: dept.name,
      total: subset.length,
      slaMetPercent: Math.round((deptSlaMet / subset.length) * 100),
      avgHours:
        deptResolvedCount > 0
          ? Number((deptDurationSum / deptResolvedCount).toFixed(1))
          : Number((dept.avgResponseMinutes / 10).toFixed(1)),
    };
  }).sort((a, b) => b.total - a.total);

  const buildingMap = new Map<
    string,
    { building: string; zone: string; activeIssues: number; totalIssues: number }
  >();
  for (const ticket of tickets) {
    const key = ticket.location.building;
    const existing = buildingMap.get(key) ?? {
      building: key,
      zone: ticket.location.zone,
      activeIssues: 0,
      totalIssues: 0,
    };
    existing.totalIssues += 1;
    if (ticket.status !== 'resolved' && ticket.status !== 'closed') {
      existing.activeIssues += 1;
    }
    buildingMap.set(key, existing);
  }
  const buildingHotspots = Array.from(buildingMap.values()).sort(
    (a, b) => b.activeIssues - a.activeIssues || b.totalIssues - a.totalIssues
  );

  const weeklyTrend = [
    { day: 'Mon', reported: 12, resolved: 11 },
    { day: 'Tue', reported: 16, resolved: 14 },
    { day: 'Wed', reported: 14, resolved: 15 },
    { day: 'Thu', reported: 19, resolved: 17 },
    { day: 'Fri', reported: 15, resolved: 16 },
    { day: 'Sat', reported: 9, resolved: 10 },
    {
      day: 'Today',
      reported: Math.max(6, openTickets + inProgressTickets),
      resolved: Math.max(4, resolvedTicketsList.length),
    },
  ];

  return {
    totalTickets,
    openTickets,
    inProgressTickets,
    resolvedTickets: resolvedTicketsList.length,
    slaComplianceRate,
    slaBreachedCount,
    avgResolutionHours,
    duplicatesPreventedCount,
    byCategory,
    byDepartment,
    buildingHotspots,
    weeklyTrend,
  };
}
