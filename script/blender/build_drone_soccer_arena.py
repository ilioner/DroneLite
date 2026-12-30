"""
Build authentic FIDA Class 40 (D-40) / FAI F9A-A Drone Soccer 3D assets in Blender 5.3.0.

Outputs:
  - frontend/public/models/football/drone_soccer_arena.glb
  - frontend/public/models/football/drone_ball_blue.glb
  - frontend/public/models/football/drone_ball_red.glb
  - frontend/public/images/bays/drone-football.jpg  (Cycles hero preview)
  - outputs/drone_soccer_inspect/*.png              (multi-angle inspection renders when --inspect)

Coordinate Convention:
  Blender (X right, Y forward/North, Z up) --glTF export_yup=True--> Three.js (X right, Y up, Z South/back)
    Arena Width : X in [-3.5, +3.5]   (7.0 m)
    Arena Length: Y in [-8.0, +8.0]   (16.0 m) -> Three.js Z in [-8.0, +8.0]
    Arena Height: Z in [0.0, 4.5]     (4.5 m)  -> Three.js Y in [0.0, 4.5]
    Red Goal (North) : Blender (0, +6.5, 2.2)  -> Three.js (0, 2.2, -6.5)
    Blue Goal (South): Blender (0, -6.5, 2.2)  -> Three.js (0, 2.2, +6.5)
    Goal Inner Dia   : 0.60 m (r = 0.30 m)
    Goal Outer Dia   : 1.00 m (r = 0.50 m)
    Drone Ball Dia   : 0.40 m (r = 0.20 m), nose pointing +Y -> Three.js -Z
"""

import argparse
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector


ROOT = Path(__file__).resolve().parents[2]
MODEL_DIR = ROOT / "frontend/public/models/football"
ARENA_GLB = MODEL_DIR / "drone_soccer_arena.glb"
BLUE_BALL_GLB = MODEL_DIR / "drone_ball_blue.glb"
RED_BALL_GLB = MODEL_DIR / "drone_ball_red.glb"
PREVIEW_PATH = ROOT / "frontend/public/images/bays/drone-football.jpg"
INSPECT_DIR = ROOT / "outputs/drone_soccer_inspect"

# Official FIDA D-40 / FAI F9A-A dimensions (meters)
ARENA_HALF_W = 3.5      # 7.0 m wide
ARENA_HALF_L = 8.0      # 16.0 m long
ARENA_HEIGHT = 4.5      # 4.5 m tall
GOAL_Y = 6.5            # 1.5 m inward from short wall
GOAL_Z = 2.2            # ring center height above floor
GOAL_INNER_R = 0.30     # inner diameter 60 cm
GOAL_OUTER_R = 0.50     # outer diameter 100 cm
GOAL_DEPTH = 0.14       # ring housing depth
BALL_RADIUS = 0.20      # diameter 40 cm
TAKEOFF_XS = (-1.6, -0.8, 0.0, 0.8, 1.6)


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--inspect", action="store_true", help="Render verification angles")
    parser.add_argument("--samples", type=int, default=48, help="Cycles samples for preview")
    parser.add_argument("--skip-preview", action="store_true", help="Skip hero Cycles render")
    return parser.parse_args(argv)


# ---------------------------------------------------------------------------
# Scene & Material Helpers
# ---------------------------------------------------------------------------

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def ensure_collection(name, parent=None):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(col)
    else:
        parent.children.link(col)
    return col


def link_to_collection(obj, col):
    for existing in list(obj.users_collection):
        existing.objects.unlink(obj)
    col.objects.link(obj)


def get_bsdf(mat):
    return next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def make_material(
    name,
    color,
    metallic=0.0,
    roughness=0.65,
    emission=None,
    emission_strength=0.0,
    alpha=1.0,
    coat=0.0,
    transmission=0.0,
):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, alpha)
    mat.use_nodes = True
    bsdf = get_bsdf(mat)
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if coat > 0.0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if transmission > 0.0 and "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    return mat


def pack_rgba_image(name, pixels_rgba):
    h, w, _ = pixels_rgba.shape
    img = bpy.data.images.new(name, width=w, height=h, alpha=True)
    img.pixels.foreach_set(np.clip(pixels_rgba, 0.0, 1.0).astype(np.float32).ravel())
    img.pack()
    return img


def attach_image(mat, image, input_name="Base Color", use_alpha=False, non_color=False):
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = get_bsdf(mat)
    if non_color:
        image.colorspace_settings.name = "Non-Color"
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = image
    tex.interpolation = "Linear"
    links.new(tex.outputs["Color"], bsdf.inputs[input_name])
    if use_alpha:
        links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
    return tex


# ---------------------------------------------------------------------------
# Procedural Baked PBR Textures
# ---------------------------------------------------------------------------

def draw_segment_mask(u_world, v_world, x0, y0, x1, y1, half_width):
    dx = x1 - x0
    dy = y1 - y0
    denom = dx * dx + dy * dy
    if denom < 1e-8:
        return np.hypot(u_world - x0, v_world - y0) <= half_width
    t = np.clip(((u_world - x0) * dx + (v_world - y0) * dy) / denom, 0.0, 1.0)
    px = x0 + t * dx
    py = y0 + t * dy
    return np.hypot(u_world - px, v_world - py) <= half_width


