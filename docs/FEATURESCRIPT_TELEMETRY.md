# FeatureScript Telemetry & `setFeatureComputedParameter()` Specification

Rather than clicking Onshape's interactive Measure tool or guessing dimensions from screenshots, every FeatureScript produced by `cad-agent-bridge` embeds native geometric evaluation directly inside the custom feature.

## 1. Native Evaluation Primitives Used
- `evVolume(context, { "entities" : solidBodies })` — exact solid volume
- `evBox3d(context, { "topology" : solidBodies, "tight" : true })` — tight bounding box
- `evArea(context, { "entities" : qOwnedByBody(solidBodies, EntityType.FACE) })` — surface area
- `qGeometry(qOwnedByBody(solidBodies, EntityType.FACE), GeometryType.CYLINDER)` — cylindrical hole faces
- `evSurfaceDefinition(context, { "face" : f })` — exact hole radius & axis origin
- `setFeatureComputedParameter(context, id, { "name" : "validationStatus", "value" : "PASS" | "FAIL" })` — displays status right inside the Part Studio Feature Tree via `"Feature Name Template"`
- `reportFeatureInfo` / `reportFeatureWarning` — attaches native info/warning indicators on the feature

> **Onshape Feature Name Template Note:** Onshape evaluates `"Feature Name Template"` when a feature is first inserted (or when its custom name override is cleared to blank). Once active, `#validationStatus` updates dynamically on every regeneration via `setFeatureComputedParameter()`.

## 2. Universal `CADREPORT|v1` Format
Printed to **FeatureScript Notices** on every regeneration:

```text
CADREPORT|v1|<template>|<partId>|<PASS|FAIL>|solids=<n>|box=<X>x<Y>x<Z>|vol=<mm3>|area=<mm2>|holes=<n>|issues=<NONE|CSV>
```

Example:
```text
CADREPORT|v1|mounting-plate|P1-80-50-5-5-8|PASS|solids=1|box=80x50x5|vol=19607.300918301276|area=9457.079632679488|holes=4|issues=NONE
```

## 3. Backward-Compatible Legacy `PLATE|...|END` Format
Supported verbatim by `src/core/telemetry.mjs` and emitted when `emitFullReport` is enabled on the mounting plate template:

```text
PLATE|<partId>|<solids>|<width>|<height>|<thickness>|<volumeMm3>|<holeCount>|<x1>|<y1>|<d1>|<depth1>|...|END
```

When both lines appear in FeatureScript Notices, `parseTelemetry()` automatically merges per-hole coordinates/diameters/depths from `PLATE` with surface area and self-check status from `CADREPORT|v1`.

## 4. Custom Parts (`featurescript/telemetry_harness.fs`)
To add identical self-checking and zero-API validation to **any** custom Onshape feature, call `runGeometrySelfCheck(context, id, spec)` from [`featurescript/telemetry_harness.fs`](../featurescript/telemetry_harness.fs) or initialize a project with `--template custom`.
