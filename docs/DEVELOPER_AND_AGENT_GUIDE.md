# ShapeForge — Developer & AI Agent Technical Guide

> **Looking for the quick visual overview and honest benchmark summary?** See the main [README](../README.md).  
> This guide holds the full architecture, multi-harness setup, CLI reference, operator playbook, FeatureScript specs, and verification gates for developers and AI agents.

---

## 1. System Architecture

```text
       YOUR REQUEST
            │
            ▼
  ┌───────────────────┐  High-reasoning model (user_choice: Neon / Pro / Opus / Grok)
  │ Agent 1: Engineer │  Design math · FeatureScript 3149 · Parallel parts · Review
  └─────────┬─────────┘
            │  Parameter-only JSON diffs + compact execution.json
            ▼
  ┌───────────────────┐  Zero-dependency Node.js CLI (0 LLM tokens / 0 API calls)
  │ Local Core Engine │  Clearance checks · 1,800+ sweeps · Assembly DAG · SHA-256 locks
  └─────────┬─────────┘
            │  Shared CAD-Project/ workspace
            ▼
  ┌───────────────────┐  Mode A: Assisted Manual (default, ToS-safe, 0 browser tokens)
  │ Agent 2 / Handoff │  Mode B: Batched Flash Browser Operator (supervised sessions)
  └─────────┬─────────┘  Mode C: Pluggable FreeCAD / Fusion adapter stubs
            │
            ▼
  ┌───────────────────┐  Native Parasolid evVolume · evBox3d · evArea · evCollision
  │ Onshape Studio    │  setFeatureComputedParameter() -> Feature Tree PASS/FAIL
  └─────────┬─────────┘  Prints CADREPORT|v1 & ASMREPORT|v1 (0 REST/MCP API calls)
            │
            ▼
   PASS (1 token)  /  FAIL <concise reason>
```

---

## 2. Universal Copy-Paste Setup Prompt (Any AI Harness)

Paste into **Antigravity, OpenAI Codex, Claude Code, Gemini CLI, Grok Build, Cursor, or any CLI coding agent**. The agent discovers your environment and available models, researches live API pricing & benchmarks, selects the best cost-per-performance **Execution Layer (Agent 2)**, and leaves **Agent 1 (CAD Engineer)** as `user_choice` (zero model conflicts):

```text
Clone https://github.com/jagathsrujan/shapeforge.git, cd shapeforge, run `node src/cli.mjs discover --json`, and inspect which models and browser capabilities are available in this harness. Ask me which AI lab(s) I prefer and whether I want `assisted_manual` (default, ToS-safe) or `supervised_browser_operator` mode (explain Onshape Terms of Use Section 4 and Free-plan notices). Search the live web for current API pricing (input/cached/output per 1M tokens) and visual/browser performance benchmarks for the available models in my chosen lab(s), save a candidates JSON matching `examples/operator-candidates.sample.json`, and run `node scripts/install.mjs --non-interactive --harness <detected> --mode <mode> --lab <lab> --candidates <file.json> --engineer-model user_choice --target .` so the best cost-per-performance Execution Layer model is selected while the CAD Engineer model stays user-configurable with zero conflicts. Then run `npm test`, `node src/cli.mjs benchmark`, initialize `./CAD-Project`, run `examples/sweep-config.json`, show me the cost-per-performance table, and walk me through testing `./CAD-Project/model.fs` in Onshape.
```

Harness-specific prompts: [`prompts/UNIVERSAL_SETUP_PROMPT.md`](../prompts/UNIVERSAL_SETUP_PROMPT.md) · [`prompts/HARNESS_PROMPTS.md`](../prompts/HARNESS_PROMPTS.md)

---

## 3. Multi-Harness Support Matrix

