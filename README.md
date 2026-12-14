# ShapeForge (`shapeforge`)

**Zero-API-quota, token-optimized, multi-harness agentic CAD for Onshape** — with native self-checking FeatureScript (`setFeatureComputedParameter()`), modular history-preserving multi-part assemblies, deterministic zero-dependency Node.js validation, 1,000+ local candidate sweeps, a two-agent **Engineer + Operator** architecture, an offline CAD preview studio, and pluggable FreeCAD / Fusion adapter stubs. *(Easy to type as `shapeforge` or dictate via speech-to-text as **"Shape Forge"**.)*

> **Important Onshape Notices**
> - **0 Metered API Calls:** Local design sweeps, analytical validation, and native FeatureScript regeneration in Onshape Feature Studio do **not** consume your annual Onshape REST/MCP API quota (2,500 calls/yr on Free & Standard plans).
> - **Terms of Use (Section 4):** Onshape's [Terms of Use](https://www.onshape.com/en/legal/terms-of-use) restrict unauthorized automated browser access. **`shapeforge` defaults to `assisted_manual` mode** (you paste/commit `CAD-Project/model.fs` in Feature Studio). Use `supervised_browser_operator` only in explicitly user-supervised or authorized sessions.
> - **Free Plan Scope:** Onshape Free accounts are restricted to non-commercial use with public documents.

---

## Copy-Paste Setup Prompt for Any AI Agent (Dynamic Model Discovery + Live Pricing Selection)

Paste this into **Antigravity, OpenAI Codex, Claude Code, Gemini CLI, Grok Build, Cursor, or any CLI coding agent**. The installing agent automatically detects your harness, browser capability, and available models, asks for your preferred lab & browser mode, searches the live web for API pricing and visual/computer-use benchmarks, picks the highest cost-per-performance **Execution Layer** model, and **leaves the CAD Engineer model completely up to you** (zero model conflicts!):

```text
Clone https://github.com/jagathsrujan/shapeforge.git, cd shapeforge, run `node src/cli.mjs discover --json`, and inspect which models and browser capabilities are available in this harness. Ask me which AI lab(s) I prefer and whether I want `assisted_manual` (default, ToS-safe) or `supervised_browser_operator` mode (explain Onshape Terms of Use Section 4 and Free-plan notices). Search the live web for current API pricing (input/cached/output per 1M tokens) and visual/browser performance benchmarks for the available models in my chosen lab(s), save a candidates JSON matching `examples/operator-candidates.sample.json`, and run `node scripts/install.mjs --non-interactive --harness <detected> --mode <mode> --lab <lab> --candidates <file.json> --engineer-model user_choice --target .` so the best cost-per-performance Execution Layer model is selected while the CAD Engineer model stays user-configurable with zero conflicts. Then run `npm test`, `node src/cli.mjs benchmark`, initialize `./CAD-Project`, run `examples/sweep-config.json`, show me the cost-per-performance table, and walk me through testing `./CAD-Project/model.fs` in Onshape.
```

Full prompts for each harness live in [`prompts/UNIVERSAL_SETUP_PROMPT.md`](./prompts/UNIVERSAL_SETUP_PROMPT.md) and [`prompts/HARNESS_PROMPTS.md`](./prompts/HARNESS_PROMPTS.md).

---

## Architecture

```text
       YOUR REQUEST
            │
            ▼
  ┌───────────────────┐  High-reasoning model (Pro / Astra / Opus / Grok)
  │ Agent 1: Engineer │  Design math · Custom FeatureScript · Review · Redesign
  └─────────┬─────────┘
            │  Parameter-only JSON diffs + compact execution.json
            ▼
  ┌───────────────────┐  Zero-dependency Node.js CLI (0 LLM tokens / 0 API calls)
  │ Local Core Engine │  Clearance checks · 1,000+ sweeps · SHA-256 & lock guards
  └─────────┬─────────┘
            │  Shared CAD-Project/ workspace
            ▼
  ┌───────────────────┐  Mode A: Assisted Manual (default, ToS-safe)
  │ Agent 2 / Handoff │  Mode B: Fast/visual Operator (Flash / Terra / Sonnet)
  └─────────┬─────────┘  Mode C: Pluggable FreeCAD / Fusion adapter stubs
            │
            ▼
  ┌───────────────────┐  Native evVolume · evBox3d · evArea · evSurfaceDefinition
  │ Onshape Studio    │  setFeatureComputedParameter() -> Feature Tree PASS/FAIL
  └─────────┬─────────┘  Prints CADREPORT|v1 & PLATE|...|END (0 API calls)
            │
            ▼
   PASS (1 token)  /  FAIL <concise reason>
```

