FeatureScript 3149;
import(path : "onshape/std/geometry.fs", version : "3149.0");

/**
 * Reusable Onshape FeatureScript Self-Check & Telemetry Library
 * Part of shapeforge (MIT License)
 *
 * Import or copy `runGeometrySelfCheck` into any custom Feature Studio to get:
 *  - Native Onshape evVolume, evBox3d, evArea, and cylindrical hole inspection
 *  - Feature Tree PASS/FAIL badge via setFeatureComputedParameter()
 *  - Blue info / yellow warning notices via reportFeatureInfo / reportFeatureWarning
 *  - Compact `CADREPORT|v1|...` output line for zero-API local validation
 */
export function runGeometrySelfCheck(context is Context, id is Id, spec is map) returns map
{
    const mm = millimeter;
    const mm2 = millimeter * millimeter;
    const mm3 = millimeter * millimeter * millimeter;

    const templateName = spec.template != undefined ? spec.template : "custom";
    const partId = spec.partId != undefined ? spec.partId : "PART-001";
    const tol = spec.toleranceMm != undefined ? spec.toleranceMm : 0.05;
    const volTolPct = spec.volumeTolerancePct != undefined ? spec.volumeTolerancePct : 0.5;
    const statusParamName = spec.statusParamName != undefined ? spec.statusParamName : "validationStatus";

    const targetBodies = spec.bodies != undefined
        ? spec.bodies
        : qBodyType(qCreatedBy(id, EntityType.BODY), BodyType.SOLID);

    const solidCount = size(evaluateQuery(context, targetBodies));
    var measX = 0;
    var measY = 0;
    var measZ = 0;
    var measVol = 0;
    var measArea = 0;
    var holeCount = 0;
    var issues = [];

    if (solidCount == 0)
    {
        issues = append(issues, "NO_SOLID_BODIES");
    }
    else
    {
        const bbox = evBox3d(context, {
            "topology" : targetBodies,
            "tight" : true
        });
        measX = (bbox.maxCorner[0] - bbox.minCorner[0]) / mm;
        measY = (bbox.maxCorner[1] - bbox.minCorner[1]) / mm;
        measZ = (bbox.maxCorner[2] - bbox.minCorner[2]) / mm;
        measVol = evVolume(context, { "entities" : targetBodies }) / mm3;
        measArea = evArea(context, { "entities" : qOwnedByBody(targetBodies, EntityType.FACE) }) / mm2;
        holeCount = size(evaluateQuery(context, qGeometry(qOwnedByBody(targetBodies, EntityType.FACE), GeometryType.CYLINDER)));
    }

    if (spec.expectedSolids != undefined && solidCount != spec.expectedSolids)
        issues = append(issues, "SOLIDS_" ~ solidCount);

    if (spec.expectedBoxMm != undefined)
    {
        if (abs(measX - spec.expectedBoxMm[0]) > tol) issues = append(issues, "BOX_X_MISMATCH");
        if (abs(measY - spec.expectedBoxMm[1]) > tol) issues = append(issues, "BOX_Y_MISMATCH");
        if (abs(measZ - spec.expectedBoxMm[2]) > tol) issues = append(issues, "BOX_Z_MISMATCH");
    }

    if (spec.expectedVolumeMm3 != undefined)
    {
        const volTol = max(spec.expectedVolumeMm3 * (volTolPct / 100), 0.1);
        if (abs(measVol - spec.expectedVolumeMm3) > volTol)
            issues = append(issues, "VOLUME_MISMATCH");
    }

    if (spec.expectedHoleCount != undefined && holeCount != spec.expectedHoleCount)
        issues = append(issues, "HOLE_COUNT_" ~ holeCount);

    const passed = size(issues) == 0;
    const statusLabel = passed ? "PASS" : "FAIL";

    setFeatureComputedParameter(context, id, {
        "name" : statusParamName,
        "value" : statusLabel
    });

    const issueStr = passed ? "NONE" : joinTelemetryStrings(issues, ",");

    if (passed)
    {
        reportFeatureInfo(context, id, "Self-check PASS: " ~ roundToPrecision(measX, 2) ~ "x" ~
            roundToPrecision(measY, 2) ~ "x" ~ roundToPrecision(measZ, 2) ~ " mm, vol " ~
            roundToPrecision(measVol, 2) ~ " mm^3");
    }
    else
    {
        reportFeatureWarning(context, id, "Self-check FAIL: " ~ issueStr);
    }

    const reportLine = "CADREPORT|v1|" ~ templateName ~ "|" ~ partId ~ "|" ~ statusLabel ~
        "|solids=" ~ solidCount ~
        "|box=" ~ measX ~ "x" ~ measY ~ "x" ~ measZ ~
        "|vol=" ~ measVol ~
        "|area=" ~ measArea ~
        "|holes=" ~ holeCount ~
        "|issues=" ~ issueStr;
    println(reportLine);

    return {
        "passed" : passed,
        "status" : statusLabel,
        "solids" : solidCount,
        "boxMm" : [measX, measY, measZ],
        "volumeMm3" : measVol,
        "areaMm2" : measArea,
        "holeCount" : holeCount,
        "issues" : issues,
        "reportLine" : reportLine
    };
}

function joinTelemetryStrings(items is array, sep is string) returns string
{
    var out = "";
    for (var i = 0; i < size(items); i += 1)
    {
        if (i > 0) out = out ~ sep;
        out = out ~ items[i];
    }
    return out;
}

/**
 * Helper to register a part's name, persistent `shapeForgePart` attribute, and
 * owned Mate Connectors (`shapeForgeMC` + `shapeForgeMCOwner`) so custom parts plug
 * directly into `Assembly Mate (Self-Check)` without breaking feature history.
 */
export function registerPartAndConnector(context is Context, mcId is Id, partId is string, mcName is string, cSys is CoordSystem, ownerBody is Query)
{
    setProperty(context, {
        "entities" : ownerBody,
        "propertyType" : PropertyType.NAME,
        "value" : partId
    });
    setAttribute(context, {
        "entities" : ownerBody,
        "name" : "shapeForgePart",
        "attribute" : partId
    });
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

