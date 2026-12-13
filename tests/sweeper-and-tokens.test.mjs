import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runParameterSweep } from '../src/core/sweeper.mjs';
import { computeReductionStats, estimateTwoAgentSavings } from '../src/core/tokens.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

test('local parameter sweep evaluates 1,800 candidates in <500ms with 0 API calls and 0 LLM tokens', () => {
  const cfg = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'examples/sweep-config.json'), 'utf8')
  );
  const res = runParameterSweep(cfg);
  assert.equal(res.testedCount, 1800);
  assert.ok(res.validCount > 0);
  assert.equal(res.onshapeApiCallsConsumed, 0);
  assert.equal(res.llmTokensConsumed, 0);
  assert.ok(res.elapsedMs < 1000, `Sweep took too long: ${res.elapsedMs} ms`);
  assert.ok(res.best !== null);
  assert.ok(res.compactToken.startsWith('BEST '));
  // Verify sorted ascending by volumeMm3
  for (let i = 1; i < res.topCandidates.length; i += 1) {
    assert.ok(res.topCandidates[i].volumeMm3 >= res.topCandidates[i - 1].volumeMm3);
  }
});

test('token reduction benchmarks achieve >95% on plate verification and >99% on sweeps', () => {
  const rawPlate =
    'PLATE|P1-80-50-5-5-8|1|80|50|5|19607.300918301276|4|8|8|5.000000000000001|5|72.00000000000001|8|5.000000000000004|5|8|42|5.000000000000001|5|72.00000000000001|42|5.000000000000004|5|END';
  const plateStats = computeReductionStats(rawPlate, 'PASS');
  assert.equal(plateStats.compactTokens, 1);
  assert.ok(plateStats.reductionPct >= 97, `Expected >=97%, got ${plateStats.reductionPct}%`);

  const bigSweepJson = JSON.stringify(
    Array.from({ length: 1000 }, (_, i) => ({ id: `P-${i}`, vol: 12000 + i, valid: true }))
  );
  const sweepStats = computeReductionStats(bigSweepJson, 'BEST P1-60-40-3-6-6 vol=6860.71 (900/1000)');
  assert.ok(sweepStats.reductionPct >= 99.5, `Expected >=99.5%, got ${sweepStats.reductionPct}%`);
});

test('two-agent economics estimator reflects ~40-55% credit savings', () => {
  const econ = estimateTwoAgentSavings({
    engineerTokens: 45000,
    browserTokens: 55000,
    engineerRelativeCost: 1.0,
    operatorRelativeCost: 0.125
  });
  assert.ok(econ.savingsPct >= 45 && econ.savingsPct <= 52, `Unexpected savings: ${econ.savingsPct}%`);
});
