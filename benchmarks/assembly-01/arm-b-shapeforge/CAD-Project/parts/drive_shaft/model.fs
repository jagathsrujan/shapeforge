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
    "Feature Type Name" : "ASM01 Drive Shaft",
    "Feature Name Template" : "ASM01 Drive Shaft #validationStatus"
}
export const asm01DriveShaft = defineFeature(function(context is Context, id is Id, definition is map)
    precondition
    {
    }
    {
        const mm = millimeter;
        const mm2 = mm * mm;
        const mm3 = mm * mm * mm;
        const partId = "drive_shaft";

        // 1. Stepped cylindrical shaft half-profile in XZ plane (sketch (x, y) -> 3D (X=x, Y=0, Z=y))
        //    Left journal:  Z in [-18, +12], R8 (Ø16) with 1x45° chamfer at Z=-18
        //    Shoulder:      Z in [+12, +64], R11 (Ø22)
        //    Right journal: Z in [+64, +98], R8 (Ø16) with 1x45° chamfer at Z=+98
        const sk = newSketchOnPlane(context, id + "sk", {
            "sketchPlane" : plane(vector(0, 0, 0) * mm, vector(0, -1, 0), vector(1, 0, 0))
        });

        const profilePts = [
            vector(0, -18) * mm,
            vector(7, -18) * mm,
            vector(8, -17) * mm,
            vector(8, 12) * mm,
            vector(11, 12) * mm,
            vector(11, 64) * mm,
            vector(8, 64) * mm,
            vector(8, 97) * mm,
            vector(7, 98) * mm,
            vector(0, 98) * mm,
            vector(0, -18) * mm
        ];

        for (var i = 0; i < size(profilePts) - 1; i += 1)
        {
            skLineSegment(sk, "seg" ~ i, {
                "start" : profilePts[i],
                "end" : profilePts[i + 1]
            });
        }
        skSolve(sk);

        opRevolve(context, id + "revolve", {
            "entities" : qSketchRegion(id + "sk"),
            "axis" : line(vector(0, 0, 0) * mm, vector(0, 0, 1)),
            "angleForward" : 360 * degree
        });

        opDeleteBodies(context, id + "delSk", {
            "entities" : qCreatedBy(id + "sk", EntityType.BODY)
        });

        // 2. Axial keyway slot on central shoulder: Y in [-2, +2], X in [+9, +13], Z in [+22, +54]
        fCuboid(context, id + "keywayCut", {
            "corner1" : vector(9, -2, 22) * mm,
            "corner2" : vector(13, 2, 54) * mm
        });

        // 3. Cross-pin hole: Ø4.00 THRU (R2.00) along X centered at (Y=0, Z=38)
        fCylinder(context, id + "crossPinCut", {
            "bottomCenter" : vector(-13, 0, 38) * mm,
            "topCenter" : vector(13, 0, 38) * mm,
            "radius" : 2 * mm
        });

        // 4. Single boolean subtraction for watertight solid
        opBoolean(context, id + "subtractFeatures", {
            "targets" : qCreatedBy(id + "revolve", EntityType.BODY),
            "tools" : qUnion([
                qCreatedBy(id + "keywayCut", EntityType.BODY),
                qCreatedBy(id + "crossPinCut", EntityType.BODY)
            ]),
            "operationType" : BooleanOperationType.SUBTRACTION
        });

        // 5. Name body, tag assembly attributes, and register owned mate connectors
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

            registerMC(context, id + "mcLeftJournal", partId, "MC_LEFT_JOURNAL",
                coordSystem(vector(0, 0, 0) * mm, vector(1, 0, 0), vector(0, 0, 1)), bodyQ);
            registerMC(context, id + "mcHubMount", partId, "MC_HUB_MOUNT",
                coordSystem(vector(0, 0, 38) * mm, vector(1, 0, 0), vector(0, 0, 1)), bodyQ);
        }

        // 6. Self-check & CADREPORT telemetry
        var dx = 0;
        var dy = 0;
        var dz = 0;
        var vol = 0;
        var area = 0;
        var issueList = [];

        if (solids != 1)
        {
            issueList = append(issueList, "SOLID_COUNT");
        }

        if (solids > 0)
        {
            const bbox = evBox3d(context, { "topology" : bodyQ, "tight" : true });
            dx = (bbox.maxCorner[0] - bbox.minCorner[0]) / mm;
            dy = (bbox.maxCorner[1] - bbox.minCorner[1]) / mm;
            dz = (bbox.maxCorner[2] - bbox.minCorner[2]) / mm;
            vol = evVolume(context, { "entities" : bodyQ }) / mm3;
            area = evArea(context, { "entities" : qOwnedByBody(bodyQ, EntityType.FACE) }) / mm2;

            if (abs(dx - 22.0) > 0.1 || abs(dy - 22.0) > 0.1 || abs(dz - 116.0) > 0.1)
            {
                issueList = append(issueList, "BBOX_MISMATCH");
            }
        }

        const status = (size(issueList) == 0) ? "PASS" : "FAIL";
        var issues = "NONE";
        if (size(issueList) > 0)
        {
            issues = issueList[0];
            for (var j = 1; j < size(issueList); j += 1)
            {
                issues = issues ~ "," ~ issueList[j];
            }
        }

        setFeatureComputedParameter(context, id, {
            "name" : "validationStatus",
            "value" : status
        });
        println("CADREPORT|v1|assembly-part|drive_shaft|" ~ status ~ "|solids=" ~ solids ~ "|box=" ~ dx ~ "x" ~ dy ~ "x" ~ dz ~ "|vol=" ~ vol ~ "|area=" ~ area ~ "|issues=" ~ issues);
    });
