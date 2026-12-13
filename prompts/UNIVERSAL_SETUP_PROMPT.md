# Universal One-Shot Setup & Test Prompt (Works in Any Harness)

Copy and paste the block below into **Antigravity, OpenAI Codex, Claude Code, Gemini CLI, Grok Build, Cursor, or any CLI coding agent**:

```text
Set up and verify `cad-agent-bridge` for zero-API-quota agentic CAD with Onshape.

Do the following step by step:
1. Check prerequisites: confirm `node --version` (>= 18) and `git --version`.
2. Clone https://github.com/jagathsrujan/cad-agent-bridge.git (or use the current workspace if already cloned) and `cd cad-agent-bridge`.
3. Run the full automated verification suite BEFORE proceeding:
   - `npm test`
   - `node src/cli.mjs benchmark`
   Confirm all tests pass with 0 failures and report the token-reduction and sweep timing numbers to me.
4. Detect which harness you are running in (`antigravity`, `codex`, `claude-code`, `gemini-cli`, `grok-build`, `cursor`, or `ollama`) and install its adapter with:
   - `node src/cli.mjs install-harness <harness-id> --target .`
5. Explain clearly to me upfront:
   - How the two-agent split (CAD Engineer + CAD Operator) and shared `CAD-Project/` folder work,
   - That `assisted_manual` is the default ToS-safe handoff mode (and explain Onshape Terms of Use Section 4 + Free-plan public/non-commercial terms before any browser automation),
   - That iterative validation uses 0 Onshape REST/MCP API calls.
6. Run a quick end-to-end local smoke test:
   - Initialize `./CAD-Project` with template `mounting-plate` (`80 × 50 × 5 mm`, 4× Ø5 mm holes, 8 mm inset),
   - Run a local 1,000+ candidate sweep using `examples/sweep-config.json`,
   - Generate `./CAD-Project/model.fs` (including `setFeatureComputedParameter()`),
   - Create a revisioned handoff packet (`node src/cli.mjs handoff ./CAD-Project --mode assisted_manual`),
   - Start or tell me how to open the offline preview UI (`npm run preview`).
7. Ask me whether I want to:
   (a) Paste `./CAD-Project/model.fs` into my Onshape Feature Studio myself and send back the FeatureScript Notices line (`CADREPORT|v1|...` or `PLATE|...|END`) so you can validate it locally, OR
   (b) Sign in to Onshape in your browser pane for a supervised interactive test, OR
   (c) Design a custom part right now (tell me what part to build!).
```
