import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import {
  store,
  appendLog,
  getPublicItem,
  getPublicChallenge,
  getPublicState,
  hydrateStoreFromSupabase,
  resetDemoStore,
} from './data/itemsStore.js';
import {
  getSupabaseConfig,
  isSupabaseSynced,
  syncItemToSupabase,
  syncMatchesToSupabase,
  syncChallengeToSupabase,
} from './utils/supabaseClient.js';
import { runVisionAgent } from './agents/visionAgent.js';
import { runMatcherAgent } from './agents/matcherAgent.js';
import {
  generateVerificationChallenge,
  evaluateVerificationAnswers,
} from './agents/verifierAgent.js';
import { runRecoveryAgent, confirmHandover } from './agents/recoveryAgent.js';
import authRoutes from './routes/authRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../uploads');

if (!process.env.VERCEL && !fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(uploadsDir));
app.use('/api/auth', authRoutes);

let initialHydrated = false;
async function ensureHydrated() {
  if (getSupabaseConfig().configured) {
    // Refresh from Postgres across serverless instances so warm containers never serve stale state
    await hydrateStoreFromSupabase().catch((err) => {
      console.warn('Hydration warning:', err?.message || err);
    });
    initialHydrated = true;
    return;
  }
  if (!initialHydrated) {
    initialHydrated = true;
  }
}

app.use(async (req, _res, next) => {
  if (req.path.startsWith('/api') && !req.path.startsWith('/api/auth') && req.path !== '/api/health') {
    await ensureHydrated();
  }
  next();
});

function getRequestBaseUrl(req) {
  const proto = req.headers['x-forwarded-proto']?.split(',')[0] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host']?.split(',')[0] || req.get('host');
  return `${proto}://${host}`;
}

function rewriteUploadUrl(url, baseUrl) {
  if (!url || !baseUrl) return url;
  return url.replace(/^http:\/\/localhost:5000\/uploads\//, `${baseUrl}/uploads/`);
}

function withResolvedUrls(state, baseUrl) {
  return {
    ...state,
    lostItems: state.lostItems.map((i) => ({ ...i, imageUrl: rewriteUploadUrl(i.imageUrl, baseUrl) })),
    foundItems: state.foundItems.map((i) => ({ ...i, imageUrl: rewriteUploadUrl(i.imageUrl, baseUrl) })),
    matches: state.matches.map((m) => ({
      ...m,
      lostImageUrl: rewriteUploadUrl(m.lostImageUrl, baseUrl),
      foundImageUrl: rewriteUploadUrl(m.foundImageUrl, baseUrl),
    })),
  };
}

// Store uploaded file in memory first so we can both save to /backend/uploads AND pass Base64 to Gemini
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

function pickDefaultThumbnail(type, title, description) {
  const text = `${title} ${description}`.toLowerCase();
  if (text.includes('headphone') || text.includes('sony') || text.includes('earbud') || text.includes('audio')) {
    return type === 'FOUND' ? 'sony-wh1000xm4.svg' : 'lost-headphones-sketch.svg';
  }
  if (text.includes('bag') || text.includes('backpack') || text.includes('calculator') || text.includes('notebook')) {
    return type === 'FOUND' ? 'wildcraft-backpack.svg' : 'lost-calculator-bag.svg';
  }
  return type === 'FOUND' ? 'student-id-lanyard.svg' : 'lost-card-wallet.svg';
}

function saveUploadedFile(file, itemId) {
  const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
  const safeExt = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(ext) ? ext : '.png';
  const filename = `${itemId}-${Date.now()}${safeExt}`;
  const fullPath = path.join(uploadsDir, filename);
  fs.writeFileSync(fullPath, file.buffer);
  return filename;
}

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
    },
  });
});

app.get('/api/state', (req, res) => {
  res.json(withResolvedUrls(getPublicState(), getRequestBaseUrl(req)));
});

/**
 * POST /api/items/submit
 * Runs Agent 1 -> Agent 2 -> Agent 3 (if confidence > 65%)
 */
