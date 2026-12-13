# Complex Multi-Part Assemblies & Parametric History Preservation

A common failure mode in agentic CAD is generating a multi-part assembly as one monolithic FeatureScript. When you change one part, the entire script rewrites, breaking upstream entity IDs, losing parametric feature history, or accidentally merging separate solid parts together.

`shapeforge` eliminates this by enforcing a **modular, history-preserving FeatureScript assembly architecture** that works across **every supported harness and model**.

---

## 1. Core Architectural Guarantees

1. **One Part = One Directory = One Independent Feature Studio (`FS_<partId>`):**
   - Each part lives in `CAD-Project/parts/<partId>/` (`design.json`, `model.fs`, `revisions/v001...`) and is inserted as its **own separate feature** in Onshape's Master Part Studio Feature Tree.
   - Each part sets its own readable name (`setProperty(..., PropertyType.NAME, partId)`), tags its solid body with a persistent attribute (`shapeForgePart`), and creates real owned Mate Connectors (`opMateConnector` + `shapeForgeMC` + `shapeForgeMCOwner`).

2. **Mating Parts Without Breaking History (`Assembly Mate (Self-Check)`):**
   - Mates are separate features inserted **downstream** in the Feature Tree (`Mate <mateId> PASS`), never baked into the parts themselves.
   - Supports **5 joint types**: `FASTENED`, `REVOLUTE`, `SLIDER`, `CYLINDRICAL`, and `PLANAR` (plus `flipZ` face-to-face alignment, Z-axis rotation, and X/Y/Z offsets in the fixed connector frame).
   - **Atomic Rigid Body + Connector Transforms:** Because Onshape's `opTransform` transforms bodies independently, `Assembly Mate (Self-Check)` moves `qUnion([movingPart, qHasAttributeWithValue("shapeForgeMCOwner", movingPartId)])` atomically. That means **multi-level chained assemblies (`Part A ← Part B ← Part C ← Part D`)** automatically cascade updated Mate Connector frames downstream!
   - **Native Parasolid Clash Detection (`evCollision`):** Distinguishes legal flush contact (`ClashType.ABUT_NO_CLASS` → `TOUCH`) from illegal solid overlap (`ClashType.INTERFERE` → red `Mate <id> CLASH`).

3. **Incremental Dirty-Only Execution Plans (`assembly.json` DAG):**
   - Local DAG validation catches cycles, grounded-part moves, and missing Mate Connector references *before* touching Onshape.
   - Running `shapeforge assembly patch-part ./CAD-Project base_plate '{"thicknessMm":10}'` updates **only `parts/base_plate/`** and marks **only `FS_base_plate`** dirty.
   - `shapeforge assembly handoff` explicitly lists untouched sibling Feature Studios under `unchangedFeatureStudios` so neither the user nor Agent 2 ever overwrites or recreates unchanged parts — Onshape regenerates downstream mates cleanly while retaining the entire Feature Tree history!

4. **Seamless Bridge to Onshape's Native Assembly Tab:**
   - Onshape FeatureScript executes inside **Part Studios** (FeatureScript cannot directly create mates inside an Onshape `Assembly` tab).
   - Because every part created by `shapeforge` emits real `owner`-bound `opMateConnector` entities on its mounting holes and datum faces, inserting those parts into Onshape's native `Assembly 1` tab carries every Mate Connector along automatically for one-click dynamic kinematic simulation, BOMs, or exploded views.

---

## 2. Project Layout for Complex Assemblies

```text
CAD-Project/
├── assembly.json                       # Master DAG, grounded parts, mate graph, dirty flags
├── requirements.md
├── execution.json                      # Incremental handoff (dirtyFeatureStudios vs unchangedFeatureStudios)
├── assembly-validation.json            # Full deterministic audit of parts + mates + clashes
├── parts/
│   ├── base_plate/
│   │   ├── design.json                 # Independent parameters & rev counter
│   │   ├── model.fs                    # Separate Feature Studio (`FS_base_plate`)
│   │   └── revisions/v001/
│   └── mount_bracket/
│       ├── design.json
│       ├── model.fs                    # Separate Feature Studio (`FS_mount_bracket`)
│       └── revisions/v001/
└── mates/
    ├── assembly_mate_selfcheck.fs      # Reusable `Assembly Mate (Self-Check)` Feature Studio
    ├── mate_plate_to_bracket.fs        # Pre-filled mate FeatureScript
    └── assembly_verify_selfcheck.fs    # Global `Assembly Verifier (Self-Check)` pairwise clash auditor
```

---

## 3. CLI Workflow Example

```bash
# 1. Initialize a modular assembly workspace
node src/cli.mjs assembly init ./my-asm --name plate-bracket-assembly

# 2. Add separate parts (each gets its own Feature Studio & owned Mate Connectors)
node src/cli.mjs assembly add-part ./my-asm base_plate --template mounting-plate --grounded
node src/cli.mjs assembly add-part ./my-asm mount_bracket --template l-bracket

# 3. Mate parts using declared Mate Connectors (DAG validated locally)
node src/cli.mjs assembly add-mate ./my-asm plate_to_bracket \
  --moving mount_bracket:MC_BASE_BOTTOM \
  --fixed base_plate:MC_TOP_CENTER \
  --type FASTENED --flip-z true

# 4. Generate history-preserving handoff packet
node src/cli.mjs assembly handoff ./my-asm --mode assisted_manual

# 5. Validate Onshape FeatureScript Notices (parts + mates + pairwise clash summary -> 1-token PASS)
node src/cli.mjs assembly validate ./my-asm --report-file ./notices.txt

# 6. Edit ONLY one part later — sibling parts & mates remain untouched!
node src/cli.mjs assembly patch-part ./my-asm base_plate '{"thicknessMm":10}'
node src/cli.mjs assembly handoff ./my-asm --mode assisted_manual
# -> dirtyFeatureStudios: ["FS_base_plate"], unchangedFeatureStudios: ["FS_mount_bracket", ...]
```

---

## 4. Writing Custom Assembly Parts (Any Geometry)
For arbitrary custom geometry beyond built-in templates, call `registerPartAndConnector()` from [`featurescript/telemetry_harness.fs`](../featurescript/telemetry_harness.fs) inside your custom part's Feature Studio so it automatically registers its `shapeForgePart` attribute and named `opMateConnector`s for `Assembly Mate (Self-Check)`!
