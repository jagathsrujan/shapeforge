# cad-agent-bridge — Gemini CLI Instructions

Use `node src/cli.mjs` as the deterministic CAD execution and validation engine to keep Onshape API usage at 0 calls and minimize LLM token consumption.

## Quick Commands
- `npm test` — Run full multi-test verification suite.
- `node src/cli.mjs init ./CAD-Project --template mounting-plate`
- `node src/cli.mjs patch ./CAD-Project '{"widthMm":100,"holeInsetMm":10}'`
- `node src/cli.mjs sweep examples/sweep-config.json`
- `node src/cli.mjs handoff ./CAD-Project --mode assisted_manual`
- `node src/cli.mjs record-result ./CAD-Project --rev 2 --report "<CADREPORT or PLATE line>"`

## Model Pairing
- **CAD Engineer:** Gemini Pro (high reasoning) for engineering math, custom FeatureScript, and visual review.
- **CAD Operator:** Gemini Flash (low/medium reasoning) for UI/browser handoff in supervised sessions.

## User Notices
Default to `assisted_manual` handoff. Always notify users of Onshape Terms of Use (Section 4) regarding automated browser access and Free-plan non-commercial/public document terms.