def make_court_floor_material():
    """Bake a crisp 1024x2048 competition sport-mat texture for the 7m x 16m arena."""
    w, h = 1024, 2048
    u = (np.arange(w, dtype=np.float32) + 0.5) / w  # 0..1 -> X -3.5..+3.5
    v = (np.arange(h, dtype=np.float32) + 0.5) / h  # 0..1 -> Y -8.0..+8.0
    uu, vv = np.meshgrid(u, v)

    # World coordinates on floor (X in [-3.5, 3.5], Y in [-8.0, 8.0])
    wx = (uu - 0.5) * (ARENA_HALF_W * 2.0)
    wy = (vv - 0.5) * (ARENA_HALF_L * 2.0)

    rng = np.random.default_rng(4009)
    # Base sport mat slate-navy with subtle half tint (south=blue, north=red)
    blue_tint = np.clip(-wy / ARENA_HALF_L, 0.0, 1.0)
    red_tint = np.clip(wy / ARENA_HALF_L, 0.0, 1.0)

    r = np.full((h, w), 0.060, dtype=np.float32) + red_tint * 0.065 - blue_tint * 0.015
    g = np.full((h, w), 0.088, dtype=np.float32) - red_tint * 0.020 + blue_tint * 0.012
    b = np.full((h, w), 0.125, dtype=np.float32) + blue_tint * 0.060 - red_tint * 0.032

    # Subtle 1m interlocking rubber-sport tile seams + anti-slip diamond weave
    tile_x = np.abs(np.mod(wx + 3.5, 1.0) - 0.5)
    tile_y = np.abs(np.mod(wy + 8.0, 1.0) - 0.5)
    seam = (tile_x > 0.492) | (tile_y > 0.492)
    r[seam] *= 0.80
    g[seam] *= 0.80
    b[seam] *= 0.80

    # Checkerboard ultra-subtle tonal variation per 1m tile
    ix = np.floor(wx + 3.5).astype(np.int32)
    iy = np.floor(wy + 8.0).astype(np.int32)
    checker = ((ix + iy) & 1).astype(np.float32)
    mod = 0.96 + checker * 0.06
    r *= mod
    g *= mod
    b *= mod

    # Fine anti-slip grip grain
    grain = rng.normal(0.0, 0.008, (h, w)).astype(np.float32)
    r += grain
    g += grain
    b += grain

    # Subtle diagonal subtle accent sheen under the two goals
    d_north = np.hypot(wx, wy - GOAL_Y)
    d_south = np.hypot(wx, wy + GOAL_Y)
    glow_n = np.exp(-d_north * d_north * 0.42) * 0.14
    glow_s = np.exp(-d_south * d_south * 0.42) * 0.14
    r += glow_n * 0.95 + glow_s * 0.12
    g += glow_n * 0.18 + glow_s * 0.65
    b += glow_n * 0.25 + glow_s * 0.98

    # Court line painter helper
    def paint(mask, col, alpha=1.0):
        r[mask] = r[mask] * (1.0 - alpha) + col[0] * alpha
        g[mask] = g[mask] * (1.0 - alpha) + col[1] * alpha
        b[mask] = b[mask] * (1.0 - alpha) + col[2] * alpha

    WHITE = (0.86, 0.91, 0.95)
    CYAN = (0.14, 0.82, 0.94)
    BLUE = (0.18, 0.62, 0.98)
    RED = (0.96, 0.24, 0.34)
    AMBER = (0.96, 0.72, 0.16)

    # Outer perimeter court border (inset 0.18 m)
    bx, by = ARENA_HALF_W - 0.18, ARENA_HALF_L - 0.18
    border = (
        ((np.abs(np.abs(wx) - bx) <= 0.04) & (np.abs(wy) <= by + 0.04))
        | ((np.abs(np.abs(wy) - by) <= 0.04) & (np.abs(wx) <= bx + 0.04))
    )
    paint(border, WHITE, 0.92)

    # Half-field offside center line (wy == 0)
    center_line = np.abs(wy) <= 0.055
    paint(center_line, CYAN, 0.96)
    center_edge = (np.abs(wy) > 0.055) & (np.abs(wy) <= 0.09)
    paint(center_edge, WHITE, 0.55)

    # Center circle (r = 1.15 m) & kickoff penalty spot
    dc = np.hypot(wx, wy)
    paint((dc >= 1.10) & (dc <= 1.18), WHITE, 0.90)
    paint((dc >= 0.42) & (dc <= 0.46), CYAN, 0.65)
    paint(dc <= 0.12, AMBER, 0.95)

    # Offside clearing dashed guide lines at +/- 3.0 m
    for y_mark in (-3.0, 3.0):
        dash = (np.abs(wy - y_mark) <= 0.025) & (np.mod(wx + 3.5, 0.65) < 0.32) & (np.abs(wx) < bx - 0.08)
        col = BLUE if y_mark < 0 else RED
        paint(dash, col, 0.48)

    # Goal / Penalty defense arcs (centered at (0, +/-6.5), radius 2.25 m and 1.15 m)
    for sign, col in ((-1.0, BLUE), (1.0, RED)):
        dy_goal = wy - sign * GOAL_Y
        dg = np.hypot(wx, dy_goal)
        in_front = (dy_goal * (-sign)) >= -0.05
        # Outer defense arc (r = 2.35 m)
        paint((dg >= 2.31) & (dg <= 2.38) & in_front & (np.abs(wx) <= bx), WHITE, 0.85)
        # Inner keeper box arc (r = 1.20 m)
        paint((dg >= 1.17) & (dg <= 1.22) & in_front, col, 0.82)
        paint((dg < 1.17) & in_front, col, 0.11)

        # Takeoff line connecting the 5 takeoff spots (y = +/-6.5m)
        takeoff_line = (np.abs(wy - sign * GOAL_Y) <= 0.022) & (np.abs(wx) <= 1.95)
        paint(takeoff_line, WHITE, 0.50)

        # Goal shadow projection oval right under the suspended ring
        goal_proj = (np.abs(wx) <= 0.50) & (np.abs(wy - sign * GOAL_Y) <= 0.07)
        paint(goal_proj, col, 0.90)

        # Official 5 takeoff pads per team at x = (-1.6, -0.8, 0, +0.8, +1.6), y = +/-6.5m
        for idx, tx in enumerate(TAKEOFF_XS):
            dp = np.hypot(wx - tx, wy - sign * GOAL_Y)
            is_striker_pad = (idx == 2)
            pad_col = AMBER if is_striker_pad else col
            paint((dp >= 0.16) & (dp <= 0.21), pad_col, 0.95)
            paint(dp <= 0.06, WHITE, 0.95)

        # Attacking lane chevrons pointing from center toward opponent goal
        for cy in (2.2, 4.1):
            y_c = sign * cy
            c_left = draw_segment_mask(wx, wy, 0.0, y_c + sign * 0.30, -0.45, y_c - sign * 0.08, 0.030)
            c_right = draw_segment_mask(wx, wy, 0.0, y_c + sign * 0.30, 0.45, y_c - sign * 0.08, 0.030)
            paint(c_left | c_right, col, 0.32)

    # Diagonal subtle court corner accents
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            col = BLUE if sy < 0 else RED
            d_corner = draw_segment_mask(
                wx, wy, sx * (bx - 0.85), sy * by, sx * bx, sy * (by - 0.85), 0.035
            )
            paint(d_corner, col, 0.72)

    # Subtle side lane tick marks along the long walls every 2 m
    for y_tick in (-6.0, -4.0, -2.0, 2.0, 4.0, 6.0):
        tick = (np.abs(wy - y_tick) <= 0.025) & (np.abs(wx) >= bx - 0.25) & (np.abs(wx) <= bx)
        paint(tick, WHITE, 0.55)

    alpha = np.ones((h, w), dtype=np.float32)
    rgba = np.stack([r, g, b, alpha], axis=-1)
    img = pack_rgba_image("CourtFloor_Color", rgba)

    mat = make_material("Arena_Court_Floor", (0.08, 0.11, 0.15), metallic=0.04, roughness=0.66)
    attach_image(mat, img, "Base Color")
    return mat


def make_skyfence_net_material(name="Skyfence_Net"):
    """Subtle braided diamond safety mesh texture with crisp transparency."""
    size = 256
    u = np.arange(size, dtype=np.float32) / size
    v = np.arange(size, dtype=np.float32) / size
    uu, vv = np.meshgrid(u, v)

    freq = 6.0
    a = np.abs(np.mod((uu + vv) * freq, 1.0) - 0.5)
    b = np.abs(np.mod((uu - vv) * freq, 1.0) - 0.5)
    cord = (a > 0.476) | (b > 0.476)

    alpha = np.where(cord, 0.22, 0.0).astype(np.float32)
    r = np.full((size, size), 0.14, dtype=np.float32)
    g = np.full((size, size), 0.20, dtype=np.float32)
    b_ch = np.full((size, size), 0.28, dtype=np.float32)
    img = pack_rgba_image(f"{name}_Tex", np.stack([r, g, b_ch, alpha], axis=-1))

    mat = make_material(name, (0.22, 0.30, 0.40), metallic=0.1, roughness=0.55, alpha=0.35)
    bsdf = get_bsdf(mat)
    bsdf.inputs["Alpha"].default_value = 1.0
    attach_image(mat, img, "Base Color", use_alpha=True)
    return mat