app.post('/api/items/submit', upload.single('image'), async (req, res) => {
  try {
    const rawType = String(req.body.type || 'LOST').toUpperCase();
    const type = rawType === 'FOUND' ? 'FOUND' : 'LOST';
    const title = String(req.body.title || '').trim();
    const description = String(req.body.description || '').trim();
    const location = String(req.body.location || 'Central Library 2nd Floor').trim();
    const timestamp = req.body.timestamp
      ? new Date(req.body.timestamp).toISOString()
      : new Date().toISOString();
    const contactEmail = String(req.body.contactEmail || 'student@bestiu.edu.in').trim();

    if (!title || !description) {
      return res.status(400).json({ error: 'Both title and description are required.' });
    }

    const prefix = type === 'FOUND' ? 'found' : 'lost';
    const itemId = `${prefix}-${Date.now().toString(36)}`;

    const baseUrl = getRequestBaseUrl(req);
    let imageBuffer = null;
    let mimeType = null;
    let imageUrl;

    if (req.file && req.file.buffer) {
      imageBuffer = req.file.buffer;
      mimeType = req.file.mimetype || 'image/png';
      if (process.env.VERCEL) {
        imageUrl = `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
      } else {
        const filename = saveUploadedFile(req.file, itemId);
        imageUrl = `${baseUrl}/uploads/${filename}`;
      }
    } else {
      const filename = pickDefaultThumbnail(type, title, description);
      imageUrl = `${baseUrl}/uploads/${filename}`;
    }

    const newItem = {
      id: itemId,
      type,
      title,
      description,
      location,
      timestamp,
      contactEmail,
      imageUrl,
      status: 'OPEN',
      handover_status: null,
      handover_pin: null,
      pickup_point: null,
      hidden_verification_details: req.body.hiddenClue
        ? [String(req.body.hiddenClue).trim()]
        : [],
      extracted_attributes: null,
    };

    appendLog({
      agent: 'Swarm Coordinator',
      stage: 'INTAKE',
      level: 'info',
      itemId: newItem.id,
      message: `Received new ${type} report "${title}" from ${contactEmail} at ${location}. Dispatching 4-agent pipeline...`,
    });

    // Agent 1: Vision & Metadata Extraction
    await runVisionAgent({
      item: newItem,
      imageBuffer,
      mimeType,
      appendLog,
    });

    store.items.unshift(newItem);

    // Agent 2: Cross-Modal Semantic Matcher
    const { matches, topMatchForVerification } = await runMatcherAgent({
      item: newItem,
      allItems: store.items,
      storeMatches: store.matches,
      appendLog,
    });

    await syncItemToSupabase(newItem);
    await syncMatchesToSupabase(matches);

    // Agent 3: Ownership Verification Challenge (auto-triggered when confidence > 65%)
    let verificationChallenge = null;
    if (topMatchForVerification) {
      const lostItem = store.items.find((i) => i.id === topMatchForVerification.lostItemId);
      const foundItem = store.items.find((i) => i.id === topMatchForVerification.foundItemId);
      if (lostItem && foundItem) {
        const challenge = await generateVerificationChallenge({
          match: topMatchForVerification,
          lostItem,
          foundItem,
          challengesMap: store.challenges,
          appendLog,
        });
        verificationChallenge = getPublicChallenge(challenge);
        await syncItemToSupabase(lostItem);
        await syncItemToSupabase(foundItem);
        await syncChallengeToSupabase(challenge);
      }
    }

    return res.status(201).json({
      item: getPublicItem(newItem),
      matches,
      verificationChallenge,
      agent_logs: store.agent_logs.slice(0, 20),
    });
  } catch (err) {
    console.error('Submit error:', err);
    return res.status(500).json({ error: 'Failed to process item submission.' });
  }
});

/**
 * POST /api/items/match/:itemId
 * Manually re-runs the matching + verification trigger pipeline on any existing item.
 */
app.post('/api/items/match/:itemId', async (req, res) => {
  try {
    const item = store.items.find((i) => i.id === req.params.itemId);
    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    appendLog({
      agent: 'Swarm Coordinator',
      stage: 'MANUAL_TRIGGER',
      level: 'info',
      itemId: item.id,
      message: `Manual 4-agent swarm scan triggered for "${item.title}" (${item.id}).`,
    });

    if (!item.extracted_attributes) {
      await runVisionAgent({ item, appendLog });
    } else {
      appendLog({
        agent: 'Agent 1 — Vision & Metadata',
        stage: 'CACHED',
        level: 'info',
        itemId: item.id,
        message: `Loaded pre-extracted ${item.extracted_attributes.category} attributes & ${item.extracted_attributes.hidden_quiz_clues?.length || 0} hidden clues.`,
      });
    }

    const { matches, topMatchForVerification } = await runMatcherAgent({
      item,
      allItems: store.items,
      storeMatches: store.matches,
      appendLog,
    });

    await syncItemToSupabase(item);
    await syncMatchesToSupabase(matches);

    let verificationChallenge = null;
    if (topMatchForVerification) {
      const lostItem = store.items.find((i) => i.id === topMatchForVerification.lostItemId);
      const foundItem = store.items.find((i) => i.id === topMatchForVerification.foundItemId);
      if (lostItem && foundItem) {
        const challenge = await generateVerificationChallenge({
          match: topMatchForVerification,
          lostItem,
          foundItem,
          challengesMap: store.challenges,
          appendLog,
        });
        verificationChallenge = getPublicChallenge(challenge);
        await syncItemToSupabase(lostItem);
        await syncItemToSupabase(foundItem);
        await syncChallengeToSupabase(challenge);
      }
    }

    return res.json({
      item: getPublicItem(item),
      matches,
      verificationChallenge,
      state: withResolvedUrls(getPublicState(), getRequestBaseUrl(req)),
    });
  } catch (err) {
    console.error('Match trigger error:', err);
    return res.status(500).json({ error: 'Failed to run matching pipeline.' });
  }
});

/**
 * POST /api/items/verify
 * Evaluates claimant's free-text answers via Agent 3.
 * On verified === true, triggers Agent 4 (Recovery & Handover Coordinator).
 */
app.post('/api/items/verify', async (req, res) => {
  try {
    const { matchId, answers } = req.body || {};
    if (!matchId) {
      return res.status(400).json({ error: 'matchId is required.' });
    }

    const match = store.matches.find((m) => m.matchId === matchId);
    if (!match) {
      return res.status(404).json({ error: 'Match record not found.' });
    }

    const foundItem = store.items.find((i) => i.id === match.foundItemId);
    const lostItem = store.items.find((i) => i.id === match.lostItemId);
    if (!foundItem) {
      return res.status(404).json({ error: 'Matched found item not found.' });
    }

    let challenge = store.challenges.get(matchId);
    if (!challenge) {
      challenge = await generateVerificationChallenge({
        match,
        lostItem: lostItem || foundItem,
        foundItem,
        challengesMap: store.challenges,
        appendLog,
      });
    }

    const normalizedAnswers = Array.isArray(answers)
      ? answers
      : [answers?.q1 || '', answers?.q2 || ''];

    const evalResult = await evaluateVerificationAnswers({
      challenge,
      answers: normalizedAnswers,
      foundItem,
      lostItem,
      appendLog,
    });

    let recovery = null;
    if (evalResult.verified) {
      recovery = runRecoveryAgent({
        match,
        lostItem,
        foundItem,
        appendLog,
      });
    }

    await syncItemToSupabase(foundItem);
    if (lostItem) await syncItemToSupabase(lostItem);
    await syncMatchesToSupabase([match]);
    await syncChallengeToSupabase(challenge);

    return res.json({
      verified: evalResult.verified,
      score: evalResult.score,
      feedback: evalResult.feedback,
      recovery,
      challenge: getPublicChallenge(challenge),
      state: withResolvedUrls(getPublicState(), getRequestBaseUrl(req)),
    });
  } catch (err) {
    console.error('Verify error:', err);
    return res.status(500).json({ error: 'Verification evaluation failed.' });
  }
});

/**
 * POST /api/items/recover
 * Confirms physical handover with 4-digit PIN and marks item RECOVERED.
 */
app.post('/api/items/recover', async (req, res) => {
  const { matchId, itemId, pin } = req.body || {};
  const match = matchId ? store.matches.find((m) => m.matchId === matchId) : null;
  const foundItem = match
    ? store.items.find((i) => i.id === match.foundItemId)
    : store.items.find((i) => i.id === itemId);

  if (!foundItem) {
    return res.status(404).json({ error: 'Item not found for handover.' });
  }

  const lostItem = match ? store.items.find((i) => i.id === match.lostItemId) : null;
  const result = confirmHandover({ foundItem, lostItem, match, pin, appendLog });

  if (!result.recovered) {
    return res.status(400).json({ ...result, state: withResolvedUrls(getPublicState(), getRequestBaseUrl(req)) });
  }

  await syncItemToSupabase(foundItem);
  if (lostItem) await syncItemToSupabase(lostItem);
  if (match) await syncMatchesToSupabase([match]);

  return res.json({ ...result, state: withResolvedUrls(getPublicState(), getRequestBaseUrl(req)) });
});

/**
 * POST /api/demo/reset
 * Resets store to clean initial seeded state for live demos.
 */
app.post('/api/demo/reset', async (req, res) => {
  const state = await resetDemoStore();
  res.json({ ok: true, state: withResolvedUrls(state, getRequestBaseUrl(req)) });
});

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
