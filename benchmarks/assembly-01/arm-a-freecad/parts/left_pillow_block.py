"""Parametric FreeCAD Part builder for `left_pillow_block` (Arm A benchmark).

Local frame (units: mm):
- Foot bottom at Z = 0, centered at (X = 0, Y = 0).
- Base foot flange: X in [-12, +12], Y in [-28, +28], Z in [0, 10], 4 x R4 vertical corner fillets.
- Foot mounting holes: 2 x Dia 5.00 THRU along Z at (0, -20) and (0, +20).
- Upright tower & arch: X in [-12, +12], Y in [-18, +18], Z in [0, 34] united with
  horizontal cylinder along X of R18.00 centered at (Y = 0, Z = 34) (crest at Z = 52).
- Bearing bore: Dia 16.00 THRU (R8.00) along X centered at (Y = 0, Z = 34).
- Top oil port: Dia 4.00 vertical hole (R2.00) at (X = 0, Y = 0) piercing arch crest
  into top of bearing bore (cutter Z in [34, 56]).
"""

import FreeCAD
import Part

DEFAULT_PARAMS = {
    "width_x": 24.0,
    "flange_len_y": 56.0,
    "flange_h_z": 10.0,
    "flange_fillet_r": 4.0,
    "mount_hole_d": 5.0,
    "mount_hole_y": 20.0,
    "tower_len_y": 36.0,
    "bore_z": 34.0,
    "arch_r": 18.0,
    "bore_d": 16.0,
    "oil_port_d": 4.0,
}


def _make_flange(width_x, flange_len_y, flange_h_z, fillet_r):
    """Build the base foot flange with 4 vertical corner fillets."""
    box = Part.makeBox(
        width_x,
        flange_len_y,
        flange_h_z,
        FreeCAD.Vector(-width_x / 2.0, -flange_len_y / 2.0, 0.0),
    )
    if fillet_r > 0.0:
        vertical_edges = []
        for edge in box.Edges:
            if len(edge.Vertexes) == 2:
                p0 = edge.Vertexes[0].Point
                p1 = edge.Vertexes[1].Point
                if abs(p0.x - p1.x) < 1e-6 and abs(p0.y - p1.y) < 1e-6:
                    vertical_edges.append(edge)
        return box.makeFillet(fillet_r, vertical_edges)
    return box


def _make_upright_arch(width_x, tower_len_y, bore_z, arch_r, overlap_z):
    """Build the upright tower + R18 arch as a single extruded YZ tombstone profile.

    Starting at overlap_z (strictly inside the foot flange) avoids coplanar Z = 0
    overlap while remaining mathematically identical to the Z in [0, 34] union.
    Using a single upper semicircular arc keeps the arch crest at (Y = 0, Z = 52)
    free of cylinder seam edges.
    """
    half_x = width_x / 2.0
    half_y = tower_len_y / 2.0
    crest_z = bore_z + arch_r

    if abs(half_y - arch_r) < 1e-6:
        p1 = FreeCAD.Vector(-half_x, -half_y, overlap_z)
        p2 = FreeCAD.Vector(-half_x, half_y, overlap_z)
        p3 = FreeCAD.Vector(-half_x, half_y, bore_z)
        p_top = FreeCAD.Vector(-half_x, 0.0, crest_z)
        p4 = FreeCAD.Vector(-half_x, -half_y, bore_z)

        e1 = Part.makeLine(p1, p2)
        e2 = Part.makeLine(p2, p3)
        e3 = Part.Arc(p3, p_top, p4).toShape()
        e4 = Part.makeLine(p4, p1)
        wire = Part.Wire([e1, e2, e3, e4])
        face = Part.Face(wire)
        return face.extrude(FreeCAD.Vector(width_x, 0.0, 0.0))

    # Fallback for non-tangent parametric overrides
    tower = Part.makeBox(
        width_x,
        tower_len_y,
        bore_z - overlap_z,
        FreeCAD.Vector(-half_x, -half_y, overlap_z),
    )
    arch = Part.makeCylinder(
        arch_r,
        width_x,
        FreeCAD.Vector(-half_x, 0.0, bore_z),
        FreeCAD.Vector(1.0, 0.0, 0.0),
    )
    return tower.fuse(arch).removeSplitter()