def make_sponsor_banner_material(name, bg_rgb, accent_rgb, stripe_rgb):
    """Clean esports arena side-board graphic (pure geometric, zero garbled text)."""
    w, h = 1024, 256
    u = np.arange(w, dtype=np.float32) / w
    v = np.arange(h, dtype=np.float32) / h
    uu, vv = np.meshgrid(u, v)

    r = np.full((h, w), bg_rgb[0], dtype=np.float32)
    g = np.full((h, w), bg_rgb[1], dtype=np.float32)
    b = np.full((h, w), bg_rgb[2], dtype=np.float32)

    # Diagonal racing stripes
    diag = np.mod(uu * 4.5 + vv * 0.45, 1.0)
    band = (diag > 0.12) & (diag < 0.20)
    r[band] = accent_rgb[0] * 0.65 + bg_rgb[0] * 0.35
    g[band] = accent_rgb[1] * 0.65 + bg_rgb[1] * 0.35
    b[band] = accent_rgb[2] * 0.65 + bg_rgb[2] * 0.35

    # Crisp top and bottom LED trim stripes
    trim = (vv < 0.08) | (vv > 0.92)
    r[trim] = stripe_rgb[0]
    g[trim] = stripe_rgb[1]
    b[trim] = stripe_rgb[2]

    # Geometric hexagonal crest motif at center
    cx = (uu - 0.5) * 4.0
    cy = (vv - 0.5) * 2.0
    hex_d = np.maximum(np.abs(cy), np.abs(cx) * 0.866 + np.abs(cy) * 0.5)
    ring = (hex_d > 0.48) & (hex_d < 0.62)
    r[ring] = stripe_rgb[0]
    g[ring] = stripe_rgb[1]
    b[ring] = stripe_rgb[2]

    img = pack_rgba_image(f"{name}_Tex", np.stack([r, g, b, np.ones((h, w), np.float32)], axis=-1))
    mat = make_material(name, bg_rgb, metallic=0.15, roughness=0.42, coat=0.2)
    attach_image(mat, img, "Base Color")
    return mat


def make_carbon_material(name="Carbon_Fiber"):
    size = 128
    u = np.arange(size, dtype=np.float32) / size
    v = np.arange(size, dtype=np.float32) / size
    uu, vv = np.meshgrid(u, v)
    weave = (np.sin(math.tau * uu * 16.0) * np.sin(math.tau * vv * 16.0) > 0).astype(np.float32)
    base = 0.045 + weave * 0.042
    rgba = np.stack([base, base * 1.03, base * 1.08, np.ones((size, size), np.float32)], axis=-1)
    img = pack_rgba_image(f"{name}_Tex", rgba)
    mat = make_material(name, (0.06, 0.065, 0.075), metallic=0.25, roughness=0.38, coat=0.35)
    attach_image(mat, img, "Base Color")
    return mat


# ---------------------------------------------------------------------------
# Geometry Builders
# ---------------------------------------------------------------------------

def add_box(name, size_xyz, location, mat, col, rotation=(0.0, 0.0, 0.0), bevel=0.0):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((*size_xyz, 1.0)))
    if bevel > 0.0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    obj.rotation_euler = rotation
    obj.data.materials.append(mat)
    link_to_collection(obj, col)
    return obj


def add_cylinder(name, radius, depth, location, mat, col, rotation=(0.0, 0.0, 0.0), segments=20, smooth=True):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius,
        radius2=radius,
        depth=depth,
    )
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    obj.rotation_euler = rotation
    obj.data.materials.append(mat)
    link_to_collection(obj, col)
    return obj


def add_rod_between(name, p0, p1, radius, mat, col, segments=12):
    v0 = Vector(p0)
    v1 = Vector(p1)
    diff = v1 - v0
    length = diff.length
    if length < 1e-5:
        return None
    mid = (v0 + v1) * 0.5
    quat = Vector((0.0, 0.0, 1.0)).rotation_difference(diff.normalized())
    obj = add_cylinder(name, radius, length, mid, mat, col, segments=segments)
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = quat
    return obj


def add_uv_plane(name, size_x, size_y, location, mat, col, rotation=(0.0, 0.0, 0.0), uv_scale=(1.0, 1.0)):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    hx, hy = size_x * 0.5, size_y * 0.5
    v0 = bm.verts.new((-hx, -hy, 0.0))
    v1 = bm.verts.new((hx, -hy, 0.0))
    v2 = bm.verts.new((hx, hy, 0.0))
    v3 = bm.verts.new((-hx, hy, 0.0))
    face = bm.faces.new((v0, v1, v2, v3))
    uv_layer = bm.loops.layers.uv.new("UVMap")
    uvs = ((0.0, 0.0), (uv_scale[0], 0.0), (uv_scale[0], uv_scale[1]), (0.0, uv_scale[1]))
    for loop, uv in zip(face.loops, uvs):
        loop[uv_layer].uv = uv
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    obj.rotation_euler = rotation
    obj.data.materials.append(mat)
    link_to_collection(obj, col)
    return obj


def add_torus(name, major_r, minor_r, location, mat, col, rotation=(0.0, 0.0, 0.0), maj_seg=48, min_seg=18, scale=(1.0, 1.0, 1.0)):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    verts_ring = []
    for i in range(maj_seg):
        theta = math.tau * i / maj_seg
        ct, st = math.cos(theta), math.sin(theta)
        sub = []
        for j in range(min_seg):
            phi = math.tau * j / min_seg
            cp, sp = math.cos(phi), math.sin(phi)
            rr = major_r + minor_r * cp
            x = rr * ct * scale[0]
            y = rr * st * scale[1]
            z = minor_r * sp * scale[2]
            sub.append(bm.verts.new((x, y, z)))
        verts_ring.append(sub)
    for i in range(maj_seg):
        ni = (i + 1) % maj_seg
        for j in range(min_seg):
            nj = (j + 1) % min_seg
            bm.faces.new((verts_ring[i][j], verts_ring[ni][j], verts_ring[ni][nj], verts_ring[i][nj]))
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    obj.rotation_euler = rotation
    obj.data.materials.append(mat)
    link_to_collection(obj, col)
    return obj


def add_truss_beam(name, p0, p1, width, chord_r, mat, col):
    """Lightweight architectural box-truss span with 4 chords + diagonal lacing."""
    v0 = Vector(p0)
    v1 = Vector(p1)
    diff = v1 - v0
    length = diff.length
    if length < 0.05:
        return
    axis = diff.normalized()
    up_ref = Vector((0.0, 0.0, 1.0)) if abs(axis.z) < 0.92 else Vector((1.0, 0.0, 0.0))
    u_vec = axis.cross(up_ref).normalized()
    v_vec = axis.cross(u_vec).normalized()
    hw = width * 0.5
    offsets = [
        u_vec * hw + v_vec * hw,
        u_vec * hw - v_vec * hw,
        -u_vec * hw - v_vec * hw,
        -u_vec * hw + v_vec * hw,
    ]
    bm = bmesh.new()

    def push_rod(a, b, r, segs=6):
        d = b - a
        ln = d.length
        if ln < 1e-4:
            return
        q = Vector((0.0, 0.0, 1.0)).rotation_difference(d.normalized())
        mat4 = Matrix.Translation((a + b) * 0.5) @ q.to_matrix().to_4x4()
        bmesh.ops.create_cone(
            bm, cap_ends=False, segments=segs, radius1=r, radius2=r, depth=ln, matrix=mat4
        )

    for off in offsets:
        push_rod(v0 + off, v1 + off, chord_r, segs=8)

    bays = max(2, int(round(length / 0.95)))
    for i in range(bays + 1):
        t = i / bays
        base = v0 + diff * t
        for k in range(4):
            push_rod(base + offsets[k], base + offsets[(k + 1) % 4], chord_r * 0.56, segs=6)
        if i < bays:
            nxt = v0 + diff * ((i + 1) / bays)
            for k in range(4):
                a = base + offsets[k] if (i % 2 == 0) else base + offsets[(k + 1) % 4]
                b = nxt + offsets[(k + 1) % 4] if (i % 2 == 0) else nxt + offsets[k]
                push_rod(a, b, chord_r * 0.44, segs=6)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    link_to_collection(obj, col)
    return obj


# ---------------------------------------------------------------------------
# Arena Builder (16m x 7m x 4.5m Official FIDA Class 40 Skyfence)
# ---------------------------------------------------------------------------

