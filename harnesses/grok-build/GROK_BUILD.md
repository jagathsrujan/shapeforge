# cad-agent-bridge — Grok Build Instructions

## Resolved Configuration (`cad-agent-bridge.config.json`)
- **Execution Mode:** `{{EXECUTION_MODE}}`
- **CAD Engineer (Agent 1):** `{{ENGINEER_MODEL}}` *(user-configurable — never overridden by install)*
- **Execution Layer (Agent 2):** `{{OPERATOR_MODEL}}` (lab: `{{OPERATOR_LAB}}`, fallback: `{{OPERATOR_FALLBACK}}`, reasoning: `{{OPERATOR_REASONING_DEFAULT}}` → `{{OPERATOR_REASONING_ESCALATE}}`)

## Deterministic Local CLI (0 LLM Tokens / 0 Onshape API Calls)
```bash
npm test
node src/cli.mjs init ./CAD-Project --template mounting-plate
node src/cli.mjs patch ./CAD-Project '{"thicknessMm":8}'
node src/cli.mjs sweep examples/sweep-config.json
node src/cli.mjs handoff ./CAD-Project --mode {{EXECUTION_MODE}}
node src/cli.mjs record-result ./CAD-Project --rev 2 --report "<CADREPORT|v1|...>"
```

## Mandatory Notices & Safeguards
- Default to `assisted_manual` mode unless the user explicitly signs in and supervises a browser session.
- Surface Onshape Terms of Use (Section 4) and Free-plan public/non-commercial notices to the user before browser execution.
- Enforce lockfiles (`lock`/`unlock`), revision matching, and SHA-256 immutability of `design.json` and `model.fs`.