| Harness | Install / Configure Command | Agent 1 (CAD Engineer) | Agent 2 (Execution Layer) |
| --- | --- | --- | --- |
| **Google Antigravity** | `node scripts/install.mjs --harness antigravity` | User-configured (`user_choice`) | Best cost/perf vision model (e.g., `flash` browser subagent) |
| **OpenAI Codex** | `node scripts/install.mjs --harness codex` | User-configured (unset in TOML) | Live-scored best cost/perf OpenAI/lab visual model |
| **Anthropic Claude Code** | `node scripts/install.mjs --harness claude-code` | User-configured (`model: inherit`) | Live-scored best cost/perf available Operator model |
| **Google Gemini CLI** | `node scripts/install.mjs --harness gemini-cli` | User-configured (active session) | Live-scored best cost/perf Gemini/lab model or `assisted_manual` |
| **xAI Grok Build** | `node scripts/install.mjs --harness grok-build` | User-configured (active session) | Live-scored best cost/perf Grok/lab multimodal model |
| **Cursor** | `node scripts/install.mjs --harness cursor` | User-configured (active Composer) | Live-scored best cost/perf model from enabled labs |
| **Ollama (Local)** | `node scripts/install.mjs --harness ollama` | Any local model (`ollama list`) | `assisted_manual` / local FreeCAD (0 USD API cost) |

Root [`AGENTS.md`](../AGENTS.md) acts as the automatic universal entrypoint across harnesses.

---

## 4. Complete CLI Reference (Zero External Dependencies — Node.js ≥ 18)

### Single Parametric Part
```bash
# Initialize workspace (mounting-plate | l-bracket | enclosure-box | custom)
node src/cli.mjs init ./CAD-Project --template mounting-plate

# Parameter-only update (bumps revision, regenerates model.fs)
node src/cli.mjs patch ./CAD-Project '{"holeInsetMm":10}'

# Evaluate 1,800 local design candidates in milliseconds (0 API calls, 0 LLM tokens)
node src/cli.mjs sweep examples/sweep-config.json --out ./CAD-Project/sweep-results.json

# Emit revisioned handoff packet with SHA-256 & lock guards
node src/cli.mjs handoff ./CAD-Project --action update_feature --mode assisted_manual

# Validate Onshape FeatureScript Notices telemetry locally (-> 1-token PASS or concise FAIL)
node src/cli.mjs record-result ./CAD-Project --rev 2 \
  --report "CADREPORT|v1|mounting-plate|P1-80-50-5-5-10|PASS|solids=1|box=80x50x5|vol=19607.30|area=9457.08|holes=4|issues=NONE"

# Launch offline interactive CAD preview & validator web studio
npm run preview
```

### Modular History-Preserving Multi-Part Assemblies
```bash
# 1. Initialize assembly DAG workspace
node src/cli.mjs assembly init ./my-asm --name pillow-block-assembly

# 2. Add separate parts (each gets its own parts/<id>/ directory & FS_<id> Feature Studio)
node src/cli.mjs assembly add-part ./my-asm base_plate --template mounting-plate --grounded
node src/cli.mjs assembly add-part ./my-asm mount_bracket --template l-bracket

# 3. Declare mates via owned opMateConnector tags (FASTENED|REVOLUTE|SLIDER|CYLINDRICAL|PLANAR)
node src/cli.mjs assembly add-mate ./my-asm plate_to_bracket \
  --moving mount_bracket:MC_BASE_BOTTOM --fixed base_plate:MC_TOP_CENTER \
  --type FASTENED --flip-z true

# 4. Generate dirty-only handoff packet & validate Onshape notices (parts + mates + evCollision)
node src/cli.mjs assembly handoff ./my-asm --mode assisted_manual
node src/cli.mjs assembly validate ./my-asm --report-file ./notices.txt

# 5. Later edits mark ONLY the changed Feature Studio dirty (sibling history 100% preserved!)
node src/cli.mjs assembly patch-part ./my-asm base_plate '{"thicknessMm":12}'
```

---

## 5. Fast Agent Playbooks & Templates

