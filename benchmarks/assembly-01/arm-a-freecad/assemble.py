"""
Arm A (FreeCAD MCP) — 5-Part Parallel Pillow-Block Shaft Assembly Engine
Implements 4 chained rigid Mate Connector transforms across a 3-level kinematic chain,
10-pair OCCT solid interference & touch audit, STEP/FCStd export, and clean view renders.
"""

import importlib
import json
import math
import os
import sys
import time

PARTS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "parts")
if PARTS_DIR not in sys.path:
    sys.path.insert(0, PARTS_DIR)

PART_ORDER = [
    "base_plate",
    "left_pillow_block",
    "right_pillow_block",
    "drive_shaft",
    "hub_collar",
]

PART_COLORS = {
    "base_plate": (0.36, 0.42, 0.49),
    "left_pillow_block": (0.20, 0.46, 0.74),
    "right_pillow_block": (0.16, 0.57, 0.62),
    "drive_shaft": (0.76, 0.79, 0.82),
    "hub_collar": (0.82, 0.58, 0.20),
}

MATES = [
    {
        "id": "mate_left_block",
        "type": "FASTENED",
        "movingPart": "left_pillow_block",
        "movingMC": "MC_BASE_BOTTOM",
        "fixedPart": "base_plate",
        "fixedMC": "MC_LEFT_MOUNT",
        "flipZ": True,
    },
    {
        "id": "mate_right_block",
        "type": "FASTENED",
        "movingPart": "right_pillow_block",
        "movingMC": "MC_BASE_BOTTOM",
        "fixedPart": "base_plate",
        "fixedMC": "MC_RIGHT_MOUNT",
        "flipZ": True,
    },
    {
        "id": "mate_shaft",
        "type": "REVOLUTE",
        "movingPart": "drive_shaft",
        "movingMC": "MC_LEFT_JOURNAL",
        "fixedPart": "left_pillow_block",
        "fixedMC": "MC_BORE_CENTER",
        "flipZ": False,
    },
    {
        "id": "mate_hub",
        "type": "FASTENED",
        "movingPart": "hub_collar",
        "movingMC": "MC_BORE_CENTER",
        "fixedPart": "drive_shaft",
        "fixedMC": "MC_HUB_MOUNT",
        "flipZ": False,
    },
]


def _dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def _cross(a, b):
    return (
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )


def _norm(v):
    n = math.sqrt(_dot(v, v))
    if n < 1e-12:
        raise ValueError(f"Zero-length vector: {v}")
    return (v[0] / n, v[1] / n, v[2] / n)


def _sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def _add(a, b):
    return (a[0] + b[0], a[1] + b[1], a[2] + b[2])


def _scale(v, s):
    return (v[0] * s, v[1] * s, v[2] * s)


def _mc_frame(mc, flip_z=False):
    """Return orthonormal right-handed frame (origin, xAxis, yAxis, zAxis)."""
    o = tuple(float(c) for c in mc["origin"])
    z = _norm(tuple(float(c) for c in mc["zAxis"]))
    if flip_z:
        z = (-z[0], -z[1], -z[2])
    x_raw = tuple(float(c) for c in mc["xAxis"])
    # Orthogonalize x against z
    x_proj = _sub(x_raw, _scale(z, _dot(x_raw, z)))
    x = _norm(x_proj)
    y = _cross(z, x)
    return o, x, y, z


def _mat3_mul_vec(R, v):
    return (
        R[0][0] * v[0] + R[0][1] * v[1] + R[0][2] * v[2],
        R[1][0] * v[0] + R[1][1] * v[1] + R[1][2] * v[2],
        R[2][0] * v[0] + R[2][1] * v[1] + R[2][2] * v[2],
    )


def _mat3_mul_transpose(A, B):
    """Compute A @ B^T for 3x3 matrices stored row-major."""
    out = [[0.0] * 3 for _ in range(3)]
    for i in range(3):
        for j in range(3):
            out[i][j] = A[i][0] * B[j][0] + A[i][1] * B[j][1] + A[i][2] * B[j][2]
    return out


