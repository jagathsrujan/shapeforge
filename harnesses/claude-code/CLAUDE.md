# cad-agent-bridge — Claude Code Instructions

This project uses `cad-agent-bridge` for zero-API-quota, token-optimized agentic CAD with Onshape (and pluggable FreeCAD/Fusion adapters).

## Resolved Configuration (`cad-agent-bridge.config.json`)
- **Execution Mode:** `{{EXECUTION_MODE}}`
- **CAD Engineer (`.claude/agents/cad-engineer.md`):** `{{ENGINEER_MODEL}}` *(inherits active user model by default — zero model conflicts)*
- **Execution Layer (`.claude/agents/cad-operator.md`):** `{{OPERATOR_MODEL}}` (lab: `{{OPERATOR_LAB}}`, fallback: `{{OPERATOR_FALLBACK}}`)

## Architecture
- **Shared workspace:** `./CAD-Project/` (`design.json`, `model.fs`, `execution.json`, `measurements.json`, `validation.json`, `errors.log`, `screenshots/`, `revisions/`).
- **Deterministic Node.js CLI (`node src/cli.mjs`):** Handles parameter patching, FeatureScript generation, 1,000+ candidate local sweeps, telemetry parsing, and compact `PASS`/`FAIL` validation with zero external dependencies.

## Rules
1. Always run `npm test` after modifying templates or validators.
2. Never use metered Onshape REST/MCP endpoints for iterative geometry tests when FeatureScript self-checking suffices.
3. Default to `assisted_manual` handoff mode and inform the user of Onshape Terms of Use (Section 4) and Free-plan public/non-commercial rules before any browser interaction.
