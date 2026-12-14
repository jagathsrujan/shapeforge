# AGENTS.md — Universal Multi-Harness Instructions for `shapeforge`

This file is automatically read by Codex, Antigravity, Cursor, Gemini CLI, Claude Code, Grok Build, and other agent harnesses.

## Mission
Deliver iterative, verifiable agentic CAD in **Onshape** (with pluggable FreeCAD / Fusion adapter stubs) while consuming **0 metered Onshape REST/MCP API calls** and keeping LLM token consumption focused solely on engineering design and failure resolution.

## Smart Conflict-Free Installation & Model Selection
When a user asks you to install or set up `shapeforge`:
1. **Discover environment first:** Run `node src/cli.mjs discover --json` and inspect which models and browser capabilities are actually available in your active harness.
2. **Clarify preferences if needed:** Ask the user which AI lab(s) they prefer for the Execution Layer, whether they want `assisted_manual` (default, ToS-safe) or `supervised_browser_operator` mode, and whether to leave Agent 1 (CAD Engineer) as `user_choice` (recommended).
3. **Research live web pricing & performance:** Search the web for current API prices (input, cached input, output per 1M tokens) and visual/browser/computer-use benchmarks for the candidate models **actually available** in that harness and chosen lab.
4. **Rank & install conflict-free:** Feed the researched candidates JSON into `node scripts/install.mjs --non-interactive --candidates <file.json> ...` (or `node src/cli.mjs select-operator` + `configure`). This picks the highest cost-per-performance Execution Layer (Agent 2) model + fallback, **leaves Agent 1 (CAD Engineer) user-configurable with zero hardcoded model overrides**, writes `shapeforge.config.json`, and dynamically renders the harness adapter files.

## Architecture at a Glance
1. **Agent 1 — CAD Engineer (User-Configured Model):** Reads `docs/FEATURESCRIPT_QUICKREF.md` (1-page `FeatureScript 3149` reference), translates requirements into `CAD-Project/design.json`, runs deterministic local sweeps and validation via `node src/cli.mjs`, authors self-checking FeatureScript (parallelizing multi-part assemblies across separate `parts/<partId>/model.fs` files), inspects screenshots on demand, and fixes geometry/compile failures. Never pastes `.fs` code inline into browser `send_message` — stages files into the head conversation's `browser_sandbox/references/`.
2. **Agent 2 — Execution Layer / CAD Operator (Cost-Performance-Selected Model, or Human in Assisted Manual Mode):** Reads compact `CAD-Project/execution.json`, follows `docs/ONSHAPE_OPERATOR_PLAYBOOK.md` (batched Ace `setValue()` + Commit, `Alt+c` tool search, `{ force: true }` dialog accept, deterministic `{✓}` notices scrape, `Shift+7`/`Shift+1`/`Shift+5` + `f` view shortcuts) ONLY in user-supervised/authorized workflows (defaulting to `assisted_manual`), verifies regeneration and `setFeatureComputedParameter()` status, and records telemetry via `node src/cli.mjs record-result`.
3. **Deterministic Local Tooling (`src/cli.mjs`, zero external npm deps):** Environment discovery, cost-per-performance operator ranking, parameter patching, analytical validation, 1,000+ candidate sweeps, FeatureScript generation, revision snapshotting, lockfiles, SHA-256 immutability enforcement, and compact 1-token `PASS` / concise `FAIL <reason>` reporting. See `docs/DEVELOPER_AND_AGENT_GUIDE.md` for the full CLI & harness reference.

## Mandatory User Notices (Always Communicate Upfront)
- **Onshape Terms of Use (Section 4):** Prohibits unauthorized automated means to access the service. `shapeforge` defaults to `assisted_manual` mode (user pastes/commits in Feature Studio). Only use `supervised_browser_operator` when the user explicitly requests and supervises interactive browser assistance in their own signed-in session (or holds Onshape authorization).
- **Onshape Free Plan:** Non-commercial use only; all documents are public.
- **Zero Credential / Bot Bypass:** Users sign in directly in their own browser. Never ask for passwords, never spoof sessions, and never solve or bypass CAPTCHAs/bot challenges.

## Modular Multi-Part Assemblies & History Preservation
For multi-part assemblies, **never** collapse separate parts into one monolithic FeatureScript. Use `shapeforge assembly`:
- Author each part in its own directory (`parts/<partId>/`) and its own Feature Studio (`FS_<partId>`) with named owned `opMateConnector` entities (`shapeForgePart`, `shapeForgeMC`, `shapeForgeMCOwner`).
- Mate parts using separate downstream `Assembly Mate (Self-Check)` features (`featurescript/assembly_mate_selfcheck.fs`) and audit pairwise clashes with `Assembly Verifier (Self-Check)` (`featurescript/assembly_verify_selfcheck.fs`).
- When modifying a part, use `shapeforge assembly patch-part` and `shapeforge assembly handoff` so ONLY dirty Feature Studios are updated and untouched parts retain 100% intact Feature Tree history.
- See `docs/ASSEMBLIES_AND_HISTORY.md` for full details.

## Mandatory Verification Before Claiming Success
Before confirming to a user that the setup works, ALWAYS run:
```bash
npm test
node src/cli.mjs benchmark
```
And verify that all unit, discovery, model-selection, protocol, CLI, harness, and telemetry tests pass with exit code `0`.