---

## Quickstart (Zero External Dependencies — Node.js >= 18)

```bash
git clone https://github.com/jagathsrujan/shapeforge.git
cd shapeforge

# 1. Run full automated multi-test verification suite
npm test

# 2. Run token-reduction & two-agent savings benchmark
node src/cli.mjs benchmark

# 3. Initialize a shared CAD-Project/ workspace
node src/cli.mjs init ./CAD-Project --template mounting-plate

# 4. Apply a parameter-only update (bumps revision, regenerates model.fs)
node src/cli.mjs patch ./CAD-Project '{"holeInsetMm":10}'

# 5. Evaluate 1,800 local design candidates in milliseconds (0 API calls, 0 LLM tokens)
node src/cli.mjs sweep examples/sweep-config.json --out ./CAD-Project/sweep-results.json

# 6. Create a revisioned handoff packet for assisted manual or Operator execution
node src/cli.mjs handoff ./CAD-Project --action update_feature --mode assisted_manual

# 7. Validate Onshape FeatureScript Notices telemetry locally (returns 1-token PASS or concise FAIL)
node src/cli.mjs record-result ./CAD-Project --rev 2 \
  --report "PLATE|P1-80-50-5-5-10|1|80|50|5|19607.300918301276|4|10|10|5|5|70|10|5|5|10|40|5|5|70|40|5|5|END"

# 8. Launch the offline interactive CAD preview & validator web studio
npm run preview
```

---

## Multi-Harness Support & Conflict-Free Dynamic Setup

Run `npm run setup` (interactive) or let your agent run `node scripts/install.mjs --non-interactive --candidates <researched.json>` to:
1. Auto-detect your active harness, browser support, and available provider/local models (`node src/cli.mjs discover --json`),
2. Score available models using live web-researched API pricing + visual/computer-use benchmarks (`node src/cli.mjs select-operator`),
3. Bind **only the Execution Layer (Agent 2)** to the highest cost-per-performance available model and write `shapeforge.config.json`,
4. Leave **Agent 1 (CAD Engineer)** as `user_choice` (inherits your active session model — **zero hardcoded model conflicts**!).

| Harness | Install / Configure Command | Agent 1 (CAD Engineer) | Agent 2 (Execution Layer) |
| --- | --- | --- | --- |
| **Google Antigravity** | `node scripts/install.mjs --harness antigravity` | User-configured (active session) | Best cost/perf vision model available (e.g. `flash` browser subagent) |
| **OpenAI Codex** | `node scripts/install.mjs --harness codex` | User-configured (unset in TOML by default) | Live-scored best cost/perf OpenAI/lab visual model |
| **Anthropic Claude Code** | `node scripts/install.mjs --harness claude-code` | User-configured (`model: inherit`) | Live-scored best cost/perf available Operator model |
| **Google Gemini CLI** | `node scripts/install.mjs --harness gemini-cli` | User-configured (active session) | Live-scored best cost/perf Gemini/lab model or `assisted_manual` |
| **xAI Grok Build** | `node scripts/install.mjs --harness grok-build` | User-configured (active session) | Live-scored best cost/perf Grok/lab multimodal model |
| **Cursor** | `node scripts/install.mjs --harness cursor` | User-configured (active Composer/Agent) | Live-scored best cost/perf model from enabled labs |
| **Ollama (Local)** | `node scripts/install.mjs --harness ollama` | Any local model (`ollama list`) | `assisted_manual` / local FreeCAD (0 USD API cost) |

Root [`AGENTS.md`](./AGENTS.md) also acts as a universal entrypoint across harnesses.

---

## Built-In Parametric Templates & Universal Self-Check Harness

