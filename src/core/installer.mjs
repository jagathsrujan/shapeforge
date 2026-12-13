/**
 * Conflict-free multi-harness adapter installer.
 * Dynamically renders harness skill/rule/subagent files using the user's resolved
 * `cad-agent-bridge.config.json`:
 *  - Agent 1 (CAD Engineer) is left user-configurable (inherits active session model
 *    by default so installation never creates model conflicts).
 *  - Agent 2 (Execution Layer / CAD Operator) is bound only to a verified available
 *    model selected for cost-per-performance in the user's harness & chosen lab.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBridgeConfig } from './model-selector.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '..', '..');

export const HARNESS_MAP = {
  antigravity: {
    name: 'Google Antigravity',
    files: [
      {
        src: 'harnesses/antigravity/skills/cad-agent-bridge/SKILL.md',
        dest: '.agent/skills/cad-agent-bridge/SKILL.md'
      }
    ]
  },
  codex: {
    name: 'OpenAI Codex',
    files: [
      {
        src: 'harnesses/codex/skills/cad-agent-bridge/SKILL.md',
        dest: '.codex/skills/cad-agent-bridge/SKILL.md'
      },
      {
        src: 'harnesses/codex/subagents.example.toml',
        dest: '.codex/subagents.cad-agent-bridge.toml'
      }
    ]
  },
  'claude-code': {
    name: 'Anthropic Claude Code',
    files: [
      {
        src: 'harnesses/claude-code/CLAUDE.md',
        dest: 'CLAUDE.cad-agent-bridge.md'
      },
      {
        src: 'harnesses/claude-code/agents/cad-engineer.md',
        dest: '.claude/agents/cad-engineer.md'
      },
      {
        src: 'harnesses/claude-code/agents/cad-operator.md',
        dest: '.claude/agents/cad-operator.md'
      }
    ]
  },
  'gemini-cli': {
    name: 'Google Gemini CLI',
    files: [
      {
        src: 'harnesses/gemini-cli/GEMINI.md',
        dest: 'GEMINI.cad-agent-bridge.md'
      }
    ]
  },
  'grok-build': {
    name: 'xAI Grok Build',
    files: [
      {
        src: 'harnesses/grok-build/GROK_BUILD.md',
        dest: '.grok/cad-agent-bridge.md'
      }
    ]
  },
  cursor: {
    name: 'Cursor',
    files: [
      {
        src: 'harnesses/cursor/rules/cad-agent-bridge.mdc',
        dest: '.cursor/rules/cad-agent-bridge.mdc'
      }
    ]
  },
  ollama: {
    name: 'Ollama / Local Models',
    files: [
      {
        src: 'harnesses/ollama/Modelfile.example',
        dest: 'ollama/Modelfile.cad-agent-bridge'
      }
    ]
  }
};

export function renderHarnessTemplate(rawContent, config) {
  const cfg = config || buildBridgeConfig();
  const engineerModel = cfg.engineer?.model || 'user_choice';
  const engineerDisplay =
    engineerModel === 'user_choice'
      ? 'user-configured (inherits active session model)'
      : engineerModel;
  const engineerClaudeFrontmatter =
    engineerModel === 'user_choice' ? 'inherit' : engineerModel;
  const engineerTomlLine =
    engineerModel === 'user_choice'
      ? '# model = "<set-your-preferred-engineer-model>"  # Left unset by default to avoid conflicts'
      : `model = "${engineerModel}"`;

  const operatorModel = cfg.operator?.model || 'none';
  const operatorDisplay =
    operatorModel === 'none'
      ? 'none (assisted_manual mode — user handles Feature Studio paste/commit)'
      : operatorModel;
  const operatorLab = cfg.operator?.lab || 'any';
  const operatorFallback = cfg.operator?.fallbackModel || 'none';
  const operatorClaudeFrontmatter =
    operatorModel === 'none' || operatorModel === 'harness_default_fast'
      ? 'inherit'
      : operatorModel;
  const operatorTomlLine =
    operatorModel === 'none' || operatorModel === 'harness_default_fast'
      ? '# model = "<selected-operator-model>"  # Run `node scripts/install.mjs` after web pricing research'
      : `model = "${operatorModel}"`;
  const operatorFallbackTomlLine =
    operatorFallback && operatorFallback !== 'none'
      ? `fallback_model = "${operatorFallback}"`
      : '# fallback_model = "<optional-fallback>"';

  const ollamaBaseModel =
    engineerModel !== 'user_choice' && engineerModel !== 'none'
      ? engineerModel
      : 'qwen2.5-coder:32b';

  const replacements = {
    '{{ENGINEER_MODEL}}': engineerDisplay,
    '{{ENGINEER_CLAUDE_MODEL}}': engineerClaudeFrontmatter,
    '{{ENGINEER_TOML_MODEL_LINE}}': engineerTomlLine,
    '{{OPERATOR_MODEL}}': operatorDisplay,
    '{{OPERATOR_RAW_MODEL}}': operatorModel,
    '{{OPERATOR_LAB}}': operatorLab,
    '{{OPERATOR_FALLBACK}}': operatorFallback,
    '{{OPERATOR_CLAUDE_MODEL}}': operatorClaudeFrontmatter,
    '{{OPERATOR_TOML_MODEL_LINE}}': operatorTomlLine,
    '{{OPERATOR_FALLBACK_TOML_LINE}}': operatorFallbackTomlLine,
    '{{OPERATOR_REASONING_DEFAULT}}': cfg.operator?.reasoningDefault || 'low',
    '{{OPERATOR_REASONING_ESCALATE}}': cfg.operator?.reasoningEscalate || 'medium',
    '{{EXECUTION_MODE}}': cfg.executionMode || 'assisted_manual',
    '{{OLLAMA_BASE_MODEL}}': ollamaBaseModel
  };

  let out = rawContent;
  for (const [token, value] of Object.entries(replacements)) {
    out = out.split(token).join(String(value));
  }
  return out;
}

export function loadExistingConfig(targetDir) {
  const cfgPath = path.resolve(targetDir, 'cad-agent-bridge.config.json');
  if (fs.existsSync(cfgPath)) {
    return JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  }
  return null;
}

export function writeBridgeConfig(targetDir, config, { dryRun = false } = {}) {
  const cfgPath = path.resolve(targetDir, 'cad-agent-bridge.config.json');
  if (!dryRun) {
    fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
    fs.writeFileSync(cfgPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  }
  return cfgPath;
}

export function installHarness(
  harnessId,
  { targetDir = process.cwd(), dryRun = false, config = null, writeConfig = false } = {}
) {
  const targets = harnessId === 'all' ? Object.keys(HARNESS_MAP) : [harnessId];
  const resolvedTarget = path.resolve(targetDir);
  const resolvedConfig =
    config ||
    loadExistingConfig(resolvedTarget) ||
    buildBridgeConfig({
      harness: harnessId === 'all' ? 'multi' : harnessId,
      browserMode: 'assisted_manual',
      engineerModel: 'user_choice'
    });

  const actions = [];

  for (const id of targets) {
    const entry = HARNESS_MAP[id];
    if (!entry) {
      throw new Error(
        `Unknown harness "${id}". Supported: ${Object.keys(HARNESS_MAP).join(', ')}, all`
      );
    }

    for (const file of entry.files) {
      const absSrc = path.join(REPO_ROOT, file.src);
      const absDest = path.resolve(resolvedTarget, file.dest);
      if (!fs.existsSync(absSrc)) {
        throw new Error(`Harness template missing at ${absSrc}`);
      }
      const raw = fs.readFileSync(absSrc, 'utf8');
      const rendered = renderHarnessTemplate(raw, resolvedConfig);
      actions.push({ harness: id, from: file.src, to: absDest, dryRun });
      if (!dryRun) {
        fs.mkdirSync(path.dirname(absDest), { recursive: true });
        fs.writeFileSync(absDest, rendered, 'utf8');
      }
    }
  }

  let configPath = null;
  if (writeConfig) {
    configPath = writeBridgeConfig(resolvedTarget, resolvedConfig, { dryRun });
  }

  return {
    installed: targets,
    dryRun,
    targetDir: resolvedTarget,
    configPath,
    config: resolvedConfig,
    files: actions
  };
}
