import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CATEGORY_LABELS,
  cn,
  formatRelativeTime,
  formatSlaRemaining,
  getInitials,
  getSlaProgress,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from './utils.ts';

describe('utils pure helpers and label maps', () => {
  it('merges conditional Tailwind class names cleanly via cn', () => {
    assert.equal(cn('px-2 py-1', false && 'hidden', 'px-4'), 'py-1 px-4');
    assert.equal(cn(undefined, null, 'text-sm'), 'text-sm');
    assert.equal(cn(), '');
  });

  it('exposes complete human-readable label maps for categories, statuses, and priorities', () => {
    assert.equal(Object.keys(CATEGORY_LABELS).length, 6);
    assert.equal(CATEGORY_LABELS.wifi_network, 'Wi-Fi & Network');
    assert.equal(CATEGORY_LABELS.lab_equipment, 'Lab Equipment');

    assert.equal(Object.keys(STATUS_LABELS).length, 5);
    assert.equal(STATUS_LABELS.routed, 'Auto-Routed');
    assert.equal(STATUS_LABELS.in_progress, 'In Progress');

    assert.equal(Object.keys(PRIORITY_LABELS).length, 4);
    assert.equal(PRIORITY_LABELS.critical, 'Critical');
    assert.equal(PRIORITY_LABELS.low, 'Low');
  });

  it('formats relative timestamps across seconds, minutes, hours, days, and future edge cases', () => {
    const now = Date.parse('2026-12-07T12:00:00.000Z');
    assert.equal(formatRelativeTime('2026-12-07T12:00:00.000Z', now), 'Just now');
    assert.equal(formatRelativeTime('2026-12-07T12:05:00.000Z', now), 'Just now');
    assert.equal(formatRelativeTime('2026-12-07T11:46:00.000Z', now), '14m ago');
    assert.equal(formatRelativeTime('2026-12-07T09:30:00.000Z', now), '2h ago');
    assert.equal(formatRelativeTime('2026-12-05T12:00:00.000Z', now), '2d ago');
  });

  it('formats SLA remaining and overdue states across boundary conditions', () => {
    const due = '2026-12-07T12:00:00.000Z';

    assert.deepEqual(formatSlaRemaining(due, 'resolved', Date.parse('2026-12-07T15:00:00.000Z')), {
      label: 'Completed',
      isBreached: false,
      isUrgent: false,
    });
    assert.deepEqual(formatSlaRemaining(due, 'closed', Date.parse('2026-12-07T15:00:00.000Z')), {
      label: 'Completed',
      isBreached: false,
      isUrgent: false,
    });

    // Exact due boundary -> breached with minimum 1h overdue label
    assert.deepEqual(formatSlaRemaining(due, 'open', Date.parse('2026-12-07T12:00:00.000Z')), {
      label: 'Overdue 1h',
      isBreached: true,
      isUrgent: true,
    });

    // 3 hours remaining -> urgent boundary (<= 3h)
    assert.deepEqual(formatSlaRemaining(due, 'routed', Date.parse('2026-12-07T09:00:00.000Z')), {
      label: '3h left',
      isBreached: false,
      isUrgent: true,
    });

    // 5.5 hours remaining -> non-urgent
    assert.deepEqual(formatSlaRemaining(due, 'routed', Date.parse('2026-12-07T06:30:00.000Z')), {
      label: '5.5h left',
      isBreached: false,
      isUrgent: false,
    });
  });

  it('computes bounded SLA progress percentages including 6% minimum bar and 75% urgency threshold', () => {
    const created = '2026-12-07T00:00:00.000Z';
    const due = '2026-12-07T10:00:00.000Z';

    // Immediately after creation -> minimum 6% elapsed bar
    const fresh = getSlaProgress(created, due, 'open', Date.parse('2026-12-07T00:00:00.000Z'));
    assert.equal(fresh.percentElapsed, 6);
    assert.equal(fresh.percentRemaining, 100);
    assert.equal(fresh.isUrgent, false);
    assert.equal(fresh.isCompleted, false);

    // 75% elapsed -> urgent even though >3h left on long windows? Wait: 2.5h left is also <=3h
    const at75 = getSlaProgress(created, due, 'in_progress', Date.parse('2026-12-07T07:30:00.000Z'));
    assert.equal(at75.percentElapsed, 75);
    assert.equal(at75.percentRemaining, 25);
    assert.equal(at75.isUrgent, true);

    // Zero-length or inverted window clamps totalWindow to 60s safely
    const inverted = getSlaProgress(due, created, 'open', Date.parse('2026-12-07T12:00:00.000Z'));
    assert.equal(inverted.percentElapsed, 100);
    assert.equal(inverted.isBreached, true);
  });

  it('extracts initials cleanly for empty, single-word, and multi-word names', () => {
    assert.equal(getInitials(''), 'CM');
    assert.equal(getInitials('   '), 'CM');
    assert.equal(getInitials('Aarav'), 'AA');
    assert.equal(getInitials('Aarav Patel'), 'AP');
    assert.equal(getInitials('Dr. Kavita Iyer'), 'DI');
  });
});
