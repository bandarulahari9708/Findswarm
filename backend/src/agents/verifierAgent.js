import { callGeminiJSON } from '../utils/geminiClient.js';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'there', 'have', 'has', 'was',
  'were', 'inside', 'found', 'left', 'side', 'color', 'colour', 'item', 'from',
  'about', 'very', 'small', 'large', 'some', 'near', 'into', 'onto', 'also',
]);

const SYNONYM_GROUPS = [
  ['scratch', 'scuff', 'scrape', 'mark', 'nick', 'line'],
  ['grey', 'gray', 'charcoal', 'slate'],
  ['blue', 'navy', 'royal', 'cobalt'],
  ['pouch', 'case', 'sleeve', 'holder', 'cover'],
  ['aux', 'cable', 'wire', 'cord', '3.5mm'],
  ['notebook', 'diary', 'notepad', 'book', 'spiral', 'notes'],
  ['calculator', 'calc', 'fx-991ex', 'fx991ex', 'classwiz', 'casio'],
  ['keychain', 'keyring', 'tag', 'charm', 'fob'],
  ['sticker', 'decal', 'label', 'barcode'],
  ['back', 'reverse', 'rear', 'behind'],
  ['transparent', 'clear', 'see-through', 'pvc'],
  ['lanyard', 'strap', 'ribbon', 'neck'],
  ['os', 'dbms', 'operating', 'database'],
];

function expandWithSynonyms(tokens) {
  const expanded = new Set(tokens);
  for (const t of tokens) {
    for (const group of SYNONYM_GROUPS) {
      if (group.includes(t)) {
        for (const syn of group) expanded.add(syn);
      }
    }
  }
  return expanded;
}

