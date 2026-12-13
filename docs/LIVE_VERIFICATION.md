# Live Onshape Verification Report (`cad-agent-bridge`)

**Date:** December 13, 2026  
**Architecture Exercised:** Two-Agent Split — Agent 1 (CAD Engineer, high-reasoning model) + Agent 2 (CAD Operator, `flash` visual browser subagent) + local zero-dependency Node.js CLI (`src/cli.mjs`)  
**Onshape Document:** [`cad-agent-bridge-live-test`](https://cad.onshape.com/documents/f0d5cfeaa53d1f4dd75525be/w/6ef76d149fd59570243fd9b0/e/b6ad7bd55824dec83067c22b)  
**Onshape REST/MCP API Calls Consumed:** **0** (all modeling, geometry evaluation, and validation executed natively inside Onshape Feature Studio / Part Studio and local Node.js).

---

## Two-Agent Error Recovery Verified Live
1. **Revision 1** initially targeted `onshape/std/geometry.fs` version `2596.0`.
2. Agent 2 (`flash` Operator) committed `model.fs`, respected the zero-mutation safeguard (did **not** touch `model.fs`), reported the exact compile error (`Module not found for import: (path : "onshape/std/geometry.fs", version : "2596.0")`) alongside Onshape's live auto-generated header (`FeatureScript 3149;`).
3. Agent 1 (Engineer) updated all templates to `FeatureScript 3149;` + `version : "3149.0"` and static top-level `LengthBoundSpec` constants, bumped Revision 2, verified 16/16 local tests, and re-dispatched.
4. Agent 2 committed Revision 2 with **0 errors and 0 warnings** (`{✓}`).

---

## Live Onshape Test Matrix

| # | Test Case | Feature Tree (`setFeatureComputedParameter`) | Measured Geometry / Outcome | Local CLI Result |
| --- | --- | --- | --- | --- |
| 1 | Compile & Commit (`FeatureScript 3149`) | — | 0 errors, 0 warnings (`{✓}`) | ✅ Pass |
| 2 | Default Plate (`80 × 50 × 5 mm`, 4× `Ø5 mm`, `8 mm` inset) | `Mounting Plate PASS` | `1` solid, `80×50×5 mm`, `19,607.300918301276 mm³`, `9,457.079632679488 mm²`, 4 holes | `PASS` (1 token) |
| 3 | Parameter Update (`10 mm` inset, `P1-80-50-5-5-10`) | `Mounting Plate PASS` | `1` solid, `80×50×5 mm`, `19,607.300918301276 mm³`, holes at `(10,10),(70,10),(10,40),(70,40)` | `PASS` (1 token) |
| 4 | Invalid Geometry (`2 mm` inset, violates edge clearance) | `Mounting Plate FAIL_PARAMS` (red error state) | `CADREPORT|v1|...|FAIL|issues=INVALID_CLEARANCE` + `regenError` | ✅ Rejected |
| 5 | Revert to Valid (`10 mm` inset) | `Mounting Plate PASS` | Clean 3D solid body (`Part 1`), `Result: Regeneration complete` | `PASS` |

---

## Verbatim Live Onshape FeatureScript Notices Captured

### Test 1 (`P1-80-50-5-5-8`, 8 mm inset)
```text
CADREPORT|v1|mounting-plate|P1-80-50-5-5-8|PASS|solids=1|box=80x50x5|vol=19607.300918301276|area=9457.079632679488|holes=4|issues=NONE
PLATE|P1-80-50-5-5-8|1|80|50|5|19607.300918301276|4|8|8|5.000000000000001|5|72.00000000000001|8|5.000000000000004|5|8|42|5.000000000000001|5|72.00000000000001|42|5.000000000000004|5|END
```

### Test 2 (`P1-80-50-5-5-10`, 10 mm inset)
```text
CADREPORT|v1|mounting-plate|P1-80-50-5-5-10|PASS|solids=1|box=80x50x5|vol=19607.300918301276|area=9457.079632679488|holes=4|issues=NONE
PLATE|P1-80-50-5-5-10|1|80|50|5|19607.300918301276|4|10|10|5.000000000000001|5|70|10|5.000000000000004|5|10|40|5.000000000000001|5|70|40|5.000000000000004|5|END
```

### Test 3 (Invalid `2 mm` inset)
```text
throw Invalid mounting plate geometry: holes violate edge clearance or overlap.
CADREPORT|v1|mounting-plate|P1-80-50-5-5-10|FAIL|issues=INVALID_CLEARANCE
```
