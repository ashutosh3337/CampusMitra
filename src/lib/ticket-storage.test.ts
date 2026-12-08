import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyTicketPriorityTransition,
  applyTicketStatusTransition,
  applyTicketUpvoteToggle,
  hydrateFirestoreTicket,
  loadStoredTickets,
  persistStoredTickets,
  sanitizeTimelineForFirestore,
  serializeTicketForFirestore,
  TICKETS_STORAGE_KEY,
} from './ticket-storage';
import { createSeedTickets } from './seed-data';
import type { Ticket } from '../types';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    rawMap: map,
  };
}

function makeSampleTicket(overrides: Partial<Ticket> = {}): Ticket {
  const createdAt = overrides.createdAt ?? '2026-10-01T09:00:00.000Z';
  return {
    id: 'CM-8001',
    title: 'Projector HDMI port damaged in Lecture Hall 105',
    description: 'HDMI cable connector is bent and drops video signal intermittently.',
    reportMethod: 'text',
    category: 'electrical',
    priority: 'medium',
    status: 'routed',
    location: {
      id: 'loc-8001',
      building: 'Block A - Lecture Complex',
      zone: 'Academic',
      floor: '1st Floor',
      roomOrArea: 'Lecture Hall 105',
    },
    departmentId: 'dept-elec',
    departmentName: 'Electrical & HVAC Engineering',
    assignedTechnician: 'Deepak Verma (Electrical Lead)',
    reporterId: 'usr-student-101',
    reporterName: 'Aarav Patel',
    reporterEmail: 'aarav.patel@campus.edu',
    upvotes: 1,
    mergedCount: 0,
    upvotedBy: ['usr-student-101'],
    autoCategorized: true,
    routingConfidence: 0.93,
    createdAt,
    updatedAt: createdAt,
    slaDueAt: '2026-10-02T09:00:00.000Z',
    timeline: [
      {
        id: 'tl-init',
        timestamp: createdAt,
        actor: 'CampusMitra Router',
        action: 'Auto-routed to Electrical & HVAC Engineering',
      },
    ],
    ...overrides,
  };
}

