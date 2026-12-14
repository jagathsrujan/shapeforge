# Benchmark 2 Specification — 5-Part Parallel Pillow-Block Shaft Assembly (`pillow-block-assembly`)

This specification defines a **5-part, 3-level chained mechanical assembly** designed to benchmark **multi-agent parallel CAD authoring**, **assembly mating & clash detection**, **batched browser operator optimization**, and **incremental 1-part ECO history preservation** between **Arm A (FreeCAD MCP)** and **Arm B (ShapeForge + Onshape)**.

---

## Architecture & Parallelism Protocol
- **5 Independent Parts authored in parallel by 5 concurrent subagents** (1 subagent per part):
  1. `base_plate` (grounded)
  2. `left_pillow_block`
  3. `right_pillow_block`
  4. `drive_shaft`
  5. `hub_collar`
- **4 Chained Mates (3-level kinematic chain):**
  1. `mate_left_block` (`FASTENED`, `flipZ=true`): `left_pillow_block:MC_BASE_BOTTOM` → `base_plate:MC_LEFT_MOUNT`
  2. `mate_right_block` (`FASTENED`, `flipZ=true`): `right_pillow_block:MC_BASE_BOTTOM` → `base_plate:MC_RIGHT_MOUNT`
  3. `mate_shaft` (`REVOLUTE`, `flipZ=false`): `drive_shaft:MC_LEFT_JOURNAL` → `left_pillow_block:MC_BORE_CENTER`
  4. `mate_hub` (`FASTENED`, `flipZ=false`): `hub_collar:MC_BORE_CENTER` → `drive_shaft:MC_HUB_MOUNT`
- **Global Pairwise Clash Audit (`10` pairs):** Confirm `parts = 5`, **`interferePairs = 0`**, flush contacts (`TOUCH`) allowed, exact global bounding box & total volume.
- **Phase 2 Incremental ECO:** Change **ONLY** `base_plate` thickness **`baseThicknessMm: 8.0 → 12.0 mm`** (leaving all 4 sibling parts untouched!). All 4 downstream mated parts (`left_pillow_block`, `right_pillow_block`, `drive_shaft`, `hub_collar`) must automatically cascade upward by **`+4.00 mm`** with `0` clashes.

---

## Exact Part Specifications (Units: `mm`)

### Part 1: `base_plate` (Grounded)
- **Local Frame:** `X ∈ [0, 120]`, `Y ∈ [0, 80]`, `Z ∈ [0, baseThicknessMm]` where **`baseThicknessMm = 8.0`** (`12.0` in Rev 2).
- **Outer Corners:** `4 × R6.00` vertical corner fillets.
- **Corner Mounting Holes:** `4 × Ø6.00 THRU` at `(8, 8)`, `(112, 8)`, `(8, 72)`, `(112, 72)`.
- **Pillow-Block Bolt Holes:** `4 × Ø5.00 THRU` at `(22, 20)`, `(22, 60)`, `(98, 20)`, `(98, 60)`.
- **Center Weight-Relief Cutout:** Through-all rounded rectangle `40.0 × 30.0 mm` (`X ∈ [40, 80]`, `Y ∈ [25, 55]`) with `4 × R5.00` corners.
- **Owned Mate Connectors:**
  - `MC_LEFT_MOUNT`: origin `(22, 40, baseThicknessMm)`, `zAxis=(0,0,1)`, `xAxis=(1,0,0)`
  - `MC_RIGHT_MOUNT`: origin `(98, 40, baseThicknessMm)`, `zAxis=(0,0,1)`, `xAxis=(1,0,0)`
  - `MC_ORIGIN`: origin `(0, 0, 0)`, `zAxis=(0,0,1)`, `xAxis=(1,0,0)`

### Part 2: `left_pillow_block`
- **Local Frame:** Foot bottom at `Z = 0`, centered at `(X = 0, Y = 0)`.
- **Base Foot Flange:** `X ∈ [-12, +12]` (`24 mm`), `Y ∈ [-28, +28]` (`56 mm`), `Z ∈ [0, 10]`, `4 × R4.00` vertical corner fillets.
- **Foot Mounting Holes:** `2 × Ø5.00 THRU` along Z (`Z ∈ [0, 10]`) at `(0, -20)` and `(0, +20)`.
- **Upright Tower & Arch:** Rectangular body `X ∈ [-12, +12]`, `Y ∈ [-18, +18]` (`36 mm`), `Z ∈ [0, 34]`, united with horizontal cylinder along X (`X ∈ [-12, +12]`) of radius **`R18.00`** centered at `(Y = 0, Z = 34)` (crest at `Z = 52`).
- **Bearing Bore:** `Ø16.00 THRU` (`R8.00`) along X (`X ∈ [-12, +12]`) centered at `(Y = 0, Z = 34)`.
- **Top Oil Port:** `Ø4.00` vertical hole at `(X = 0, Y = 0)` from `Z = 42` to `Z = 52` (breaks cleanly into top of bearing bore).
- **Owned Mate Connectors:**
  - `MC_BASE_BOTTOM`: origin `(0, 0, 0)`, `zAxis=(0,0,-1)`, `xAxis=(1,0,0)`
  - `MC_BORE_CENTER`: origin `(0, 0, 34)`, `zAxis=(1,0,0)`, `xAxis=(0,0,1)`

