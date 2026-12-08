import type { GenerateContentParameters, Part } from '@google/genai';
import type {
  DuplicateMatch,
  IssueCategory,
  RoutingPrediction,
  Ticket,
  TicketPriority,
} from '../types';
import {
  CAMPUS_DEPARTMENTS,
  DEPARTMENT_TECHNICIANS,
  SLA_POLICIES,
} from './seed-data';
import { isSafeImageSource, sanitizeFileName, sanitizeText } from './sanitize';
import { CATEGORY_LABELS } from './utils';

const GEMINI_ROUTING_MODEL = 'gemini-4-hydrogen';
const DEFAULT_GEMINI_TIMEOUT_MS = 2500;

const VALID_CATEGORIES = new Set<IssueCategory>([
  'wifi_network',
  'electrical',
  'plumbing',
  'mess_dining',
  'hostel_maintenance',
  'lab_equipment',
]);

const VALID_PRIORITIES = new Set<TicketPriority>(['low', 'medium', 'high', 'critical']);

const PLACEHOLDER_API_KEY_PATTERNS = [/^MY_/i, /^your[-_]/i, /^placeholder/i, /^changeme/i];

const DEFAULT_DIAGNOSTIC_NOTES: Record<IssueCategory, string> = {
  wifi_network: 'Inspect nearest PoE access point uplinks, DHCP lease pool, and RF channel interference.',
  electrical: 'Isolate circuit MCB, verify socket/ballast voltage load, and inspect for thermal faults.',
  plumbing: 'Check angle valve shutoff, trap seals, and supply line pressure to contain water seepage.',
  mess_dining: 'Verify food-safety compliance, purifier/exhaust operation, and sanitize affected station.',
  hostel_maintenance: 'Inspect door/window hardware alignment, fixtures, and residential wing safety fittings.',
  lab_equipment: 'Run bench diagnostic self-test, verify sensor/probe calibration, and log asset status.',
};

const CATEGORY_KEYWORDS: Record<IssueCategory, string[]> = {
  wifi_network: [
    'wifi',
    'wi-fi',
    'internet',
    'network',
    'router',
    'access point',
    'eduroam',
    'lan',
    'ethernet',
    'dhcp',
    'signal',
    'packet',
    'bandwidth',
    'hotspot',
  ],
  electrical: [
    'power',
    'electric',
    'electrical',
    'socket',
    'outlet',
    'switch',
    'mcb',
    'breaker',
    'light',
    'led',
    'flicker',
    'fan',
    'ac',
    'air conditioner',
    'hvac',
    'projector',
    'hdmi',
    'voltage',
    'short circuit',
    'spark',
  ],
  plumbing: [
    'water',
    'pipe',
    'leak',
    'leakage',
    'tap',
    'faucet',
    'sink',
    'washroom',
    'restroom',
    'toilet',
    'drain',
    'clog',
    'flush',
    'plumbing',
    'geyser',
    'valve',
  ],
  mess_dining: [
    'mess',
    'dining',
    'canteen',
    'food',
    'hygiene',
    'purifier',
    'cooler',
    'serving',
    'kitchen',
    'tray',
    'exhaust',
    'cafeteria',
  ],
  hostel_maintenance: [
    'hostel',
    'dorm',
    'room',
    'latch',
    'lock',
    'door',
    'window',
    'mesh',
    'bed',
    'cupboard',
    'wardrobe',
    'balcony',
    'chair',
    'desk',
    'carpentry',
  ],
  lab_equipment: [
    'lab',
    'oscilloscope',
    'printer',
    '3d printer',
    'microscope',
    'cnc',
    'lathe',
    'bench',
    'sensor',
    'calibration',
    'workstation',
    'server',
    'equipment',
    'instrument',
    'thermistor',
    'probe',
  ],
};

const CRITICAL_SIGNALS = [
  'spark',
  'short circuit',
  'smoke',
  'fire',
  'flood',
  'flooding',
  'gas',
  'burst',
  'urgent',
  'emergency',
  'hazard',
  'shock',
  'major leak',
];

const HIGH_SIGNALS = [
  'outage',
  'down',
  'dropping',
  'tripped',
  'broken',
  'not working',
  'dead',
  'leakage',
  'leak',
  'timeout',
  'offline',
  'blocked',
];

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'near',
  'have',
  'been',
  'into',
  'when',
  'during',
  'across',
  'under',
  'over',
  'does',
  'cannot',
  'issue',
  'problem',
  'campus',
  'floor',
  'room',
]);

