# Head-to-Head Benchmark: FreeCAD MCP vs. ShapeForge + Onshape Bridge

**Date:** December 14, 2026  
**Benchmark Part:** 3DIEST Academy — Practice Exercise 01 (`DWG 190-423-001`, 10+ intersecting features, 45° flanged elbow, fillets, gusset ribs, blind & through holes)  
**Scope:** Two-phase controlled benchmark — **Phase 1 (Initial 2D-to-3D Parametric Build, Rev 1)** + **Phase 2 (5-Parameter Engineering Change Order, Rev 2, Zero Code Rewrites)**  
**Reproducible Artifacts:** [`benchmarks/exercise-01/`](../benchmarks/exercise-01/) (`SPEC.md`, `spec.json`, `audit_summary.json`, FreeCAD `.FCStd`/`.step`/Python, Onshape `model.fs`, side-by-side renders)  
**Live Onshape Verification Document:** [`shapeforge-bench-exercise-01`](https://cad.onshape.com/documents/8422ce5ff71bc688a7a5d183/w/9fc023c4fe21b454de0c95f6/e/1bb4419efbad27f22bf19467)

---

## Executive Summary & Honest Verdict

This benchmark evaluates **ShapeForge + Onshape Bridge** (`supervised_browser_operator` mode) directly against a local **FreeCAD MCP** server (`freecad` XML-RPC addon) on the exact same non-trivial mechanical part. Every token count, turn count, tool call, retry, and wall-clock timestamp was extracted directly from raw agent execution transcripts (`audit_summary.json`).

**The short, honest answer for users:**
- **Geometry quality is an exact tie:** Both systems generated a **single watertight solid** matching the 2D drawing across every view and feature. Across two completely different B-Rep CAD kernels (**OpenCASCADE** in FreeCAD vs. **Parasolid** in Onshape), Rev 1 volumes agreed to **`0.00033 mm³` (`8.6 parts per billion`)**, and Rev 2 volumes agreed to **`0.15 mm³` (`0.00037%`, or `0.0032 mm³` / `0.08 ppm` vs. FreeCAD STEP)** with identical `74.313708 × 50.000000 × 43.313708 mm` envelopes.
- **FreeCAD MCP wins decisively on cold one-shot speed, raw token usage, and local privacy:** On **Phase 1 (Rev 1)**, FreeCAD MCP was **~1.9×–2.2× faster** (`9m 21s` vs. `17m 58s` net / `20m 30s` active on ShapeForge browser mode), required **zero cloud sign-in**, exported native `.FCStd` + `.step` files directly to disk, and used **2.65× fewer combined fresh+output tokens** (`218,043` vs. `577,307`) across Phases 1 + 2.
- **ShapeForge + Onshape shines on iterative parametric edits, Onshape API quota preservation, and cloud PDM workflows:** Across both phases, ShapeForge consumed **0 Onshape REST/MCP API calls** (preserving Onshape's 2,500 calls/yr quota), compiled `FeatureScript 3149` cleanly on the **first shot (`0` errors, `0` warnings, `0` retries)**, and produced a live cloud Parasolid model with a clickable **Feature Tree dialog** and **`Exercise01 PASS`** self-check badge. On **Phase 2 (5-parameter ECO)**, ShapeForge left `FS_exercise01` **100% untouched**, ran in **`3m 38s`** (faster raw wall time than FreeCAD's `4m 18s`, within `52 s` of FreeCAD's net time), and used **37% fewer frontier reasoning output tokens** (`8,222` vs. `12,985`) by delegating UI dialog edits to the cheap Flash tier.
- **Bottom line:** **Do not replace local FreeCAD MCP with ShapeForge browser driving** if you already run FreeCAD locally, need offline private IP, and want the fastest/cheapest local single-part build. **Use ShapeForge** when **Onshape is your target CAD platform** (cloud PDM, Parasolid, shareable links, native custom features, modular `evCollision()` assemblies, or 1,000+ local design sweeps with zero Onshape API calls) — and prefer **`assisted_manual`** mode to eliminate browser-operator overhead on routine commits.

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

## 7. Reproducing & Auditing This Benchmark

Every file used in this comparison is checked into the repository:
- Locked orthographic spec & parameters: [`benchmarks/exercise-01/SPEC.md`](../benchmarks/exercise-01/SPEC.md), [`benchmarks/exercise-01/spec.json`](../benchmarks/exercise-01/spec.json), [`benchmarks/exercise-01/drawing.jpg`](../benchmarks/exercise-01/drawing.jpg)
- Forensic transcript & geometry audit JSON: [`benchmarks/exercise-01/audit_summary.json`](../benchmarks/exercise-01/audit_summary.json)
- Arm A (FreeCAD MCP) builder, models, STEP exports & metrics: [`benchmarks/exercise-01/arm-a-freecad/`](../benchmarks/exercise-01/arm-a-freecad/)
- Arm B (ShapeForge + Onshape) `CAD-Project/`, `model.fs`, telemetry & metrics: [`benchmarks/exercise-01/arm-b-shapeforge/`](../benchmarks/exercise-01/arm-b-shapeforge/)