def build_part(params=None):
    """Build the `left_pillow_block` solid and owned mate connectors.

    Returns:
        tuple[Part.Solid, dict]: (solid, connectors_dict)
    """
    p = dict(DEFAULT_PARAMS)
    if params:
        p.update(params)

    width_x = float(p["width_x"])
    flange_len_y = float(p["flange_len_y"])
    flange_h_z = float(p["flange_h_z"])
    fillet_r = float(p["flange_fillet_r"])
    mount_hole_r = float(p["mount_hole_d"]) / 2.0
    mount_hole_y = float(p["mount_hole_y"])
    tower_len_y = float(p["tower_len_y"])
    bore_z = float(p["bore_z"])
    arch_r = float(p["arch_r"])
    bore_r = float(p["bore_d"]) / 2.0
    oil_r = float(p["oil_port_d"]) / 2.0

    crest_z = bore_z + arch_r
    overlap_z = flange_h_z * 0.5

    # 1. Base foot flange + upright tower & arch
    flange = _make_flange(width_x, flange_len_y, flange_h_z, fillet_r)
    upright = _make_upright_arch(width_x, tower_len_y, bore_z, arch_r, overlap_z)
    body = flange.fuse(upright).removeSplitter()

    # 2. Bearing bore (Dia 16 THRU along X centered at Y = 0, Z = 34)
    # Construct along +Z and rotate +90 deg about Y so the cylinder seam faces -Z
    # (bottom of bore), keeping the top oil-port intersection completely seam-free.
    bore_len = width_x + 4.0
    bore_cutter = Part.makeCylinder(bore_r, bore_len)
    bore_cutter.rotate(FreeCAD.Vector(0.0, 0.0, 0.0), FreeCAD.Vector(0.0, 1.0, 0.0), 90.0)
    bore_cutter.translate(FreeCAD.Vector(-width_x / 2.0 - 2.0, 0.0, bore_z))
    body = body.cut(bore_cutter)

    # 3. Top oil port (Dia 4 vertical hole from bore top into arch crest; cutter Z in [34, 56])
    oil_z_start = bore_z
    oil_z_end = crest_z + 4.0
    oil_cutter = Part.makeCylinder(
        oil_r,
        oil_z_end - oil_z_start,
        FreeCAD.Vector(0.0, 0.0, oil_z_start),
        FreeCAD.Vector(0.0, 0.0, 1.0),
    )
    body = body.cut(oil_cutter)

    # 4. Foot mounting holes (2 x Dia 5 THRU along Z at (0, -20) and (0, +20))
    # Span Z from -2 to crest_z + 4 for clean through-all bolt clearance (since
    # mount_hole_y - mount_hole_r = 17.5 mm slightly overlaps the tower wall at Y = 18.0 mm).
    mount_z_start = -2.0
    mount_z_len = (crest_z + 4.0) - mount_z_start
    for y_sign in (-1.0, 1.0):
        hole_cutter = Part.makeCylinder(
            mount_hole_r,
            mount_z_len,
            FreeCAD.Vector(0.0, y_sign * mount_hole_y, mount_z_start),
            FreeCAD.Vector(0.0, 0.0, 1.0),
        )
        body = body.cut(hole_cutter)

    body = body.removeSplitter()

    if len(body.Solids) != 1:
        raise RuntimeError(
            f"left_pillow_block expected exactly 1 solid, got {len(body.Solids)}"
        )

    solid = body.Solids[0]
    if not solid.isValid():
        raise RuntimeError("left_pillow_block produced an invalid Part.Solid")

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
