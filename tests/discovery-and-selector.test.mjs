import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { discoverEnvironment } from '../src/core/discovery.mjs';
import { selectOperatorModel } from '../src/core/model-selector.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const CLI = path.join(REPO_ROOT, 'src/cli.mjs');
const INSTALLER = path.join(REPO_ROOT, 'scripts/install.mjs');

test('discoverEnvironment detects active harness signals safely without leaking API secrets', () => {
  const secretSentinel = 'sk-super-secret-value-never-leak';
  const info = discoverEnvironment({
    cwd: REPO_ROOT,
    env: {
      PATH: process.env.PATH,
      CODEX_HOME: '/tmp/fake-codex',
      OPENAI_API_KEY: secretSentinel
    }
  });

  assert.equal(info.primaryHarness, 'codex');
  assert.equal(info.providers.labSignals.openai, true);
  const serialized = JSON.stringify(info);
  assert.ok(!serialized.includes(secretSentinel), 'Discovery output must NEVER expose API secret values');
});

test('selectOperatorModel ranks by cost-per-performance, excludes unavailable/non-vision models, and preserves user-controlled Engineer', () => {
  const candidates = [
    {
      id: 'unavailable-miracle-model',
      lab: 'openai',
      availableInHarness: false,
      supportsVision: true,
      inputCostPer1M: 0.05,
      outputCostPer1M: 0.1,
      visionScore: 99,
      computerUseScore: 99
    },
    {
      id: 'text-only-budget',
      lab: 'openai',
      availableInHarness: true,
      supportsVision: false,
      inputCostPer1M: 0.05,
      outputCostPer1M: 0.1,
      visionScore: 0,
      computerUseScore: 10
    },
    {
      id: 'expensive-frontier',
      lab: 'openai',
      availableInHarness: true,
      supportsVision: true,
      supportsComputerUse: true,
      inputCostPer1M: 5.0,
      cachedInputCostPer1M: 0.5,
      outputCostPer1M: 25.0,
      visionScore: 93,
      computerUseScore: 94,
      speedScore: 70,
      reliabilityScore: 94
    },
    {
      id: 'balanced-visual-operator',
      lab: 'openai',
      availableInHarness: true,
      supportsVision: true,
      supportsComputerUse: true,
      inputCostPer1M: 0.35,
      cachedInputCostPer1M: 0.04,
      outputCostPer1M: 1.5,
      visionScore: 87,
      computerUseScore: 89,
      speedScore: 90,
      reliabilityScore: 87,
      sourceUrl: 'https://example.com/pricing'
    },
    {
      id: 'google-visual-fast',
      lab: 'google',
      availableInHarness: true,
      supportsVision: true,
      supportsComputerUse: true,
      inputCostPer1M: 0.25,
      cachedInputCostPer1M: 0.03,
      outputCostPer1M: 1.2,
      visionScore: 86,
      computerUseScore: 87,
      speedScore: 93,
      reliabilityScore: 86
    }
  ];

  // Unfiltered lab: should pick best cost-per-performance available visual model (excludes unavailable + text-only)
  const anyLab = selectOperatorModel(candidates, { mode: 'supervised_browser_operator' });
  assert.equal(anyLab.engineerPolicy.mode, 'user_configured');
  assert.equal(anyLab.engineerPolicy.model, 'user_choice');
  assert.ok(
    ['balanced-visual-operator', 'google-visual-fast'].includes(anyLab.selectedOperator.id),
    `Expected high-value visual model, got ${anyLab.selectedOperator.id}`
  );
  assert.ok(anyLab.excludedCandidates.some((e) => e.id === 'unavailable-miracle-model'));
  assert.ok(anyLab.excludedCandidates.some((e) => e.id === 'text-only-budget'));

  // User-selected lab = openai: must ONLY select from openai
  const openaiOnly = selectOperatorModel(candidates, {
    mode: 'supervised_browser_operator',
    lab: 'openai'
  });
  assert.equal(openaiOnly.selectedOperator.id, 'balanced-visual-operator');
  assert.equal(openaiOnly.fallbackOperator.id, 'expensive-frontier');
  assert.ok(openaiOnly.excludedCandidates.some((e) => e.id === 'google-visual-fast'));
});

test('scripts/install.mjs renders conflict-free harness adapters across all harnesses with zero leftover placeholders', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shapeforge-install-'));
  try {
    const sampleCandidates = path.join(REPO_ROOT, 'examples/operator-candidates.sample.json');
    const rawOut = execFileSync(
      process.execPath,
      [
        INSTALLER,
        '--non-interactive',
        '--harness',
        'all',
        '--mode',
        'supervised_browser_operator',
        '--lab',
        'google',
        '--candidates',
        sampleCandidates,
        '--target',
        tmp,
        '--skip-tests',
        '--json'
      ],
      { cwd: REPO_ROOT, encoding: 'utf8' }
    );

    const summary = JSON.parse(rawOut);
    assert.equal(summary.status, 'OK');
    assert.equal(summary.config.engineer.model, 'user_choice');
    assert.equal(summary.config.operator.model, 'example-visual-fast-model');
    assert.equal(summary.config.operator.fallbackModel, 'example-flagship-expensive-model');
    assert.ok(fs.existsSync(path.join(tmp, 'shapeforge.config.json')));

    // Verify ZERO unresolved template placeholders in every installed file
    for (const filePath of summary.installedFiles) {
      const content = fs.readFileSync(filePath, 'utf8');
      assert.ok(!content.includes('{{'), `Unresolved template placeholder in ${filePath}`);
    }

    // Verify conflict-free Engineer config in Codex TOML and Claude Code agent
    const codexToml = fs.readFileSync(path.join(tmp, '.codex/subagents.shapeforge.toml'), 'utf8');
    assert.ok(codexToml.includes('# model = "<set-your-preferred-engineer-model>"'));
    assert.ok(codexToml.includes('model = "example-visual-fast-model"'));

    const claudeEng = fs.readFileSync(path.join(tmp, '.claude/agents/shapeforge-engineer.md'), 'utf8');
    assert.ok(claudeEng.includes('model: inherit'));

    const claudeOp = fs.readFileSync(path.join(tmp, '.claude/agents/shapeforge-operator.md'), 'utf8');
    assert.ok(claudeOp.includes('model: example-visual-fast-model'));

    // CLI discover & select-operator smoke check
    const discJson = JSON.parse(execFileSync(process.execPath, [CLI, 'discover', '--json'], { encoding: 'utf8' }));
    assert.equal(discJson.schema, 'shapeforge-discovery/v1');

    const selJson = JSON.parse(
      execFileSync(
        process.execPath,
        [CLI, 'select-operator', '--candidates', sampleCandidates, '--lab', 'google', '--json'],
        { encoding: 'utf8' }
      )
    );
    assert.equal(selJson.selectedOperator.id, 'example-visual-fast-model');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
