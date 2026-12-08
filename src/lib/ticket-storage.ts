import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  Timestamp,
  writeBatch,
  type DocumentData,
  type Firestore,
} from 'firebase/firestore';
import type {
  Ticket,
  TicketPhoto,
  TicketPriority,
  TicketStatus,
  TicketTimelineEntry,
} from '../types';
import { createSeedTickets } from './seed-data';
import { calculateSlaDeadline } from './routing-engine';
import { isSafeImageSource, sanitizeText } from './sanitize';

/** Browser `localStorage` key used for offline/local ticket persistence fallback. */
export const TICKETS_STORAGE_KEY = 'campusmitra-tickets-v1';

/** Bounded Firestore query size matching `firestore.rules` list limits. */
export const TICKET_QUERY_LIMIT = 50;

export interface TicketUpvoteOptions {
  isDuplicateMerge?: boolean;
}

/**
 * Hydrates persisted tickets from `localStorage` (or an injected storage adapter),
 * filtering out malformed records and unsafe photo URLs before falling back to seed data.
 */
export function loadStoredTickets(
  storage?: Pick<Storage, 'getItem'> | null
): Ticket[] {
  const targetStorage =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
      ? window.localStorage
      : null;

  if (!targetStorage) return createSeedTickets();

  try {
    const raw = targetStorage.getItem(TICKETS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Ticket[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((ticket) => ({
          ...ticket,
          mergedCount:
            typeof ticket.mergedCount === 'number'
              ? Math.max(0, Math.floor(ticket.mergedCount))
              : Math.max(0, (ticket.upvotes ?? 1) - 1),
          photos: ticket.photos?.filter((photo) => isSafeImageSource(photo.dataUrl)),
        }));
      }
    }
  } catch {
    // Fallback cleanly to deterministic seed tickets
  }
  return createSeedTickets();
}

/**
 * Persists campus tickets to `localStorage` (or an injected storage adapter),
 * silently ignoring quota or privacy-mode storage errors.
 */
export function persistStoredTickets(
  tickets: Ticket[],
  storage?: Pick<Storage, 'setItem'> | null
): void {
  const targetStorage =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
      ? window.localStorage
      : null;

  if (!targetStorage) return;
  try {
    targetStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(tickets));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function timestampToIso(value: unknown, fallbackIso: string): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string' && value.trim()) return value;
  return fallbackIso;
}

/**
 * Hydrates a raw Cloud Firestore document into a validated {@link Ticket},
 * filtering out unsafe photo URIs and normalizing legacy or alias fields.
 */
export function hydrateFirestoreTicket(id: string, data: DocumentData): Ticket | null {
  if (!data || typeof data.title !== 'string' || !data.location) {
    return null;
  }
  const nowIso = new Date().toISOString();
  const createdAt = timestampToIso(data.createdAt, nowIso);
  const updatedAt = timestampToIso(data.updatedAt, createdAt);

  const rawPhotos = Array.isArray(data.photos) ? (data.photos as TicketPhoto[]) : [];
  const safePhotos = rawPhotos
    .filter((p) => p && typeof p.dataUrl === 'string' && isSafeImageSource(p.dataUrl))
    .slice(0, 3);

  const rawTimeline = Array.isArray(data.timeline)
    ? (data.timeline as TicketTimelineEntry[])
    : [];

  const upvotes = typeof data.upvotes === 'number' ? Math.max(0, Math.floor(data.upvotes)) : 1;
  const mergedCount =
    typeof data.mergedCount === 'number'
      ? Math.max(0, Math.floor(data.mergedCount))
      : Math.max(0, upvotes - 1);
  const slaDueAt =
    typeof data.slaDueAt === 'string'
      ? data.slaDueAt
      : typeof data.slaDeadline === 'string'
      ? data.slaDeadline
      : calculateSlaDeadline(createdAt, data.priority);

  return {
    id: typeof data.id === 'string' ? data.id : id,
    title: data.title,
    description: typeof data.description === 'string' ? data.description : data.title,
    reportMethod: data.reportMethod === 'photo' ? 'photo' : 'text',
    photos: safePhotos.length > 0 ? safePhotos : undefined,
    category: data.category,
    priority: data.priority,
    status: data.status,
    location: data.location,
    departmentId: data.departmentId,
    departmentName:
      typeof data.departmentName === 'string'
        ? data.departmentName
        : typeof data.department === 'string'
        ? data.department
        : 'IT & Network Operations',
    assignedTechnician: data.assignedTechnician,
    reporterId: data.reporterId,
    reporterName: data.reporterName,
    reporterEmail: typeof data.reporterEmail === 'string' ? data.reporterEmail : '',
    upvotes,
    mergedCount,
    upvotedBy:
      Array.isArray(data.upvotedBy) && data.upvotedBy.length > 0
        ? data.upvotedBy
        : [data.reporterId],
    autoCategorized: Boolean(data.autoCategorized),
    routingConfidence: typeof data.routingConfidence === 'number' ? data.routingConfidence : 0.9,
    createdAt,
    updatedAt,
    slaDueAt,
    resolvedAt: typeof data.resolvedAt === 'string' ? data.resolvedAt : undefined,
    timeline: rawTimeline,
  };
}

