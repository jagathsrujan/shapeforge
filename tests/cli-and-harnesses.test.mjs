import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { HARNESS_MAP } from '../src/core/installer.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const CLI = path.join(REPO_ROOT, 'src/cli.mjs');

function runCli(args, cwd = REPO_ROOT) {
  return execFileSync(process.execPath, [CLI, ...args], {
    cwd,
    encoding: 'utf8'
  }).trim();
}

test('CLI end-to-end workflow: init -> patch -> handoff -> record-result -> status -> benchmark', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shapeforge-cli-'));
  try {
    const proj = path.join(tmp, 'CAD-Project');
    const initOut = runCli(['init', proj, '--template', 'mounting-plate']);
    assert.ok(initOut.includes('INIT'));

    const patchOut = runCli(['patch', proj, '{"holeInsetMm":10}']);
    assert.equal(patchOut, 'READY rev=2 P1-80-50-5-5-10');

    const handoffJson = JSON.parse(runCli(['handoff', proj, '--mode', 'assisted_manual']));
    assert.equal(handoffJson.execution.revision, 2);
    assert.ok(handoffJson.instructions.complianceNotice.includes('Section 4'));

    const recOut = runCli([
      'record-result',
      proj,
      '--rev',
      '2',
      '--report',
      'PLATE|P1-80-50-5-5-10|1|80|50|5|19607.300918301276|4|10|10|5|5|70|10|5|5|10|40|5|5|70|40|5|5|END'
    ]);
    assert.equal(recOut, 'PASS');

    const statusOut = runCli(['status', proj]);
    assert.ok(statusOut.includes('validation=PASS'));

    const benchJson = JSON.parse(runCli(['benchmark', '--json']));
    assert.equal(benchJson.verifiedPlates.original8mmInset.passed, true);
    assert.equal(benchJson.localSweep.onshapeApiCallsConsumed, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('install-harness installs all 7 harnesses cleanly into a target directory', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shapeforge-harness-'));
  try {
    const out = JSON.parse(runCli(['install-harness', 'all', '--target', tmp]));
    assert.equal(out.installed.length, Object.keys(HARNESS_MAP).length);
    for (const f of out.files) {
      assert.ok(fs.existsSync(f.to), `Missing installed harness file: ${f.to}`);
      assert.ok(fs.statSync(f.to).size > 50, `Installed file unexpectedly empty: ${f.to}`);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('repository assets (presets, prompts, featurescript library, web studio, examples) are valid', () => {
  const presets = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'harnesses/presets.json'), 'utf8'));
  assert.ok(Object.keys(presets.harnesses).length >= 7);

  for (const rel of [
    'AGENTS.md',
    'README.md',
    'prompts/UNIVERSAL_SETUP_PROMPT.md',
    'prompts/ENGINEER_AGENT_PROMPT.md',
    'prompts/OPERATOR_AGENT_PROMPT.md',
    'prompts/HARNESS_PROMPTS.md',
    'docs/ARCHITECTURE.md',
    'docs/BROWSER_WORKFLOW_AND_NOTICES.md',
    'docs/MULTI_HARNESS_SETUP.md',
    'docs/MODEL_PAIRING_PRESETS.md',
    'docs/FEATURESCRIPT_TELEMETRY.md',
    'featurescript/mounting_plate_selfcheck.fs',
    'featurescript/l_bracket_selfcheck.fs',
    'featurescript/enclosure_box_selfcheck.fs',
    'featurescript/custom_part_selfcheck_template.fs',
    'featurescript/telemetry_harness.fs',
    'web/index.html',
    'web/app.js',
    'web/styles.css',
    'examples/sweep-config.json',
    'examples/plate-80x50x5/validation.json'
  ]) {
    const full = path.join(REPO_ROOT, rel);
    assert.ok(fs.existsSync(full), `Missing repository asset: ${rel}`);
  }
});
