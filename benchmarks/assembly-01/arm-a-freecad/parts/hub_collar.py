import math
import FreeCAD
import Part


DEFAULT_PARAMS = {
    "outer_diameter": 44.0,
    "width": 20.0,
    "groove_diameter": 38.0,
    "groove_width": 6.0,
    "bore_diameter": 22.0,
    "bolt_circle_diameter": 32.0,
    "bolt_hole_diameter": 4.0,
    "bolt_angles_deg": (45.0, 135.0, 225.0, 315.0),
    "cross_pin_diameter": 4.0,
}


def build_part(params=None):
    """Build the hub_collar solid and owned mate connectors in its local frame.

    Local frame:
        Centered at (0, 0, 0) with bore axis along +Z (Z in [-width/2, +width/2]).

    Returns:
        tuple[Part.Solid, dict]: (solid, connectors)
    """
    p = dict(DEFAULT_PARAMS)
    if params:
        p.update(params)

    outer_r = float(p["outer_diameter"]) / 2.0
    width = float(p["width"])
    half_w = width / 2.0
    groove_r = float(p["groove_diameter"]) / 2.0
    groove_w = float(p["groove_width"])
    half_gw = groove_w / 2.0
    bore_r = float(p["bore_diameter"]) / 2.0
    bcd_r = float(p["bolt_circle_diameter"]) / 2.0
    bolt_r = float(p["bolt_hole_diameter"]) / 2.0
    bolt_angles_deg = tuple(p["bolt_angles_deg"])
    pin_r = float(p["cross_pin_diameter"]) / 2.0

    z_axis = FreeCAD.Vector(0.0, 0.0, 1.0)
    x_axis = FreeCAD.Vector(1.0, 0.0, 0.0)

    # Rotate Z-axis cylinders by 90 deg so their seam edge lies on +Y,
    # clear of the X-axis radial cross-pin hole while preserving exact axis-aligned bbox.
    seam_placement = FreeCAD.Placement(
        FreeCAD.Vector(0.0, 0.0, 0.0), FreeCAD.Rotation(z_axis, 90.0)
    )

    # 1. Outer pulley collar base cylinder: Ø44.00 (R22.00) across Z in [-10, +10].
    outer_cyl = Part.makeCylinder(
        outer_r, width, FreeCAD.Vector(0.0, 0.0, -half_w), z_axis
    )
    outer_cyl.Placement = seam_placement

    # 2. Central circumferential groove: cut OD down to Ø38.00 (R19.00) across Z in [-3, +3].
    groove_outer = Part.makeCylinder(
        outer_r + 4.0, groove_w, FreeCAD.Vector(0.0, 0.0, -half_gw), z_axis
    )
    groove_outer.Placement = seam_placement
    groove_inner = Part.makeCylinder(
        groove_r, groove_w + 4.0, FreeCAD.Vector(0.0, 0.0, -half_gw - 2.0), z_axis
    )
    groove_inner.Placement = seam_placement
    groove_ring = groove_outer.cut(groove_inner)

    shape = outer_cyl.cut(groove_ring)

    # 3. Central bore: Ø22.00 (R11.00) THRU along Z.
    thru_z_len = width + 4.0
    bore_cyl = Part.makeCylinder(
        bore_r, thru_z_len, FreeCAD.Vector(0.0, 0.0, -half_w - 2.0), z_axis
    )
    bore_cyl.Placement = seam_placement
    shape = shape.cut(bore_cyl)

    # 4. 4x Axial Bolt Circle Holes: Ø4.00 THRU along Z on Ø32.00 (R16.00) PCD
    # at 45, 135, 225, 315 degrees.
    bolt_cutters = []
    for angle_deg in bolt_angles_deg:
        rad = math.radians(angle_deg)
        cx = bcd_r * math.cos(rad)
        cy = bcd_r * math.sin(rad)
        hole = Part.makeCylinder(
            bolt_r, thru_z_len, FreeCAD.Vector(cx, cy, -half_w - 2.0), z_axis
        )
        bolt_cutters.append(hole)

    if bolt_cutters:
        shape = shape.cut(Part.makeCompound(bolt_cutters))

    # 5. Radial Cross-Pin Hole: Ø4.00 (R2.00) THRU along X (X in [-25, +25]) at (Y=0, Z=0).
    pin_half_len = outer_r + 3.0
    pin_cyl = Part.makeCylinder(
        pin_r, 2.0 * pin_half_len, FreeCAD.Vector(-pin_half_len, 0.0, 0.0), x_axis
    )
    shape = shape.cut(pin_cyl)

    shape = shape.removeSplitter()

    if len(shape.Solids) != 1:
        raise RuntimeError(f"Expected 1 solid for hub_collar, got {len(shape.Solids)}")

    solid = shape.Solids[0]
    if not solid.isValid():
        raise RuntimeError("Generated hub_collar solid is not valid")

    connectors = {
        "MC_BORE_CENTER": {
            "origin": (0.0, 0.0, 0.0),
            "zAxis": (0.0, 0.0, 1.0),
            "xAxis": (1.0, 0.0, 0.0),
        }
    }

    return solid, connectors