/**
 * Sanitizes and bounds ticket timeline entries before Firestore writes, stripping undefined keys.
 */
export function sanitizeTimelineForFirestore(
  entries: TicketTimelineEntry[]
): Array<Record<string, string>> {
  return entries.slice(-50).map((entry) => {
    const clean: Record<string, string> = {
      id: entry.id,
      timestamp: entry.timestamp,
      actor: sanitizeText(entry.actor, 80),
      action: sanitizeText(entry.action, 160),
    };
    if (entry.note) {
      clean.note = sanitizeText(entry.note, 300);
    }
    return clean;
  });
}

/**
 * Serializes a {@link Ticket} into a strict `firestore.rules`-compliant document payload,
 * including normalized top-level schema fields (`department`, `building`, `room`, `slaDeadline`, `mergedCount`).
 */
export function serializeTicketForFirestore(
  ticket: Ticket,
  options?: {
    useServerTimestamps?: boolean;
    cloudPhotos?: Array<Record<string, string>>;
  }
): Record<string, unknown> {
  const upvotedBy =
    ticket.upvotedBy.length > 0 ? ticket.upvotedBy.slice(0, 200) : [ticket.reporterId];
  const upvotes = Math.max(0, Math.min(500, Math.floor(ticket.upvotes)));
  const mergedCount =
    typeof ticket.mergedCount === 'number'
      ? Math.max(0, Math.min(500, Math.floor(ticket.mergedCount)))
      : Math.max(0, upvotes - 1);

  const payload: Record<string, unknown> = {
    id: ticket.id,
    title: sanitizeText(ticket.title, 140),
    description: sanitizeText(ticket.description, 2000),
    reportMethod: ticket.reportMethod ?? 'text',
    category: ticket.category,
    department: ticket.departmentName,
    priority: ticket.priority,
    status: ticket.status,
    building: sanitizeText(ticket.location.building, 100),
    room: sanitizeText(ticket.location.roomOrArea, 80),
    location: ticket.location,
    departmentId: ticket.departmentId,
    departmentName: ticket.departmentName,
    assignedTechnician: ticket.assignedTechnician,
    reporterId: ticket.reporterId,
    reporterName: sanitizeText(ticket.reporterName, 80),
    upvotes,
    mergedCount,
    upvotedBy,
    autoCategorized: ticket.autoCategorized,
    routingConfidence: ticket.routingConfidence,
    slaDueAt: ticket.slaDueAt,
    slaDeadline: ticket.slaDueAt,
    createdAt: options?.useServerTimestamps
      ? serverTimestamp()
      : Timestamp.fromDate(new Date(ticket.createdAt)),
    updatedAt: options?.useServerTimestamps
      ? serverTimestamp()
      : Timestamp.fromDate(new Date(ticket.updatedAt)),
    timeline: sanitizeTimelineForFirestore(ticket.timeline),
  };

  if (ticket.resolvedAt) {
    payload.resolvedAt = ticket.resolvedAt;
  }
  if (options?.cloudPhotos && options.cloudPhotos.length > 0) {
    payload.photos = options.cloudPhotos;
  }

  return payload;
}

/**
 * Idempotently seeds Cloud Firestore with realistic campus tickets, SLA timers,
 * and duplicate clusters if the `tickets` collection is empty on initial load.
 */
export async function seedFirestoreIfEmpty(firestoreDb: Firestore): Promise<void> {
  const existingSnap = await getDocs(query(collection(firestoreDb, 'tickets'), limit(1)));
  if (!existingSnap.empty) {
    console.info('[CampusMitra] Cloud Firestore connected with live campus tickets');
    return;
  }

  const seedMetaRef = doc(firestoreDb, 'meta', 'seed');
  const seedMetaSnap = await getDoc(seedMetaRef);
  if (seedMetaSnap.exists()) {
    console.info('[CampusMitra] Cloud Firestore connected (seed sentinel already present)');
    return;
  }

  const seedTickets = createSeedTickets();
  const batch = writeBatch(firestoreDb);
  for (const ticket of seedTickets) {
    batch.set(doc(firestoreDb, 'tickets', ticket.id), serializeTicketForFirestore(ticket));
  }
  batch.set(seedMetaRef, {
    seeded: true,
    version: 1,
    count: seedTickets.length,
    seededAt: serverTimestamp(),
  });
  await batch.commit();

  console.info('[CampusMitra] Seeded Cloud Firestore with initial campus dataset', {
    count: seedTickets.length,
    ticketIds: seedTickets.map((t) => t.id),
  });
}