/** Input shape for hybrid Gemini AI + deterministic facility routing. */
export interface AIRoutingInput {
  title: string;
  description: string;
  building?: string;
  floor?: string;
  roomOrArea?: string;
  overrideCategory?: IssueCategory | 'auto';
  overridePriority?: TicketPriority | 'auto';
  photos?: Array<{
    name: string;
    dataUrl?: string;
    mimeType?: string;
  }>;
  candidateDuplicates?: Ticket[];
}

/** Minimal injectable Gemini client interface enabling deterministic unit testing in Node. */
export interface GeminiRoutingClient {
  models: {
    generateContent: (params: GenerateContentParameters) => Promise<{ text?: string }>;
  };
}

export interface AIRoutingOptions {
  apiKey?: string;
  timeoutMs?: number;
  aiClient?: GeminiRoutingClient;
  silentLog?: boolean;
}

interface GeminiRoutingPayload {
  category?: string;
  priority?: string;
  confidence?: number;
  diagnosticNote?: string;
  semanticDuplicateReason?: string;
}

function resolveGeminiApiKey(explicitKey?: string): string | null {
  const raw = (explicitKey ?? '').trim();
  if (!raw) return null;
  if (PLACEHOLDER_API_KEY_PATTERNS.some((pattern) => pattern.test(raw))) {
    return null;
  }
  return raw;
}

function parseBase64ImagePart(
  dataUrl: string | undefined
): { inlineData: { mimeType: string; data: string } } | null {
  if (!dataUrl || !isSafeImageSource(dataUrl)) return null;
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl);
  if (!match) return null;
  // Keep inline multimodal payload light for sub-2.5s classification
  if (match[2].length > 900_000) return null;
  return {
    inlineData: {
      mimeType: match[1].toLowerCase(),
      data: match[2],
    },
  };
}

/**
 * Normalizes and tokenizes free-form issue text into meaningful lowercase keywords
 * (length >= 3, excluding domain stop words) for duplicate similarity matching.
 */
export function tokenizeText(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((word) => word.trim())
    .filter((word) => word.length >= 3 && !STOP_WORDS.has(word));
}

/**
 * Predicts facility category, assigned campus department, lead technician,
 * priority tier, diagnostic note, and SLA resolution window instantaneously
 * using the deterministic keyword & contextual rules engine.
 * Respects explicit user overrides when `overrideCategory` or `overridePriority` is set.
 */
export function predictIssueRouting(input: {
  title: string;
  description: string;
  building?: string;
  overrideCategory?: IssueCategory | 'auto';
  overridePriority?: TicketPriority | 'auto';
}): RoutingPrediction {
  const combined = `${input.title} ${input.description} ${input.building ?? ''}`.toLowerCase();

  let bestCategory: IssueCategory = 'hostel_maintenance';
  let bestScore = 0;
  let bestMatched: string[] = [];

  (Object.keys(CATEGORY_KEYWORDS) as IssueCategory[]).forEach((category) => {
    const matches = CATEGORY_KEYWORDS[category].filter((kw) => combined.includes(kw));
    let score = matches.length * 2;
    // Slight contextual boost based on building name
    if (category === 'mess_dining' && combined.includes('mess')) score += 1.5;
    if (category === 'lab_equipment' && combined.includes('lab')) score += 1.5;
    if (category === 'hostel_maintenance' && combined.includes('hostel')) score += 1;

    if (score > bestScore) {
      bestScore = score;
      bestCategory = category;
      bestMatched = matches;
    }
  });

  const resolvedCategory: IssueCategory =
    input.overrideCategory && input.overrideCategory !== 'auto'
      ? input.overrideCategory
      : bestCategory;

  let suggestedPriority: TicketPriority = 'medium';
  if (CRITICAL_SIGNALS.some((kw) => combined.includes(kw))) {
    suggestedPriority = 'critical';
  } else if (HIGH_SIGNALS.some((kw) => combined.includes(kw))) {
    suggestedPriority = 'high';
  } else if (combined.length < 35 && bestScore <= 2) {
    suggestedPriority = 'low';
  }

  const resolvedPriority: TicketPriority =
    input.overridePriority && input.overridePriority !== 'auto'
      ? input.overridePriority
      : suggestedPriority;

  const department =
    CAMPUS_DEPARTMENTS.find((dept) => dept.categories.includes(resolvedCategory)) ??
    CAMPUS_DEPARTMENTS[0];

  const sla = SLA_POLICIES[resolvedPriority];
  const confidence =
    input.overrideCategory && input.overrideCategory !== 'auto'
      ? 1
      : bestScore === 0
      ? 0.62
      : Math.min(0.98, Number((0.72 + bestScore * 0.055).toFixed(2)));

  return {
    category: resolvedCategory,
    categoryLabel: CATEGORY_LABELS[resolvedCategory],
    departmentId: department.id,
    departmentName: department.name,
    assignedTechnician: DEPARTMENT_TECHNICIANS[resolvedCategory],
    suggestedPriority: resolvedPriority,
    slaResolutionHours: sla.resolutionTargetHours,
    confidence,
    matchedKeywords: bestMatched.slice(0, 4),
    routingEngine: 'deterministic',
    diagnosticNote: DEFAULT_DIAGNOSTIC_NOTES[resolvedCategory],
  };
}

