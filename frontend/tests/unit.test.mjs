import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const srcRoot = path.resolve('src');

function loadTs(relPath) {
  const abs = path.join(srcRoot, relPath);
  const code = fs.readFileSync(abs, 'utf8');
  const compiled = ts.transpileModule(code, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;
  const mod = { exports: {} };
  const customRequire = (spec) => {
    if (spec.startsWith('@/')) {
      return loadTs(`${spec.slice(2)}.ts`);
    }
    return require(spec);
  };
  new Function('require', 'module', 'exports', compiled)(customRequire, mod, mod.exports);
  return mod.exports;
}

const { validateEmailAddress, validateStrongPassword } = loadTs('lib/authValidation.ts');
const { selectDashboardMetrics } = loadTs('lib/metricsSelector.ts');
const {
  buildEvidenceTags,
  getUserFacingMatchLabel,
  resolveSimulationAnswers,
} = loadTs('lib/matchEvidence.ts');

test('validateEmailAddress rejects invalid formats and disposable domains', () => {
  assert.ok(validateEmailAddress('not-an-email'));
  assert.match(validateEmailAddress('student@test.com'), /not allowed/i);
  assert.match(validateEmailAddress('fake@mailinator.com'), /not allowed/i);
  assert.equal(validateEmailAddress('student.bestiu@gmail.com'), null);
});

test('validateStrongPassword enforces uppercase, lowercase, digit, and length >= 8', () => {
  assert.match(validateStrongPassword('Short1'), /at least 8/i);
  assert.match(validateStrongPassword('alllowercase1'), /uppercase/i);
  assert.match(validateStrongPassword('ALLUPPERCASE1'), /lowercase/i);
  assert.match(validateStrongPassword('NoDigitsHere'), /number/i);
  assert.equal(validateStrongPassword('CampusPass2026'), null);
});

test('selectDashboardMetrics reconciles counts consistently without double-counting pairs', () => {
  const mockState = {
    foundItems: [
      { id: 'f1', status: 'RECOVERED' },
      { id: 'f2', status: 'MATCH_FOUND' },
      { id: 'f3', status: 'OPEN' },
    ],
    lostItems: [
      { id: 'l1', status: 'RECOVERED' },
      { id: 'l2', status: 'MATCH_FOUND' },
      { id: 'l3', status: 'OPEN' },
    ],
    matches: [
      { matchId: 'm1', foundItemId: 'f1', confidence_score: 96, status: 'RECOVERED' },
      { matchId: 'm1', foundItemId: 'f1', confidence_score: 96, status: 'RECOVERED' }, // duplicate guard
      { matchId: 'm2', foundItemId: 'f2', confidence_score: 99, status: 'VERIFICATION_REQUIRED' },
    ],
    challenges: [{ matchId: 'm2' }],
    agent_logs: [],
    campus_locations: [],
  };

  const metrics = selectDashboardMetrics(mockState);
  assert.equal(metrics.totalItems, 6);
  assert.equal(metrics.foundCount, 3);
  assert.equal(metrics.lostCount, 3);
  assert.equal(metrics.allMatches.length, 2);
  assert.equal(metrics.actionRequiredMatches.length, 1);
  assert.equal(metrics.recoveredMatches.length, 1);
  assert.equal(metrics.verifiedOrRecoveredCasesCount, 1);
  assert.equal(metrics.highConfidenceCount, 2);
  assert.equal(metrics.matchesTabBadgeCount, 1);
});

test('matchEvidence helpers produce transparent evidence tags and user-facing labels', () => {
  const match = {
    matchId: 'm-calc',
    lostItemId: 'l2',
    foundItemId: 'f2',
    lostTitle: 'Lost Scientific Calculator & Blue Bag',
    foundTitle: 'Blue Wildcraft Backpack with Calculator & Notebook',
    lostLocation: 'CSE Lab Block B',
    foundLocation: 'Central Library 2nd Floor',
    confidence_score: 99,
    matching_attributes: ['Color match: Blue', 'Brand: Casio'],
    location_proximity: 'Adjacent Academic Wing',
    time_alignment: 'Aligned within 2h window',
    status: 'VERIFICATION_REQUIRED',
  };

  const tags = buildEvidenceTags(match).map((t) => t.label);
  assert.ok(tags.includes('Shared Item: Calculator & Bag'));
  assert.ok(tags.includes('Color: Blue'));
  assert.ok(tags.includes('Nearby Campus Zone'));
  assert.ok(tags.includes('Time Window Aligned'));
  assert.equal(getUserFacingMatchLabel(match), 'High-Confidence Match');

  const ownerSim = resolveSimulationAnswers(match, 'owner');
  assert.match(ownerSim[1], /Casio fx-991EX/i);
  const impostorSim = resolveSimulationAnswers(match, 'impostor');
  assert.match(impostorSim[0], /No marks/i);
});