def build_goal_assembly(side, col, mats):
    """Build suspended official D-40 circular goal (inner Ø0.60m, outer Ø1.00m) at (0, +/-6.5, 2.2)."""
    is_red = side == "red"
    sign = 1.0 if is_red else -1.0
    gy = sign * GOAL_Y
    led_mat = mats["goal_red_led"] if is_red else mats["goal_blue_led"]
    trim_mat = mats["truss_dark"]
    chrome = mats["chrome"]
    sensor_mat = mats["dark_metal"]

    # Main structural torus housing: major R = 0.40m, minor r = 0.10m -> inner=0.30m, outer=0.50m
    housing = add_torus(
        f"Goal_Housing_{side.capitalize()}",
        major_r=(GOAL_INNER_R + GOAL_OUTER_R) * 0.5,
        minor_r=0.095,
        location=(0.0, gy, GOAL_Z),
        rotation=(math.pi * 0.5, 0.0, 0.0),
        mat=trim_mat,
        col=col,
        maj_seg=64,
        min_seg=22,
        scale=(1.0, 1.0, 0.72),
    )

    # Named emissive LED scoring face rings (front + rear + inner bevel highlight)
    led_bm = bmesh.new()
    for y_off in (-0.068, 0.068):
        mat_xform = Matrix.Translation((0.0, gy + y_off, GOAL_Z)) @ Matrix.Rotation(math.pi * 0.5, 4, "X")
        maj_r = 0.40
        min_r = 0.028
        maj_seg, min_seg = 64, 12
        rings = []
        for i in range(maj_seg):
            th = math.tau * i / maj_seg
            ct, st = math.cos(th), math.sin(th)
            sub = []
            for j in range(min_seg):
                ph = math.tau * j / min_seg
                rr = maj_r + min_r * math.cos(ph)
                p = mat_xform @ Vector((rr * ct, rr * st, min_r * math.sin(ph)))
                sub.append(led_bm.verts.new(p))
            rings.append(sub)
        for i in range(maj_seg):
            ni = (i + 1) % maj_seg
            for j in range(min_seg):
                nj = (j + 1) % min_seg
                led_bm.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))
    # Inner optical glow ring (facing inward toward center of hoop)
    inner_mat_xform = Matrix.Translation((0.0, gy, GOAL_Z)) @ Matrix.Rotation(math.pi * 0.5, 4, "X")
    maj_seg, min_seg = 64, 10
    rings = []
    for i in range(maj_seg):
        th = math.tau * i / maj_seg
        ct, st = math.cos(th), math.sin(th)
        sub = []
        for j in range(min_seg):
            ph = math.tau * j / min_seg
            rr = 0.305 + 0.012 * math.cos(ph)
            p = inner_mat_xform @ Vector((rr * ct, rr * st, 0.018 * math.sin(ph)))
            sub.append(led_bm.verts.new(p))
        rings.append(sub)
    for i in range(maj_seg):
        ni = (i + 1) % maj_seg
        for j in range(min_seg):
            nj = (j + 1) % min_seg
            led_bm.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))

    led_mesh = bpy.data.meshes.new(f"Goal_LED_{side.capitalize()}")
    led_bm.to_mesh(led_mesh)
    led_bm.free()
    for p in led_mesh.polygons:
        p.use_smooth = True
    led_obj = bpy.data.objects.new(f"Goal_LED_{side.capitalize()}", led_mesh)
    led_obj.data.materials.append(led_mat)
    link_to_collection(led_obj, col)

    # 4 optical ToF / IR gate sensor pods mounted at 45/135/225/315 deg
    for deg in (45, 135, 225, 315):
        ang = math.radians(deg)
        sx = math.cos(ang) * 0.485
        sz = GOAL_Z + math.sin(ang) * 0.485
        add_box(f"Goal_Sensor_{side}_{deg}", (0.075, 0.16, 0.075), (sx, gy, sz), sensor_mat, col, rotation=(0.0, -ang, 0.0), bevel=0.008)

    # Top suspension clamp + dual ceiling tension cables (cleanly anchored to top truss)
    add_box(f"Goal_TopClamp_{side}", (0.14, 0.12, 0.08), (0.0, gy, GOAL_Z + 0.50), chrome, col, bevel=0.01)
    add_rod_between(f"Goal_Hanger_L_{side}", (-0.05, gy, GOAL_Z + 0.52), (-0.75, gy, ARENA_HEIGHT), 0.014, chrome, col)
    add_rod_between(f"Goal_Hanger_R_{side}", (0.05, gy, GOAL_Z + 0.52), (0.75, gy, ARENA_HEIGHT), 0.014, chrome, col)
    # Rear stabilizer struts connecting ring outer rim to end wall truss (never blocking back exit path!)
    for sx in (-1.0, 1.0):
        add_rod_between(
            f"Goal_RearStrut_{side}_{int(sx)}",
            (sx * 0.49, gy + sign * 0.03, GOAL_Z),
            (sx * 1.56, sign * (ARENA_HALF_L - 0.06), GOAL_Z),
            0.015,
            chrome,
            col,
        )
    # Vertical back wall tie-down struts anchored high/low for authentic esports rigidity
    add_rod_between(
        f"Goal_BackAnchorTop_{side}",
        (0.0, gy + sign * 0.02, GOAL_Z + 0.50),
        (0.0, sign * (ARENA_HALF_L - 0.06), ARENA_HEIGHT - 0.15),
        0.016,
        chrome,
        col,
    )
    # Subtle laser pedestal disc on floor right under goal (matches takeoff spot center)
    add_cylinder(
        f"Goal_FloorBeacon_{side}",
        0.11,
        0.014,
        (0.0, gy, 0.007),
        led_mat,
        col,
        segments=24,
    )
    return housing