/**
 * Pure state transition for updating a ticket's operational status,
 * setting or clearing `resolvedAt` and appending a sanitized timeline audit record.
 */
export function applyTicketStatusTransition(
  tickets: Ticket[],
  ticketId: string,
  status: TicketStatus,
  actorName: string,
  note?: string,
  nowIso: string = new Date().toISOString()
): {
  nextTickets: Ticket[];
  updatedTicket: Ticket | null;
  nextTimeline: TicketTimelineEntry[];
} {
  const target = tickets.find((t) => t.id === ticketId);
  if (!target) {
    return { nextTickets: tickets, updatedTicket: null, nextTimeline: [] };
  }

  const isCompleted = status === 'resolved' || status === 'closed';
  const nextTimeline: TicketTimelineEntry[] = [
    ...target.timeline,
    {
      id: `tl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowIso,
      actor: sanitizeText(actorName, 80),
      action: `Status changed to ${status.replace('_', ' ')}`,
      note: note ? sanitizeText(note, 300) : undefined,
    },
  ];

  const updatedTicket: Ticket = {
    ...target,
    status,
    updatedAt: nowIso,
    resolvedAt: isCompleted ? nowIso : undefined,
    timeline: nextTimeline,
  };

  return {
    nextTickets: tickets.map((ticket) => (ticket.id === ticketId ? updatedTicket : ticket)),
    updatedTicket,
    nextTimeline,
  };
}

/**
 * Pure state transition for adjusting a ticket's priority tier and recalculating its SLA deadline.
 */
export function applyTicketPriorityTransition(
  tickets: Ticket[],
  ticketId: string,
  priority: TicketPriority,
  actorName: string,
  nowIso: string = new Date().toISOString()
): {
  nextTickets: Ticket[];
  updatedTicket: Ticket | null;
  nextSlaDueAt: string;
  nextTimeline: TicketTimelineEntry[];
} {
  const target = tickets.find((t) => t.id === ticketId);
  if (!target) {
    return { nextTickets: tickets, updatedTicket: null, nextSlaDueAt: '', nextTimeline: [] };
  }

  const nextSlaDueAt = calculateSlaDeadline(target.createdAt, priority);
  const nextTimeline: TicketTimelineEntry[] = [
    ...target.timeline,
    {
      id: `tl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowIso,
      actor: sanitizeText(actorName, 80),
      action: `Priority adjusted to ${priority}`,
    },
  ];

  const updatedTicket: Ticket = {
    ...target,
    priority,
    updatedAt: nowIso,
    slaDueAt: nextSlaDueAt,
    timeline: nextTimeline,
  };

  return {
    nextTickets: tickets.map((ticket) => (ticket.id === ticketId ? updatedTicket : ticket)),
    updatedTicket,
    nextSlaDueAt,
    nextTimeline,
  };
}

/**
 * Pure state transition for toggling a student endorsement or merging a duplicate report,
 * maintaining non-negative integer bounds (`0..500`) on `upvotes` and `mergedCount`.
 */
export function applyTicketUpvoteToggle(
  tickets: Ticket[],
  ticketId: string,
  userId: string,
  options?: TicketUpvoteOptions
): {
  nextTickets: Ticket[];
  updatedTicket: Ticket | null;
  nextUpvotes: number;
  nextMergedCount: number;
  nextUpvotedBy: string[];
} {
  const target = tickets.find((t) => t.id === ticketId);
  if (!target) {
    return {
      nextTickets: tickets,
      updatedTicket: null,
      nextUpvotes: 0,
      nextMergedCount: 0,
      nextUpvotedBy: [],
    };
  }

  const alreadyVoted = target.upvotedBy.includes(userId);
  const nextUpvotes = Math.min(
    500,
    alreadyVoted ? Math.max(1, target.upvotes - 1) : target.upvotes + 1
  );
  const filteredVoters = alreadyVoted
    ? target.upvotedBy.filter((id) => id !== userId)
    : [...target.upvotedBy, userId].slice(0, 200);
  const nextUpvotedBy = filteredVoters.length > 0 ? filteredVoters : [target.reporterId];

  const baselineMerged = target.mergedCount ?? Math.max(0, target.upvotes - 1);
  const nextMergedCount = Math.max(
    0,
    Math.min(
      500,
      options?.isDuplicateMerge
        ? baselineMerged + (alreadyVoted ? 0 : 1)
        : Math.max(0, nextUpvotes - 1)
    )
  );

  const updatedTicket: Ticket = {
    ...target,
    upvotes: nextUpvotes,
    mergedCount: nextMergedCount,
    upvotedBy: nextUpvotedBy,
  };

  return {
    nextTickets: tickets.map((ticket) => (ticket.id === ticketId ? updatedTicket : ticket)),
    updatedTicket,
    nextUpvotes,
    nextMergedCount,
    nextUpvotedBy,
  };
}
