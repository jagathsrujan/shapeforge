#!/usr/bin/env node
/**
 * cad-agent-bridge CLI (zero external npm dependencies, Node.js >= 18)
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { listTemplates, getTemplate } from './templates/index.mjs';
import { listEngines, getEngine } from './engines/index.mjs';
import {
  initProject,
  patchProjectDesign,
  generateProjectModel,
  createProjectHandoff,
  recordOperatorResult,
  acquireOperatorLock,
  releaseOperatorLock,
  getProjectStatus,
  resolveProjectPaths
} from './core/workspace.mjs';
import { validateMeasurements } from './core/validator.mjs';
import { runParameterSweep } from './core/sweeper.mjs';
import { computeReductionStats, estimateTwoAgentSavings } from './core/tokens.mjs';
import {
  installHarness,
  HARNESS_MAP,
  REPO_ROOT
} from './core/installer.mjs';
import { discoverEnvironment } from './core/discovery.mjs';
import { selectOperatorModel, buildBridgeConfig } from './core/model-selector.mjs';
import { generateAssemblyMateFeatureScript } from './templates/assembly-mate.mjs';
import { generateAssemblyVerifyFeatureScript } from './templates/assembly-verify.mjs';
import {
  initAssembly,
  addAssemblyPart,
  patchAssemblyPart,
  addAssemblyMate,
  createAssemblyHandoff,
  validateAssemblyTelemetry,
  getAssemblyStatus
} from './core/assembly.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const positionals = [];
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
    } else {
      positionals.push(arg);
    }
  }
  return { positionals, flags };
}

function printHelp() {
  console.log(`cad-agent-bridge v1.0.0 — Zero-API-quota, token-optimized multi-harness agentic CAD CLI

USAGE
  cad-agent <command> [args] [options]

COMMANDS
  init <dir>                Initialize a shared CAD-Project/ workspace
    --template <id>         mounting-plate | l-bracket | enclosure-box | custom
    --engine <id>           onshape (default) | freecad | fusion
    --doc-url <url>         Target Onshape document URL
    --params '<json>'       Initial parameter overrides JSON

  patch <dir> '<json>'      Apply parameter-only diff (bumps revision, regenerates model.fs)
  generate <dir>            Regenerate model.fs from current design.json
  validate <dir>            Validate Onshape telemetry against design.json (outputs PASS or FAIL ...)
    --report "<text>"       Raw Onshape notice line(s) containing CADREPORT|v1 or PLATE|...|END
    --report-file <path>    File containing Onshape notices output
    --json                  Output full JSON audit object instead of 1-line compact token

  sweep <config.json>       Evaluate 1,000+ local design candidates (0 LLM tokens, 0 Onshape API calls)
    --out <path>            Save full sweep results JSON to file
    --json                  Output full JSON instead of compact summary

  handoff <dir>             Create compact execution.json packet for Agent 2 (CAD Operator)
    --action <name>         create_feature_studio | update_feature | apply_parameters | verify_only | capture_views
    --mode <mode>           assisted_manual (default) | supervised_browser_operator | local_engine
    --views <csv>           Comma-separated view names (default: isometric)
    --reasoning <level>     low (default) | medium

  record-result <dir>       Record Operator execution result with full safeguard enforcement
    --rev <number>          Revision executed by Operator
    --report "<text>"       Raw telemetry text
    --report-file <path>    File containing telemetry text
    --views <csv>           Captured screenshot file names
    --error "<msg>"         Execution/compilation error message (if any)
    --regen-complete <bool> true (default) | false
    --target-verified <bool> true (default) | false
    --json                  Output full JSON result

  lock <dir> [--owner id]   Acquire browser operator lock (prevents concurrent edits)
  unlock <dir>              Release browser operator lock
  status <dir> [--json]     Inspect CAD-Project status & latest validation result
  assembly <subcmd> ...     Modular multi-part assembly & history-preserving mating workflow:
    assembly init <dir> [--name <id>] [--doc-url <url>]
    assembly add-part <dir> <partId> --template <id> [--params '<json>'] [--grounded]
    assembly patch-part <dir> <partId> '<json>'
    assembly add-mate <dir> <mateId> --moving <part:mc> --fixed <part:mc> [--type FASTENED|REVOLUTE|SLIDER|CYLINDRICAL|PLANAR] [--flip-z true|false] [--angle <deg>] [--offset-z <mm>]
    assembly handoff <dir> [--mode assisted_manual|supervised_browser_operator]
    assembly validate <dir> (--report "<notices>" | --report-file <path>) [--json]
    assembly status <dir> [--json]
  discover [--json]         Detect active harness, browsers, and available provider/local model signals
  select-operator           Rank available models by live web-researched cost-per-performance for Execution Layer
    --candidates <file>     JSON file of researched available models (see examples/operator-candidates.sample.json)
    --lab <lab|any>         Filter to user-preferred lab(s) (comma-separated, e.g. openai, google, anthropic, xai)
    --mode <mode>           supervised_browser_operator (default) | assisted_manual | local_engine
    --max-cost <usd>        Optional blended USD/1M token cap
    --engineer-model <id>   Optional CAD Engineer model (default: user_choice / no forced override)
    --save <configPath>     Write resulting cad-agent-bridge.config.json
  configure                 Write conflict-free cad-agent-bridge.config.json and render harness adapters
    --harness <id|all>      Harness to install (auto-detected if omitted)
    --mode <mode>           assisted_manual (default) | supervised_browser_operator | local_engine
    --lab <lab|any>         Preferred lab(s)
    --candidates <file>     Optional researched candidates JSON for cost-per-performance operator selection
    --operator-model <id>   Explicit Execution Layer model override
    --engineer-model <id>   Optional CAD Engineer model (default: user_choice)
    --target <dir>          Destination directory (default: cwd)
    --dry-run               Preview without writing files
  benchmark [--json]        Run deterministic token-reduction & two-agent savings benchmarks
  templates                 List available parametric templates
  engines                   List available CAD engine adapters & stubs
  install-harness <id|all>  Install harness adapter files into a workspace
    --target <dir>          Destination directory (default: cwd)
    --dry-run               Preview files without writing
  build-fs-library          Regenerate canonical featurescript/*.fs files from templates
  serve-preview             Start zero-dependency local web server for offline CAD preview UI
    --port <number>         Port (default: 4173)
`);
}

function readReportInput(flags) {
  if (flags.report) return String(flags.report);
  if (flags['report-file']) return fs.readFileSync(path.resolve(String(flags['report-file'])), 'utf8');
  return null;
}

function parseBool(val, fallback) {
  if (val === undefined) return fallback;
  if (typeof val === 'boolean') return val;
  return String(val).toLowerCase() !== 'false';
}

function buildFsLibrary() {
  const outDir = path.join(REPO_ROOT, 'featurescript');
  fs.mkdirSync(outDir, { recursive: true });

  const outputs = [
    {
      file: 'mounting_plate_selfcheck.fs',
      content: getTemplate('mounting-plate').generateFeatureScript({})
    },
    {
      file: 'l_bracket_selfcheck.fs',
      content: getTemplate('l-bracket').generateFeatureScript({})
    },
    {
      file: 'enclosure_box_selfcheck.fs',
      content: getTemplate('enclosure-box').generateFeatureScript({})
    },
    {
      file: 'custom_part_selfcheck_template.fs',
      content: getTemplate('custom').generateFeatureScript({})
    },
    {
      file: 'assembly_mate_selfcheck.fs',
      content: generateAssemblyMateFeatureScript({})
    },
    {
      file: 'assembly_verify_selfcheck.fs',
      content: generateAssemblyVerifyFeatureScript({})
    }
  ];

  for (const item of outputs) {
    fs.writeFileSync(path.join(outDir, item.file), item.content, 'utf8');
  }
  return outputs.map((o) => path.join(outDir, o.file));
}

function runBenchmark() {
  const plateReport1 =
    'PLATE|P1-80-50-5-5-8|1|80|50|5|19607.300918301276|4|8|8|5.000000000000001|5|72.00000000000001|8|5.000000000000004|5|8|42|5.000000000000001|5|72.00000000000001|42|5.000000000000004|5|END';
  const plateReport2 =
    'PLATE|P1-80-50-5-5-10|1|80|50|5|19607.300918301276|4|10|10|5.0|5|70|10|5.0|5|10|40|5.0|5|70|40|5.0|5|END';

  const tpl = getTemplate('mounting-plate');
  const design1 = { template: 'mounting-plate', revision: 1, parameters: tpl.normalize({}) };
  const design2 = {
    template: 'mounting-plate',
    revision: 2,
    parameters: tpl.normalize({ holeInsetMm: 10 })
  };

  const v1 = validateMeasurements(design1, plateReport1);
  const v2 = validateMeasurements(design2, plateReport2);

  const sweep = runParameterSweep({
    template: 'mounting-plate',
    grid: {
      widthMm: { min: 60, max: 105, step: 5 }, // 10
      heightMm: { min: 40, max: 60, step: 5 }, // 5
      thicknessMm: [3, 4, 5, 6], // 4
      holeDiameterMm: [4, 5, 6], // 3 -> 10*5*4*3 = 600; add inset [7, 8] -> 1200!
      holeInsetMm: [7, 8]
    },
    constraints: { minClearanceMm: 3.0 },
    objective: 'min_volume'
  });

  const verboseSweepPayload = JSON.stringify(
    Array.from({ length: sweep.testedCount }, (_, idx) => ({
      id: `C-${idx + 1}`,
      status: idx < sweep.validCount ? 'VALID' : 'REJECTED',
      volumeMm3: 15000 + idx,
      clearanceMm: 4.5
    }))
  );

  const report1Stats = computeReductionStats(plateReport1, v1.compactToken);
  const report2Stats = computeReductionStats(plateReport2, v2.compactToken);
  const sweepStats = computeReductionStats(verboseSweepPayload, sweep.compactToken);

  const economics = {
    highReasoningPlusVisual8xCheaper: estimateTwoAgentSavings({
      engineerTokens: 45000,
      browserTokens: 55000,
      engineerRelativeCost: 1.0,
      operatorRelativeCost: 0.125
    }),
    highReasoningPlusFast4xCheaper: estimateTwoAgentSavings({
      engineerTokens: 45000,
      browserTokens: 55000,
      engineerRelativeCost: 1.0,
      operatorRelativeCost: 0.25
    }),
    highReasoningPlusVisualHalfBrowserTokens: estimateTwoAgentSavings({
      engineerTokens: 45000,
      browserTokens: 55000,
      browserTokenMultiplier: 0.5,
      engineerRelativeCost: 1.0,
      operatorRelativeCost: 0.125
    })
  };

  return {
    verifiedPlates: {
      original8mmInset: { passed: v1.passed, compactToken: v1.compactToken, stats: report1Stats },
      modified10mmInset: { passed: v2.passed, compactToken: v2.compactToken, stats: report2Stats }
    },
    localSweep: {
      testedCount: sweep.testedCount,
      validCount: sweep.validCount,
      elapsedMs: sweep.elapsedMs,
      onshapeApiCallsConsumed: sweep.onshapeApiCallsConsumed,
      compactToken: sweep.compactToken,
      stats: sweepStats
    },
    twoAgentEconomics: economics
  };
}

function startPreviewServer(port = 4173) {
  const webDir = path.join(REPO_ROOT, 'web');
  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml'
  };

  const server = http.createServer((req, res) => {
    const reqUrl = (req.url || '/').split('?')[0];
    const rel = reqUrl === '/' ? 'index.html' : reqUrl.replace(/^\/+/, '');
    const safePath = path.resolve(webDir, rel);
    if (!safePath.startsWith(webDir) || !fs.existsSync(safePath) || fs.statSync(safePath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(safePath);
    res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
    fs.createReadStream(safePath).pipe(res);
  });

  server.listen(port, '127.0.0.1', () => {
    console.log(`cad-agent-bridge offline preview listening at http://127.0.0.1:${port}`);
    console.log('Zero external API calls. Press Ctrl+C to stop.');
  });
}

async function main() {
  const { positionals, flags } = parseArgs(process.argv.slice(2));
  const cmd = positionals[0];

  if (!cmd || flags.help) {
    printHelp();
    process.exit(0);
  }

  try {
    switch (cmd) {
      case 'init': {
        const dir = positionals[1] || './CAD-Project';
        const parameters = flags.params ? JSON.parse(String(flags.params)) : {};
        const res = initProject(dir, {
          template: flags.template || 'mounting-plate',
          engine: flags.engine || 'onshape',
          documentUrl: flags['doc-url'] || null,
          parameters
        });
        if (flags.json) {
          console.log(JSON.stringify(res, null, 2));
        } else {
          console.log(
            `INIT ${res.paths.root} | template=${res.design.template} | rev=${res.design.revision} | part=${res.design.parameters.partId}`
          );
        }
        break;
      }

      case 'patch': {
        const dir = positionals[1];
        const rawPatch = positionals[2];
        if (!dir || !rawPatch) {
          throw new Error('Usage: cad-agent patch <dir> \'<json>\'');
        }
        const patchObj = JSON.parse(rawPatch);
        const res = patchProjectDesign(dir, patchObj);
        if (flags.json) console.log(JSON.stringify(res, null, 2));
        else console.log(res.compactToken);
        break;
      }

      case 'generate': {
        const dir = positionals[1] || './CAD-Project';
        const res = generateProjectModel(dir);
        if (flags.json) console.log(JSON.stringify(res, null, 2));
        else console.log(`GENERATED ${res.modelPath} rev=${res.revision} bytes=${res.bytes}`);
        break;
      }

      case 'validate': {
        const dir = positionals[1] || './CAD-Project';
        const rawReport = readReportInput(flags);
        if (!rawReport) {
          throw new Error('Provide --report "<telemetry>" or --report-file <path>');
        }
        const paths = resolveProjectPaths(dir);
        const design = JSON.parse(fs.readFileSync(paths.design, 'utf8'));
        const res = validateMeasurements(design, rawReport);
        fs.writeFileSync(paths.measurements, `${JSON.stringify(res.measured, null, 2)}\n`, 'utf8');
        fs.writeFileSync(paths.validation, `${JSON.stringify(res, null, 2)}\n`, 'utf8');
        if (flags.json) console.log(JSON.stringify(res, null, 2));
        else console.log(res.compactToken);
        if (!res.passed) process.exitCode = 1;
        break;
      }

      case 'sweep': {
        const configPath = positionals[1];
        if (!configPath) throw new Error('Usage: cad-agent sweep <config.json> [--out <path>]');
        const cfg = JSON.parse(fs.readFileSync(path.resolve(configPath), 'utf8'));
        const res = runParameterSweep(cfg);
        if (flags.out) {
          fs.writeFileSync(path.resolve(String(flags.out)), `${JSON.stringify(res, null, 2)}\n`, 'utf8');
        }
        if (flags.json) console.log(JSON.stringify(res, null, 2));
        else console.log(res.compactToken);
        break;
      }

      case 'handoff': {
        const dir = positionals[1] || './CAD-Project';
        const views = flags.views ? String(flags.views).split(',').map((s) => s.trim()) : ['isometric'];
        const packet = createProjectHandoff(dir, {
          action: flags.action || 'update_feature',
          mode: flags.mode || 'assisted_manual',
          views,
          operatorReasoning: flags.reasoning || 'low'
        });
        const paths = resolveProjectPaths(dir);
        const design = JSON.parse(fs.readFileSync(paths.design, 'utf8'));
        const engine = getEngine(design.engine || 'onshape');
        const instructions = engine.describeExecutionSteps(packet);
        console.log(JSON.stringify({ execution: packet, instructions }, null, 2));
        break;
      }

      case 'lock': {
        const dir = positionals[1] || './CAD-Project';
        const data = acquireOperatorLock(dir, flags.owner || 'cad-operator');
        console.log(JSON.stringify(data, null, 2));
        break;
      }

      case 'unlock': {
        const dir = positionals[1] || './CAD-Project';
        const released = releaseOperatorLock(dir);
        console.log(released ? 'UNLOCKED' : 'NO_LOCK');
        break;
      }

      case 'record-result': {
        const dir = positionals[1] || './CAD-Project';
        const rawReport = readReportInput(flags);
        const views = flags.views ? String(flags.views).split(',').map((s) => s.trim()) : [];
        const errorMessages = flags.error ? [String(flags.error)] : [];
        const res = recordOperatorResult(dir, {
          revision: flags.rev !== undefined ? Number(flags.rev) : undefined,
          telemetryText: rawReport,
          targetVerified: parseBool(flags['target-verified'], true),
          regenerationComplete: parseBool(flags['regen-complete'], true),
          errorMessages,
          views
        });
        if (flags.json) console.log(JSON.stringify(res, null, 2));
        else console.log(res.compactResult.compactToken);
        if (res.compactResult.status !== 'PASS') process.exitCode = 1;
        break;
      }

      case 'status': {
        const dir = positionals[1] || './CAD-Project';
        const st = getProjectStatus(dir);
        if (flags.json) console.log(JSON.stringify(st, null, 2));
        else {
          console.log(
            `${st.projectName} | engine=${st.engine} | template=${st.template} | rev=${st.revision} | part=${st.partId} | validation=${st.lastCompactToken} | locked=${st.operatorLocked}`
          );
        }
        break;
      }

      case 'benchmark': {
        const report = runBenchmark();
        if (flags.json) {
          console.log(JSON.stringify(report, null, 2));
        } else {
          const r1 = report.verifiedPlates.original8mmInset;
          const r2 = report.verifiedPlates.modified10mmInset;
          const sw = report.localSweep;
          console.log('=== cad-agent-bridge Token & Speed Benchmark ===');
          console.log(
            `1. Verified 80x50x5 (8mm inset):  ${r1.stats.verboseTokens} -> ${r1.stats.compactTokens} est. tokens (${r1.stats.reductionPct}% reduction) [${r1.compactToken}]`
          );
          console.log(
            `2. Modified 80x50x5 (10mm inset): ${r2.stats.verboseTokens} -> ${r2.stats.compactTokens} est. tokens (${r2.stats.reductionPct}% reduction) [${r2.compactToken}]`
          );
          console.log(
            `3. Local sweep (${sw.testedCount} candidates in ${sw.elapsedMs}ms, 0 API calls): ${sw.stats.verboseTokens} -> ${sw.stats.compactTokens} est. tokens (${sw.stats.reductionPct}% reduction)`
          );
          console.log(
            `4. Two-agent split (8x cheaper visual operator): ~${report.twoAgentEconomics.highReasoningPlusVisual8xCheaper.savingsPct}% relative credit savings`
          );
        }
        break;
      }

      case 'templates': {
        console.log(JSON.stringify(listTemplates(), null, 2));
        break;
      }

      case 'engines': {
        console.log(JSON.stringify(listEngines(), null, 2));
        break;
      }

      case 'assembly': {
        const sub = positionals[1];
        const dir = positionals[2];
        if (!sub || !dir) {
          throw new Error('Usage: cad-agent assembly <init|add-part|patch-part|add-mate|handoff|validate|status> <dir> ...');
        }
        switch (sub) {
          case 'init': {
            const res = initAssembly(dir, {
              name: flags.name || undefined,
              documentUrl: flags['doc-url'] || null,
              engine: flags.engine || 'onshape'
            });
            if (flags.json) console.log(JSON.stringify(res.manifest, null, 2));
            else console.log(`ASM_INIT ${res.paths.root} | id=${res.manifest.assemblyId}`);
            break;
          }
          case 'add-part': {
            const partId = positionals[3];
            if (!partId) throw new Error('Usage: cad-agent assembly add-part <dir> <partId> --template <id>');
            const params = flags.params ? JSON.parse(String(flags.params)) : {};
            const res = addAssemblyPart(dir, partId, {
              template: flags.template || 'mounting-plate',
              parameters: params,
              grounded: Boolean(flags.grounded),
              featureStudioName: flags['feature-studio'] || null
            });
            if (flags.json) console.log(JSON.stringify(res, null, 2));
            else console.log(`ADDED part=${res.part.partId} fs=${res.part.featureStudioName} grounded=${res.part.grounded} mcs=${res.part.mateConnectors.join(',')}`);
            break;
          }
          case 'patch-part': {
            const partId = positionals[3];
            const rawPatch = positionals[4];
            if (!partId || !rawPatch) throw new Error('Usage: cad-agent assembly patch-part <dir> <partId> \'<json>\'');
            const res = patchAssemblyPart(dir, partId, JSON.parse(rawPatch));
            if (flags.json) console.log(JSON.stringify(res, null, 2));
            else console.log(res.compactToken);
            break;
          }
          case 'add-mate': {
            const mateId = positionals[3];
            if (!mateId || !flags.moving || !flags.fixed) {
              throw new Error('Usage: cad-agent assembly add-mate <dir> <mateId> --moving <part:mc> --fixed <part:mc>');
            }
            const res = addAssemblyMate(dir, mateId, {
              moving: String(flags.moving),
              fixed: String(flags.fixed),
              mateType: flags.type || 'FASTENED',
              flipZ: parseBool(flags['flip-z'], true),
              rotationDeg: flags.angle !== undefined ? Number(flags.angle) : 0,
              offsetXMm: flags['offset-x'] !== undefined ? Number(flags['offset-x']) : 0,
              offsetYMm: flags['offset-y'] !== undefined ? Number(flags['offset-y']) : 0,
              offsetZMm: flags['offset-z'] !== undefined ? Number(flags['offset-z']) : 0,
              allowTouch: parseBool(flags['allow-touch'], true)
            });
            if (flags.json) console.log(JSON.stringify(res, null, 2));
            else console.log(`MATED ${mateId}: ${res.mate.movingPartId}:${res.mate.movingConnector} -> ${res.mate.fixedPartId}:${res.mate.fixedConnector} (${res.mate.mateType})`);
            break;
          }
          case 'handoff': {
            const views = flags.views ? String(flags.views).split(',').map((s) => s.trim()) : ['isometric'];
            const packet = createAssemblyHandoff(dir, {
              mode: flags.mode || 'assisted_manual',
              views
            });
            console.log(JSON.stringify(packet, null, 2));
            break;
          }
          case 'validate': {
            const rawReport = readReportInput(flags);
            if (!rawReport) throw new Error('Provide --report "<notices>" or --report-file <path>');
            const res = validateAssemblyTelemetry(dir, rawReport);
            if (flags.json) console.log(JSON.stringify(res, null, 2));
            else console.log(res.compactToken);
            if (!res.passed) process.exitCode = 1;
            break;
          }
          case 'status': {
            const st = getAssemblyStatus(dir);
            if (flags.json) console.log(JSON.stringify(st, null, 2));
            else console.log(`${st.assemblyId} | rev=${st.revision} | parts=${st.partsCount} | mates=${st.matesCount} | dirty=[${st.dirtyParts.join(',')}] | validation=${st.lastValidation}`);
            break;
          }
          default:
            throw new Error(`Unknown assembly subcommand "${sub}"`);
        }
        break;
      }

      case 'discover': {
        const info = discoverEnvironment({
          cwd: flags.cwd ? path.resolve(String(flags.cwd)) : process.cwd()
        });
        if (flags.json) {
          console.log(JSON.stringify(info, null, 2));
        } else {
          console.log(`Primary harness:   ${info.primaryHarness}`);
          console.log(
            `Detected harnesses: ${info.detectedHarnesses.map((h) => `${h.id}(${h.confidence})`).join(', ') || 'none'}`
          );
          console.log(
            `Browser support:   built-in=[${info.browser.harnessBuiltInBrowsers.join(', ') || 'none'}], system=[${info.browser.systemBrowsers.join(', ') || 'none'}]`
          );
          console.log(
            `Provider signals:  [${info.providers.labsDetected.join(', ') || 'none'}]`
          );
          if (info.providers.localOllamaModels.length > 0) {
            console.log(`Ollama models:     [${info.providers.localOllamaModels.join(', ')}]`);
          }
          console.log(`Engineer policy:   ${info.nextStepGuidance.engineerModelPolicy}`);
        }
        break;
      }

      case 'select-operator': {
        if (!flags.candidates) {
          throw new Error('Usage: cad-agent select-operator --candidates <file.json> [--lab <lab>] [--mode <mode>] [--save <configPath>]');
        }
        const raw = JSON.parse(fs.readFileSync(path.resolve(String(flags.candidates)), 'utf8'));
        const candidates = Array.isArray(raw) ? raw : raw.candidates;
        const mode = flags.mode || 'supervised_browser_operator';
        const lab = flags.lab || 'any';
        const engineerModel = flags['engineer-model'] || 'user_choice';

        const selection = selectOperatorModel(candidates, {
          mode,
          lab,
          maxBlendedCostPer1M: flags['max-cost'] !== undefined ? Number(flags['max-cost']) : null,
          engineerModel
        });

        let savedConfigPath = null;
        if (flags.save) {
          const discovery = discoverEnvironment({ cwd: process.cwd() });
          const cfg = buildBridgeConfig({
            harness: flags.harness || discovery.primaryHarness,
            browserMode: mode,
            preferredLabs: String(lab).split(',').map((s) => s.trim()),
            engineerModel,
            operatorSelection: selection
          });
          savedConfigPath = path.resolve(String(flags.save));
          fs.mkdirSync(path.dirname(savedConfigPath), { recursive: true });
          fs.writeFileSync(savedConfigPath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');
        }

        if (flags.json) {
          console.log(JSON.stringify({ ...selection, savedConfigPath }, null, 2));
        } else {
          console.log(selection.rationale);
          if (selection.selectedOperator) {
            console.log(
              `OPERATOR=${selection.selectedOperator.id} | LAB=${selection.selectedOperator.lab} | COST=$${selection.selectedOperator.blendedCostPer1M}/1M | PERF=${selection.selectedOperator.performanceScore}/100 | VALUE=${selection.selectedOperator.valueScore} | ENGINEER=${selection.engineerPolicy.model}`
            );
          }
          if (savedConfigPath) console.log(`Saved config: ${savedConfigPath}`);
        }
        break;
      }

      case 'configure': {
        const targetDir = flags.target ? path.resolve(String(flags.target)) : process.cwd();
        const discovery = discoverEnvironment({ cwd: targetDir });
        const harnessId =
          flags.harness ||
          (HARNESS_MAP[discovery.primaryHarness] ? discovery.primaryHarness : 'antigravity');
        const mode = flags.mode || 'assisted_manual';
        const lab = flags.lab || 'any';
        const engineerModel = flags['engineer-model'] || 'user_choice';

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
          harness: harnessId,
          browserMode: mode,
          preferredLabs: String(lab).split(',').map((s) => s.trim()),
          engineerModel,
          operatorSelection,
          operatorModelOverride: flags['operator-model'] || null
        });

        const res = installHarness(harnessId, {
          targetDir,
          dryRun: Boolean(flags['dry-run']),
          config,
          writeConfig: true
        });
        console.log(JSON.stringify({ ...res, operatorSelection }, null, 2));
        break;
      }

      case 'install-harness': {
        const id = positionals[1];
        if (!id) {
          throw new Error(
            `Specify harness id (${Object.keys(HARNESS_MAP).join(', ')}, or all)`
          );
        }
        const targetDir = flags.target ? String(flags.target) : process.cwd();
        let customConfig = null;
        if (flags.mode || flags['operator-model'] || flags['engineer-model']) {
          customConfig = buildBridgeConfig({
            harness: id === 'all' ? 'multi' : id,
            browserMode: flags.mode || 'assisted_manual',
            engineerModel: flags['engineer-model'] || 'user_choice',
            operatorModelOverride: flags['operator-model'] || null
          });
        }
        const res = installHarness(id, {
          targetDir,
          dryRun: Boolean(flags['dry-run']),
          config: customConfig,
          writeConfig: Boolean(flags['write-config'] || customConfig)
        });
        console.log(JSON.stringify(res, null, 2));
        break;
      }

      case 'build-fs-library': {
        const files = buildFsLibrary();
        console.log(`Generated ${files.length} FeatureScript files:\n${files.map((f) => `  - ${f}`).join('\n')}`);
        break;
      }

      case 'serve-preview': {
        const port = flags.port ? Number(flags.port) : 4173;
        startPreviewServer(port);
        break;
      }

      default:
        throw new Error(`Unknown command "${cmd}". Run "cad-agent --help".`);
    }
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    process.exit(1);
  }
}

main();
