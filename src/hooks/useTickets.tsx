import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import type {
  AnalyticsSummary,
  ReportIssueValues,
  RoutingPrediction,
  Ticket,
  TicketPriority,
  TicketStatus,
  User,
} from '../types';
import { CAMPUS_BUILDINGS, createSeedTickets } from '../lib/seed-data';
import { calculateSlaDeadline, predictIssueRouting } from '../lib/routing-engine';
import { computeAnalyticsSummary } from '../lib/analytics-engine';
import { isSafeImageSource, sanitizeFileName, sanitizeText } from '../lib/sanitize';
import { uploadTicketPhotoToStorage } from '../lib/photo-upload';
import { db, isFirebaseConfigured } from '../lib/firebase';
import { buildFirestoreErrorInfo, OperationType } from '../lib/firebase-errors';
import {
  applyTicketPriorityTransition,
  applyTicketStatusTransition,
  applyTicketUpvoteToggle,
  hydrateFirestoreTicket,
  loadStoredTickets,
  persistStoredTickets,
  sanitizeTimelineForFirestore,
  seedFirestoreIfEmpty,
  serializeTicketForFirestore,
  TICKET_QUERY_LIMIT,
  type TicketUpvoteOptions,
} from '../lib/ticket-storage';

export type UpvoteOptions = TicketUpvoteOptions;

/** Context contract for campus ticket state, analytics, and lifecycle actions. */
export interface TicketsContextValue {
  tickets: Ticket[];
  analytics: AnalyticsSummary;
  isLoading: boolean;
  syncError: string | null;
  createTicket: (
    values: ReportIssueValues,
    reporter: User,
    predictionOverride?: RoutingPrediction
  ) => Ticket;
  updateTicketStatus: (
    ticketId: string,
    status: TicketStatus,
    actorName: string,
    note?: string
  ) => void;
  updateTicketPriority: (ticketId: string, priority: TicketPriority, actorName: string) => void;
  upvoteTicket: (ticketId: string, userId: string, options?: UpvoteOptions) => void;
  simulateRefresh: () => void;
  resetDemoData: () => void;
}

const TicketsContext = createContext<TicketsContextValue | null>(null);

/**
 * Provides campus facility tickets, live aggregated SLA analytics, and
 * CRUD/upvote mutations synced in real time via Cloud Firestore & Firebase Storage
 * across all browsers and devices (no sign-in required), with silent local fallback.
 */
