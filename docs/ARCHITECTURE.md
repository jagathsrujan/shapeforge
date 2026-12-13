# Architecture — `cad-agent-bridge`

## Why This Exists
Onshape's official FeatureScript MCP (`https://fs-mcp.labs.onshape.app/mcp`) consumes metered REST API calls on every read/test/update loop (~19–22 API calls per full autonomous cycle). On Free, Education Student, and Standard plans (2,500 calls/year), that allowance provides only ~113–131 full iterations per year — easily exhausted in a single day of agentic CAD.

`cad-agent-bridge` separates **engineering intelligence**, **deterministic local computation**, and **native CAD execution**:

```text
                       USER REQUEST
                             │
                             ▼
            ┌────────────────────────────────┐
            │  AGENT 1 — CAD ENGINEER        │  High-reasoning model
            │  • Engineering calculations    │  (Pro / Astra / Opus / Grok)
            │  • Design planning             │
            │  • FeatureScript authoring     │
            │  • Visual screenshot review    │
            │  • Redesign on failure         │
            └────────────────┬───────────────┘
                             │  Parameter diffs + compact JSON
                             ▼
            ┌────────────────────────────────┐
            │  LOCAL DETERMINISTIC ENGINE    │  0 LLM tokens / 0 API calls
            │  • Zero-dep Node.js CLI        │
            │  • Parameter clearance checks  │
            │  • 1,000+ candidate sweeps     │
            │  • Self-check FS generator     │
            │  • SHA-256 & lock safeguards   │
            └────────────────┬───────────────┘
                             │  Shared CAD-Project/ files + execution.json
                             ▼
            ┌────────────────────────────────┐
            │  EXECUTION LAYER               │
            │  Mode A: Assisted Manual (def.)│  User pastes & commits model.fs
            │  Mode B: Agent 2 CAD Operator  │  Fast/visual model (Flash / Terra)
            │  Mode C: Local Engine Adapter  │  Pluggable FreeCAD / Fusion stub
            └────────────────┬───────────────┘
                             │  Native Onshape evaluation
                             ▼
            ┌────────────────────────────────┐
            │  ONSHAPE FEATURE STUDIO        │  0 metered REST/MCP API calls
            │  • evVolume / evBox3d / evArea │
            │  • evSurfaceDefinition         │
            │  • setFeatureComputedParameter │  -> PASS/FAIL in Feature Tree
            │  • CADREPORT|v1 & PLATE|...|END│
            └────────────────┬───────────────┘
                             │  Telemetry line -> local validator
                             ▼
                    PASS (1 token)  OR  FAIL <reason>
```

## Shared Project Directory (`CAD-Project/`)
Agents never bounce 60+ lines of FeatureScript or verbose telemetry logs back and forth in chat. Both roles operate over one revisioned directory:

```text
CAD-Project/
├── requirements.md       # Human & engineering requirements
├── design.json           # Canonical parameters, tolerances, analytical expectations
├── model.fs              # Generated / authored FeatureScript with embedded self-check
├── execution.json        # Compact Engineer -> Operator handoff packet + SHA-256 guards
├── measurements.json     # Parsed Onshape native geometry measurements
├── validation.json       # Full check-by-check audit trail (tolerances, deltas, status)
├── errors.log            # Append-only timestamped error history + failure signatures
├── screenshots/          # Optional views captured on geometry change / Engineer request
└── revisions/
    ├── v001/             # Immutable snapshots per revision
    ├── v002/
    └── v003/
```

## Compact JSON Handoff Protocol (`cad-agent-handoff/v1`)
Engineer → Operator (`execution.json` excerpt):
```json
{
  "protocol": "cad-agent-handoff/v1",
  "revision": 12,
  "action": "update_feature",
  "mode": "assisted_manual",
  "source": "model.fs",
  "verify": true,
  "views": ["isometric", "section"]
}
```

Operator → Engineer (`operator-result.json` excerpt):
```json
{
  "revision": 12,
  "status": "PASS",
  "compactToken": "PASS",
  "solids": 1,
  "errors": 0,
  "warnings": 0,
  "measurements": "measurements.json",
  "views": ["isometric.png", "section.png"]
}
```

## Pluggable CAD Engines (`src/engines/`)
- **`onshape` (Implemented):** Native self-checking FeatureScript, zero REST/MCP API calls, supports `assisted_manual` and `supervised_browser_operator` modes.
- **`freecad` (Adapter Stub):** Clean `CadEngineAdapter` interface ready to invoke headless `freecadcmd` or FreeCAD MCP using the exact same `CADREPORT|v1` protocol.
- **`fusion` (Adapter Stub):** Clean `CadEngineAdapter` interface ready for an Autodesk Fusion Python API bridge.
