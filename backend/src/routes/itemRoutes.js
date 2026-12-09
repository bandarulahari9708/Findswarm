import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';

import {
  store,
  appendLog,
  getPublicItem,
  getPublicChallenge,
  getPublicState,
  resetDemoStore,
} from '../data/itemsStore.js';
import {
  syncItemToSupabase,
  syncMatchesToSupabase,
  syncChallengeToSupabase,
} from '../utils/supabaseClient.js';
import { getRequestBaseUrl, withResolvedUrls } from '../utils/urlResolver.js';
import { runVisionAgent } from '../agents/visionAgent.js';
import { runMatcherAgent } from '../agents/matcherAgent.js';
import {
  generateVerificationChallenge,
  evaluateVerificationAnswers,
} from '../agents/verifierAgent.js';
import { runRecoveryAgent, confirmHandover } from '../agents/recoveryAgent.js';

const ALLOWED_UPLOAD_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
]);

function pickDefaultThumbnail(type, title, description) {
  const text = `${title} ${description}`.toLowerCase();
  if (
    text.includes('headphone') ||
    text.includes('sony') ||
    text.includes('earbud') ||
    text.includes('audio')
  ) {
    return type === 'FOUND' ? 'sony-wh1000xm4.svg' : 'lost-headphones-sketch.svg';
  }
  if (
    text.includes('bag') ||
    text.includes('backpack') ||
    text.includes('calculator') ||
    text.includes('notebook')
  ) {
    return type === 'FOUND' ? 'wildcraft-backpack.svg' : 'lost-calculator-bag.svg';
  }
  return type === 'FOUND' ? 'student-id-lanyard.svg' : 'lost-card-wallet.svg';
}

function saveUploadedFile(file, itemId, uploadsDir) {
  const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
  const safeExt = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(ext) ? ext : '.png';
  const filename = `${itemId}-${Date.now()}${safeExt}`;
  fs.writeFileSync(path.join(uploadsDir, filename), file.buffer);
  return filename;
}

/**
 * Shared helper to trigger Agent 3 anti-fraud verification when Agent 2 exceeds 65%.
 */
async function triggerChallengeIfNeeded(topMatch) {
  if (!topMatch) return null;
  const lostItem = store.items.find((i) => i.id === topMatch.lostItemId);
  const foundItem = store.items.find((i) => i.id === topMatch.foundItemId);
  if (!lostItem || !foundItem) return null;

  const challenge = await generateVerificationChallenge({
    match: topMatch,
    lostItem,
    foundItem,
    challengesMap: store.challenges,
    appendLog,
  });

  await syncItemToSupabase(lostItem);
  await syncItemToSupabase(foundItem);
  await syncChallengeToSupabase(challenge);

  return getPublicChallenge(challenge);
}

/**
 * Builds the Express router for Lost & Found item reports, matching, verification, and handover.
 */
