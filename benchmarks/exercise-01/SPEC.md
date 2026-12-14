# Benchmark Specification — 3DIEST Academy Practice Exercise 01 (DWG 190-423-001)

This locked specification defines the exact parametric geometry for both benchmark arms (**Arm A: FreeCAD MCP** and **Arm B: ShapeForge + Onshape**) so geometric accuracy, volume, bounding box, surface area, token usage, and wall-clock time are compared apples-to-apples.

> **Why vertical dimensions are locked here:** In the source raster image (`drawing.jpg`), rotated 90° vertical dimension text failed to render on the dimension lines. Every blank vertical dimension was recovered orthographically from the known `64.00 mm` base width (`312.0 px` → `4.875 px/mm`, cross-checked against `31 mm`, `8 mm`, `R11`, and `45°` to `< 0.1 mm`) and locked to exact millimeter values below.

---

## Coordinate Convention (Units: millimeters, `mm`)
- **Origin `(0, 0, 0)`**: Bottom-front-left corner of the base plate bounding box.
- **`+X`**: Left-to-right along the `64 mm` base plate length (`X ∈ [0, 64]`).
- **`+Y`**: Front-to-back along the `50 mm` base plate depth (`Y ∈ [0, 50]`, symmetry mid-plane at `Y = 25`).
- **`+Z`**: Bottom-to-top (`Z = 0` is the flat bottom face of the base plate; nothing protrudes below `Z = 0`).

---

## Phase 1 — Rev 1 Parametric Dimensions (Initial 2D-to-3D Build)

All features unite into **1 watertight solid body** (subtract all bores, holes, and slots after uniting solid features so internal cavities remain completely unobstructed).

### 1. Base Footprint & Stepped Deck (Full Width `Y ∈ [0, 50]`)
- **Outer XY Footprint:** Rectangle `X ∈ [0, 64]`, `Y ∈ [0, 50]` with **`4 × R4.00`** vertical corner fillets at `(0,0)`, `(64,0)`, `(0,50)`, `(64,50)`.
- **XZ Cross-Section Profile** (extruded across `Y ∈ [0, 50]` and intersected with the `R4`-filleted base footprint so the `R4` corners run cleanly up the left ledge):
  - **Left Raised Ledge:** `X ∈ [0, 8.0]`, height `Z ∈ [0, 15.0]`.
  - **Mid Deck:** `X ∈ [8.0, 31.0]`, height `Z ∈ [0, 9.0]`, with **`R2.00`** internal concave fillet at the step corner `(X = 8.0, Z = 9.0)`.
  - **Horizontal Half-Cylinder Boss:** Centered at `(X = 31.0, Z = 9.0)` with outer radius **`R6.00`** (crest at `Z = 15.0`, right tangent vertical edge at `X = 37.0` descending to `Z = baseThicknessMm`).
    - **`R2.00`** concave fillet between the `Z = 9.0` mid-deck and the left side of the `R6.00` boss (centered at `(X = 23.254, Z = 11.0)` tangent to `Z = 9` and the `R6` circle, or equivalent `R2` edge fillet).
    - **`R2.00`** concave fillet between the `X = 37.0` right boss wall and the `Z = baseThicknessMm` (`5.0 mm`) right base top.
  - **Right Base Plate:** `X ∈ [37.0, 64.0]`, height `Z ∈ [0, baseThicknessMm]` where **`baseThicknessMm = 5.0`**.
- **4× Base Corner Mounting Holes:** `Ø3.00 THRU` along Z (`Z = 0..20`), concentric with the `R4` corners at `(4, 4)`, `(60, 4)`, `(4, 46)`, `(60, 46)`.
- **Front Boss Blind Hole (`Ø4 ↧ 14`):** Circular hole **`Ø4.00`**, depth **`14.00 mm`** from the front face `Y = 0` inward (`Y ∈ [0, 14.0]`), centered at `(X = 31.0, Z = 9.0)`. *(Front face only — not mirrored to `Y = 50`.)*

### 2. Left Upper Ear / Block
- **Y Extent:** Width **`14.00 mm`**, centered on `Y = 25.0` (`Y ∈ [18.0, 32.0]`).
- **XZ Profile:** `X ∈ [0, 31.0]` (extends into the vertical cylinder center), `Z ∈ [9.0, 29.0]`, with top-left corner rounded by **`R5.00`** (arc center at `(X = 5.0, Z = 24.0)`).
- **Through Hole (`Ø3 THRU`):** `Ø3.00` along Y through the entire `14.00 mm` block width (`Y ∈ [18.0, 32.0]`), centered at `(X = 5.0, Z = 24.0)`.

### 3. Central Vertical Hollow Cylinder & Top Slot
- **Axis:** Vertical along Z at `(X = 31.0, Y = 25.0)`.
- **Outer Cylinder:** Radius **`cylOuterRadiusMm = 11.00`** (`OD = 22.00 mm`), `Z ∈ [0, 40.0]`.
- **Inner Bore:** Radius **`cylInnerRadiusMm = 9.00`** (`ID = 18.00 mm`), **through-all** `Z ∈ [0, 40.0]`.
- **Top Transverse Slot:** Width **`slotWidthMm = 5.00`** (`X ∈ [31 - slotWidthMm/2, 31 + slotWidthMm/2]`), depth **`8.00 mm`** from top (`Z ∈ [32.0, 40.0]`), cutting completely through both cylinder walls along Y (`Y ∈ [10.0, 40.0]`).

