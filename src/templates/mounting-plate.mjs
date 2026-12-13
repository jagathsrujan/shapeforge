/**
 * Parametric 4-hole mounting plate template.
 * Preserves exact verified Onshape geometry math (e.g. 80x50x5 mm, four Ø5 mm
 * through-holes at 8 mm inset -> 19,607.300918301276 mm³, 1 solid body) and
 * generates self-checking FeatureScript using setFeatureComputedParameter().
 */

export const DEFAULT_FS_VERSION = 3149;

export const DEFAULT_MOUNTING_PLATE_PARAMS = {
  partId: null,
  widthMm: 80,
  heightMm: 50,
  thicknessMm: 5,
  holeDiameterMm: 5,
  holeInsetMm: 8,
  minEdgeClearanceMm: 1.5,
  minHoleSpacingMm: 2.0,
  toleranceMm: 0.05,
  volumeTolerancePct: 0.5,
  emitFullReport: true,
  emitMateConnectors: true,
  fsVersion: DEFAULT_FS_VERSION
};

export function normalizeMountingPlateParams(raw = {}) {
  const params = {
    ...DEFAULT_MOUNTING_PLATE_PARAMS,
    ...raw
  };
  const numericFields = [
    'widthMm',
    'heightMm',
    'thicknessMm',
    'holeDiameterMm',
    'holeInsetMm',
    'minEdgeClearanceMm',
    'minHoleSpacingMm',
    'toleranceMm',
    'volumeTolerancePct',
    'fsVersion'
  ];
  for (const field of numericFields) {
    params[field] = Number(params[field]);
  }
  params.emitFullReport = Boolean(params.emitFullReport);
  params.emitMateConnectors = params.emitMateConnectors !== false;
  if (!params.partId) {
    params.partId = `P1-${trimNum(params.widthMm)}-${trimNum(params.heightMm)}-${trimNum(params.thicknessMm)}-${trimNum(params.holeDiameterMm)}-${trimNum(params.holeInsetMm)}`;
  }
  return params;
}

function trimNum(n) {
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(3)));
}

