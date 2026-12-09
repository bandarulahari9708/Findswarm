import { callGeminiJSON } from '../utils/geminiClient.js';

const CATEGORY_RULES = [
  {
    category: 'Audio / Headphones',
    keywords: ['headphone', 'headphones', 'earbud', 'earbuds', 'airpods', 'sony', 'wh-1000xm4', 'xm4', 'xm5', 'bose', 'jbl', 'anc', 'earcup', 'audio', 'earphone'],
  },
  {
    category: 'Bags & Stationery',
    keywords: ['backpack', 'bag', 'wildcraft', 'calculator', 'casio', 'fx-991ex', 'notebook', 'spiral', 'book', 'pen', 'pouch', 'folder', 'textbook'],
  },
  {
    category: 'ID / Wallet & Cards',
    keywords: ['id', 'card', 'wallet', 'lanyard', 'smart card', 'rfid', 'holder', 'badge', 'license', 'debit', 'credit', 'atm', 'purse'],
  },
  {
    category: 'Electronics & Tech',
    keywords: ['laptop', 'charger', 'phone', 'iphone', 'macbook', 'tablet', 'ipad', 'mouse', 'pendrive', 'usb', 'ssd', 'watch', 'smartwatch', 'powerbank'],
  },
  {
    category: 'Keys & Accessories',
    keywords: ['key', 'keys', 'keychain', 'umbrella', 'glasses', 'spectacles', 'sunglasses', 'bottle', 'flask', 'ring'],
  },
];

const KNOWN_BRANDS = [
  'Sony', 'Apple', 'Wildcraft', 'Casio', 'Samsung', 'JBL', 'Bose', 'Boat',
  'HP', 'Dell', 'Lenovo', 'Logitech', 'Nike', 'Adidas', 'Puma', 'Fossil',
  'Ray-Ban', 'BESTIU', 'SanDisk', 'Anker', 'OnePlus', 'Xiaomi', 'Milton',
];

const COLOR_WORDS = [
  'matte black', 'navy blue', 'royal blue', 'dark grey', 'black', 'blue',
  'navy', 'silver', 'grey', 'gray', 'white', 'red', 'orange', 'yellow',
  'green', 'purple', 'pink', 'brown', 'gold', 'copper', 'transparent', 'clear',
];

function matchesKeyword(text, kw) {
  const escaped = kw.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
}

function extractFallbackAttributes(item) {
  const text = `${item.title} ${item.description}`.toLowerCase();

  let category = 'Personal Item';
  let bestScore = 0;
  for (const rule of CATEGORY_RULES) {
    const score = rule.keywords.reduce((acc, kw) => acc + (matchesKeyword(text, kw) ? 1 : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      category = rule.category;
    }
  }

  const foundBrands = KNOWN_BRANDS.filter((b) => text.includes(b.toLowerCase()));
  const modelMatch = text.match(/\b(wh-?1000xm\d|fx-?991\w*|iphone\s?\d+|macbook\s?\w+|airpods\s?\w*)\b/i);
  const brand_or_model = [foundBrands.join(' / '), modelMatch ? modelMatch[0].toUpperCase() : '']
    .filter(Boolean)
    .join(' ') || `${category} (Unbranded/Generic)`;

  const primary_colors = [];
  for (const c of COLOR_WORDS) {
    if (text.includes(c) && !primary_colors.some((existing) => existing.toLowerCase().includes(c))) {
      primary_colors.push(c.replace(/\b\w/g, (ch) => ch.toUpperCase()));
    }
  }
  if (primary_colors.length === 0) primary_colors.push('Unspecified');

  const markPatterns = [
    /(?:small|tiny|visible|silver|diagonal|minor)?\s*(?:scratch|scuff|crack|dent|mark)[^.,;]*/gi,
    /(?:sticker|decal|barcode|engraving|tag|keychain|lanyard|strap)[^.,;]*/gi,
    /(?:inside|contains|with)\s+(?:a|an)?\s*[^.,;]{4,48}/gi,
  ];

  const distinctive_marks = [];
  for (const pat of markPatterns) {
    const matches = item.description.match(pat) || [];
    for (const m of matches) {
      const cleaned = m.trim().replace(/^with\s+/i, '');
      if (cleaned.length > 5 && !distinctive_marks.includes(cleaned)) {
        distinctive_marks.push(cleaned);
      }
    }
  }
  if (distinctive_marks.length === 0) {
    distinctive_marks.push(`Reported near ${item.location}`);
  }

  const hidden_quiz_clues =
    item.hidden_verification_details && item.hidden_verification_details.length >= 2
      ? item.hidden_verification_details.slice(0, 3)
      : [
          distinctive_marks[0] || `Specific visual wear or mark on the ${category.toLowerCase()}`,
          distinctive_marks[1] || `Secondary accessory, pouch, or contents kept with the item`,
          `Exact campus spot or time window around ${item.location}`,
        ];

  const summary_tags = Array.from(
    new Set(
      text
        .replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !['the', 'and', 'near', 'with', 'for', 'from', 'inside', 'found', 'lost'].includes(w))
    )
  ).slice(0, 14);

  return {
    category,
    brand_or_model,
    primary_colors: primary_colors.slice(0, 4),
    distinctive_marks: distinctive_marks.slice(0, 4),
    hidden_quiz_clues: hidden_quiz_clues.slice(0, 3),
    summary_tags,
  };
}