### Part 3: `right_pillow_block`
- **Local Frame & Core Body:** Identical to `left_pillow_block` (`X ∈ [-12, +12]`, `Y ∈ [-28, +28]`, foot `Z ∈ [0, 10]`, `4 × R4.00`, `2 × Ø5.00 THRU` at `(0, ±20)`, upright `Y ∈ [-18, +18]` + `R18.00` arch at `(Y = 0, Z = 34)`, `Ø4.00` oil port at `(0, 0, 42..52)`).
- **Distinct Outboard Retention Boss:** Coaxial cylinder on the `+X` face (`X ∈ [+12, +16]`, length `4.00 mm`), **`Ø26.00` (`R13.00`)** centered at `(Y = 0, Z = 34)`.
- **Bearing Bore:** `Ø16.00 THRU` (`R8.00`) along X through the entire block and retention boss (`X ∈ [-12, +16]`) centered at `(Y = 0, Z = 34)`.
- **Owned Mate Connectors:**
  - `MC_BASE_BOTTOM`: origin `(0, 0, 0)`, `zAxis=(0,0,-1)`, `xAxis=(1,0,0)`
  - `MC_BORE_CENTER`: origin `(0, 0, 34)`, `zAxis=(1,0,0)`, `xAxis=(0,0,1)`

### Part 4: `drive_shaft`
- **Local Frame:** Cylindrical shaft axis along **`+Z`** centered at `(X = 0, Y = 0)`, where **`Z = 0`** corresponds to the center of the left pillow-block bore (`MC_LEFT_JOURNAL`).
- **Stepped Cylindrical Profile (Total length `116.00 mm`, `Z ∈ [-18, +98]`):**
  - Left journal & overhang: `Z ∈ [-18, +12]` (`30 mm`), **`Ø16.00` (`R8.00`)**.
  - Central stepped shoulder: `Z ∈ [+12, +64]` (`52 mm`), **`Ø22.00` (`R11.00`)**.
  - Right journal & overhang: `Z ∈ [+64, +98]` (`34 mm`), **`Ø16.00` (`R8.00`)**.
- **End Chamfers:** `1.00 mm × 45°` chamfers on the outer circular edges at `Z = -18` and `Z = +98` (implement cleanly as tapered frustum ends or edge chamfers so both kernels match identically!).
- **Axial Keyway Slot on Central Shoulder:** Rectangular cut `Y ∈ [-2, +2]` (`4 mm` wide), `X ∈ [+9, +12]` (`2 mm` deep from outer radius `R11` down to `X = +9`), `Z ∈ [+22, +54]` (`32 mm` long).
- **Cross-Pin Hole:** `Ø4.00 THRU` along X (`X ∈ [-12, +12]`) centered at `(Y = 0, Z = 38)`.
- **Owned Mate Connectors:**
  - `MC_LEFT_JOURNAL`: origin `(0, 0, 0)`, `zAxis=(0,0,1)`, `xAxis=(1,0,0)`
  - `MC_HUB_MOUNT`: origin `(0, 0, 38)`, `zAxis=(0,0,1)`, `xAxis=(1,0,0)`

### Part 5: `hub_collar`
- **Local Frame:** Centered at `(0, 0, 0)` with bore axis along **`+Z`** (`Z ∈ [-10, +10]`, `20.00 mm` wide).
- **Outer Pulley Collar:** **`Ø44.00` (`R22.00`)** cylinder across `Z ∈ [-10, +10]` with a central circumferential groove cutting outer diameter down to **`Ø38.00` (`R19.00`)** across `Z ∈ [-3, +3]` (`6.00 mm` wide groove, leaving two `7.00 mm` outer rims).
- **Central Bore:** `Ø22.00 THRU` (`R11.00`) along Z (`Z ∈ [-10, +10]`).
- **4× Axial Bolt Circle Holes:** `Ø4.00 THRU` along Z (`Z ∈ [-10, +10]`) on a `Ø32.00` (`R16.00`) pitch circle at `45°, 135°, 225°, 315°` (`(±11.3137, ±11.3137)`).
- **Radial Cross-Pin Hole:** `Ø4.00 THRU` along X (`X ∈ [-23, +23]`) centered at `(Y = 0, Z = 0)`.
- **Owned Mate Connectors:**
  - `MC_BORE_CENTER`: origin `(0, 0, 0)`, `zAxis=(0,0,1)`, `xAxis=(1,0,0)`

---

## Expected Global Assembly Cross-Checks
- **Rev 1 (`baseThicknessMm = 8.0`):**
  - Solid parts: **`5`**, Pairwise interferences: **`0`** (`interferePairs = 0`)
  - Global Bounding Box: **`120.00 × 80.00 × 64.00 mm`** (`X ∈ [0, 120]`, `Y ∈ [0, 80]`, `Z ∈ [0, 64]`)
- **Rev 2 ECO (`baseThicknessMm = 12.0`, ONLY `base_plate` edited!):**
  - Solid parts: **`5`**, Pairwise interferences: **`0`**
  - Global Bounding Box: **`120.00 × 80.00 × 68.00 mm`** (`X ∈ [0, 120]`, `Y ∈ [0, 80]`, `Z ∈ [0, 68]` — all 4 downstream parts cascade up `+4.00 mm`!)
