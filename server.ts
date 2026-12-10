import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GEMINI_MODEL,
  extractRequirementsWithGemini,
  mapClientReplyWithGemini,
} from './server/gemini.ts';
import { AnalyzeRequestSchema, MapReplyRequestSchema } from './server/types.ts';
import { buildVerifiedAnalysis, verifyClientReplyMappings } from './server/verification.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Stateless in-memory IP sliding-window rate limiter (no request text is ever logged or stored)
const rateWindowMs = 60_000;
const maxRequestsPerWindow = 30;
const ipHits = new Map<string, number[]>();

function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const recentHits = (ipHits.get(clientIp) || []).filter((ts) => now - ts < rateWindowMs);

  if (recentHits.length >= maxRequestsPerWindow) {
    res.status(429).json({
      error: 'Too many analysis requests. Please wait a minute and try again.',
    });
    return;
  }

  recentHits.push(now);
  ipHits.set(clientIp, recentHits);
  next();
}

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '64kb' }));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, stateless: true, model: GEMINI_MODEL });
});

async function handleAnalyze(req: Request, res: Response): Promise<void> {
  const parsed = AnalyzeRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || 'Invalid request payload.';
    res.status(400).json({ error: firstIssue });
    return;
  }

  const { requestText, projectType } = parsed.data;
  const aiResult = await extractRequirementsWithGemini(requestText, projectType);

  const payload = buildVerifiedAnalysis({
    requestText,
    projectType,
    aiOutput: aiResult.data,
    aiStatus: {
      provider: 'Google Gemini API (Free Tier)',
      model: GEMINI_MODEL,
      fallbackUsed: aiResult.fallbackUsed,
      notice: aiResult.notice,
    },
  });

  res.json(payload);
}

app.post('/api/analyze', rateLimitMiddleware, handleAnalyze);
// Also support /analyze as documented in the Round 1 architecture blueprint
app.post('/analyze', rateLimitMiddleware, handleAnalyze);

app.post('/api/map-reply', rateLimitMiddleware, async (req: Request, res: Response) => {
  const parsed = MapReplyRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || 'Invalid client reply payload.';
    res.status(400).json({ error: firstIssue });
    return;
  }

  const { requestText, clientReply, projectType, findings } = parsed.data;
  const openFindings = findings.filter((f) => f.status === 'unclear' || f.status === 'missing');

  const aiResult = await mapClientReplyWithGemini({
    requestText,
    clientReply,
    openFindings,
  });

  const payload = verifyClientReplyMappings({
    requestText,
    clientReply,
    projectType,
    existingFindings: findings,
    aiOutput: aiResult.data,
    aiStatus: {
      provider: 'Google Gemini API (Free Tier)',
      model: GEMINI_MODEL,
      fallbackUsed: aiResult.fallbackUsed,
      notice: aiResult.notice,
    },
  });

  res.json(payload);
});

async function startServer(): Promise<void> {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BriefReady stateless server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BriefReady server:', err);
  process.exit(1);
});