def build_arena(col):
    mats = {
        "court": make_court_floor_material(),
        "hall_floor": make_material("Hall_Floor", (0.038, 0.046, 0.060), metallic=0.08, roughness=0.58),
        "apron_accent": make_material("Hall_Apron_Trim", (0.075, 0.095, 0.125), metallic=0.12, roughness=0.52),
        "truss_dark": make_material("Truss_Aluminum_Dark", (0.09, 0.11, 0.14), metallic=0.76, roughness=0.32),
        "dark_metal": make_material("Dark_Anodized_Metal", (0.055, 0.065, 0.085), metallic=0.82, roughness=0.28),
        "chrome": make_material("Chrome_Steel", (0.66, 0.72, 0.78), metallic=0.92, roughness=0.22),
        "net": make_skyfence_net_material("Skyfence_Net"),
        "goal_red_led": make_material("Goal_LED_Red_Mat", (1.0, 0.05, 0.14), roughness=0.18, emission=(1.0, 0.04, 0.12), emission_strength=2.6),
        "goal_blue_led": make_material("Goal_LED_Blue_Mat", (0.04, 0.48, 1.0), roughness=0.18, emission=(0.02, 0.46, 1.0), emission_strength=2.6),
        "cyan_led": make_material("Cyan_Accent_LED", (0.04, 0.72, 0.96), roughness=0.18, emission=(0.04, 0.76, 0.98), emission_strength=2.2),
        "fixture_led": make_material("Stadium_Light_LED", (0.94, 0.97, 1.0), roughness=0.15, emission=(0.94, 0.98, 1.0), emission_strength=4.5),
        "kick_blue": make_sponsor_banner_material("Kickboard_Blue", (0.04, 0.08, 0.15), (0.09, 0.45, 0.85), (0.18, 0.82, 0.98)),
        "kick_red": make_sponsor_banner_material("Kickboard_Red", (0.14, 0.04, 0.06), (0.82, 0.16, 0.24), (1.0, 0.32, 0.40)),
        "seat_blue": make_material("Seat_Blue", (0.08, 0.32, 0.62), roughness=0.52),
        "seat_red": make_material("Seat_Red", (0.58, 0.12, 0.18), roughness=0.52),
        "bench_top": make_material("Pilot_Desk_Top", (0.09, 0.11, 0.14), metallic=0.22, roughness=0.38),
        "screen_face": make_material("Jumbotron_Screen", (0.03, 0.055, 0.095), metallic=0.05, roughness=0.25, emission=(0.04, 0.16, 0.28), emission_strength=0.9),
    }

    # Outer competition hall floor (34m x 40m dark polished apron)
    add_box("Hall_Floor_Slab", (34.0, 40.0, 0.16), (0.0, 0.0, -0.09), mats["hall_floor"], col)
    # Raised perimeter safety apron deck around skyfence
    add_box("Arena_Apron_Base", (9.8, 18.8, 0.03), (0.0, 0.0, -0.015), mats["apron_accent"], col)

    # Competition court mat (exact 7m x 16m at z=0)
    add_uv_plane(
        "Arena_Court_Mat",
        ARENA_HALF_W * 2.0,
        ARENA_HALF_L * 2.0,
        (0.0, 0.0, 0.002),
        mats["court"],
        col,
    )

    # Emissive center offside line flush at floor
    add_box("Center_LED_Line", (ARENA_HALF_W * 2.0 - 0.16, 0.055, 0.006), (0.0, 0.0, 0.004), mats["cyan_led"], col)

    # Skyfence structural box-truss pillars
    pillar_xs = (-ARENA_HALF_W, ARENA_HALF_W)
    pillar_ys = (-ARENA_HALF_L, -4.0, 0.0, 4.0, ARENA_HALF_L)
    for px in pillar_xs:
        for py in pillar_ys:
            add_truss_beam(
                f"Truss_Col_{px:+.1f}_{py:+.1f}",
                (px, py, 0.0),
                (px, py, ARENA_HEIGHT),
                0.22,
                0.022,
                mats["truss_dark"],
                col,
            )
            add_box(f"Base_Plate_{px:+.1f}_{py:+.1f}", (0.36, 0.36, 0.04), (px, py, 0.02), mats["dark_metal"], col, bevel=0.006)

    # End-wall mid pillars (leaving center clear around goal)
    for py in (-ARENA_HALF_L, ARENA_HALF_L):
        for px in (-1.6, 1.6):
            add_truss_beam(
                f"Truss_EndCol_{px:+.1f}_{py:+.1f}",
                (px, py, 0.0),
                (px, py, ARENA_HEIGHT),
                0.18,
                0.018,
                mats["truss_dark"],
                col,
            )

    # Top horizontal perimeter truss beams
    add_truss_beam("Truss_Top_West", (-ARENA_HALF_W, -ARENA_HALF_L, ARENA_HEIGHT), (-ARENA_HALF_W, ARENA_HALF_L, ARENA_HEIGHT), 0.24, 0.022, mats["truss_dark"], col)
    add_truss_beam("Truss_Top_East", (ARENA_HALF_W, -ARENA_HALF_L, ARENA_HEIGHT), (ARENA_HALF_W, ARENA_HALF_L, ARENA_HEIGHT), 0.24, 0.022, mats["truss_dark"], col)
    add_truss_beam("Truss_Top_South", (-ARENA_HALF_W, -ARENA_HALF_L, ARENA_HEIGHT), (ARENA_HALF_W, -ARENA_HALF_L, ARENA_HEIGHT), 0.24, 0.022, mats["truss_dark"], col)
    add_truss_beam("Truss_Top_North", (-ARENA_HALF_W, ARENA_HALF_L, ARENA_HEIGHT), (ARENA_HALF_W, ARENA_HALF_L, ARENA_HEIGHT), 0.24, 0.022, mats["truss_dark"], col)

    # Transverse ceiling truss rafters (every 4 m + goal mount beams at y=+/-6.5m)
    for ry in (-6.5, -4.0, 0.0, 4.0, 6.5):
        add_truss_beam(
            f"Truss_Rafter_{ry:+.1f}",
            (-ARENA_HALF_W, ry, ARENA_HEIGHT),
            (ARENA_HALF_W, ry, ARENA_HEIGHT),
            0.18,
            0.016,
            mats["truss_dark"],
            col,
        )

    # Overhead LED stadium strip lights along West & East rafters
    for sx in (-1.0, 1.0):
        for ly in (-5.6, -2.0, 2.0, 5.6):
            add_box(f"LightHousing_{sx:+.0f}_{ly:+.1f}", (0.20, 2.2, 0.08), (sx * (ARENA_HALF_W - 0.14), ly, ARENA_HEIGHT - 0.16), mats["dark_metal"], col, rotation=(0.0, sx * 0.42, 0.0), bevel=0.01)
            add_box(f"LightBar_{sx:+.0f}_{ly:+.1f}", (0.12, 2.08, 0.025), (sx * (ARENA_HALF_W - 0.20), ly, ARENA_HEIGHT - 0.19), mats["fixture_led"], col, rotation=(0.0, sx * 0.42, 0.0))

    # Lower padded esports kickboards / sponsor walls (0.38 m high around perimeter)
    # South (Blue half) and North (Red half) split cleanly at center line
    for side, y_lo, y_hi, kmat, led_mat in (
        ("Blue", -ARENA_HALF_L, 0.0, mats["kick_blue"], mats["goal_blue_led"]),
        ("Red", 0.0, ARENA_HALF_L, mats["kick_red"], mats["goal_red_led"]),
    ):
        ymid = (y_lo + y_hi) * 0.5
        ylen = y_hi - y_lo
        for sx, label in ((-1.0, "W"), (1.0, "E")):
            x_pos = sx * (ARENA_HALF_W + 0.03)
            rot_y = math.pi * 0.5
            rot_z = -math.pi * 0.5 if sx < 0 else math.pi * 0.5
            add_box(f"Kick_Side_{side}_{label}", (0.06, ylen, 0.40), (x_pos, ymid, 0.20), mats["dark_metal"], col)
            add_uv_plane(
                f"Banner_{side}_{label}",
                ylen - 0.12,
                0.34,
                (sx * (ARENA_HALF_W - 0.005), ymid, 0.20),
                kmat,
                col,
                rotation=(rot_y, 0.0, rot_z),
            )
            # Glowing LED edge rail along kickboard top
            add_box(f"Rail_LED_{side}_{label}", (0.03, ylen - 0.10, 0.022), (sx * (ARENA_HALF_W - 0.01), ymid, 0.41), led_mat, col)

        y_end = -ARENA_HALF_L if side == "Blue" else ARENA_HALF_L
        add_box(f"Kick_End_{side}", (ARENA_HALF_W * 2.0 + 0.06, 0.06, 0.40), (0.0, y_end + (0.03 if side == "Red" else -0.03), 0.20), mats["dark_metal"], col)
        add_uv_plane(
            f"Banner_End_{side}",
            ARENA_HALF_W * 2.0 - 0.16,
            0.34,
            (0.0, y_end + (-0.005 if side == "Red" else 0.005), 0.20),
            kmat,
            col,
            rotation=(math.pi * 0.5, 0.0, math.pi if side == "Red" else 0.0),
        )
        add_box(f"Rail_LED_End_{side}", (ARENA_HALF_W * 2.0 - 0.10, 0.03, 0.022), (0.0, y_end + (-0.01 if side == "Red" else 0.01), 0.41), led_mat, col)

    # Named Skyfence Safety Net Panels (Three.js fades near camera wall for crystal clarity!)
    net_h = ARENA_HEIGHT - 0.42
    net_z = 0.42 + net_h * 0.5
    add_uv_plane("Skyfence_Net_West", ARENA_HALF_L * 2.0, net_h, (-ARENA_HALF_W, 0.0, net_z), mats["net"], col, rotation=(math.pi * 0.5, 0.0, math.pi * 0.5), uv_scale=(4.0, 1.0))
    add_uv_plane("Skyfence_Net_East", ARENA_HALF_L * 2.0, net_h, (ARENA_HALF_W, 0.0, net_z), mats["net"], col, rotation=(math.pi * 0.5, 0.0, -math.pi * 0.5), uv_scale=(4.0, 1.0))
    add_uv_plane("Skyfence_Net_South", ARENA_HALF_W * 2.0, net_h, (0.0, -ARENA_HALF_L, net_z), mats["net"], col, rotation=(math.pi * 0.5, 0.0, 0.0), uv_scale=(2.0, 1.0))
    add_uv_plane("Skyfence_Net_North", ARENA_HALF_W * 2.0, net_h, (0.0, ARENA_HALF_L, net_z), mats["net"], col, rotation=(math.pi * 0.5, 0.0, math.pi), uv_scale=(2.0, 1.0))
    add_uv_plane("Skyfence_Net_Top", ARENA_HALF_W * 2.0, ARENA_HALF_L * 2.0, (0.0, 0.0, ARENA_HEIGHT - 0.02), mats["net"], col, rotation=(math.pi, 0.0, 0.0), uv_scale=(2.0, 4.0))

    # Official suspended circular goal assemblies
    build_goal_assembly("red", col, mats)
    build_goal_assembly("blue", col, mats)

    # Pilot station benches & radio stands outside both team ends (real FIDA competition setup!)
    for side, y_sign, seat_mat, led_mat in (
        ("Blue", -1.0, mats["seat_blue"], mats["goal_blue_led"]),
        ("Red", 1.0, mats["seat_red"], mats["goal_red_led"]),
    ):
        bench_y = y_sign * (ARENA_HALF_L + 1.35)
        # Raised pilot deck mat
        add_box(f"Pilot_Deck_{side}", (4.6, 1.5, 0.04), (0.0, bench_y, 0.02), mats["dark_metal"], col, bevel=0.01)
        add_box(f"Pilot_Deck_LED_{side}", (4.5, 0.03, 0.02), (0.0, bench_y - y_sign * 0.74, 0.045), led_mat, col)
        # 5 pilot stations matching 5v5 Class 40 lineup
        for idx, px in enumerate(TAKEOFF_XS):
            add_box(f"Pilot_Seat_{side}_{idx}", (0.44, 0.42, 0.08), (px, bench_y + y_sign * 0.35, 0.46), seat_mat, col, bevel=0.02)
            add_box(f"Pilot_Back_{side}_{idx}", (0.42, 0.07, 0.46), (px, bench_y + y_sign * 0.54, 0.72), seat_mat, col, bevel=0.02)
            add_cylinder(f"Pilot_Ped_{side}_{idx}", 0.04, 0.42, (px, bench_y + y_sign * 0.35, 0.23), mats["chrome"], col, segments=12)
        # Compact pit workbench behind the pilots for spare batteries & tools
        add_box(f"Pit_Table_{side}", (3.2, 0.52, 0.05), (0.0, bench_y + y_sign * 1.15, 0.76), mats["bench_top"], col, bevel=0.01)
        for lx in (-1.45, 1.45):
            add_box(f"Pit_Leg_{side}_{lx:+.1f}", (0.06, 0.46, 0.74), (lx, bench_y + y_sign * 1.15, 0.37), mats["dark_metal"], col)

    # Referee elevated chair & desk on West sideline outside mid-court
    add_box("Ref_Platform", (1.2, 1.4, 0.32), (-ARENA_HALF_W - 1.25, 0.0, 0.16), mats["dark_metal"], col, bevel=0.015)
    add_box("Ref_Desk", (0.55, 1.15, 0.05), (-ARENA_HALF_W - 0.92, 0.0, 1.10), mats["bench_top"], col, bevel=0.01)
    add_box("Ref_Desk_Leg", (0.08, 0.96, 0.78), (-ARENA_HALF_W - 0.92, 0.0, 0.70), mats["chrome"], col)
    add_box("Ref_Seat", (0.46, 0.46, 0.08), (-ARENA_HALF_W - 1.42, 0.0, 0.86), mats["truss_dark"], col, bevel=0.02)
    add_box("Ref_Back", (0.08, 0.44, 0.50), (-ARENA_HALF_W - 1.62, 0.0, 1.14), mats["truss_dark"], col, bevel=0.02)
    add_cylinder("Ref_Ped", 0.05, 0.54, (-ARENA_HALF_W - 1.42, 0.0, 0.57), mats["chrome"], col, segments=14)

    # Overhead esports jumbotron scoreboard gantry above East sideline
    add_rod_between("Jumbotron_Post_N", (ARENA_HALF_W + 0.75, 2.2, 0.0), (ARENA_HALF_W + 0.75, 2.2, 5.2), 0.08, mats["truss_dark"], col)
    add_rod_between("Jumbotron_Post_S", (ARENA_HALF_W + 0.75, -2.2, 0.0), (ARENA_HALF_W + 0.75, -2.2, 5.2), 0.08, mats["truss_dark"], col)
    add_box("Jumbotron_Frame", (0.34, 4.6, 1.45), (ARENA_HALF_W + 0.75, 0.0, 5.45), mats["dark_metal"], col, bevel=0.04)
    add_box("Jumbotron_Screen_W", (0.04, 4.30, 1.18), (ARENA_HALF_W + 0.57, 0.0, 5.45), mats["screen_face"], col)
    add_box("Jumbotron_Trim_Top", (0.38, 4.64, 0.06), (ARENA_HALF_W + 0.75, 0.0, 6.18), mats["cyan_led"], col)
    add_box("Jumbotron_Trim_Bot", (0.38, 4.64, 0.06), (ARENA_HALF_W + 0.75, 0.0, 4.72), mats["cyan_led"], col)


