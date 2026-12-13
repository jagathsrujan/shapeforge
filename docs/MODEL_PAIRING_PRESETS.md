# Model Pairing Presets & Token Economics

Splitting a CAD workflow between a **high-reasoning Engineer** and a **fast visual Operator** — while offloading math, parameter sweeps, and telemetry validation to deterministic local Node.js scripts — preserves full engineering quality while substantially reducing total token spend.

## Recommended Presets Across Labs

| Harness / Ecosystem | Agent 1 — CAD Engineer | Agent 2 — CAD Operator | Default Mode |
| --- | --- | --- | --- |
| **OpenAI Codex** | `gpt-6.3-astra` (High) | `gpt-6.1-terra` (Low → Medium; fallback `gpt-6.1-sol`) | `assisted_manual` / supervised browser |
| **Google Antigravity** | Flagship / Pro (High) | Built-in `browser` subagent (`flash`) | `assisted_manual` / supervised browser |
| **Anthropic Claude Code** | `claude-opus` (High) | `claude-sonnet` or `claude-haiku` | `assisted_manual` / MCP browser |
| **Google Gemini CLI** | Gemini Pro (High) | Gemini Flash (Low) | `assisted_manual` |
| **xAI Grok Build** | Grok flagship reasoning | Grok fast multimodal | `assisted_manual` / browser |
| **Cursor** | Frontier reasoning model | Fast multimodal model | `assisted_manual` |
| **Ollama (Local)** | `qwen2.5-coder:32b` / `deepseek-r1:32b` | User manual paste / local FreeCAD | `assisted_manual` / `local_engine` |

Machine-readable definitions live in [`harnesses/presets.json`](../harnesses/presets.json).

## Illustrative Credit Economics
Suppose a single-agent interactive CAD session uses 100,000 tokens (45,000 engineering/coding/review + 55,000 browser navigation/reading):

| Configuration | Operator Cost vs Engineer | Illustrative Relative Cost | Estimated Savings |
| --- | --- | --- | --- |
| Single high-reasoning agent | 100% | 100.0% | — |
| Engineer + 4× cheaper fast operator (e.g., Sol / Sonnet) | 25% | ~59.7% | ~40.3% |
| Engineer + 8× cheaper visual operator (e.g., Terra / Flash) | 12.5% | ~52.7% | ~47.3% |
| Engineer + 8× cheaper visual operator + 50% leaner browser steps | 12.5% | ~49.3% | ~50.7% |

*(Includes ~1,500 tokens of compact JSON handoff overhead; run `node src/cli.mjs benchmark` to verify live numbers. Actual savings vary by screenshot density, reasoning tokens, and retries.)*