def _frame_rot_matrix(x, y, z):
    """Columns are x, y, z."""
    return [
        [x[0], y[0], z[0]],
        [x[1], y[1], z[1]],
        [x[2], y[2], z[2]],
    ]


def compute_mate_transform(moving_mc, fixed_mc, flip_z=False):
    """
    Compute rigid transform (R, t) that aligns moving_mc onto fixed_mc
    (with 180 deg flip about fixed xAxis when flip_z=True).
    """
    om, xm, ym, zm = _mc_frame(moving_mc, flip_z=False)
    ot, xt, yt, zt = _mc_frame(fixed_mc, flip_z=flip_z)

    Rm = _frame_rot_matrix(xm, ym, zm)
    Rt = _frame_rot_matrix(xt, yt, zt)
    R = _mat3_mul_transpose(Rt, Rm)
    t = _sub(ot, _mat3_mul_vec(R, om))
    return R, t


def transform_mc(mc, R, t):
    """Propagate an owned Mate Connector through rigid transform (R, t)."""
    o = _add(_mat3_mul_vec(R, mc["origin"]), t)
    z = _norm(_mat3_mul_vec(R, mc["zAxis"]))
    x = _norm(_mat3_mul_vec(R, mc["xAxis"]))
    return {"origin": o, "zAxis": z, "xAxis": x}


def rt_to_freecad_placement(FreeCAD, R, t):
    mat = FreeCAD.Matrix(
        R[0][0], R[0][1], R[0][2], t[0],
        R[1][0], R[1][1], R[1][2], t[1],
        R[2][0], R[2][1], R[2][2], t[2],
        0.0, 0.0, 0.0, 1.0,
    )
    return FreeCAD.Placement(mat)


def _identity_rt():
    return (
        [[1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]],
        (0.0, 0.0, 0.0),
    )


def _bbox_dict(bb):
    return {
        "xMin": round(float(bb.XMin), 6),
        "xMax": round(float(bb.XMax), 6),
        "yMin": round(float(bb.YMin), 6),
        "yMax": round(float(bb.YMax), 6),
        "zMin": round(float(bb.ZMin), 6),
        "zMax": round(float(bb.ZMax), 6),
        "xLen": round(float(bb.XLength), 6),
        "yLen": round(float(bb.YLength), 6),
        "zLen": round(float(bb.ZLength), 6),
    }


def _load_part_module(part_id):
    if part_id in sys.modules:
        return importlib.reload(sys.modules[part_id])
    return importlib.import_module(part_id)


def render_clean_views(doc_name, out_dir, prefix):
    """Render clean Isometric, Front, and Top views with animation disabled & Qt flushed."""
    import FreeCAD
    import FreeCADGui
    try:
        from PySide6 import QtWidgets
    except ImportError:
        from PySide2 import QtWidgets
    os.makedirs(out_dir, exist_ok=True)

    # Disable view animation
    pref = FreeCAD.ParamGet("User parameter:BaseApp/Preferences/View")
    pref.SetBool("EnableAnimation", False)

    FreeCAD.setActiveDocument(doc_name)
    gui_doc = FreeCADGui.getDocument(doc_name)
    view = gui_doc.activeView()

    # Clear selection & preselection
    FreeCADGui.Selection.clearSelection()
    FreeCADGui.Selection.clearPreselection()

    view_specs = [
        ("iso", lambda v: v.viewIsometric()),
        ("front", lambda v: v.viewFront()),
        ("top", lambda v: v.viewTop()),
    ]
    paths = {}
    for suffix, fn in view_specs:
        FreeCADGui.Selection.clearSelection()
        FreeCADGui.Selection.clearPreselection()
        fn(view)
        view.fitAll()
        for _ in range(5):
            QtWidgets.QApplication.processEvents()
            time.sleep(0.05)
        img_path = os.path.join(out_dir, f"{prefix}_{suffix}.png")
        view.saveImage(img_path, 1280, 960, "White")
        for _ in range(2):
            QtWidgets.QApplication.processEvents()
        paths[suffix] = img_path
    return paths


