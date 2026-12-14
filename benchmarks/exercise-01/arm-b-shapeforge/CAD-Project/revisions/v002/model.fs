FeatureScript 3149;
import(path : "onshape/std/geometry.fs", version : "3149.0");

/**
 * ShapeForge Benchmark — 3DIEST Academy Practice Exercise 01 (DWG 190-423-001)
 * Fully parametric, self-checking Onshape FeatureScript (zero REST/MCP API calls).
 *
 * Coordinate convention (mm):
 *   Origin (0, 0, 0): Bottom-front-left corner of base plate bounding box
 *   +X: [0, 64] base length
 *   +Y: [0, 50] base depth (symmetry plane Y = 25)
 *   +Z: Bottom-to-top (Z = 0 flat base bottom; nothing protrudes below Z = 0)
 */

// Static top-level LengthBoundSpec constants (required by FeatureScript)
const EX01_BASE_THICK_BOUNDS = { (millimeter) : [1.0, 5.0, 12.0] } as LengthBoundSpec;
const EX01_CYL_OUTER_R_BOUNDS = { (millimeter) : [5.0, 11.0, 25.0] } as LengthBoundSpec;
const EX01_CYL_INNER_R_BOUNDS = { (millimeter) : [2.0, 9.0, 22.0] } as LengthBoundSpec;
const EX01_SLOT_WIDTH_BOUNDS = { (millimeter) : [1.0, 5.0, 18.0] } as LengthBoundSpec;
const EX01_FLANGE_THICK_BOUNDS = { (millimeter) : [1.0, 4.0, 15.0] } as LengthBoundSpec;
const EX01_BASE_LEN_BOUNDS = { (millimeter) : [30.0, 64.0, 200.0] } as LengthBoundSpec;
const EX01_BASE_DEPTH_BOUNDS = { (millimeter) : [20.0, 50.0, 200.0] } as LengthBoundSpec;
const EX01_CYL_HEIGHT_BOUNDS = { (millimeter) : [20.0, 40.0, 150.0] } as LengthBoundSpec;
const EX01_SLOT_DEPTH_BOUNDS = { (millimeter) : [1.0, 8.0, 25.0] } as LengthBoundSpec;
const EX01_FLANGE_SIZE_BOUNDS = { (millimeter) : [16.0, 32.0, 100.0] } as LengthBoundSpec;
const EX01_PIPE_OUTER_R_BOUNDS = { (millimeter) : [4.0, 10.0, 25.0] } as LengthBoundSpec;
const EX01_PIPE_BORE_R_BOUNDS = { (millimeter) : [2.0, 9.0, 22.0] } as LengthBoundSpec;
const EX01_TOL_BOUNDS = { (millimeter) : [0.001, 0.05, 5.0] } as LengthBoundSpec;

