import { GoogleGenAI } from '@google/genai';

const SUPPORTED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
]);

let cachedClient = null;
let cachedKey = null;

export function hasGeminiKey() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

function getClient() {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  if (!cachedClient || cachedKey !== key) {
    cachedClient = new GoogleGenAI({ apiKey: key });
    cachedKey = key;
  }
  return cachedClient;
}

function stripJsonFences(rawText) {
  if (!rawText) return '';
  return rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

/**
 * Invokes Gemini 2.5 Flash in structured JSON mode.
 * Converts any supplied raster imageBuffer to Base64 in memory without external storage.
 * Returns parsed JSON or null if API key is missing or call fails (triggering deterministic fallback).
 */
export async function callGeminiJSON({ prompt, imageBuffer = null, mimeType = null, temperature = 0.2 }) {
  const ai = getClient();
  if (!ai) {
    return { data: null, mode: 'hybrid-fallback', reason: 'No GEMINI_API_KEY configured' };
  }

  try {
    const parts = [{ text: prompt }];

    if (imageBuffer && mimeType && SUPPORTED_IMAGE_MIME_TYPES.has(mimeType.toLowerCase())) {
      const normalizedMime = mimeType.toLowerCase() === 'image/jpg' ? 'image/jpeg' : mimeType.toLowerCase();
      parts.push({
        inlineData: {
          mimeType: normalizedMime,
          data: imageBuffer.toString('base64'),
        },
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts }],
      config: {
        temperature,
        responseMimeType: 'application/json',
      },
    });

    const text = stripJsonFences(response.text);
    const parsed = JSON.parse(text);
    return { data: parsed, mode: 'gemini-2.5-flash' };
  } catch (err) {
    return {
      data: null,
      mode: 'hybrid-fallback',
      reason: err?.message || 'Gemini API request failed',
    };
  }
}
