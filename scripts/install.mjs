#!/usr/bin/env node
/**
 * cad-agent-bridge Dynamic Installer (`scripts/install.mjs`)
 *
 * Works in TWO modes:
 *  1. Agent-Driven / Non-Interactive Mode (recommended when an AI coding agent runs setup):
 *     The installing agent first detects the environment (`discover`), asks the user
 *     for preferred lab / browser mode / optional CAD Engineer model, searches the web
 *     for live API pricing & vision/computer-use benchmarks of available models, writes
 *     a candidates JSON file, and runs:
 *
 *       node scripts/install.mjs --non-interactive \
 *         --harness <id> \
 *         --mode <assisted_manual|supervised_browser_operator> \
 *         --lab <openai|google|anthropic|xai|local|any> \
 *         --candidates <researched-models.json> \
 *         [--engineer-model <user-choice-or-model-id>] \
 *         --target <dir>
 *
 *  2. Interactive Terminal Mode (for humans running `npm run setup`):
 *     Auto-detects harness, browsers, and available provider/Ollama signals, asks
 *     clarifying questions, ranks candidates if supplied (or lets the user specify an
 *     Execution Layer model), leaves CAD Engineer model user-configurable (no model
 *     conflicts!), writes `cad-agent-bridge.config.json`, renders harness adapters,
 *     and runs verification tests.
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { execFileSync } from 'node:child_process';
import { stdin as input, stdout as output } from 'node:process';

import { discoverEnvironment } from '../src/core/discovery.mjs';
import { selectOperatorModel, buildBridgeConfig } from '../src/core/model-selector.mjs';
import { installHarness, HARNESS_MAP, REPO_ROOT } from '../src/core/installer.mjs';

function parseArgs(argv) {
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const eq = arg.indexOf('=');
      if (eq !== -1) {
        flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      } else {
        const key = arg.slice(2);
        const next = argv[i + 1];
        if (next && !next.startsWith('--')) {
          flags[key] = next;
          i += 1;
        } else {
          flags[key] = true;
        }
      }
    } else if (arg === '-h') {
      flags.help = true;
    }
  }
  return flags;
}

function printHelp() {
  console.log(`cad-agent-bridge Dynamic Installer

USAGE
  node scripts/install.mjs [options]

OPTIONS
  --target <dir>              Destination workspace (default: cwd)
  --harness <id|all>          Override auto-detected harness (${Object.keys(HARNESS_MAP).join(', ')}, all)
  --lab <lab|any>             Preferred lab/provider for Execution Layer (openai, google, anthropic, xai, local, any)
  --mode <mode>               assisted_manual (default) | supervised_browser_operator | local_engine
  --candidates <file.json>    JSON array of available models with live web-researched pricing & vision/UI benchmarks
  --max-cost <usdPer1M>       Optional blended cost cap (USD per 1M tokens) for Execution Layer
  --operator-model <id>       Manual override for Execution Layer (Agent 2) model
  --engineer-model <id>       Optional CAD Engineer (Agent 1) model (default: user_choice / inherits active session)
  --non-interactive           Do not prompt on stdin; use detected defaults + provided flags
  --dry-run                   Preview generated config & adapter files without writing
  --skip-tests                Skip running verification test suite after install
  --json                      Output final installation summary as JSON
`);
}

async function promptChoice(rl, question, defaultValue) {
  const suffix = defaultValue ? ` [${defaultValue}]` : '';
  const ans = (await rl.question(`${question}${suffix}: `)).trim();
  return ans || defaultValue;
}

async function main() {
  const flags = parseArgs(process.argv.slice(2));
  if (flags.help) {
    printHelp();
    process.exit(0);
  }

  const targetDir = path.resolve(flags.target ? String(flags.target) : process.cwd());
  const dryRun = Boolean(flags['dry-run']);
  const nonInteractive = Boolean(flags['non-interactive'] || !input.isTTY);

  const discovery = discoverEnvironment({ cwd: targetDir });

  if (!flags.json) {
    console.log('=== cad-agent-bridge Dynamic Installer ===');
    console.log(
      `Detected harness: ${discovery.primaryHarness} (all signals: ${discovery.detectedHarnesses.map((h) => h.id).join(', ') || 'none'})`
    );
    console.log(
      `Detected browsers: built-in=[${discovery.browser.harnessBuiltInBrowsers.join(', ') || 'none'}], system=[${discovery.browser.systemBrowsers.join(', ') || 'none'}]`
    );
    console.log(
      `Detected provider signals: [${discovery.providers.labsDetected.join(', ') || 'none'}]` +
        (discovery.providers.localOllamaModels.length > 0
          ? ` | Ollama models: [${discovery.providers.localOllamaModels.join(', ')}]`
          : '')
    );
    console.log('');
  }

  let harness =
    flags.harness ||
    (HARNESS_MAP[discovery.primaryHarness] ? discovery.primaryHarness : 'antigravity');
  let mode = flags.mode || discovery.browser.recommendedDefaultMode || 'assisted_manual';
  let lab = flags.lab || 'any';
  let engineerModel = flags['engineer-model'] || 'user_choice';
  let operatorModelOverride = flags['operator-model'] || null;

  if (!nonInteractive) {
    const rl = readline.createInterface({ input, output });
    try {
      harness = await promptChoice(
        rl,
        `Target harness (${Object.keys(HARNESS_MAP).join(', ')}, all)`,
        harness
      );
      mode = await promptChoice(
        rl,
        'Execution mode (assisted_manual [ToS-safe default] | supervised_browser_operator | local_engine)',
        mode
      );
      lab = await promptChoice(
        rl,
        'Preferred AI lab for Execution Layer (openai, google, anthropic, xai, local, or any)',
        lab
      );
      engineerModel = await promptChoice(
        rl,
        'CAD Engineer (Agent 1) model — press Enter to keep user_choice (zero conflicts with your active session)',
        'user_choice'
      );
      if (!flags.candidates && mode === 'supervised_browser_operator' && !operatorModelOverride) {
        operatorModelOverride = await promptChoice(
          rl,
          'Execution Layer (Agent 2) model (or press Enter to let your AI agent run web pricing research via select-operator)',
          'harness_default_fast'
        );
      }
    } finally {
      rl.close();
    }
  }

  let operatorSelection = null;
  if (flags.candidates) {
    const raw = JSON.parse(fs.readFileSync(path.resolve(String(flags.candidates)), 'utf8'));
    const candidates = Array.isArray(raw) ? raw : raw.candidates;
    operatorSelection = selectOperatorModel(candidates, {
      mode,
      lab,
      maxBlendedCostPer1M: flags['max-cost'] !== undefined ? Number(flags['max-cost']) : null,
      engineerModel
    });
  }

  const config = buildBridgeConfig({
    harness,
    browserMode: mode,
    preferredLabs: lab.split(',').map((s) => s.trim()),
    engineerModel,
    operatorSelection,
    operatorModelOverride
  });

  const installResult = installHarness(harness, {
    targetDir,
    dryRun,
    config,
    writeConfig: true
  });

  let testsPassed = null;
  if (!flags['skip-tests'] && !dryRun) {
    try {
      execFileSync(process.execPath, [path.join(REPO_ROOT, 'tests/run-tests.mjs')], {
        cwd: REPO_ROOT,
        stdio: flags.json ? 'ignore' : 'inherit'
      });
      testsPassed = true;
    } catch {
      testsPassed = false;
    }
  }

  const summary = {
    status: testsPassed === false ? 'INSTALL_TESTS_FAILED' : 'OK',
    discovery: {
      primaryHarness: discovery.primaryHarness,
      detectedHarnesses: discovery.detectedHarnesses.map((h) => h.id),
      browserSupport: discovery.browser.supportedModes,
      labsDetected: discovery.providers.labsDetected
    },
    config,
    operatorSelection,
    installedFiles: installResult.files.map((f) => f.to),
    configPath: installResult.configPath,
    testsPassed,
    notices: [
      'CAD Engineer (Agent 1) is configured as "' + config.engineer.model + '" (user-controlled — zero hardcoded model conflicts).',
      'Execution Layer (Agent 2) selected: "' + config.operator.model + '" (mode: ' + config.executionMode + ').',
      'Onshape Terms of Use (Section 4) restrict unauthorized automated browser access; Onshape Free accounts are non-commercial with public documents.'
    ]
  };

  if (flags.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log('\n=== Installation Summary ===');
    console.log(`Harness(es) installed: ${installResult.installed.join(', ')}`);
    console.log(`Config written:        ${installResult.configPath || '(dry-run)'}`);
    console.log(`Execution mode:        ${config.executionMode}`);
    console.log(`CAD Engineer (Agent 1): ${config.engineer.model} (user-configurable — no forced override)`);
    console.log(`Execution Layer (Agent 2): ${config.operator.model}${config.operator.fallbackModel ? ` (fallback: ${config.operator.fallbackModel})` : ''}`);
    if (operatorSelection?.rationale) {
      console.log(`Selection rationale:   ${operatorSelection.rationale}`);
    }
    console.log('\nUser Notices:');
    for (const n of summary.notices) {
      console.log(`  - ${n}`);
    }
  }

  if (testsPassed === false) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`INSTALL ERROR: ${err.message}`);
  process.exit(1);
});