export function createItemRoutes({ uploadsDir }) {
  const router = express.Router();

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 8 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_UPLOAD_MIMES.has(file.mimetype?.toLowerCase())) {
        cb(null, true);
      } else {
        cb(new Error('UNSUPPORTED_IMAGE_TYPE'));
      }
    },
  });

  router.get('/state', (req, res) => {
    res.json(withResolvedUrls(getPublicState(), getRequestBaseUrl(req)));
  });

  /**
   * POST /api/items/submit
   * Runs Agent 1 -> Agent 2 -> Agent 3 (when match confidence > 65%).
   */
  router.post('/items/submit', upload.single('image'), async (req, res, next) => {
    try {
      const rawType = String(req.body.type || 'LOST').toUpperCase();
      const type = rawType === 'FOUND' ? 'FOUND' : 'LOST';
      const title = String(req.body.title || '').trim();
      const description = String(req.body.description || '').trim();
      const location = String(req.body.location || 'Central Library 2nd Floor').trim();
      const parsedDate = req.body.timestamp ? new Date(req.body.timestamp) : new Date();
      const timestamp = Number.isNaN(parsedDate.getTime())
        ? new Date().toISOString()
        : parsedDate.toISOString();
      const contactEmail = String(req.body.contactEmail || 'student@bestiu.edu.in').trim();

      if (!title || !description) {
        return res.status(400).json({ error: 'Both title and description are required.' });
      }
      if (title.length > 160 || description.length > 2000) {
        return res.status(400).json({
          error: 'Title (max 160 chars) or description (max 2000 chars) exceeds length limit.',
        });
      }

      const prefix = type === 'FOUND' ? 'found' : 'lost';
      const itemId = `${prefix}-${Date.now().toString(36)}`;
      const baseUrl = getRequestBaseUrl(req);

      let imageBuffer = null;
      let mimeType = null;
      let imageUrl;

      if (req.file?.buffer) {
        imageBuffer = req.file.buffer;
        mimeType = req.file.mimetype || 'image/png';
        if (process.env.VERCEL) {
          imageUrl = `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
        } else {
          const filename = saveUploadedFile(req.file, itemId, uploadsDir);
          imageUrl = `${baseUrl}/uploads/${filename}`;
        }
      } else {
        imageUrl = `${baseUrl}/uploads/${pickDefaultThumbnail(type, title, description)}`;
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
          ? [String(req.body.hiddenClue).trim().slice(0, 300)]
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

      await runVisionAgent({ item: newItem, imageBuffer, mimeType, appendLog });
      store.items.unshift(newItem);

      const { matches, topMatchForVerification } = await runMatcherAgent({
        item: newItem,
        allItems: store.items,
        storeMatches: store.matches,
        appendLog,
      });

      await syncItemToSupabase(newItem);
      await syncMatchesToSupabase(matches);

      const verificationChallenge = await triggerChallengeIfNeeded(topMatchForVerification);

      return res.status(201).json({
        item: getPublicItem(newItem),
        matches,
        verificationChallenge,
        agent_logs: store.agent_logs.slice(0, 20),
      });
    } catch (err) {
      return next(err);
    }
  });

  /**
   * POST /api/items/match/:itemId
   * Runs or re-runs Agent 1 + Agent 2 + Agent 3 on any existing item.
   */
  router.post('/items/match/:itemId', async (req, res, next) => {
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

      const verificationChallenge = await triggerChallengeIfNeeded(topMatchForVerification);

      return res.json({
        item: getPublicItem(item),
        matches,
        verificationChallenge,
        state: withResolvedUrls(getPublicState(), getRequestBaseUrl(req)),
      });
    } catch (err) {
      return next(err);
    }
  });

  /**
   * POST /api/items/verify
   * Evaluates claimant answers via Agent 3 and triggers Agent 4 on pass.
   */
  router.post('/items/verify', async (req, res, next) => {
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

      const normalizedAnswers = (
        Array.isArray(answers) ? answers : [answers?.q1 || '', answers?.q2 || '']
      ).map((ans) => String(ans || '').slice(0, 500));

      const evalResult = await evaluateVerificationAnswers({
        challenge,
        answers: normalizedAnswers,
        foundItem,
        lostItem,
        appendLog,
      });

      let recovery = null;
      if (evalResult.verified) {
        recovery = runRecoveryAgent({ match, lostItem, foundItem, appendLog });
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
      return next(err);
    }
  });

  /**
   * POST /api/items/recover
   * Validates 4-digit Handover PIN and marks item RECOVERED.
   */
  router.post('/items/recover', async (req, res, next) => {
    try {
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
        return res
          .status(400)
          .json({ ...result, state: withResolvedUrls(getPublicState(), getRequestBaseUrl(req)) });
      }

      await syncItemToSupabase(foundItem);
      if (lostItem) await syncItemToSupabase(lostItem);
      if (match) await syncMatchesToSupabase([match]);

      return res.json({
        ...result,
        state: withResolvedUrls(getPublicState(), getRequestBaseUrl(req)),
      });
    } catch (err) {
      return next(err);
    }
  });

  /**
   * POST /api/demo/reset
   * Restores the initial 6 BESTIU campus items.
   */
  router.post('/demo/reset', async (req, res, next) => {
    try {
      const state = await resetDemoStore();
      return res.json({
        ok: true,
        state: withResolvedUrls(state, getRequestBaseUrl(req)),
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