describe('ticket-storage persistence, serialization, and state transitions', () => {
  describe('1. Local Fallback Persistence', () => {
    it('persists and hydrates tickets from local storage while filtering unsafe image URIs', () => {
      const storage = createMemoryStorage();
      const validPng =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

      const ticketWithMixedPhotos = makeSampleTicket({
        upvotes: 4,
        mergedCount: undefined,
        photos: [
          {
            id: 'p-safe',
            name: 'hdmi.png',
            dataUrl: validPng,
            addedAt: '2026-10-01T09:00:00.000Z',
          },
          {
            id: 'p-evil',
            name: 'xss.svg',
            dataUrl: 'javascript:alert(1)',
            addedAt: '2026-10-01T09:00:00.000Z',
          },
        ],
      });

      persistStoredTickets([ticketWithMixedPhotos], storage);
      assert.ok(storage.rawMap.has(TICKETS_STORAGE_KEY));

      const hydrated = loadStoredTickets(storage);
      assert.equal(hydrated.length, 1);
      assert.equal(hydrated[0].id, 'CM-8001');
      assert.equal(hydrated[0].mergedCount, 3);
      assert.equal(hydrated[0].photos?.length, 1);
      assert.equal(hydrated[0].photos?.[0].id, 'p-safe');
    });

    it('falls back cleanly to deterministic seed tickets when storage is empty, null, or corrupted', () => {
      const emptyStorage = createMemoryStorage();
      const seedCount = createSeedTickets().length;

      assert.equal(loadStoredTickets(emptyStorage).length, seedCount);
      assert.equal(loadStoredTickets(null).length, seedCount);

      emptyStorage.setItem(TICKETS_STORAGE_KEY, '{not-valid-json');
      assert.equal(loadStoredTickets(emptyStorage).length, seedCount);
    });
  });

  describe('2. Firestore Serialization & Hydration', () => {
    it('serializes normalized schema fields matching hardened firestore.rules and hydrates safely', () => {
      const ticket = makeSampleTicket({
        title: '<script>x</script>Water leak near sink',
        upvotes: 5,
        mergedCount: 4,
      });

      const payload = serializeTicketForFirestore(ticket);
      assert.equal(payload.id, 'CM-8001');
      assert.equal(payload.department, ticket.departmentName);
      assert.equal(payload.building, ticket.location.building);
      assert.equal(payload.room, ticket.location.roomOrArea);
      assert.equal(payload.slaDeadline, ticket.slaDueAt);
      assert.equal(payload.upvotes, 5);
      assert.equal(payload.mergedCount, 4);
      assert.equal(String(payload.title).includes('<script>'), false);

      const timeline = sanitizeTimelineForFirestore([
        {
          id: 'tl-1',
          timestamp: '2026-10-01T10:00:00.000Z',
          actor: '<b>Tech</b>',
          action: 'Checked panel',
          note: undefined,
        },
      ]);
      assert.equal('note' in timeline[0], false);
      assert.equal(timeline[0].actor, 'Tech');

      const hydrated = hydrateFirestoreTicket('CM-8001', {
        ...payload,
        createdAt: ticket.createdAt,
        updatedAt: ticket.updatedAt,
      });
      assert.ok(hydrated);
      assert.equal(hydrated.id, 'CM-8001');
      assert.equal(hydrated.mergedCount, 4);
      assert.equal(hydrated.slaDueAt, ticket.slaDueAt);

      // Malformed documents are safely ignored
      assert.equal(hydrateFirestoreTicket('CM-bad', { title: 123 }), null);
    });
  });

  describe('3. Duplicate Merge & Upvote Count Transitions', () => {
    it('increments upvotes and mergedCount on duplicate merge and avoids double-counting', () => {
      const initial = [makeSampleTicket({ upvotes: 2, mergedCount: 1, upvotedBy: ['usr-student-101'] })];

      const merged = applyTicketUpvoteToggle(initial, 'CM-8001', 'usr-student-202', {
        isDuplicateMerge: true,
      });
      assert.ok(merged.updatedTicket);
      assert.equal(merged.nextUpvotes, 3);
      assert.equal(merged.nextMergedCount, 2);
      assert.deepEqual(merged.nextUpvotedBy, ['usr-student-101', 'usr-student-202']);

      // Standard upvote toggle removes the user's vote without dropping upvotes below 1
      const toggledOff = applyTicketUpvoteToggle(merged.nextTickets, 'CM-8001', 'usr-student-202');
      assert.equal(toggledOff.nextUpvotes, 2);
      assert.equal(toggledOff.nextMergedCount, 1);
      assert.deepEqual(toggledOff.nextUpvotedBy, ['usr-student-101']);

      // Clamps upvotes and mergedCount safely at 500
      const maxed = applyTicketUpvoteToggle(
        [makeSampleTicket({ upvotes: 500, mergedCount: 500, upvotedBy: ['usr-student-101'] })],
        'CM-8001',
        'usr-student-999',
        { isDuplicateMerge: true }
      );
      assert.equal(maxed.nextUpvotes, 500);
      assert.equal(maxed.nextMergedCount, 500);
    });
  });

  describe('4. Status & Priority State Transitions', () => {
    it('updates status, records resolvedAt on completion, clears it on reopen, and appends sanitized timeline', () => {
      const initial = [makeSampleTicket()];

      const resolved = applyTicketStatusTransition(
        initial,
        'CM-8001',
        'resolved',
        'Deepak Verma',
        '<i>Replaced</i> HDMI wall coupler',
        '2026-10-01T12:30:00.000Z'
      );
      assert.ok(resolved.updatedTicket);
      assert.equal(resolved.updatedTicket.status, 'resolved');
      assert.equal(resolved.updatedTicket.resolvedAt, '2026-10-01T12:30:00.000Z');
      assert.equal(resolved.nextTimeline.length, 2);
      assert.equal(resolved.nextTimeline[1].note, 'Replaced HDMI wall coupler');

      // Reopening clears resolvedAt cleanly
      const reopened = applyTicketStatusTransition(
        resolved.nextTickets,
        'CM-8001',
        'in_progress',
        'Meera Deshmukh',
        undefined,
        '2026-10-01T13:00:00.000Z'
      );
      assert.equal(reopened.updatedTicket?.status, 'in_progress');
      assert.equal(reopened.updatedTicket?.resolvedAt, undefined);
    });

    it('recalculates exact SLA deadline when priority changes and ignores unknown ticket IDs', () => {
      const initial = [makeSampleTicket({ createdAt: '2026-10-01T09:00:00.000Z', priority: 'medium' })];

      const escalated = applyTicketPriorityTransition(
        initial,
        'CM-8001',
        'critical',
        'Meera Deshmukh',
        '2026-10-01T09:15:00.000Z'
      );
      assert.ok(escalated.updatedTicket);
      assert.equal(escalated.updatedTicket.priority, 'critical');
      assert.equal(escalated.nextSlaDueAt, '2026-10-01T13:00:00.000Z'); // +4h
      assert.equal(escalated.nextTimeline.length, 2);

      const missing = applyTicketPriorityTransition(initial, 'CM-UNKNOWN', 'high', 'Admin');
      assert.equal(missing.updatedTicket, null);
      assert.equal(missing.nextTickets, initial);
    });
  });
});
