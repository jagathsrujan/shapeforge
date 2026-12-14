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
    "Feature Type Name" : "ASM01 Hub Collar",
    "Feature Name Template" : "ASM01 Hub Collar #validationStatus"
}
export const asm01HubCollar = defineFeature(function(context is Context, id is Id, definition is map)
    precondition
    {
    }
    {
        const mm = millimeter;
        const mm2 = mm * mm;
        const mm3 = mm * mm * mm;
        const partId = "hub_collar";

        // 1. Sketch closed annular cross-section in XZ plane:
        //    normal = (0, -1, 0), x = (1, 0, 0) => y = cross(normal, x) = (0, 0, +1),
        //    so sketch 2D (r, z) maps directly to 3D (X = r, Y = 0, Z = z).
        const skPlane = plane(vector(0, 0, 0) * mm, vector(0, -1, 0), vector(1, 0, 0));
        const sk = newSketchOnPlane(context, id + "sk", {
            "sketchPlane" : skPlane
        });

        const v0 = vector(11.0, -10.0) * mm;
        const v1 = vector(22.0, -10.0) * mm;
        const v2 = vector(22.0, -3.0) * mm;
        const v3 = vector(19.0, -3.0) * mm;
        const v4 = vector(19.0, 3.0) * mm;
        const v5 = vector(22.0, 3.0) * mm;
        const v6 = vector(22.0, 10.0) * mm;
        const v7 = vector(11.0, 10.0) * mm;

        skLineSegment(sk, "seg0", { "start" : v0, "end" : v1 });
        skLineSegment(sk, "seg1", { "start" : v1, "end" : v2 });
        skLineSegment(sk, "seg2", { "start" : v2, "end" : v3 });
        skLineSegment(sk, "seg3", { "start" : v3, "end" : v4 });
        skLineSegment(sk, "seg4", { "start" : v4, "end" : v5 });
        skLineSegment(sk, "seg5", { "start" : v5, "end" : v6 });
        skLineSegment(sk, "seg6", { "start" : v6, "end" : v7 });
        skLineSegment(sk, "seg7", { "start" : v7, "end" : v0 });

        skSolve(sk);

        // Revolve 360 deg around +Z to create outer rims (OD 44), central groove (OD 38, Z in [-3, +3]),
        // and central through bore (ID 22, Z in [-10, +10]).
        opRevolve(context, id + "revolve", {
            "entities" : qSketchRegion(id + "sk"),
            "axis" : line(vector(0, 0, 0) * mm, vector(0, 0, 1)),
            "angleForward" : 360 * degree
        });

        opDeleteBodies(context, id + "delSk", {
            "entities" : qCreatedBy(id + "sk", EntityType.BODY)
        });

        // 2. Create 4x axial bolt circle holes (dia 4.00 THRU on dia 32.00 PCD at 45, 135, 225, 315 deg)
        //    and 1x radial cross-pin hole (dia 4.00 THRU along X at Y = 0, Z = 0).
        const p = 16.0 * cos(45 * degree);
        const boltCoords = [
            [p, p],
            [-p, p],
            [-p, -p],
            [p, -p]
        ];

        var holeTools = [];
        for (var i = 0; i < size(boltCoords); i += 1)
        {
            const bx = boltCoords[i][0];
            const by = boltCoords[i][1];
            const holeId = id + ("boltHole" ~ i);
            fCylinder(context, holeId, {
                "bottomCenter" : vector(bx, by, -12.0) * mm,
                "topCenter" : vector(bx, by, 12.0) * mm,
                "radius" : 2.0 * mm
            });
            holeTools = append(holeTools, qCreatedBy(holeId, EntityType.BODY));
        }

        fCylinder(context, id + "crossPinHole", {
            "bottomCenter" : vector(-24.0, 0.0, 0.0) * mm,
            "topCenter" : vector(24.0, 0.0, 0.0) * mm,
            "radius" : 2.0 * mm
        });
        holeTools = append(holeTools, qCreatedBy(id + "crossPinHole", EntityType.BODY));

        // 3. Subtract all 5 hole cylinders in a single boolean operation.
        opBoolean(context, id + "subHoles", {
            "tools" : qUnion(holeTools),
            "targets" : qCreatedBy(id + "revolve", EntityType.BODY),
            "operationType" : BooleanOperationType.SUBTRACTION
        });

        // 4. Name body, attach assembly attributes, and register owned mate connector.
        const bodyQ = qBodyType(qCreatedBy(id, EntityType.BODY), BodyType.SOLID);
        const solids = size(evaluateQuery(context, bodyQ));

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

            registerMC(
                context,
                id + "mcBoreCenter",
                partId,
                "MC_BORE_CENTER",
                coordSystem(vector(0, 0, 0) * mm, vector(1, 0, 0), vector(0, 0, 1)),
                bodyQ
            );
        }

        // 5. Self-check & CADREPORT telemetry.
        var dx = 0;
        var dy = 0;
        var dz = 0;
        var vol = 0;
        var area = 0;
        if (solids > 0)
        {
            const bbox = evBox3d(context, {
                "topology" : bodyQ,
                "tight" : true
            });
            dx = (bbox.maxCorner[0] - bbox.minCorner[0]) / mm;
            dy = (bbox.maxCorner[1] - bbox.minCorner[1]) / mm;
            dz = (bbox.maxCorner[2] - bbox.minCorner[2]) / mm;
            vol = evVolume(context, { "entities" : bodyQ }) / mm3;
            area = evArea(context, { "entities" : qOwnedByBody(bodyQ, EntityType.FACE) }) / mm2;
        }

        var issues = "";
        if (solids != 1)
        {
            issues = "SOLID_COUNT=" ~ solids;
        }
        if (abs(dx - 44.0) > 0.1 || abs(dy - 44.0) > 0.1 || abs(dz - 20.0) > 0.1)
        {
            issues = (issues == "") ? "BBOX_MISMATCH" : (issues ~ ",BBOX_MISMATCH");
        }
        const status = (issues == "") ? "PASS" : "FAIL";
        if (issues == "")
        {
            issues = "NONE";
        }

        setFeatureComputedParameter(context, id, {
            "name" : "validationStatus",
            "value" : status
        });
        println("CADREPORT|v1|assembly-part|hub_collar|" ~ status ~ "|solids=" ~ solids ~ "|box=" ~ dx ~ "x" ~ dy ~ "x" ~ dz ~ "|vol=" ~ vol ~ "|area=" ~ area ~ "|issues=" ~ issues);
    });
