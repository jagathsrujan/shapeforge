# cad-agent-bridge

**Zero-API-quota, token-optimized, multi-harness agentic CAD for Onshape** — with native self-checking FeatureScript (`setFeatureComputedParameter()`), deterministic zero-dependency Node.js validation, 1,000+ local candidate sweeps, a two-agent **Engineer + Operator** architecture, an offline CAD preview studio, and pluggable FreeCAD / Fusion adapter stubs.

> **Important Onshape Notices**
> - **0 Metered API Calls:** Local design sweeps, analytical validation, and native FeatureScript regeneration in Onshape Feature Studio do **not** consume your annual Onshape REST/MCP API quota (2,500 calls/yr on Free & Standard plans).
> - **Terms of Use (Section 4):** Onshape's [Terms of Use](https://www.onshape.com/en/legal/terms-of-use) restrict unauthorized automated browser access. **`cad-agent-bridge` defaults to `assisted_manual` mode** (you paste/commit `CAD-Project/model.fs` in Feature Studio). Use `supervised_browser_operator` only in explicitly user-supervised or authorized sessions.
> - **Free Plan Scope:** Onshape Free accounts are restricted to non-commercial use with public documents.

---

## Copy-Paste Setup Prompt for Any AI Agent

Paste this into **Antigravity, OpenAI Codex, Claude Code, Gemini CLI, Grok Build, Cursor, or any CLI coding agent** to install, verify, and run your first local + Onshape test:

```text
Clone https://github.com/jagathsrujan/cad-agent-bridge.git, cd cad-agent-bridge, run `npm test` and `node src/cli.mjs benchmark`, install the matching harness adapter via `node src/cli.mjs install-harness <harness-id> --target .`, initialize `./CAD-Project` with the 80x50x5 mm mounting plate template, run `examples/sweep-config.json` locally, explain the Onshape Terms of Use notices and browser workflow clearly, and walk me through validating `./CAD-Project/model.fs` in Onshape.
```

More harness-specific prompts live in [`prompts/HARNESS_PROMPTS.md`](./prompts/HARNESS_PROMPTS.md) and [`prompts/UNIVERSAL_SETUP_PROMPT.md`](./prompts/UNIVERSAL_SETUP_PROMPT.md).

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
git clone https://github.com/jagathsrujan/cad-agent-bridge.git
cd cad-agent-bridge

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

## Multi-Harness Support

Install adapters cleanly with `node src/cli.mjs install-harness <id|all> --target <dir>`:

| Harness | Command | Engineer Model Preset | Operator Model Preset |
| --- | --- | --- | --- |
| **Google Antigravity** | `install-harness antigravity` | Flagship / Pro (High) | Built-in `browser` subagent (`flash`) |
| **OpenAI Codex** | `install-harness codex` | `gpt-6.3-astra` (High) | `gpt-6.1-terra` (Low → Med; fallback `gpt-6.1-sol`) |
| **Anthropic Claude Code** | `install-harness claude-code` | `claude-opus` (High) | `claude-sonnet` / `claude-haiku` |
| **Google Gemini CLI** | `install-harness gemini-cli` | Gemini Pro (High) | Gemini Flash (Low) |
| **xAI Grok Build** | `install-harness grok-build` | Grok flagship reasoning | Grok fast multimodal |
| **Cursor** | `install-harness cursor` | Frontier reasoning | Fast multimodal |
| **Ollama (Local)** | `install-harness ollama` | `qwen2.5-coder:32b` / `deepseek-r1:32b` | Assisted manual / local FreeCAD |

Root [`AGENTS.md`](./AGENTS.md) also acts as a universal entrypoint across harnesses.

---

## Built-In Parametric Templates & Universal Self-Check Harness

- **`mounting-plate`** ([`featurescript/mounting_plate_selfcheck.fs`](./featurescript/mounting_plate_selfcheck.fs)): Verified 4-hole mounting plate (`80 × 50 × 5 mm`, 4× `Ø5 mm` through-holes, `8 mm` inset → `19,607.30 mm³`, 1 solid body) with `setFeatureComputedParameter()`, `CADREPORT|v1`, and backward-compatible `PLATE|...|END`.
- **`l-bracket`** ([`featurescript/l_bracket_selfcheck.fs`](./featurescript/l_bracket_selfcheck.fs)): Parametric L-bracket with base & upright mounting holes and corner clearance validation.
- **`enclosure-box`** ([`featurescript/enclosure_box_selfcheck.fs`](./featurescript/enclosure_box_selfcheck.fs)): Hollow electronics enclosure with wall/floor thickness & cavity validation.
- **`custom`** + [`featurescript/telemetry_harness.fs`](./featurescript/telemetry_harness.fs): Drop-in `runGeometrySelfCheck()` wrapper for arbitrary custom FeatureScript parts.

---

## Verification & Benchmarks

- **Automated Test Suite (`npm test`):** 17/17 tests passing — verifies analytical geometry equations, FeatureScript generation (`FeatureScript 3149`), `CADREPORT|v1` + `PLATE|...|END` (including UI line-wrapped notices) telemetry parsing, tolerance rejection, 1,800-candidate local sweeping (<10 ms, 0 API calls), token reduction (~99%), two-agent protocol safeguards (stale revision rejection, SHA-256 immutability guard, `.operator.lock` concurrency lock, repeated-failure circuit breaker), CLI end-to-end workflows, and multi-harness installation.
- **Clean-Checkout Release Gate (`npm run verify:clean`):** Clones the repo into an isolated temporary directory and verifies zero dependencies, all tests, CLI commands, and benchmark execution from scratch.
- **Live Onshape Verification (Dec 13, 2026):** Verified live on [`cad-agent-bridge-live-test`](https://cad.onshape.com/documents/f0d5cfeaa53d1f4dd75525be/w/6ef76d149fd59570243fd9b0/e/b6ad7bd55824dec83067c22b) with **0 compile errors**, **`Mounting Plate PASS`** / **`Mounting Plate FAIL_PARAMS`** rendered directly in Onshape's Feature Tree via `setFeatureComputedParameter()`, exact 16-digit volume (`19,607.300918301276 mm³`) & surface area (`9,457.079632679488 mm²`) match, and **0 metered Onshape API calls**. Full log in [`docs/LIVE_VERIFICATION.md`](./docs/LIVE_VERIFICATION.md).

---

## Documentation Map
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — Two-agent architecture, shared `CAD-Project/` layout, pluggable engines
- [`docs/BROWSER_WORKFLOW_AND_NOTICES.md`](./docs/BROWSER_WORKFLOW_AND_NOTICES.md) — Assisted manual vs supervised operator flow, 9 safeguards, Onshape ToS notices
- [`docs/MULTI_HARNESS_SETUP.md`](./docs/MULTI_HARNESS_SETUP.md) — Detailed setup for every supported harness
- [`docs/MODEL_PAIRING_PRESETS.md`](./docs/MODEL_PAIRING_PRESETS.md) — Cross-lab model pairings & credit-savings estimates
- [`docs/FEATURESCRIPT_TELEMETRY.md`](./docs/FEATURESCRIPT_TELEMETRY.md) — `CADREPORT|v1`, legacy `PLATE`, and `setFeatureComputedParameter()` spec
- [`prompts/`](./prompts/) — Copy-pasteable prompts for end users and agents

## License
MIT © 2026 Jagath Srujan and contributors
