---
name: cad-agent-bridge
description: Token-optimized, zero-API-quota agentic CAD workflow for OpenAI Codex using a dynamically configured Execution Layer Operator + user-selected CAD Engineer, shared CAD-Project files, and zero-dependency Node.js validation.
---

# cad-agent-bridge — OpenAI Codex Skill

## Resolved Two-Agent Configuration (`cad-agent-bridge.config.json`)
- **Execution Mode:** `{{EXECUTION_MODE}}`
- **Agent 1 (CAD Engineer):** `{{ENGINEER_MODEL}}` *(left to the user — never forces a conflicting model)*
- **Agent 2 (Execution Layer / CAD Operator):** `{{OPERATOR_MODEL}}` (lab: `{{OPERATOR_LAB}}`, fallback: `{{OPERATOR_FALLBACK}}`, reasoning: `{{OPERATOR_REASONING_DEFAULT}}` → `{{OPERATOR_REASONING_ESCALATE}}`)
- **Local Deterministic Tooling:** `node src/cli.mjs` (0 LLM tokens, 0 Onshape API calls).

Re-run `node scripts/install.mjs` anytime to re-score available models using updated web pricing & performance benchmarks.

## Workflow Commands
```bash
node src/cli.mjs init ./CAD-Project --template mounting-plate
node src/cli.mjs patch ./CAD-Project '{"holeInsetMm":10}'
node src/cli.mjs sweep examples/sweep-config.json --out ./CAD-Project/sweep-results.json
node src/cli.mjs handoff ./CAD-Project --action update_feature --mode {{EXECUTION_MODE}}
node src/cli.mjs record-result ./CAD-Project --rev 2 --report "<CADREPORT or PLATE line>"
```

## Operator Safeguards
- Verify document URL, workspace, and Feature Studio tab before editing.
- Acquire/release `.operator.lock` (`cad-agent lock` / `unlock`) so two agents never edit concurrently.
- Never modify `design.json` or `model.fs` from the Operator agent (enforced via SHA-256 check).
- Wait for regeneration to finish before reading notices or screenshots.
- Stop on repeated identical failures (`repeatedFailureDetected: true`) and escalate to the Engineer agent.

## Terms of Use Notice
Always notify the user that Onshape Terms of Use (Section 4) restrict unauthorized automated browser access and Onshape Free accounts are non-commercial with public documents. Default to `assisted_manual` mode unless operating an authorized, user-supervised session.
