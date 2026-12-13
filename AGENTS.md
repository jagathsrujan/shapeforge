# AGENTS.md — Universal Multi-Harness Instructions for `cad-agent-bridge`

This file is automatically read by Codex, Antigravity, Cursor, Gemini CLI, Claude Code, Grok Build, and other agent harnesses.

## Mission
Deliver iterative, verifiable agentic CAD in **Onshape** (with pluggable FreeCAD / Fusion adapter stubs) while consuming **0 metered Onshape REST/MCP API calls** and keeping LLM token consumption focused solely on engineering design and failure resolution.

## Architecture at a Glance
1. **Agent 1 — CAD Engineer (High-Reasoning Model):** Translates requirements into `CAD-Project/design.json`, runs deterministic local sweeps and validation via `node src/cli.mjs`, authors self-checking FeatureScript, inspects screenshots on demand, and fixes geometry/compile failures.
2. **Agent 2 — CAD Operator (Fast/Visual Model, or Human in Assisted Manual Mode):** Reads compact `CAD-Project/execution.json`, operates the browser session ONLY in user-supervised/authorized workflows (defaulting to `assisted_manual` paste/commit), verifies regeneration and `setFeatureComputedParameter()` status, and records telemetry via `node src/cli.mjs record-result`.
3. **Deterministic Local Tooling (`src/cli.mjs`, zero external npm deps):** Parameter patching, analytical validation, 1,000+ candidate sweeps, FeatureScript generation, revision snapshotting, lockfiles, SHA-256 immutability enforcement, and compact 1-token `PASS` / concise `FAIL <reason>` reporting.

## Mandatory User Notices (Always Communicate Upfront)
- **Onshape Terms of Use (Section 4):** Prohibits unauthorized automated means to access the service. `cad-agent-bridge` defaults to `assisted_manual` mode (user pastes/commits in Feature Studio). Only use `supervised_browser_operator` when the user explicitly requests and supervises interactive browser assistance in their own signed-in session (or holds Onshape authorization).
- **Onshape Free Plan:** Non-commercial use only; all documents are public.
- **Zero Credential / Bot Bypass:** Users sign in directly in their own browser. Never ask for passwords, never spoof sessions, and never solve or bypass CAPTCHAs/bot challenges.

## Mandatory Verification Before Claiming Success
Before confirming to a user that the setup works, ALWAYS run:
```bash
npm test
node src/cli.mjs benchmark
```
And verify that all unit, protocol, CLI, harness, and telemetry tests pass with exit code `0`.