function buildPredictionFromPayload(
  parsed: GeminiRoutingPayload,
  input: AIRoutingInput,
  fallback: RoutingPrediction,
  hasPhoto: boolean,
  log: (engine: 'Gemini AI' | 'Deterministic fallback', details: Record<string, unknown>) => void
): RoutingPrediction {
  const aiCategory = VALID_CATEGORIES.has(parsed.category as IssueCategory)
    ? (parsed.category as IssueCategory)
    : fallback.category;
  const aiPriority = VALID_PRIORITIES.has(parsed.priority as TicketPriority)
    ? (parsed.priority as TicketPriority)
    : fallback.suggestedPriority;

  const resolvedCategory: IssueCategory =
    input.overrideCategory && input.overrideCategory !== 'auto'
      ? input.overrideCategory
      : aiCategory;
  const resolvedPriority: TicketPriority =
    input.overridePriority && input.overridePriority !== 'auto'
      ? input.overridePriority
      : aiPriority;

  const department =
    CAMPUS_DEPARTMENTS.find((dept) => dept.categories.includes(resolvedCategory)) ??
    CAMPUS_DEPARTMENTS[0];
  const sla = SLA_POLICIES[resolvedPriority];

  const rawConfidence =
    typeof parsed.confidence === 'number' && Number.isFinite(parsed.confidence)
      ? Math.min(0.99, Math.max(0.55, Number(parsed.confidence.toFixed(2))))
      : fallback.confidence;
  const confidence =
    input.overrideCategory && input.overrideCategory !== 'auto' ? 1 : rawConfidence;

  const diagnosticNote =
    sanitizeText(parsed.diagnosticNote ?? '', 200) || DEFAULT_DIAGNOSTIC_NOTES[resolvedCategory];
  const semanticDuplicateReason = sanitizeText(parsed.semanticDuplicateReason ?? '', 180) || undefined;

  log('Gemini AI', {
    model: GEMINI_ROUTING_MODEL,
    category: resolvedCategory,
    priority: resolvedPriority,
    confidence,
    hasPhoto,
  });

  return {
    category: resolvedCategory,
    categoryLabel: CATEGORY_LABELS[resolvedCategory],
    departmentId: department.id,
    departmentName: department.name,
    assignedTechnician: DEPARTMENT_TECHNICIANS[resolvedCategory],
    suggestedPriority: resolvedPriority,
    slaResolutionHours: sla.resolutionTargetHours,
    confidence,
    matchedKeywords: fallback.matchedKeywords,
    routingEngine: 'gemini',
    diagnosticNote,
    semanticDuplicateReason,
  };
}

/**
 * Context-aware hybrid routing using Gemini AI (`@google/genai` with `gemini-4-hydrogen`)
 * via the server-side `/api/routing/predict` endpoint (or an injected test client),
 * automatically falling back to {@link predictIssueRouting} on missing key, network failure,
 * or >2.5s timeout.
 */