- **`mounting-plate`** ([`featurescript/mounting_plate_selfcheck.fs`](./featurescript/mounting_plate_selfcheck.fs)): Verified 4-hole mounting plate (`80 × 50 × 5 mm`, 4× `Ø5 mm` through-holes, `8 mm` inset → `19,607.30 mm³`, 1 solid body) with owned Mate Connectors, `setFeatureComputedParameter()`, `CADREPORT|v1`, and `PLATE|...|END`.
- **`l-bracket`** ([`featurescript/l_bracket_selfcheck.fs`](./featurescript/l_bracket_selfcheck.fs)): Parametric L-bracket with base & upright mounting holes, corner clearance checks, and 8 owned Mate Connectors.
- **`enclosure-box`** ([`featurescript/enclosure_box_selfcheck.fs`](./featurescript/enclosure_box_selfcheck.fs)): Hollow electronics enclosure with wall/floor cavity checks and 3 owned Mate Connectors.
- **`custom`** + [`featurescript/telemetry_harness.fs`](./featurescript/telemetry_harness.fs): Drop-in `runGeometrySelfCheck()` and `registerPartAndConnector()` helpers for arbitrary custom FeatureScript parts.
- **Modular Assemblies & History Preservation** ([`docs/ASSEMBLIES_AND_HISTORY.md`](./docs/ASSEMBLIES_AND_HISTORY.md), [`assembly_mate_selfcheck.fs`](./featurescript/assembly_mate_selfcheck.fs), [`assembly_verify_selfcheck.fs`](./featurescript/assembly_verify_selfcheck.fs)): Build every part in its own Feature Studio with named owned Mate Connectors, mate them cleanly with separate `Assembly Mate (Self-Check)` features (`FASTENED`, `REVOLUTE`, `SLIDER`, `CYLINDRICAL`, `PLANAR`), retain full parametric history via incremental dirty-only updates (`shapeforge assembly patch-part`), and catch solid interference via native `evCollision()`.

---

## Verification & Benchmarks

