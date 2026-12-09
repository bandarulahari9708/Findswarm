import { callGeminiJSON } from '../utils/geminiClient.js';

// Campus proximity graph (0 = far, 1 = same/adjacent)
const LOCATION_PROXIMITY = {
  'Central Library 2nd Floor': {
    'Central Library 2nd Floor': 1.0,
    'Auditorium Lobby': 0.72,
    'Main Cafeteria': 0.55,
    'CSE Lab Block B': 0.5,
    'Main Gate Security Desk': 0.45,
    'Sports Complex': 0.3,
  },
  'CSE Lab Block B': {
    'CSE Lab Block B': 1.0,
    'Auditorium Lobby': 0.8,
    'Main Cafeteria': 0.65,
    'Central Library 2nd Floor': 0.5,
    'Main Gate Security Desk': 0.4,
    'Sports Complex': 0.35,
  },
  'Main Cafeteria': {
    'Main Cafeteria': 1.0,
    'Sports Complex': 0.78,
    'Auditorium Lobby': 0.72,
    'CSE Lab Block B': 0.65,
    'Central Library 2nd Floor': 0.55,
    'Main Gate Security Desk': 0.5,
  },
  'Auditorium Lobby': {
    'Auditorium Lobby': 1.0,
    'CSE Lab Block B': 0.8,
    'Main Cafeteria': 0.72,
    'Central Library 2nd Floor': 0.72,
    'Main Gate Security Desk': 0.6,
    'Sports Complex': 0.45,
  },
  'Sports Complex': {
    'Sports Complex': 1.0,
    'Main Cafeteria': 0.78,
    'Main Gate Security Desk': 0.55,
    'Auditorium Lobby': 0.45,
    'CSE Lab Block B': 0.35,
    'Central Library 2nd Floor': 0.3,
  },
  'Main Gate Security Desk': {
    'Main Gate Security Desk': 1.0,
    'Auditorium Lobby': 0.6,
    'Sports Complex': 0.55,
    'Main Cafeteria': 0.5,
    'Central Library 2nd Floor': 0.45,
    'CSE Lab Block B': 0.4,
  },
};

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'near', 'with', 'from', 'inside', 'lost', 'found',
  'my', 'its', 'was', 'were', 'this', 'that', 'around', 'between', 'after',
  'before', 'during', 'floor', 'block', 'main', 'campus', 'bestiu', 'item',
]);

