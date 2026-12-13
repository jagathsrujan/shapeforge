# cad-agent-bridge — Gemini CLI Instructions

Use `node src/cli.mjs` as the deterministic CAD execution and validation engine to keep Onshape API usage at 0 calls and minimize LLM token consumption.

## Resolved Configuration (`cad-agent-bridge.config.json`)
- **Execution Mode:** `{{EXECUTION_MODE}}`
- **CAD Engineer (Agent 1):** `{{ENGINEER_MODEL}}` *(user-controlled)*
- **Execution Layer (Agent 2):** `{{OPERATOR_MODEL}}` (lab: `{{OPERATOR_LAB}}`, fallback: `{{OPERATOR_FALLBACK}}`)

## Quick Commands
- `npm test` — Run full multi-test verification suite.
- `node src/cli.mjs discover --json` — Detect harness, browsers, and available provider signals.
- `node src/cli.mjs init ./CAD-Project --template mounting-plate`
- `node src/cli.mjs patch ./CAD-Project '{"widthMm":100,"holeInsetMm":10}'`
- `node src/cli.mjs sweep examples/sweep-config.json`
- `node src/cli.mjs handoff ./CAD-Project --mode {{EXECUTION_MODE}}`
- `node src/cli.mjs record-result ./CAD-Project --rev 2 --report "<CADREPORT or PLATE line>"`

## User Notices
Default to `assisted_manual` handoff. Always notify users of Onshape Terms of Use (Section 4) regarding automated browser access and Free-plan non-commercial/public document terms.
