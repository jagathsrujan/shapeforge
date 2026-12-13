# Multi-Harness Setup Guide

`cad-agent-bridge` has **zero external npm dependencies** (Node.js >= 18 only) and ships portable skills, rules, subagent templates, and copy-paste prompts for every major agent harness.

## Universal Quickstart (All Harnesses)
```bash
git clone https://github.com/jagathsrujan/cad-agent-bridge.git
cd cad-agent-bridge
npm test                  # Run full multi-test verification suite
node src/cli.mjs benchmark
```

---

## Harness-by-Harness Installation

### 1. Google Antigravity
```bash
node src/cli.mjs install-harness antigravity --target .
```
- Installs `.agent/skills/cad-agent-bridge/SKILL.md`.
- **Two-Agent Setup:** Main Antigravity agent acts as **CAD Engineer** (high reasoning); the built-in `browser` subagent with `Model: "flash"` acts as **CAD Operator** during explicitly supervised Onshape sessions.
- **Copy-paste prompt:** See [`prompts/HARNESS_PROMPTS.md`](../prompts/HARNESS_PROMPTS.md#1-google-antigravity).

### 2. OpenAI Codex
```bash
node src/cli.mjs install-harness codex --target .
```
- Installs `.codex/skills/cad-agent-bridge/SKILL.md` and `.codex/subagents.cad-agent-bridge.toml`.
- **Two-Agent Setup:** Configure `cad_engineer` on `gpt-6.3-astra` (High reasoning) and `cad_operator` on `gpt-6.1-terra` (Low -> Medium reasoning; fallback `gpt-6.1-sol`).
- **Copy-paste prompt:** See [`prompts/HARNESS_PROMPTS.md`](../prompts/HARNESS_PROMPTS.md#2-openai-codex).

### 3. Anthropic Claude Code
```bash
node src/cli.mjs install-harness claude-code --target .
```
- Installs `CLAUDE.cad-agent-bridge.md` plus `.claude/agents/cad-engineer.md` (`opus`) and `.claude/agents/cad-operator.md` (`sonnet`).
- Include or reference `CLAUDE.cad-agent-bridge.md` from your project's `CLAUDE.md`.
- **Copy-paste prompt:** See [`prompts/HARNESS_PROMPTS.md`](../prompts/HARNESS_PROMPTS.md#3-anthropic-claude-code).

### 4. Google Gemini CLI
```bash
node src/cli.mjs install-harness gemini-cli --target .
```
- Installs `GEMINI.cad-agent-bridge.md` (reference from `GEMINI.md`).
- Pairs Gemini Pro (engineering design & FeatureScript) with Gemini Flash or `assisted_manual` handoff.

### 5. xAI Grok Build
```bash
node src/cli.mjs install-harness grok-build --target .
```
- Installs `.grok/cad-agent-bridge.md` and reads root `AGENTS.md`.
- Pairs flagship Grok reasoning (Engineer) with fast multimodal Grok (Operator).

### 6. Cursor
```bash
node src/cli.mjs install-harness cursor --target .
```
- Installs `.cursor/rules/cad-agent-bridge.mdc` scoped to `CAD-Project/**`, `featurescript/**`, and `src/**`.

### 7. Ollama / Local Open-Weight Models
```bash
node src/cli.mjs install-harness ollama --target .
ollama create cad-engineer-local -f ollama/Modelfile.cad-agent-bridge
```
- Runs 100% locally (\$0 LLM API cost + 0 Onshape API calls) paired with `assisted_manual` Feature Studio paste or the pluggable FreeCAD adapter stub.

### Install All Harness Adapters at Once
```bash
node src/cli.mjs install-harness all --target ./my-cad-repo
```
Use `--dry-run` first to preview exact destination paths without writing files.