def run_assembly(
    revision_label,
    out_dir,
    doc_name="Assembly01_FreeCAD",
    part_params=None,
    reload_only=None,
    cached_local_parts=None,
):
    """
    Build or reuse local parts, solve 4 chained mates, update FreeCAD doc,
    run 10-pair OCCT clash audit, export FCStd & STEP, and render 3 views.
    """
    import FreeCAD
    import FreeCADGui
    import Part

    t0 = time.time()
    part_params = part_params or {}
    os.makedirs(out_dir, exist_ok=True)

    doc = FreeCAD.getDocument(doc_name)
    if doc is None:
        doc = FreeCAD.newDocument(doc_name)
    FreeCAD.setActiveDocument(doc_name)

    local_solids = {}
    local_mcs = {}

    for pid in PART_ORDER:
        if cached_local_parts is not None and reload_only is not None and pid not in reload_only:
            solid, mcs = cached_local_parts[pid]
            local_solids[pid] = solid.copy()
            local_mcs[pid] = json.loads(json.dumps(mcs))
        else:
            mod = _load_part_module(pid)
            p_arg = part_params.get(pid)
            solid, mcs = mod.build_part(p_arg)
            local_solids[pid] = solid
            local_mcs[pid] = mcs

    # Step 1: Solve 4 chained rigid Mate Connector transforms
    world_transforms = {"base_plate": _identity_rt()}
    world_mcs = {
        "base_plate": {
            mc_name: transform_mc(mc, *world_transforms["base_plate"])
            for mc_name, mc in local_mcs["base_plate"].items()
        }
    }
    mate_trace = []

    for mate in MATES:
        m_part = mate["movingPart"]
        m_mc_name = mate["movingMC"]
        f_part = mate["fixedPart"]
        f_mc_name = mate["fixedMC"]
        flip_z = bool(mate["flipZ"])

        moving_mc = local_mcs[m_part][m_mc_name]
        fixed_mc_world = world_mcs[f_part][f_mc_name]
        R, t = compute_mate_transform(moving_mc, fixed_mc_world, flip_z=flip_z)
        world_transforms[m_part] = (R, t)

        # Propagate ALL owned Mate Connectors of m_part rigidly into world space
        world_mcs[m_part] = {
            mc_name: transform_mc(mc, R, t)
            for mc_name, mc in local_mcs[m_part].items()
        }
        mate_trace.append({
            "id": mate["id"],
            "type": mate["type"],
            "moving": f"{m_part}:{m_mc_name}",
            "fixed": f"{f_part}:{f_mc_name}",
            "flipZ": flip_z,
            "translationMm": [round(c, 6) for c in t],
            "fixedWorldOriginMm": [round(c, 6) for c in fixed_mc_world["origin"]],
            "propagatedMovingOriginMm": [
                round(c, 6) for c in world_mcs[m_part][m_mc_name]["origin"]
            ],
        })

    # Step 2: Update FreeCAD document objects & world shapes
    world_shapes = {}
    fc_objs = []
    part_metrics = {}
    total_volume = 0.0
    total_area = 0.0
    global_bb = FreeCAD.BoundBox()

    for pid in PART_ORDER:
        R, t = world_transforms[pid]
        pl = rt_to_freecad_placement(FreeCAD, R, t)

        obj = doc.getObject(pid)
        if obj is None:
            obj = doc.addObject("Part::Feature", pid)

        # Only overwrite base Shape when rebuilt or missing; always update Placement
        if (
            reload_only is None
            or pid in reload_only
            or obj.Shape is None
            or obj.Shape.isNull()
        ):
            obj.Shape = local_solids[pid].copy()
        obj.Placement = pl

        # Style color cleanly
        if hasattr(obj, "ViewObject") and obj.ViewObject is not None:
            obj.ViewObject.ShapeColor = PART_COLORS[pid]
            obj.ViewObject.Visibility = True
            if hasattr(obj.ViewObject, "DisplayMode"):
                obj.ViewObject.DisplayMode = "Flat Lines"

        fc_objs.append(obj)

    doc.recompute()

    for pid, obj in zip(PART_ORDER, fc_objs):
        shp = obj.Shape
        world_shapes[pid] = shp
        solids_count = len(shp.Solids)
        is_valid = bool(shp.isValid())
        vol = float(shp.Volume)
        area = float(shp.Area)
        bb = shp.optimalBoundingBox(False, False)
        global_bb.add(bb)
        total_volume += vol
        total_area += area
        part_metrics[pid] = {
            "solids": solids_count,
            "isValid": is_valid,
            "volumeMm3": round(vol, 6),
            "areaMm2": round(area, 6),
            "worldBbox": _bbox_dict(bb),
            "placementTranslationMm": [
                round(float(obj.Placement.Base.x), 6),
                round(float(obj.Placement.Base.y), 6),
                round(float(obj.Placement.Base.z), 6),
            ],
            "worldConnectors": {
                k: {
                    "origin": [round(c, 6) for c in v["origin"]],
                    "zAxis": [round(c, 6) for c in v["zAxis"]],
                    "xAxis": [round(c, 6) for c in v["xAxis"]],
                }
                for k, v in world_mcs[pid].items()
            },
        }

    # Step 3: Exact 10-pair OCCT solid interference audit
    pair_results = []
    interfere_pairs = 0
    touch_pairs = 0
    clear_pairs = 0

    for i in range(len(PART_ORDER)):
        for j in range(i + 1, len(PART_ORDER)):
            pa = PART_ORDER[i]
            pb = PART_ORDER[j]
            sa = world_shapes[pa]
            sb = world_shapes[pb]
            common = sa.common(sb)
            c_vol = float(common.Volume)
            dist = float(sa.distToShape(sb)[0])
            if c_vol > 1e-3:
                status = "INTERFERE"
                interfere_pairs += 1
            elif dist < 1e-3:
                status = "TOUCH"
                touch_pairs += 1
            else:
                status = "CLEAR"
                clear_pairs += 1
            pair_results.append({
                "pair": [pa, pb],
                "commonVolumeMm3": round(c_vol, 8),
                "minDistanceMm": round(dist, 8),
                "status": status,
            })

    # Step 4: Export FCStd & STEP
    fcstd_path = os.path.join(out_dir, f"Assembly01_{revision_label}.FCStd")
    step_path = os.path.join(out_dir, f"Assembly01_{revision_label}.step")
    doc.saveAs(fcstd_path)
    Part.export(fc_objs, step_path)

    # Step 5: Capture clean renders
    render_prefix = revision_label.lower()
    renders = render_clean_views(doc_name, out_dir, render_prefix)

    elapsed_sec = round(time.time() - t0, 4)

    summary = {
        "revision": revision_label,
        "partsCount": len(PART_ORDER),
        "allValid": all(m["isValid"] and m["solids"] == 1 for m in part_metrics.values()),
        "totalVolumeMm3": round(total_volume, 6),
        "totalAreaMm2": round(total_area, 6),
        "globalBbox": _bbox_dict(global_bb),
        "clashAudit": {
            "totalPairs": len(pair_results),
            "interferePairs": interfere_pairs,
            "touchPairs": touch_pairs,
            "clearPairs": clear_pairs,
            "pairs": pair_results,
        },
        "mates": mate_trace,
        "parts": part_metrics,
        "exports": {
            "fcstd": fcstd_path,
            "fcstdBytes": os.path.getsize(fcstd_path),
            "step": step_path,
            "stepBytes": os.path.getsize(step_path),
        },
        "renders": renders,
        "elapsedSec": elapsed_sec,
    }

    cache = {pid: (local_solids[pid], local_mcs[pid]) for pid in PART_ORDER}
    return summary, cache
