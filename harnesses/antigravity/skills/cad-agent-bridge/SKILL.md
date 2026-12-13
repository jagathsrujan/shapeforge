---
name: cad-agent-bridge
description: Zero-API-quota, token-optimized agentic CAD workflow for Onshape (with pluggable FreeCAD/Fusion adapters) using deterministic local Node.js validation, self-checking FeatureScript, and two-agent Engineer/Operator handoffs.
---

# cad-agent-bridge — Antigravity Skill

## Resolved Model & Execution Configuration
*(Populated cleanly from `cad-agent-bridge.config.json` during install to avoid model conflicts)*
- **Execution Mode:** `{{EXECUTION_MODE}}`
- **Agent 1 — CAD Engineer:** `{{ENGINEER_MODEL}}` *(user-controlled — change freely in your harness without affecting the execution layer)*
- **Agent 2 — Execution Layer (CAD Operator):** `{{OPERATOR_MODEL}}` (lab: `{{OPERATOR_LAB}}`, fallback: `{{OPERATOR_FALLBACK}}`, reasoning: `{{OPERATOR_REASONING_DEFAULT}}` → `{{OPERATOR_REASONING_ESCALATE}}`)

## Core Principles
1. **Zero Metered Onshape API Calls:** Never call Onshape's metered REST API or FeatureScript MCP during iterative design loops. Generate native self-checking FeatureScript (`evVolume`, `evBox3d`, `evArea`, `evSurfaceDefinition`, `setFeatureComputedParameter`) and evaluate geometry natively inside Onshape.
2. **Minimal LLM Tokens:** Run all parameter math, 1,000+ candidate sweeps, and telemetry comparisons deterministically via `node src/cli.mjs`. Rely on 1-token `PASS` / concise `FAIL <reason>` outputs instead of reading full console dumps.
3. **Two-Agent Split in Antigravity:**
   - **CAD Engineer (Main Agent):** Runs `init`, `patch`, `sweep`, `generate`, writes custom FeatureScript, inspects screenshots when needed, and fixes failures using whatever model the user selected.
   - **CAD Operator (`browser` subagent):** Uses the cost-performance-selected Execution Layer model (`{{OPERATOR_RAW_MODEL}}` when available in harness, or `flash` in Antigravity's browser subagent) ONLY when the user explicitly opts into supervised browser mode and signs in themselves in the browser pane. Default to `assisted_manual` otherwise.

## Mandatory Compliance & User Notices
Before opening or interacting with Onshape, always inform the user:
- Onshape's **Terms of Use (Section 4)** restrict unauthorized automated access to the service. Default to `assisted_manual` mode (user pastes/commits `CAD-Project/model.fs`) unless the user explicitly supervises and authorizes interactive browser assistance in their own signed-in session.
- Onshape **Free plans** are non-commercial and store documents publicly.
- **Never** ask for passwords, **never** bypass authentication, and **never** solve or bypass CAPTCHAs/bot checks.

## Standard Workflow
1. Initialize or patch workspace:
   - `node src/cli.mjs init ./CAD-Project --template mounting-plate`
   - `node src/cli.mjs patch ./CAD-Project '{"widthMm":120,"thicknessMm":8}'`
2. Explore candidates locally (0 API calls, 0 LLM tokens):
   - `node src/cli.mjs sweep examples/sweep-config.json --out ./CAD-Project/sweep-results.json`
3. Create compact revisioned handoff packet:
   - `node src/cli.mjs handoff ./CAD-Project --action update_feature --mode {{EXECUTION_MODE}}`
4. Acquire lock before browser handoff (`lock`), execute/commit `CAD-Project/model.fs` in Feature Studio, verify regeneration completion and `setFeatureComputedParameter()` badge, capture `CADREPORT|v1|...` / `PLATE|...|END` notice, release lock (`unlock`), and record:
   - `node src/cli.mjs record-result ./CAD-Project --rev <N> --report "<notice-line>"`
5. If `PASS`: finish. If `FAIL`: inspect `CAD-Project/validation.json` and `CAD-Project/errors.log`, redesign/patch, and repeat.
