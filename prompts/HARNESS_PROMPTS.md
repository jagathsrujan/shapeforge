# Harness-Specific Copy-Paste Setup Prompts

Every prompt below uses **dynamic harness/model discovery + live web pricing & performance research** so the Execution Layer (Agent 2) always picks the best cost-per-performance model **actually available in your harness**, while **Agent 1 (CAD Engineer) is left to you** with zero hardcoded model conflicts.

---

## 1. Google Antigravity
```text
Clone https://github.com/jagathsrujan/cad-agent-bridge.git, cd cad-agent-bridge, and run `node src/cli.mjs discover --json`.
Check which models and browser capabilities are available in this Antigravity harness. Ask me which lab(s) I want to compare and whether I want `assisted_manual` (default) or `supervised_browser_operator` mode (explain Onshape Section 4 & Free-plan notices).
Search the web for current API pricing (input/cached/output per 1M tokens) and visual/browser computer-use benchmarks of the models available here, build a candidates JSON (`examples/operator-candidates.sample.json` format), and run:
`node scripts/install.mjs --non-interactive --harness antigravity --mode <mode> --lab <lab> --candidates <file.json> --engineer-model user_choice --target .`
Leave Agent 1 (CAD Engineer) as `user_choice` so I can switch my main model freely with zero conflicts. Verify `npm test`, `node src/cli.mjs benchmark`, and initialize `./CAD-Project`, then present the cost-per-performance table and ask how I want to run my first Onshape test.
```

---

## 2. OpenAI Codex
```text
Clone https://github.com/jagathsrujan/cad-agent-bridge.git, cd cad-agent-bridge, and run `node src/cli.mjs discover --json`.
Inspect which models and browser/computer-use capabilities are actually available in this Codex environment. Ask me whether I want to restrict to OpenAI models or compare other configured labs, and confirm `assisted_manual` vs `supervised_browser_operator` mode (surfacing Onshape Section 4 & Free-plan notices).
Search the live web for current Codex/OpenAI API credit rates (input/cached/output per 1M tokens) and computer-use/vision benchmarks for the available models, write a candidates JSON, and run:
`node scripts/install.mjs --non-interactive --harness codex --mode <mode> --lab <lab> --candidates <file.json> --engineer-model user_choice --target .`
Keep `cad_engineer` unset (`user_choice`) in `.codex/subagents.cad-agent-bridge.toml` so it never conflicts with my chosen engineering model, bind `cad_operator` to the highest cost-per-performance available visual model, run `npm test` + `benchmark`, and summarize the results.
```

---

## 3. Anthropic Claude Code
```text
Clone https://github.com/jagathsrujan/cad-agent-bridge.git, cd cad-agent-bridge, and run `node src/cli.mjs discover --json`.
Check which Claude/provider models and browser tools (MCP/Playwright or assisted manual) are available here. Ask me my preferred lab and execution mode (explaining Onshape Section 4 & Free-plan notices).
Search the live web for current API pricing (input/cached/output per 1M tokens) and computer-use/vision performance of the available models, create a candidates JSON, and run:
`node scripts/install.mjs --non-interactive --harness claude-code --mode <mode> --lab <lab> --candidates <file.json> --engineer-model user_choice --target .`
Ensure `.claude/agents/cad-engineer.md` uses `model: inherit` (user-controlled, zero conflicts) while `.claude/agents/cad-operator.md` uses the best cost-per-performance available Execution Layer model. Run `npm test` + `benchmark` and walk me through testing `./CAD-Project`.
```

---

## 4. Google Gemini CLI
```text
Clone https://github.com/jagathsrujan/cad-agent-bridge.git, cd cad-agent-bridge, and run `node src/cli.mjs discover --json`.
Detect available Gemini models and browser extensions, ask my preferred execution mode and lab, search the live web for current pricing and multimodal speed/accuracy benchmarks of available models, and run `node scripts/install.mjs --non-interactive --harness gemini-cli --candidates <file.json> --engineer-model user_choice --target .`.
Run `npm test`, `node src/cli.mjs benchmark`, and a local sweep on `examples/sweep-config.json`, explain Onshape Terms notices, and confirm readiness.
```

---

## 5. xAI Grok Build
```text
Clone https://github.com/jagathsrujan/cad-agent-bridge.git, cd cad-agent-bridge, and run `node src/cli.mjs discover --json`.
Detect available Grok/other models and browser tools, ask me my preferred lab and execution mode (with Onshape Section 4 & Free-plan notices), search the live web for current pricing and vision/UI benchmarks of available models, and run `node scripts/install.mjs --non-interactive --harness grok-build --candidates <file.json> --engineer-model user_choice --target .`.
Leave CAD Engineer as `user_choice`, select the highest cost-per-performance Execution Layer model, run `npm test` + `benchmark`, and summarize the setup.
```

---

## 6. Cursor
```text
Clone https://github.com/jagathsrujan/cad-agent-bridge.git, cd cad-agent-bridge, and run `node src/cli.mjs discover --json`.
Check which provider labs and browser tools are active in Cursor, ask which lab(s) I want considered for the Execution Layer, search the live web for current API pricing and vision/browser performance of those available models, and run `node scripts/install.mjs --non-interactive --harness cursor --candidates <file.json> --engineer-model user_choice --target .`.
Verify `npm test`, explain `npm run preview`, and confirm `.cursor/rules/cad-agent-bridge.mdc` has zero conflicting Engineer model overrides.
```

---

## 7. Ollama / Local Open-Weight Models (100% Free Local Setup)
```bash
git clone https://github.com/jagathsrujan/cad-agent-bridge.git
cd cad-agent-bridge
node src/cli.mjs discover
npm run setup
```
Or run non-interactively with your installed Ollama model (from `ollama list`):
```bash
node scripts/install.mjs --non-interactive --harness ollama --mode assisted_manual --lab local --engineer-model <your-ollama-model> --target .
ollama create cad-engineer-local -f ollama/Modelfile.cad-agent-bridge
npm test
npm run preview
```
