"""Parametric FreeCAD B-Rep builder for 3DIEST Academy Practice Exercise 01 (DWG 190-423-001).

Driven by a named parameter dictionary (from spec.json) and synchronized with a native
FreeCAD Spreadsheet (`Parameters`) inside the active document so Engineering Change Orders
(ECOs) regenerate cleanly without rewriting geometry.
"""

from __future__ import annotations

import json
import math
import os
from typing import Any, Dict, List, Optional, Tuple

import FreeCAD as App
import Part


DEFAULT_REV1_PARAMS: Dict[str, float] = {
    "baseLengthMm": 64.0,
    "baseDepthMm": 50.0,
    "baseCornerRadiusMm": 4.0,
    "baseCornerHoleDiaMm": 3.0,
    "baseThicknessMm": 5.0,
    "leftStepWidthMm": 8.0,
    "leftStepHeightMm": 15.0,
    "midDeckHeightMm": 9.0,
    "stepFilletRadiusMm": 2.0,
    "frontBossCenterXMm": 31.0,
    "frontBossCenterZMm": 9.0,
    "frontBossRadiusMm": 6.0,
    "frontBlindHoleDiaMm": 4.0,
    "frontBlindHoleDepthMm": 14.0,
    "leftEarWidthYMm": 14.0,
    "leftEarTopHeightMm": 29.0,
    "leftEarCornerRadiusMm": 5.0,
    "leftEarHoleDiaMm": 3.0,
    "cylCenterXMm": 31.0,
    "cylCenterYMm": 25.0,
    "cylHeightMm": 40.0,
    "cylOuterRadiusMm": 11.0,
    "cylInnerRadiusMm": 9.0,
    "slotWidthMm": 5.0,
    "slotDepthMm": 8.0,
    "branchAngleDeg": 45.0,
    "branchOriginXMm": 31.0,
    "branchOriginYMm": 25.0,
    "branchOriginZMm": 0.0,
    "branchPipeOuterRadiusMm": 10.0,
    "branchBoreRadiusMm": 9.0,
    "branchBoreStopSMm": 11.0,
    "flangeCenterXMm": 63.0,
    "flangeCenterYMm": 25.0,
    "flangeCenterZMm": 32.0,
    "flangeSizeMm": 32.0,
    "flangeThicknessMm": 4.0,
    "flangeCornerRadiusMm": 4.0,
    "flangeHolePitchMm": 24.0,
    "flangeHoleDiaMm": 3.0,
    "rightEarCenterXMm": 58.7,
    "rightEarCenterZMm": 27.7,
    "rightEarRadiusMm": 5.0,
    "rightEarWidthYMm": 26.0,
    "rightEarHoleDiaMm": 3.0,
    "ribThicknessMm": 3.0,
    "topRibTopZMm": 36.0,
}

PARAM_KEYS: List[str] = list(DEFAULT_REV1_PARAMS.keys())