export function validateMountingPlateParams(rawParams) {
  const p = normalizeMountingPlateParams(rawParams);
  const errors = [];

  for (const [k, v] of Object.entries({
    widthMm: p.widthMm,
    heightMm: p.heightMm,
    thicknessMm: p.thicknessMm,
    holeDiameterMm: p.holeDiameterMm,
    holeInsetMm: p.holeInsetMm
  })) {
    if (!Number.isFinite(v) || v <= 0) {
      errors.push(`${k} must be a positive finite number (got ${v})`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, params: p, metrics: null };
  }

  const holeRadius = p.holeDiameterMm / 2;
  const edgeClearance = p.holeInsetMm - holeRadius;
  const xCenterSpacing = p.widthMm - 2 * p.holeInsetMm;
  const yCenterSpacing = p.heightMm - 2 * p.holeInsetMm;
  const xHoleWeb = xCenterSpacing - p.holeDiameterMm;
  const yHoleWeb = yCenterSpacing - p.holeDiameterMm;

  if (edgeClearance < p.minEdgeClearanceMm - 1e-9) {
    errors.push(
      `Edge clearance ${edgeClearance.toFixed(3)} mm is below minimum ${p.minEdgeClearanceMm} mm (holeInset ${p.holeInsetMm} mm, holeDiameter ${p.holeDiameterMm} mm)`
    );
  }
  if (xHoleWeb < p.minHoleSpacingMm - 1e-9) {
    errors.push(
      `X hole-to-hole web ${xHoleWeb.toFixed(3)} mm is below minimum ${p.minHoleSpacingMm} mm`
    );
  }
  if (yHoleWeb < p.minHoleSpacingMm - 1e-9) {
    errors.push(
      `Y hole-to-hole web ${yHoleWeb.toFixed(3)} mm is below minimum ${p.minHoleSpacingMm} mm`
    );
  }

  const metrics = computeMountingPlateGeometry(p);
  return {
    valid: errors.length === 0,
    errors,
    params: p,
    metrics
  };
}

export function computeMountingPlateGeometry(rawParams) {
  const p = normalizeMountingPlateParams(rawParams);
  const r = p.holeDiameterMm / 2;
  const grossVolumeMm3 = p.widthMm * p.heightMm * p.thicknessMm;
  const singleHoleVol = Math.PI * r * r * p.thicknessMm;
  const expectedVolumeMm3 = grossVolumeMm3 - 4 * singleHoleVol;

  const topBottomArea = 2 * (p.widthMm * p.heightMm - 4 * Math.PI * r * r);
  const perimeterArea = 2 * (p.widthMm + p.heightMm) * p.thicknessMm;
  const holeWallArea = 4 * (Math.PI * p.holeDiameterMm * p.thicknessMm);
  const expectedSurfaceAreaMm2 = topBottomArea + perimeterArea + holeWallArea;

  const edgeClearanceMm = p.holeInsetMm - r;
  const xWebMm = p.widthMm - 2 * p.holeInsetMm - p.holeDiameterMm;
  const yWebMm = p.heightMm - 2 * p.holeInsetMm - p.holeDiameterMm;

  const holes = [
    { xMm: p.holeInsetMm, yMm: p.holeInsetMm, diameterMm: p.holeDiameterMm, depthMm: p.thicknessMm },
    { xMm: p.widthMm - p.holeInsetMm, yMm: p.holeInsetMm, diameterMm: p.holeDiameterMm, depthMm: p.thicknessMm },
    { xMm: p.holeInsetMm, yMm: p.heightMm - p.holeInsetMm, diameterMm: p.holeDiameterMm, depthMm: p.thicknessMm },
    { xMm: p.widthMm - p.holeInsetMm, yMm: p.heightMm - p.holeInsetMm, diameterMm: p.holeDiameterMm, depthMm: p.thicknessMm }
  ];

  return {
    template: 'mounting-plate',
    partId: p.partId,
    expectedSolids: 1,
    boundingBoxMm: {
      x: p.widthMm,
      y: p.heightMm,
      z: p.thicknessMm
    },
    grossVolumeMm3,
    expectedVolumeMm3,
    expectedSurfaceAreaMm2,
    edgeClearanceMm,
    minClearanceMm: Math.min(edgeClearanceMm, xWebMm, yWebMm),
    holes,
    mateConnectors: [
      { name: 'MC_TOP_CENTER', originMm: [p.widthMm / 2, p.heightMm / 2, p.thicknessMm], normal: [0, 0, 1] },
      { name: 'MC_BOTTOM_CENTER', originMm: [p.widthMm / 2, p.heightMm / 2, 0], normal: [0, 0, -1] },
      { name: 'MC_HOLE_1', originMm: [p.holeInsetMm, p.holeInsetMm, p.thicknessMm], normal: [0, 0, 1] },
      { name: 'MC_HOLE_2', originMm: [p.widthMm - p.holeInsetMm, p.holeInsetMm, p.thicknessMm], normal: [0, 0, 1] },
      { name: 'MC_HOLE_3', originMm: [p.holeInsetMm, p.heightMm - p.holeInsetMm, p.thicknessMm], normal: [0, 0, 1] },
      { name: 'MC_HOLE_4', originMm: [p.widthMm - p.holeInsetMm, p.heightMm - p.holeInsetMm, p.thicknessMm], normal: [0, 0, 1] }
    ]
  };
}

export function generateMountingPlateFeatureScript(rawParams) {
  const check = validateMountingPlateParams(rawParams);
  const p = check.params;
  const m = check.metrics || computeMountingPlateGeometry(p);
  const ver = Math.floor(p.fsVersion || DEFAULT_FS_VERSION);

  return `FeatureScript ${ver};
import(path : "onshape/std/geometry.fs", version : "${ver}.0");

/**
 * Generated by shapeforge (template: mounting-plate, partId: ${p.partId})
 * Zero-API-quota parametric CAD with native geometry self-check &
 * setFeatureComputedParameter() feature-tree status indicator.
 */
const WIDTH_BOUNDS = { (millimeter) : [5, ${p.widthMm}, 2000] } as LengthBoundSpec;
const HEIGHT_BOUNDS = { (millimeter) : [5, ${p.heightMm}, 2000] } as LengthBoundSpec;
const THICKNESS_BOUNDS = { (millimeter) : [0.5, ${p.thicknessMm}, 500] } as LengthBoundSpec;
const HOLE_DIAM_BOUNDS = { (millimeter) : [0.5, ${p.holeDiameterMm}, 500] } as LengthBoundSpec;
const HOLE_INSET_BOUNDS = { (millimeter) : [1, ${p.holeInsetMm}, 1000] } as LengthBoundSpec;
const EDGE_CLEAR_BOUNDS = { (millimeter) : [0.1, ${p.minEdgeClearanceMm}, 100] } as LengthBoundSpec;
const TOL_BOUNDS = { (millimeter) : [0.001, ${p.toleranceMm}, 5] } as LengthBoundSpec;

annotation {
    "Feature Type Name" : "Parametric Mounting Plate (Self-Check)",
    "Feature Name Template" : "Mounting Plate #validationStatus"
}
export const parametricMountingPlate = defineFeature(function(context is Context, id is Id, definition is map)
    precondition
    {
        annotation { "Name" : "Part ID", "Default" : "${p.partId}" }
        definition.partId is string;

        annotation { "Name" : "Width" }
        isLength(definition.width, WIDTH_BOUNDS);

        annotation { "Name" : "Height" }
        isLength(definition.height, HEIGHT_BOUNDS);

        annotation { "Name" : "Thickness" }
        isLength(definition.thickness, THICKNESS_BOUNDS);

        annotation { "Name" : "Hole Diameter" }
        isLength(definition.holeDiameter, HOLE_DIAM_BOUNDS);

        annotation { "Name" : "Hole Inset" }
        isLength(definition.holeInset, HOLE_INSET_BOUNDS);

        annotation { "Name" : "Minimum Edge Clearance" }
        isLength(definition.minEdgeClearance, EDGE_CLEAR_BOUNDS);

        annotation { "Name" : "Tolerance" }
        isLength(definition.tolerance, TOL_BOUNDS);

        annotation { "Name" : "Emit Full Legacy PLATE Report", "Default" : ${p.emitFullReport ? 'true' : 'false'} }
        definition.emitFullReport is boolean;

        annotation { "Name" : "Emit Assembly Mate Connectors", "Default" : ${p.emitMateConnectors ? 'true' : 'false'} }
        definition.emitMateConnectors is boolean;
    }
    {
        const w = definition.width;
        const h = definition.height;
        const t = definition.thickness;
        const d = definition.holeDiameter;
        const inset = definition.holeInset;
        const r = d / 2;
        const tol = definition.tolerance;
        const mm = millimeter;
        const mm2 = millimeter * millimeter;
        const mm3 = millimeter * millimeter * millimeter;

        // 1. Pre-geometry parameter validation
        const edgeClearance = inset - r;
        const xWeb = w - 2 * inset - d;
        const yWeb = h - 2 * inset - d;
        if (edgeClearance < definition.minEdgeClearance || xWeb <= 0 * mm || yWeb <= 0 * mm)
        {
            setFeatureComputedParameter(context, id, {
                "name" : "validationStatus",
                "value" : "FAIL_PARAMS"
            });
            println("CADREPORT|v1|mounting-plate|" ~ definition.partId ~ "|FAIL|issues=INVALID_CLEARANCE");
            throw regenError("Invalid mounting plate geometry: holes violate edge clearance or overlap.");
        }

        // 2. Construct plate cuboid
        fCuboid(context, id + "plateBase", {
            "corner1" : vector(0 * mm, 0 * mm, 0 * mm),
            "corner2" : vector(w, h, t)
        });
        const plateBody = qCreatedBy(id + "plateBase", EntityType.BODY);

        // 3. Construct four through-hole cylinders with overshoot for clean boolean cut
        const holeCenters = [
            vector(inset, inset, 0 * mm),
            vector(w - inset, inset, 0 * mm),
            vector(inset, h - inset, 0 * mm),
            vector(w - inset, h - inset, 0 * mm)
        ];
        const overshoot = 1 * mm;
        var holeQueries = [];
        for (var i = 0; i < size(holeCenters); i += 1)
        {
            const hc = holeCenters[i];
            const holeId = id + ("holeCut" ~ i);
            fCylinder(context, holeId, {
                "bottomCenter" : vector(hc[0], hc[1], -overshoot),
                "topCenter" : vector(hc[0], hc[1], t + overshoot),
                "radius" : r
            });
            holeQueries = append(holeQueries, qCreatedBy(holeId, EntityType.BODY));
        }

        opBoolean(context, id + "subtractHoles", {
            "tools" : qUnion(holeQueries),
            "targets" : plateBody,
            "operationType" : BooleanOperationType.SUBTRACTION
        });

        // 4. Native Onshape geometry evaluation (zero REST API calls)
        const solidBodies = qBodyType(qCreatedBy(id, EntityType.BODY), BodyType.SOLID);
        const solidCount = size(evaluateQuery(context, solidBodies));

        // 4b. Name part, tag with stable shapeForgePart attribute, and emit owned Mate Connectors
        if (solidCount > 0)
        {
            setProperty(context, {
                "entities" : solidBodies,
                "propertyType" : PropertyType.NAME,
                "value" : definition.partId
            });
            setAttribute(context, {
                "entities" : solidBodies,
                "name" : "shapeForgePart",
                "attribute" : definition.partId
            });
            if (definition.emitMateConnectors)
            {
                emitTaggedMateConnector(context, id + "mcTopCenter", definition.partId, "MC_TOP_CENTER",
                    coordSystem(vector(w / 2, h / 2, t), vector(1, 0, 0), vector(0, 0, 1)), solidBodies);
                emitTaggedMateConnector(context, id + "mcBottomCenter", definition.partId, "MC_BOTTOM_CENTER",
                    coordSystem(vector(w / 2, h / 2, 0 * mm), vector(1, 0, 0), vector(0, 0, -1)), solidBodies);
                for (var i = 0; i < size(holeCenters); i += 1)
                {
                    const hc = holeCenters[i];
                    emitTaggedMateConnector(context, id + ("mcHole" ~ (i + 1)), definition.partId, "MC_HOLE_" ~ (i + 1),
                        coordSystem(vector(hc[0], hc[1], t), vector(1, 0, 0), vector(0, 0, 1)), solidBodies);
                }
            }
        }
        const bbox = evBox3d(context, {
            "topology" : solidBodies,
            "tight" : true
        });
        const measW = (bbox.maxCorner[0] - bbox.minCorner[0]) / mm;
        const measH = (bbox.maxCorner[1] - bbox.minCorner[1]) / mm;
        const measT = (bbox.maxCorner[2] - bbox.minCorner[2]) / mm;
        const measVol = evVolume(context, { "entities" : solidBodies }) / mm3;
        const measArea = evArea(context, { "entities" : qOwnedByBody(solidBodies, EntityType.FACE) }) / mm2;

        const cylFaces = evaluateQuery(context, qGeometry(qOwnedByBody(solidBodies, EntityType.FACE), GeometryType.CYLINDER));
        const holeCount = size(cylFaces);

        // 5. Analytical comparison inside Onshape
        const expW = w / mm;
        const expH = h / mm;
        const expT = t / mm;
        const expD = d / mm;
        const expInset = inset / mm;
        const tolVal = tol / mm;
        const expVol = expW * expH * expT - 4 * PI * (expD / 2) * (expD / 2) * expT;
        const volTol = max(expVol * (${p.volumeTolerancePct} / 100), 0.1);

        var issues = [];
        if (solidCount != 1)
            issues = append(issues, "SOLIDS_" ~ solidCount);
        if (abs(measW - expW) > tolVal)
            issues = append(issues, "WIDTH_MISMATCH");
        if (abs(measH - expH) > tolVal)
            issues = append(issues, "HEIGHT_MISMATCH");
        if (abs(measT - expT) > tolVal)
            issues = append(issues, "THICKNESS_MISMATCH");
        if (abs(measVol - expVol) > volTol)
            issues = append(issues, "VOLUME_MISMATCH");
        if (holeCount != 4)
            issues = append(issues, "HOLE_COUNT_" ~ holeCount);

        var holeRecords = [];
        const expectedCoords = [
            [expInset, expInset],
            [expW - expInset, expInset],
            [expInset, expH - expInset],
            [expW - expInset, expH - expInset]
        ];

        for (var i = 0; i < holeCount; i += 1)
        {
            const f = cylFaces[i];
            const surf = evSurfaceDefinition(context, { "face" : f });
            const fBox = evBox3d(context, { "topology" : f, "tight" : true });
            const hx = surf.coordSystem.origin[0] / mm;
            const hy = surf.coordSystem.origin[1] / mm;
            const hd = (2 * surf.radius) / mm;
            const hdepth = (fBox.maxCorner[2] - fBox.minCorner[2]) / mm;
            holeRecords = append(holeRecords, { "x" : hx, "y" : hy, "d" : hd, "depth" : hdepth });

            if (abs(hd - expD) > tolVal)
                issues = append(issues, "HOLE_" ~ (i + 1) ~ "_DIAM");
            if (abs(hdepth - expT) > tolVal)
                issues = append(issues, "HOLE_" ~ (i + 1) ~ "_DEPTH");

            var matched = false;
            for (var j = 0; j < size(expectedCoords); j += 1)
            {
                if (abs(hx - expectedCoords[j][0]) <= tolVal && abs(hy - expectedCoords[j][1]) <= tolVal)
                    matched = true;
            }
            if (!matched)
                issues = append(issues, "HOLE_" ~ (i + 1) ~ "_POS");
        }

        const passed = size(issues) == 0;
        const statusLabel = passed ? "PASS" : "FAIL";

        // 6. Display status directly in the Onshape Feature Tree
        setFeatureComputedParameter(context, id, {
            "name" : "validationStatus",
            "value" : statusLabel
        });

        if (passed)
        {
            reportFeatureInfo(context, id, "Self-check PASS: " ~ roundToPrecision(measW, 2) ~ "x" ~ roundToPrecision(measH, 2) ~ "x" ~ roundToPrecision(measT, 2) ~ " mm, vol " ~ roundToPrecision(measVol, 2) ~ " mm^3, " ~ holeCount ~ " holes.");
        }
        else
        {
            reportFeatureWarning(context, id, "Self-check FAIL: " ~ joinStrings(issues, ", "));
        }

        // 7. Emit compact universal CADREPORT v1 line for local deterministic validator
        const issueStr = passed ? "NONE" : joinStrings(issues, ",");
        println("CADREPORT|v1|mounting-plate|" ~ definition.partId ~ "|" ~ statusLabel ~
            "|solids=" ~ solidCount ~
            "|box=" ~ measW ~ "x" ~ measH ~ "x" ~ measT ~
            "|vol=" ~ measVol ~
            "|area=" ~ measArea ~
            "|holes=" ~ holeCount ~
            "|issues=" ~ issueStr);

        // 8. Optionally emit full legacy PLATE|...|END report
        if (definition.emitFullReport)
        {
            var legacy = "PLATE|" ~ definition.partId ~ "|" ~ solidCount ~ "|" ~
                measW ~ "|" ~ measH ~ "|" ~ measT ~ "|" ~ measVol ~ "|" ~ holeCount;
            for (var i = 0; i < size(holeRecords); i += 1)
            {
                const hr = holeRecords[i];
                legacy = legacy ~ "|" ~ hr.x ~ "|" ~ hr.y ~ "|" ~ hr.d ~ "|" ~ hr.depth;
            }
            legacy = legacy ~ "|END";
            println(legacy);
        }
    });

function emitTaggedMateConnector(context is Context, mcId is Id, partId is string, mcName is string, cSys is CoordSystem, ownerBody is Query)
{
    opMateConnector(context, mcId, {
        "coordSystem" : cSys,
        "owner" : ownerBody
    });
    const mcBody = qCreatedBy(mcId, EntityType.BODY);
    setAttribute(context, {
        "entities" : mcBody,
        "name" : "shapeForgeMC",
        "attribute" : partId ~ ":" ~ mcName
    });
    setAttribute(context, {
        "entities" : mcBody,
        "name" : "shapeForgeMCOwner",
        "attribute" : partId
    });
}

function joinStrings(items is array, sep is string) returns string
{
    var out = "";
    for (var i = 0; i < size(items); i += 1)
    {
        if (i > 0)
            out = out ~ sep;
        out = out ~ items[i];
    }
    return out;
}
`;
}