annotation {
    "Feature Type Name" : "Exercise 01",
    "Feature Name Template" : "Exercise01 #validationStatus"
}
export const exercise01Part = defineFeature(function(context is Context, id is Id, definition is map)
    precondition
    {
        annotation { "Name" : "Revision Tag", "Default" : "rev1" }
        definition.revisionTag is string;

        annotation { "Name" : "Base Thickness" }
        isLength(definition.baseThicknessMm, EX01_BASE_THICK_BOUNDS);

        annotation { "Name" : "Vertical Cylinder Outer Radius" }
        isLength(definition.cylOuterRadiusMm, EX01_CYL_OUTER_R_BOUNDS);

        annotation { "Name" : "Vertical Cylinder Inner Radius" }
        isLength(definition.cylInnerRadiusMm, EX01_CYL_INNER_R_BOUNDS);

        annotation { "Name" : "Top Slot Width" }
        isLength(definition.slotWidthMm, EX01_SLOT_WIDTH_BOUNDS);

        annotation { "Name" : "Flange Thickness" }
        isLength(definition.flangeThicknessMm, EX01_FLANGE_THICK_BOUNDS);

        annotation { "Name" : "Base Length" }
        isLength(definition.baseLengthMm, EX01_BASE_LEN_BOUNDS);

        annotation { "Name" : "Base Depth" }
        isLength(definition.baseDepthMm, EX01_BASE_DEPTH_BOUNDS);

        annotation { "Name" : "Vertical Cylinder Height" }
        isLength(definition.cylHeightMm, EX01_CYL_HEIGHT_BOUNDS);

        annotation { "Name" : "Top Slot Depth" }
        isLength(definition.slotDepthMm, EX01_SLOT_DEPTH_BOUNDS);

        annotation { "Name" : "Flange Size" }
        isLength(definition.flangeSizeMm, EX01_FLANGE_SIZE_BOUNDS);

        annotation { "Name" : "Branch Pipe Outer Radius" }
        isLength(definition.branchPipeOuterRadiusMm, EX01_PIPE_OUTER_R_BOUNDS);

        annotation { "Name" : "Branch Bore Radius" }
        isLength(definition.branchBoreRadiusMm, EX01_PIPE_BORE_R_BOUNDS);

        annotation { "Name" : "Check Tolerance" }
        isLength(definition.toleranceMm, EX01_TOL_BOUNDS);

        annotation { "Name" : "Emit Assembly Mate Connectors", "Default" : false }
        definition.emitMateConnectors is boolean;
    }
    {
        const mm = millimeter;
        const mm2 = millimeter * millimeter;
        const mm3 = millimeter * millimeter * millimeter;
        const sqrt2 = sqrt(2);
        const invSqrt2 = 1 / sqrt2;

        // Primary parameters
        const baseL = definition.baseLengthMm;
        const baseD = definition.baseDepthMm;
        const baseR = 4.0 * mm;
        const baseHoleR = 1.5 * mm;
        const tBase = definition.baseThicknessMm;

        const leftStepW = 8.0 * mm;
        const leftStepH = 15.0 * mm;
        const midDeckH = 9.0 * mm;
        const rFillet = 2.0 * mm;

        const bossCx = 31.0 * mm;
        const bossCz = 9.0 * mm;
        const bossR = 6.0 * mm;
        const frontBlindHoleR = 2.0 * mm;
        const frontBlindHoleDepth = 14.0 * mm;

        const yMid = baseD / 2;
        const leftEarW = 14.0 * mm;
        const leftEarTopZ = 29.0 * mm;
        const leftEarR = 5.0 * mm;
        const leftEarHoleR = 1.5 * mm;

        const cylCx = 31.0 * mm;
        const cylCy = yMid;
        const cylH = definition.cylHeightMm;
        const cylRo = definition.cylOuterRadiusMm;
        const cylRi = definition.cylInnerRadiusMm;
        const slotW = definition.slotWidthMm;
        const slotDepth = definition.slotDepthMm;

        const p0 = vector(31.0 * mm, yMid, 0.0 * mm);
        const dAxis = vector(invSqrt2, 0, invSqrt2);
        const uAxis = vector(-invSqrt2, 0, invSqrt2);
        const vAxis = vector(0, 1, 0);

        const pipeRo = definition.branchPipeOuterRadiusMm;
        const pipeRi = definition.branchBoreRadiusMm;
        const boreStopS = 11.0 * mm;

        const flangeCx = 63.0 * mm;
        const flangeCz = 32.0 * mm;
        const pFlange = vector(flangeCx, yMid, flangeCz);
        const sFlange = 32.0 * sqrt2 * mm;
        const flangeSize = definition.flangeSizeMm;
        const flangeHalf = flangeSize / 2;
        const flangeT = definition.flangeThicknessMm;
        const flangeCornerR = 4.0 * mm;
        const flangeHoleHalfPitch = 12.0 * mm;
        const flangeHoleR = 1.5 * mm;

        const rightEarCx = 58.7 * mm;
        const rightEarCz = 27.7 * mm;
        const rightEarR = 5.0 * mm;
        const rightEarW = 26.0 * mm;
        const rightEarHoleR = 1.5 * mm;

        const ribT = 3.0 * mm;
        const topRibZ = 36.0 * mm;

        // Pre-geometry parameter sanity check
        if (cylRi >= cylRo || pipeRi >= pipeRo || tBase >= leftStepH)
        {
            setFeatureComputedParameter(context, id, {
                "name" : "validationStatus",
                "value" : "FAIL"
            });
            println("CADREPORT|v1|exercise-01|" ~ definition.revisionTag ~ "|FAIL|solids=0|box=0x0x0|vol=0|area=0|issues=INVALID_PARAMS");
            throw regenError("Invalid Exercise 01 parameters: bore radius must be smaller than outer radius.");
        }

        // =====================================================================
        // 1. BASE FOOTPRINT (64x50 with 4x R4) INTERSECTED WITH STEPPED XZ DECK
        // =====================================================================
        const skFootprint = newSketchOnPlane(context, id + "skFootprint", {
            "sketchPlane" : plane(vector(0 * mm, 0 * mm, 0 * mm), vector(0, 0, 1), vector(1, 0, 0))
        });
        addRoundedRectToSketch(skFootprint, "fp", 0 * mm, 0 * mm, baseL, baseD, baseR);
        skSolve(skFootprint);

        opExtrude(context, id + "extFootprint", {
            "entities" : qSketchRegion(id + "skFootprint"),
            "direction" : vector(0, 0, 1),
            "endBound" : BoundingType.BLIND,
            "endDepth" : leftStepH + 5.0 * mm
        });
        opDeleteBodies(context, id + "delSkFootprint", {
            "entities" : qCreatedBy(id + "skFootprint", EntityType.BODY)
        });

        // XZ Stepped Deck Profile on plane Y = 0 (sketch +x = world +X, sketch +y = world +Z)
        const skDeck = newSketchOnPlane(context, id + "skDeck", {
            "sketchPlane" : plane(vector(0 * mm, 0 * mm, 0 * mm), vector(0, -1, 0), vector(1, 0, 0))
        });

        const d0 = vector(0 * mm, 0 * mm);
        const d1 = vector(0 * mm, leftStepH);
        const d2 = vector(leftStepW, leftStepH);
        const d3 = vector(leftStepW, midDeckH + rFillet);
        const d4 = vector(leftStepW + rFillet, midDeckH);
        const dArc1Mid = vector(leftStepW + rFillet - rFillet * invSqrt2, midDeckH + rFillet - rFillet * invSqrt2);

        // Concave R2 fillet between Z = midDeckH (9) and left side of R6 boss at (31, 9)
        const sumRVal = (bossR + rFillet) / mm;
        const dzF2Val = (midDeckH + rFillet - bossCz) / mm;
        const dxF2 = sqrt(sumRVal * sumRVal - dzF2Val * dzF2Val) * mm;
        const cF2 = vector(bossCx - dxF2, midDeckH + rFillet);
        const d5 = vector(bossCx - dxF2, midDeckH);
        const fFrac = bossR / (bossR + rFillet);
        const d6 = vector(bossCx - fFrac * dxF2, bossCz + fFrac * (midDeckH + rFillet - bossCz));
        const dArc2Mid = cF2 + rFillet * normalize(normalize(d5 - cF2) + normalize(d6 - cF2));
        const dBossCrest = vector(bossCx, bossCz + bossR);

        skLineSegment(skDeck, "dl0", { "start" : d0, "end" : d1 });
        skLineSegment(skDeck, "dl1", { "start" : d1, "end" : d2 });
        skLineSegment(skDeck, "dl2", { "start" : d2, "end" : d3 });
        skArc(skDeck, "da1", { "start" : d3, "mid" : dArc1Mid, "end" : d4 });
        skLineSegment(skDeck, "dl3", { "start" : d4, "end" : d5 });
        skArc(skDeck, "da2", { "start" : d5, "mid" : dArc2Mid, "end" : d6 });

        var dRightFilletEnd = vector(bossCx + bossR + rFillet, tBase);
        if (tBase + rFillet <= bossCz + 1e-5 * mm)
        {
            const d7 = vector(bossCx + bossR, bossCz);
            skArc(skDeck, "daBoss", { "start" : d6, "mid" : dBossCrest, "end" : d7 });

            const d8 = vector(bossCx + bossR, tBase + rFillet);
            if (bossCz - (tBase + rFillet) > 1e-4 * mm)
            {
                skLineSegment(skDeck, "dlBossRight", { "start" : d7, "end" : d8 });
            }
            const dArc3Mid = vector(bossCx + bossR + rFillet - rFillet * invSqrt2, tBase + rFillet - rFillet * invSqrt2);
            skArc(skDeck, "da3", { "start" : d8, "mid" : dArc3Mid, "end" : dRightFilletEnd });
        }
        else
        {
            // Parametric fallback if baseThicknessMm > midDeckH - rFillet
            const dzF3Val = (tBase + rFillet - bossCz) / mm;
            const dxF3 = sqrt(sumRVal * sumRVal - dzF3Val * dzF3Val) * mm;
            const cF3 = vector(bossCx + dxF3, tBase + rFillet);
            const d7 = vector(bossCx + fFrac * dxF3, bossCz + fFrac * (tBase + rFillet - bossCz));
            dRightFilletEnd = vector(bossCx + dxF3, tBase);
            const dArc3Mid = cF3 + rFillet * normalize(normalize(d7 - cF3) + normalize(dRightFilletEnd - cF3));
            skArc(skDeck, "daBoss", { "start" : d6, "mid" : dBossCrest, "end" : d7 });
            skArc(skDeck, "da3", { "start" : d7, "mid" : dArc3Mid, "end" : dRightFilletEnd });
        }

        const d10 = vector(baseL, tBase);
        const d11 = vector(baseL, 0 * mm);
        skLineSegment(skDeck, "dlTopR", { "start" : dRightFilletEnd, "end" : d10 });
        skLineSegment(skDeck, "dlRight", { "start" : d10, "end" : d11 });
        skLineSegment(skDeck, "dlBot", { "start" : d11, "end" : d0 });
        skSolve(skDeck);

        opExtrude(context, id + "extDeck", {
            "entities" : qSketchRegion(id + "skDeck"),
            "direction" : vector(0, 1, 0),
            "endBound" : BoundingType.BLIND,
            "endDepth" : baseD
        });
        opDeleteBodies(context, id + "delSkDeck", {
            "entities" : qCreatedBy(id + "skDeck", EntityType.BODY)
        });

        opBoolean(context, id + "intersectBase", {
            "tools" : qUnion([
                qCreatedBy(id + "extDeck", EntityType.BODY),
                qCreatedBy(id + "extFootprint", EntityType.BODY)
            ]),
            "operationType" : BooleanOperationType.INTERSECTION
        });

        // =====================================================================
        // 2. LEFT UPPER EAR / BLOCK (Y in [18, 32], X in [0, 31], Z in [6, 29], R5)
        // =====================================================================
        const earY0 = yMid - leftEarW / 2;
        const skEar = newSketchOnPlane(context, id + "skLeftEar", {
            "sketchPlane" : plane(vector(0 * mm, earY0, 0 * mm), vector(0, -1, 0), vector(1, 0, 0))
        });
        const earZBot = 6.0 * mm; // Embedded cleanly inside mid-deck Z=9 (zero coplanar graze)
        const e0 = vector(0 * mm, earZBot);
        const e1 = vector(cylCx, earZBot);
        const e2 = vector(cylCx, leftEarTopZ);
        const e3 = vector(leftEarR, leftEarTopZ);
        const e4 = vector(0 * mm, leftEarTopZ - leftEarR);
        const eArcMid = vector(leftEarR - leftEarR * invSqrt2, leftEarTopZ - leftEarR + leftEarR * invSqrt2);

        skLineSegment(skEar, "el0", { "start" : e0, "end" : e1 });
        skLineSegment(skEar, "el1", { "start" : e1, "end" : e2 });
        skLineSegment(skEar, "el2", { "start" : e2, "end" : e3 });
        skArc(skEar, "ea0", { "start" : e3, "mid" : eArcMid, "end" : e4 });
        skLineSegment(skEar, "el3", { "start" : e4, "end" : e0 });
        skSolve(skEar);

        opExtrude(context, id + "extLeftEar", {
            "entities" : qSketchRegion(id + "skLeftEar"),
            "direction" : vector(0, 1, 0),
            "endBound" : BoundingType.BLIND,
            "endDepth" : leftEarW
        });
        opDeleteBodies(context, id + "delSkLeftEar", {
            "entities" : qCreatedBy(id + "skLeftEar", EntityType.BODY)
        });

        // =====================================================================
        // 3. CENTRAL VERTICAL OUTER CYLINDER
        // =====================================================================
        fCylinder(context, id + "vertCylOuter", {
            "bottomCenter" : vector(cylCx, cylCy, 0 * mm),
            "topCenter" : vector(cylCx, cylCy, cylH),
            "radius" : cylRo
        });

        // =====================================================================
        // 4. 45-DEG ANGLED OUTER PIPE (trimmed cleanly at Z >= 0)
        // =====================================================================
        fCylinder(context, id + "angledPipeRaw", {
            "bottomCenter" : p0,
            "topCenter" : p0 + (sFlange - 1.0 * mm) * dAxis,
            "radius" : pipeRo
        });
        fCuboid(context, id + "pipeZTrimTool", {
            "corner1" : vector(-20 * mm, -10 * mm, -25 * mm),
            "corner2" : vector(100 * mm, baseD + 10 * mm, 0 * mm)
        });
        opBoolean(context, id + "trimPipeZ", {
            "tools" : qCreatedBy(id + "pipeZTrimTool", EntityType.BODY),
            "targets" : qCreatedBy(id + "angledPipeRaw", EntityType.BODY),
            "operationType" : BooleanOperationType.SUBTRACTION
        });

        // =====================================================================
        // 5. 45-DEG ANGLED SQUARE FLANGE (32x32, TRUE R4, extrude inward along -d)
        // =====================================================================
        const skFlange = newSketchOnPlane(context, id + "skFlange", {
            "sketchPlane" : plane(pFlange, dAxis, vAxis) // sketch +x = vAxis, sketch +y = uAxis
        });
        addRoundedRectToSketch(skFlange, "fl", -flangeHalf, -flangeHalf, flangeHalf, flangeHalf, flangeCornerR);
        skSolve(skFlange);

        opExtrude(context, id + "extFlange", {
            "entities" : qSketchRegion(id + "skFlange"),
            "direction" : -dAxis,
            "endBound" : BoundingType.BLIND,
            "endDepth" : flangeT
        });
        opDeleteBodies(context, id + "delSkFlange", {
            "entities" : qCreatedBy(id + "skFlange", EntityType.BODY)
        });

        // =====================================================================
        // 6. ANGLED PIPE SIDE EAR (R5 along Y in [12, 38], centered at (58.7, 27.7))
        // =====================================================================
        const rEarY0 = yMid - rightEarW / 2;
        const rEarY1 = yMid + rightEarW / 2;
        fCylinder(context, id + "rightSideEar", {
            "bottomCenter" : vector(rightEarCx, rEarY0, rightEarCz),
            "topCenter" : vector(rightEarCx, rEarY1, rightEarCz),
            "radius" : rightEarR
        });

        // =====================================================================
        // 7. TOP CENTRAL GUSSET RIB (3 mm thick, Y in [23.5, 26.5], Z <= 36)
        // =====================================================================
        const ribY0 = yMid - ribT / 2;
        const sRibBack = sFlange - flangeT + 1.0 * mm; // Embeds 1 mm into flange back face
        const cRibBack = sRibBack * sqrt2;
        const topRibXRight = cylCx + cRibBack - topRibZ;
        const topRibMidZ = cRibBack / 2;
        const topRibMidX = cylCx + topRibMidZ;

        const skTopRib = newSketchOnPlane(context, id + "skTopRib", {
            "sketchPlane" : plane(vector(0 * mm, ribY0, 0 * mm), vector(0, -1, 0), vector(1, 0, 0))
        });
        const tr0 = vector(cylCx, topRibZ);
        const tr1 = vector(topRibXRight, topRibZ);
        const tr2 = vector(topRibMidX, topRibMidZ);
        const tr3 = vector(cylCx, 20.0 * mm);
        skLineSegment(skTopRib, "tr0", { "start" : tr0, "end" : tr1 });
        skLineSegment(skTopRib, "tr1", { "start" : tr1, "end" : tr2 });
        skLineSegment(skTopRib, "tr2", { "start" : tr2, "end" : tr3 });
        skLineSegment(skTopRib, "tr3", { "start" : tr3, "end" : tr0 });
        skSolve(skTopRib);

        opExtrude(context, id + "extTopRib", {
            "entities" : qSketchRegion(id + "skTopRib"),
            "direction" : vector(0, 1, 0),
            "endBound" : BoundingType.BLIND,
            "endDepth" : ribT
        });
        opDeleteBodies(context, id + "delSkTopRib", {
            "entities" : qCreatedBy(id + "skTopRib", EntityType.BODY)
        });

        // =====================================================================
        // 8. BOTTOM CENTRAL GUSSET RIB (3 mm thick, X <= 64, Z >= baseThicknessMm)
        // =====================================================================
        // Embeds cleanly 1 mm into base plate top and ~0.7 mm into R10 pipe wall (between R9 and R10)
        const zBotRib = tBase - 1.0 * mm;
        const pipeWallOffset = cylCx + (pipeRo - 0.8 * mm) * sqrt2; // ~44.01 mm
        const xBotRibStart = zBotRib + pipeWallOffset;
        const zBotRibTopAtEdge = baseL - pipeWallOffset; // ~19.99 mm at X=64

        const skBotRib = newSketchOnPlane(context, id + "skBotRib", {
            "sketchPlane" : plane(vector(0 * mm, ribY0, 0 * mm), vector(0, -1, 0), vector(1, 0, 0))
        });
        const br0 = vector(xBotRibStart, zBotRib);
        const br1 = vector(baseL, zBotRib);
        const br2 = vector(baseL, zBotRibTopAtEdge);
        skLineSegment(skBotRib, "br0", { "start" : br0, "end" : br1 });
        skLineSegment(skBotRib, "br1", { "start" : br1, "end" : br2 });
        skLineSegment(skBotRib, "br2", { "start" : br2, "end" : br0 });
        skSolve(skBotRib);

        opExtrude(context, id + "extBotRib", {
            "entities" : qSketchRegion(id + "skBotRib"),
            "direction" : vector(0, 1, 0),
            "endBound" : BoundingType.BLIND,
            "endDepth" : ribT
        });
        opDeleteBodies(context, id + "delSkBotRib", {
            "entities" : qCreatedBy(id + "skBotRib", EntityType.BODY)
        });

        // =====================================================================
        // 9. UNITE ALL SOLID FEATURES INTO ONE WATERTIGHT BODY
        // =====================================================================
        opBoolean(context, id + "uniteAllSolids", {
            "tools" : qBodyType(qCreatedBy(id, EntityType.BODY), BodyType.SOLID),
            "operationType" : BooleanOperationType.UNION
        });

        // Freeze target solid query BEFORE creating any subtraction tools
        const targetSolid = qUnion(evaluateQuery(context, qBodyType(qCreatedBy(id, EntityType.BODY), BodyType.SOLID)));

        // =====================================================================
        // 10. CREATE ALL BORE, HOLE, AND SLOT CUTTING TOOLS & SUBTRACT
        // =====================================================================
        var cutTools = [];

        // 10a. 4x Base Corner Mounting Holes (Ø3 THRU along Z)
        const baseHoleCoords = [
            [baseR, baseR],
            [baseL - baseR, baseR],
            [baseR, baseD - baseR],
            [baseL - baseR, baseD - baseR]
        ];
        for (var i = 0; i < size(baseHoleCoords); i += 1)
        {
            const hId = id + ("baseHole" ~ i);
            fCylinder(context, hId, {
                "bottomCenter" : vector(baseHoleCoords[i][0], baseHoleCoords[i][1], -1.0 * mm),
                "topCenter" : vector(baseHoleCoords[i][0], baseHoleCoords[i][1], leftStepH + 5.0 * mm),
                "radius" : baseHoleR
            });
            cutTools = append(cutTools, qCreatedBy(hId, EntityType.BODY));
        }

        // 10b. Front Boss Blind Hole (Ø4 depth 14 from Y = 0 inward, front face only)
        fCylinder(context, id + "frontBlindHole", {
            "bottomCenter" : vector(bossCx, -1.0 * mm, bossCz),
            "topCenter" : vector(bossCx, frontBlindHoleDepth, bossCz),
            "radius" : frontBlindHoleR
        });
        cutTools = append(cutTools, qCreatedBy(id + "frontBlindHole", EntityType.BODY));

        // 10c. Left Upper Ear Through Hole (Ø3 THRU along Y in [18, 32])
        fCylinder(context, id + "leftEarHole", {
            "bottomCenter" : vector(leftEarR, earY0 - 1.0 * mm, leftEarTopZ - leftEarR),
            "topCenter" : vector(leftEarR, earY0 + leftEarW + 1.0 * mm, leftEarTopZ - leftEarR),
            "radius" : leftEarHoleR
        });
        cutTools = append(cutTools, qCreatedBy(id + "leftEarHole", EntityType.BODY));

        // 10d. Central Vertical Inner Bore (through-all Z in [0, 40])
        fCylinder(context, id + "vertBore", {
            "bottomCenter" : vector(cylCx, cylCy, -1.0 * mm),
            "topCenter" : vector(cylCx, cylCy, cylH + 1.0 * mm),
            "radius" : cylRi
        });
        cutTools = append(cutTools, qCreatedBy(id + "vertBore", EntityType.BODY));

        // 10e. Top Transverse Slot (slotWidthMm x slotDepthMm through both cylinder walls)
        const slotYHalf = cylRo + 4.0 * mm;
        fCuboid(context, id + "topSlot", {
            "corner1" : vector(cylCx - slotW / 2, cylCy - slotYHalf, cylH - slotDepth),
            "corner2" : vector(cylCx + slotW / 2, cylCy + slotYHalf, cylH + 1.0 * mm)
        });
        cutTools = append(cutTools, qCreatedBy(id + "topSlot", EntityType.BODY));

        // 10f. 4x Flange Mounting Holes (Ø3 THRU at (u, v) = (±12, ±12))
        const flangeSigns = [
            [-1, -1],
            [-1, 1],
            [1, -1],
            [1, 1]
        ];
        for (var i = 0; i < size(flangeSigns); i += 1)
        {
            const fhId = id + ("flangeHole" ~ i);
            const pHole = pFlange
                + (flangeSigns[i][0] * flangeHoleHalfPitch) * uAxis
                + (flangeSigns[i][1] * flangeHoleHalfPitch) * vAxis;
            fCylinder(context, fhId, {
                "bottomCenter" : pHole - (flangeT + 1.0 * mm) * dAxis,
                "topCenter" : pHole + 1.0 * mm * dAxis,
                "radius" : flangeHoleR
            });
            cutTools = append(cutTools, qCreatedBy(fhId, EntityType.BODY));
        }

        // 10g. Angled Bore (Ø18 along d, from outside flange face down to s = 11.0 mm)
        fCylinder(context, id + "angledBore", {
            "bottomCenter" : p0 + boreStopS * dAxis,
            "topCenter" : p0 + (sFlange + 2.0 * mm) * dAxis,
            "radius" : pipeRi
        });
        cutTools = append(cutTools, qCreatedBy(id + "angledBore", EntityType.BODY));

        // 10h. Side Ear Coaxial Hole (Ø3 THRU along Y in [12, 38])
        const sEar = ((rightEarCx - cylCx) + rightEarCz) * invSqrt2;
        const earHoleOver = (sFlange - flangeT - sEar > rightEarHoleR + 0.1 * mm) ? 1.0 * mm : 0.0 * mm;
        fCylinder(context, id + "rightEarHole", {
            "bottomCenter" : vector(rightEarCx, rEarY0 - earHoleOver, rightEarCz),
            "topCenter" : vector(rightEarCx, rEarY1 + earHoleOver, rightEarCz),
            "radius" : rightEarHoleR
        });
        cutTools = append(cutTools, qCreatedBy(id + "rightEarHole", EntityType.BODY));

        // Execute subtraction of all holes/bores/slots
        opBoolean(context, id + "subtractAllCuts", {
            "tools" : qUnion(cutTools),
            "targets" : targetSolid,
            "operationType" : BooleanOperationType.SUBTRACTION
        });

        // =====================================================================
        // 11. NATIVE ONSHAPE SELF-CHECK, FEATURE TREE BADGE & CADREPORT|v1
        // =====================================================================
        const finalSolids = qBodyType(qCreatedBy(id, EntityType.BODY), BodyType.SOLID);
        const solidCount = size(evaluateQuery(context, finalSolids));

        var measX = 0;
        var measY = 0;
        var measZ = 0;
        var zMinVal = 0;
        var measVol = 0;
        var measArea = 0;
        var issues = [];

        if (solidCount == 0)
        {
            issues = append(issues, "NO_SOLID_BODIES");
        }
        else
        {
            const partName = "Exercise01-" ~ definition.revisionTag;
            setProperty(context, {
                "entities" : finalSolids,
                "propertyType" : PropertyType.NAME,
                "value" : partName
            });
            setAttribute(context, {
                "entities" : finalSolids,
                "name" : "shapeForgePart",
                "attribute" : partName
            });

            if (definition.emitMateConnectors)
            {
                emitTaggedMateConnector(context, id + "mcOrigin", partName, "MC_ORIGIN",
                    coordSystem(vector(0 * mm, 0 * mm, 0 * mm), vector(1, 0, 0), vector(0, 0, 1)), finalSolids);
                emitTaggedMateConnector(context, id + "mcFlangeFace", partName, "MC_FLANGE_FACE",
                    coordSystem(pFlange, vAxis, dAxis), finalSolids);
            }

            const bbox = evBox3d(context, {
                "topology" : finalSolids,
                "tight" : true
            });
            measX = (bbox.maxCorner[0] - bbox.minCorner[0]) / mm;
            measY = (bbox.maxCorner[1] - bbox.minCorner[1]) / mm;
            measZ = (bbox.maxCorner[2] - bbox.minCorner[2]) / mm;
            zMinVal = bbox.minCorner[2] / mm;
            measVol = evVolume(context, { "entities" : finalSolids }) / mm3;
            measArea = evArea(context, { "entities" : qOwnedByBody(finalSolids, EntityType.FACE) }) / mm2;
        }

        const tolVal = definition.toleranceMm / mm;
        const expDx = (flangeCx + flangeHalf * invSqrt2) / mm;
        const expDy = baseD / mm;
        const expDz = (flangeCz + flangeHalf * invSqrt2) / mm;

        if (solidCount != 1)
            issues = append(issues, "SOLIDS_" ~ solidCount);
        if (abs(zMinVal) > tolVal)
            issues = append(issues, "ZMIN_" ~ roundToPrecision(zMinVal, 3));
        if (abs(measX - expDx) > tolVal)
            issues = append(issues, "BOX_X_MISMATCH");
        if (abs(measY - expDy) > tolVal)
            issues = append(issues, "BOX_Y_MISMATCH");
        if (abs(measZ - expDz) > tolVal)
            issues = append(issues, "BOX_Z_MISMATCH");
        if (measVol <= 0)
            issues = append(issues, "ZERO_VOLUME");

        const passed = size(issues) == 0;
        const statusLabel = passed ? "PASS" : "FAIL";

        setFeatureComputedParameter(context, id, {
            "name" : "validationStatus",
            "value" : statusLabel
        });

        const issueStr = passed ? "NONE" : joinStrings(issues, ",");

        if (passed)
        {
            reportFeatureInfo(context, id, "Exercise01 PASS: " ~
                roundToPrecision(measX, 2) ~ "x" ~ roundToPrecision(measY, 2) ~ "x" ~ roundToPrecision(measZ, 2) ~
                " mm, vol=" ~ roundToPrecision(measVol, 2) ~ " mm^3, area=" ~ roundToPrecision(measArea, 2) ~ " mm^2");
        }
        else
        {
            reportFeatureWarning(context, id, "Exercise01 FAIL: " ~ issueStr);
        }

        println("CADREPORT|v1|exercise-01|" ~ definition.revisionTag ~ "|" ~ statusLabel ~
            "|solids=" ~ solidCount ~
            "|box=" ~ measX ~ "x" ~ measY ~ "x" ~ measZ ~
            "|vol=" ~ measVol ~
            "|area=" ~ measArea ~
            "|issues=" ~ issueStr);
    });

