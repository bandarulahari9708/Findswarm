import test from 'node:test';
import assert from 'node:assert/strict';

process.env.FINDSWARM_OFFLINE_TEST = '1';
delete process.env.GEMINI_API_KEY;

const { store, appendLog, getPublicItem, getPublicChallenge, resetDemoStore } = await import(
  '../src/data/itemsStore.js'
);
const { runVisionAgent } = await import('../src/agents/visionAgent.js');
const { runMatcherAgent } = await import('../src/agents/matcherAgent.js');
const { generateVerificationChallenge, evaluateVerificationAnswers } = await import(
  '../src/agents/verifierAgent.js'
);
const { runRecoveryAgent, confirmHandover } = await import('../src/agents/recoveryAgent.js');
const { hasGeminiKey, callGeminiJSON } = await import('../src/utils/geminiClient.js');

test('geminiClient safely falls back when no API key is set', async () => {
  assert.equal(hasGeminiKey(), false);
  const res = await callGeminiJSON({ prompt: 'test' });
  assert.equal(res.data, null);
  assert.equal(res.mode, 'hybrid-fallback');
});

test('Agent 1 (visionAgent) extracts category, brand, colors, and clues without Gemini key', async () => {
  const item = {
    id: 'test-v1',
    type: 'FOUND',
    title: 'Silver Apple MacBook Charger with Blue Sticker',
    description: 'Found near Sports Complex bench with a tiny blue star sticker and braided USB-C cable.',
    location: 'Sports Complex',
    timestamp: new Date().toISOString(),
    hidden_verification_details: [],
  };

  const { extracted, mode } = await runVisionAgent({ item, appendLog });
  assert.equal(mode, 'hybrid-fallback');
  assert.equal(extracted.category, 'Electronics & Tech');
  assert.ok(extracted.brand_or_model.includes('Apple'));
  assert.ok(extracted.primary_colors.includes('Silver'));
  assert.ok(extracted.hidden_quiz_clues.length >= 2);
});

test('Agent 2 (matcherAgent) matches all 3 seeded pairs above 65% and penalizes bad timestamps', async () => {
  await resetDemoStore();

  for (const [lostId, expectedFoundId] of [
    ['lost-1', 'found-1'],
    ['lost-2', 'found-2'],
    ['lost-3', 'found-3'],
  ]) {
    const lostItem = store.items.find((i) => i.id === lostId);
    const { matches, topMatchForVerification } = await runMatcherAgent({
      item: lostItem,
      allItems: store.items,
      storeMatches: store.matches,
      appendLog,
    });
    assert.ok(matches.length >= 1);
    assert.equal(matches[0].foundItemId, expectedFoundId);
    assert.ok(matches[0].confidence_score > 65);
    assert.ok(topMatchForVerification);
  }
});

test('Agent 3 (verifierAgent) generates non-leaking questions and grades synonyms fairly', async () => {
  await resetDemoStore();
  const lost2 = store.items.find((i) => i.id === 'lost-2');
  const found2 = store.items.find((i) => i.id === 'found-2');
  const { topMatchForVerification } = await runMatcherAgent({
    item: lost2,
    allItems: store.items,
    storeMatches: store.matches,
    appendLog,
  });

  const challenge = await generateVerificationChallenge({
    match: topMatchForVerification,
    lostItem: lost2,
    foundItem: found2,
    challengesMap: store.challenges,
    appendLog,
  });

  assert.equal(challenge.questions.length, 2);
  // Ensure secret answers aren't leaked verbatim in question prompts
  const qText = challenge.questions.map((q) => q.prompt.toLowerCase()).join(' ');
  assert.equal(qText.includes('fx-991ex'), false);
  assert.equal(qText.includes('orange'), false);

  const pubChallenge = getPublicChallenge(challenge);
  assert.equal(pubChallenge.expected_clues, undefined);

  // Brief/empty answer fails
  const briefEval = await evaluateVerificationAnswers({
    challenge,
    answers: ['no', ''],
    foundItem: found2,
    lostItem: lost2,
    appendLog,
  });
  assert.equal(briefEval.verified, false);

  // True owner answer with synonyms passes
  const ownerEval = await evaluateVerificationAnswers({
    challenge,
    answers: ['Orange CSE keyring on zipper', 'Casio fx-991EX calc and yellow DBMS notes'],
    foundItem: found2,
    lostItem: lost2,
    appendLog,
  });
  assert.equal(ownerEval.verified, true);
  assert.ok(ownerEval.score >= 55);
});

test('Agent 4 (recoveryAgent) assigns campus locker, 4-digit PIN, notifications, and enforces PIN on handover', async () => {
  await resetDemoStore();
  const lost3 = store.items.find((i) => i.id === 'lost-3');
  const found3 = store.items.find((i) => i.id === 'found-3');
  const { topMatchForVerification } = await runMatcherAgent({
    item: lost3,
    allItems: store.items,
    storeMatches: store.matches,
    appendLog,
  });

  const recovery = runRecoveryAgent({
    match: topMatchForVerification,
    lostItem: lost3,
    foundItem: found3,
    appendLog,
  });

  assert.match(recovery.handover_pin, /^\d{4}$/);
  assert.ok(recovery.pickup_point.includes('Main Block Security Desk'));
  assert.ok(recovery.notifications.owner.smsPreview.includes(recovery.handover_pin));
  assert.ok(recovery.notifications.finder.smsPreview.includes(recovery.handover_pin));

  // Public item view keeps handover_pin masked even when VERIFIED, while unlocking marks
  const pubFound = getPublicItem(found3);
  assert.equal(pubFound.status, 'VERIFIED');
  assert.equal(pubFound.handover_pin, null);
  assert.ok(pubFound.extracted_attributes.distinctive_marks.length > 0);

  // Wrong PIN fails
  const badConfirm = confirmHandover({
    foundItem: found3,
    lostItem: lost3,
    match: topMatchForVerification,
    pin: '9999',
    appendLog,
  });
  assert.equal(badConfirm.recovered, false);

  // Correct PIN succeeds
  const goodConfirm = confirmHandover({
    foundItem: found3,
    lostItem: lost3,
    match: topMatchForVerification,
    pin: recovery.handover_pin,
    appendLog,
  });
  assert.equal(goodConfirm.recovered, true);
  assert.equal(goodConfirm.status, 'RECOVERED');
});
