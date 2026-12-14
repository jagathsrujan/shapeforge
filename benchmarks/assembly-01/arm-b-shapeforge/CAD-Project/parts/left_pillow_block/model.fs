FeatureScript 3149;
import(path : "onshape/std/geometry.fs", version : "3149.0");

annotation {
    "Feature Type Name" : "ASM01 Left Pillow Block",
    "Feature Name Template" : "ASM01 Left Pillow Block #validationStatus"
}
export const asm01LeftPillowBlock = defineFeature(function(context is Context, id is Id, definition is map)
    precondition
    {
    }
    {
        const mm = millimeter;
        const mm2 = mm * mm;
        const mm3 = mm * mm * mm;
        const partId = "left_pillow_block";

        // 1. Base Foot Flange: X in [-12, +12], Y in [-28, +28], Z in [0, 10], 4x R4.00 vertical corner fillets
        fCuboid(context, id + "foot", {
            "corner1" : vector(-12, -28, 0) * mm,
            "corner2" : vector(12, 28, 10) * mm
        });

        const footEdges = qCreatedBy(id + "foot", EntityType.EDGE);
        opFillet(context, id + "footFillet", {
            "entities" : qUnion([
                qClosestTo(footEdges, vector(-12, -28, 5) * mm),
                qClosestTo(footEdges, vector(12, -28, 5) * mm),
                qClosestTo(footEdges, vector(-12, 28, 5) * mm),
                qClosestTo(footEdges, vector(12, 28, 5) * mm)
            ]),
            "radius" : 4 * mm
        });

        // 2. Upright Tower: X in [-12, +12], Y in [-18, +18], Z in [0, 34]
        fCuboid(context, id + "upright", {
            "corner1" : vector(-12, -18, 0) * mm,
            "corner2" : vector(12, 18, 34) * mm
        });

        // 3. Arch Cylinder along X: X in [-12, +12], R18.00 centered at (Y = 0, Z = 34), crest at Z = 52
        fCylinder(context, id + "arch", {
            "bottomCenter" : vector(-12, 0, 34) * mm,
            "topCenter" : vector(12, 0, 34) * mm,
            "radius" : 18 * mm
        });

        // 4. Unite Foot + Upright + Arch into 1 solid body
        const positiveTools = qUnion([
            qCreatedBy(id + "foot", EntityType.BODY),
            qCreatedBy(id + "upright", EntityType.BODY),
            qCreatedBy(id + "arch", EntityType.BODY)
        ]);
        opBoolean(context, id + "uniteBody", {
            "tools" : positiveTools,
            "operationType" : BooleanOperationType.UNION
        });

        // 5. Subtract all holes in ONE opBoolean SUBTRACTION
        // 5a. 2x Foot mounting holes: Dia 5.00 THRU (R2.50, Z in [-1, 11]) at (0, -20) and (0, +20)
        fCylinder(context, id + "holeMountNeg", {
            "bottomCenter" : vector(0, -20, -1) * mm,
            "topCenter" : vector(0, -20, 11) * mm,
            "radius" : 2.5 * mm
        });
        fCylinder(context, id + "holeMountPos", {
            "bottomCenter" : vector(0, 20, -1) * mm,
            "topCenter" : vector(0, 20, 11) * mm,
            "radius" : 2.5 * mm
        });

        // 5b. Bearing bore: Dia 16.00 THRU (R8.00) along X (X in [-14, +14]) centered at (Y = 0, Z = 34)
        fCylinder(context, id + "holeBore", {
            "bottomCenter" : vector(-14, 0, 34) * mm,
            "topCenter" : vector(14, 0, 34) * mm,
            "radius" : 8 * mm
        });

        // 5c. Top oil port: Dia 4.00 (R2.00) vertical at (0, 0) from Z = 38 to Z = 55
        fCylinder(context, id + "holeOilPort", {
            "bottomCenter" : vector(0, 0, 38) * mm,
            "topCenter" : vector(0, 0, 55) * mm,
            "radius" : 2 * mm
        });

        opBoolean(context, id + "subtractHoles", {
            "targets" : qBodyType(positiveTools, BodyType.SOLID),
            "tools" : qUnion([
                qCreatedBy(id + "holeMountNeg", EntityType.BODY),
                qCreatedBy(id + "holeMountPos", EntityType.BODY),
                qCreatedBy(id + "holeBore", EntityType.BODY),
                qCreatedBy(id + "holeOilPort", EntityType.BODY)
            ]),
            "operationType" : BooleanOperationType.SUBTRACTION
        });

        // 6. Body naming, assembly attributes, and owned Mate Connectors
        const bodyQ = qBodyType(qCreatedBy(id, EntityType.BODY), BodyType.SOLID);
        const solids = size(evaluateQuery(context, bodyQ));

        if (solids == 1)
        {
            setProperty(context, {
                "entities" : bodyQ,
                "propertyType" : PropertyType.NAME,
                "value" : partId
            });
            setAttribute(context, {
                "entities" : bodyQ,
                "name" : "shapeForgePart",
                "attribute" : partId
            });

            // Onshape coordSystem(origin, xAxis, zAxis)
            registerMC(
                context,
                id + "mcBaseBottom",
                partId,
                "MC_BASE_BOTTOM",
                coordSystem(vector(0, 0, 0) * mm, vector(1, 0, 0), vector(0, 0, -1)),
                bodyQ
            );
            registerMC(
                context,
                id + "mcBoreCenter",
                partId,
                "MC_BORE_CENTER",
                coordSystem(vector(0, 0, 34) * mm, vector(0, 0, 1), vector(1, 0, 0)),
                bodyQ
            );
        }

        // 7. Self-check & CADREPORT|v1 telemetry
        var dx = 0;
        var dy = 0;
        var dz = 0;
        var vol = 0;
        var area = 0;
        if (solids > 0)
        {
            const bbox = evBox3d(context, { "topology" : bodyQ, "tight" : true });
            dx = (bbox.maxCorner[0] - bbox.minCorner[0]) / mm;
            dy = (bbox.maxCorner[1] - bbox.minCorner[1]) / mm;
            dz = (bbox.maxCorner[2] - bbox.minCorner[2]) / mm;
            vol = evVolume(context, { "entities" : bodyQ }) / mm3;
            area = evArea(context, { "entities" : qOwnedByBody(bodyQ, EntityType.FACE) }) / mm2;
        }

        var issues = "";
        if (solids != 1)
        {
            issues = "SOLID_COUNT";
        }
        if (abs(dx - 24) > 0.1 || abs(dy - 56) > 0.1 || abs(dz - 52) > 0.1)
        {
            issues = (issues == "") ? "BBOX_MISMATCH" : (issues ~ ",BBOX_MISMATCH");
        }
        if (issues == "")
        {
            issues = "NONE";
        }
        const status = (issues == "NONE") ? "PASS" : "FAIL";

        setFeatureComputedParameter(context, id, {
            "name" : "validationStatus",
            "value" : status
        });
        println("CADREPORT|v1|assembly-part|left_pillow_block|" ~ status ~
            "|solids=" ~ solids ~ "|box=" ~ dx ~ "x" ~ dy ~ "x" ~ dz ~
            "|vol=" ~ vol ~ "|area=" ~ area ~ "|issues=" ~ issues);
    });

function registerMC(context is Context, mcId is Id, partId is string, mcName is string, cSys is CoordSystem, ownerBody is Query)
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
