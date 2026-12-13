/**
 * Multi-harness adapter installer.
 * Copies portable skill/rule/agent files from `harnesses/` into a target project
 * or user harness config directory, supporting --dry-run inspection.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

export function installHarness(harnessId, { targetDir = process.cwd(), dryRun = false } = {}) {
  const targets = harnessId === 'all' ? Object.keys(HARNESS_MAP) : [harnessId];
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
      const absDest = path.resolve(targetDir, file.dest);
      if (!fs.existsSync(absSrc)) {
        throw new Error(`Harness template missing at ${absSrc}`);
      }
      actions.push({ harness: id, from: file.src, to: absDest, dryRun });
      if (!dryRun) {
        fs.mkdirSync(path.dirname(absDest), { recursive: true });
        fs.copyFileSync(absSrc, absDest);
      }
    }
  }

  return {
    installed: targets,
    dryRun,
    targetDir: path.resolve(targetDir),
    files: actions
  };
}
