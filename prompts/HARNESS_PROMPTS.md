# Harness-Specific Copy-Paste Setup Prompts

Choose your AI coding harness below and copy-paste its prompt directly.

---

## 1. Google Antigravity
```text
Clone https://github.com/jagathsrujan/cad-agent-bridge.git into a workspace directory, run `npm test` and `node src/cli.mjs benchmark`, and install the Antigravity skill via `node src/cli.mjs install-harness antigravity --target .`.
Configure yourself as Agent 1 (CAD Engineer — high reasoning) and use the built-in `browser` subagent on `Model: "flash"` as Agent 2 (CAD Operator) ONLY when I explicitly ask for a supervised live Onshape session (defaulting to `assisted_manual` mode).
Initialize `./CAD-Project` with a 4-hole mounting plate (80×50×5 mm, Ø5 mm holes, 8 mm inset), run the 1,000+ local sweep (`examples/sweep-config.json`), explain Onshape Terms of Use notices, and confirm everything passes before asking me how to run my first Onshape test.
```

---

## 2. OpenAI Codex
```text
Clone https://github.com/jagathsrujan/cad-agent-bridge.git, run `npm test` and `node src/cli.mjs benchmark`, and install the Codex skill and subagent config via `node src/cli.mjs install-harness codex --target .`.
Use a two-agent architecture:
- Agent 1 (CAD Engineer): `gpt-6.3-astra` (high reasoning) using `prompts/ENGINEER_AGENT_PROMPT.md`
- Agent 2 (CAD Operator): `gpt-6.1-terra` (low reasoning, escalating to medium on UI changes; fallback `gpt-6.1-sol`) using `prompts/OPERATOR_AGENT_PROMPT.md`
Keep all handoffs inside `./CAD-Project/` via `node src/cli.mjs handoff` and `record-result` so verification returns 1-token `PASS` / concise `FAIL`. Explain Onshape Section 4 and Free-plan notices, default to `assisted_manual` mode, run an end-to-end local verification on `./CAD-Project`, and wait for my confirmation before opening Onshape.
```

---

## 3. Anthropic Claude Code
```text
Clone https://github.com/jagathsrujan/cad-agent-bridge.git, run `npm test` and `node src/cli.mjs benchmark`, and install the Claude Code agents via `node src/cli.mjs install-harness claude-code --target .`.
Inspect `.claude/agents/cad-engineer.md` (Opus) and `.claude/agents/cad-operator.md` (Sonnet/Haiku).
Run a full local verification of `./CAD-Project` (init -> patch -> 1,000+ candidate sweep -> handoff -> sample telemetry validation), summarize the Onshape Terms of Use notices and browser workflow, and ask me what parametric part to design first.
```

---

## 4. Google Gemini CLI
```text
Clone https://github.com/jagathsrujan/cad-agent-bridge.git, run `npm test` and `node src/cli.mjs benchmark`, and install the Gemini CLI instructions via `node src/cli.mjs install-harness gemini-cli --target .`.
Use Gemini Pro for engineering design/FeatureScript generation and Gemini Flash (or `assisted_manual` handoff) for execution. Initialize `./CAD-Project`, run `examples/sweep-config.json`, verify telemetry parsing, explain the Onshape Terms of Use notices, and ask me what part to build.
```

---

## 5. xAI Grok Build
```text
Clone https://github.com/jagathsrujan/cad-agent-bridge.git, run `npm test` and `node src/cli.mjs benchmark`, and install the Grok Build rules via `node src/cli.mjs install-harness grok-build --target .`.
Use flagship Grok reasoning for Agent 1 (CAD Engineer) and fast multimodal Grok for Agent 2 (CAD Operator) when running supervised browser sessions, defaulting to `assisted_manual` mode. Verify `npm test`, run the local mounting-plate workflow and 1,000+ sweep, surface the Onshape Terms notices, and confirm readiness.
```

---

## 6. Cursor
```text
Clone https://github.com/jagathsrujan/cad-agent-bridge.git, run `npm test` and `node src/cli.mjs benchmark`, and install the Cursor rule via `node src/cli.mjs install-harness cursor --target .`.
Read `.cursor/rules/cad-agent-bridge.mdc` and `AGENTS.md`. Initialize `./CAD-Project`, run a local sweep and telemetry validation test, explain how to launch `npm run preview` for the offline CAD viewer and how to paste `./CAD-Project/model.fs` into Onshape with 0 API calls.
```

---

## 7. Ollama / Local Open-Weight Models (100% Free Local Setup)
```bash
git clone https://github.com/jagathsrujan/cad-agent-bridge.git
cd cad-agent-bridge
npm test
node src/cli.mjs install-harness ollama --target .
ollama create cad-engineer-local -f ollama/Modelfile.cad-agent-bridge
node src/cli.mjs init ./CAD-Project --template mounting-plate
node src/cli.mjs sweep examples/sweep-config.json --out ./CAD-Project/sweep-results.json
npm run preview
```
Then paste `CAD-Project/model.fs` into Onshape Feature Studio (0 Onshape API calls, \$0 LLM cost) and run `node src/cli.mjs validate ./CAD-Project --report "<CADREPORT line>"`.
