import test from 'node:test';
import assert from 'node:assert/strict';
import { computeAnalyticsSummary } from './analytics-engine';
import type { Ticket } from '../types';

function makeTicket(overrides: Partial<Ticket>): Ticket {
  return {
    id: 'CM-9001',
    title: 'Sample facility issue',
    description: 'Sample facility issue description',
    category: 'wifi_network',
    priority: 'high',
    status: 'open',
    location: {
      id: 'loc-lab-204',
      building: 'Block B - Innovation & CS Wing',
      floor: '2nd Floor',
      roomOrArea: 'Lab 204',
      zone: 'Academic',
    },
    departmentId: 'dept-it',
    departmentName: 'IT & Network Operations',
    assignedTechnician: 'Priya Nair',
    reporterId: 'usr-student-01',
    reporterName: 'Aarav Patel',
    reporterEmail: 'aarav.patel@campus.edu',
    createdAt: '2026-12-07T08:00:00.000Z',
    updatedAt: '2026-12-07T08:30:00.000Z',
    slaDueAt: '2026-12-07T20:00:00.000Z',
    upvotes: 1,
    upvotedBy: ['usr-student-01'],
    autoCategorized: true,
    routingConfidence: 0.92,
    timeline: [],
    ...overrides,
  };
}

test('computeAnalyticsSummary handles an empty ticket list gracefully', () => {
  const summary = computeAnalyticsSummary([], new Date('2026-12-07T12:00:00.000Z').getTime());

  assert.equal(summary.totalTickets, 0);
  assert.equal(summary.openTickets, 0);
  assert.equal(summary.inProgressTickets, 0);
  assert.equal(summary.resolvedTickets, 0);
  assert.equal(summary.slaComplianceRate, 100);
  assert.equal(summary.slaBreachedCount, 0);
  assert.equal(summary.avgResolutionHours, 0);
  assert.equal(summary.duplicatesPreventedCount, 0);
  assert.equal(summary.byCategory.length, 6);
  assert.equal(summary.byCategory.every((c) => c.count === 0), true);
  assert.equal(summary.buildingHotspots.length, 0);
  assert.equal(summary.byDepartment.every((d) => d.slaMetPercent === 100 && d.total === 0), true);
});

test('computeAnalyticsSummary accurately separates met vs breached SLAs for active and resolved tickets', () => {
  const nowMs = new Date('2026-12-07T14:00:00.000Z').getTime();

  const tickets: Ticket[] = [
    // Active on-track (due 20:00 > now 14:00) -> MET
    makeTicket({
      id: 'CM-1',
      status: 'open',
      createdAt: '2026-12-07T08:00:00.000Z',
      slaDueAt: '2026-12-07T20:00:00.000Z',
      upvotes: 4, // 3 duplicates prevented
    }),
    // Active breached (due 12:00 < now 14:00) -> BREACHED
    makeTicket({
      id: 'CM-2',
      status: 'in_progress',
      departmentId: 'dept-elec',
      departmentName: 'Electrical & HVAC Engineering',
      category: 'electrical',
      createdAt: '2026-12-07T08:00:00.000Z',
      slaDueAt: '2026-12-07T12:00:00.000Z',
      upvotes: 2, // 1 duplicate prevented
    }),
    // Resolved before SLA (resolved 10:00 <= due 12:00, 2.0h turnaround) -> MET
    makeTicket({
      id: 'CM-3',
      status: 'resolved',
      createdAt: '2026-12-07T08:00:00.000Z',
      resolvedAt: '2026-12-07T10:00:00.000Z',
      slaDueAt: '2026-12-07T12:00:00.000Z',
      upvotes: 1, // 0 duplicates prevented
    }),
    // Closed after SLA (resolved 13:00 > due 12:00, 5.0h turnaround) -> BREACHED
    makeTicket({
      id: 'CM-4',
      status: 'closed',
      createdAt: '2026-12-07T08:00:00.000Z',
      resolvedAt: '2026-12-07T13:00:00.000Z',
      slaDueAt: '2026-12-07T12:00:00.000Z',
      upvotes: 0, // guarded by Math.max(0, upvotes - 1)
    }),
  ];

  const summary = computeAnalyticsSummary(tickets, nowMs);

  assert.equal(summary.totalTickets, 4);
  assert.equal(summary.openTickets, 1);
  assert.equal(summary.inProgressTickets, 1);
  assert.equal(summary.resolvedTickets, 2);
  assert.equal(summary.slaBreachedCount, 2);
  assert.equal(summary.slaComplianceRate, 50); // 2 of 4 met
  assert.equal(summary.avgResolutionHours, 3.5); // (2.0 + 5.0) / 2
  assert.equal(summary.duplicatesPreventedCount, 4); // 3 + 1 + 0 + 0
});

