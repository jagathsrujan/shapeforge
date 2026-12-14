"""drive_shaft part module for Assembly01_FreeCAD (Arm A benchmark).

Local frame:
- Shaft axis along +Z centered at (X = 0, Y = 0).
- Z = 0 corresponds to the center of the left pillow-block bore (MC_LEFT_JOURNAL).
- Units: millimeters (mm).
"""

import FreeCAD as App
import Part


DEFAULT_PARAMS = {
    "z_left_end": -18.0,
    "z_shoulder_start": 12.0,
    "z_shoulder_end": 64.0,
    "z_right_end": 98.0,
    "journal_radius": 8.0,      # Ø16.00 mm
    "shoulder_radius": 11.0,    # Ø22.00 mm
    "end_chamfer": 1.0,         # 1.00 mm x 45 deg
    "keyway_width": 4.0,        # Y in [-2, +2]
    "keyway_x_floor": 9.0,      # 2 mm deep from R11 down to X = +9
    "keyway_x_outer": 15.0,     # Cleanly clears R11 OD
    "keyway_z_start": 22.0,     # Z in [+22, +54] (32 mm long)
    "keyway_z_end": 54.0,
    "pin_hole_radius": 2.0,     # Ø4.00 mm THRU along X
    "pin_hole_z": 38.0,         # Centered at (Y = 0, Z = 38)
    "pin_hole_x_half": 15.0,    # Cutter spans X in [-15, +15]
}


def build_part(params=None):
    """Build the drive_shaft solid and its owned mate connectors.

    Args:
        params: Optional dictionary overriding keys in DEFAULT_PARAMS.

    Returns:
        tuple[Part.Solid, dict]: (solid, connectors_dict)
    """
    p = dict(DEFAULT_PARAMS)
    if params:
        p.update(params)

    z0 = float(p["z_left_end"])
    z1 = float(p["z_shoulder_start"])
    z2 = float(p["z_shoulder_end"])
    z3 = float(p["z_right_end"])
    r_j = float(p["journal_radius"])
    r_s = float(p["shoulder_radius"])
    ch = float(p["end_chamfer"])

    # Closed 2D meridian profile in the -Y half of the YZ plane (X = 0, Y <= 0).
    # Placing the revolution seam along (X = 0, Y = -R) keeps it clear of both
    # the +X keyway slot and the X-axis cross-pin hole.
    profile_pts = [
        App.Vector(0.0, 0.0, z0),
        App.Vector(0.0, -(r_j - ch), z0),
        App.Vector(0.0, -r_j, z0 + ch),
        App.Vector(0.0, -r_j, z1),
        App.Vector(0.0, -r_s, z1),
        App.Vector(0.0, -r_s, z2),
        App.Vector(0.0, -r_j, z2),
        App.Vector(0.0, -r_j, z3 - ch),
        App.Vector(0.0, -(r_j - ch), z3),
        App.Vector(0.0, 0.0, z3),
        App.Vector(0.0, 0.0, z0),
    ]
    wire = Part.makePolygon(profile_pts)
    face = Part.Face(wire)
    shaft = face.revolve(App.Vector(0.0, 0.0, 0.0), App.Vector(0.0, 0.0, 1.0), 360.0)
    if shaft.Volume < 0.0:
        shaft.reverse()

    # Cross-pin hole: Ø4.00 THRU along X centered at (Y = 0, Z = 38).
    # Rotate cylinder 45 deg around its X axis so its seam stays off Y = +/-2.
    pin_r = float(p["pin_hole_radius"])
    pin_z = float(p["pin_hole_z"])
    pin_xh = float(p["pin_hole_x_half"])
    pin_cutter = Part.makeCylinder(
        pin_r,
        2.0 * pin_xh,
        App.Vector(-pin_xh, 0.0, pin_z),
        App.Vector(1.0, 0.0, 0.0),
    )
    pin_cutter.rotate(App.Vector(0.0, 0.0, pin_z), App.Vector(1.0, 0.0, 0.0), 45.0)
    shaft = shaft.cut(pin_cutter)

    # Axial keyway slot on central shoulder:
    # Y in [-2, +2], X in [+9, +15], Z in [+22, +54].
    kw_w = float(p["keyway_width"])
    kw_x0 = float(p["keyway_x_floor"])
    kw_x1 = float(p["keyway_x_outer"])
    kw_z0 = float(p["keyway_z_start"])
    kw_z1 = float(p["keyway_z_end"])
    keyway_cutter = Part.makeBox(
        kw_x1 - kw_x0,
        kw_w,
        kw_z1 - kw_z0,
        App.Vector(kw_x0, -0.5 * kw_w, kw_z0),
    )
    shaft = shaft.cut(keyway_cutter)

    solids = shaft.Solids
    if len(solids) != 1:
        raise RuntimeError(f"Expected 1 solid for drive_shaft, got {len(solids)}")
    solid = solids[0]
    if solid.Volume < 0.0:
        solid.reverse()
    if not solid.isValid():
        raise RuntimeError("Generated drive_shaft solid is not valid")

    connectors = {
        "MC_LEFT_JOURNAL": {
            "origin": (0.0, 0.0, 0.0),
            "zAxis": (0.0, 0.0, 1.0),
            "xAxis": (1.0, 0.0, 0.0),
        },
        "MC_HUB_MOUNT": {
            "origin": (0.0, 0.0, pin_z),
            "zAxis": (0.0, 0.0, 1.0),
            "xAxis": (1.0, 0.0, 0.0),
        },
    }
    return solid, connectors
