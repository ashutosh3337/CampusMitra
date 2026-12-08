import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type, type Part } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const GEMINI_ROUTING_MODEL = 'gemini-4-hydrogen';
const DEFAULT_GEMINI_TIMEOUT_MS = 2500;
const PLACEHOLDER_API_KEY_PATTERNS = [/^MY_/i, /^your[-_]/i, /^placeholder/i, /^changeme/i];

const VALID_CATEGORIES = new Set([
  'wifi_network',
  'electrical',
  'plumbing',
  'mess_dining',
  'hostel_maintenance',
  'lab_equipment',
]);

const VALID_PRIORITIES = new Set(['low', 'medium', 'high', 'critical']);

function sanitizeText(input: unknown, maxLength: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function resolveServerGeminiKey(): string | null {
  const raw = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!raw) return null;
  if (PLACEHOLDER_API_KEY_PATTERNS.some((pattern) => pattern.test(raw))) {
    return null;
  }
  return raw;
}

function parseBase64ImagePart(dataUrl: unknown): Part | null {
  if (typeof dataUrl !== 'string') return null;
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl.trim());
  if (!match) return null;
  if (match[2].length > 900_000) return null;
  return {
    inlineData: {
      mimeType: match[1].toLowerCase(),
      data: match[2],
    },
  };
}

interface PredictRequestBody {
  title?: unknown;
  description?: unknown;
  building?: unknown;
  floor?: unknown;
  roomOrArea?: unknown;
  photos?: Array<{ name?: unknown; dataUrl?: unknown }>;
  candidateDuplicates?: Array<{
    id?: unknown;
    title?: unknown;
    building?: unknown;
    roomOrArea?: unknown;
    category?: unknown;
  }>;
  timeoutMs?: unknown;
}

interface GeminiRoutingPayload {
  category?: string;
  priority?: string;
  confidence?: number;
  diagnosticNote?: string;
  semanticDuplicateReason?: string;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/routing/predict', async (req, res) => {
    const apiKey = resolveServerGeminiKey();
    if (!apiKey) {
      res.json({ fallback: true, reason: 'api_key_unconfigured' });
      return;
    }

    const body = (req.body ?? {}) as PredictRequestBody;
    const cleanTitle = sanitizeText(body.title, 140);
    const cleanDescription = sanitizeText(body.description, 1000);
    const cleanBuilding = sanitizeText(body.building, 100);
    const cleanFloor = sanitizeText(body.floor, 40);
    const cleanRoom = sanitizeText(body.roomOrArea, 80);

    const photoList = Array.isArray(body.photos) ? body.photos.slice(0, 3) : [];
    const photoNames = photoList
      .map((p) => sanitizeText(p?.name, 80))
      .filter(Boolean);

    const candidateList = Array.isArray(body.candidateDuplicates)
      ? body.candidateDuplicates.slice(0, 3)
      : [];
    const candidateSummaries = candidateList.map((c) => {
      const id = sanitizeText(c?.id, 32);
      const title = sanitizeText(c?.title, 80);
      const building = sanitizeText(c?.building, 80);
      const roomOrArea = sanitizeText(c?.roomOrArea, 60);
      const category = sanitizeText(c?.category, 32);
      return `${id}: "${title}" (${building}, ${roomOrArea}, ${category})`;
    });

    const promptText = [
      'Classify this campus facility issue report into one CampusMitra category and priority tier.',
      `Title: ${cleanTitle || '(photo-only submission)'}`,
      `Description: ${cleanDescription || '(none provided)'}`,
      `Location: ${cleanBuilding || 'Unspecified building'}${cleanFloor ? `, ${cleanFloor}` : ''}${cleanRoom ? `, ${cleanRoom}` : ''}`,
      photoNames.length > 0 ? `Attached photos: ${photoNames.join(', ')}` : 'Attached photos: none',
      candidateSummaries.length > 0
        ? `Nearby active tickets:\n- ${candidateSummaries.join('\n- ')}`
        : 'Nearby active tickets: none',
      'Return JSON with category (wifi_network | electrical | plumbing | mess_dining | hostel_maintenance | lab_equipment), priority (low | medium | high | critical), confidence (0.5 to 0.99), a concise 1-sentence technician diagnosticNote (<= 180 chars), and optional semanticDuplicateReason if one of the nearby active tickets clearly describes the same root fault.',
    ].join('\n');

    const parts: Part[] = [{ text: promptText }];
    const firstPhotoPart = parseBase64ImagePart(photoList[0]?.dataUrl);
    if (firstPhotoPart) {
      parts.unshift(firstPhotoPart);
    }

    const timeoutMs =
      typeof body.timeoutMs === 'number' &&
      Number.isFinite(body.timeoutMs) &&
      body.timeoutMs >= 200 &&
      body.timeoutMs <= 10000
        ? body.timeoutMs
        : DEFAULT_GEMINI_TIMEOUT_MS;

    let timer: ReturnType<typeof setTimeout> | undefined;
    let timedOut = false;

    try {
      const client = new GoogleGenAI({ apiKey });
      const aiPromise = client.models.generateContent({
        model: GEMINI_ROUTING_MODEL,
        contents: { parts },
        config: {
          systemInstruction:
            'You are the CampusMitra smart campus facility triage classifier. Respond strictly in JSON matching the schema with a concise single-sentence technician diagnostic note.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: {
                type: Type.STRING,
                description:
                  'One of wifi_network, electrical, plumbing, mess_dining, hostel_maintenance, lab_equipment',
              },
              priority: {
                type: Type.STRING,
                description: 'One of low, medium, high, critical',
              },
              confidence: {
                type: Type.NUMBER,
                description: 'Routing confidence between 0.5 and 0.99',
              },
              diagnosticNote: {
                type: Type.STRING,
                description: 'Concise 1-sentence diagnostic hint for the assigned technician.',
              },
              semanticDuplicateReason: {
                type: Type.STRING,
                description: 'Optional 1-sentence semantic similarity note if matching an active ticket.',
              },
            },
            required: ['category', 'priority', 'confidence', 'diagnosticNote'],
          },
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
        res.json({ fallback: true, reason: 'empty_response' });
        return;
      }

      const parsed = JSON.parse(rawText) as GeminiRoutingPayload;
      res.json({
        fallback: false,
        data: {
          category: VALID_CATEGORIES.has(parsed.category ?? '') ? parsed.category : undefined,
          priority: VALID_PRIORITIES.has(parsed.priority ?? '') ? parsed.priority : undefined,
          confidence:
            typeof parsed.confidence === 'number' && Number.isFinite(parsed.confidence)
              ? Math.min(0.99, Math.max(0.55, Number(parsed.confidence.toFixed(2))))
              : undefined,
          diagnosticNote: sanitizeText(parsed.diagnosticNote, 200) || undefined,
          semanticDuplicateReason:
            sanitizeText(parsed.semanticDuplicateReason, 180) || undefined,
        },
      });
    } catch {
      res.json({
        fallback: true,
        reason: timedOut ? 'timeout' : 'unavailable',
      });
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.info(`[CampusMitra] Server listening on http://${HOST}:${PORT}`);
  });
}

void startServer();
