import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSlaDeadline,
  detectDuplicateTickets,
  predictIssueRouting,
} from './routing-engine';
import { computeAnalyticsSummary } from './analytics-engine';
import { createSeedTickets } from './seed-data';

test('auto-categorizes Wi-Fi issues and routes to IT & Network Operations', () => {
  const prediction = predictIssueRouting({
    title: 'Eduroam Wi-Fi router dropping signal',
    description: 'Students cannot connect to internet access point in CS Lab 204',
    building: 'Block B - Innovation & CS Wing',
  });

  assert.equal(prediction.category, 'wifi_network');
  assert.equal(prediction.departmentId, 'dept-it');
  assert.equal(prediction.suggestedPriority, 'high');
  assert.equal(prediction.slaResolutionHours, 12);
  assert.ok(prediction.confidence >= 0.8);
});

test('escalates electrical spark safety hazard to critical 4h SLA', () => {
  const prediction = predictIssueRouting({
    title: 'Sparking wall power outlet near projector',
    description: 'Short circuit smoke smell from electrical socket in Lecture Hall 101',
  });

  assert.equal(prediction.category, 'electrical');
  assert.equal(prediction.departmentId, 'dept-elec');
  assert.equal(prediction.suggestedPriority, 'critical');
  assert.equal(prediction.slaResolutionHours, 4);
});

test('detects duplicate open tickets in same building and room while ignoring resolved tickets', () => {
  const tickets = createSeedTickets();
  const matches = detectDuplicateTickets(
    {
      title: 'Wi-Fi dropping packets in Innovation Lab',
      description: '5GHz network disconnects every few minutes in Lab 204',
      building: 'Block B - Innovation & CS Wing',
      roomOrArea: 'Lab 204',
      category: 'wifi_network',
    },
    tickets
  );

  assert.ok(matches.length >= 1);
  assert.equal(matches[0].ticket.id, 'CM-1048');
  assert.ok(matches[0].similarityScore >= 0.7);

  // Resolved mess water purifier issue should NOT be flagged as an active duplicate
  const resolvedCheck = detectDuplicateTickets(
    {
      title: 'Water purifier UV indicator red at Mess Serving Counter 2',
      description: 'Red UV lamp fault dispensing warm water',
      building: 'Central Dining & Mess Hall',
      roomOrArea: 'Serving Counter 2',
      category: 'mess_dining',
    },
    tickets
  );
  assert.equal(
    resolvedCheck.some((m) => m.ticket.id === 'CM-1044'),
    false
  );
});

test('computes SLA deadlines accurately from priority policy', () => {
  const created = '2026-12-07T10:00:00.000Z';
  const due = calculateSlaDeadline(created, 'critical');
  assert.equal(due, '2026-12-07T14:00:00.000Z');
});

test('analytics engine aggregates totals, hotspots, and SLA compliance deterministically', () => {
  const tickets = createSeedTickets();
  const summary = computeAnalyticsSummary(tickets);

  assert.equal(summary.totalTickets, tickets.length);
  assert.equal(
    summary.openTickets + summary.inProgressTickets + summary.resolvedTickets,
    tickets.length
  );
  assert.ok(summary.slaComplianceRate >= 0 && summary.slaComplianceRate <= 100);
  assert.ok(summary.buildingHotspots.length > 0);
  assert.equal(summary.byCategory.length, 6);
});

test('getSlaProgress computes bounded percentages for on-track, urgent, breached, and resolved tickets', async () => {
  const { getSlaProgress } = await import('./utils');
  const start = '2026-12-07T08:00:00.000Z';
  const due = '2026-12-07T20:00:00.000Z'; // 12h window

  // 3 hours elapsed -> 25% elapsed, on track
  const onTrack = getSlaProgress(start, due, 'in_progress', new Date('2026-12-07T11:00:00.000Z').getTime());
  assert.equal(onTrack.percentElapsed, 25);
  assert.equal(onTrack.isBreached, false);
  assert.equal(onTrack.isUrgent, false);

  // 10 hours elapsed -> ~83% elapsed, urgent
  const urgent = getSlaProgress(start, due, 'in_progress', new Date('2026-12-07T18:00:00.000Z').getTime());
  assert.equal(urgent.isUrgent, true);
  assert.equal(urgent.isBreached, false);

  // 2 hours past due -> breached
  const breached = getSlaProgress(start, due, 'in_progress', new Date('2026-12-07T22:00:00.000Z').getTime());
  assert.equal(breached.isBreached, true);
  assert.equal(breached.percentElapsed, 100);

  // Resolved -> completed
  const done = getSlaProgress(start, due, 'resolved', new Date('2026-12-07T15:00:00.000Z').getTime());
  assert.equal(done.isCompleted, true);
  assert.equal(done.isBreached, false);

  // Closed -> completed
  const closed = getSlaProgress(start, due, 'closed', new Date('2026-12-07T23:00:00.000Z').getTime());
  assert.equal(closed.isCompleted, true);
  assert.equal(closed.isBreached, false);
});