function tokenize(str) {
  return (str || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function getProximity(locA, locB) {
  if (!locA || !locB) return 0.4;
  if (locA === locB) return 1.0;
  return LOCATION_PROXIMITY[locA]?.[locB] ?? 0.4;
}

function evaluateTimeAlignment(lostItem, foundItem) {
  const lostMs = new Date(lostItem.timestamp).getTime();
  const foundMs = new Date(foundItem.timestamp).getTime();
  if (Number.isNaN(lostMs) || Number.isNaN(foundMs)) {
    return { score: 0.6, label: 'Timestamp aligned' };
  }
  const diffHours = (foundMs - lostMs) / (1000 * 60 * 60);
  if (diffHours >= 0 && diffHours <= 12) {
    return { score: 1.0, label: `Found ${diffHours.toFixed(1)}h after lost window` };
  }
  if (diffHours > 12 && diffHours <= 72) {
    return { score: 0.85, label: `Found ${Math.round(diffHours)}h after lost window` };
  }
  if (diffHours > -3 && diffHours < 0) {
    return { score: 0.72, label: 'Within ±3h reporting clock tolerance' };
  }
  return { score: 0.25, label: 'Found timestamp predates lost report significantly' };
}

function scorePairDeterministic(lostItem, foundItem) {
  const attrA = lostItem.extracted_attributes || {};
  const attrB = foundItem.extracted_attributes || {};
  const matchingAttributes = [];

  // 1. Category match (0-25 pts)
  let categoryScore = 0;
  if (attrA.category && attrB.category && attrA.category === attrB.category) {
    categoryScore = 25;
    matchingAttributes.push(`Category: ${attrB.category}`);
  }

  // 2. Semantic + brand + distinctive tokens (0-42 pts)
  const tokensA = new Set([
    ...tokenize(lostItem.title),
    ...tokenize(lostItem.description),
    ...tokenize(attrA.brand_or_model),
    ...(attrA.summary_tags || []),
  ]);
  const tokensB = new Set([
    ...tokenize(foundItem.title),
    ...tokenize(foundItem.description),
    ...tokenize(attrB.brand_or_model),
    ...(attrB.summary_tags || []),
  ]);

  const sharedTokens = [...tokensA].filter((t) => tokensB.has(t));
  const unionSize = new Set([...tokensA, ...tokensB]).size || 1;
  const jaccard = sharedTokens.length / unionSize;
  const overlapRatio = sharedTokens.length / Math.max(1, Math.min(tokensA.size, tokensB.size));
  const semanticScore = Math.min(42, Math.round(jaccard * 55 + overlapRatio * 30));

  if (sharedTokens.length > 0) {
    matchingAttributes.push(`Shared cues: ${sharedTokens.slice(0, 5).join(', ')}`);
  }

  // 3. Color overlap (0-13 pts)
  const colorsA = (attrA.primary_colors || []).map((c) => c.toLowerCase());
  const colorsB = (attrB.primary_colors || []).map((c) => c.toLowerCase());
  const sharedColors = colorsA.filter((ca) =>
    colorsB.some((cb) => ca.includes(cb) || cb.includes(ca))
  );
  const colorScore = sharedColors.length > 0 ? Math.min(13, 8 + sharedColors.length * 3) : 0;
  if (sharedColors.length > 0) {
    matchingAttributes.push(`Color match: ${sharedColors.join(', ')}`);
  }

  // 4. Location proximity (0-12 pts)
  const prox = getProximity(lostItem.location, foundItem.location);
  const locationScore = Math.round(prox * 12);
  const locationLabel =
    prox >= 0.95
      ? `Exact location (${foundItem.location})`
      : prox >= 0.7
        ? `Adjacent corridor (${lostItem.location} ↔ ${foundItem.location})`
        : `Cross-campus (${lostItem.location} ↔ ${foundItem.location})`;
  if (prox >= 0.7) {
    matchingAttributes.push(locationLabel);
  }

  // 5. Timestamp alignment (0-10 pts)
  const timeEval = evaluateTimeAlignment(lostItem, foundItem);
  const timeScore = Math.round(timeEval.score * 10);
  if (timeEval.score >= 0.7) {
    matchingAttributes.push(timeEval.label);
  }

  const total = Math.max(5, Math.min(99, categoryScore + semanticScore + colorScore + locationScore + timeScore));

  return {
    confidence_score: total,
    matching_attributes: matchingAttributes.slice(0, 5),
    location_proximity: locationLabel,
    time_alignment: timeEval.label,
    reasoning:
      total >= 65
        ? `Strong cross-modal alignment across ${attrB.category || 'item type'}, shared descriptors (${sharedTokens.slice(0, 3).join(', ')}), ${locationLabel.toLowerCase()}, and ${timeEval.label.toLowerCase()}.`
        : `Partial similarity (${sharedTokens.slice(0, 2).join(', ') || 'weak visual overlap'}); below 65% autonomous trigger threshold.`,
  };
}

/**
 * Agent 2 — Cross-Modal Semantic Matcher Agent
 * Compares the target item against all opposite-type items.
 */
export async function runMatcherAgent({ item, allItems, storeMatches, appendLog }) {
  const targetType = item.type === 'LOST' ? 'FOUND' : 'LOST';
  const candidates = allItems.filter(
    (other) => other.type === targetType && other.status !== 'RECOVERED'
  );

  appendLog({
    agent: 'Agent 2 — Cross-Modal Matcher',
    stage: 'MATCHING',
    level: 'info',
    itemId: item.id,
    message: `Scanning ${candidates.length} active ${targetType} reports across visual attributes, semantics, BESTIU location proximity, and timestamp alignment...`,
  });

  if (candidates.length === 0) {
    appendLog({
      agent: 'Agent 2 — Cross-Modal Matcher',
      stage: 'NO_CANDIDATES',
      level: 'warning',
      itemId: item.id,
      message: `No active ${targetType} items available to match yet.`,
    });
    return { matches: [], topMatchForVerification: null };
  }

  // Compute deterministic baseline scores first
  const baselineResults = candidates.map((cand) => {
    const lostItem = item.type === 'LOST' ? item : cand;
    const foundItem = item.type === 'FOUND' ? item : cand;
    const baseline = scorePairDeterministic(lostItem, foundItem);
    return {
      lostItem,
      foundItem,
      cand,
      ...baseline,
    };
  });

  // Optionally enhance top 3 candidates with Gemini 2.5 Flash semantic scoring
  const topShortlist = [...baselineResults]
    .sort((a, b) => b.confidence_score - a.confidence_score)
    .slice(0, 3);

  const prompt = `You are Agent 2 (Cross-Modal Semantic Matcher Agent) for FindSwarm AI at BESTIU Campus.
Evaluate the submitted ${item.type} item against the candidate ${targetType} items.
Consider: visual/brand attributes, color, distinctive marks, campus location proximity, and whether the FOUND timestamp aligns with or follows the LOST timestamp.

Submitted Item (${item.id}):
${JSON.stringify({
  type: item.type,
  title: item.title,
  description: item.description,
  location: item.location,
  timestamp: item.timestamp,
  extracted_attributes: item.extracted_attributes,
})}

Candidates:
${JSON.stringify(
  topShortlist.map((c) => ({
    candidateId: c.cand.id,
    type: c.cand.type,
    title: c.cand.title,
    description: c.cand.description,
    location: c.cand.location,
    timestamp: c.cand.timestamp,
    extracted_attributes: c.cand.extracted_attributes,
  }))
)}

Return ONLY valid JSON:
{
  "evaluations": [
    {
      "candidateId": "string",
      "confidence_score": 0-100,
      "matching_attributes": ["short list of matching attributes"],
      "reasoning": "1-2 concise sentences explaining why it matches or does not match"
    }
  ]
}`;

  const { data: geminiData, mode } = await callGeminiJSON({ prompt, temperature: 0.1 });

  const mergedResults = baselineResults.map((base) => {
    const aiEval = geminiData?.evaluations?.find((e) => e.candidateId === base.cand.id);
    const finalScore =
      aiEval && typeof aiEval.confidence_score === 'number'
        ? Math.round(aiEval.confidence_score * 0.65 + base.confidence_score * 0.35)
        : base.confidence_score;

    const matchingAttributes =
      aiEval && Array.isArray(aiEval.matching_attributes) && aiEval.matching_attributes.length > 0
        ? aiEval.matching_attributes.map(String).slice(0, 5)
        : base.matching_attributes;

    const reasoning =
      aiEval && aiEval.reasoning ? String(aiEval.reasoning) : base.reasoning;

    const matchId = `match-${base.lostItem.id}-${base.foundItem.id}`;

    return {
      matchId,
      lostItemId: base.lostItem.id,
      foundItemId: base.foundItem.id,
      lostTitle: base.lostItem.title,
      foundTitle: base.foundItem.title,
      lostImageUrl: base.lostItem.imageUrl,
      foundImageUrl: base.foundItem.imageUrl,
      lostLocation: base.lostItem.location,
      foundLocation: base.foundItem.location,
      confidence_score: Math.max(0, Math.min(99, finalScore)),
      matching_attributes: matchingAttributes,
      location_proximity: base.location_proximity,
      time_alignment: base.time_alignment,
      reasoning,
      ai_mode: mode,
      status: finalScore > 65 ? 'VERIFICATION_REQUIRED' : 'CANDIDATE',
      updatedAt: new Date().toISOString(),
    };
  });

  // Sort descending and filter meaningful candidates (>= 30%)
  const rankedMatches = mergedResults
    .filter((m) => m.confidence_score >= 30)
    .sort((a, b) => b.confidence_score - a.confidence_score);

  // Upsert into global store.matches while preserving existing VERIFIED/RECOVERED match statuses
  for (const m of rankedMatches) {
    const existingIdx = storeMatches.findIndex((ex) => ex.matchId === m.matchId);
    if (existingIdx >= 0) {
      const existing = storeMatches[existingIdx];
      if (existing.status === 'VERIFIED' || existing.status === 'RECOVERED') {
        m.status = existing.status;
      }
      storeMatches[existingIdx] = m;
    } else {
      storeMatches.unshift(m);
    }
  }

  const topMatch = rankedMatches[0] || null;
  let topMatchForVerification = null;

  if (topMatch && topMatch.confidence_score > 65) {
    const matchedLost = allItems.find((i) => i.id === topMatch.lostItemId);
    const matchedFound = allItems.find((i) => i.id === topMatch.foundItemId);
    if (matchedLost && matchedLost.status === 'OPEN') matchedLost.status = 'MATCH_FOUND';
    if (matchedFound && matchedFound.status === 'OPEN') matchedFound.status = 'MATCH_FOUND';

    topMatchForVerification = topMatch;

    appendLog({
      agent: 'Agent 2 — Cross-Modal Matcher',
      stage: 'MATCH_FOUND',
      level: 'success',
      itemId: item.id,
      matchId: topMatch.matchId,
      message: `[${mode}] High-confidence match (${topMatch.confidence_score}%) between "${topMatch.lostTitle}" & "${topMatch.foundTitle}". Threshold >65% exceeded — triggering Agent 3 Anti-Fraud Verification!`,
    });
  } else {
    appendLog({
      agent: 'Agent 2 — Cross-Modal Matcher',
      stage: 'NO_HIGH_MATCH',
      level: 'warning',
      itemId: item.id,
      message: topMatch
        ? `Best candidate "${topMatch.foundTitle}" scored ${topMatch.confidence_score}% (below 65% auto-verification threshold). Monitoring incoming reports.`
        : `No matches above 30% confidence found yet. Item remains indexed in live swarm memory.`,
    });
  }

  return {
    matches: rankedMatches,
    topMatchForVerification,
  };
}
