# Multi-Harness Setup & Dynamic Conflict-Free Installation Guide

`cad-agent-bridge` has **zero external npm dependencies** (Node.js >= 18 only) and prevents model conflicts during installation by **never hardcoding your CAD Engineer model** and **dynamically selecting the Execution Layer (CAD Operator) model** from models verified available in your harness.

## How Smart Installation Works

```text
  1. Discover Environment         `node src/cli.mjs discover --json`
        │                         (detects active harness, browsers, provider & Ollama signals)
        ▼
  2. Clarify User Preferences     Ask: preferred lab(s)? assisted_manual vs supervised browser?
        │                         Keep CAD Engineer as `user_choice` (or explicit user model)?
        ▼
  3. Live Web Research (Agent)    Search live API pricing ($/1M in/cached/out) + vision/UI
        │                         benchmarks ONLY for models available in this harness & lab
        ▼
  4. Score Cost-Per-Performance   `node scripts/install.mjs --non-interactive --candidates ...`
        │                         Picks optimal Execution Layer model + fallback, saves
        ▼                         `cad-agent-bridge.config.json` & renders adapters cleanly
  5. Verify                       Runs `npm test` & `node src/cli.mjs benchmark`
```

## Quick Commands

### Interactive Terminal Setup (Humans)
```bash
git clone https://github.com/jagathsrujan/cad-agent-bridge.git
cd cad-agent-bridge
npm run setup
```

### Agent-Driven Non-Interactive Setup (After Live Web Pricing Research)
```bash
# 1. Discover environment
node src/cli.mjs discover --json

# 2. Preview cost-per-performance ranking on researched candidates JSON
node src/cli.mjs select-operator \
  --candidates researched-models.json \
  --lab google \
  --mode supervised_browser_operator \
  --json

# 3. Install conflict-free config + dynamically rendered harness adapters + run tests
node scripts/install.mjs --non-interactive \
  --harness antigravity \
  --mode supervised_browser_operator \
  --lab google \
  --candidates researched-models.json \
  --engineer-model user_choice \
  --target .
```

See [`examples/operator-candidates.sample.json`](../examples/operator-candidates.sample.json) for the exact candidate JSON schema.

---

## Harness-Specific Output Paths

| Harness ID | Generated Files | How Model Conflicts Are Avoided |
| --- | --- | --- |
| `antigravity` | `.agent/skills/cad-agent-bridge/SKILL.md` + `cad-agent-bridge.config.json` | Engineer inherits active session; Operator uses scored available vision/browser model |
| `codex` | `.codex/skills/cad-agent-bridge/SKILL.md`, `.codex/subagents.cad-agent-bridge.toml` | `cad_engineer` model line is commented out by default (`user_choice`); `cad_operator` binds only to verified available model |
| `claude-code` | `CLAUDE.cad-agent-bridge.md`, `.claude/agents/cad-engineer.md`, `.claude/agents/cad-operator.md` | `cad-engineer.md` sets `model: inherit`; `cad-operator.md` sets scored available Operator model |
| `gemini-cli` | `GEMINI.cad-agent-bridge.md` | Reads resolved config; Engineer stays user-controlled |
| `grok-build` | `.grok/cad-agent-bridge.md` | Reads resolved config; Engineer stays user-controlled |
| `cursor` | `.cursor/rules/cad-agent-bridge.mdc` | Engineer inherits active Composer/Agent model |
| `ollama` | `ollama/Modelfile.cad-agent-bridge` | Uses user-selected local model from `ollama list` |

Install all harness templates at once (preview with `--dry-run` first):
```bash
node src/cli.mjs configure --harness all --target ./my-cad-repo --dry-run
```
