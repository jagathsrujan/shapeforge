# FeatureScript 3149 Quick-Reference Card (Agent 1 CAD Engineer)

Read **this single page** instead of scanning multiple templates before writing custom FeatureScript.

## 1. Mandatory Header & Imports (Current Live Onshape Stdlib)
```featurescript
FeatureScript 3149;
import(path : "onshape/std/geometry.fs", version : "3149.0");
```
> Do **not** use outdated versions (e.g. `2596.0`) — Onshape compiles against `3149.0` cleanly with 0 warnings.

## 2. Precondition Rules (Zero-Compile-Error Checklist)
- **ALWAYS define `LengthBoundSpec` / `IntegerBoundSpec` / `AngleBoundSpec` as static top-level `const` variables** — inline map literals inside `isLength(...)` fail compilation!
  ```featurescript
  const MY_LEN_BOUNDS = { (millimeter) : [1.0, 20.0, 500.0] } as LengthBoundSpec;
  const MY_INT_BOUNDS = { (unitless) : [1, 5, 100] } as IntegerBoundSpec;
  ```
- **Reserved keyword trap:** Never name a precondition field `definition.type` (use `definition.mateType` / `definition.partKind`).
- **Transforms:** Use `transform(vector(x, y, z))` or `toWorld(cSys) * fromWorld(movingCSys)` — do **not** call nonexistent `translation()`.

## 3. Core Modeling Primitives (Watertight B-Rep)
- **Sketch + Extrude:**
  ```featurescript
  const sk = newSketchOnPlane(context, id + "sk", { "sketchPlane" : plane(vector(0, 0, 0) * mm, vector(0, 0, 1), vector(1, 0, 0)) });
  skRectangle(sk, "rect", { "firstCorner" : vector(0, 0) * mm, "secondCorner" : vector(w, d) * mm });
  skSolve(sk);
  opExtrude(context, id + "ext", {
      "entities" : qSketchRegion(id + "sk"),
      "direction" : vector(0, 0, 1),
      "endBound" : BoundingType.BLIND,
      "endDepth" : h
  });
  opDeleteBodies(context, id + "delSk", { "entities" : qCreatedBy(id + "sk", EntityType.BODY) });
  ```
- **Cylinders / Holes:** `fCylinder(context, id + "cyl", { "topCenter" : p2, "bottomCenter" : p1, "radius" : r });`
- **Cuboids:** `fCuboid(context, id + "box", { "corner1" : p1, "corner2" : p2 });`
- **Booleans:** `opBoolean(context, id + "union", { "tools" : qUnion([...]), "operationType" : BooleanOperationType.UNION });` and `BooleanOperationType.SUBTRACTION` with `"targets"` + `"tools"`.
- **Fillets:** `opFillet(context, id + "fillet", { "entities" : edgeQuery, "radius" : r });`
- **Always delete temporary sketch/construction bodies** before running `evBox3d`/`evVolume` and before returning!

## 4. Owned Mate Connectors & Assembly Registration (Mandatory for Multi-Part Assemblies)
Every assembly part Feature Studio **must** name its body, tag `shapeForgePart`, and attach named `opMateConnector`s with `shapeForgeMC` + `shapeForgeMCOwner` so `Assembly Mate (Self-Check)` moves body + connectors atomically:
```featurescript
function registerMC(context is Context, mcId is Id, partId is string, mcName is string, cSys is CoordSystem, ownerBody is Query)
{
    opMateConnector(context, mcId, { "coordSystem" : cSys, "owner" : ownerBody });
    const mcBody = qCreatedBy(mcId, EntityType.BODY);
    setAttribute(context, { "entities" : mcBody, "name" : "shapeForgeMC", "attribute" : partId ~ ":" ~ mcName });
    setAttribute(context, { "entities" : mcBody, "name" : "shapeForgeMCOwner", "attribute" : partId });
}
```
And on the solid body itself:
```featurescript
setProperty(context, { "entities" : partBody, "propertyType" : PropertyType.NAME, "value" : partId });
setAttribute(context, { "entities" : partBody, "name" : "shapeForgePart", "attribute" : partId });
```

## 5. Native Tree Badge & Zero-API `CADREPORT|v1` Telemetry
```featurescript
const mm = millimeter;
const mm2 = mm * mm;
const mm3 = mm * mm * mm;
const bodyQ = qBodyType(qCreatedBy(id, EntityType.BODY), BodyType.SOLID);
const solids = size(evaluateQuery(context, bodyQ));
const bbox = evBox3d(context, { "topology" : bodyQ, "tight" : true });
const dx = (bbox.maxCorner[0] - bbox.minCorner[0]) / mm;
const dy = (bbox.maxCorner[1] - bbox.minCorner[1]) / mm;
const dz = (bbox.maxCorner[2] - bbox.minCorner[2]) / mm;
const vol = evVolume(context, { "entities" : bodyQ }) / mm3;
const area = evArea(context, { "entities" : qOwnedByBody(bodyQ, EntityType.FACE) }) / mm2;
const status = (solids == 1) ? "PASS" : "FAIL";

setFeatureComputedParameter(context, id, { "name" : "validationStatus", "value" : status });
println("CADREPORT|v1|custom|" ~ partId ~ "|" ~ status ~
    "|solids=" ~ solids ~ "|box=" ~ dx ~ "x" ~ dy ~ "x" ~ dz ~
    "|vol=" ~ vol ~ "|area=" ~ area ~ "|issues=" ~ (status == "PASS" ? "NONE" : "SOLID_COUNT"));
```
And include `"Feature Name Template" : "<Part Label> #validationStatus"` in the `defineFeature` annotation so `PASS` / `FAIL` renders directly in Onshape's Feature Tree!