/**
 * Agent 1 — Vision & Metadata Extraction Agent
 * Uses Gemini 2.5 Flash multimodal (with in-memory Base64 image) or smart fallback.
 */
export async function runVisionAgent({ item, imageBuffer = null, mimeType = null, appendLog }) {
  appendLog({
    agent: 'Agent 1 — Vision & Metadata',
    stage: 'EXTRACTING',
    level: 'info',
    itemId: item.id,
    message: `Analyzing ${item.type} item "${item.title}" (${imageBuffer ? 'multimodal image + metadata' : 'metadata profile'}) at ${item.location}...`,
  });

  const prompt = `You are Agent 1 (Vision & Metadata Extraction Agent) for FindSwarm AI, a university campus Lost & Found system.
Analyze the attached image (if provided) together with the user report below and extract structured identifying attributes.

Report Type: ${item.type}
Title: ${item.title}
Description: ${item.description}
Campus Location: ${item.location}
Timestamp: ${item.timestamp}

Return ONLY valid JSON matching this schema:
{
  "category": "string (e.g., Audio / Headphones, Bags & Stationery, ID / Wallet & Cards, Electronics & Tech, Keys & Accessories)",
  "brand_or_model": "string",
  "primary_colors": ["string"],
  "distinctive_marks": ["scratches, stickers, keychains, visible text, or secondary items"],
  "hidden_quiz_clues": ["2 to 3 specific visual/contextual facts only the true owner would know, used later for anti-fraud quiz"],
  "summary_tags": ["8 to 12 lowercase search keywords"]
}`;

  const { data, mode, reason } = await callGeminiJSON({
    prompt,
    imageBuffer,
    mimeType,
    temperature: 0.15,
  });

  let extracted;
  if (data && data.category && Array.isArray(data.hidden_quiz_clues)) {
    extracted = {
      category: String(data.category),
      brand_or_model: String(data.brand_or_model || 'Unidentified'),
      primary_colors: Array.isArray(data.primary_colors) ? data.primary_colors.map(String) : ['Unspecified'],
      distinctive_marks: Array.isArray(data.distinctive_marks) ? data.distinctive_marks.map(String) : [],
      hidden_quiz_clues: data.hidden_quiz_clues.map(String).slice(0, 3),
      summary_tags: Array.isArray(data.summary_tags) ? data.summary_tags.map((t) => String(t).toLowerCase()) : [],
    };
  } else {
    extracted = extractFallbackAttributes(item);
  }

  item.extracted_attributes = extracted;
  if (!item.hidden_verification_details || item.hidden_verification_details.length === 0) {
    item.hidden_verification_details = extracted.hidden_quiz_clues;
  }

  appendLog({
    agent: 'Agent 1 — Vision & Metadata',
    stage: 'COMPLETE',
    level: 'success',
    itemId: item.id,
    message: `[${mode}] Extracted ${extracted.category} (${extracted.brand_or_model}) | Colors: ${extracted.primary_colors.join(', ')} | ${extracted.hidden_quiz_clues.length} anti-fraud clues indexed.${reason && mode === 'hybrid-fallback' ? '' : ''}`,
  });

  return { extracted, mode };
}
