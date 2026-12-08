import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateSlaDeadline,
  detectDuplicateTickets,
  predictIssueRouting,
  predictIssueRoutingWithAI,
  type GeminiRoutingClient,
} from './routing-engine';
import { computeAnalyticsSummary } from './analytics-engine';
import {
  buildPhotoStoragePath,
  MAX_PHOTO_SIZE_BYTES,
  MAX_PHOTOS_PER_TICKET,
  validatePhotoBatch,
  validatePhotoFile,
} from './photo-upload';
import { isSafeImageSource, sanitizeFileName, sanitizeText } from './sanitize';
import {
  canAccessRoute,
  canManageTicketStatus,
  canReportIssue,
  getVisibleTicketsForUser,
  MOBILE_NAV_BY_ROLE,
  SIDEBAR_NAV_BY_ROLE,
} from './rbac';
import { createSeedTickets, DEMO_USERS } from './seed-data';
import { formatSlaRemaining, getSlaProgress } from './utils';
import type { IssueCategory, Ticket } from '../types';

const SAMPLE_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function makeWorkflowTicket(overrides: Partial<Ticket> = {}): Ticket {
  const createdAt = overrides.createdAt ?? '2026-09-15T10:00:00.000Z';
  const priority = overrides.priority ?? 'high';
  return {
    id: 'CM-9001',
    title: 'Wi-Fi access point dropping packets in Innovation Lab',
    description: 'Eduroam disconnects every few minutes across east row workstations.',
    category: 'wifi_network',
    priority,
    status: 'routed',
    location: {
      id: 'loc-9001',
      building: 'Block B - Innovation & CS Wing',
      zone: 'Research Labs',
      floor: '2nd Floor',
      roomOrArea: 'Lab 204',
    },
    departmentId: 'dept-it',
    departmentName: 'IT & Network Operations',
    assignedTechnician: 'Arjun Menon (Network Eng.)',
    reporterId: DEMO_USERS.student.id,
    reporterName: DEMO_USERS.student.fullName,
    reporterEmail: DEMO_USERS.student.email,
    upvotes: 1,
    mergedCount: 0,
    upvotedBy: [DEMO_USERS.student.id],
    autoCategorized: true,
    routingConfidence: 0.94,
    createdAt,
    updatedAt: createdAt,
    slaDueAt: calculateSlaDeadline(createdAt, priority),
    timeline: [
      {
        id: 'tl-9001',
        timestamp: createdAt,
        actor: 'CampusMitra Router',
        action: 'Auto-routed to IT & Network Operations',
      },
    ],
    ...overrides,
  };
}