export function TicketsProvider({ children }: { children: React.ReactNode }) {
  const [tickets, setTickets] = useState<Ticket[]>(() => loadStoredTickets());
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const ticketsRef = useRef<Ticket[]>(tickets);

  useEffect(() => {
    ticketsRef.current = tickets;
  }, [tickets]);

  const persistTickets = useCallback((next: Ticket[]) => {
    persistStoredTickets(next);
  }, []);

  // Connect directly to Cloud Firestore for live cross-device sync (no Firebase Auth gate)
  useEffect(() => {
    if (!isFirebaseConfigured || !db) {
      console.info('[CampusMitra] Running with local ticket persistence fallback');
      return;
    }

    const firestoreDb = db;
    let cancelled = false;
    setIsLoading(true);
    setSyncError(null);

    console.info('[CampusMitra] Initializing live Cloud Firestore sync', {
      collection: 'tickets',
      limit: TICKET_QUERY_LIMIT,
    });

    void seedFirestoreIfEmpty(firestoreDb).catch((error) => {
      if (!cancelled) {
        const info = buildFirestoreErrorInfo(error, OperationType.WRITE, 'meta/seed', null);
        console.info('[CampusMitra] Firestore seeding skipped; local fallback active', info.path);
      }
    });

    const ticketsQuery = query(
      collection(firestoreDb, 'tickets'),
      orderBy('createdAt', 'desc'),
      limit(TICKET_QUERY_LIMIT)
    );

    const unsubscribe = onSnapshot(
      ticketsQuery,
      (snapshot) => {
        if (cancelled) return;
        const remote = snapshot.docs
          .map((d) => hydrateFirestoreTicket(d.id, d.data()))
          .filter((t): t is Ticket => t !== null);

        if (remote.length > 0) {
          setTickets(remote);
          persistTickets(remote);
        }
        setSyncError(null);
        setIsLoading(false);
      },
      (error) => {
        if (cancelled) return;
        const info = buildFirestoreErrorInfo(error, OperationType.LIST, 'tickets', null);
        console.info('[CampusMitra] Firestore live sync unavailable; using local fallback', {
          path: info.path,
        });
        setIsLoading(false);
      }
    );

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [persistTickets]);

  const createTicket = useCallback(
    (
      values: ReportIssueValues,
      reporter: User,
      predictionOverride?: RoutingPrediction
    ): Ticket => {
      const cleanTitle = sanitizeText(values.title, 140);
      const cleanDescription = sanitizeText(values.description, 2000);
      const cleanBuilding = sanitizeText(values.building, 100);
      const cleanFloor = sanitizeText(values.floor, 40);
      const cleanRoom = sanitizeText(values.roomOrArea, 80);

      const prediction =
        predictionOverride ??
        predictIssueRouting({
          title: cleanTitle,
          description: cleanDescription,
          building: cleanBuilding,
          overrideCategory: values.category,
          overridePriority: values.priority,
        });

      const nowIso = new Date().toISOString();
      const buildingMeta = CAMPUS_BUILDINGS.find((b) => b.building === cleanBuilding);
      const nextNum =
        ticketsRef.current.reduce((max, t) => {
          const parsed = Number.parseInt(t.id.replace('CM-', ''), 10);
          return Number.isNaN(parsed) ? max : Math.max(max, parsed);
        }, 1049) + 1;

      const persistedPhotos = (values.photos ?? [])
        .filter((photo) => isSafeImageSource(photo.dataUrl))
        .slice(0, 3)
        .map(({ previewUrl: _transientPreview, ...rest }) => ({
          ...rest,
          name: sanitizeFileName(rest.name),
        }));
      const photoCount = persistedPhotos.length;
      const resolvedDescription =
        cleanDescription ||
        (photoCount > 0
          ? `Visual issue report submitted with ${photoCount} photo attachment${photoCount > 1 ? 's' : ''}.`
          : cleanTitle);

      const ticketId = `CM-${nextNum}`;
      const slaDueAt = calculateSlaDeadline(nowIso, prediction.suggestedPriority);
      const diagnosticSuffix = prediction.diagnosticNote
        ? ` · ${sanitizeText(prediction.diagnosticNote, 180)}`
        : '';

      const newTicket: Ticket = {
        id: ticketId,
        title: cleanTitle,
        description: resolvedDescription,
        reportMethod: values.reportMethod,
        photos: photoCount > 0 ? persistedPhotos : undefined,
        category: prediction.category,
        priority: prediction.suggestedPriority,
        status: 'routed',
        location: {
          id: `loc-${nextNum}`,
          building: cleanBuilding,
          zone: buildingMeta?.zone ?? 'Academic',
          floor: cleanFloor,
          roomOrArea: cleanRoom,
        },
        departmentId: prediction.departmentId,
        departmentName: prediction.departmentName,
        assignedTechnician: prediction.assignedTechnician,
        reporterId: reporter.id,
        reporterName: sanitizeText(reporter.fullName, 80),
        reporterEmail: sanitizeText(reporter.email, 120),
        upvotes: 1,
        mergedCount: 0,
        upvotedBy: [reporter.id],
        autoCategorized: values.category === 'auto',
        routingConfidence: prediction.confidence,
        createdAt: nowIso,
        updatedAt: nowIso,
        slaDueAt,
        timeline: [
          {
            id: `tl-${Date.now()}`,
            timestamp: nowIso,
            actor: 'CampusMitra Router',
            action: `Auto-routed to ${prediction.departmentName} (${prediction.categoryLabel})`,
            note: sanitizeText(
              `Assigned to ${prediction.assignedTechnician} · ${prediction.slaResolutionHours}h SLA target${
                photoCount > 0 ? ` · ${photoCount} photo${photoCount > 1 ? 's' : ''} attached` : ''
              }${diagnosticSuffix}`,
              300
            ),
          },
        ],
      };

      console.info('[CampusMitra] Issue submitted & auto-routed', {
        ticketId: newTicket.id,
        title: newTicket.title,
        category: newTicket.category,
        priority: newTicket.priority,
        department: newTicket.departmentName,
        routingEngine: prediction.routingEngine ?? 'deterministic',
        reportMethod: newTicket.reportMethod,
        photoCount,
      });

      setTickets((prev) => {
        const next = [newTicket, ...prev];
        persistTickets(next);
        return next;
      });

      if (isFirebaseConfigured && db) {
        const firestoreDb = db;
        void (async () => {
          try {
            const uploadedResults = await Promise.all(
              persistedPhotos.map((photo) =>
                uploadTicketPhotoToStorage(photo, { userId: reporter.id, ticketId })
              )
            );
            const cloudPhotos = uploadedResults
              .filter((r) => r.uploadedToCloud)
              .map(({ photo }) => ({
                id: photo.id,
                name: photo.name,
                dataUrl: photo.dataUrl,
                storagePath: photo.storagePath ?? '',
                sizeLabel: photo.sizeLabel ?? '',
                addedAt: photo.addedAt,
              }));

            const firestoreDoc = serializeTicketForFirestore(newTicket, {
              useServerTimestamps: true,
              cloudPhotos,
            });

            await setDoc(doc(firestoreDb, 'tickets', ticketId), firestoreDoc);
            console.info('[CampusMitra] Ticket synced to Cloud Firestore', {
              ticketId,
              cloudPhotos: cloudPhotos.length,
            });

            if (cloudPhotos.length > 0) {
              setTickets((prev) =>
                prev.map((t) =>
                  t.id === ticketId
                    ? { ...t, photos: uploadedResults.map((r) => r.photo) }
                    : t
                )
              );
            }
          } catch (error) {
            const info = buildFirestoreErrorInfo(
              error,
              OperationType.CREATE,
              `tickets/${ticketId}`,
              null
            );
            console.info('[CampusMitra] Ticket saved locally (Firestore write fallback)', {
              path: info.path,
            });
          }
        })();
      }

      return newTicket;
    },
    [persistTickets]
  );

  const updateTicketStatus = useCallback(
    (ticketId: string, status: TicketStatus, actorName: string, note?: string) => {
      const target = ticketsRef.current.find((t) => t.id === ticketId);
      if (!target) return;

      const nowIso = new Date().toISOString();
      const { nextTickets, updatedTicket, nextTimeline } = applyTicketStatusTransition(
        ticketsRef.current,
        ticketId,
        status,
        actorName,
        note,
        nowIso
      );
      if (!updatedTicket) return;

      console.info('[CampusMitra] Ticket status updated', {
        ticketId,
        previousStatus: target.status,
        status,
        actor: actorName,
      });

      setTickets(nextTickets);
      persistTickets(nextTickets);

      if (isFirebaseConfigured && db) {
        const firestoreDb = db;
        const payload: Record<string, unknown> = {
          status,
          department: updatedTicket.departmentName,
          building: updatedTicket.location.building,
          room: updatedTicket.location.roomOrArea,
          slaDeadline: updatedTicket.slaDueAt,
          mergedCount: updatedTicket.mergedCount ?? Math.max(0, updatedTicket.upvotes - 1),
          timeline: sanitizeTimelineForFirestore(nextTimeline),
          updatedAt: serverTimestamp(),
        };
        if (updatedTicket.resolvedAt) {
          payload.resolvedAt = updatedTicket.resolvedAt;
        }
        void updateDoc(doc(firestoreDb, 'tickets', ticketId), payload).catch((error) => {
          const info = buildFirestoreErrorInfo(
            error,
            OperationType.UPDATE,
            `tickets/${ticketId}`,
            null
          );
          console.info('[CampusMitra] Status updated locally (Firestore write fallback)', {
            path: info.path,
          });
        });
      }
    },
    [persistTickets]
  );

  const updateTicketPriority = useCallback(
    (ticketId: string, priority: TicketPriority, actorName: string) => {
      const target = ticketsRef.current.find((t) => t.id === ticketId);
      if (!target) return;

      const { nextTickets, updatedTicket, nextSlaDueAt, nextTimeline } =
        applyTicketPriorityTransition(ticketsRef.current, ticketId, priority, actorName);
      if (!updatedTicket) return;

      console.info('[CampusMitra] Ticket priority updated', {
        ticketId,
        previousPriority: target.priority,
        priority,
        actor: actorName,
      });

      setTickets(nextTickets);
      persistTickets(nextTickets);

      if (isFirebaseConfigured && db) {
        const firestoreDb = db;
        void updateDoc(doc(firestoreDb, 'tickets', ticketId), {
          priority,
          department: updatedTicket.departmentName,
          building: updatedTicket.location.building,
          room: updatedTicket.location.roomOrArea,
          slaDueAt: nextSlaDueAt,
          slaDeadline: nextSlaDueAt,
          mergedCount: updatedTicket.mergedCount ?? Math.max(0, updatedTicket.upvotes - 1),
          timeline: sanitizeTimelineForFirestore(nextTimeline),
          updatedAt: serverTimestamp(),
        }).catch((error) => {
          const info = buildFirestoreErrorInfo(
            error,
            OperationType.UPDATE,
            `tickets/${ticketId}`,
            null
          );
          console.info('[CampusMitra] Priority updated locally (Firestore write fallback)', {
            path: info.path,
          });
        });
      }
    },
    [persistTickets]
  );

  const upvoteTicket = useCallback(
    (ticketId: string, userId: string, options?: UpvoteOptions) => {
      const { nextTickets, updatedTicket, nextUpvotes, nextMergedCount, nextUpvotedBy } =
        applyTicketUpvoteToggle(ticketsRef.current, ticketId, userId, options);
      if (!updatedTicket) return;

      console.info(
        options?.isDuplicateMerge
          ? '[CampusMitra] Duplicate report merged via upvote'
          : '[CampusMitra] Ticket upvote updated',
        {
          ticketId,
          userId,
          upvotes: nextUpvotes,
          mergedCount: nextMergedCount,
        }
      );

      setTickets(nextTickets);
      persistTickets(nextTickets);

      if (isFirebaseConfigured && db) {
        const firestoreDb = db;
        void updateDoc(doc(firestoreDb, 'tickets', ticketId), {
          upvotes: nextUpvotes,
          mergedCount: nextMergedCount,
          upvotedBy: nextUpvotedBy,
          department: updatedTicket.departmentName,
          building: updatedTicket.location.building,
          room: updatedTicket.location.roomOrArea,
          slaDeadline: updatedTicket.slaDueAt,
          updatedAt: serverTimestamp(),
        }).catch((error) => {
          const info = buildFirestoreErrorInfo(
            error,
            OperationType.UPDATE,
            `tickets/${ticketId}`,
            null
          );
          console.info('[CampusMitra] Upvote saved locally (Firestore write fallback)', {
            path: info.path,
          });
        });
      }
    },
    [persistTickets]
  );

  const simulateRefresh = useCallback(() => {
    setIsLoading(true);
    window.setTimeout(() => {
      setIsLoading(false);
    }, 550);
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = createSeedTickets();
    setTickets(fresh);
    persistTickets(fresh);
    console.info('[CampusMitra] Local demo ticket dataset refreshed', { count: fresh.length });
  }, [persistTickets]);

  const analytics = useMemo(() => computeAnalyticsSummary(tickets), [tickets]);

  const contextValue = useMemo<TicketsContextValue>(
    () => ({
      tickets,
      analytics,
      isLoading,
      syncError,
      createTicket,
      updateTicketStatus,
      updateTicketPriority,
      upvoteTicket,
      simulateRefresh,
      resetDemoData,
    }),
    [
      tickets,
      analytics,
      isLoading,
      syncError,
      createTicket,
      updateTicketStatus,
      updateTicketPriority,
      upvoteTicket,
      simulateRefresh,
      resetDemoData,
    ]
  );

  return <TicketsContext.Provider value={contextValue}>{children}</TicketsContext.Provider>;
}

/**
 * Returns the active campus tickets context, including live analytics and mutation handlers.
 */
export function useTickets(): TicketsContextValue {
  const ctx = useContext(TicketsContext);
  if (!ctx) {
    throw new Error('useTickets must be used within TicketsProvider');
  }
  return ctx;
}
