"""Parametric FreeCAD Part builder for `right_pillow_block` (Arm A Benchmark).

Units: millimeters (mm).
Local frame:
  - Base foot bottom at Z = 0, centered at (X = 0, Y = 0).
  - Core body spans X in [-12, +12], Y in [-28, +28], Z in [0, 52].
  - Distinct outboard retention boss on +X face: X in [+12, +16], Ø26.00 (R13.00)
    coaxial with the bearing bore at (Y = 0, Z = 34).
  - Bearing bore: Ø16.00 THRU along X (X in [-12, +16]) at (Y = 0, Z = 34).
  - Exact local bounding box: [-12, 16] x [-28, 28] x [0, 52].
"""

from __future__ import annotations

import FreeCAD
import Part

DEFAULT_PARAMS = {
    "base_x": 24.0,
    "base_y": 56.0,
    "base_z": 10.0,
    "base_corner_fillet": 4.0,
    "foot_hole_dia": 5.0,
    "foot_hole_y_offset": 20.0,
    "tower_y": 36.0,
    "bore_z": 34.0,
    "arch_radius": 18.0,
    "oil_port_dia": 4.0,
    "boss_dia": 26.0,
    "boss_length": 4.0,
    "bore_dia": 16.0,
}


def build_part(params=None):
    """Build the `right_pillow_block` solid and owned mate connectors.

    Args:
        params: Optional dictionary overriding keys in DEFAULT_PARAMS.

    Returns:
        tuple[Part.Solid, dict]: (solid, connectors_dict)
    """
    p = dict(DEFAULT_PARAMS)
    if params:
        p.update(params)

    base_x = float(p["base_x"])
    base_y = float(p["base_y"])
    base_z = float(p["base_z"])
    corner_r = float(p["base_corner_fillet"])
    foot_hole_r = float(p["foot_hole_dia"]) / 2.0
    foot_hole_y = float(p["foot_hole_y_offset"])
    tower_y = float(p["tower_y"])
    bore_z = float(p["bore_z"])
    arch_r = float(p["arch_radius"])
    oil_port_r = float(p["oil_port_dia"]) / 2.0
    boss_r = float(p["boss_dia"]) / 2.0
    boss_len = float(p["boss_length"])
    bore_r = float(p["bore_dia"]) / 2.0

    half_x = base_x / 2.0
    half_base_y = base_y / 2.0
    half_tower_y = tower_y / 2.0
    crest_z = bore_z + arch_r

    # 1. Base foot flange: X in [-12, 12], Y in [-28, 28], Z in [0, 10] with 4 x R4 vertical fillets.
    base_box = Part.makeBox(
        base_x,
        base_y,
        base_z,
        FreeCAD.Vector(-half_x, -half_base_y, 0.0),
    )
    vertical_edges = [
        e
        for e in base_box.Edges
        if len(e.Vertexes) == 2
        and abs(e.Vertexes[0].Point.x - e.Vertexes[1].Point.x) < 1e-6
        and abs(e.Vertexes[0].Point.y - e.Vertexes[1].Point.y) < 1e-6
        and abs(e.Length - base_z) < 1e-6
    ]
    if len(vertical_edges) != 4:
        raise RuntimeError(f"Expected 4 vertical edges on base flange, found {len(vertical_edges)}")
    base_flange = base_box.makeFillet(corner_r, vertical_edges)

    # 2. Upright tower & semicircular arch:
    # Rectangular tower X in [-12, 12], Y in [-18, 18], Z in [0, 34] united with
    # coaxial horizontal cylinder along X (X in [-12, 12]) of radius R18 centered at (Y=0, Z=34).
    tower_box = Part.makeBox(
        base_x,
        tower_y,
        bore_z,
        FreeCAD.Vector(-half_x, -half_tower_y, 0.0),
    )
    arch_cyl = Part.makeCylinder(
        arch_r,
        base_x,
        FreeCAD.Vector(-half_x, 0.0, bore_z),
        FreeCAD.Vector(1.0, 0.0, 0.0),
    )

    # 3. Distinct outboard retention boss on +X face: X in [12, 16], Ø26 (R13) at (Y=0, Z=34).
    # Overlap 2 mm inward (X = 10..16) so OCCT fuses with zero coplanar seam artifacts at X = 12.
    boss_overlap = 2.0
    boss_start_x = half_x - boss_overlap
    boss_cyl = Part.makeCylinder(
        boss_r,
        boss_len + boss_overlap,
        FreeCAD.Vector(boss_start_x, 0.0, bore_z),
        FreeCAD.Vector(1.0, 0.0, 0.0),
    )

    body = base_flange.fuse(tower_box).fuse(arch_cyl).fuse(boss_cyl)
    body = body.removeSplitter()

    # 4. Bearing bore: Ø16.00 THRU along X (X in [-12, 16]) centered at (Y=0, Z=34).
    bore_margin = 3.0
    bore_cutter = Part.makeCylinder(
        bore_r,
        base_x + boss_len + 2.0 * bore_margin,
        FreeCAD.Vector(-half_x - bore_margin, 0.0, bore_z),
        FreeCAD.Vector(1.0, 0.0, 0.0),
    )
    body = body.cut(bore_cutter)

    # 5. Top oil port: Ø4.00 vertical hole at (X=0, Y=0) from Z=42 to Z=52 (cutter Z=34..56).
    oil_cutter = Part.makeCylinder(
        oil_port_r,
        (crest_z + 4.0) - bore_z,
        FreeCAD.Vector(0.0, 0.0, bore_z),
        FreeCAD.Vector(0.0, 0.0, 1.0),
    )
    body = body.cut(oil_cutter)

    # 6. Foot mounting holes: 2 x Ø5.00 THRU along Z at (0, -20) and (0, +20).
    # Cut full THRU along Z (Z in [-2, crest_z + 4]) to ensure unobstructed vertical bolt passage
    # and zero coplanar seam artifacts at Z = 10.
    hole_z_min = -2.0
    hole_z_len = (crest_z + 4.0) - hole_z_min
    for y_pos in (-foot_hole_y, foot_hole_y):
        hole_cutter = Part.makeCylinder(
            foot_hole_r,
            hole_z_len,
            FreeCAD.Vector(0.0, y_pos, hole_z_min),
            FreeCAD.Vector(0.0, 0.0, 1.0),
        )
        body = body.cut(hole_cutter)

    body = body.removeSplitter()

    if len(body.Solids) != 1:
        raise RuntimeError(f"Expected exactly 1 solid, got {len(body.Solids)}")
    solid = body.Solids[0]
    if not solid.isValid():
        raise RuntimeError("Resulting right_pillow_block solid failed OCCT isValid() check")

    connectors = {
        "MC_BASE_BOTTOM": {
            "origin": (0.0, 0.0, 0.0),
            "zAxis": (0.0, 0.0, -1.0),
            "xAxis": (1.0, 0.0, 0.0),
        },
        "MC_BORE_CENTER": {
            "origin": (0.0, 0.0, bore_z),
            "zAxis": (1.0, 0.0, 0.0),
            "xAxis": (0.0, 0.0, 1.0),
        },
    }

    return solid, connectors
