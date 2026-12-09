import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import { hydrateStoreFromSupabase } from './data/itemsStore.js';
import { getSupabaseConfig, isSupabaseSynced } from './utils/supabaseClient.js';
import {
  securityHeaders,
  createRateLimiter,
  notFoundHandler,
  errorHandler,
} from './middleware/security.js';
import authRoutes from './routes/authRoutes.js';
import { createItemRoutes } from './routes/itemRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../uploads');

if (!process.env.VERCEL && !fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const ALLOWED_ORIGIN_PATTERNS = [
  /^http:\/\/localhost:\d+$/,
  /^https:\/\/findswarm-[a-z0-9-]+\.vercel\.app$/,
  /^https:\/\/findswarm-ai\.vercel\.app$/,
];

const app = express();
const PORT = process.env.PORT || 5000;

app.disable('x-powered-by');
app.use(securityHeaders);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || ALLOWED_ORIGIN_PATTERNS.some((pat) => pat.test(origin))) {
        return callback(null, true);
      }
      const extraOrigins = (process.env.ALLOWED_ORIGINS || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (extraOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('CORS origin not allowed'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(uploadsDir));

async function ensureHydrated() {
  if (getSupabaseConfig().configured) {
    await hydrateStoreFromSupabase().catch((err) => {
      console.warn('Hydration warning:', err?.message || err);
    });
  }
}

app.use(async (req, _res, next) => {
  if (req.path.startsWith('/api') && !req.path.startsWith('/api/auth') && req.path !== '/api/health') {
    await ensureHydrated();
  }
  next();
});

app.get('/api/health', (_req, res) => {
  const sb = getSupabaseConfig();
  res.json({
    ok: true,
    service: 'FindSwarm AI Backend',
    port: PORT,
    geminiEnabled: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
    supabase: {
      configured: sb.configured,
      synced: isSupabaseSynced(),
      projectRef: sb.projectRef,
      usingServiceRole: sb.usingServiceRole,
    },
  });
});

app.use('/api/auth', createRateLimiter({ windowMs: 60_000, max: 40 }), authRoutes);
app.use('/api', createRateLimiter({ windowMs: 60_000, max: 120 }), createItemRoutes({ uploadsDir }));

app.use(notFoundHandler);
app.use(errorHandler);

if (!process.env.VERCEL) {
  await ensureHydrated();
  app.listen(PORT, () => {
    const sb = getSupabaseConfig();
    console.log(`FindSwarm AI Backend listening on http://localhost:${PORT}`);
    if (sb.configured) {
      console.log(`Supabase linked: ${sb.url} (synced=${isSupabaseSynced()})`);
    }
  });
}

export default app;