- **Head-to-Head Benchmark: FreeCAD MCP vs. ShapeForge + Onshape ([`docs/BENCHMARK_FREECAD_MCP_VS_SHAPEFORGE.md`](./docs/BENCHMARK_FREECAD_MCP_VS_SHAPEFORGE.md)):**
  - Controlled two-phase benchmark on **3DIEST Academy Practice Exercise 01 (`190-423-001`)** — Phase 1 (2D-to-3D Rev 1 build) + Phase 2 (5-parameter ECO edit with zero code rewrites), audited directly from raw `transcript.jsonl` logs ([`benchmarks/exercise-01/audit_summary.json`](./benchmarks/exercise-01/audit_summary.json)).
  - **Geometry Accuracy (Tie):** OpenCASCADE (FreeCAD) and Parasolid (Onshape) produced identical watertight solids matching to **`0.00033 mm³` (`8.6 ppb`)** on Rev 1 (`38,284.2112` vs. `38,284.2115 mm³`) and **`0.15 mm³` (`0.00037%`)** on Rev 2 (`41,710.50` vs. `41,710.65 mm³`).
  - **Honest Trade-Offs:** Local **FreeCAD MCP** is **~1.9×–2.2× faster** on cold single-part builds (`9m 21s` vs. `17m 58s` net / `20m 30s` active in `supervised_browser_operator` mode), uses **2.65× fewer combined fresh+output tokens** (`218k` vs. `577k`, though `52%` of ShapeForge's fresh tokens ran on cheap Flash), and works **100% offline/private** with direct `.FCStd`/`.step` disk export. **ShapeForge + Onshape** shines when **Onshape is your target CAD platform**: **`0` Onshape REST/MCP API calls** consumed, **first-shot `FeatureScript 3149` compile (`0` retries)**, live cloud Parasolid URL ([`shapeforge-bench-exercise-01`](https://cad.onshape.com/documents/8422ce5ff71bc688a7a5d183/w/9fc023c4fe21b454de0c95f6/e/1bb4419efbad27f22bf19467)) with native **`Exercise01 PASS`** Feature Tree dialog, **`FS_exercise01` untouched in Phase 2** (`3m 38s`, **37% fewer frontier reasoning output tokens** than FreeCAD on the ECO), and **`assisted_manual`** mode to drop browser-operator overhead to zero.
- **Automated Test Suite (`npm test`):** 22/22 tests passing — verifies environment discovery (zero secret leaks), cost-per-performance Execution Layer model selection, conflict-free dynamic harness rendering (`scripts/install.mjs`), modular assembly DAG + history-preserving incremental updates + clash validation, analytical geometry equations, FeatureScript generation (`FeatureScript 3149`), `CADREPORT|v1` + `ASMREPORT|v1` + `PLATE|...|END` telemetry parsing, 1,800-candidate local sweeping (<10 ms, 0 API calls), token reduction (~99%), two-agent protocol safeguards, and CLI end-to-end workflows.
- **Clean-Checkout Release Gate (`npm run verify:clean`):** Clones the repo into an isolated temporary directory and verifies zero dependencies, all tests, CLI commands, and benchmark execution from scratch.
- **Live Onshape Verification (Dec 13–14, 2026):**
  - Single-part self-check verified on [`cad-agent-bridge-live-test`](https://cad.onshape.com/documents/f0d5cfeaa53d1f4dd75525be/w/6ef76d149fd59570243fd9b0/e/b6ad7bd55824dec83067c22b) (`Mounting Plate PASS` / `FAIL_PARAMS`, exact 16-digit volume & surface area match).
  - Modular 2-part mated assembly, upstream history retention (`5 mm → 10 mm` thickness cascade with `errMm = 1.73e-15 mm`), and live `evCollision()` clash detection (`-2 mm` → `CLASH` / `interferePairs=1`) verified on [`cad-agent-bridge-assembly-test`](https://cad.onshape.com/documents/cdde36cc965591a76974ed44/w/37945372d3980f1fbeffed52/e/57a64cce496cfd33865a2b6c). Full log in [`docs/LIVE_VERIFICATION.md`](./docs/LIVE_VERIFICATION.md).
  - Complex 10-feature Exercise 01 Rev 1 & Rev 2 ECO verified live on [`shapeforge-bench-exercise-01`](https://cad.onshape.com/documents/8422ce5ff71bc688a7a5d183/w/9fc023c4fe21b454de0c95f6/e/1bb4419efbad27f22bf19467) against local FreeCAD MCP. Full report in [`docs/BENCHMARK_FREECAD_MCP_VS_SHAPEFORGE.md`](./docs/BENCHMARK_FREECAD_MCP_VS_SHAPEFORGE.md).

---

## Documentation Map
- [`docs/BENCHMARK_FREECAD_MCP_VS_SHAPEFORGE.md`](./docs/BENCHMARK_FREECAD_MCP_VS_SHAPEFORGE.md) — Head-to-head empirical benchmark: FreeCAD MCP vs. ShapeForge + Onshape (geometry, time, exact tokens, pros/cons, and product use-case guide)
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — Two-agent architecture, shared `CAD-Project/` layout, pluggable engines
- [`docs/ASSEMBLIES_AND_HISTORY.md`](./docs/ASSEMBLIES_AND_HISTORY.md) — Modular multi-part assemblies, owned Mate Connectors, FeatureScript mating, history preservation, and `evCollision()` clash detection
- [`docs/BROWSER_WORKFLOW_AND_NOTICES.md`](./docs/BROWSER_WORKFLOW_AND_NOTICES.md) — Assisted manual vs supervised operator flow, 9 safeguards, Onshape ToS notices
- [`docs/MULTI_HARNESS_SETUP.md`](./docs/MULTI_HARNESS_SETUP.md) — Detailed setup for every supported harness
- [`docs/MODEL_PAIRING_PRESETS.md`](./docs/MODEL_PAIRING_PRESETS.md) — Cross-lab model pairings & credit-savings estimates
- [`docs/FEATURESCRIPT_TELEMETRY.md`](./docs/FEATURESCRIPT_TELEMETRY.md) — `CADREPORT|v1`, legacy `PLATE`, and `setFeatureComputedParameter()` spec
- [`prompts/`](./prompts/) — Copy-pasteable prompts for end users and agents

## License
MIT © 2026 Jagath Srujan and contributors
