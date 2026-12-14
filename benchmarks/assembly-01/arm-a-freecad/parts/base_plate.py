"""Parametric FreeCAD part module for base_plate (Assembly 01, Arm A)."""

import math
import FreeCAD
import Part


def _make_rounded_rect_prism(x0, y0, x1, y1, radius, z0, z1):
    """Construct a Z-extruded rounded rectangle solid from exact lines and arcs."""
    if x1 <= x0 or y1 <= y0 or z1 <= z0:
        raise ValueError("Invalid prism bounds")
    if radius <= 0.0 or 2.0 * radius >= min(x1 - x0, y1 - y0):
        raise ValueError(f"Invalid corner radius {radius} for rectangle")

    r = float(radius)
    s = r * math.sqrt(0.5)
    z0 = float(z0)
    z1 = float(z1)

    v = FreeCAD.Vector
    p_bot_l = v(x0 + r, y0, z0)
    p_bot_r = v(x1 - r, y0, z0)
    p_rgt_b = v(x1, y0 + r, z0)
    p_rgt_t = v(x1, y1 - r, z0)
    p_top_r = v(x1 - r, y1, z0)
    p_top_l = v(x0 + r, y1, z0)
    p_lft_t = v(x0, y1 - r, z0)
    p_lft_b = v(x0, y0 + r, z0)

    m_br = v(x1 - r + s, y0 + r - s, z0)
    m_tr = v(x1 - r + s, y1 - r + s, z0)
    m_tl = v(x0 + r - s, y1 - r + s, z0)
    m_bl = v(x0 + r - s, y0 + r - s, z0)

    edges = [
        Part.LineSegment(p_bot_l, p_bot_r).toShape(),
        Part.Arc(p_bot_r, m_br, p_rgt_b).toShape(),
        Part.LineSegment(p_rgt_b, p_rgt_t).toShape(),
        Part.Arc(p_rgt_t, m_tr, p_top_r).toShape(),
        Part.LineSegment(p_top_r, p_top_l).toShape(),
        Part.Arc(p_top_l, m_tl, p_lft_t).toShape(),
        Part.LineSegment(p_lft_t, p_lft_b).toShape(),
        Part.Arc(p_lft_b, m_bl, p_bot_l).toShape(),
    ]
    wire = Part.Wire(edges)
    face = Part.Face(wire)
    prism = face.extrude(v(0.0, 0.0, z1 - z0))
    return prism


def build_part(params=None):
    """Build the base_plate solid and owned mate connectors.

    Parameters
    ----------
    params : dict, optional
        Parameter overrides. Supported keys:
        - ``baseThicknessMm`` (float, default 12.0): Plate thickness along +Z (mm).

    Returns
    -------
    tuple[Part.Solid, dict]
        ``(solid, connectors_dict)`` in the part's local frame.
    """
    cfg = dict(params) if params else {}
    base_thickness = float(cfg.get("baseThicknessMm", 12.0))
    if base_thickness <= 0.0:
        raise ValueError(f"baseThicknessMm must be positive, got {base_thickness}")

    # Outer plate: X in [0, 120], Y in [0, 80], Z in [0, baseThicknessMm], 4 x R6.00 corners
    plate = _make_rounded_rect_prism(0.0, 0.0, 120.0, 80.0, 6.0, 0.0, base_thickness)

    # Over-extruded cutting tools to avoid coplanar boolean edge cases
    z_cut0 = -2.0
    z_cut1 = base_thickness + 2.0
    cut_height = z_cut1 - z_cut0
    z_dir = FreeCAD.Vector(0.0, 0.0, 1.0)

    cutters = []

    # 4 x D6.00 THRU corner mounting holes
    corner_holes = [(8.0, 8.0), (112.0, 8.0), (8.0, 72.0), (112.0, 72.0)]
    for cx, cy in corner_holes:
        cutters.append(
            Part.makeCylinder(3.0, cut_height, FreeCAD.Vector(cx, cy, z_cut0), z_dir)
        )

    # 4 x D5.00 THRU pillow-block bolt holes
    pillow_holes = [(22.0, 20.0), (22.0, 60.0), (98.0, 20.0), (98.0, 60.0)]
    for cx, cy in pillow_holes:
        cutters.append(
            Part.makeCylinder(2.5, cut_height, FreeCAD.Vector(cx, cy, z_cut0), z_dir)
        )

    # Center weight-relief cutout: 40 x 30 mm (X in [40, 80], Y in [25, 55]), 4 x R5.00 corners
    cutters.append(_make_rounded_rect_prism(40.0, 25.0, 80.0, 55.0, 5.0, z_cut0, z_cut1))

    result = plate.cut(Part.makeCompound(cutters))
    if len(result.Solids) != 1:
        raise RuntimeError(
            f"Expected exactly 1 solid for base_plate, got {len(result.Solids)}"
        )

    solid = result.Solids[0]
    if not solid.isValid():
        raise RuntimeError("Generated base_plate solid failed OCCT isValid() check")

    connectors = {
        "MC_LEFT_MOUNT": {
            "origin": (22.0, 40.0, base_thickness),
            "zAxis": (0.0, 0.0, 1.0),
            "xAxis": (1.0, 0.0, 0.0),
        },
        "MC_RIGHT_MOUNT": {
            "origin": (98.0, 40.0, base_thickness),
            "zAxis": (0.0, 0.0, 1.0),
            "xAxis": (1.0, 0.0, 0.0),
        },
        "MC_ORIGIN": {
            "origin": (0.0, 0.0, 0.0),
            "zAxis": (0.0, 0.0, 1.0),
            "xAxis": (1.0, 0.0, 0.0),
        },
    }

    return solid, connectors
