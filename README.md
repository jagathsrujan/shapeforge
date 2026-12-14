# ShapeForge (`shapeforge`)

**Zero-API-quota AI CAD for Onshape — parametric parts, parallel multi-part assemblies, and 1,000+ local design sweeps without burning your Onshape API limit.**

> **New here?** Read this 2-minute overview and honest benchmark summary.  
> **AI Agent or Developer?** Jump straight to the **[Developer & Agent Guide (`docs/DEVELOPER_AND_AGENT_GUIDE.md`)](./docs/DEVELOPER_AND_AGENT_GUIDE.md)** for architecture diagrams, multi-harness installers, CLI commands, FeatureScript quick-refs, and the Batched Browser Operator Playbook.

---

## Why ShapeForge?

- **0 Metered Onshape REST/MCP API Calls:** Native `FeatureScript 3149` + local Node.js validation never touch Onshape's 2,500 calls/year API cap.
- **Self-Checking Parametric Models:** Every part emits a clickable Onshape Feature Dialog, a live **`PASS` / `FAIL` Feature Tree badge** (`setFeatureComputedParameter`), and compact `CADREPORT|v1` / `ASMREPORT|v1` telemetry.
- **True Parallel Multi-Part Assemblies:** Keep each part in its own Feature Studio (`FS_<partId>`) with owned Mate Connectors and native Parasolid `evCollision()` clash checks — edit 1 part later without breaking sibling history.
- **Instant Local Sweeps:** Evaluate **1,800+ design candidates in < 10 ms** locally (`0` LLM tokens, `0` API calls) before ever opening Onshape.

---

## Live Proof: Side-by-Side vs. Local FreeCAD MCP

We ran two controlled, transcript-audited benchmarks comparing **ShapeForge + Onshape** head-to-head against a local **FreeCAD MCP** server on the exact same mechanical specs — including both initial builds and parametric Engineering Change Orders (ECOs).