# ---------------------------------------------------------------------------
# D-40 Spherical Caged Drone Ball Builder (Ø 0.40 m, nose -> +Y)
# ---------------------------------------------------------------------------

def build_propeller_mesh(name, radius, mat, col, location, spin_sign=1.0):
    """Three-blade racing FPV propeller centered cleanly at motor shaft origin."""
    bm = bmesh.new()
    # Spinner hub
    bmesh.ops.create_cone(
        bm, cap_ends=True, segments=14, radius1=0.012, radius2=0.008, depth=0.014,
        matrix=Matrix.Translation((0.0, 0.0, 0.004)),
    )
    for b in range(3):
        ang = math.tau * b / 3.0
        # Sculpted tapered swept blade with slight pitch twist
        blade_bm = bmesh.new()
        steps = 6
        ring_prev = None
        for i in range(steps + 1):
            t = i / steps
            dist = 0.009 + t * (radius - 0.009)
            chord = 0.011 + 0.006 * math.sin(math.pi * t) * (1.0 - 0.25 * t)
            pitch = math.radians(24.0 - 8.0 * t) * spin_sign
            thick = 0.0020 * (1.0 - 0.45 * t)
            pts_local = [
                Vector((dist, -chord * 0.5, 0.0)),
                Vector((dist, chord * 0.5, 0.0)),
                Vector((dist, chord * 0.5, thick)),
                Vector((dist, -chord * 0.5, thick)),
            ]
            rot = Matrix.Rotation(pitch, 3, "X")
            ring = [blade_bm.verts.new(rot @ p) for p in pts_local]
            if ring_prev is not None:
                for k in range(4):
                    nk = (k + 1) % 4
                    blade_bm.faces.new((ring_prev[k], ring[k], ring[nk], ring_prev[nk]))
            else:
                blade_bm.faces.new(list(reversed(ring)))
            ring_prev = ring
        blade_bm.faces.new(ring_prev)
        bmesh.ops.rotate(blade_bm, matrix=Matrix.Rotation(ang, 3, "Z"), verts=blade_bm.verts[:])
        tmp_mesh = bpy.data.meshes.new("_tmp_blade")
        blade_bm.to_mesh(tmp_mesh)
        blade_bm.free()
        bm.from_mesh(tmp_mesh)
        bpy.data.meshes.remove(tmp_mesh)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    obj.data.materials.append(mat)
    link_to_collection(obj, col)
    return obj