function addRoundedRectToSketch(sketch is Sketch, prefix is string, xMin is ValueWithUnits, yMin is ValueWithUnits, xMax is ValueWithUnits, yMax is ValueWithUnits, r is ValueWithUnits)
{
    const k = r / sqrt(2);

    const pBotL = vector(xMin + r, yMin);
    const pBotR = vector(xMax - r, yMin);
    const pRightB = vector(xMax, yMin + r);
    const pRightT = vector(xMax, yMax - r);
    const pTopR = vector(xMax - r, yMax);
    const pTopL = vector(xMin + r, yMax);
    const pLeftT = vector(xMin, yMax - r);
    const pLeftB = vector(xMin, yMin + r);

    const mBR = vector(xMax - r + k, yMin + r - k);
    const mTR = vector(xMax - r + k, yMax - r + k);
    const mTL = vector(xMin + r - k, yMax - r + k);
    const mBL = vector(xMin + r - k, yMin + r - k);

    skLineSegment(sketch, prefix ~ "_bot", { "start" : pBotL, "end" : pBotR });
    skArc(sketch, prefix ~ "_arcBR", { "start" : pBotR, "mid" : mBR, "end" : pRightB });
    skLineSegment(sketch, prefix ~ "_right", { "start" : pRightB, "end" : pRightT });
    skArc(sketch, prefix ~ "_arcTR", { "start" : pRightT, "mid" : mTR, "end" : pTopR });
    skLineSegment(sketch, prefix ~ "_top", { "start" : pTopR, "end" : pTopL });
    skArc(sketch, prefix ~ "_arcTL", { "start" : pTopL, "mid" : mTL, "end" : pLeftT });
    skLineSegment(sketch, prefix ~ "_left", { "start" : pLeftT, "end" : pLeftB });
    skArc(sketch, prefix ~ "_arcBL", { "start" : pLeftB, "mid" : mBL, "end" : pBotL });
}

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
