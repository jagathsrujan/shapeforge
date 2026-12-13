# Universal One-Shot Setup & Smart Model-Selection Prompt (Works in Any Harness)

Copy and paste the block below into **Antigravity, OpenAI Codex, Claude Code, Gemini CLI, Grok Build, Cursor, or any AI coding agent**:

```text
Set up and verify `cad-agent-bridge` for zero-API-quota agentic CAD with Onshape, with automatic conflict-free Execution Layer model selection.

Follow these steps in order:
1. Check prerequisites (`node --version` >= 18, `git --version`), clone https://github.com/jagathsrujan/cad-agent-bridge.git (or use the current repo if already cloned), and `cd cad-agent-bridge`.
2. Run environment discovery first:
   - `node src/cli.mjs discover --json`
   - Also inspect which models and browser/computer-use capabilities are actually available in YOUR current harness right now (do NOT assume hardcoded model names).
3. Ask me quick clarifying questions (only for anything not obvious):
   - Which AI lab(s) / provider(s) I want to use for the Execution Layer (e.g. OpenAI, Google, Anthropic, xAI, local Ollama, or compare all labs available in this harness),
   - Whether I want `assisted_manual` (default, 100% ToS-safe) or `supervised_browser_operator` mode (explain Onshape Terms of Use Section 4 and Free-plan public/non-commercial notices upfront),
   - Whether I want to leave Agent 1 (CAD Engineer) as `user_choice` (recommended: inherits whatever model I choose in my active session so there are zero model conflicts) or set a specific Engineer model.
4. Search the live web for the CURRENT API pricing (input, cached input, and output USD per 1M tokens), vision / browser / computer-use benchmark performance, reliability, and speed for every candidate model that is actually available in this harness and matches my preferred lab(s).
5. Save those live-researched candidates to a temporary JSON file matching `examples/operator-candidates.sample.json` (with `availableInHarness: true` ONLY for models verified available here, plus source URLs), and run the installer to deterministically rank cost-per-performance and install conflict-free adapters:
   - `node scripts/install.mjs --non-interactive --harness <detected-harness> --mode <chosen-mode> --lab <chosen-lab> --candidates <researched.json> --engineer-model <user_choice-or-selected> --target .`
   Show me the ranked cost-per-performance comparison table (cost/1M, performance score, value score, selected Execution Layer model + fallback) and confirm that Agent 1 (CAD Engineer) remains freely configurable by me with zero model conflicts.
6. Run full verification BEFORE telling me it works:
   - `npm test`
   - `node src/cli.mjs benchmark`
   - Smoke test `./CAD-Project`: initialize with `mounting-plate` (`80×50×5 mm`, 4× Ø5 mm holes, 8 mm inset), run `node src/cli.mjs sweep examples/sweep-config.json`, create a handoff packet, and verify `model.fs` generation.
7. Report the verification results, explain how to launch `npm run preview`, and ask whether I want to test `./CAD-Project/model.fs` in Onshape now or design a custom part.
```
