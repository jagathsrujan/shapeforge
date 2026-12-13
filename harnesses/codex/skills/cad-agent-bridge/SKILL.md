---
name: cad-agent-bridge
description: Token-optimized, zero-API-quota agentic CAD workflow for OpenAI Codex using a two-agent Engineer (high reasoning) + Operator (visual/computer-use) split, shared CAD-Project files, and zero-dependency Node.js validation.
---

# cad-agent-bridge — OpenAI Codex Skill

## Recommended Two-Agent Pairing
- **Agent 1 (CAD Engineer):** `gpt-6.3-astra` (reasoning: `high`) — math, FeatureScript generation, screenshot engineering review, redesign on failure.
- **Agent 2 (CAD Operator):** `gpt-6.1-terra` (reasoning: `low`, escalate to `medium` on UI changes; fallback `gpt-6.1-sol`) — visual browser navigation, committing `model.fs`, collecting `CADREPORT|v1|...` telemetry and screenshots.
- **Local Deterministic Tooling:** `node src/cli.mjs` (0 LLM tokens, 0 Onshape API calls).

## Workflow Commands
```bash
# 1. Initialize shared workspace
node src/cli.mjs init ./CAD-Project --template mounting-plate

# 2. Parameter-only update (avoids regenerating boilerplate)
node src/cli.mjs patch ./CAD-Project '{"holeInsetMm":10}'

# 3. Local 1,000+ candidate optimization sweep
node src/cli.mjs sweep examples/sweep-config.json --out ./CAD-Project/sweep-results.json

# 4. Emit compact JSON handoff packet with SHA-256 immutability guards
node src/cli.mjs handoff ./CAD-Project --action update_feature --mode assisted_manual

# 5. Record Onshape telemetry & validate (outputs 1-token PASS or concise FAIL)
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