def build_drone_ball(team, col):
    """Build authentic Ø40cm caged drone soccer ball with nose pointing +Y (Three.js -Z)."""
    is_blue = team == "blue"
    led_rgb = (0.04, 0.50, 1.0) if is_blue else (1.0, 0.05, 0.14)
    led_em = (0.02, 0.48, 1.0) if is_blue else (1.0, 0.04, 0.12)
    prop_rgb = (0.08, 0.62, 1.0) if is_blue else (1.0, 0.16, 0.26)
    shell_rgb = (0.06, 0.085, 0.13) if is_blue else (0.11, 0.06, 0.08)

    mats = {
        "carbon": make_carbon_material(f"Ball_Carbon_{team}"),
        "cage": make_material(f"Ball_Cage_{team}", shell_rgb, metallic=0.22, roughness=0.38, coat=0.28),
        "bumper": make_material(f"Ball_Bumper_{team}", (0.10, 0.12, 0.16), metallic=0.08, roughness=0.55),
        "led": make_material(f"Ball_LED_{team}", led_rgb, roughness=0.14, emission=led_em, emission_strength=2.8),
        "nose": make_material(f"Ball_Nose_{team}", (1.0, 0.78, 0.06), roughness=0.16, emission=(1.0, 0.76, 0.05), emission_strength=2.8),
        "motor": make_material(f"Ball_Motor_{team}", (0.28, 0.32, 0.38), metallic=0.88, roughness=0.24),
        "copper": make_material(f"Ball_Copper_{team}", (0.76, 0.42, 0.20), metallic=0.90, roughness=0.30),
        "prop": make_material(f"Ball_Prop_{team}", prop_rgb, metallic=0.10, roughness=0.28),
        "battery": make_material(f"Ball_Battery_{team}", (0.16, 0.18, 0.22), roughness=0.55),
        "lens": make_material(f"Ball_Lens_{team}", (0.02, 0.04, 0.06), metallic=0.35, roughness=0.08, coat=0.9),
        "fc_led": make_material(f"Ball_FC_LED_{team}", (0.18, 0.96, 0.56), roughness=0.2, emission=(0.15, 0.95, 0.52), emission_strength=4.0),
    }

    r_cage = BALL_RADIUS - 0.008  # outer surface with tube thickness hits exactly 0.20 m!
    rib_r = 0.0085

    # Protective spherical geodesic exoskeleton cage (3 orthogonal + 4 diagonal meridian ribs)
    add_torus("Cage_Equatorial_Main", r_cage, rib_r * 1.15, (0, 0, 0), mats["cage"], col, maj_seg=48, min_seg=12)
    add_torus("Cage_Meridian_XZ", r_cage, rib_r, (0, 0, 0), mats["cage"], col, rotation=(math.pi * 0.5, 0, 0), maj_seg=44, min_seg=10)
    add_torus("Cage_Meridian_YZ", r_cage, rib_r, (0, 0, 0), mats["cage"], col, rotation=(0, math.pi * 0.5, 0), maj_seg=44, min_seg=10)
    for deg in (45, 135):
        add_torus(
            f"Cage_Diag_{deg}",
            r_cage - 0.002,
            rib_r * 0.85,
            (0, 0, 0),
            mats["bumper"],
            col,
            rotation=(math.pi * 0.5, 0, math.radians(deg)),
            maj_seg=44,
            min_seg=10,
        )
    # Upper and lower latitude stiffening rings (gives signature FIDA drone soccer cage look!)
    for z_sign in (-1.0, 1.0):
        lat_z = z_sign * 0.115
        lat_r = math.sqrt(max(0.01, r_cage * r_cage - lat_z * lat_z))
        add_torus(f"Cage_Latitude_{int(z_sign)}", lat_r, rib_r * 0.72, (0, 0, lat_z), mats["cage"], col, maj_seg=40, min_seg=10)
        # Molded top/bottom spider hub cap
        add_cylinder(f"Cage_Hub_{int(z_sign)}", 0.044, 0.014, (0, 0, z_sign * (r_cage - 0.004)), mats["bumper"], col, segments=18)

    # Wraparound high-visibility emissive team LED strip (distinct name for runtime pulsing!)
    add_torus("LED_Team", r_cage - 0.013, 0.0095, (0, 0, 0.006), mats["led"], col, maj_seg=48, min_seg=10)
    add_torus("LED_Team_Upper", math.sqrt(r_cage * r_cage - 0.115 * 0.115) - 0.008, 0.0055, (0, 0, 0.115), mats["led"], col, maj_seg=40, min_seg=8)

    # Forward heading nose chevron facing +Y (unmistakable orientation in fast 3D play!)
    add_rod_between("Nose_Chevron_L", (0.0, r_cage + 0.008, 0.008), (-0.048, r_cage - 0.008, 0.008), 0.0075, mats["nose"], col, segments=10)
    add_rod_between("Nose_Chevron_R", (0.0, r_cage + 0.008, 0.008), (0.048, r_cage - 0.008, 0.008), 0.0075, mats["nose"], col, segments=10)

    # Internal Quadcopter X-Frame
    add_box("Frame_BottomPlate", (0.095, 0.115, 0.006), (0.0, 0.0, -0.022), mats["carbon"], col, bevel=0.001)
    add_box("Frame_TopPlate", (0.072, 0.092, 0.005), (0.0, 0.0, 0.022), mats["carbon"], col, bevel=0.001)
    # 4 diagonal arms extending to motors
    motor_xy = 0.082
    for name, mx, my, spin in (
        ("FL", -motor_xy, motor_xy, 1.0),
        ("FR", motor_xy, motor_xy, -1.0),
        ("RL", -motor_xy, -motor_xy, -1.0),
        ("RR", motor_xy, -motor_xy, 1.0),
    ):
        add_rod_between(f"Arm_{name}", (0.0, 0.0, -0.014), (mx, my, -0.014), 0.008, mats["carbon"], col, segments=8)
        # Motor bell + copper stator hint
        add_cylinder(f"Motor_Stator_{name}", 0.0145, 0.010, (mx, my, -0.002), mats["copper"], col, segments=16)
        add_cylinder(f"Motor_Bell_{name}", 0.0165, 0.014, (mx, my, 0.008), mats["motor"], col, segments=18)
        # Named propeller at exact shaft origin (Three.js spins around Y after glTF yup export!)
        build_propeller_mesh(f"Prop_{name}", 0.056, mats["prop"], col, (mx, my, 0.020), spin_sign=spin)

    # Internal FC stack + glowing status LED + underslung 4S LiPo battery pack
    add_box("FC_Stack", (0.042, 0.042, 0.026), (0.0, 0.0, 0.002), mats["bumper"], col, bevel=0.003)
    add_box("FC_Status_LED", (0.014, 0.014, 0.006), (0.0, 0.0, 0.026), mats["fc_led"], col)
    add_box("Battery_Pack", (0.050, 0.092, 0.036), (0.0, -0.005, -0.048), mats["battery"], col, bevel=0.005)
    add_box("Battery_Strap", (0.054, 0.018, 0.040), (0.0, -0.005, -0.048), mats["led"], col, bevel=0.002)

    # Forward FPV micro-camera pod facing +Y
    add_box("FPV_Cam_Body", (0.028, 0.024, 0.026), (0.0, 0.052, 0.002), mats["bumper"], col, bevel=0.003)
    add_cylinder("FPV_Cam_Lens", 0.0095, 0.014, (0.0, 0.068, 0.002), mats["lens"], col, rotation=(math.pi * 0.5, 0.0, 0.0), segments=16)