function tokenize(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function buildFallbackQuestions(foundItem) {
  const clues =
    foundItem.hidden_verification_details?.length >= 2
      ? foundItem.hidden_verification_details
      : foundItem.extracted_attributes?.hidden_quiz_clues || [];

  const category = (foundItem.extracted_attributes?.category || '').toLowerCase();
  const questions = [];

  if (category.includes('headphone') || category.includes('audio')) {
    questions.push({
      id: 'q1',
      prompt: 'Describe any distinctive physical mark, scratch, or scuff on the headphones and which earcup it is on.',
      hint_topic: 'Physical mark & earcup side',
    });
    questions.push({
      id: 'q2',
      prompt: 'What color carrying pouch or extra accessory was stored with the headphones?',
      hint_topic: 'Carrying case & accessory',
    });
  } else if (category.includes('bag') || category.includes('stationery')) {
    questions.push({
      id: 'q1',
      prompt: 'What distinctive keychain, tag, or color charm is attached to the outside zipper of the bag?',
      hint_topic: 'Exterior keychain / tag',
    });
    questions.push({
      id: 'q2',
      prompt: 'Name the specific calculator model or notebook color & subject written inside the front pocket.',
      hint_topic: 'Interior contents',
    });
  } else if (category.includes('id') || category.includes('wallet') || category.includes('card')) {
    questions.push({
      id: 'q1',
      prompt: 'What color strap/lanyard or sleeve style holds the card?',
      hint_topic: 'Lanyard & sleeve details',
    });
    questions.push({
      id: 'q2',
      prompt: 'What specific sticker, barcode, or department detail appears on the card?',
      hint_topic: 'Card reverse / department detail',
    });
  } else {
    questions.push({
      id: 'q1',
      prompt: 'Describe one unique visual mark, sticker, scratch, or inscription on your item that is not obvious from a distance.',
      hint_topic: 'Distinctive visual mark',
    });
    questions.push({
      id: 'q2',
      prompt: 'What secondary item, accessory, or color detail accompanies this item?',
      hint_topic: 'Secondary detail / accessory',
    });
  }

  return {
    questions,
    expected_clues: clues.length > 0 ? clues : [foundItem.description],
  };
}

/**
 * Agent 3 (Step A) — Ownership Verification Challenge Generator
 * Anti-fraud gate that creates 2 targeted questions from hidden_quiz_clues without leaking answers.
 */
export async function generateVerificationChallenge({ match, lostItem, foundItem, challengesMap, appendLog }) {
  const existing = challengesMap.get(match.matchId);
  if (existing && existing.status === 'VERIFIED') {
    return existing;
  }

  const clues =
    foundItem.hidden_verification_details?.length > 0
      ? foundItem.hidden_verification_details
      : foundItem.extracted_attributes?.hidden_quiz_clues || [foundItem.description];

  appendLog({
    agent: 'Agent 3 — Ownership Verifier',
    stage: 'CHALLENGE_GENERATING',
    level: 'info',
    itemId: foundItem.id,
    matchId: match.matchId,
    message: `Activating Anti-Fraud Gate for "${foundItem.title}". Generating 2 hidden-clue challenge questions for claimant verification...`,
  });

  const prompt = `You are Agent 3 (Ownership Verification Agent) for FindSwarm AI.
Your job is to prevent fraudulent claims by generating EXACTLY 2 targeted verification questions for a student claiming a FOUND item.

Found Item Title: ${foundItem.title}
Found Item Category: ${foundItem.extracted_attributes?.category || 'General'}
Hidden Verification Clues (SECRET — DO NOT reveal these answers in the questions!):
${JSON.stringify(clues)}

Rules:
- Ask 2 concise, direct questions that ONLY the real owner could answer based on the hidden clues.
- NEVER reveal the answer, color, sticker name, or exact mark inside the question text.
- Return ONLY valid JSON:
{
  "questions": [
    { "id": "q1", "prompt": "Question 1 text", "hint_topic": "2-4 word topic" },
    { "id": "q2", "prompt": "Question 2 text", "hint_topic": "2-4 word topic" }
  ]
}`;

  const { data, mode } = await callGeminiJSON({ prompt, temperature: 0.2 });

  const fallback = buildFallbackQuestions(foundItem);
  const questions =
    data && Array.isArray(data.questions) && data.questions.length >= 2
      ? data.questions.slice(0, 2).map((q, idx) => ({
          id: q.id || `q${idx + 1}`,
          prompt: String(q.prompt),
          hint_topic: String(q.hint_topic || `Clue #${idx + 1}`),
        }))
      : fallback.questions;

  const challenge = {
    matchId: match.matchId,
    lostItemId: lostItem.id,
    foundItemId: foundItem.id,
    status: 'PENDING',
    questions,
    expected_clues: clues,
    ai_mode: mode,
    createdAt: new Date().toISOString(),
  };

  challengesMap.set(match.matchId, challenge);

  appendLog({
    agent: 'Agent 3 — Ownership Verifier',
    stage: 'CHALLENGE_READY',
    level: 'info',
    itemId: foundItem.id,
    matchId: match.matchId,
    message: `[${mode}] Issued 2 anti-fraud verification questions for match ${match.matchId}. Awaiting claimant answers.`,
  });

  return challenge;
}

function evaluateAnswersFallback(challenge, answers) {
  const combinedAnswers = answers.map((a) => String(a || '').trim()).join(' ');
  if (combinedAnswers.length < 4) {
    return {
      verified: false,
      score: 10,
      feedback: 'Answers are too brief. Please provide specific visual details (marks, colors, contents, or accessories).',
    };
  }

  const answerTokens = expandWithSynonyms(tokenize(combinedAnswers));
  const clues = challenge.expected_clues || [];

  let totalHitRatio = 0;
  const matchedClues = [];

  for (const clue of clues) {
    const clueTokens = tokenize(clue);
    if (clueTokens.length === 0) continue;
    const hits = clueTokens.filter((ct) => answerTokens.has(ct));
    const ratio = hits.length / Math.max(1, Math.min(4, clueTokens.length));
    totalHitRatio += Math.min(1, ratio);
    if (hits.length >= 1) {
      matchedClues.push(hits.slice(0, 3).join('/'));
    }
  }

  const normalizedScore = Math.min(
    98,
    Math.round((totalHitRatio / Math.max(1, clues.length)) * 100)
  );
  const verified = normalizedScore >= 55;

  return {
    verified,
    score: normalizedScore,
    feedback: verified
      ? `Ownership verified (${normalizedScore}% semantic clue alignment across: ${matchedClues.join(', ') || 'visual attributes'}). Proceeding to secure handover.`
      : `Verification failed (${normalizedScore}% match; minimum 55% required). Your answers did not sufficiently match the hidden item markers or secondary contents.`,
  };
}

/**
 * Agent 3 (Step B) — Semantic Answer Evaluation
 */
export async function evaluateVerificationAnswers({ challenge, answers, foundItem, lostItem, appendLog }) {
  appendLog({
    agent: 'Agent 3 — Ownership Verifier',
    stage: 'GRADING',
    level: 'info',
    itemId: foundItem.id,
    matchId: challenge.matchId,
    message: `Evaluating claimant's free-text answers against ${challenge.expected_clues.length} hidden item clues...`,
  });

  const prompt = `You are Agent 3 (Ownership Verification Agent) for FindSwarm AI.
Grade whether the claimant's answers prove true ownership of the found item.

Found Item: ${foundItem.title}
Description: ${foundItem.description}
Hidden Ground-Truth Clues:
${JSON.stringify(challenge.expected_clues)}

Questions Asked:
${JSON.stringify(challenge.questions)}

Claimant Answers:
${JSON.stringify(answers)}

Grading Guidelines:
- Evaluate semantic meaning, synonyms, and partial recall fairly (e.g., "grey pouch with wire" matches "dark grey zip pouch with AUX cable"; "orange tag" matches "orange CSE keychain").
- Reject vague guesses, wrong colors, or fabricated details.
- Set verified = true if score >= 65.

Return ONLY valid JSON:
{
  "verified": true or false,
  "score": 0-100,
  "feedback": "1-2 clear sentences explaining why the claim passed or failed"
}`;

  const { data, mode } = await callGeminiJSON({ prompt, temperature: 0.1 });

  let result;
  if (data && typeof data.verified === 'boolean' && typeof data.score === 'number') {
    result = {
      verified: data.verified,
      score: Math.max(0, Math.min(100, Math.round(data.score))),
      feedback: String(data.feedback || ''),
    };
  } else {
    result = evaluateAnswersFallback(challenge, answers);
  }

  challenge.status = result.verified ? 'VERIFIED' : 'FAILED';
  challenge.score = result.score;
  challenge.feedback = result.feedback;

  appendLog({
    agent: 'Agent 3 — Ownership Verifier',
    stage: result.verified ? 'VERIFIED' : 'REJECTED',
    level: result.verified ? 'success' : 'error',
    itemId: foundItem.id,
    matchId: challenge.matchId,
    message: `[${mode}] Verification ${result.verified ? 'PASSED' : 'FAILED'} (${result.score}%). ${result.feedback}`,
  });

  return { ...result, mode };
}
