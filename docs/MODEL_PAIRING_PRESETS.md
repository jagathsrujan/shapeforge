# Dynamic Model Pairing & Cost-Per-Performance Selection

Instead of shipping stale hardcoded model names that can conflict with a user's harness, subscription, or preferred lab, `cad-agent-bridge` separates model ownership into two clear policies:

1. **Agent 1 — CAD Engineer (`engineer.model`):**
   - **Always left to the user** (defaults to `user_choice` / inherit active session model).
   - You can use whatever reasoning model you prefer at any time — switching your CAD Engineer model never requires reinstalling adapters or editing Operator configs.

2. **Agent 2 — Execution Layer / CAD Operator (`operator.model`):**
   - **Selected dynamically at install time** from models **actually available in your harness and chosen lab**, using live web-researched API pricing and visual/computer-use benchmarks scored deterministically by [`src/core/model-selector.mjs`](../src/core/model-selector.mjs).

---

## Cost-Per-Performance Scoring Formula

For every candidate model available in the user's harness (`availableInHarness: true`):

1. **Eligibility Filters:**
   - Must exist in the active harness (prevents runtime model-not-found conflicts).
   - Must match user-selected lab(s) if specified (`--lab`).
   - If `mode === "supervised_browser_operator"`, must have `supportsVision: true`.
   - Must meet optional `--max-cost` budget cap and minimum capability threshold.

2. **Blended Operator Token Cost (`$/1M` tokens):**
   Browser/UI execution workloads are heavily input-dominant (screenshots/DOM + cached context) with compact JSON output:
   $$\text{blendedCost} = 0.65 \cdot C_{\text{input}} + 0.25 \cdot C_{\text{cached}} + 0.10 \cdot C_{\text{output}}$$

3. **Operator Capability Score (0–100):**
   - In `supervised_browser_operator` mode: `0.42 × computerUse + 0.28 × vision + 0.18 × reliability + 0.12 × speed`
   - In `assisted_manual` / `local_engine` mode: `0.45 × reliability + 0.35 × speed + 0.20 × computerUse`

4. **Cost-Per-Performance Value Score:**
   `valueScore = ((performanceScore^2) / 100) / max(blendedCost, 0.15)^0.55`
   Squaring performance prevents ultra-cheap but unreliable models from winning over genuinely capable visual operators, while the 0.15 USD floor allows free local models to compare fairly on quality.

---

## Illustrative Credit Economics
Suppose a single-agent interactive CAD session uses 100,000 tokens (45,000 engineering/coding/review + 55,000 browser navigation/reading):

| Configuration | Operator Cost vs Engineer | Illustrative Relative Cost | Estimated Savings |
| --- | --- | --- | --- |
| Single high-reasoning agent | 100% | 100.0% | — |
| User's CAD Engineer + 4× cheaper fast Operator | 25% | ~59.7% | ~40.3% |
| User's CAD Engineer + 8× cheaper visual Operator | 12.5% | ~52.7% | ~47.3% |
| User's CAD Engineer + 8× cheaper visual Operator + 50% leaner steps | 12.5% | ~49.3% | ~50.7% |

Run `node src/cli.mjs benchmark` to reproduce live token-reduction and two-agent savings estimates locally.