# ---------------------------------------------------------------------------
# Export & Verification Rendering
# ---------------------------------------------------------------------------

def export_collection_glb(col, output_path):
    output_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in col.all_objects:
        if obj.type == "MESH":
            obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(output_path),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    print(f"[EXPORT] {output_path} ({output_path.stat().st_size / 1024:.1f} KB)")


def add_camera(name, location, target, lens=32):
    cam_data = bpy.data.cameras.new(name)
    cam_data.lens = lens
    cam_data.clip_end = 150.0
    cam = bpy.data.objects.new(name, cam_data)
    cam.location = location
    direction = Vector(target) - Vector(location)
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(cam)
    return cam


def add_area_light(name, location, target, energy, color, size):
    data = bpy.data.lights.new(name, type="AREA")
    data.energy = energy
    data.color = color
    data.size = size
    obj = bpy.data.objects.new(name, data)
    obj.location = location
    direction = Vector(target) - Vector(location)
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(obj)
    return obj


def setup_render_world():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.transparent_max_bounces = 6

    world = bpy.data.worlds.new("ArenaWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.015, 0.025, 0.048, 1.0)
    bg.inputs["Strength"].default_value = 0.85

    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - High Contrast"
    except Exception:
        pass
    scene.view_settings.exposure = 0.35

    # Arena interior cool overhead key + red/blue end mood accents
    add_area_light("Key_Center", (0.0, 0.0, 5.2), (0.0, 0.0, 0.5), 1100, (0.90, 0.96, 1.0), 4.8)
    add_area_light("Key_North", (0.0, 5.6, 4.2), (0.0, 6.2, 2.0), 650, (1.0, 0.82, 0.84), 2.8)
    add_area_light("Key_South", (0.0, -5.6, 4.2), (0.0, -6.2, 2.0), 650, (0.78, 0.92, 1.0), 2.8)
    add_area_light("Fill_West", (-6.2, -2.5, 3.8), (0.0, 1.5, 1.8), 420, (0.76, 0.88, 1.0), 4.5)


def duplicate_ball_for_shot(src_col, name, location, rotation_z=0.0):
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    root.location = location
    root.rotation_euler = (0.0, 0.0, rotation_z)
    copies = []
    for obj in src_col.all_objects:
        if obj.type != "MESH":
            continue
        cp = obj.copy()
        cp.data = obj.data
        cp.parent = root
        bpy.context.scene.collection.objects.link(cp)
        copies.append(cp)
    return root, copies


def render_view(cam, path, width, height, samples, fmt="JPEG"):
    scene = bpy.context.scene
    scene.camera = cam
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.cycles.samples = samples
    scene.render.image_settings.file_format = fmt
    if fmt == "JPEG":
        scene.render.image_settings.quality = 90
    scene.render.filepath = str(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.render.render(write_still=True)
    print(f"[RENDER] {path}")


def main():
    args = parse_args()

    # Export Blue Ball cleanly in its own scene so node names have zero .001 suffixes
    clear_scene()
    blue_only = ensure_collection("DroneBall_Blue")
    build_drone_ball("blue", blue_only)
    export_collection_glb(blue_only, BLUE_BALL_GLB)

    # Export Red Ball cleanly in its own scene so node names are identical (Prop_FL, LED_Team, etc.)
    clear_scene()
    red_only = ensure_collection("DroneBall_Red")
    build_drone_ball("red", red_only)
    export_collection_glb(red_only, RED_BALL_GLB)

    # Build full arena and export GLB
    clear_scene()
    arena_col = ensure_collection("Arena")
    build_arena(arena_col)
    export_collection_glb(arena_col, ARENA_GLB)

    if args.skip_preview and not args.inspect:
        return

    # Rebuild balls purely for staging preview & close-up inspection renders
    blue_col = ensure_collection("DroneBall_Blue")
    red_col = ensure_collection("DroneBall_Red")
    build_drone_ball("blue", blue_col)
    build_drone_ball("red", red_col)
    for c in (blue_col, red_col):
        for obj in c.all_objects:
            obj.hide_render = True

    setup_render_world()
    # Stage dramatic blue Striker breaking toward red goal while red keeper & defenders converge
    staged_specs = [
        (blue_col, "Shot_B_Striker", (0.15, 4.45, 2.18), 0.08),
        (blue_col, "Shot_B_Guide", (-1.15, 3.35, 2.35), -0.18),
        (blue_col, "Shot_B_Mid", (1.20, 1.40, 1.95), 0.25),
        (blue_col, "Shot_B_Def", (-0.80, -2.50, 1.85), -0.10),
        (blue_col, "Shot_B_Keeper", (0.05, -5.95, 2.20), 0.0),
        (red_col, "Shot_R_Keeper", (-0.08, 6.08, 2.22), math.pi),
        (red_col, "Shot_R_Def1", (0.95, 4.75, 2.15), math.pi - 0.35),
        (red_col, "Shot_R_Def2", (-0.98, 4.20, 2.05), math.pi + 0.32),
        (red_col, "Shot_R_Mid", (0.85, 0.25, 2.40), math.pi - 0.15),
        (red_col, "Shot_R_Striker", (-0.35, -3.40, 2.12), math.pi + 0.12),
    ]
    for src, nm, loc, rz in staged_specs:
        duplicate_ball_for_shot(src, nm, loc, rz)

    # Temporarily hide near-west netting for crystal-clear hero shot
    net_west = bpy.data.objects.get("Skyfence_Net_West")
    if net_west:
        net_west.hide_render = True

    if not args.skip_preview:
        # Clean unobstructed interior diagonal shot from SW mid-air toward NE Red goal
        cam_hero = add_camera("Cam_Hero", (-2.95, -2.65, 2.95), (0.15, 4.8, 2.05), lens=21)
        render_view(cam_hero, PREVIEW_PATH, 1280, 720, args.samples, fmt="JPEG")

    if args.inspect:
        # 1. Wide Arena Overview
        cam_wide = add_camera("Cam_Wide", (-9.6, -7.8, 5.8), (0.0, 0.5, 1.5), lens=26)
        render_view(cam_wide, INSPECT_DIR / "01_arena_wide.png", 960, 540, 28, fmt="PNG")
        # 2. Red Goal Close-Up
        cam_goal = add_camera("Cam_Goal", (-1.8, 3.4, 2.45), (0.0, 6.45, 2.2), lens=36)
        render_view(cam_goal, INSPECT_DIR / "02_goal_closeup.png", 960, 540, 28, fmt="PNG")
        # 3. Top-Down Court Markings Verification
        cam_top = add_camera("Cam_Top", (0.0, -0.01, 16.5), (0.0, 0.0, 0.0), lens=24)
        net_top = bpy.data.objects.get("Skyfence_Net_Top")
        if net_top:
            net_top.hide_render = True
        render_view(cam_top, INSPECT_DIR / "03_court_topdown.png", 960, 540, 20, fmt="PNG")
        if net_top:
            net_top.hide_render = False
        # 4. Drone Ball Hero Close-Up (lifted cleanly above floor at z = 1.45 m!)
        duplicate_ball_for_shot(blue_col, "Shot_Ball_Inspect", (0.0, 0.0, 1.45), 0.35)
        cam_ball = add_camera("Cam_Ball", (-0.54, 0.42, 1.66), (0.0, 0.0, 1.44), lens=45)
        render_view(cam_ball, INSPECT_DIR / "04_drone_ball_closeup.png", 800, 600, 36, fmt="PNG")


if __name__ == "__main__":
    main()