test('predictIssueRouting respects manual category and priority overrides with 100% confidence', () => {
  const overridden = predictIssueRouting({
    title: 'General request in corridor',
    description: 'Needs inspection',
    overrideCategory: 'plumbing',
    overridePriority: 'low',
  });

  assert.equal(overridden.category, 'plumbing');
  assert.equal(overridden.departmentId, 'dept-plumb');
  assert.equal(overridden.suggestedPriority, 'low');
  assert.equal(overridden.slaResolutionHours, 48);
  assert.equal(overridden.confidence, 1);
});

test('calculateSlaDeadline applies exact target hours across all four priority tiers', () => {
  const base = '2026-12-07T00:00:00.000Z';
  assert.equal(calculateSlaDeadline(base, 'critical'), '2026-12-07T04:00:00.000Z');
  assert.equal(calculateSlaDeadline(base, 'high'), '2026-12-07T12:00:00.000Z');
  assert.equal(calculateSlaDeadline(base, 'medium'), '2026-12-08T00:00:00.000Z');
  assert.equal(calculateSlaDeadline(base, 'low'), '2026-12-09T00:00:00.000Z');
});

test('detectDuplicateTickets handles empty drafts, caps at 3 sorted results, and detects keyword overlap', () => {
  const tickets = createSeedTickets();

  // Empty draft returns no matches
  const emptyMatches = detectDuplicateTickets(
    { title: '', description: '', building: '', roomOrArea: '' },
    tickets
  );
  assert.deepEqual(emptyMatches, []);

  // Broad multi-signal query returns at most 3 matches sorted descending by similarity
  const broadMatches = detectDuplicateTickets(
    {
      title: 'Wi-Fi router access point electrical projector leak',
      description: 'Network signal dropping packets power outlet water pipe leak in lab',
      building: 'Block B - Innovation & CS Wing',
      roomOrArea: 'Lab 204',
      category: 'wifi_network',
    },
    tickets
  );
  assert.ok(broadMatches.length >= 1 && broadMatches.length <= 3);
  for (let i = 1; i < broadMatches.length; i += 1) {
    assert.ok(broadMatches[i - 1].similarityScore >= broadMatches[i].similarityScore);
  }
});

test('formatSlaRemaining handles minutes-remaining urgent window and exact due-time breach boundary', async () => {
  const { formatSlaRemaining } = await import('./utils');
  const due = '2026-12-07T12:00:00.000Z';

  // 45 minutes left -> urgent minutes display
  const urgentMins = formatSlaRemaining(due, 'in_progress', new Date('2026-12-07T11:15:00.000Z').getTime());
  assert.equal(urgentMins.label, '45m left');
  assert.equal(urgentMins.isUrgent, true);
  assert.equal(urgentMins.isBreached, false);

  // Exact due timestamp -> breached (minimum 1h overdue label)
  const exactBoundary = formatSlaRemaining(due, 'open', new Date('2026-12-07T12:00:00.000Z').getTime());
  assert.equal(exactBoundary.isBreached, true);
  assert.equal(exactBoundary.isUrgent, true);
  assert.equal(exactBoundary.label, 'Overdue 1h');

  // Resolved ignores elapsed time
  const done = formatSlaRemaining(due, 'resolved', new Date('2026-12-08T12:00:00.000Z').getTime());
  assert.equal(done.label, 'Completed');
  assert.equal(done.isBreached, false);
});

