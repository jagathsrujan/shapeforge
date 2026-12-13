/**
 * Dynamic environment discovery for cad-agent-bridge.
 * Detects installed AI coding harnesses, browser capabilities, and available
 * local/cloud provider signals WITHOUT ever reading or exposing secret values.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

function commandExists(cmd) {
  try {
    const checker = process.platform === 'win32' ? 'where' : 'which';
    execFileSync(checker, [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function tryExec(cmd, args, timeoutMs = 2500) {
  try {
    return execFileSync(cmd, args, {
      encoding: 'utf8',
      timeout: timeoutMs,
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
  } catch {
    return null;
  }
}

function detectHarnesses(cwd = process.cwd(), home = os.homedir(), env = process.env) {
  const detected = [];

  const checks = [
    {
      id: 'antigravity',
      name: 'Google Antigravity',
      signals: [
        env.ANTIGRAVITY_SESSION || env.AGY_SESSION || env.AGY_ACCOUNT ? 'env' : null,
        fs.existsSync(path.join(home, '.gemini', 'antigravity')) ? 'home_dir' : null,
        fs.existsSync(path.join(cwd, '.agent')) ? 'workspace_dir' : null,
        commandExists('agy') ? 'cli' : null
      ].filter(Boolean),
      builtInBrowser: true,
      defaultLabs: ['google']
    },
    {
      id: 'codex',
      name: 'OpenAI Codex',
      signals: [
        env.CODEX_HOME || env.CODEX_SANDBOX ? 'env' : null,
        fs.existsSync(path.join(home, '.codex')) ? 'home_dir' : null,
        fs.existsSync(path.join(cwd, '.codex')) ? 'workspace_dir' : null,
        commandExists('codex') ? 'cli' : null
      ].filter(Boolean),
      builtInBrowser: true,
      defaultLabs: ['openai']
    },
    {
      id: 'claude-code',
      name: 'Anthropic Claude Code',
      signals: [
        env.CLAUDECODE || env.CLAUDE_CODE_ENTRYPOINT ? 'env' : null,
        fs.existsSync(path.join(home, '.claude')) ? 'home_dir' : null,
        fs.existsSync(path.join(cwd, '.claude')) ? 'workspace_dir' : null,
        commandExists('claude') ? 'cli' : null
      ].filter(Boolean),
      builtInBrowser: false,
      defaultLabs: ['anthropic']
    },
    {
      id: 'gemini-cli',
      name: 'Google Gemini CLI',
      signals: [
        env.GEMINI_CLI ? 'env' : null,
        commandExists('gemini') ? 'cli' : null,
        fs.existsSync(path.join(cwd, 'GEMINI.md')) ? 'workspace_file' : null
      ].filter(Boolean),
      builtInBrowser: false,
      defaultLabs: ['google']
    },
    {
      id: 'grok-build',
      name: 'xAI Grok Build',
      signals: [
        env.GROK_BUILD || env.XAI_HARNESS ? 'env' : null,
        fs.existsSync(path.join(cwd, '.grok')) ? 'workspace_dir' : null,
        commandExists('grok') ? 'cli' : null
      ].filter(Boolean),
      builtInBrowser: false,
      defaultLabs: ['xai']
    },
    {
      id: 'cursor',
      name: 'Cursor',
      signals: [
        env.CURSOR_TRACE_ID || env.CURSOR_SESSION_ID ? 'env' : null,
        fs.existsSync(path.join(cwd, '.cursor')) ? 'workspace_dir' : null,
        commandExists('cursor') ? 'cli' : null
      ].filter(Boolean),
      builtInBrowser: false,
      defaultLabs: ['openai', 'anthropic', 'google', 'xai']
    },
    {
      id: 'ollama',
      name: 'Ollama (Local)',
      signals: [commandExists('ollama') ? 'cli' : null].filter(Boolean),
      builtInBrowser: false,
      defaultLabs: ['local']
    }
  ];

  for (const c of checks) {
    if (c.signals.length > 0) {
      // Prioritize active runtime env > workspace config > CLI/home dir
      const confidence = c.signals.includes('env')
        ? 'high'
        : c.signals.includes('workspace_dir') || c.signals.includes('workspace_file')
          ? 'medium'
          : 'low';
      detected.push({
        id: c.id,
        name: c.name,
        confidence,
        signals: c.signals,
        builtInBrowser: c.builtInBrowser,
        defaultLabs: c.defaultLabs
      });
    }
  }

  const order = { high: 0, medium: 1, low: 2 };
  detected.sort((a, b) => order[a.confidence] - order[b.confidence]);

  return detected;
}

function detectBrowsers(detectedHarnesses) {
  const builtIn = detectedHarnesses.filter((h) => h.builtInBrowser).map((h) => h.id);
  const systemBrowsers = [];

  if (process.platform === 'darwin') {
    const appPaths = [
      { id: 'chrome', path: '/Applications/Google Chrome.app' },
      { id: 'firefox', path: '/Applications/Firefox.app' },
      { id: 'safari', path: '/Applications/Safari.app' },
      { id: 'brave', path: '/Applications/Brave Browser.app' },
      { id: 'edge', path: '/Applications/Microsoft Edge.app' }
    ];
    for (const app of appPaths) {
      if (fs.existsSync(app.path)) systemBrowsers.push(app.id);
    }
  } else {
    for (const bin of ['google-chrome', 'chromium', 'chromium-browser', 'firefox', 'microsoft-edge']) {
      if (commandExists(bin)) systemBrowsers.push(bin);
    }
  }

  const automationTools = [];
  if (commandExists('playwright')) automationTools.push('playwright');

  return {
    harnessBuiltInBrowsers: builtIn,
    systemBrowsers,
    automationTools,
    supportsSupervisedBrowserOperator: builtIn.length > 0 || automationTools.length > 0,
    recommendedDefaultMode: 'assisted_manual',
    supportedModes:
      builtIn.length > 0 || automationTools.length > 0
        ? ['assisted_manual', 'supervised_browser_operator']
        : ['assisted_manual']
  };
}

function detectProviderAvailability(env = process.env) {
  // Boolean presence only — NEVER read, print, or store secret values!
  const labs = {
    openai: Boolean(env.OPENAI_API_KEY || commandExists('codex')),
    anthropic: Boolean(env.ANTHROPIC_API_KEY || commandExists('claude')),
    google: Boolean(env.GEMINI_API_KEY || env.GOOGLE_API_KEY || commandExists('gemini') || commandExists('agy')),
    xai: Boolean(env.XAI_API_KEY || commandExists('grok')),
    openrouter: Boolean(env.OPENROUTER_API_KEY),
    local_ollama: commandExists('ollama')
  };

  let ollamaModels = [];
  if (labs.local_ollama) {
    const raw = tryExec('ollama', ['list']);
    if (raw) {
      const lines = raw.split(/\r?\n/).slice(1).filter(Boolean);
      ollamaModels = lines
        .map((line) => line.trim().split(/\s+/)[0])
        .filter(Boolean);
    }
  }

  return {
    labsDetected: Object.entries(labs)
      .filter(([, present]) => present)
      .map(([lab]) => lab),
    labSignals: labs,
    localOllamaModels: ollamaModels
  };
}

export function discoverEnvironment({ cwd = process.cwd(), home = os.homedir(), env = process.env } = {}) {
  const harnesses = detectHarnesses(cwd, home, env);
  const primaryHarness = harnesses[0]?.id || 'generic';
  const browser = detectBrowsers(harnesses);
  const providers = detectProviderAvailability(env);

  const existingConfigPath = path.resolve(cwd, 'cad-agent-bridge.config.json');
  const existingConfig = fs.existsSync(existingConfigPath)
    ? JSON.parse(fs.readFileSync(existingConfigPath, 'utf8'))
    : null;

  return {
    schema: 'cad-agent-discovery/v1',
    discoveredAt: new Date().toISOString(),
    platform: process.platform,
    nodeVersion: process.version,
    cwd: path.resolve(cwd),
    primaryHarness,
    detectedHarnesses: harnesses,
    browser,
    providers,
    existingConfigPath: existingConfig ? existingConfigPath : null,
    nextStepGuidance: {
      engineerModelPolicy:
        'Leave CAD Engineer (Agent 1) configurable by the user (default: inherit active session model) to avoid model conflicts.',
      operatorSelectionWorkflow: [
        '1. Confirm detected harness, preferred lab(s), and browser execution mode with the user (or ask if multiple labs are available).',
        '2. Search the web for current API pricing (input, cached input, output per 1M tokens) and visual/browser/computer-use benchmarks for the models available in this harness and lab.',
        '3. Pass the researched candidate list JSON to `node src/cli.mjs select-operator --candidates <file.json> --save cad-agent-bridge.config.json` (or `node scripts/install.mjs --candidates <file.json>`) to pick the optimal Execution Layer model by cost-per-performance without overriding the CAD Engineer model.'
      ]
    }
  };
}