describe('CampusMitra End-to-End Workflow & Edge Cases', () => {
  describe('1. XSS, HTML & Control-Character Input Sanitization', () => {
    it('strips HTML tags, script payloads, and ASCII control characters from issue fields', () => {
      const maliciousTitle = '<script>alert("xss")</script>Broken AC\u0000 in <b>Hall 105</b>\u001F';
      const cleanedTitle = sanitizeText(maliciousTitle, 140);
      assert.equal(cleanedTitle.includes('<script>'), false);
      assert.equal(cleanedTitle.includes('<b>'), false);
      assert.equal(cleanedTitle.includes('\u0000'), false);
      assert.equal(cleanedTitle, 'alert("xss")Broken AC in Hall 105');

      const oversizedDesc = `<img src=x onerror=alert(1)>${'Leakage '.repeat(400)}`;
      const cleanedDesc = sanitizeText(oversizedDesc, 2000);
      assert.equal(cleanedDesc.includes('<img'), false);
      assert.ok(cleanedDesc.length <= 2000);
    });

    it('neutralizes path traversal and unsafe characters in photo filenames and storage paths', () => {
      assert.equal(sanitizeFileName('../../etc/passwd'), 'passwd');
      assert.equal(sanitizeFileName('C:\\Users\\evil\\..\\payload<1>.jpg'), 'payload_1_.jpg');
      assert.equal(sanitizeFileName('   '), 'campus-photo.jpg');

      const storagePath = buildPhotoStoragePath('../admin', 'CM-1099/../../hack', 'photo?1');
      assert.equal(storagePath.includes('..'), false);
      assert.ok(storagePath.startsWith('ticket-photos/'));
      assert.ok(storagePath.endsWith('.jpg'));
    });

    it('blocks unsafe image URI schemes while allowing verified raster & Firebase Storage URLs', () => {
      assert.equal(isSafeImageSource('javascript:alert(1)'), false);
      assert.equal(isSafeImageSource('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), false);
      assert.equal(isSafeImageSource('data:text/html;base64,PHNjcmlwdD48L3NjcmlwdD4='), false);
      assert.equal(isSafeImageSource('https://evil.example.com/tracker.png'), false);

      assert.equal(isSafeImageSource(SAMPLE_PNG_DATA_URL), true);
      assert.equal(isSafeImageSource('blob:http://localhost:3000/abc-123'), true);
      assert.equal(
        isSafeImageSource(
          'https://firebasestorage.googleapis.com/v0/b/clear-ray-qbpf3.appspot.com/o/ticket-photos%2Fphoto.jpg'
        ),
        true
      );
      assert.equal(
        isSafeImageSource('https://storage.googleapis.com/clear-ray-qbpf3.appspot.com/photo.jpg'),
        true
      );
    });
  });

  describe('2. Invalid Photo Rejection & Batch Limits', () => {
    it('rejects unsupported MIME types, 0-byte files, and oversized files (>5 MB)', () => {
      const svgResult = validatePhotoFile({
        name: 'vector.svg',
        type: 'image/svg+xml',
        size: 1200,
      });
      assert.equal(svgResult.valid, false);

      const pdfResult = validatePhotoFile({
        name: 'report.pdf',
        type: 'application/pdf',
        size: 4096,
      });
      assert.equal(pdfResult.valid, false);

      const emptyResult = validatePhotoFile({
        name: 'empty.jpg',
        type: 'image/jpeg',
        size: 0,
      });
      assert.equal(emptyResult.valid, false);

      const oversizedResult = validatePhotoFile({
        name: 'huge.png',
        type: 'image/png',
        size: MAX_PHOTO_SIZE_BYTES + 1,
      });
      assert.equal(oversizedResult.valid, false);

      const validWebp = validatePhotoFile({
        name: 'evidence.webp',
        type: 'image/webp',
        size: MAX_PHOTO_SIZE_BYTES,
      });
      assert.equal(validWebp.valid, true);
    });

    it('enforces max 3 photos per ticket across mixed valid/invalid batches', () => {
      const batch = validatePhotoBatch(
        [
          { name: 'bad.gif', type: 'image/gif', size: 2048 },
          { name: 'ok1.jpg', type: 'image/jpeg', size: 120_000 },
          { name: 'ok2.png', type: 'image/png', size: 180_000 },
          { name: 'ok3.webp', type: 'image/webp', size: 95_000 },
        ],
        1,
        MAX_PHOTOS_PER_TICKET
      );
      assert.equal(batch.accepted.length, 2);
      assert.equal(batch.rejectedMessages.length, 2);
    });
  });

  describe('3. Auto-Routing Across All 6 Departments (Deterministic + Hybrid Gemini AI)', () => {
    const departmentCases: Array<{
      category: IssueCategory;
      departmentId: string;
      departmentName: string;
      title: string;
      description: string;
      building: string;
    }> = [
      {
        category: 'wifi_network',
        departmentId: 'dept-it',
        departmentName: 'IT & Network Operations',
        title: 'Eduroam Wi-Fi router dropping packets',
        description: 'DHCP lease timeout on wireless access point in study pods.',
        building: 'Central Library & Commons',
      },
      {
        category: 'electrical',
        departmentId: 'dept-elec',
        departmentName: 'Electrical & HVAC Engineering',
        title: 'Sparking wall socket and tripped AC breaker',
        description: 'Overhead LED light flickers and power MCB trips repeatedly.',
        building: 'Block A - Lecture Complex',
      },
      {
        category: 'plumbing',
        departmentId: 'dept-plumb',
        departmentName: 'Civil & Plumbing Services',
        title: 'Burst water pipe and washroom sink leakage',
        description: 'Valve under washroom faucet is leaking heavily into corridor.',
        building: 'Aryabhatta Hostel (Block H1)',
      },
      {
        category: 'mess_dining',
        departmentId: 'dept-dining',
        departmentName: 'Campus Dining & Hygiene',
        title: 'Mess water purifier and dining exhaust issue',
        description: 'Canteen drinking water cooler and kitchen serving counter hygiene check needed.',
        building: 'Central Dining & Mess Hall',
      },
      {
        category: 'hostel_maintenance',
        departmentId: 'dept-hostel',
        departmentName: 'Hostel Estates & Warden Desk',
        title: 'Broken hostel balcony door latch and window mesh',
        description: 'Dorm room wardrobe hinge and door lock need carpentry repair.',
        building: 'Kalpana Chawla Hostel (Block H2)',
      },
      {
        category: 'lab_equipment',
        departmentId: 'dept-labs',
        departmentName: 'Academic Lab Instrumentation',
        title: 'Oscilloscope probe calibration error on lab bench',
        description: '3D printer thermistor fault and microscope sensor drift in lab.',
        building: 'Mechanical & Robotics Lab Complex',
      },
    ];

    it('routes all 6 campus departments deterministically with technician diagnostic notes', () => {
      for (const tc of departmentCases) {
        const result = predictIssueRouting({
          title: tc.title,
          description: tc.description,
          building: tc.building,
        });
        assert.equal(result.category, tc.category);
        assert.equal(result.departmentId, tc.departmentId);
        assert.equal(result.departmentName, tc.departmentName);
        assert.equal(result.routingEngine, 'deterministic');
        assert.ok(result.diagnosticNote && result.diagnosticNote.length >= 20);
      }
    });

    it('falls back immediately to deterministic routing when API key is missing or placeholder', async () => {
      const result = await predictIssueRoutingWithAI(
        {
          title: 'Short circuit smoke near power panel',
          description: 'Electrical spark observed next to Lecture Hall 105 switchboard.',
          building: 'Block A - Lecture Complex',
        },
        { apiKey: 'MY_GEMINI_API_KEY', silentLog: true }
      );
      assert.equal(result.routingEngine, 'deterministic');
      assert.equal(result.category, 'electrical');
      assert.equal(result.suggestedPriority, 'critical');
      assert.equal(result.slaResolutionHours, 4);
    });

    it('uses Gemini AI multimodal classification, sanitizes diagnostic notes, and preserves overrides', async () => {
      let capturedPartsCount = 0;
      const mockClient: GeminiRoutingClient = {
        models: {
          generateContent: async (params) => {
            const contents = params.contents as { parts: unknown[] };
            capturedPartsCount = contents.parts.length;
            return {
              text: JSON.stringify({
                category: 'plumbing',
                priority: 'critical',
                confidence: 0.96,
                diagnosticNote:
                  '<b>Shut off</b> the floor riser valve and replace the split angle-valve washer.',
                semanticDuplicateReason:
                  'Matches active plumbing leakage report CM-1047 in the same washroom wing.',
              }),
            };
          },
        },
      };

      const candidate = createSeedTickets().find((t) => t.id === 'CM-1047');
      const aiResult = await predictIssueRoutingWithAI(
        {
          title: 'Flooding near 2nd floor basin',
          description: 'Water pooling outside sink area.',
          building: 'Aryabhatta Hostel (Block H1)',
          roomOrArea: 'East Washroom Wing',
          photos: [{ name: 'valve-leak.png', dataUrl: SAMPLE_PNG_DATA_URL, mimeType: 'image/png' }],
          candidateDuplicates: candidate ? [candidate] : [],
        },
        { aiClient: mockClient, silentLog: true }
      );

      assert.equal(capturedPartsCount, 2); // inlineData image + prompt text
      assert.equal(aiResult.routingEngine, 'gemini');
      assert.equal(aiResult.category, 'plumbing');
      assert.equal(aiResult.departmentId, 'dept-plumb');
      assert.equal(aiResult.suggestedPriority, 'critical');
      assert.equal(aiResult.slaResolutionHours, 4);
      assert.equal(aiResult.confidence, 0.96);
      assert.equal(aiResult.diagnosticNote?.includes('<b>'), false);
      assert.ok(aiResult.semanticDuplicateReason?.includes('CM-1047'));

      // Explicit student overrides must take precedence over AI classification
      const overridden = await predictIssueRoutingWithAI(
        {
          title: 'Flooding near 2nd floor basin',
          description: 'Water pooling outside sink area.',
          overrideCategory: 'hostel_maintenance',
          overridePriority: 'low',
        },
        { aiClient: mockClient, silentLog: true }
      );
      assert.equal(overridden.category, 'hostel_maintenance');
      assert.equal(overridden.suggestedPriority, 'low');
      assert.equal(overridden.slaResolutionHours, 48);
      assert.equal(overridden.confidence, 1);
    });

    it('gracefully falls back to deterministic routing when Gemini exceeds timeout or throws', async () => {
      const slowClient: GeminiRoutingClient = {
        models: {
          generateContent: () =>
            new Promise((resolve) => {
              setTimeout(() => resolve({ text: '{}' }), 250);
            }),
        },
      };

      const timedOutResult = await predictIssueRoutingWithAI(
        {
          title: 'Wi-Fi router offline in Library',
          description: 'No wireless internet signal on 1st floor.',
          building: 'Central Library & Commons',
        },
        { aiClient: slowClient, timeoutMs: 25, silentLog: true }
      );
      assert.equal(timedOutResult.routingEngine, 'deterministic');
      assert.equal(timedOutResult.category, 'wifi_network');

      const failingClient: GeminiRoutingClient = {
        models: {
          generateContent: async () => {
            throw new Error('503 Service Unavailable');
          },
        },
      };

      const errorResult = await predictIssueRoutingWithAI(
        {
          title: 'Oscilloscope bench sensor dead',
          description: 'Lab instrument fails calibration self-test.',
          building: 'Mechanical & Robotics Lab Complex',
        },
        { aiClient: failingClient, silentLog: true }
      );
      assert.equal(errorResult.routingEngine, 'deterministic');
      assert.equal(errorResult.category, 'lab_equipment');
    });
  });

  describe('4. Duplicate Ticket Detection & Absorption Lifecycle', () => {
    it('detects active duplicates, ignores resolved/closed tickets, and accounts for merged reports', () => {
      const activeTicket = makeWorkflowTicket({ id: 'CM-9101', status: 'in_progress', upvotes: 1, mergedCount: 0 });
      const resolvedTicket = makeWorkflowTicket({
        id: 'CM-9102',
        status: 'resolved',
        resolvedAt: '2026-09-15T12:00:00.000Z',
      });
      const closedTicket = makeWorkflowTicket({
        id: 'CM-9103',
        status: 'closed',
        resolvedAt: '2026-09-15T12:00:00.000Z',
      });

      const matches = detectDuplicateTickets(
        {
          title: 'Wi-Fi dropping packets in Lab 204',
          description: 'Eduroam wireless disconnects across workstations.',
          building: 'Block B - Innovation & CS Wing',
          roomOrArea: 'Lab 204',
          category: 'wifi_network',
        },
        [activeTicket, resolvedTicket, closedTicket]
      );

      assert.equal(matches.length, 1);
      assert.equal(matches[0].ticket.id, 'CM-9101');
      assert.ok(matches[0].similarityScore >= 0.78);

      // Simulate absorbing 3 duplicate reports via upvotes
      const mergedTicket: Ticket = {
        ...activeTicket,
        upvotes: activeTicket.upvotes + 3,
        mergedCount: (activeTicket.mergedCount ?? 0) + 3,
        upvotedBy: [...activeTicket.upvotedBy, 'usr-s2', 'usr-s3', 'usr-s4'],
      };
      const summary = computeAnalyticsSummary([mergedTicket], Date.parse('2026-09-15T14:00:00.000Z'));
      assert.equal(summary.duplicatesPreventedCount, 3);
    });
  });

  describe('5. SLA Deadline & Countdown Breach Edge Cases', () => {
    it('computes exact SLA deadlines and flags breached, urgent, and completed tickets', () => {
      const createdAt = '2026-09-15T08:00:00.000Z';
      const criticalDue = calculateSlaDeadline(createdAt, 'critical');
      const lowDue = calculateSlaDeadline(createdAt, 'low');

      assert.equal(criticalDue, '2026-09-15T12:00:00.000Z'); // +4h
      assert.equal(lowDue, '2026-09-17T08:00:00.000Z'); // +48h

      // 30 minutes remaining -> urgent, not breached
      const urgentNow = Date.parse('2026-09-15T11:30:00.000Z');
      const urgent = formatSlaRemaining(criticalDue, 'in_progress', urgentNow);
      assert.equal(urgent.isBreached, false);
      assert.equal(urgent.isUrgent, true);
      assert.equal(urgent.label, '30m left');

      // 2 hours past deadline -> breached, 100% elapsed, 0% remaining
      const breachedNow = Date.parse('2026-09-15T14:00:00.000Z');
      const breachedProgress = getSlaProgress(createdAt, criticalDue, 'in_progress', breachedNow);
      assert.equal(breachedProgress.isBreached, true);
      assert.equal(breachedProgress.percentElapsed, 100);
      assert.equal(breachedProgress.percentRemaining, 0);
      assert.equal(breachedProgress.label, 'Overdue 2h');

      // Resolved ticket is never marked breached in countdown badge
      const doneProgress = getSlaProgress(createdAt, criticalDue, 'resolved', breachedNow);
      assert.equal(doneProgress.isCompleted, true);
      assert.equal(doneProgress.isBreached, false);

      // Analytics engine counts both overdue active tickets and late-resolved tickets as SLA breaches
      const overdueActive = makeWorkflowTicket({
        id: 'CM-9201',
        priority: 'critical',
        status: 'in_progress',
        createdAt,
        slaDueAt: criticalDue,
      });
      const resolvedLate = makeWorkflowTicket({
        id: 'CM-9202',
        priority: 'critical',
        status: 'resolved',
        createdAt,
        slaDueAt: criticalDue,
        resolvedAt: '2026-09-15T13:30:00.000Z',
      });
      const resolvedOnTime = makeWorkflowTicket({
        id: 'CM-9203',
        priority: 'critical',
        status: 'resolved',
        createdAt,
        slaDueAt: criticalDue,
        resolvedAt: '2026-09-15T10:30:00.000Z',
      });

      const analytics = computeAnalyticsSummary(
        [overdueActive, resolvedLate, resolvedOnTime],
        breachedNow
      );
      assert.equal(analytics.slaBreachedCount, 2);
      assert.equal(analytics.slaComplianceRate, 33);
    });
  });

  describe('6. Role-Based Permission Boundaries (Student vs Staff vs Admin)', () => {
    it('restricts Report Issue (/report) strictly to students across routes and navigation', () => {
      assert.equal(canReportIssue('student'), true);
      assert.equal(canReportIssue('staff'), false);
      assert.equal(canReportIssue('admin'), false);

      assert.equal(canAccessRoute('student', '/report'), true);
      assert.equal(canAccessRoute('staff', '/report'), false);
      assert.equal(canAccessRoute('admin', '/report'), false);

      assert.equal(canAccessRoute('student', '/admin'), false);
      assert.equal(canAccessRoute('staff', '/admin'), false);
      assert.equal(canAccessRoute('staff', '/analytics'), false);
      assert.equal(canAccessRoute('staff', '/department-tickets'), true);
      assert.equal(canAccessRoute('admin', '/admin'), true);
      assert.equal(canAccessRoute('admin', '/analytics'), true);

      assert.equal(
        SIDEBAR_NAV_BY_ROLE.staff.some((item) => item.href === '/report'),
        false
      );
      assert.equal(
        SIDEBAR_NAV_BY_ROLE.admin.some((item) => item.href === '/report'),
        false
      );
      assert.equal(
        MOBILE_NAV_BY_ROLE.staff.some((item) => item.href === '/report'),
        false
      );
      assert.equal(
        MOBILE_NAV_BY_ROLE.admin.some((item) => item.href === '/report'),
        false
      );
    });

    it('enforces department scoping for Staff and full campus visibility for Admin', () => {
      const seedTickets = createSeedTickets();
      const itTicket = seedTickets.find((t) => t.departmentId === 'dept-it')!;
      const plumbingTicket = seedTickets.find((t) => t.departmentId === 'dept-plumb')!;

      const studentVisible = getVisibleTicketsForUser(seedTickets, DEMO_USERS.student);
      assert.ok(
        studentVisible.every(
          (t) =>
            t.reporterId === DEMO_USERS.student.id ||
            t.reporterEmail.toLowerCase() === DEMO_USERS.student.email.toLowerCase() ||
            t.upvotedBy.includes(DEMO_USERS.student.id)
        )
      );

      const staffVisible = getVisibleTicketsForUser(seedTickets, DEMO_USERS.staff);
      assert.ok(staffVisible.length > 0);
      assert.ok(staffVisible.every((t) => t.departmentId === DEMO_USERS.staff.departmentId));

      const adminVisible = getVisibleTicketsForUser(seedTickets, DEMO_USERS.admin);
      assert.equal(adminVisible.length, seedTickets.length);

      assert.equal(canManageTicketStatus(DEMO_USERS.student, itTicket), false);
      assert.equal(canManageTicketStatus(DEMO_USERS.staff, itTicket), true);
      assert.equal(canManageTicketStatus(DEMO_USERS.staff, plumbingTicket), false);
      assert.equal(canManageTicketStatus(DEMO_USERS.admin, itTicket), true);
      assert.equal(canManageTicketStatus(DEMO_USERS.admin, plumbingTicket), true);
    });
  });
});
