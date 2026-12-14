FeatureScript 3149;
import(path : "onshape/std/geometry.fs", version : "3149.0");

const BASE_THICKNESS_BOUNDS = { (millimeter) : [4.0, 8.0, 40.0] } as LengthBoundSpec;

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
    "Feature Type Name" : "ASM01 Base Plate",
    "Feature Name Template" : "ASM01 Base Plate #validationStatus"
}
export const asm01BasePlate = defineFeature(function(context is Context, id is Id, definition is map)
    precondition
    {
        annotation { "Name" : "Base Thickness" }
        isLength(definition.baseThickness, BASE_THICKNESS_BOUNDS);
    }
    {
        const mm = millimeter;
        const mm2 = mm * mm;
        const mm3 = mm * mm * mm;
        const t = definition.baseThickness;
        const partId = "base_plate";

        // 1. Outer plate: X in [0, 120], Y in [0, 80], Z in [0, t] with 4 x R6.00 vertical corner fillets
        fCuboid(context, id + "plate", {
            "corner1" : vector(0 * mm, 0 * mm, 0 * mm),
            "corner2" : vector(120 * mm, 80 * mm, t)
        });
        const plateEdges = qCreatedBy(id + "plate", EntityType.EDGE);
        const plateCornerEdges = qUnion([
            qClosestTo(plateEdges, vector(0 * mm, 0 * mm, t / 2)),
            qClosestTo(plateEdges, vector(120 * mm, 0 * mm, t / 2)),
            qClosestTo(plateEdges, vector(0 * mm, 80 * mm, t / 2)),
            qClosestTo(plateEdges, vector(120 * mm, 80 * mm, t / 2))
        ]);
        opFillet(context, id + "plateFillet", {
            "entities" : plateCornerEdges,
            "radius" : 6 * mm
        });

        // 2. Center weight-relief cutout tool: X in [40, 80], Y in [25, 55], 4 x R5.00 vertical corners
        fCuboid(context, id + "cutout", {
            "corner1" : vector(40 * mm, 25 * mm, -1 * mm),
            "corner2" : vector(80 * mm, 55 * mm, t + 1 * mm)
        });
        const cutoutEdges = qCreatedBy(id + "cutout", EntityType.EDGE);
        const cutoutCornerEdges = qUnion([
            qClosestTo(cutoutEdges, vector(40 * mm, 25 * mm, t / 2)),
            qClosestTo(cutoutEdges, vector(80 * mm, 25 * mm, t / 2)),
            qClosestTo(cutoutEdges, vector(40 * mm, 55 * mm, t / 2)),
            qClosestTo(cutoutEdges, vector(80 * mm, 55 * mm, t / 2))
        ]);
        opFillet(context, id + "cutoutFillet", {
            "entities" : cutoutCornerEdges,
            "radius" : 5 * mm
        });

        var toolQueries = [qCreatedBy(id + "cutout", EntityType.BODY)];

        // 3. 4 x Corner mounting holes: dia 6.00 mm (R3.00) THRU
        const cornerHoles = [
            [8 * mm, 8 * mm],
            [112 * mm, 8 * mm],
            [8 * mm, 72 * mm],
            [112 * mm, 72 * mm]
        ];
        for (var i = 0; i < size(cornerHoles); i += 1)
        {
            const pt = cornerHoles[i];
            const hId = id + ("cornerHole" ~ i);
            fCylinder(context, hId, {
                "bottomCenter" : vector(pt[0], pt[1], -1 * mm),
                "topCenter" : vector(pt[0], pt[1], t + 1 * mm),
                "radius" : 3 * mm
            });
            toolQueries = append(toolQueries, qCreatedBy(hId, EntityType.BODY));
        }

        // 4. 4 x Pillow-block bolt holes: dia 5.00 mm (R2.50) THRU
        const boltHoles = [
            [22 * mm, 20 * mm],
            [22 * mm, 60 * mm],
            [98 * mm, 20 * mm],
            [98 * mm, 60 * mm]
        ];
        for (var j = 0; j < size(boltHoles); j += 1)
        {
            const pt = boltHoles[j];
            const hId = id + ("boltHole" ~ j);
            fCylinder(context, hId, {
                "bottomCenter" : vector(pt[0], pt[1], -1 * mm),
                "topCenter" : vector(pt[0], pt[1], t + 1 * mm),
                "radius" : 2.5 * mm
            });
            toolQueries = append(toolQueries, qCreatedBy(hId, EntityType.BODY));
        }

        // 5. Subtract cutout and all 8 through holes in a single clean boolean operation
        opBoolean(context, id + "subtractCuts", {
            "tools" : qUnion(toolQueries),
            "targets" : qCreatedBy(id + "plate", EntityType.BODY),
            "operationType" : BooleanOperationType.SUBTRACTION
        });

        // 6. Body naming, assembly attributes, and owned mate connectors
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

            registerMC(context, id + "mcLeftMount", partId, "MC_LEFT_MOUNT",
                coordSystem(vector(22 * mm, 40 * mm, t), vector(1, 0, 0), vector(0, 0, 1)), bodyQ);
            registerMC(context, id + "mcRightMount", partId, "MC_RIGHT_MOUNT",
                coordSystem(vector(98 * mm, 40 * mm, t), vector(1, 0, 0), vector(0, 0, 1)), bodyQ);
            registerMC(context, id + "mcOrigin", partId, "MC_ORIGIN",
                coordSystem(vector(0 * mm, 0 * mm, 0 * mm), vector(1, 0, 0), vector(0, 0, 1)), bodyQ);
        }

        // 7. Self-check & CADREPORT|v1 telemetry
        var dx = 0;
        var dy = 0;
        var dz = 0;
        var vol = 0;
        var area = 0;
        var issueList = [];

        if (solids != 1)
        {
            issueList = append(issueList, "SOLID_COUNT=" ~ solids);
        }
        if (solids >= 1)
        {
            const bbox = evBox3d(context, { "topology" : bodyQ, "tight" : true });
            dx = (bbox.maxCorner[0] - bbox.minCorner[0]) / mm;
            dy = (bbox.maxCorner[1] - bbox.minCorner[1]) / mm;
            dz = (bbox.maxCorner[2] - bbox.minCorner[2]) / mm;
            vol = evVolume(context, { "entities" : bodyQ }) / mm3;
            area = evArea(context, { "entities" : qOwnedByBody(bodyQ, EntityType.FACE) }) / mm2;

            const expectedDz = t / mm;
            if (abs(dx - 120) > 0.1 || abs(dy - 80) > 0.1 || abs(dz - expectedDz) > 0.1 ||
                abs(bbox.minCorner[0] / mm) > 0.1 || abs(bbox.minCorner[1] / mm) > 0.1 || abs(bbox.minCorner[2] / mm) > 0.1)
            {
                issueList = append(issueList, "BBOX_MISMATCH");
            }
            const expectedVol = (8356 - 50 * PI) * expectedDz;
            if (abs(vol - expectedVol) > 5.0)
            {
                issueList = append(issueList, "VOL_MISMATCH");
            }
        }

        const status = (size(issueList) == 0) ? "PASS" : "FAIL";
        var issues = "NONE";
        if (size(issueList) > 0)
        {
            issues = issueList[0];
            for (var k = 1; k < size(issueList); k += 1)
            {
                issues = issues ~ "," ~ issueList[k];
            }
        }

        setFeatureComputedParameter(context, id, {
            "name" : "validationStatus",
            "value" : status
        });
        println("CADREPORT|v1|assembly-part|base_plate|" ~ status ~ "|solids=" ~ solids ~ "|box=" ~ dx ~ "x" ~ dy ~ "x" ~ dz ~ "|vol=" ~ vol ~ "|area=" ~ area ~ "|issues=" ~ issues);
    });
