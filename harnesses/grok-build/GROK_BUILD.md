# cad-agent-bridge — Grok Build Instructions

## Overview
This repository implements a zero-API-quota, token-optimized agentic CAD pipeline for Onshape (with pluggable FreeCAD/Fusion adapters).

## Execution Split
- **CAD Engineer (Grok flagship reasoning model):** Requirements, parametric math, custom FeatureScript with `setFeatureComputedParameter()`, local sweeps via CLI, screenshot inspection.
- **CAD Operator (Grok fast/multimodal model):** Supervised browser execution of `CAD-Project/execution.json`, commit & regeneration verification, telemetry & screenshot collection.

## Deterministic Local CLI (0 LLM Tokens / 0 Onshape API Calls)
```bash
npm test
node src/cli.mjs init ./CAD-Project --template mounting-plate
node src/cli.mjs patch ./CAD-Project '{"thicknessMm":8}'
node src/cli.mjs sweep examples/sweep-config.json
node src/cli.mjs handoff ./CAD-Project --mode assisted_manual
node src/cli.mjs record-result ./CAD-Project --rev 2 --report "<CADREPORT|v1|...>"
```

## Mandatory Notices & Safeguards
- Default to `assisted_manual` mode unless the user explicitly signs in and supervises a browser session.
- Surface Onshape Terms of Use (Section 4) and Free-plan public/non-commercial notices to the user before browser execution.
- Enforce lockfiles (`lock`/`unlock`), revision matching, and SHA-256 immutability of `design.json` and `model.fs`.