def load_params_from_spec(spec_path: str, revision: str = "rev1") -> Dict[str, float]:
    """Load rev1 (or rev2 with rev2Overrides) parameters from spec.json."""
    with open(spec_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    params = dict(data["rev1"])
    if revision == "rev2" and "rev2Overrides" in data:
        params.update(data["rev2Overrides"])
    return {k: float(v) for k, v in params.items()}


def _make_rounded_rect_face_xy(
    x0: float, y0: float, x1: float, y1: float, r: float, z: float = 0.0
) -> Part.Face:
    """Create an exact analytical rounded rectangle Face in the XY plane at height z."""
    V = App.Vector
    k = math.sqrt(0.5)
    edges = []

    def add_line(a: App.Vector, b: App.Vector) -> None:
        if (b - a).Length > 1e-7:
            edges.append(Part.LineSegment(a, b).toShape())

    def add_arc(cx: float, cy: float, a0: float, a1: float) -> None:
        am = 0.5 * (a0 + a1)
        p0 = V(cx + r * math.cos(a0), cy + r * math.sin(a0), z)
        pm = V(cx + r * math.cos(am), cy + r * math.sin(am), z)
        p1 = V(cx + r * math.cos(a1), cy + r * math.sin(a1), z)
        edges.append(Part.Arc(p0, pm, p1).toShape())

    # CCW starting at bottom edge
    add_line(V(x0 + r, y0, z), V(x1 - r, y0, z))
    add_arc(x1 - r, y0 + r, -math.pi / 2.0, 0.0)
    add_line(V(x1, y0 + r, z), V(x1, y1 - r, z))
    add_arc(x1 - r, y1 - r, 0.0, math.pi / 2.0)
    add_line(V(x1 - r, y1, z), V(x0 + r, y1, z))
    add_arc(x0 + r, y1 - r, math.pi / 2.0, math.pi)
    add_line(V(x0, y1 - r, z), V(x0, y0 + r, z))
    add_arc(x0 + r, y0 + r, math.pi, 1.5 * math.pi)
    _ = k

    wire = Part.Wire(edges)
    return Part.Face(wire)


def _build_base_solid(p: Dict[str, float]) -> Part.Shape:
    """Build Feature 1: R4-filleted base footprint intersected with stepped XZ profile."""
    V = App.Vector
    L = p["baseLengthMm"]
    D = p["baseDepthMm"]
    rc = p["baseCornerRadiusMm"]
    t_base = p["baseThicknessMm"]
    x_step = p["leftStepWidthMm"]
    z_step = p["leftStepHeightMm"]
    z_mid = p["midDeckHeightMm"]
    rf = p["stepFilletRadiusMm"]
    cx = p["frontBossCenterXMm"]
    cz = p["frontBossCenterZMm"]
    rb = p["frontBossRadiusMm"]

    edges = []

    def add_line(a: App.Vector, b: App.Vector) -> None:
        if (b - a).Length > 1e-7:
            edges.append(Part.LineSegment(a, b).toShape())

    def add_arc_xz(ax: float, az: float, rad: float, ang0: float, ang1: float) -> None:
        am = 0.5 * (ang0 + ang1)
        p0 = V(ax + rad * math.cos(ang0), 0.0, az + rad * math.sin(ang0))
        pm = V(ax + rad * math.cos(am), 0.0, az + rad * math.sin(am))
        p1 = V(ax + rad * math.cos(ang1), 0.0, az + rad * math.sin(ang1))
        edges.append(Part.Arc(p0, pm, p1).toShape())

    # Left concave R2 fillet tangent to Z = z_mid and the R6 boss circle
    z_fl = z_mid + rf
    dz_fl = z_fl - cz
    dx_fl = math.sqrt((rb + rf) ** 2 - dz_fl ** 2)
    x_fl = cx - dx_fl
    tx_l = cx - rb * dx_fl / (rb + rf)
    tz_l = cz + rb * dz_fl / (rb + rf)

    # Bottom and right edge up to right base top
    add_line(V(0.0, 0.0, 0.0), V(L, 0.0, 0.0))
    add_line(V(L, 0.0, 0.0), V(L, 0.0, t_base))

    # Right concave R2 fillet between Z = t_base and right wall/arc of R6 boss
    if t_base + rf <= cz + 1e-7:
        x_fr = cx + rb + rf
        z_fr = t_base + rf
        add_line(V(L, 0.0, t_base), V(x_fr, 0.0, t_base))
        # Concave fillet from bottom (-pi/2) to left (-pi)
        add_arc_xz(x_fr, z_fr, rf, -math.pi / 2.0, -math.pi)
        boss_start_ang = 0.0
        boss_start_pt = V(cx + rb, 0.0, cz)
        add_line(V(cx + rb, 0.0, z_fr), boss_start_pt)
    else:
        # General tangent-circle fallback if t_base + rf > cz
        z_fr = t_base + rf
        dz_fr = z_fr - cz
        dx_fr = math.sqrt((rb + rf) ** 2 - dz_fr ** 2)
        x_fr = cx + dx_fr
        tx_r = cx + rb * dx_fr / (rb + rf)
        tz_r = cz + rb * dz_fr / (rb + rf)
        add_line(V(L, 0.0, t_base), V(x_fr, 0.0, t_base))
        ang_r_tan = math.atan2(tz_r - z_fr, tx_r - x_fr)
        if ang_r_tan > -math.pi / 2.0:
            ang_r_tan -= 2.0 * math.pi
        add_arc_xz(x_fr, z_fr, rf, -math.pi / 2.0, ang_r_tan)
        boss_start_ang = math.atan2(tz_r - cz, tx_r - cx)

    # R6 horizontal boss outer arc from right tangent over top crest to left tangent
    boss_end_ang = math.atan2(tz_l - cz, tx_l - cx)
    add_arc_xz(cx, cz, rb, boss_start_ang, boss_end_ang)

    # Left concave R2 fillet from boss tangent down to Z = z_mid
    ang_fl_start = math.atan2(tz_l - z_fl, tx_l - x_fl)
    add_arc_xz(x_fl, z_fl, rf, ang_fl_start, -math.pi / 2.0)

    # Mid deck leftward to left step R2 fillet
    add_line(V(x_fl, 0.0, z_mid), V(x_step + rf, 0.0, z_mid))

    # Left step concave R2 fillet at (x_step, z_mid), center (x_step + rf, z_mid + rf)
    add_arc_xz(x_step + rf, z_mid + rf, rf, -math.pi / 2.0, -math.pi)

    # Left step vertical rise, top ledge, and left wall back to origin
    add_line(V(x_step, 0.0, z_mid + rf), V(x_step, 0.0, z_step))
    add_line(V(x_step, 0.0, z_step), V(0.0, 0.0, z_step))
    add_line(V(0.0, 0.0, z_step), V(0.0, 0.0, 0.0))

    xz_face = Part.Face(Part.Wire(edges))
    xz_prism = xz_face.extrude(V(0.0, D, 0.0))

    # Intersect with R4-filleted XY footprint (offset in Z to avoid coplanar bottom clash)
    h_env = max(z_step, cz + rb, t_base) + 10.0
    xy_face = _make_rounded_rect_face_xy(0.0, 0.0, L, D, rc, z=-1.0)
    xy_prism = xy_face.extrude(V(0.0, 0.0, h_env))

    return xz_prism.common(xy_prism)


def _build_left_ear_solid(p: Dict[str, float]) -> Part.Shape:
    """Build Feature 2: Left upper ear block with R5 top-left corner."""
    V = App.Vector
    y0 = p["cylCenterYMm"] - p["leftEarWidthYMm"] / 2.0
    w_y = p["leftEarWidthYMm"]
    x_end = p["cylCenterXMm"]
    z_top = p["leftEarTopHeightMm"]
    r_ear = p["leftEarCornerRadiusMm"]
    # Embed bottom slightly into base/mid-deck so no coplanar overlap at Z = midDeckHeightMm
    z_bot = min(p["midDeckHeightMm"], p["baseThicknessMm"]) - 1.0

    k = math.sqrt(0.5)
    p_arc0 = V(r_ear, y0, z_top)
    p_arcm = V(r_ear * (1.0 - k), y0, z_top - r_ear * (1.0 - k))
    p_arc1 = V(0.0, y0, z_top - r_ear)

    edges = [
        Part.LineSegment(V(0.0, y0, z_bot), V(x_end, y0, z_bot)).toShape(),
        Part.LineSegment(V(x_end, y0, z_bot), V(x_end, y0, z_top)).toShape(),
        Part.LineSegment(V(x_end, y0, z_top), p_arc0).toShape(),
        Part.Arc(p_arc0, p_arcm, p_arc1).toShape(),
        Part.LineSegment(p_arc1, V(0.0, y0, z_bot)).toShape(),
    ]
    face = Part.Face(Part.Wire(edges))
    return face.extrude(V(0.0, w_y, 0.0))


def _branch_frame(p: Dict[str, float]) -> Tuple[App.Vector, App.Vector, App.Vector, App.Vector, float, float]:
    """Return (P0, e1, v, d, s_flange, s_back) for the angled branch."""
    V = App.Vector
    theta = math.radians(p["branchAngleDeg"])
    st = math.sin(theta)
    ct = math.cos(theta)
    # Right-handed basis: e1 x v = d (note u = -e1 points up-left along flange face)
    d = V(st, 0.0, ct)
    e1 = V(ct, 0.0, -st)
    v = V(0.0, 1.0, 0.0)
    p0 = V(p["branchOriginXMm"], p["branchOriginYMm"], p["branchOriginZMm"])
    p_flange = V(p["flangeCenterXMm"], p["flangeCenterYMm"], p["flangeCenterZMm"])
    s_flange = (p_flange - p0).dot(d)
    s_back = s_flange - p["flangeThicknessMm"]
    return p0, e1, v, d, s_flange, s_back


def _build_angled_pipe_and_flange(
    p: Dict[str, float],
) -> Tuple[Part.Shape, Part.Shape, Part.Shape, Part.Shape]:
    """Build angled outer pipe, square flange, right side ear, and gusset ribs."""
    V = App.Vector
    p0, e1, v, d, s_flange, s_back = _branch_frame(p)
    theta = math.radians(p["branchAngleDeg"])
    st = math.sin(theta)
    ct = math.cos(theta)

    # 1. Angled outer pipe: s in [0, s_flange - 1.0] (embeds into flange without coplanar face), trimmed Z >= 0
    pipe_len = s_flange - min(1.0, 0.25 * p["flangeThicknessMm"])
    raw_pipe = Part.makeCylinder(p["branchPipeOuterRadiusMm"], pipe_len, p0, d)
    trim_box = Part.makeBox(250.0, 200.0, 200.0, V(-50.0, -50.0, 0.0))
    angled_pipe = raw_pipe.common(trim_box)

    # 2. Angled square flange: 32 x 32 x flangeThicknessMm with 4x TRUE R4 corners
    half_f = p["flangeSizeMm"] / 2.0
    flange_local_face = _make_rounded_rect_face_xy(
        -half_f, -half_f, half_f, half_f, p["flangeCornerRadiusMm"], z=0.0
    )
    flange_local = flange_local_face.extrude(V(0.0, 0.0, p["flangeThicknessMm"]))
    p_back = p0 + d * s_back
    mat = App.Matrix(
        e1.x, v.x, d.x, p_back.x,
        e1.y, v.y, d.y, p_back.y,
        e1.z, v.z, d.z, p_back.z,
        0.0,  0.0, 0.0, 1.0,
    )
    flange_solid = flange_local.transformed(mat)

    # 3. Angled pipe side ear (R5 cylindrical boss along Y spanning Y in [12, 38])
    right_ear = Part.makeCylinder(
        p["rightEarRadiusMm"],
        p["rightEarWidthYMm"],
        V(
            p["rightEarCenterXMm"],
            p["cylCenterYMm"] - p["rightEarWidthYMm"] / 2.0,
            p["rightEarCenterZMm"],
        ),
        V(0.0, 1.0, 0.0),
    )

    # 4. Top central gusset rib (3 mm thick centered on Y = cylCenterYMm)
    y_rib0 = p["cylCenterYMm"] - p["ribThicknessMm"] / 2.0
    s_rib_stop = s_back + min(1.0, 0.25 * p["flangeThicknessMm"])
    z_top = p["topRibTopZMm"]
    z_top_bot = 20.0
    x_tr = p0.x + (s_rib_stop - (z_top - p0.z) * ct) / st
    p_cl_top = p0 + d * s_rib_stop
    x_cl_bot = p0.x + (z_top_bot - p0.z) * (st / ct)

    top_rib_pts = [
        V(p["cylCenterXMm"], y_rib0, z_top_bot),
        V(x_cl_bot, y_rib0, z_top_bot),
        V(p_cl_top.x, y_rib0, p_cl_top.z),
        V(x_tr, y_rib0, z_top),
        V(p["cylCenterXMm"], y_rib0, z_top),
        V(p["cylCenterXMm"], y_rib0, z_top_bot),
    ]
    top_rib_face = Part.Face(Part.makePolygon(top_rib_pts))
    top_rib = top_rib_face.extrude(V(0.0, p["ribThicknessMm"], 0.0))

    # 5. Bottom central gusset rib (3 mm thick centered on Y = cylCenterYMm)
    # Upper slanted edge embedded slightly inside R10 pipe wall (between R9 bore and R10 OD)
    half_rib = p["ribThicknessMm"] / 2.0
    r_pipe = p["branchPipeOuterRadiusMm"]
    u_embed = -min(r_pipe - 0.5, math.sqrt(max(0.01, r_pipe ** 2 - half_rib ** 2)) - 0.3)
    z_bot_rib = max(0.5, p["baseThicknessMm"] - 1.0)
    x_bot_left = p0.x + ((z_bot_rib - p0.z) * st - u_embed) / ct
    z_bot_top_right = p0.z + ((p["baseLengthMm"] - p0.x) * ct + u_embed) / st

    bot_rib_pts = [
        V(x_bot_left, y_rib0, z_bot_rib),
        V(p["baseLengthMm"], y_rib0, z_bot_rib),
        V(p["baseLengthMm"], y_rib0, z_bot_top_right),
        V(x_bot_left, y_rib0, z_bot_rib),
    ]
    bot_rib_face = Part.Face(Part.makePolygon(bot_rib_pts))
    bot_rib = bot_rib_face.extrude(V(0.0, p["ribThicknessMm"], 0.0))

    return angled_pipe, flange_solid, right_ear, top_rib.fuse(bot_rib)


def _build_cutters(p: Dict[str, float]) -> List[Part.Shape]:
    """Build all subtractive bores, holes, and slots (applied after uniting solid features)."""
    V = App.Vector
    p0, e1, v, d, s_flange, s_back = _branch_frame(p)
    theta = math.radians(p["branchAngleDeg"])
    st = math.sin(theta)
    ct = math.cos(theta)

    cutters: List[Part.Shape] = []

    # 1. 4x Base corner mounting holes (Ø3 THRU concentric with R4 corners)
    L = p["baseLengthMm"]
    D = p["baseDepthMm"]
    rc = p["baseCornerRadiusMm"]
    h_base_cut = max(p["leftStepHeightMm"], p["baseThicknessMm"]) + 4.0
    for hx, hy in [(rc, rc), (L - rc, rc), (rc, D - rc), (L - rc, D - rc)]:
        cutters.append(
            Part.makeCylinder(
                p["baseCornerHoleDiaMm"] / 2.0,
                h_base_cut,
                V(hx, hy, -1.0),
                V(0.0, 0.0, 1.0),
            )
        )

    # 2. Front boss blind hole (Ø4 depth 14 from Y = 0 inward, front only)
    cutters.append(
        Part.makeCylinder(
            p["frontBlindHoleDiaMm"] / 2.0,
            p["frontBlindHoleDepthMm"] + 1.0,
            V(p["frontBossCenterXMm"], -1.0, p["frontBossCenterZMm"]),
            V(0.0, 1.0, 0.0),
        )
    )

    # 3. Left upper ear through hole (Ø3 THRU along Y)
    cutters.append(
        Part.makeCylinder(
            p["leftEarHoleDiaMm"] / 2.0,
            p["leftEarWidthYMm"] + 2.0,
            V(
                p["leftEarCornerRadiusMm"],
                p["cylCenterYMm"] - p["leftEarWidthYMm"] / 2.0 - 1.0,
                p["leftEarTopHeightMm"] - p["leftEarCornerRadiusMm"],
            ),
            V(0.0, 1.0, 0.0),
        )
    )

    # 4. Central vertical inner bore (through-all Z in [0, cylHeightMm])
    cutters.append(
        Part.makeCylinder(
            p["cylInnerRadiusMm"],
            p["cylHeightMm"] + 2.0,
            V(p["cylCenterXMm"], p["cylCenterYMm"], -1.0),
            V(0.0, 0.0, 1.0),
        )
    )

    # 5. Top transverse slot (slotWidthMm wide, slotDepthMm deep, cutting both walls along Y)
    slot_y_span = 2.0 * (p["cylOuterRadiusMm"] + 3.0)
    cutters.append(
        Part.makeBox(
            p["slotWidthMm"],
            slot_y_span,
            p["slotDepthMm"] + 2.0,
            V(
                p["cylCenterXMm"] - p["slotWidthMm"] / 2.0,
                p["cylCenterYMm"] - slot_y_span / 2.0,
                p["cylHeightMm"] - p["slotDepthMm"],
            ),
        )
    )

    # 6. 4x Angled flange mounting holes (Ø3 THRU through flange thickness)
    half_pitch = p["flangeHolePitchMm"] / 2.0
    hole_len = p["flangeThicknessMm"] + 4.0
    p_hole_plane = p0 + d * (s_back - 2.0)
    for su in (-half_pitch, half_pitch):
        for sv in (-half_pitch, half_pitch):
            origin = p_hole_plane + e1 * su + v * sv
            cutters.append(Part.makeCylinder(p["flangeHoleDiaMm"] / 2.0, hole_len, origin, d))

    # 7. Angled Ø18 bore from outside flange inward to s_stop
    s_stop = p["branchBoreStopSMm"]
    bore_origin = p0 + d * s_stop
    bore_len = (s_flange + 3.0) - s_stop
    cutters.append(Part.makeCylinder(p["branchBoreRadiusMm"], bore_len, bore_origin, d))

    # 8. Angled pipe side ear Ø3 THRU along Y spanning Y in [12, 38]
    s_ear = (p["rightEarCenterXMm"] - p0.x) * st + (p["rightEarCenterZMm"] - p0.z) * ct
    r_ear_hole = p["rightEarHoleDiaMm"] / 2.0
    # Only overshoot Y when hole clears the flange back face; otherwise span exact ear width
    overshoot = 0.5 if (s_ear + r_ear_hole < s_back - 0.1) else 0.0
    cutters.append(
        Part.makeCylinder(
            r_ear_hole,
            p["rightEarWidthYMm"] + 2.0 * overshoot,
            V(
                p["rightEarCenterXMm"],
                p["cylCenterYMm"] - p["rightEarWidthYMm"] / 2.0 - overshoot,
                p["rightEarCenterZMm"],
            ),
            V(0.0, 1.0, 0.0),
        )
    )

    return cutters


def build_shape(params: Optional[Dict[str, float]] = None) -> Part.Shape:
    """Build and return the complete watertight solid Part.Shape for Exercise 01."""
    p = dict(DEFAULT_REV1_PARAMS)
    if params:
        p.update({k: float(v) for k, v in params.items()})

    base_solid = _build_base_solid(p)
    left_ear = _build_left_ear_solid(p)
    vert_cyl = Part.makeCylinder(
        p["cylOuterRadiusMm"],
        p["cylHeightMm"],
        App.Vector(p["cylCenterXMm"], p["cylCenterYMm"], 0.0),
        App.Vector(0.0, 0.0, 1.0),
    )
    angled_pipe, flange_solid, right_ear, ribs = _build_angled_pipe_and_flange(p)

    united = base_solid.fuse([left_ear, vert_cyl, angled_pipe, flange_solid, right_ear, ribs])
    cutters = _build_cutters(p)
    final_shape = united.cut(cutters)
    final_shape = final_shape.removeSplitter()
    if len(final_shape.Solids) == 1:
        final_shape = final_shape.Solids[0]
    return final_shape


def sync_spreadsheet(doc: App.Document, params: Dict[str, float]) -> Any:
    """Create or update the `Parameters` Spreadsheet inside `doc` with aliases for all keys."""
    sheet = doc.getObject("Parameters")
    if sheet is None:
        sheet = doc.addObject("Spreadsheet::Sheet", "Parameters")
        sheet.Label = "Parameters"

    sheet.set("A1", "Parameter")
    sheet.set("B1", "ValueMmOrDeg")

    for idx, key in enumerate(PARAM_KEYS, start=2):
        val = float(params[key])
        sheet.set(f"A{idx}", key)
        sheet.set(f"B{idx}", f"{val}")
        sheet.setAlias(f"B{idx}", key)

    doc.recompute()
    return sheet


def read_spreadsheet_params(doc: App.Document) -> Dict[str, float]:
    """Read all named parameters back from the document's `Parameters` Spreadsheet."""
    sheet = doc.getObject("Parameters")
    if sheet is None:
        raise RuntimeError("Document has no `Parameters` spreadsheet.")
    out: Dict[str, float] = {}
    for key in PARAM_KEYS:
        out[key] = float(sheet.get(key))
    return out


def build_or_update_document(
    doc: App.Document,
    params: Optional[Dict[str, float]] = None,
    part_name: str = "Exercise01_Part",
) -> Tuple[Any, Dict[str, Any]]:
    """Sync parameters into the document's Spreadsheet, regenerate the Part, and verify B-Rep."""
    if params is not None:
        merged = dict(DEFAULT_REV1_PARAMS)
        merged.update({k: float(v) for k, v in params.items()})
        sync_spreadsheet(doc, merged)
    active_params = read_spreadsheet_params(doc)

    shape = build_shape(active_params)
    obj = doc.getObject(part_name)
    if obj is None:
        obj = doc.addObject("Part::Feature", part_name)
        obj.Label = part_name
    obj.Shape = shape
    doc.recompute()

    metrics = verify_shape(obj.Shape, active_params)
    return obj, metrics


def apply_overrides(
    doc: App.Document,
    overrides: Dict[str, float],
    part_name: str = "Exercise01_Part",
) -> Tuple[Any, Dict[str, Any]]:
    """Update only the specified ECO parameters in `Parameters` and regenerate cleanly."""
    sheet = doc.getObject("Parameters")
    if sheet is None:
        raise RuntimeError("Document has no `Parameters` spreadsheet.")
    for key, val in overrides.items():
        if key not in PARAM_KEYS:
            raise KeyError(f"Unknown parameter: {key}")
        row = PARAM_KEYS.index(key) + 2
        sheet.set(f"B{row}", f"{float(val)}")
    doc.recompute()
    return build_or_update_document(doc, params=None, part_name=part_name)


def verify_shape(shape: Part.Shape, p: Dict[str, float]) -> Dict[str, Any]:
    """Compute exact B-Rep metrics and geometric sanity checks for the solid."""
    V = App.Vector
    bb = shape.BoundBox
    solids = shape.Solids
    com = solids[0].CenterOfMass if len(solids) == 1 else V(0.0, 0.0, 0.0)

    # Sanity checks: probe points that MUST be air (False) vs solid material (True)
    p0, e1, v, d, s_flange, s_back = _branch_frame(p)
    half_pitch = p["flangeHolePitchMm"] / 2.0
    s_flange_mid = s_flange - 0.5 * p["flangeThicknessMm"]
    rc = p["baseCornerRadiusMm"]

    probes = {
        "air_vertical_bore_center": (V(p["cylCenterXMm"], p["cylCenterYMm"], 20.0), False),
        "air_vertical_bore_bottom": (V(p["cylCenterXMm"], p["cylCenterYMm"], 2.0), False),
        "air_top_slot_front": (
            V(p["cylCenterXMm"], p["cylCenterYMm"] - p["cylOuterRadiusMm"] + 0.5, p["cylHeightMm"] - 2.0),
            False,
        ),
        "air_top_slot_back": (
            V(p["cylCenterXMm"], p["cylCenterYMm"] + p["cylOuterRadiusMm"] - 0.5, p["cylHeightMm"] - 2.0),
            False,
        ),
        "air_angled_bore_mid": (p0 + d * 30.0, False),
        "air_angled_bore_junction": (p0 + d * (p["branchBoreStopSMm"] + 3.0), False),
        "air_front_blind_hole": (V(p["frontBossCenterXMm"], 7.0, p["frontBossCenterZMm"]), False),
        "solid_back_boss_no_hole": (V(p["frontBossCenterXMm"], p["baseDepthMm"] - 7.0, p["frontBossCenterZMm"]), True),
        "air_base_hole_fl": (V(rc, rc, 2.5), False),
        "air_base_hole_fr": (V(p["baseLengthMm"] - rc, rc, 2.5), False),
        "air_base_hole_bl": (V(rc, p["baseDepthMm"] - rc, 2.5), False),
        "air_base_hole_br": (V(p["baseLengthMm"] - rc, p["baseDepthMm"] - rc, 2.5), False),
        "air_left_ear_hole": (
            V(p["leftEarCornerRadiusMm"], p["cylCenterYMm"], p["leftEarTopHeightMm"] - p["leftEarCornerRadiusMm"]),
            False,
        ),
        "air_right_ear_hole_front": (
            V(p["rightEarCenterXMm"], p["cylCenterYMm"] - p["rightEarWidthYMm"] / 2.0 + 1.0, p["rightEarCenterZMm"]),
            False,
        ),
        "air_flange_hole_1": (p0 + d * s_flange_mid + e1 * half_pitch + v * half_pitch, False),
        "air_flange_hole_2": (p0 + d * s_flange_mid - e1 * half_pitch + v * half_pitch, False),
        "air_flange_hole_3": (p0 + d * s_flange_mid + e1 * half_pitch - v * half_pitch, False),
        "air_flange_hole_4": (p0 + d * s_flange_mid - e1 * half_pitch - v * half_pitch, False),
        "solid_left_ledge": (V(4.0, 25.0, 12.0), True),
        "solid_right_base": (V(55.0, 10.0, p["baseThicknessMm"] * 0.5), True),
        "solid_top_gusset_rib": (V(45.0, p["cylCenterYMm"], 34.0), True),
        "solid_bottom_gusset_rib": (V(62.0, p["cylCenterYMm"], p["baseThicknessMm"] + 4.0), True),
        "solid_flange_body": (p0 + d * s_flange_mid + e1 * 13.0, True),
        "solid_vert_cyl_wall": (
            V(p["cylCenterXMm"] - 0.5 * (p["cylOuterRadiusMm"] + p["cylInnerRadiusMm"]), p["cylCenterYMm"], 35.0),
            True,
        ),
    }

    probe_results: Dict[str, bool] = {}
    all_probes_ok = True
    for name, (pt, expected) in probes.items():
        actual = bool(shape.isInside(pt, 1e-4, True))
        ok = actual == expected
        probe_results[name] = ok
        if not ok:
            all_probes_ok = False

    return {
        "solidCount": len(solids),
        "isValid": bool(shape.isValid()) and (len(solids) == 1 and bool(solids[0].isValid())),
        "isClosed": bool(solids[0].isClosed()) if len(solids) == 1 else False,
        "faces": len(shape.Faces),
        "edges": len(shape.Edges),
        "vertices": len(shape.Vertexes),
        "bbox": {
            "xmin": round(bb.XMin, 6),
            "xmax": round(bb.XMax, 6),
            "ymin": round(bb.YMin, 6),
            "ymax": round(bb.YMax, 6),
            "zmin": round(bb.ZMin, 6),
            "zmax": round(bb.ZMax, 6),
            "dx": round(bb.XLength, 6),
            "dy": round(bb.YLength, 6),
            "dz": round(bb.ZLength, 6),
        },
        "volumeMm3": round(float(shape.Volume), 6),
        "surfaceAreaMm2": round(float(shape.Area), 6),
        "centerOfMassMm": {
            "x": round(float(com.x), 6),
            "y": round(float(com.y), 6),
            "z": round(float(com.z), 6),
        },
        "featureProbesAllPassed": all_probes_ok,
        "featureProbes": probe_results,
    }


def export_artifacts(
    doc: App.Document,
    obj: Any,
    out_dir: str,
    rev_tag: str = "Rev1",
) -> Dict[str, str]:
    """Save .FCStd and .step artifacts into out_dir."""
    os.makedirs(out_dir, exist_ok=True)
    fcstd_path = os.path.join(out_dir, f"Exercise01_{rev_tag}.FCStd")
    step_path = os.path.join(out_dir, f"Exercise01_{rev_tag}.step")
    doc.saveAs(fcstd_path)
    Part.export([obj], step_path)
    return {"fcstd": fcstd_path, "step": step_path}