export async function predictIssueRoutingWithAI(
  input: AIRoutingInput,
  options: AIRoutingOptions = {}
): Promise<RoutingPrediction> {
  const fallback = predictIssueRouting(input);
  const explicitKey = resolveGeminiApiKey(options.apiKey);
  const timeoutMs = options.timeoutMs ?? DEFAULT_GEMINI_TIMEOUT_MS;
  const log = (engine: 'Gemini AI' | 'Deterministic fallback', details: Record<string, unknown>) => {
    if (!options.silentLog) {
      console.info(`[CampusMitra] Routing engine: ${engine}`, details);
    }
  };

  if (options.apiKey !== undefined && !explicitKey && !options.aiClient) {
    log('Deterministic fallback', {
      reason: 'api_key_unconfigured',
      category: fallback.category,
      priority: fallback.suggestedPriority,
    });
    return fallback;
  }

  const cleanTitle = sanitizeText(input.title, 140);
  const cleanDescription = sanitizeText(input.description, 1000);
  const cleanBuilding = sanitizeText(input.building ?? '', 100);
  const cleanRoom = sanitizeText(input.roomOrArea ?? '', 80);
  const firstPhotoPart = parseBase64ImagePart(input.photos?.[0]?.dataUrl);

  if (!options.aiClient) {
    if (typeof window === 'undefined' || typeof fetch !== 'function') {
      log('Deterministic fallback', {
        reason: 'api_key_unconfigured',
        category: fallback.category,
        priority: fallback.suggestedPriority,
      });
      return fallback;
    }

    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      const response = await fetch('/api/routing/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          title: cleanTitle,
          description: cleanDescription,
          building: cleanBuilding,
          floor: input.floor,
          roomOrArea: cleanRoom,
          photos: (input.photos ?? []).slice(0, 3).map((p) => ({
            name: sanitizeFileName(p.name),
            dataUrl: p.dataUrl,
          })),
          candidateDuplicates: (input.candidateDuplicates ?? []).slice(0, 3).map((t) => ({
            id: t.id,
            title: sanitizeText(t.title, 80),
            building: t.location.building,
            roomOrArea: t.location.roomOrArea,
            category: t.category,
          })),
          timeoutMs,
        }),
      });

      if (!response.ok) {
        throw new Error(`Routing proxy returned ${response.status}`);
      }

      const payload = (await response.json()) as {
        fallback?: boolean;
        reason?: string;
        data?: GeminiRoutingPayload;
      };
      if (payload.fallback || !payload.data) {
        log('Deterministic fallback', {
          reason: payload.reason ?? 'unavailable',
          category: fallback.category,
          priority: fallback.suggestedPriority,
        });
        return fallback;
      }

      return buildPredictionFromPayload(
        payload.data,
        input,
        fallback,
        Boolean(firstPhotoPart),
        log
      );
    } catch {
      log('Deterministic fallback', {
        reason: timedOut ? 'timeout' : 'unavailable',
        category: fallback.category,
        priority: fallback.suggestedPriority,
      });
      return fallback;
    } finally {
      clearTimeout(timer);
    }
  }

  const client = options.aiClient;
  const photoNames = (input.photos ?? [])
    .slice(0, 3)
    .map((p) => sanitizeFileName(p.name));

  const candidateSummaries = (input.candidateDuplicates ?? [])
    .slice(0, 3)
    .map(
      (t) =>
        `${t.id}: "${sanitizeText(t.title, 80)}" (${t.location.building}, ${t.location.roomOrArea}, ${t.category})`
    );

  const promptText = [
    'Classify this campus facility issue report into one CampusMitra category and priority tier.',
    `Title: ${cleanTitle || '(photo-only submission)'}`,
    `Description: ${cleanDescription || '(none provided)'}`,
    `Location: ${cleanBuilding || 'Unspecified building'}${input.floor ? `, ${sanitizeText(input.floor, 40)}` : ''}${cleanRoom ? `, ${cleanRoom}` : ''}`,
    photoNames.length > 0 ? `Attached photos: ${photoNames.join(', ')}` : 'Attached photos: none',
    candidateSummaries.length > 0
      ? `Nearby active tickets:\n- ${candidateSummaries.join('\n- ')}`
      : 'Nearby active tickets: none',
    'Return JSON with category (wifi_network | electrical | plumbing | mess_dining | hostel_maintenance | lab_equipment), priority (low | medium | high | critical), confidence (0.5 to 0.99), a concise 1-sentence technician diagnosticNote (<= 180 chars), and optional semanticDuplicateReason if one of the nearby active tickets clearly describes the same root fault.',
  ].join('\n');

  const parts: Part[] = [{ text: promptText }];
  if (firstPhotoPart) {
    parts.unshift(firstPhotoPart);
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;

  try {
    const aiPromise = client.models.generateContent({
      model: GEMINI_ROUTING_MODEL,
      contents: { parts },
      config: {
        systemInstruction:
          'You are the CampusMitra smart campus facility triage classifier. Respond strictly in JSON matching the schema with a concise single-sentence technician diagnostic note.',
        thinkingConfig: { thinkingLevel: 'LOW' } as unknown as GenerateContentParameters['config'] extends { thinkingConfig?: infer T } ? T : never,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            category: {
              type: 'STRING',
              description:
                'One of wifi_network, electrical, plumbing, mess_dining, hostel_maintenance, lab_equipment',
            },
            priority: {
              type: 'STRING',
              description: 'One of low, medium, high, critical',
            },
            confidence: {
              type: 'NUMBER',
              description: 'Routing confidence between 0.5 and 0.99',
            },
            diagnosticNote: {
              type: 'STRING',
              description: 'Concise 1-sentence diagnostic hint for the assigned technician.',
            },
            semanticDuplicateReason: {
              type: 'STRING',
              description: 'Optional 1-sentence semantic similarity note if matching an active ticket.',
            },
          },
          required: ['category', 'priority', 'confidence', 'diagnosticNote'],
        } as unknown as NonNullable<GenerateContentParameters['config']>['responseSchema'],
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        timedOut = true;
        reject(new Error('Gemini routing timeout'));
      }, timeoutMs);
    });

    const response = await Promise.race([aiPromise, timeoutPromise]);
    const rawText = (response?.text ?? '').trim();
    if (!rawText) {
      throw new Error('Empty Gemini response');
    }

    const parsed = JSON.parse(rawText) as GeminiRoutingPayload;
    return buildPredictionFromPayload(parsed, input, fallback, Boolean(firstPhotoPart), log);
  } catch {
    log('Deterministic fallback', {
      reason: timedOut ? 'timeout' : 'unavailable',
      category: fallback.category,
      priority: fallback.suggestedPriority,
    });
    return fallback;
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

/**
 * Computes the ISO-8601 SLA deadline timestamp by adding the priority policy's
 * resolution target hours to the ticket's creation timestamp.
 */
export function calculateSlaDeadline(createdAtIso: string, priority: TicketPriority): string {
  const hours = SLA_POLICIES[priority].resolutionTargetHours;
  const createdMs = new Date(createdAtIso).getTime();
  return new Date(createdMs + hours * 3600000).toISOString();
}

/**
 * Finds up to 3 active (non-resolved, non-closed) tickets likely describing the
 * same facility issue by combining Jaccard token similarity with building, room,
 * and facility category proximity signals.
 */
export function detectDuplicateTickets(
  draft: {
    title: string;
    description: string;
    building: string;
    roomOrArea: string;
    category?: IssueCategory;
  },
  existingTickets: Ticket[]
): DuplicateMatch[] {
  const draftTokens = new Set(tokenizeText(`${draft.title} ${draft.description}`));
  if (draftTokens.size === 0 && !draft.building) {
    return [];
  }

  const activeTickets = existingTickets.filter(
    (ticket) => ticket.status !== 'resolved' && ticket.status !== 'closed'
  );

  const matches: DuplicateMatch[] = [];

  for (const ticket of activeTickets) {
    const sameBuilding =
      Boolean(draft.building) &&
      ticket.location.building.toLowerCase() === draft.building.toLowerCase();
    const sameRoom =
      Boolean(draft.roomOrArea.trim()) &&
      ticket.location.roomOrArea
        .toLowerCase()
        .includes(draft.roomOrArea.trim().toLowerCase());
    const sameCategory = draft.category ? ticket.category === draft.category : false;

    const ticketTokens = new Set(tokenizeText(`${ticket.title} ${ticket.description}`));
    let intersectionCount = 0;
    draftTokens.forEach((token) => {
      if (ticketTokens.has(token)) intersectionCount += 1;
    });
    const unionCount = new Set([...draftTokens, ...ticketTokens]).size;
    const textSimilarity = unionCount > 0 ? intersectionCount / unionCount : 0;

    let score = textSimilarity * 0.65;
    if (sameBuilding) score += 0.2;
    if (sameRoom) score += 0.2;
    if (sameCategory) score += 0.12;

    const clampedScore = Math.min(0.99, Number(score.toFixed(2)));

    if (clampedScore >= 0.42 || (sameBuilding && sameRoom && sameCategory)) {
      const reasons: string[] = [];
      if (sameBuilding && sameRoom) reasons.push('Same building & room');
      else if (sameBuilding) reasons.push('Same building');
      if (sameCategory) reasons.push('Same facility category');
      if (intersectionCount >= 2) reasons.push('Matching issue keywords');

      matches.push({
        ticket,
        similarityScore: Math.max(clampedScore, sameBuilding && sameRoom && sameCategory ? 0.78 : clampedScore),
        matchReason: reasons.join(' · ') || 'Similar open report',
      });
    }
  }

  return matches
    .sort((a, b) => b.similarityScore - a.similarityScore)
    .slice(0, 3);
}