- **Agent 1 (CAD Engineer) 1-Page Cheatsheet:** [`docs/FEATURESCRIPT_QUICKREF.md`](./FEATURESCRIPT_QUICKREF.md) — `FeatureScript 3149` header, static top-level `LengthBoundSpec` rules, `registerPartAndConnector()`, `setFeatureComputedParameter()`, and `CADREPORT|v1` formatting. *(Using this single page cut parallel 5-part authoring to `174 s` and `0` compile retries.)*
- **Agent 2 (Browser Operator) Batched Playbook:** [`docs/ONSHAPE_OPERATOR_PLAYBOOK.md`](./ONSHAPE_OPERATOR_PLAYBOOK.md) — Batched Ace `setValue()` + Commit macros, `Alt+c` tool search, `{ force: true }` dialog acceptance over info toasts, deterministic `{✓}` notices scraping, `Shift+7`/`Shift+1`/`Shift+5` + `f` view shortcuts, and strict head-`browser_sandbox/references/` file staging (zero inline code tokens in `send_message`).
- **Built-In Templates & Telemetry Library:**
  - [`featurescript/mounting_plate_selfcheck.fs`](../featurescript/mounting_plate_selfcheck.fs)
  - [`featurescript/l_bracket_selfcheck.fs`](../featurescript/l_bracket_selfcheck.fs)
  - [`featurescript/enclosure_box_selfcheck.fs`](../featurescript/enclosure_box_selfcheck.fs)
  - [`featurescript/telemetry_harness.fs`](../featurescript/telemetry_harness.fs)
  - [`featurescript/assembly_mate_selfcheck.fs`](../featurescript/assembly_mate_selfcheck.fs)
  - [`featurescript/assembly_verify_selfcheck.fs`](../featurescript/assembly_verify_selfcheck.fs)

---

## 6. Verification & Release Gates

```bash
npm test                  # 22/22 unit, discovery, ranking, assembly DAG, protocol & CLI tests
node src/cli.mjs benchmark # Token-reduction & local sweep speed benchmark
npm run verify:clean       # Isolated fresh git-clone verification gate
```

---

## 7. Complete Documentation Map

- [`docs/BENCHMARK_FREECAD_MCP_VS_SHAPEFORGE.md`](./BENCHMARK_FREECAD_MCP_VS_SHAPEFORGE.md) — Full transcript-audited benchmark suite (Single-Part Exercise 01 + 5-Part Parallel Assembly)
- [`docs/FEATURESCRIPT_QUICKREF.md`](./FEATURESCRIPT_QUICKREF.md) — 1-page `FeatureScript 3149` authoring reference for Agent 1
- [`docs/ONSHAPE_OPERATOR_PLAYBOOK.md`](./ONSHAPE_OPERATOR_PLAYBOOK.md) — Batched Playwright recipes & zero-inline-code handoff rules for Agent 2
- [`docs/ASSEMBLIES_AND_HISTORY.md`](./ASSEMBLIES_AND_HISTORY.md) — Modular assemblies, owned Mate Connectors, history retention, and `evCollision()`
- [`docs/ARCHITECTURE.md`](./ARCHITECTURE.md) — Deep dive into two-agent separation, `CAD-Project/` schema, and pluggable engines
- [`docs/BROWSER_WORKFLOW_AND_NOTICES.md`](./BROWSER_WORKFLOW_AND_NOTICES.md) — `assisted_manual` vs. `supervised_browser_operator`, 9 safeguards, Onshape ToS notices
- [`docs/MULTI_HARNESS_SETUP.md`](./MULTI_HARNESS_SETUP.md) — Harness-by-harness setup instructions
- [`docs/MODEL_PAIRING_PRESETS.md`](./MODEL_PAIRING_PRESETS.md) — Cross-lab model pairings & tiered credit-savings estimates
- [`docs/FEATURESCRIPT_TELEMETRY.md`](./FEATURESCRIPT_TELEMETRY.md) — `CADREPORT|v1`, `ASMREPORT|v1`, and `setFeatureComputedParameter()` spec
- [`docs/LIVE_VERIFICATION.md`](./LIVE_VERIFICATION.md) — Verbatim live Onshape verification logs
- [`prompts/`](../prompts/) — Engineer, Operator, and Harness setup prompts