### 1. Complex 10-Feature Single Part (3DIEST Practice Exercise 01)
OpenCASCADE (FreeCAD) and Parasolid (Onshape) agreed to **`0.00033 mm³` (`8.6 parts per billion`)** — [View live Onshape document](https://cad.onshape.com/documents/8422ce5ff71bc688a7a5d183/w/9fc023c4fe21b454de0c95f6/e/1bb4419efbad27f22bf19467).

![Single Part Benchmark — Reference Drawing vs FreeCAD MCP vs ShapeForge + Onshape](./benchmarks/exercise-01/comparison_rev1.png)

### 2. 5-Part Chained Parallel Assembly (5 Parallel Agents + `evCollision()` + Rev 2 Cascade)
7 separate Feature Studios compiled on the **first shot (`0` errors, `0` API calls)**, all 10 Feature Tree badges show **`PASS`**, `0` clashes, and editing only `base_plate` (`8 → 12 mm`) cascaded all 4 downstream parts up `+4 mm` in **1 browser turn (~26 s)** — [View live Onshape assembly](https://cad.onshape.com/documents/2dffe9d47ffc85bc3a8764a6/w/af8438c7b07174a281eab6d2/e/c87be33eb3d83820b25f653c).

![5-Part Parallel Assembly Benchmark — FreeCAD MCP vs ShapeForge + Onshape](./benchmarks/assembly-01/comparison_assembly.png)

---

## Honest Benchmark Scorecard

Full raw data, exact `transcript.jsonl` token counts, and reproducibility files live in **[`docs/BENCHMARK_FREECAD_MCP_VS_SHAPEFORGE.md`](./docs/BENCHMARK_FREECAD_MCP_VS_SHAPEFORGE.md)**.

| Benchmark | Metric | Local FreeCAD MCP | ShapeForge + Onshape (Browser Mode) | ShapeForge (`assisted_manual` default) |
| --- | --- | --- | --- | --- |
| **Single Part (Ex. 01)** | Cold Build (Rev 1) | **`9m 21s`** | `17m 58s` net (`20m 30s` active) | `~10–11m` + manual paste |
| **Single Part (Ex. 01)** | 5-Param ECO (Rev 2) | **`2m 46s`** net (`4m 18s` raw) | `3m 38s` (**-37%** frontier output tokens) | **`< 15 s`** in Feature Dialog |
| **Single Part (Ex. 01)** | Volume Accuracy | `38,284.2112 mm³` | `38,284.2115 mm³` (**Δ 8.6 ppb**) | Identical (Parasolid) |
| **5-Part Assembly** | 5-Way Parallel Part Authoring | `4m 18s` (`258 s`, `2.89×` speedup) | **`2m 54s` (`174 s`, `4.67×` speedup)** | **`2m 54s` (`174 s`)** |
| **5-Part Assembly** | Frontier Engineer Effort (6 agents) | `57` turns / `513k` fresh+out | **`51` turns (`-11%`)** / `536k` fresh+out | **`51` turns** / `536k` fresh+out |
| **5-Part Assembly** | Total End-to-End Time (Rev 1 + 2) | **`9m 30s` (`570 s`)** | `25m 11s` *(incl. `17.6m` typing 7 FS tabs)* | **`7m 34s` (`454 s`)** + manual paste |
| **5-Part Assembly** | Rev 2 Cascade ECO (1 Part Edited) | `21 s` script (`3.6 s` OCCT) | **`1` browser turn (`~26–38 s`)**, `0` FS edits | **`< 10 s`** in Feature Dialog |
| **Both Benchmarks** | Onshape REST/MCP API Calls | N/A (local, free) | **`0`** | **`0`** |

### Which Tool Should You Choose?

| Choose **ShapeForge + Onshape** if you... | Choose **Local FreeCAD MCP** instead if you... |
| --- | --- |
| Already work in **Onshape** (teams, robotics, startups, education) and want **0 REST/MCP API quota burn** | Already have **FreeCAD installed locally** and want the **fastest (~2×) cold single-part build** |
| Want **cloud Parasolid**, shareable browser links, and **clickable Feature Dialogs + `PASS/FAIL` tree badges** | Work on **private / proprietary IP** or **offline / air-gapped** machines (Onshape Free docs are public) |
| Build **parallel multi-part assemblies** or run **1,000+ local design sweeps** on low-compute laptops/VMs | Need **instant direct `.FCStd` / `.STEP` / `.STL` disk exports** and local FEM with zero browser overhead |

> **Speed tip:** In ShapeForge, **`assisted_manual`** (the ToS-safe default) skips browser UI typing completely — cutting the 5-part parallel assembly agent time to **`7m 34s`**, faster than local FreeCAD MCP.

---

## 30-Second Quickstart

**Requirements:** Node.js ≥ 18 (zero external npm dependencies).

```bash
git clone https://github.com/jagathsrujan/shapeforge.git
cd shapeforge
npm test                     # 22/22 automated tests
node src/cli.mjs benchmark   # Local 1,200-candidate sweep & token-reduction check
npm run preview              # Launch the offline CAD preview & validator studio
```

<details>
<summary><strong>Copy-Paste Setup Prompt for Your AI Coding Agent (Antigravity, Claude Code, Codex, Cursor, Gemini CLI)</strong></summary>

```text
Clone https://github.com/jagathsrujan/shapeforge.git, cd shapeforge, run `node src/cli.mjs discover --json`, and inspect which models and browser capabilities are available in this harness. Ask me which AI lab(s) I prefer and whether I want `assisted_manual` (default, ToS-safe) or `supervised_browser_operator` mode (explain Onshape Terms of Use Section 4 and Free-plan notices). Search the live web for current API pricing (input/cached/output per 1M tokens) and visual/browser performance benchmarks for the available models in my chosen lab(s), save a candidates JSON matching `examples/operator-candidates.sample.json`, and run `node scripts/install.mjs --non-interactive --harness <detected> --mode <mode> --lab <lab> --candidates <file.json> --engineer-model user_choice --target .` so the best cost-per-performance Execution Layer model is selected while the CAD Engineer model stays user-configurable with zero conflicts. Then run `npm test`, `node src/cli.mjs benchmark`, initialize `./CAD-Project`, run `examples/sweep-config.json`, show me the cost-per-performance table, and walk me through testing `./CAD-Project/model.fs` in Onshape.
```

</details>

---

## Important Onshape Notices
- **Terms of Use (Section 4):** Onshape restricts unauthorized automated browser access. ShapeForge **defaults to `assisted_manual`** (you paste & commit `model.fs` yourself). Use `supervised_browser_operator` only in explicitly user-supervised or authorized sessions.
- **Free Plan Scope:** Onshape Free accounts are non-commercial only with public documents.

---

## Next Steps
- **Read the full benchmark analysis:** [`docs/BENCHMARK_FREECAD_MCP_VS_SHAPEFORGE.md`](./docs/BENCHMARK_FREECAD_MCP_VS_SHAPEFORGE.md)
- **Developer & AI Agent Manual (CLI, Architecture, Harnesses, Operator Playbook, FeatureScript Quick-Ref):** [`docs/DEVELOPER_AND_AGENT_GUIDE.md`](./docs/DEVELOPER_AND_AGENT_GUIDE.md)
- **Live Onshape Verification Logs:** [`docs/LIVE_VERIFICATION.md`](./docs/LIVE_VERIFICATION.md)

## License
MIT © 2026 Jagath Srujan and contributors
