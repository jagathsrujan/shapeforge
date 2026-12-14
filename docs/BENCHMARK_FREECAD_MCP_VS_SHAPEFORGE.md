# Head-to-Head Benchmark: FreeCAD MCP vs. ShapeForge + Onshape Bridge

**Date:** December 14, 2026  
**Two Empirical Studies Included:**
- **Study 1 — Complex Single Part (`benchmarks/exercise-01/`):** 3DIEST Academy Practice Exercise 01 (`DWG 190-423-001`, 10+ intersecting features, Rev 1 + 5-Parameter ECO Rev 2) — Live Onshape: [`shapeforge-bench-exercise-01`](https://cad.onshape.com/documents/8422ce5ff71bc688a7a5d183/w/9fc023c4fe21b454de0c95f6/e/1bb4419efbad27f22bf19467)
- **Study 2 — 5-Part Parallel Chained Assembly (`benchmarks/assembly-01/`):** 5 concurrent part agents (`base_plate`, `left_pillow_block`, `right_pillow_block`, `drive_shaft`, `hub_collar`), 4 chained mates, 10-pair clash audit, Rev 2 `base_plate` (`8 → 12 mm`) cascade ECO, and our **Batched Browser Operator Playbook** — Live Onshape: [`shapeforge-bench-assembly-01`](https://cad.onshape.com/documents/2dffe9d47ffc85bc3a8764a6/w/af8438c7b07174a281eab6d2/e/c87be33eb3d83820b25f653c)

---

## Executive Summary & Honest Verdict

This report evaluates **ShapeForge + Onshape Bridge** directly against a local **FreeCAD MCP** server (`freecad` XML-RPC addon) across both **single-part 2D-to-3D modeling** and **5-way parallel multi-part assembly creation**. Every token count, turn count, tool call, retry, and wall-clock timestamp was extracted programmatically from raw `transcript.jsonl` logs ([`exercise-01/audit_summary.json`](../benchmarks/exercise-01/audit_summary.json) and [`assembly-01/audit_summary.json`](../benchmarks/assembly-01/audit_summary.json)).

**The short, honest answer for users:**
- **Geometry quality is a tie:** Both kernels (**OpenCASCADE** vs. **Parasolid**) generated watertight solids matching to **`0.00033 mm³` (`8.6 ppb`)** on Study 1 Rev 1, **`0.15 mm³` (`0.00037%`)** on Study 1 Rev 2, and exact `120 × 80 × 64 → 68 mm` envelopes with **`0` pairwise interferences** across all 5 mated parts in Study 2.
- **FreeCAD MCP wins total wall time on local single-machine builds (1–5 light/medium parts):** Local XML-RPC execution takes `0.1–3.8 s` with zero browser UI typing, making FreeCAD MCP **~1.9×–2.6× faster end-to-end** than browser-driven Onshape (`9m 21s` vs. `17m 58s` net on Study 1; `9m 30s` vs. `25m 11s` on Study 2) and **100% offline/private**.
- **ShapeForge + Onshape wins parallel part authoring, API-quota preservation, native parametric UX, and `assisted_manual` speed:**
  - On Study 2's **5-way parallel part authoring stage**, ShapeForge (`174 s` wall clock, **`4.67×` parallel speedup**, `25` turns) **beat FreeCAD MCP (`258 s`, `2.89×` speedup, `31` turns) by `1.48×`** with fewer tokens (`347k` vs. `355k`).
  - Across **all 6 frontier Neon agents** on the 5-part assembly, ShapeForge used **11% fewer frontier turns (`51` vs. `57`)** and stayed within **`4.6%`** of FreeCAD's frontier tokens (`536k` vs. `513k`).
  - In ShapeForge's ToS-safe default **`assisted_manual`** mode (removing browser typing overhead), ShapeForge's 6-agent parallel assembly time drops to **`7m 34s` (`454 s`) — faster than FreeCAD MCP (`9m 30s`)**.
  - Across **both benchmarks combined (8 Feature Studios, 6 parts, 4 chained mates, 2 ECOs)**, ShapeForge consumed **`0` Onshape REST/MCP API calls** with **`0` compile errors and `0` retries**.
- **Our Batched Operator Playbook delivered a dramatic browser speedup:** In Study 2, the Flash operator committed **7 Feature Studios + 10 features + Rev 2 ECO** in only **`24` browser calls** (fewer than Study 1's `30` calls for **1 part**!), and **Phase 2 ECO dropped from `6` browser calls / `112 s` → `1` browser call / `~26–38 s`**.
- **Bottom line:** **Use local FreeCAD MCP** for fastest local single-machine builds (1–10 parts), offline/private IP, and direct `.FCStd`/`.step` disk export. **Use ShapeForge** when **Onshape is your target CAD platform**, when running **parallel multi-part authoring or 1,000+ local design sweeps**, or when working on **heavy assemblies / low-compute machines** where cloud Parasolid outperforms local single-threaded OpenCASCADE.

---

## Visual Side-by-Side Output

### Phase 1 (Rev 1): Reference 2D Drawing vs. FreeCAD MCP vs. ShapeForge + Onshape
![Rev 1 Side-by-Side Comparison](../benchmarks/exercise-01/comparison_rev1.png)

### Phase 2 (Rev 2 ECO): 5-Parameter Revision Edit (Zero Geometry Code Rewrites)
![Rev 2 ECO Side-by-Side Comparison](../benchmarks/exercise-01/comparison_rev2.png)

---

## Experimental Setup & Fairness Controls

1. **Test Geometry (`benchmarks/exercise-01/SPEC.md` & `spec.json`):**
   - **Part:** 3DIEST Academy Practice Exercise 01 (`190-423-001`) — `64 × 50 mm` `R4`-filleted base with `4 × Ø3 THRU`, 3-tier stepped deck (`Z = 15 / 9 / 5 mm`) with `R2` concave fillets, `R6` horizontal boss with front-only `Ø4 ↧ 14` blind hole, `14 mm` wide left upper ear (`Z = 29 mm`, `R5` + `Ø3 THRU`), central vertical `R11 / R9` cylinder (`Z = 40 mm`) with `5 × 8 mm` top transverse slot, `45°` `R10` angled pipe trimmed at `Z ≥ 0`, `32 × 32 × 4 mm` `TRUE R4` angled square flange with `4 × Ø3 THRU` and `Ø18` bore meeting the vertical bore cleanly above `Z = 0`, `R5 / Ø3` side ear (`Y ∈ [12, 38]`), and top (`Z ≤ 36`) + bottom (`X ≤ 64`) `3 mm` central gusset ribs.
   - *Drawing calibration note:* Vertical (rotated 90°) dimension labels were blank in the source raster export (`drawing.jpg`). All missing vertical dimensions were recovered orthographically from the known `64.00 mm` base width (`312.0 px` → `4.875 px/mm`, cross-checked to `< 0.1 mm`) and locked into `SPEC.md` / `spec.json` given identically to both arms so the benchmark measures CAD execution rather than guesswork.
2. **Phase 2 Parametric Engineering Change Order (ECO):**
   - After Rev 1 verification, both arms received an identical follow-up ECO updating **5 parameters only** without rewriting geometry code:
     - `baseThicknessMm`: `5.0 → 7.0 mm`
     - `cylOuterRadiusMm`: `11.0 → 12.5 mm` (`OD 22 → 25 mm`)
     - `cylInnerRadiusMm`: `9.0 → 10.0 mm` (`ID 18 → 20 mm`)
     - `slotWidthMm`: `5.0 → 6.0 mm`
     - `flangeThicknessMm`: `4.0 → 6.0 mm` (thickening inward while keeping the outer flange face fixed at `(63, 25, 32)`)
3. **Isolation & Exact Models Logged:**
   - **Arm A (`FreeCAD MCP`):** Isolated sub-conversation running **Gemini 4 Neon (XHigh)** (`gemini-4-neon-xhigh`), restricted strictly to the local `freecad` MCP server (`addon_version: 0.1.34`, `protocol_version: 7`).
   - **Arm B (`ShapeForge + Onshape`):** Isolated sub-conversation running **Gemini 4 Neon (XHigh)** (`gemini-4-neon-xhigh`) for **Agent 1 (CAD Engineer)** + local zero-dependency `src/cli.mjs`, delegating live Onshape UI actions in `supervised_browser_operator` mode to **Agent 2 (`browser` subagent)** pinned to **Antigravity Flash / Hydrogen** (`gemini-4-hydrogen-tiered-high`).
   - *Model-parity note:* Both primary engineering agents inherited the exact same session model (`gemini-4-neon-xhigh`), ensuring strict apples-to-apples reasoning parity between Arm A and Arm B Agent 1.
4. **Honest Telemetry Accounting (`audit_summary.json`):**
   - In Antigravity transcripts, `input_tokens` represents **fresh (uncached) input tokens**, while `cache_read_tokens` represents **prompt-cache hits** separately. Both are reported explicitly below rather than conflated.
   - **Human sign-in wait (`36 s`)** on Onshape cold auth and **upstream transient TCP `connection reset by peer` network stalls** (`92 s` during Arm A Phase 2; `152 s` during Arm B Phase 1) are reported separately alongside raw elapsed time.

---

## 1. Geometric Accuracy & Cross-Kernel Verification

| Metric | Phase 1 (Rev 1) — Arm A (FreeCAD OCCT) | Phase 1 (Rev 1) — Arm B (Onshape Parasolid) | Phase 2 (Rev 2) — Arm A (FreeCAD OCCT) | Phase 2 (Rev 2) — Arm B (Onshape Parasolid) |
| --- | --- | --- | --- | --- |
| **Solid Count / Watertight** | `1` (`isValid=true`, OCCT `PASS`) | `1` (`Exercise01 PASS`, `issues=NONE`) | `1` (`isValid=true`, OCCT `PASS`) | `1` (`Exercise01 PASS`, `issues=NONE`) |
| **Bounding Box (`ΔX × ΔY × ΔZ` mm)** | `74.313708 × 50.000000 × 43.313708` | `74.313708 × 50.000000 × 43.313708` | `74.313708 × 50.000000 × 43.313708` | `74.313708 × 50.000000 × 43.313708` |
| **Minimum Z (`Z_min`)** | `0.000000 mm` | `0.000000 mm` | `0.000000 mm` | `0.000000 mm` |
| **Volume (`mm³`)** | `38,284.211173` | `38,284.211501` | `41,710.499260` *(STEP: `41,710.649308`)* | `41,710.652523` |
| **Cross-Kernel Volume Delta** | — | **`0.000328 mm³` (`0.00000086%` / `8.6 ppb`)** | — | **`0.153 mm³` (`0.00037%`; `0.0032 mm³` vs. STEP)** |
| **Surface Area (`mm²`)** | `19,213.522133` *(STEP: `19,213.518523`)* | `19,213.518563` | `19,491.726317` *(STEP: `19,491.759465`)* | `19,491.759301` |
| **Parametric Mechanism** | `Spreadsheet::Sheet` (`Parameters`) + Python builder | Native Onshape FeatureScript dialog (`FS_exercise01`) | 5 spreadsheet cells edited; `0` code edits | 5 feature dialog fields edited; `FS_exercise01` untouched |
| **Analytical Verification** | `24 / 24` point-in-solid probes + exact `Z=0` area | Native `evBox3d`/`evVolume`/`evArea` + `CADREPORT\|v1` | `37 / 37` probes + exact `Z=0` area (`-19π`) | Native `evBox3d`/`evVolume`/`evArea` + `CADREPORT\|v1` |
| **Native Exports Produced** | `.FCStd`, `.step`, 3× PNG directly on disk | Live cloud Onshape doc URL, `model.fs`, 3× PNG | `.FCStd`, `.step`, 3× PNG directly on disk | Live cloud Onshape doc URL (Rev 2), 3× PNG |

---

## 2. Wall-Clock Time Comparison

| Phase / Breakdown | Arm A: FreeCAD MCP | Arm B: ShapeForge + Onshape (`supervised_browser_operator`) | Winner & Delta |
| --- | --- | --- | --- |
| **Phase 1 — Raw Elapsed** | **`9m 21s` (`561 s`)** | `21m 06s` (`1,266 s`) | **FreeCAD MCP** (`2.26×` faster raw) |
| **Phase 1 — Human Auth Wait** | `0 s` *(local, no login)* | `36 s` *(user signed into Onshape)* | **FreeCAD MCP** |
| **Phase 1 — Active Time (excl. sign-in)** | **`9m 21s` (`561 s`)** | `20m 30s` (`1,230 s`) *(incl. `327 s` Flash browser UI)* | **FreeCAD MCP** (`2.19×` faster active) |
| **Phase 1 — Net Active (excl. TCP reset)** | **`9m 21s` (`561 s`)** | `17m 58s` (`1,078 s`) *(excl. `152 s` TCP reset stall)* | **FreeCAD MCP** (`1.92×` faster net) |
| **Phase 2 — Raw Elapsed** | `4m 18s` (`258 s`) *(incl. `92 s` TCP reset)* | **`3m 38s` (`218 s`)** *(incl. `112 s` Flash browser UI)* | **ShapeForge** (`40 s` faster raw) |
| **Phase 2 — Net Active (excl. TCP reset)** | **`2m 46s` (`166 s`)** | `3m 38s` (`218 s`) | **FreeCAD MCP** (`52 s` / `1.31×` faster net) |
| **Combined Active (P1 + P2, excl. idle & sign-in)** | **`13m 39s` (`819 s`)** | `24m 08s` (`1,448 s`) *(of which `439 s` = Flash browser UI)* | **FreeCAD MCP** (`1.77×` faster active) |
| **Combined Net Active (excl. TCP resets)** | **`12m 07s` (`727 s`)** | `21m 36s` (`1,296 s`) | **FreeCAD MCP** (`1.78×` faster net) |

> **Assisted Manual Time Note:** In ShapeForge's default **`assisted_manual`** mode (where the engineer pastes `model.fs` into Onshape Feature Studio and edits the 5 dialog numbers manually instead of having a vision browser agent drive the UI), the **`439 s` (`7m 19s`)** of Flash browser UI driving and **`36 s`** cold-tab auth flow drop to **~30–45 s of human paste/click**, bringing ShapeForge's total time close to FreeCAD MCP.

---

## 3. Exact Token Usage, Turns, Tool Calls & Retries

All values below are exact sums from `transcript.jsonl` (`benchmarks/exercise-01/audit_summary.json`).

### Combined Totals (Phase 1 + Phase 2)

| Metric | Arm A: FreeCAD MCP (`Neon XHigh`) | Arm B — Agent 1: Engineer (`Neon XHigh`) | Arm B — Agent 2: Operator (`Flash / Hydrogen`) | Arm B — Combined (`Agent 1 + Agent 2`) |
| --- | --- | --- | --- | --- |
| **LLM Turns** | **`23`** (`14` P1 + `9` P2) | `34` (`26` P1 + `8` P2) | `37` (`29` P1 + `8` P2) | `71` (`3.09×` Arm A) |
| **Total Tool Calls** | **`35`** (`11` FreeCAD MCP) | `68` (`13` CLI/shell, `27` read) | `35` (`30` `webview_browser`) | `103` (`2.94×` Arm A) |
| **Fresh (Uncached) Input Tokens** | **`143,050`** | `216,389` | `234,656` *(browser screenshots)* | `451,045` (`3.15×` Arm A) |
| **Prompt-Cache Read Tokens** | **`2,002,242`** | `4,436,797` | `2,003,412` | `6,440,209` (`3.22×` Arm A) |
| **Output Tokens (incl. thinking)** | **`74,993`** | `93,671` | `32,591` | `126,262` (`1.68×` Arm A) |
| **Fresh Input + Output Tokens** | **`218,043`** | `310,060` | `267,247` | `577,307` (`2.65×` Arm A) |
| **CAD / Cloud API Calls Consumed** | `11` local XML-RPC MCP calls *(free, unlimited)* | `0` Onshape REST/MCP API calls | `0` Onshape REST/MCP API calls | **`0` Onshape REST/MCP API calls** |
| **Geometry / Compile Retries** | `1` *(Python `Part.Compound` unwrap)* | **`0`** *(first-shot FeatureScript compile)* | **`0`** | **`0` geometry / compile retries** |
| **Render / UI Capture Retries** | `1` *(Qt hover highlight + blank repaint)* | **`0`** | **`0`** | **`0` render retries** |

### Phase-by-Phase Token Split (Why Phase 2 Tells a Very Different Story!)

| Phase | Metric | Arm A: FreeCAD MCP (`Neon XHigh`) | Arm B — Agent 1 (`Neon XHigh`) | Arm B — Agent 2 (`Flash`) | Arm B Combined |
| --- | --- | --- | --- | --- | --- |
| **Phase 1 (Rev 1 Build)** | Turns | `14` | `26` | `29` | `55` |
| **Phase 1 (Rev 1 Build)** | Fresh Input Tokens | `112,266` | `190,039` | `202,502` | `392,541` |
| **Phase 1 (Rev 1 Build)** | Cache Read Tokens | `984,749` | `2,970,071` | `1,325,598` | `4,295,669` |
| **Phase 1 (Rev 1 Build)** | Output Tokens | `62,008` | `85,449` | `27,393` | `112,842` |
| **Phase 2 (Rev 2 ECO)** | Turns | `9` | **`8`** | `8` | `16` |
| **Phase 2 (Rev 2 ECO)** | Fresh Input Tokens | `30,784` | **`26,350`** (`-14%` vs. Arm A!) | `32,154` | `58,504` |
| **Phase 2 (Rev 2 ECO)** | Cache Read Tokens | `1,017,493` | `1,466,726` | `677,814` | `2,144,540` |
| **Phase 2 (Rev 2 ECO)** | Output Tokens | `12,985` | **`8,222`** (`-37%` vs. Arm A!) | `5,198` | `13,420` |

### Key Usage & Cost Insights
1. **Why Arm B's Two-Agent Tiering Matters:** Although Arm B consumed `2.65×` more combined fresh+output tokens overall, **52% of Arm B's fresh input tokens (`234,656`) and 52% of its turns (`37 / 71`) ran on the cheap Flash tier** rather than the frontier reasoning model. At typical frontier-vs-Flash pricing ratios (~10×–15× lower per-token cost on Flash), Agent 2's 37 browser turns add only **~6%–10%** to total API cost — meaning real-world dollar cost is dominated by Agent 1 (**~1.4× Arm A overall**, and **~0.75× Arm A on Phase 2 ECO**!).
2. **Concrete ShapeForge Optimization Exposed by This Benchmark:** Forensic transcript inspection revealed an avoidable `~24,000`-token overhead in Arm B Phase 1: when resuming Agent 2 after sign-in, Agent 1 pasted the full `~31 KB` `model.fs` inline into `send_message` (`12,371` Neon output tokens in step 63), and Agent 2 re-emitted the entire script inside a Playwright `webview_browser` call (`11,605` Flash output tokens in step 28). Passing FeatureScript purely by staged reference file/clipboard injection without re-emitting code tokens will eliminate ~18% of Arm B's total output tokens and ~60–90 s of generation time.
3. **Assisted Manual Savings:** In `assisted_manual` mode (ShapeForge's ToS-safe default), **all 37 Flash Operator turns (`267,247` fresh+output tokens, `2.00M` cached tokens, `439 s` browser time)** vanish completely.

---

## 4. Model Performance, Reliability & Engineering Forensics

- **Arm A (FreeCAD MCP — `Gemini 4 Neon XHigh`):**
  - Built an exceptionally clean, modular `Spreadsheet::Sheet`-backed Python geometry engine (`build_exercise01.py`) with **24/24** Rev 1 and **37/37** Rev 2 point-in-solid verification probes, analytical bottom-face area verification (`0.000000 mm²` error), and full `.FCStd` + `.step` round-trip verification.
  - Hit **2 minor friction points**: (1) `united.cut(cutters)` returned a `Part.Compound` wrapping 1 solid (`AttributeError` on `.CenterOfMass`, fixed in 1 edit), and (2) FreeCAD's Qt GUI viewport showed mouse-hover preselection highlighting and a blank repaint during animated view switching in Phase 2 (fixed by clearing selection, disabling animation, and flushing Qt events).
- **Arm B (ShapeForge + Onshape — `Gemini 4 Neon XHigh` + `Flash` Operator):**
  - Authored a 700+ line `FeatureScript 3149` custom feature (`model.fs`) with static top-level `LengthBoundSpec` constants, native `evBox3d`/`evVolume`/`evArea` self-checks, `setFeatureComputedParameter()` tree badge (`Exercise01 PASS`), and `CADREPORT|v1` telemetry that **compiled and regenerated on the very first attempt (`0` errors, `0` warnings, `0` retries)**.
  - Reused the exact same `browser` subagent seamlessly between Phase 1 and Phase 2, keeping `FS_exercise01` **bit-for-bit untouched** (`SHA-256: 772024d7df37...`) during the 5-parameter Rev 2 ECO.
  - Main friction points were inherent to cloud browser execution: (1) cold session sign-in pause (`36 s`), (2) `23` DOM/canvas browser turns (`307 s`) to create the document, inject code into the editor, commit, insert the feature, read notices, and snap 3 views, and (3) the inline script re-emission overhead noted above.

---

## 5. Advantages & Disadvantages Summary

| Dimension | FreeCAD MCP (Local) | ShapeForge + Onshape (`supervised_browser_operator`) | ShapeForge + Onshape (`assisted_manual`, default) |
| --- | --- | --- | --- |
| **Cold 2D→3D Build Speed** | ✅ **Fastest** (`9m 21s`) | ⚠️ Slower (`17m 58s` net / `20m 30s` active) | ✅ Fast (~10–11m + ~30s paste) |
| **Iterative Parametric ECO Speed** | ✅ **Fast** (`2m 46s` net) | ✅ Competitive (`3m 38s`, `0` code edits) | ✅ **Fastest for humans** (`< 15 s` in Feature Dialog) |
| **Total LLM Token Efficiency** | ✅ **Best for single-part builds** (`218k` fresh+out) | ⚠️ `2.65×` combined (`577k`, 52% on cheap Flash) | ✅ Competitive (~`298k` on custom parts; `0` tokens on local sweeps) |
| **CAD Kernel & Topology** | ⚠️ OpenCASCADE (open-source; GUI topological naming sensitive) | ✅ **Parasolid** (commercial aerospace/auto kernel) | ✅ **Parasolid** |
| **Onshape REST/MCP API Quota** | N/A (local, unlimited) | ✅ **0 calls** (preserves 2,500/yr quota) | ✅ **0 calls** (preserves 2,500/yr quota) |
| **Offline / IP Privacy** | ✅ **100% local, private, air-gapped** | ❌ Cloud-hosted (Free plan = public, non-commercial) | ❌ Cloud-hosted (Free plan = public, non-commercial) |
| **Local Software Setup** | ❌ Requires desktop FreeCAD + RPC addon + active GUI | ✅ Zero local CAD install (runs in browser) | ✅ Zero local CAD install (runs in browser) |
| **Collaboration & Cloud PDM** | ❌ Local `.FCStd`/`.step` files only | ✅ Live shareable URL, branching, version history | ✅ Live shareable URL, branching, version history |
| **Human Parametric UX** | ⚠️ Spreadsheet / Python script | ✅ **Native Feature Dialog + `PASS/FAIL` tree badge** | ✅ **Native Feature Dialog + `PASS/FAIL` tree badge** |
| **1,000+ Design Sweeps** | ⚠️ Must script custom Python loops | ✅ Built-in `cli.mjs sweep` (`1,800` candidates in `<10 ms`, `0` tokens) | ✅ Built-in `cli.mjs sweep` (`1,800` candidates in `<10 ms`, `0` tokens) |
| **ToS & Auth Friction** | ✅ Zero auth, LGPL open source | ⚠️ Requires login + user supervision (Onshape ToS Sec. 4) | ✅ **ToS-safe default** (user pastes & commits) |
| **Direct Disk Export (`.step`/`.stl`)** | ✅ Instant via Python RPC | ⚠️ Requires browser export click | ⚠️ User exports from Onshape UI |

---

## 6. Product Use-Case Guide: When Should You Choose ShapeForge vs. FreeCAD MCP?

### Choose **FreeCAD MCP** when:
- You already have **FreeCAD installed locally** and want the **fastest, lowest-token** agentic workflow for custom single-part modeling and direct `.FCStd` / `.STEP` / `.STL` / FEM outputs.
- You work on **confidential / proprietary IP** or **offline / air-gapped environments** where cloud CAD or public Free-plan Onshape documents are unacceptable.
- You want arbitrary low-level B-Rep inspection (e.g., programmatic 3D point-in-solid sampling, custom mesh analysis, or batch local STEP verification) via instant Python RPC.

### Choose **ShapeForge (`shapeforge`)** when:
- **Your team, robotics club, classroom, or company already lives in Onshape** (cloud PDM, real-time multiplayer, Parasolid kernel, shareable browser URLs) and you want AI-driven CAD **without burning Onshape's 2,500 calls/yr REST/MCP API quota**.
- You want agents to deliver **reusable, human-friendly Onshape custom features** with typed Feature Dialog inputs and native **`setFeatureComputedParameter()` `PASS`/`FAIL` Feature Tree badges** so teammates can tweak parameters without ever touching code again (as proven in Phase 2 where `FS_exercise01` remained 100% untouched).
- You need **high-volume parametric optimization sweeps** (`cli.mjs sweep` evaluates 1,800+ candidates locally in milliseconds for `0` tokens and `0` API calls before touching Onshape) or **modular, history-preserving multi-part Onshape assemblies** with owned `opMateConnector`s and native `evCollision()` clash auditing (`shapeforge assembly`).
- You want **zero local CAD installation** (Chromebook, thin client, remote container) — especially in **`assisted_manual`** mode, which gives you Onshape + Parasolid + local deterministic validation while avoiding all browser-operator token and latency overhead.

---

## 7. Study 2 — 5-Part Parallel Chained Assembly Benchmark (`benchmarks/assembly-01/`)

To test whether the single-part results change under **multi-agent parallel assembly creation** and after deploying our **Batched Onshape Operator Playbook** ([`ONSHAPE_OPERATOR_PLAYBOOK.md`](./ONSHAPE_OPERATOR_PLAYBOOK.md)) + 1-page **`FeatureScript 3149` Quick-Reference** ([`FEATURESCRIPT_QUICKREF.md`](./FEATURESCRIPT_QUICKREF.md)), we ran a second controlled benchmark across **13 audited agent transcripts** (6 agents on Arm A + 7 agents on Arm B).

### Assembly Specification & Parallel Protocol
- **5 Independent Parts Authored Simultaneously by 5 Concurrent Subagents:** `base_plate` (grounded), `left_pillow_block`, `right_pillow_block` (with outboard retention boss), `drive_shaft` (stepped with axial keyway, chamfers, and cross-pin hole), and `hub_collar` (grooved pulley collar with 4-bolt circle & radial pin hole).
- **3-Level Chained Kinematic Mates (`4` Mates + `10`-Pair Clash Audit):** `base_plate ← left_pillow_block + right_pillow_block ← drive_shaft ← hub_collar`.
- **Phase 2 Incremental ECO:** Edit **ONLY** `base_plate` thickness (`8.0 → 12.0 mm`), verifying all 4 downstream mated parts automatically cascade upward by `+4.00 mm` (`120 × 80 × 64 mm → 120 × 80 × 68 mm`) with **`0` interferences** and sibling part definitions untouched.

![5-Part Chained Parallel Assembly Comparison](../benchmarks/assembly-01/comparison_assembly.png)

### Study 2 Geometry & Clash Verification

| Metric | Arm A: FreeCAD MCP (OCCT) | Arm B: ShapeForge + Onshape (Parasolid) |
| --- | --- | --- |
| **Live / Saved Output** | `Assembly01_Rev1/2.FCStd` + `.step` + 5 part scripts | [`shapeforge-bench-assembly-01`](https://cad.onshape.com/documents/2dffe9d47ffc85bc3a8764a6/w/af8438c7b07174a281eab6d2/e/c87be33eb3d83820b25f653c) (7 FS tabs, 10 `PASS` badges) |
| **Solid Parts / Pairwise Clashes** | `5` valid / **`0` INTERFERE**, `5` TOUCH | `5` valid / **`0` INTERFERE**, `5` TOUCH (`evCollision()`) |
| **Rev 1 Global BBox (`8 mm` base)** | `120.00 × 80.00 × 64.00 mm` | `120.00 × 80.00 × 64.00 mm` (exact match) |
| **Rev 2 Global BBox (`12 mm` base)** | `120.00 × 80.00 × 68.00 mm` (`+4.00 mm` cascade) | `120.00 × 80.00 × 68.00 mm` (`+4.00 mm` cascade) |
| **`base_plate` Vol (Rev 1 → Rev 2)** | `65,591.36 → 98,387.04 mm³` | `65,591.36 → 98,387.04 mm³` (**exact match**) |
| **`drive_shaft` / `hub_collar` Vol** | `32,087.58` / `19,282.52 mm³` | `32,087.74` / `19,282.61 mm³` (`< 0.0005%` delta) |
| **Total Assembly Volume (Rev 1 / Rev 2)** | `199,990.29` / `232,785.98 mm³` | `200,094.84` / `232,890.52 mm³` *(0.05% delta)*\* |
| **Phase 2 Sibling Immutability** | 4 sibling `.py` SHA-256 unchanged | **All 7 `FS_*` tabs untouched** (`Part Studio 1` dialog edit only) |

*\*Exact cause of the tiny `52 mm³` (`0.12%`) per-pillow-block difference: the `Ø5` mounting holes at `Y = ±20` have inner edges at `Y = ±17.5` grazing the `Y = ±18` upright tower by `0.5 mm`; Arm A cut `Z = 0..25` vertically through that `0.5 mm` lip whereas Arm B cut `Z = 0..10` through the foot flange.*

### Study 2 Parallelism, Wall-Clock Time & Token Audit (13 Transcripts)

| Stage / Metric | Arm A: FreeCAD MCP (`6` Neon agents) | Arm B — Engineer Tier (`6` Neon agents) | Arm B — Batched Flash Operator (`1` Flash agent) | Arm B Combined (`6` Neon + `1` Flash) |
| --- | --- | --- | --- | --- |
| **5-Way Parallel Part Authoring Wall Time** | `258 s` (`4m 18s`) *(serial sum `746 s` → `2.89×`)* | **`174 s` (`2m 54s`)** *(serial sum `813 s` → **`4.67×`**)* | — | **`174 s` (`1.48×` faster than Arm A!)** |
| **5-Way Parallel Part Stage Turns / Fresh+Out** | `31` turns / `355,047` | **`25` turns (`-19%`) / `347,019` (`-2.3%`)** | — | **`25` turns / `347,019`** |
| **All-Agent Frontier Tier (`Neon XHigh`) Turns** | `57` turns | **`51` turns (`-11%` vs. Arm A)** | — | `51` Neon + `36` Flash = `87` total |
| **Fresh Input Tokens** | `370,351` | `375,302` | `283,351` | `658,653` |
| **Prompt-Cache Read Tokens** | `2,928,597` | `3,071,440` | `2,614,965` | `5,686,405` |
| **Output Tokens (incl. thinking)** | `142,452` | `161,040` | `88,906` | `249,946` |
| **Fresh Input + Output Tokens** | `512,803` | `536,342` *(within `4.6%` of Arm A!)* | `372,257` | `908,599` |
| **Total Wall-Clock Time (Rev 1 + Rev 2)** | **`9m 30s` (`570 s`)** | **`7m 34s` (`454 s`)** *(Engineer-only / `assisted_manual`)* | `17m 37s` (`1,057 s`, 7 FS tabs + 10 features + ECO) | `25m 11s` (`1,511 s`) |
| **Phase 2 ECO Execution** | `21.5 s` wall (`3.56 s` OCCT) | `0` Feature Studio edits | **`1` browser call (`~26–38 s`)** | `~1m 12s` incl. visual checks |
| **CAD API Calls / Compile Retries** | `16` local RPC calls / `0` errors | **`0` Onshape API calls / `0` compile retries** | **`0` Onshape API calls / `0` regen retries** | **`0` API calls / `0` retries** |

### Before vs. After Optimization Impact (Study 1 → Study 2)
1. **Eliminating inline `.fs` re-emission + 1-page `FEATURESCRIPT_QUICKREF.md`:** Brought ShapeForge's frontier Engineer tier from **`+42%` more fresh+output tokens than FreeCAD MCP** (Study 1) down to **virtual parity (`+4.6%` tokens, `-11%` fewer turns)** — while **beating FreeCAD MCP by `1.48×` (`174 s` vs. `258 s`)** on the 5-way parallel part authoring stage!
2. **Batched Browser Operator Playbook:** In Study 1 (unoptimized), the Flash operator needed **`30` `webview_browser` calls** for **1 Feature Studio + 1 feature + Rev 2**. In Study 2 (batched playbook), it built **7 Feature Studios + 10 features + Rev 2 ECO** in only **`24` `webview_browser` calls total** — and **Phase 2 ECO dropped 6× in browser calls (`6 → 1`) and ~3–4× in execution time (`112 s → ~26–38 s`)**.
3. **Remaining Bottleneck & Live Fix Added to Playbook:** Most of the `1,057 s` Flash operator time in Study 2 came from typing 7 Feature Studios character-by-character via Playwright `keyboard.insertText` (~10–15 s per file across multiple turns). We have now updated Macro 2 in [`ONSHAPE_OPERATOR_PLAYBOOK.md`](./ONSHAPE_OPERATOR_PLAYBOOK.md) to prefer instant `ace.edit(el).setValue(code, -1)` (with `insertText` fallback) and `{ force: true }` on `.ns-dialog-button-ok` to bypass transient `span.osx-bubble-message` toasts.

### Scaling Outlook: Large 50–200 Part Assemblies & Low-Compute Machines
- **Why FreeCAD MCP won total wall time on 5 machined parts here:** On a fast Apple Silicon Mac, each of the 5 OCCT part builds took only `87–201 ms`, so FreeCAD MCP's single-threaded `concurrency: "exclusive"` RPC queue serialized all 9 concurrent subagent calls with `0` timeouts and zero wait friction — whereas browser-typing 7 tabs took `17.6 min`.
- **Where the scaling curve flips to ShapeForge + Onshape:**
  1. **`assisted_manual` mode already beats FreeCAD MCP on 5 parallel parts** (`7m 34s` agent time vs. `9m 30s`).
  2. **Heavy B-Rep / Low-Compute Laptops & Cloud VMs:** When parts contain complex lofts, shells, variable fillets, or 50–200 mated components, single-threaded local OpenCASCADE recomputes stretch from `0.2 s` to tens of seconds or minutes per part — blocking FreeCAD's exclusive GUI queue and spiking laptop RAM — while ShapeForge runs `N` parallel part engineers locally and offloads all Parasolid regeneration and `evCollision()` clash detection to Onshape's cloud servers.

---

## 8. Reproducing & Auditing Both Benchmarks

Every file used in both studies is checked into the repository:
- **Study 1 (Single Part — Exercise 01):** [`benchmarks/exercise-01/SPEC.md`](../benchmarks/exercise-01/SPEC.md), [`spec.json`](../benchmarks/exercise-01/spec.json), [`drawing.jpg`](../benchmarks/exercise-01/drawing.jpg), [`audit_summary.json`](../benchmarks/exercise-01/audit_summary.json), [`arm-a-freecad/`](../benchmarks/exercise-01/arm-a-freecad/), [`arm-b-shapeforge/`](../benchmarks/exercise-01/arm-b-shapeforge/)
- **Study 2 (5-Part Parallel Assembly):** [`benchmarks/assembly-01/SPEC.md`](../benchmarks/assembly-01/SPEC.md), [`spec.json`](../benchmarks/assembly-01/spec.json), [`audit_summary.json`](../benchmarks/assembly-01/audit_summary.json), [`arm-a-freecad/`](../benchmarks/assembly-01/arm-a-freecad/), [`arm-b-shapeforge/`](../benchmarks/assembly-01/arm-b-shapeforge/)
