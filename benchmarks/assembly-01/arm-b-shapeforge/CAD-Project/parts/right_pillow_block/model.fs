FeatureScript 3149;
import(path : "onshape/std/geometry.fs", version : "3149.0");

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

annotation {
    "Feature Type Name" : "ASM01 Right Pillow Block",
    "Feature Name Template" : "ASM01 Right Pillow Block #validationStatus"
}
export const asm01RightPillowBlock = defineFeature(function(context is Context, id is Id, definition is map)
    precondition
    {
    }
    {
        const partId = "right_pillow_block";
        const mm = millimeter;
        const mm2 = mm * mm;
        const mm3 = mm * mm * mm;

        // 1. Base Foot Flange: X in [-12, +12], Y in [-28, +28], Z in [0, 10] with 4x R4.00 vertical corner fillets
        fCuboid(context, id + "foot", {
            "corner1" : vector(-12, -28, 0) * mm,
            "corner2" : vector(12, 28, 10) * mm
        });

        const footEdges = qCreatedBy(id + "foot", EntityType.EDGE);
        const cornerEdges = qUnion([
            qClosestTo(footEdges, vector(-12, -28, 5) * mm),
            qClosestTo(footEdges, vector(12, -28, 5) * mm),
            qClosestTo(footEdges, vector(-12, 28, 5) * mm),
            qClosestTo(footEdges, vector(12, 28, 5) * mm)
        ]);
        opFillet(context, id + "footFillets", {
            "entities" : cornerEdges,
            "radius" : 4 * mm
        });

        // 2. Upright Tower: X in [-12, +12], Y in [-18, +18], Z in [0, 34]
        fCuboid(context, id + "upright", {
            "corner1" : vector(-12, -18, 0) * mm,
            "corner2" : vector(12, 18, 34) * mm
        });

        // 3. Arch Cylinder along X: X in [-12, +12], R18.00 centered at (Y = 0, Z = 34)
        fCylinder(context, id + "arch", {
            "bottomCenter" : vector(-12, 0, 34) * mm,
            "topCenter" : vector(12, 0, 34) * mm,
            "radius" : 18 * mm
        });

        // 4. Distinct Outboard Retention Boss on +X face: X in [+12, +16] (overlapping from X = +10), Ø26.00 (R13.00)
        fCylinder(context, id + "boss", {
            "bottomCenter" : vector(10, 0, 34) * mm,
            "topCenter" : vector(16, 0, 34) * mm,
            "radius" : 13 * mm
        });

        // 5. Unite foot + upright + arch + outboard boss into one solid
        opBoolean(context, id + "unionBody", {
            "tools" : qUnion([
                qCreatedBy(id + "foot", EntityType.BODY),
                qCreatedBy(id + "upright", EntityType.BODY),
                qCreatedBy(id + "arch", EntityType.BODY),
                qCreatedBy(id + "boss", EntityType.BODY)
            ]),
            "operationType" : BooleanOperationType.UNION
        });

        const blockBodyQ = qBodyType(qUnion([
            qCreatedBy(id + "foot", EntityType.BODY),
            qCreatedBy(id + "upright", EntityType.BODY),
            qCreatedBy(id + "arch", EntityType.BODY),
            qCreatedBy(id + "boss", EntityType.BODY),
            qCreatedBy(id + "unionBody", EntityType.BODY)
        ]), BodyType.SOLID);

        // 6. Hole cutters: 2x foot mounting holes, through bearing bore, top oil port
        fCylinder(context, id + "holeNegY", {
            "bottomCenter" : vector(0, -20, -1) * mm,
            "topCenter" : vector(0, -20, 11) * mm,
            "radius" : 2.5 * mm
        });

        fCylinder(context, id + "holePosY", {
            "bottomCenter" : vector(0, 20, -1) * mm,
            "topCenter" : vector(0, 20, 11) * mm,
            "radius" : 2.5 * mm
        });

        fCylinder(context, id + "bore", {
            "bottomCenter" : vector(-14, 0, 34) * mm,
            "topCenter" : vector(18, 0, 34) * mm,
            "radius" : 8 * mm
        });

        fCylinder(context, id + "oilPort", {
            "bottomCenter" : vector(0, 0, 38) * mm,
            "topCenter" : vector(0, 0, 55) * mm,
            "radius" : 2 * mm
        });

        // 7. Subtract all holes in one boolean subtraction
        opBoolean(context, id + "subtractHoles", {
            "targets" : blockBodyQ,
            "tools" : qUnion([
                qCreatedBy(id + "holeNegY", EntityType.BODY),
                qCreatedBy(id + "holePosY", EntityType.BODY),
                qCreatedBy(id + "bore", EntityType.BODY),
                qCreatedBy(id + "oilPort", EntityType.BODY)
            ]),
            "operationType" : BooleanOperationType.SUBTRACTION
        });

        // 8. Body naming, assembly registration, owned mate connectors, and self-check telemetry
        const bodyQ = qBodyType(qCreatedBy(id, EntityType.BODY), BodyType.SOLID);
        const solids = size(evaluateQuery(context, bodyQ));

        var dx = 0;
        var dy = 0;
        var dz = 0;
        var vol = 0;
        var area = 0;
        var issueList = [];

        if (solids != 1)
        {
            issueList = append(issueList, "SOLID_COUNT_" ~ solids);
        }

        if (solids > 0)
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

            registerMC(context, id + "mcBaseBottom", partId, "MC_BASE_BOTTOM",
                coordSystem(vector(0, 0, 0) * mm, vector(1, 0, 0), vector(0, 0, -1)), bodyQ);
            registerMC(context, id + "mcBoreCenter", partId, "MC_BORE_CENTER",
                coordSystem(vector(0, 0, 34) * mm, vector(0, 0, 1), vector(1, 0, 0)), bodyQ);

            const bbox = evBox3d(context, { "topology" : bodyQ, "tight" : true });
            const minX = bbox.minCorner[0] / mm;
            const maxX = bbox.maxCorner[0] / mm;
            const minY = bbox.minCorner[1] / mm;
            const maxY = bbox.maxCorner[1] / mm;
            const minZ = bbox.minCorner[2] / mm;
            const maxZ = bbox.maxCorner[2] / mm;

            dx = maxX - minX;
            dy = maxY - minY;
            dz = maxZ - minZ;
            vol = evVolume(context, { "entities" : bodyQ }) / mm3;
            area = evArea(context, { "entities" : qOwnedByBody(bodyQ, EntityType.FACE) }) / mm2;

            if (abs(dx - 28) > 0.1 || abs(dy - 56) > 0.1 || abs(dz - 52) > 0.1 ||
                abs(minX + 12) > 0.1 || abs(maxX - 16) > 0.1 ||
                abs(minY + 28) > 0.1 || abs(maxY - 28) > 0.1 ||
                abs(minZ) > 0.1 || abs(maxZ - 52) > 0.1)
            {
                issueList = append(issueList, "BBOX_MISMATCH");
            }
        }
        else
        {
            issueList = append(issueList, "NO_SOLID");
        }

        const status = (size(issueList) == 0) ? "PASS" : "FAIL";
        var issues = "NONE";
        if (size(issueList) > 0)
        {
            issues = issueList[0];
            for (var i = 1; i < size(issueList); i += 1)
            {
                issues = issues ~ ";" ~ issueList[i];
            }
        }

        setFeatureComputedParameter(context, id, {
            "name" : "validationStatus",
            "value" : status
        });
        println("CADREPORT|v1|assembly-part|right_pillow_block|" ~ status ~
            "|solids=" ~ solids ~ "|box=" ~ dx ~ "x" ~ dy ~ "x" ~ dz ~
            "|vol=" ~ vol ~ "|area=" ~ area ~ "|issues=" ~ issues);
    });
