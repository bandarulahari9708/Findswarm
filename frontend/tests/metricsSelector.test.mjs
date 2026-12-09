import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

// Transpile metricsSelector.ts on the fly so Node's native test runner can execute it directly
const selectorPath = path.resolve('src/lib/metricsSelector.ts');
const tsSource = fs.readFileSync(selectorPath, 'utf8');
const jsOutput = ts.transpileModule(tsSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;

const mod = { exports: {} };
vm.runInNewContext(jsOutput, { module: mod, exports: mod.exports });
const { selectDashboardMetrics } = mod.exports;

test('selectDashboardMetrics handles null state gracefully', () => {
  const m = selectDashboardMetrics(null);
  assert.equal(m.totalItems, 0);
  assert.equal(m.highConfidenceCount, 0);
  assert.equal(m.verifiedOrRecoveredCasesCount, 0);
  assert.equal(m.matchesTabBadgeCount, 0);
});

test('selectDashboardMetrics reconciles paired items vs unique verified/recovered cases', () => {
  const sampleState = {
    foundItems: [
      { id: 'found-1', status: 'RECOVERED' },
      { id: 'found-2', status: 'VERIFIED' },
      { id: 'found-3', status: 'OPEN' },
    ],
    lostItems: [
      { id: 'lost-1', status: 'RECOVERED' },
      { id: 'lost-2', status: 'VERIFIED' },
      { id: 'lost-3', status: 'OPEN' },
    ],
    matches: [
      { matchId: 'm1', foundItemId: 'found-1', lostItemId: 'lost-1', confidence_score: 99, status: 'RECOVERED' },
      { matchId: 'm1', foundItemId: 'found-1', lostItemId: 'lost-1', confidence_score: 99, status: 'RECOVERED' }, // duplicate
      { matchId: 'm2', foundItemId: 'found-2', lostItemId: 'lost-2', confidence_score: 96, status: 'VERIFIED' },
      { matchId: 'm3', foundItemId: 'found-3', lostItemId: 'lost-3', confidence_score: 52, status: 'CANDIDATE' },
    ],
    challenges: [{ matchId: 'm1' }, { matchId: 'm2' }],
  };

  const m = selectDashboardMetrics(sampleState);
  assert.equal(m.totalItems, 6);
  assert.equal(m.foundCount, 3);
  assert.equal(m.lostCount, 3);
  assert.equal(m.allMatches.length, 3); // deduplicated
  assert.equal(m.highConfidenceCount, 2);
  assert.equal(m.challengesCount, 2);
  // 2 paired cases (not 4 items!)
  assert.equal(m.verifiedOrRecoveredCasesCount, 2);
  assert.equal(m.recoveredMatches.length, 1);
  assert.equal(m.verifiedPendingHandoverMatches.length, 1);
  assert.equal(m.actionRequiredMatches.length, 1);
  assert.equal(m.matchesTabBadgeCount, 1);
});