### 4. 45° Angled Branch Pipe, Square Flange, Side Ear, and Gusset Ribs
- **45° Branch Axis:** Originates at `P0 = (31.0, 25.0, 0.0)` along unit vector `d = (1/√2, 0, 1/√2)` (tilted `45°` from `+Z` toward `+X`). Define local orthogonal in-plane axes `u = (-1/√2, 0, 1/√2)` and `v = (0, 1, 0)`.
- **Angled Outer Pipe:** Cylinder along `d`, outer radius **`R10.00`** (`OD = 20.00 mm`), from `s = 0` to `s_flange = 32√2 = 45.254834 mm` (outer flange center `P_flange = (63.0, 25.0, 32.0)`), trimmed cleanly at `Z ≥ 0` so nothing extends below `Z = 0`.
- **Angled Square Flange:**
  - Outer (front) face centered at `P_flange = (63.0, 25.0, 32.0)` with outward normal `+d`.
  - Size in `(u, v)`: **`32.00 × 32.00 mm`** with **`4 × TRUE R4.00`** corner fillets.
  - Thickness: **`flangeThicknessMm = 4.00 mm`** extruded inward along `-d` (back face centered at `s_back = s_flange - flangeThicknessMm`).
  - Mounting holes: **`4 × Ø3.00 THRU`** (`R1.50 THRU`), concentric with the `R4` corners at `(u, v) = (±12.0, ±12.0)` cutting completely through the flange thickness.
- **Angled Bore (`Ø18`):** Cylinder of radius **`R9.00`** (`Ø18.00 mm`) along axis `d`, cutting from slightly outside the flange outer face (`s = 47.0`) inward to **`s_stop = 11.00 mm`** (cut depth `34.2548 mm` from flange outer face; lowest lip stays at `Z = (11 - 9)/√2 = 1.414 mm > 0` so it opens cleanly into the vertical `Ø18` bore without piercing `Z = 0`).
- **Angled Pipe Side Ear (`R5`, `Ø3`):**
  - Cylindrical boss of radius **`R5.00`** along Y spanning **`Y ∈ [12.0, 38.0]`** (`26.00 mm` wide, symmetric about `Y = 25`), centered at `(X = 58.7, Z = 27.7)` (`s ≈ 39.17 mm` on the 45° axis, right behind the flange back face), united before cutting the `Ø18` angled bore so the bore cuts through cleanly.
  - Coaxial hole **`Ø3.00 THRU`** along Y spanning `Y ∈ [12.0, 38.0]` centered at `(X = 58.7, Z = 27.7)`.
- **Top Central Gusset Rib:**
  - Thickness **`3.00 mm`** centered on `Y = 25.0` (`Y ∈ [23.5, 26.5]`).
  - Fills the upper pocket between the vertical cylinder (`X ≥ 31`), the horizontal top `Z ≤ 36.0`, the flange back face (`(X - 31) + Z ≤ (s_flange - flangeThicknessMm) * √2`), and the angled pipe (`Z ≥ 20.0`), united before cutting the vertical and angled bores.
- **Bottom Central Gusset Rib:**
  - Thickness **`3.00 mm`** centered on `Y = 25.0` (`Y ∈ [23.5, 26.5]`).
  - Fills the lower pocket between the base plate top (`Z ≥ baseThicknessMm`), the right edge of the base plate (`X ≤ 64.0`), and the lower outer wall of the `R10` angled pipe (`(X - 31) - Z ≤ 10√2` → `Z ≤ X - 45.1421`, bounded on the left by `X ≥ 45.0` and trimmed to `Z ≥ baseThicknessMm`).

---

## Expected Rev 1 Envelope Cross-Check
- **Solid count:** `1`
- **Bounding Box:**
  - `X_min = 0.00 mm`, `X_max = 63.0 + 16/√2 = 74.3137 mm` → **`ΔX = 74.31 mm`**
  - `Y_min = 0.00 mm`, `Y_max = 50.00 mm` → **`ΔY = 50.00 mm`**
  - `Z_min = 0.00 mm`, `Z_max = 32.0 + 16/√2 = 43.3137 mm` → **`ΔZ = 43.31 mm`**

---

## Phase 2 — Rev 2 Parametric Engineering Change Order (ECO)
Do **not** implement Rev 2 during Phase 1. Phase 2 will be triggered separately after Phase 1 is verified, updating **only these 4 parameters** (all other features/dimensions stay invariant):
1. `baseThicknessMm`: **`5.0 → 7.0 mm`** (right base plate top rises from `Z = 5` to `Z = 7`; `R2` fillet at `(X = 37, Z = 7)` remains valid because `midDeckZ = 9`)
2. `cylOuterRadiusMm`: **`11.0 → 12.5 mm`** (`OD 22 → 25 mm`)
3. `cylInnerRadiusMm`: **`9.0 → 10.0 mm`** (`ID 18 → 20 mm`)
4. `slotWidthMm`: **`5.0 → 6.0 mm`**
5. `flangeThicknessMm`: **`4.0 → 6.0 mm`** (outer flange face stays fixed at `(63, 25, 32)` — flange thickens `2 mm` inward along `-d`)