test('computeAnalyticsSummary enforces minimum 0.5h resolution floor for immediate resolutions', () => {
  const nowMs = new Date('2026-12-07T08:10:00.000Z').getTime();
  const instantTicket = makeTicket({
    id: 'CM-FAST',
    status: 'resolved',
    createdAt: '2026-12-07T08:00:00.000Z',
    resolvedAt: '2026-12-07T08:05:00.000Z',
    slaDueAt: '2026-12-07T12:00:00.000Z',
  });

  const summary = computeAnalyticsSummary([instantTicket], nowMs);
  assert.equal(summary.avgResolutionHours, 0.5);
  assert.equal(summary.slaComplianceRate, 100);
});

test('computeAnalyticsSummary ranks building hotspots by active issues first, then total issues', () => {
  const nowMs = new Date('2026-12-07T12:00:00.000Z').getTime();
  const tickets: Ticket[] = [
    // Building A: 1 active, 3 total
    makeTicket({ id: 'A1', status: 'open', location: { id: 'loc-a1', building: 'Building A', floor: '1F', roomOrArea: '101', zone: 'Academic' } }),
    makeTicket({ id: 'A2', status: 'resolved', resolvedAt: '2026-12-07T10:00:00.000Z', location: { id: 'loc-a2', building: 'Building A', floor: '1F', roomOrArea: '102', zone: 'Academic' } }),
    makeTicket({ id: 'A3', status: 'closed', resolvedAt: '2026-12-07T11:00:00.000Z', location: { id: 'loc-a3', building: 'Building A', floor: '1F', roomOrArea: '103', zone: 'Academic' } }),
    // Building B: 2 active, 2 total (should rank #1 despite fewer total issues)
    makeTicket({ id: 'B1', status: 'routed', location: { id: 'loc-b1', building: 'Building B', floor: '2F', roomOrArea: '201', zone: 'Research Labs' } }),
    makeTicket({ id: 'B2', status: 'in_progress', location: { id: 'loc-b2', building: 'Building B', floor: '2F', roomOrArea: '202', zone: 'Research Labs' } }),
    // Building C: 1 active, 1 total (ties active with A, loses tie-breaker on totalIssues)
    makeTicket({ id: 'C1', status: 'open', location: { id: 'loc-c1', building: 'Building C', floor: '1F', roomOrArea: '301', zone: 'Residential' } }),
  ];

  const summary = computeAnalyticsSummary(tickets, nowMs);
  assert.deepEqual(
    summary.buildingHotspots.map((b) => b.building),
    ['Building B', 'Building A', 'Building C']
  );
  assert.equal(summary.buildingHotspots[0].activeIssues, 2);
  assert.equal(summary.buildingHotspots[1].totalIssues, 3);
});

test('computeAnalyticsSummary sorts departments by ticket volume descending', () => {
  const nowMs = new Date('2026-12-07T12:00:00.000Z').getTime();
  const tickets: Ticket[] = [
    makeTicket({ id: 'P1', departmentId: 'dept-plumb', category: 'plumbing' }),
    makeTicket({ id: 'P2', departmentId: 'dept-plumb', category: 'plumbing' }),
    makeTicket({ id: 'P3', departmentId: 'dept-plumb', category: 'plumbing' }),
    makeTicket({ id: 'I1', departmentId: 'dept-it', category: 'wifi_network' }),
  ];

  const summary = computeAnalyticsSummary(tickets, nowMs);
  assert.equal(summary.byDepartment[0].departmentId, 'dept-plumb');
  assert.equal(summary.byDepartment[0].total, 3);
  assert.equal(summary.byDepartment[1].departmentId, 'dept-it');
  assert.equal(summary.byDepartment[1].total, 1);
});
