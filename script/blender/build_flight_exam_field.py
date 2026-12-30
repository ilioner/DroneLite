import argparse
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector


ROOT = Path(__file__).resolve().parents[2]
MODEL_PATH = ROOT / "frontend/public/models/flight/flight_exam_field.glb"
COLLIDERS_PATH = ROOT / "frontend/src/components/flight/examFieldColliders.json"
PREVIEW_PATH = ROOT / "frontend/public/images/bays/flight_exam_field_preview.jpg"
INSPECT_DIR = ROOT / "outputs/flight_exam_field_inspect"

# Strict elevation datum (Blender Z -> Three.js Y with EXAM_FIELD_GROUND_OFFSET = 0.0)
Z_ASPHALT = 0.0
Z_MARKING = 0.001
Z_TURF = -0.08
Z_CURB_TOP = 0.045
Z_PAVILION_DECK = 0.14


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--inspect", action="store_true", help="Render close-up verification angles")
    parser.add_argument("--samples", type=int, default=48, help="Cycles samples for hero preview")
    parser.add_argument("--colliders-only", action="store_true", help="Export collision manifest without rendering/GLB")
    return parser.parse_args(argv)


# ---------------------------------------------------------------------------
# Materials & Baked Procedural PBR Textures
# ---------------------------------------------------------------------------

def get_bsdf(mat):
    return next(node for node in mat.node_tree.nodes if node.type == "BSDF_PRINCIPLED")


def make_material(
    name,
    color,
    metallic=0.0,
    roughness=0.72,
    emission=None,
    emission_strength=0.0,
    coat=0.0,
):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1.0)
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
    return mat


def pack_texture_image(name, pixels):
    height, width, _ = pixels.shape
    image = bpy.data.images.new(name, width=width, height=height, alpha=True)
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    return image


def attach_image_texture(mat, image):
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = get_bsdf(mat)
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = image
    tex.interpolation = "Linear"
    links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])


def make_asphalt_material():
    size = 512
    axis = np.arange(size, dtype=np.float32) / size
    u, v = np.meshgrid(axis, axis)
    rng = np.random.default_rng(20261)

    # Multi-scale weathered asphalt aggregate + subtle tire-wear / rainwater patching
    patch = np.zeros((size, size), dtype=np.float32)
    for freq, amp, phase in ((1, 0.45, 0.4), (2, 0.35, 1.8), (5, 0.18, 2.7), (11, 0.10, 0.9)):
        patch += amp * np.sin(math.tau * (freq * u + 0.37 * freq * v) + phase)
        patch += amp * 0.65 * np.cos(math.tau * (0.29 * freq * u - freq * v) + phase * 1.4)
    grain = rng.normal(0.0, 0.017, (size, size)).astype(np.float32)
    pebbles = (rng.random((size, size)) > 0.985).astype(np.float32) * rng.uniform(0.025, 0.075, (size, size)).astype(np.float32)
    dark_speck = (rng.random((size, size)) > 0.985).astype(np.float32) * rng.uniform(-0.04, -0.015, (size, size)).astype(np.float32)

    # Subtle tar expansion seam lines (tileable)
    seam_u = np.exp(-((np.minimum(u, 1.0 - u) * size) ** 2) / 1.8) * -0.045
    seam_v = np.exp(-((np.minimum(v, 1.0 - v) * size) ** 2) / 1.8) * -0.045

    delta = patch * 0.011 + grain + pebbles + dark_speck + seam_u + seam_v
    pixels = np.empty((size, size, 4), dtype=np.float32)
    for ch, base in enumerate((0.088, 0.102, 0.114)):
        pixels[:, :, ch] = np.clip(base + delta, 0.02, 0.85)
    pixels[:, :, 3] = 1.0

    img = pack_texture_image("Tex_WeatheredAsphalt", pixels)
    mat = make_material("Field | weathered asphalt", (0.088, 0.102, 0.114), metallic=0.03, roughness=0.88)
    attach_image_texture(mat, img)
    return mat


def make_concrete_material():
    size = 512
    axis = np.arange(size, dtype=np.float32) / size
    u, v = np.meshgrid(axis, axis)
    rng = np.random.default_rng(30417)

    mottle = (
        0.016 * np.sin(math.tau * (2 * u + v) + 0.5)
        + 0.012 * np.cos(math.tau * (3 * u - 2 * v) + 1.9)
        + rng.normal(0.0, 0.013, (size, size)).astype(np.float32)
    )
    # Brushed concrete joint grid (2x2 slabs per tile)
    ju = np.minimum(np.mod(u * 2.0, 1.0), 1.0 - np.mod(u * 2.0, 1.0))
    jv = np.minimum(np.mod(v * 2.0, 1.0), 1.0 - np.mod(v * 2.0, 1.0))
    joint = (np.exp(-((ju * size / 2.0) ** 2) / 1.4) + np.exp(-((jv * size / 2.0) ** 2) / 1.4)) * -0.065

    pixels = np.empty((size, size, 4), dtype=np.float32)
    for ch, base in enumerate((0.35, 0.375, 0.385)):
        pixels[:, :, ch] = np.clip(base + mottle + joint, 0.06, 0.90)
    pixels[:, :, 3] = 1.0

    img = pack_texture_image("Tex_BrushedConcrete", pixels)
    mat = make_material("Field | brushed concrete", (0.35, 0.375, 0.385), metallic=0.02, roughness=0.84)
    attach_image_texture(mat, img)
    return mat


def make_turf_material():
    size = 512
    axis = np.arange(size, dtype=np.float32) / size
    u, v = np.meshgrid(axis, axis)
    rng = np.random.default_rng(91823)

    # Subtle airfield mower stripes + organic clover/soil mottling
    mower = 0.012 * np.sin(math.tau * 4.0 * u)
    organic = (
        0.012 * np.sin(math.tau * (2 * u + 3 * v) + 0.8)
        + 0.010 * np.cos(math.tau * (5 * u - 4 * v) + 2.3)
        + rng.normal(0.0, 0.016, (size, size)).astype(np.float32)
    )
    dry_blade = (rng.random((size, size)) > 0.965).astype(np.float32) * 0.032

    pixels = np.empty((size, size, 4), dtype=np.float32)
    pixels[:, :, 0] = np.clip(0.058 + mower * 0.6 + organic * 0.7 + dry_blade, 0.015, 0.65)
    pixels[:, :, 1] = np.clip(0.138 + mower * 1.1 + organic + dry_blade * 0.5, 0.03, 0.65)
    pixels[:, :, 2] = np.clip(0.048 + mower * 0.4 + organic * 0.4, 0.015, 0.55)
    pixels[:, :, 3] = 1.0

    img = pack_texture_image("Tex_MaintainedTurf", pixels)
    mat = make_material("Field | maintained turf", (0.058, 0.138, 0.048), metallic=0.0, roughness=0.94)
    attach_image_texture(mat, img)
    return mat


def build_materials():
    return {
        "asphalt": make_asphalt_material(),
        "asphaltDark": make_material("Field | helipad dark asphalt", (0.055, 0.068, 0.078), 0.04, 0.85),
        "concrete": make_concrete_material(),
        "concreteDark": make_material("Field | curb concrete", (0.24, 0.265, 0.28), 0.02, 0.88),
        "turf": make_turf_material(),
        "white": make_material("Marking | aviation white", (0.86, 0.89, 0.88), 0.0, 0.52),
        "yellow": make_material("Marking | safety yellow", (0.92, 0.60, 0.05), 0.0, 0.48),
        "blue": make_material("Marking | aviation blue", (0.03, 0.24, 0.42), 0.08, 0.42),
        "red": make_material("Safety | signal red", (0.68, 0.06, 0.045), 0.05, 0.42, coat=0.2),
        "orange": make_material("Safety | hi-vis orange", (0.94, 0.20, 0.02), 0.0, 0.44),
        "rubber": make_material("Safety | black rubber", (0.026, 0.032, 0.038), 0.0, 0.90),
        "steel": make_material("Metal | galvanized steel", (0.44, 0.51, 0.55), 0.78, 0.32),
        "aluminum": make_material("Metal | brushed aluminum", (0.60, 0.65, 0.68), 0.84, 0.28),
        "darkSteel": make_material("Metal | powder-coated steel", (0.065, 0.088, 0.105), 0.68, 0.38),
        "hangarWall": make_material("Hangar | insulated panel", (0.44, 0.50, 0.54), 0.20, 0.62),
        "hangarTrim": make_material("Hangar | architectural trim", (0.085, 0.135, 0.18), 0.52, 0.42),
        "hangarRoof": make_material("Hangar | standing-seam roof", (0.12, 0.18, 0.23), 0.55, 0.46),
        "glass": make_material("Glass | tinted architectural", (0.03, 0.14, 0.22), 0.18, 0.08, coat=0.9),
        "canvas": make_material("Canopy | tensioned PVC", (0.80, 0.82, 0.80), 0.0, 0.78),
        "wood": make_material("Furniture | sealed oak", (0.30, 0.19, 0.10), 0.0, 0.64),
        "esdMat": make_material("Equipment | ESD workmat", (0.06, 0.18, 0.16), 0.0, 0.76),
        "pelican": make_material("Equipment | rugged case", (0.095, 0.115, 0.135), 0.10, 0.54),
        "pelicanFoam": make_material("Equipment | EVA foam", (0.032, 0.036, 0.042), 0.0, 0.95),
        "battery": make_material("Equipment | LiPo battery", (0.06, 0.24, 0.48), 0.15, 0.40),
        "screen": make_material(
            "Control | telemetry screen",
            (0.03, 0.20, 0.28),
            0.05,
            0.22,
            emission=(0.06, 0.45, 0.65),
            emission_strength=1.4,
        ),
        "ledWarm": make_material(
            "Light | stadium LED warm",
            (1.0, 0.95, 0.82),
            0.0,
            0.18,
            emission=(1.0, 0.92, 0.76),
            emission_strength=4.5,
        ),
        "ledAmber": make_material(
            "Light | pad beacon amber",
            (1.0, 0.66, 0.12),
            0.0,
            0.20,
            emission=(1.0, 0.62, 0.08),
            emission_strength=3.0,
        ),
        "ledRed": make_material(
            "Light | obstruction beacon red",
            (0.95, 0.10, 0.06),
            0.0,
            0.22,
            emission=(1.0, 0.10, 0.05),
            emission_strength=3.8,
        ),
        "ledGreen": make_material(
            "Light | status LED green",
            (0.12, 0.82, 0.34),
            0.0,
            0.22,
            emission=(0.12, 0.88, 0.36),
            emission_strength=2.6,
        ),
        "skin": make_material("Staff | skin", (0.52, 0.34, 0.24), 0.0, 0.74),
        "hair": make_material("Staff | hair", (0.045, 0.038, 0.035), 0.0, 0.82),
        "uniform": make_material("Staff | jacket navy", (0.065, 0.115, 0.18), 0.0, 0.80),
        "pants": make_material("Staff | trousers charcoal", (0.055, 0.072, 0.092), 0.0, 0.85),
        "hiVis": make_material("Staff | reflective vest", (0.92, 0.50, 0.02), 0.0, 0.56),
        "reflective": make_material("Safety | silver reflective", (0.78, 0.82, 0.85), 0.65, 0.25),
        "bark": make_material("Nature | tree bark", (0.14, 0.09, 0.055), 0.0, 0.92),
        "foliageA": make_material("Nature | foliage deep", (0.045, 0.125, 0.048), 0.0, 0.88),
        "foliageB": make_material("Nature | foliage mid", (0.072, 0.175, 0.062), 0.0, 0.86),
        "foliageC": make_material("Nature | foliage bright", (0.105, 0.215, 0.072), 0.0, 0.85),
    }


# ---------------------------------------------------------------------------
# Geometry Primitives & Zone Registry
# ---------------------------------------------------------------------------

ZONES = {}
COLLIDERS = []
GROUND_ZONES = []


def _r3(v):
    return round(float(v), 4)


def add_box_collider(cid, bx0, bx1, by0, by1, bz0, bz1):
    """Register an axis-aligned solid collider in Blender world coords -> exported as Three.js (X, Z, -Y)."""
    COLLIDERS.append(
        {
            "id": cid,
            "kind": "box",
            "minX": _r3(min(bx0, bx1)),
            "maxX": _r3(max(bx0, bx1)),
            "minY": _r3(min(bz0, bz1)),
            "maxY": _r3(max(bz0, bz1)),
            "minZ": _r3(-max(by0, by1)),
            "maxZ": _r3(-min(by0, by1)),
        }
    )


def add_cylinder_collider(cid, bx, by, radius, bz0, bz1):
    """Register a vertical cylinder collider in Blender world coords -> exported as Three.js (X, Z, -Y)."""
    COLLIDERS.append(
        {
            "id": cid,
            "kind": "cylinder",
            "x": _r3(bx),
            "z": _r3(-by),
            "radius": _r3(radius),
            "minY": _r3(min(bz0, bz1)),
            "maxY": _r3(max(bz0, bz1)),
        }
    )


def add_ground_zone(gid, bx0, bx1, by0, by1, elevation):
    """Register a flat navigable ground elevation patch in Blender coords -> Three.js."""
    GROUND_ZONES.append(
        {
            "id": gid,
            "minX": _r3(min(bx0, bx1)),
            "maxX": _r3(max(bx0, bx1)),
            "minZ": _r3(-max(by0, by1)),
            "maxZ": _r3(-min(by0, by1)),
            "elevation": _r3(elevation),
        }
    )


def register(obj, zone):
    ZONES.setdefault(zone, []).append(obj)
    return obj


def ensure_uv_box_projection(mesh, tile=4.0):
    uv_layer = mesh.uv_layers.get("UVMap") or mesh.uv_layers.new(name="UVMap")
    for poly in mesh.polygons:
        n = poly.normal
        axis = max(range(3), key=lambda idx: abs(n[idx]))
        for loop_idx in poly.loop_indices:
            co = mesh.vertices[mesh.loops[loop_idx].vertex_index].co
            if axis == 2:
                uv = (co.x / tile, co.y / tile)
            elif axis == 1:
                uv = (co.x / tile, co.z / tile)
            else:
                uv = (co.y / tile, co.z / tile)
            uv_layer.data[loop_idx].uv = uv


def create_mesh_object(name, bm, mat, zone, smooth=False, uv_tile=None):
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    if smooth:
        for poly in mesh.polygons:
            poly.use_smooth = True
    ensure_uv_box_projection(mesh, tile=uv_tile or 4.0)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return register(obj, zone)


def add_box(
    name,
    center,
    dims,
    mat,
    zone,
    bevel=0.0,
    bevel_segments=2,
    rotation=(0.0, 0.0, 0.0),
    uv_tile=None,
):
    bm = bmesh.new()
    sx, sy, sz = dims
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0.0:
        max_b = min(sx, sy, sz) * 0.42
        width = min(bevel, max_b)
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=width,
            segments=bevel_segments,
            affect="EDGES",
            clamp_overlap=True,
        )
    if any(abs(a) > 1e-6 for a in rotation):
        rot_mat = Euler(rotation, "XYZ").to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=rot_mat, verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(center), verts=bm.verts)
    return create_mesh_object(name, bm, mat, zone, smooth=(bevel > 0.0 and bevel_segments >= 2), uv_tile=uv_tile)


def add_box_grounded(name, cx, cy, z_bottom, sx, sy, sz, mat, zone, bevel=0.0, rot_z=0.0, uv_tile=None):
    return add_box(
        name,
        (cx, cy, z_bottom + sz * 0.5),
        (sx, sy, sz),
        mat,
        zone,
        bevel=bevel,
        rotation=(0.0, 0.0, rot_z),
        uv_tile=uv_tile,
    )


def add_cylinder(
    name,
    center,
    r_bottom,
    height,
    mat,
    zone,
    r_top=None,
    segments=24,
    rotation=(0.0, 0.0, 0.0),
    cap_ends=True,
    smooth=True,
):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=cap_ends,
        cap_tris=False,
        segments=segments,
        radius1=r_bottom,
        radius2=r_bottom if r_top is None else r_top,
        depth=height,
    )
    if any(abs(a) > 1e-6 for a in rotation):
        bmesh.ops.transform(bm, matrix=Euler(rotation, "XYZ").to_matrix().to_4x4(), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(center), verts=bm.verts)
    obj = create_mesh_object(name, bm, mat, zone, smooth=False)
    if smooth:
        for poly in obj.data.polygons:
            poly.use_smooth = len(poly.vertices) == 4
    return obj


def add_cylinder_grounded(name, cx, cy, z_bottom, r_bottom, height, mat, zone, r_top=None, segments=24, cap_ends=True):
    return add_cylinder(
        name,
        (cx, cy, z_bottom + height * 0.5),
        r_bottom,
        height,
        mat,
        zone,
        r_top=r_top,
        segments=segments,
        cap_ends=cap_ends,
    )


def add_beam(name, start, end, radius, mat, zone, segments=12, r_end=None):
    a, b = Vector(start), Vector(end)
    vec = b - a
    length = vec.length
    if length < 1e-5:
        return None
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius,
        radius2=radius if r_end is None else r_end,
        depth=length,
    )
    rot_mat = vec.to_track_quat("Z", "Y").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=rot_mat, verts=bm.verts)
    bmesh.ops.translate(bm, vec=(a + b) * 0.5, verts=bm.verts)
    obj = create_mesh_object(name, bm, mat, zone, smooth=False)
    for poly in obj.data.polygons:
        poly.use_smooth = len(poly.vertices) == 4
    return obj


def add_sphere(name, center, scale, mat, zone, segments=16, rings=10):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=1.0)
    bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(center), verts=bm.verts)
    return create_mesh_object(name, bm, mat, zone, smooth=True)


def add_flat_ring(name, cx, cy, r_inner, r_outer, z_bottom, thickness, mat, zone, segments=72):
    """Crisp flat-extruded painted ground ring (zero torus pipe artifacts)."""
    bm = bmesh.new()
    z0 = z_bottom
    z1 = z_bottom + thickness
    ring_b_in, ring_b_out, ring_t_in, ring_t_out = [], [], [], []
    for i in range(segments):
        a = math.tau * i / segments
        ca, sa = math.cos(a), math.sin(a)
        ring_b_in.append(bm.verts.new((cx + r_inner * ca, cy + r_inner * sa, z0)))
        ring_b_out.append(bm.verts.new((cx + r_outer * ca, cy + r_outer * sa, z0)))
        ring_t_in.append(bm.verts.new((cx + r_inner * ca, cy + r_inner * sa, z1)))
        ring_t_out.append(bm.verts.new((cx + r_outer * ca, cy + r_outer * sa, z1)))
    for i in range(segments):
        j = (i + 1) % segments
        bm.faces.new((ring_t_in[i], ring_t_out[i], ring_t_out[j], ring_t_in[j]))
        bm.faces.new((ring_b_out[i], ring_b_in[i], ring_b_in[j], ring_b_out[j]))
        bm.faces.new((ring_b_out[i], ring_b_out[j], ring_t_out[j], ring_t_out[i]))
        bm.faces.new((ring_b_in[j], ring_b_in[i], ring_t_in[i], ring_t_in[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return create_mesh_object(name, bm, mat, zone, smooth=False)


def add_flat_dashed_ring(name, cx, cy, radius, width, z_bottom, thickness, mat, zone, count=36, duty=0.55):
    bm = bmesh.new()
    z0, z1 = z_bottom, z_bottom + thickness
    r_in = radius - width * 0.5
    r_out = radius + width * 0.5
    step = math.tau / count
    arc = step * duty
    sub = 3
    for idx in range(count):
        a0 = idx * step
        pts_in_t, pts_out_t, pts_in_b, pts_out_b = [], [], [], []
        for s in range(sub + 1):
            a = a0 + arc * (s / sub)
            ca, sa = math.cos(a), math.sin(a)
            pts_in_b.append(bm.verts.new((cx + r_in * ca, cy + r_in * sa, z0)))
            pts_out_b.append(bm.verts.new((cx + r_out * ca, cy + r_out * sa, z0)))
            pts_in_t.append(bm.verts.new((cx + r_in * ca, cy + r_in * sa, z1)))
            pts_out_t.append(bm.verts.new((cx + r_out * ca, cy + r_out * sa, z1)))
        for s in range(sub):
            bm.faces.new((pts_in_t[s], pts_out_t[s], pts_out_t[s + 1], pts_in_t[s + 1]))
            bm.faces.new((pts_out_b[s], pts_in_b[s], pts_in_b[s + 1], pts_out_b[s + 1]))
            bm.faces.new((pts_out_b[s], pts_out_b[s + 1], pts_out_t[s + 1], pts_out_t[s]))
            bm.faces.new((pts_in_b[s + 1], pts_in_b[s], pts_in_t[s], pts_in_t[s + 1]))
        bm.faces.new((pts_in_b[0], pts_out_b[0], pts_out_t[0], pts_in_t[0]))
        bm.faces.new((pts_out_b[-1], pts_in_b[-1], pts_in_t[-1], pts_out_t[-1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return create_mesh_object(name, bm, mat, zone, smooth=False)


def add_flat_chevron(name, cx, cy, z_bottom, length, width, heading, mat, zone, thickness=0.003):
    """Flat painted directional chevron arrow pointing along `heading` (radians from +X)."""
    bm = bmesh.new()
    z0, z1 = z_bottom, z_bottom + thickness
    hw = width * 0.5
    hl = length * 0.5
    bar = width * 0.24
    # 6-point chevron polygon in local XY pointing along +X
    pts_2d = [
        (-hl, -hw),
        (-hl + bar * 1.4, -hw),
        (hl, 0.0),
        (-hl + bar * 1.4, hw),
        (-hl, hw),
        (hl - bar * 1.4, 0.0),
    ]
    ch, sh = math.cos(heading), math.sin(heading)
    bot_v, top_v = [], []
    for px, py in pts_2d:
        wx = cx + px * ch - py * sh
        wy = cy + px * sh + py * ch
        bot_v.append(bm.verts.new((wx, wy, z0)))
        top_v.append(bm.verts.new((wx, wy, z1)))
    # Split into 2 quads so normals & triangulation are pristine
    # Lower arm: 0, 1, 2, 5; Upper arm: 5, 2, 3, 4
    for quad in ((0, 1, 2, 5), (5, 2, 3, 4)):
        bm.faces.new([top_v[i] for i in quad])
        bm.faces.new([bot_v[i] for i in reversed(quad)])
    n = len(pts_2d)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((bot_v[i], bot_v[j], top_v[j], top_v[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return create_mesh_object(name, bm, mat, zone, smooth=False)


def add_text_mesh(name, body, location, size, mat, zone, rotation=(0.0, 0.0, 0.0), extrude=0.003):
    curve = bpy.data.curves.new(name, "FONT")
    curve.body = body
    curve.align_x = "CENTER"
    curve.align_y = "CENTER"
    curve.size = size
    curve.extrude = extrude
    curve.resolution_u = 4
    obj = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = rotation
    obj.data.materials.append(mat)
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    res = bpy.context.active_object
    res.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    ensure_uv_box_projection(res.data, tile=1.0)
    res.select_set(False)
    return register(res, zone)


def add_prism_roof(name, cx, cy, z_eave, length_x, width_y, ridge_height, overhang, mat, zone, ridge_along="X"):
    """True pitched gable roof slab with thickness and eaves overhang."""
    bm = bmesh.new()
    thick = 0.14
    hx = length_x * 0.5 + overhang
    hy = width_y * 0.5 + overhang
    if ridge_along == "X":
        # Ridge runs along X (center y=0), slopes fall to +/- Y
        profile = [
            (-hy, z_eave),
            (0.0, z_eave + ridge_height),
            (hy, z_eave),
            (hy, z_eave + thick),
            (0.0, z_eave + ridge_height + thick),
            (-hy, z_eave + thick),
        ]
        front = [bm.verts.new((cx - hx, cy + py, pz)) for py, pz in profile]
        back = [bm.verts.new((cx + hx, cy + py, pz)) for py, pz in profile]
    else:
        # Ridge runs along Y (center x=0), slopes fall to +/- X
        profile = [
            (-hx, z_eave),
            (0.0, z_eave + ridge_height),
            (hx, z_eave),
            (hx, z_eave + thick),
            (0.0, z_eave + ridge_height + thick),
            (-hx, z_eave + thick),
        ]
        front = [bm.verts.new((cx + px, cy - hy, pz)) for px, pz in profile]
        back = [bm.verts.new((cx + px, cy + hy, pz)) for px, pz in profile]

    n = len(profile)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[i], back[i], back[j], front[j]))
    # Split gable end caps into 2 clean quads each
    for quad in ((0, 1, 4, 5), (1, 2, 3, 4)):
        bm.faces.new([front[i] for i in quad])
        bm.faces.new([back[i] for i in reversed(quad)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return create_mesh_object(name, bm, mat, zone, smooth=False)


def add_gable_triangle(name, x_face, cy, z_eave, width_y, ridge_height, thickness, mat, zone):
    """Fills the triangular gable wall cleanly underneath a roof whose ridge runs along X."""
    bm = bmesh.new()
    hy = width_y * 0.5
    ht = thickness * 0.5
    v0 = [
        bm.verts.new((x_face - ht, cy - hy, z_eave)),
        bm.verts.new((x_face - ht, cy + hy, z_eave)),
        bm.verts.new((x_face - ht, cy, z_eave + ridge_height)),
    ]
    v1 = [
        bm.verts.new((x_face + ht, cy - hy, z_eave)),
        bm.verts.new((x_face + ht, cy + hy, z_eave)),
        bm.verts.new((x_face + ht, cy, z_eave + ridge_height)),
    ]
    bm.faces.new(v0)
    bm.faces.new(list(reversed(v1)))
    for i in range(3):
        j = (i + 1) % 3
        bm.faces.new((v0[i], v1[i], v1[j], v0[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return create_mesh_object(name, bm, mat, zone, smooth=False)


# ---------------------------------------------------------------------------
# Reusable Detailed Props (Zero Clipping!)
# ---------------------------------------------------------------------------

def build_traffic_cone(name, x, y, z_ground, height, mat_dict, zone):
    """Properly grounded traffic cone with exact slope-matched reflective collars."""
    base_h = 0.042
    # Weighted octagonal rubber base resting cleanly on z_ground
    add_box_grounded(f"{name}_base", x, y, z_ground, 0.34, 0.34, base_h, mat_dict["rubber"], zone, bevel=0.015)
    add_cylinder_collider(f"cone_{name}", x, y, 0.17, z_ground, z_ground + base_h + height)
    # Tapered orange cone body sitting flush on base
    cone_z0 = z_ground + base_h - 0.002
    r_bot = height * 0.215
    r_top = 0.036
    add_cylinder_grounded(
        f"{name}_body", x, y, cone_z0, r_bot, height, mat_dict["orange"], zone, r_top=r_top, segments=24
    )
    # Two slope-matched reflective silver-white collars (NEVER inverted, NEVER clipping!)
    for idx, (f0, f1) in enumerate(((0.34, 0.48), (0.60, 0.78))):
        zb = cone_z0 + height * f0
        zt = cone_z0 + height * f1
        rb = r_bot + (r_top - r_bot) * f0 + 0.0022
        rt = r_bot + (r_top - r_bot) * f1 + 0.0022
        add_cylinder_grounded(
            f"{name}_collar_{idx + 1}",
            x,
            y,
            zb,
            rb,
            zt - zb,
            mat_dict["white"],
            zone,
            r_top=rt,
            segments=24,
            cap_ends=False,
        )


def build_station_plaque(number, x, y, mat_dict, zone):
    """Low-profile bevelled concrete/steel exam station plaque with pilot-readable number."""
    add_box_grounded(f"Station_{number:02d}_pad", x, y, Z_ASPHALT, 0.88, 0.88, 0.032, mat_dict["concreteDark"], zone, bevel=0.014)
    add_box_grounded(f"Station_{number:02d}_frame", x, y, Z_ASPHALT + 0.032, 0.76, 0.76, 0.016, mat_dict["darkSteel"], zone, bevel=0.006)
    add_box_grounded(f"Station_{number:02d}_face", x, y, Z_ASPHALT + 0.048, 0.68, 0.68, 0.006, mat_dict["blue"], zone, bevel=0.002)
    add_text_mesh(
        f"Station_{number:02d}_num",
        f"{number:02d}",
        (x, y, Z_ASPHALT + 0.056),
        0.34,
        mat_dict["white"],
        zone,
        rotation=(0.0, 0.0, math.pi),
        extrude=0.003,
    )


def build_safety_bollard(name, x, y, z_ground, mat_dict, zone, height=0.88):
    add_cylinder_collider(f"bollard_{name}", x, y, 0.12, z_ground, z_ground + height + 0.02)
    add_cylinder_grounded(f"{name}_flange", x, y, z_ground, 0.135, 0.022, mat_dict["darkSteel"], zone, segments=16)
    for b in range(4):
        a = math.tau * b / 4 + math.pi / 4
        add_cylinder_grounded(
            f"{name}_bolt_{b}", x + 0.105 * math.cos(a), y + 0.105 * math.sin(a), z_ground + 0.022, 0.011, 0.012, mat_dict["steel"], zone, segments=6
        )
    add_cylinder_grounded(f"{name}_post", x, y, z_ground + 0.022, 0.068, height - 0.05, mat_dict["yellow"], zone, segments=20)
    for idx, zf in enumerate((0.52, 0.74)):
        add_cylinder_grounded(
            f"{name}_band_{idx}", x, y, z_ground + height * zf, 0.0705, 0.085, mat_dict["darkSteel"], zone, segments=20, cap_ends=False
        )
    add_sphere(f"{name}_cap", (x, y, z_ground + height - 0.028), (0.068, 0.068, 0.045), mat_dict["yellow"], zone, segments=16, rings=8)


def build_human_figure(name, x, y, z_ground, heading, mat_dict, zone, pose="pilot", seated=False):
    """
    Articulated, cleanly proportioned stylized human figure.
    All body parts are authored in local space (facing +Y locally, rotated by `heading` around Z)
    so ZERO limbs ever detach or twist!
    Note: heading = pi makes the figure face -Y (toward the active flight field).
    """
    rot_m = Euler((0.0, 0.0, heading), "XYZ").to_matrix()
    origin = Vector((x, y, z_ground))
    add_cylinder_collider(f"person_{name}", x, y, 0.28, z_ground, z_ground + (1.42 if seated else 1.82))

    def to_world(pt):
        return origin + rot_m @ Vector(pt)

    def local_box(part, center, dims, mat, bevel=0.015, local_rot=(0.0, 0.0, 0.0)):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=Vector(dims), verts=bm.verts)
        if bevel > 0.0:
            bmesh.ops.bevel(
                bm,
                geom=list(bm.edges),
                offset=min(bevel, min(dims) * 0.4),
                segments=2,
                affect="EDGES",
                clamp_overlap=True,
            )
        m_local = Euler(local_rot, "XYZ").to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=m_local, verts=bm.verts)
        bmesh.ops.translate(bm, vec=Vector(center), verts=bm.verts)
        bmesh.ops.transform(bm, matrix=rot_m.to_4x4(), verts=bm.verts)
        bmesh.ops.translate(bm, vec=origin, verts=bm.verts)
        return create_mesh_object(f"{name}_{part}", bm, mat, zone, smooth=True)

    def local_limb(part, p0, p1, r0, r1, mat):
        return add_beam(f"{name}_{part}", to_world(p0), to_world(p1), r0, mat, zone, segments=12, r_end=r1)

    def local_sphere(part, center, scale, mat):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=1.0)
        bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
        bmesh.ops.translate(bm, vec=Vector(center), verts=bm.verts)
        bmesh.ops.transform(bm, matrix=rot_m.to_4x4(), verts=bm.verts)
        bmesh.ops.translate(bm, vec=origin, verts=bm.verts)
        return create_mesh_object(f"{name}_{part}", bm, mat, zone, smooth=True)

    if seated:
        # Seated on examiner chair (seat surface ~0.46m above deck)
        for side in (-1, 1):
            sx = side * 0.115
            # Shoes grounded firmly on z_ground
            local_box(f"shoe_{side}", (sx, 0.28, 0.042), (0.095, 0.23, 0.084), mat_dict["rubber"], bevel=0.025)
            local_limb(f"shin_{side}", (sx, 0.25, 0.075), (sx, 0.23, 0.44), 0.048, 0.056, mat_dict["pants"])
            local_limb(f"thigh_{side}", (sx, 0.23, 0.45), (sx, -0.02, 0.49), 0.064, 0.072, mat_dict["pants"])
        pelvis_z = 0.51
    else:
        for side in (-1, 1):
            sx = side * 0.11
            # Shoes grounded at z = 0.0
            local_box(f"shoe_{side}", (sx, 0.045, 0.042), (0.095, 0.24, 0.084), mat_dict["rubber"], bevel=0.025)
            # Lower leg + upper leg
            local_limb(f"shin_{side}", (sx, 0.0, 0.075), (sx, 0.015, 0.47), 0.048, 0.058, mat_dict["pants"])
            local_limb(f"thigh_{side}", (sx, 0.015, 0.47), (sx, 0.0, 0.88), 0.058, 0.072, mat_dict["pants"])
        pelvis_z = 0.88

    # Pelvis & seamless tapered torso (smooth collar, belt & shoulder yoke)
    local_box("pelvis", (0.0, 0.0, pelvis_z + 0.045), (0.31, 0.21, 0.16), mat_dict["pants"], bevel=0.06)
    local_box("belt", (0.0, 0.0, pelvis_z + 0.12), (0.33, 0.225, 0.042), mat_dict["rubber"], bevel=0.015)
    torso_z = pelvis_z + 0.36
    local_box("torso", (0.0, 0.0, torso_z), (0.39, 0.225, 0.48), mat_dict["uniform"], bevel=0.08)
    # Shoulder yoke smoothly bridging torso to upper arms
    local_box("shoulder_yoke", (0.0, 0.0, torso_z + 0.165), (0.46, 0.20, 0.13), mat_dict["uniform"], bevel=0.055)
    local_box("collar", (0.0, 0.0, torso_z + 0.24), (0.16, 0.16, 0.055), mat_dict["uniform"], bevel=0.02)

    # Fitted high-visibility safety vest with reflective silver bands
    if pose in ("pilot", "observer"):
        local_box("vest", (0.0, 0.0, torso_z - 0.005), (0.408, 0.242, 0.42), mat_dict["hiVis"], bevel=0.065)
        for rz in (torso_z - 0.12, torso_z - 0.02):
            local_box(f"vest_stripe_{rz:.2f}", (0.0, 0.0, rz), (0.415, 0.248, 0.032), mat_dict["reflective"], bevel=0.008)

    # Neck, head, hair & cap
    neck_z = torso_z + 0.26
    local_limb("neck", (0.0, 0.0, torso_z + 0.21), (0.0, 0.0, neck_z + 0.06), 0.055, 0.050, mat_dict["skin"])
    head_z = neck_z + 0.15
    local_sphere("head", (0.0, 0.01, head_z), (0.105, 0.118, 0.125), mat_dict["skin"])
    # Cap crown & visor facing +Y (forward)
    local_sphere("cap_crown", (0.0, -0.005, head_z + 0.042), (0.112, 0.122, 0.088), mat_dict["blue" if pose == "pilot" else "darkSteel"])
    local_box("cap_visor", (0.0, 0.125, head_z + 0.035), (0.17, 0.11, 0.016), mat_dict["blue" if pose == "pilot" else "darkSteel"], bevel=0.006, local_rot=(0.14, 0.0, 0.0))

    # Shoulders, arms, hands, and held equipment
    sh_z = torso_z + 0.17
    for side in (-1, 1):
        sh = (side * 0.21, 0.0, sh_z)
        local_sphere(f"shoulder_{side}", sh, (0.064, 0.064, 0.064), mat_dict["uniform"])
        if pose == "pilot":
            elbow = (side * 0.25, 0.08, sh_z - 0.25)
            wrist = (side * 0.14, 0.30, sh_z - 0.21)
        elif pose == "observer":
            elbow = (side * 0.25, 0.05, sh_z - 0.24)
            wrist = (side * 0.11, 0.28, sh_z - 0.18) if side == -1 else (side * 0.18, 0.24, sh_z - 0.20)
        else:
            # Seated at examiner keyboard
            elbow = (side * 0.24, 0.07, sh_z - 0.24)
            wrist = (side * 0.14, 0.33, sh_z - 0.22)
        local_limb(f"upper_arm_{side}", sh, elbow, 0.050, 0.044, mat_dict["uniform"])
        local_limb(f"forearm_{side}", elbow, wrist, 0.042, 0.036, mat_dict["uniform"])
        local_sphere(f"hand_{side}", wrist, (0.040, 0.048, 0.034), mat_dict["skin"])

    if pose == "pilot":
        # Detailed RC transmitter held cleanly between both hands
        tx_pos = (0.0, 0.33, sh_z - 0.20)
        local_box("tx_body", tx_pos, (0.24, 0.13, 0.065), mat_dict["darkSteel"], bevel=0.014, local_rot=(-0.38, 0.0, 0.0))
        local_box("tx_screen", (0.0, 0.34, sh_z - 0.165), (0.14, 0.075, 0.012), mat_dict["screen"], bevel=0.004, local_rot=(-0.38, 0.0, 0.0))
        for side in (-1, 1):
            # Twin gimbals + dual 2.4GHz folding antennas
            local_limb(f"tx_ant_{side}", (side * 0.07, 0.38, sh_z - 0.16), (side * 0.085, 0.43, sh_z - 0.01), 0.005, 0.004, mat_dict["rubber"])
            # Neck lanyard strap
            local_limb(f"tx_strap_{side}", (side * 0.06, 0.05, neck_z), (side * 0.03, 0.30, sh_z - 0.17), 0.007, 0.007, mat_dict["blue"])
    elif pose == "observer":
        # Scoring clipboard / rugged tablet
        local_box("tablet", (0.0, 0.30, sh_z - 0.19), (0.22, 0.28, 0.018), mat_dict["darkSteel"], bevel=0.006, local_rot=(-0.45, 0.0, 0.0))
        local_box("tablet_page", (0.0, 0.305, sh_z - 0.178), (0.18, 0.23, 0.005), mat_dict["white"], bevel=0.002, local_rot=(-0.45, 0.0, 0.0))


# ---------------------------------------------------------------------------
# 1. Site Ground, Concrete Aprons, Curbs & Drainage
# ---------------------------------------------------------------------------

def build_site_ground(mat):
    zone = "Site_Ground"
    # Broad airfield turf parcel extending smoothly around the entire exam site
    add_box_grounded("Turf_Parcel", -3.0, 1.0, Z_TURF - 0.35, 118.0, 102.0, 0.35, mat["turf"], zone, bevel=0.0, uv_tile=14.0)

    # Main exam field asphalt deck: X in [-22.4, +22.4] (44.8m), Y in [-22.4, +23.8] (46.2m), top EXACTLY at Z = 0.0
    add_box_grounded("ExamField_Asphalt", 0.0, 0.7, Z_TURF - 0.04, 44.8, 46.2, 0.04 - Z_TURF, mat["asphalt"], zone, bevel=0.0, uv_tile=6.5)
    add_ground_zone("exam_asphalt", -22.4, 22.4, -22.4, 23.8, Z_ASPHALT)

    # Concrete control & check-in apron along south edge: Y in [18.4, 24.4], flush at Z = 0.002
    add_box_grounded("South_Control_Apron", 0.0, 21.4, Z_TURF - 0.02, 44.4, 6.0, 0.022 - Z_TURF, mat["concrete"], zone, bevel=0.0, uv_tile=4.5)
    add_ground_zone("south_apron", -22.2, 22.2, 18.4, 24.4, 0.002)

    # Continuous concrete hangar apron outside west fence: X in [-39.4, -22.4], Y in [-11.5, +6.5], flush at Z = 0.0
    add_box_grounded("West_Hangar_Apron", -30.9, -2.5, Z_TURF - 0.03, 17.0, 18.0, 0.03 - Z_TURF, mat["concrete"], zone, bevel=0.0, uv_tile=4.5)
    add_ground_zone("west_hangar_apron", -39.4, -22.4, -11.5, 6.5, Z_ASPHALT)
    # Flush expansion transition strip where hangar concrete apron meets exam field asphalt (eliminates dark seam gap)
    add_box_grounded("West_Apron_Transition", -22.4, -2.4, Z_ASPHALT - 0.002, 0.28, 6.4, 0.003, mat["concreteDark"], zone)

    # South entrance paved driveway leading cleanly through the south sliding gate at X = 14.0
    add_box_grounded("South_Entry_Driveway", 14.0, 29.8, Z_TURF - 0.03, 5.8, 11.2, 0.03 - Z_TURF, mat["asphalt"], zone, bevel=0.0, uv_tile=5.0)
    add_ground_zone("south_driveway", 11.1, 16.9, 24.2, 35.4, Z_ASPHALT)
    # Driveway side curbs
    for sx in (11.0, 17.0):
        add_box_grounded(f"Driveway_Curb_{sx:.0f}", sx, 29.8, Z_TURF - 0.02, 0.22, 10.6, Z_CURB_TOP - Z_TURF + 0.02, mat["concreteDark"], zone, bevel=0.02)

    # Chamfered perimeter concrete curbs around the asphalt exam pad (with openings at the two service gates!)
    curb_w = 0.26
    curb_h = Z_CURB_TOP - Z_TURF + 0.02
    curb_z0 = Z_TURF - 0.02
    # North curb (Y = -22.53)
    add_box_grounded("Curb_North", 0.0, -22.53, curb_z0, 45.32, curb_w, curb_h, mat["concreteDark"], zone, bevel=0.022)
    # East curb (X = +22.53)
    add_box_grounded("Curb_East", 22.53, 0.9, curb_z0, curb_w, 46.8, curb_h, mat["concreteDark"], zone, bevel=0.022)
    # West curb split cleanly around the hangar apron opening Y in [-5.6, +0.8]
    add_box_grounded("Curb_West_North", -22.53, -14.1, curb_z0, curb_w, 17.0, curb_h, mat["concreteDark"], zone, bevel=0.022)
    add_box_grounded("Curb_West_South", -22.53, 12.6, curb_z0, curb_w, 23.6, curb_h, mat["concreteDark"], zone, bevel=0.022)
    # South curb split cleanly around south entrance driveway X in [11.1, 16.9]
    add_box_grounded("Curb_South_West", -5.75, 24.4, curb_z0, 33.7, curb_w, curb_h, mat["concreteDark"], zone, bevel=0.022)
    add_box_grounded("Curb_South_East", 19.75, 24.4, curb_z0, 5.7, curb_w, curb_h, mat["concreteDark"], zone, bevel=0.022)

    # Linear drainage steel grates recessed flush along the south apron transition (Y = 18.35)
    for gx in range(-18, 19, 3):
        add_box_grounded(f"Drain_Grate_{gx}", gx, 18.35, Z_ASPHALT - 0.002, 2.6, 0.18, 0.006, mat["darkSteel"], zone)


# ---------------------------------------------------------------------------
# 2. Helipad, 360 Spin Zone, Figure-8 Course & Ground Markings
# ---------------------------------------------------------------------------

def build_field_markings(mat):
    zone = "Field_Markings"
    # Exam operating yellow boundary rectangle: X in [-17.5, +17.5], Y in [-19.5, +15.0] (non-overlapping corners!)
    bw = 0.14
    add_box_grounded("Boundary_North", 0.0, -19.5, Z_MARKING, 35.14, bw, 0.003, mat["yellow"], zone)
    add_box_grounded("Boundary_South", 0.0, 15.0, Z_MARKING, 35.14, bw, 0.003, mat["yellow"], zone)
    add_box_grounded("Boundary_West", -17.5, -2.25, Z_MARKING, bw, 34.36, 0.003, mat["yellow"], zone)
    add_box_grounded("Boundary_East", 17.5, -2.25, Z_MARKING, bw, 34.36, 0.003, mat["yellow"], zone)

    # Corner L-chevrons & 5m distance ticks along boundary (non-overlapping L segments!)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx = sx * 17.5
            cy = -19.5 if sy == -1 else 15.0
            add_box_grounded(f"Corner_Mark_X_{sx}_{sy}", cx - sx * 0.92, cy - sy * 0.42, Z_MARKING, 1.32, 0.09, 0.003, mat["white"], zone)
            add_box_grounded(f"Corner_Mark_Y_{sx}_{sy}", cx - sx * 0.42, cy - sy * 0.96, Z_MARKING, 0.09, 1.17, 0.003, mat["white"], zone)

    # Pilot safety separation buffer line along Y = 15.8 (ticks sit cleanly on north & south sides — ZERO z-fighting!)
    add_box_grounded("PilotLine_Axis", 0.0, 15.8, Z_MARKING, 34.8, 0.09, 0.003, mat["white"], zone)
    for i in range(-16, 17, 2):
        add_box_grounded(f"PilotLine_Dash_{i}", i, 15.42, Z_MARKING, 0.95, 0.12, 0.003, mat["yellow"], zone)
    for xtick in (-16.0, -10.0, -4.0, 0.0, 4.0, 10.0, 16.0):
        add_box_grounded(f"PilotLine_TickN_{xtick:.0f}", xtick, 15.8 - 0.165, Z_MARKING, 0.08, 0.24, 0.003, mat["white"], zone)
        add_box_grounded(f"PilotLine_TickS_{xtick:.0f}", xtick, 15.8 + 0.165, Z_MARKING, 0.08, 0.24, 0.003, mat["white"], zone)

    # ---- HELIPAD & 360-DEGREE HOVER STATION (Origin 0, 0) ----
    # Flush octagonal/circular concrete apron ring & dark anti-slip helipad surface
    add_flat_ring("Helipad_ConcreteApron", 0.0, 0.0, 2.38, 2.82, Z_ASPHALT, 0.0025, mat["concrete"], zone, segments=64)
    add_cylinder_grounded("Helipad_DarkDeck", 0.0, 0.0, Z_ASPHALT, 2.38, 0.0018, mat["asphaltDark"], zone, segments=64)
    # Crisp flush painted concentric aviation rings
    add_flat_ring("Helipad_SafetyRing", 0.0, 0.0, 1.98, 2.12, Z_ASPHALT + 0.0018, 0.0025, mat["yellow"], zone, segments=72)
    add_flat_ring("Helipad_AimingRing", 0.0, 0.0, 1.48, 1.58, Z_ASPHALT + 0.0018, 0.0025, mat["white"], zone, segments=72)
    # FLAT painted "H" marking — crossbar spans strictly BETWEEN stems (width=0.68 -> ZERO coplanar z-fighting!)
    h_z = Z_ASPHALT + 0.0020
    add_box_grounded("Helipad_H_Left", -0.44, 0.0, h_z, 0.20, 1.42, 0.0025, mat["white"], zone)
    add_box_grounded("Helipad_H_Right", 0.44, 0.0, h_z, 0.20, 1.42, 0.0025, mat["white"], zone)
    add_box_grounded("Helipad_H_Bar", 0.0, 0.0, h_z, 0.68, 0.20, 0.0025, mat["white"], zone)

    # 8 recessed perimeter LED helipad beacon lights (offset by 22.5 deg so totally clear of AltitudeReference at (1.85, 1.7)!)
    for idx in range(8):
        angle = math.tau * (idx + 0.5) / 8.0
        px, py = 2.60 * math.cos(angle), 2.60 * math.sin(angle)
        add_cylinder_grounded(f"PadLight_Bezel_{idx + 1}", px, py, Z_ASPHALT + 0.002, 0.082, 0.016, mat["darkSteel"], zone, r_top=0.068, segments=20)
        add_sphere(f"PadLight_Lens_{idx + 1}", (px, py, Z_ASPHALT + 0.018), (0.044, 0.044, 0.016), mat["ledAmber"], zone, segments=14, rings=8)

    # 360-degree slow-spin reference ring & compass rose ticks (ticks slightly above ring -> ZERO z-fighting!)
    add_flat_ring("Spin_Ring", 0.0, 0.0, 3.22, 3.30, Z_MARKING, 0.0022, mat["blue"], zone, segments=84)
    add_flat_dashed_ring("Spin_OuterGuide", 0.0, 0.0, 3.55, 0.055, Z_MARKING, 0.0022, mat["white"], zone, count=32, duty=0.45)
    for idx in range(8):
        angle = math.tau * idx / 8.0
        px, py = 3.26 * math.cos(angle), 3.26 * math.sin(angle)
        add_box_grounded(
            f"Spin_Tick_{idx + 1}",
            px,
            py,
            Z_MARKING + 0.0024,
            0.46 if idx % 2 == 0 else 0.28,
            0.075,
            0.0020,
            mat["white"] if idx % 2 == 0 else mat["blue"],
            zone,
            rot_z=angle,
        )
    # Readable from pilot side (+Y looking -Y -> rot_z = pi)
    add_text_mesh("Spin_Label", "360°", (0.0, 3.98, Z_MARKING + 0.003), 0.52, mat["blue"], zone, rotation=(0.0, 0.0, math.pi), extrude=0.002)

    # Station plaques 01 (Takeoff/Hover) & 02 (360 Yaw)
    build_station_plaque(1, -4.4, 2.3, mat, zone)
    build_station_plaque(2, 4.4, 2.3, mat, zone)

    # ---- HORIZONTAL FIGURE-8 COURSE (Exact Tangent Circles!) ----
    r8 = 4.20
    cy8 = -10.5
    # Left circle center (-4.20, -10.5), Right circle center (+4.20, -10.5) -> tangent cleanly at (0, -10.5)!
    for side, cx8 in (("L", -r8), ("R", r8)):
        # Crisp painted white outer boundary & yellow dashed centerline
        add_flat_ring(f"Fig8_{side}_Outer", cx8, cy8, r8 - 0.06, r8 + 0.06, Z_MARKING, 0.003, mat["white"], zone, segments=72)
        add_flat_dashed_ring(f"Fig8_{side}_InnerDash", cx8, cy8, r8 - 0.50, 0.065, Z_MARKING, 0.003, mat["yellow"], zone, count=36, duty=0.52)
        add_flat_ring(f"Fig8_{side}_InnerTrack", cx8, cy8, r8 - 0.94, r8 - 0.88, Z_MARKING, 0.0025, mat["blue"], zone, segments=64)

        # 8 compass station ticks around each loop
        for idx in range(8):
            a = math.tau * idx / 8.0
            # Skip tick at the tangent crossover point so crossover bar stays crisp
            if (side == "L" and idx == 0) or (side == "R" and idx == 4):
                continue
            tx, ty = cx8 + (r8 + 0.16) * math.cos(a), cy8 + (r8 + 0.16) * math.sin(a)
            add_box_grounded(
                f"Fig8_{side}_Tick_{idx + 1}",
                tx,
                ty,
                Z_MARKING + 0.0005,
                0.38,
                0.08,
                0.003,
                mat["blue"] if idx % 2 == 0 else mat["white"],
                zone,
                rot_z=a,
            )

        # Directional flight chevrons showing smooth horizontal 8 pattern flow
        # Left circle counter-clockwise, right circle clockwise (standard CAAC 8-course flow!)
        for a_deg in (90, 180, 270) if side == "L" else (90, 0, 270):
            a = math.radians(a_deg)
            ch_x = cx8 + (r8 - 0.50) * math.cos(a)
            ch_y = cy8 + (r8 - 0.50) * math.sin(a)
            tangent = a + (math.pi * 0.5 if side == "L" else -math.pi * 0.5)
            add_flat_chevron(f"Fig8_{side}_Arrow_{a_deg}", ch_x, ch_y, Z_MARKING + 0.001, 0.62, 0.44, tangent, mat["yellow"], zone)

        # Center pylon target: flat painted blue disc + concentric white ring + cone seated ON TOP (ZERO clipping!)
        add_cylinder_grounded(f"Fig8_{side}_CenterDisc", cx8, cy8, Z_MARKING, 0.52, 0.003, mat["blue"], zone, segments=32)
        add_flat_ring(f"Fig8_{side}_CenterRing", cx8, cy8, 0.52, 0.60, Z_MARKING, 0.003, mat["white"], zone, segments=32)
        build_traffic_cone(f"Fig8_{side}_CenterCone", cx8, cy8, Z_MARKING + 0.003, 0.58, mat, zone)

        # Readable ground labels facing pilot (+Y looking -Y -> rot_z = pi)
        add_text_mesh(
            f"Fig8_{side}_Label",
            "8A" if side == "L" else "8B",
            (cx8, cy8 - r8 - 0.95, Z_MARKING + 0.003),
            0.72,
            mat["white"],
            zone,
            rotation=(0.0, 0.0, math.pi),
            extrude=0.002,
        )

    # Crisp tangent crossover marker at (0, -10.5) — staggered cleanly in Z so ZERO z-fighting!
    add_box_grounded("Fig8_Crossover_Bar", 0.0, cy8, Z_MARKING + 0.0032, 0.20, 1.35, 0.0022, mat["yellow"], zone)
    add_box_grounded("Fig8_Crossover_Cross", 0.0, cy8, Z_MARKING + 0.0056, 0.95, 0.16, 0.0020, mat["white"], zone)

    # Approach / transition corridor from helipad toward figure-8 entry
    for i in range(4):
        add_box_grounded(f"Approach_Dash_{i}", 0.0, -4.6 - i * 1.15, Z_MARKING, 0.10, 0.68, 0.003, mat["yellow"], zone)
    add_flat_chevron("Approach_Arrow", 0.0, -9.2, Z_MARKING + 0.001, 0.65, 0.48, -math.pi * 0.5, mat["white"], zone)

    # Station plaque 03 (Figure-8 Course)
    build_station_plaque(3, -10.4, -6.4, mat, zone)

    # Exam operating boundary corner safety pylons (cleanly at ±17.5, -19.5 / +15.0 — miles away from floodlights!)
    for idx, (px, py) in enumerate(((-17.5, -19.5), (17.5, -19.5), (-17.5, 15.0), (17.5, 15.0))):
        add_cylinder_collider(f"boundary_pylon_{idx + 1}", px, py, 0.14, Z_ASPHALT, Z_ASPHALT + 2.32)
        add_cylinder_grounded(f"BoundaryPylon_Base_{idx + 1}", px, py, Z_ASPHALT, 0.28, 0.09, mat["rubber"], zone, r_top=0.22, segments=12)
        add_cylinder_grounded(f"BoundaryPylon_Mast_{idx + 1}", px, py, Z_ASPHALT + 0.09, 0.045, 2.05, mat["white"], zone, segments=16)
        for z_b in (0.48, 1.12, 1.76):
            add_cylinder_grounded(f"BoundaryPylon_Band_{idx + 1}_{z_b:.2f}", px, py, Z_ASPHALT + z_b, 0.0475, 0.22, mat["orange"], zone, segments=16, cap_ends=False)
        add_sphere(f"BoundaryPylon_Ball_{idx + 1}", (px, py, Z_ASPHALT + 2.20), (0.11, 0.11, 0.11), mat["orange"], zone, segments=16, rings=10)

    # Perimeter safety cones along west/east flight-box edges
    for idx, (cx, cy) in enumerate(((-18.6, 13.5), (18.6, 13.5), (-18.6, -2.5), (18.6, -2.5), (-18.6, -18.0), (18.6, -18.0))):
        build_traffic_cone(f"EdgeCone_{idx + 1}", cx, cy, Z_ASPHALT, 0.62, mat, zone)


# ---------------------------------------------------------------------------
# 3. Industrial Perimeter Security Fence & Cleanly Cut-Out Sliding Gates
# ---------------------------------------------------------------------------

def build_fence_segment(name_prefix, p_start, p_end, z_curb_base, mat, zone, add_start_post=True, add_end_post=True):
    """Builds a grounded concrete fence curb, square posts, rails, and vertical steel infill pickets."""
    a, b = Vector((p_start[0], p_start[1], 0.0)), Vector((p_end[0], p_end[1], 0.0))
    vec = b - a
    length = vec.length
    if length < 0.2:
        return
    direction = vec / length
    heading = math.atan2(direction.y, direction.x)
    mid = (a + b) * 0.5

    curb_top = 0.14
    curb_h = curb_top - z_curb_base
    # Register solid axis-aligned fence barrier collider (height Z_TURF..2.06m)
    half_thick = 0.12
    add_box_collider(
        f"fence_{name_prefix}",
        min(p_start[0], p_end[0]) - half_thick,
        max(p_start[0], p_end[0]) + half_thick,
        min(p_start[1], p_end[1]) - half_thick,
        max(p_start[1], p_end[1]) + half_thick,
        z_curb_base,
        curb_top + 1.92,
    )
    # Continuous concrete fence plinth embedded cleanly into turf/ground
    add_box_grounded(
        f"{name_prefix}_curb",
        mid.x,
        mid.y,
        z_curb_base,
        length + 0.14,
        0.24,
        curb_h,
        mat["concreteDark"],
        zone,
        bevel=0.02,
        rot_z=heading,
    )

    n_bays = max(1, round(length / 2.6))
    bay_len = length / n_bays
    post_h = 1.88

    for i in range(n_bays + 1):
        if i == 0 and not add_start_post:
            continue
        if i == n_bays and not add_end_post:
            continue
        pos = a + direction * (i * bay_len)
        add_box_grounded(f"{name_prefix}_plate_{i}", pos.x, pos.y, curb_top, 0.16, 0.16, 0.015, mat["darkSteel"], zone, rot_z=heading)
        add_box_grounded(f"{name_prefix}_post_{i}", pos.x, pos.y, curb_top + 0.015, 0.075, 0.075, post_h, mat["steel"], zone, bevel=0.008, rot_z=heading)
        add_box_grounded(f"{name_prefix}_cap_{i}", pos.x, pos.y, curb_top + 0.015 + post_h, 0.095, 0.095, 0.022, mat["darkSteel"], zone, bevel=0.006, rot_z=heading)

    # Horizontal rails (bottom, mid, top)
    for rz in (0.28, 1.06, 1.82):
        add_box_grounded(
            f"{name_prefix}_rail_{rz:.2f}",
            mid.x,
            mid.y,
            curb_top + rz,
            length,
            0.036,
            0.044,
            mat["steel"],
            zone,
            rot_z=heading,
        )

    # Batched vertical steel infill pickets for the entire segment (1 crisp mesh!)
    bm = bmesh.new()
    picket_spacing = 0.24
    count = max(1, int(length / picket_spacing))
    z_bot = curb_top + 0.30
    z_top = curb_top + 1.84
    picket_h = z_top - z_bot
    rot_m = Euler((0.0, 0.0, heading), "XYZ").to_matrix().to_4x4()
    for k in range(1, count):
        s = length * (k / count)
        # Skip right on top of a main post
        if min(s % bay_len, bay_len - (s % bay_len)) < 0.08:
            continue
        pos = a + direction * s
        verts = bmesh.ops.create_cube(bm, size=1.0)["verts"]
        bmesh.ops.scale(bm, vec=(0.018, 0.018, picket_h), verts=verts)
        bmesh.ops.transform(bm, matrix=rot_m, verts=verts)
        bmesh.ops.translate(bm, vec=(pos.x, pos.y, z_bot + picket_h * 0.5), verts=verts)
    if len(bm.verts) > 0:
        create_mesh_object(f"{name_prefix}_pickets", bm, mat["darkSteel"], zone, smooth=False)
    else:
        bm.free()

    # Periodic high-vis safety warning placard mounted cleanly on fence face
    if n_bays >= 4:
        sign_pos = a + direction * (length * 0.5)
        normal_in = Vector((-direction.y, direction.x, 0.0))
        sp = sign_pos + normal_in * 0.035
        add_box_grounded(f"{name_prefix}_sign", sp.x, sp.y, curb_top + 1.18, 0.78, 0.018, 0.36, mat["yellow"], zone, bevel=0.005, rot_z=heading)
        add_box_grounded(f"{name_prefix}_sign_bar", sp.x, sp.y, curb_top + 1.44, 0.72, 0.022, 0.075, mat["darkSteel"], zone, rot_z=heading)


def build_sliding_gate(name, center, width, heading, mat, zone, open_fraction=0.65):
    """Framed industrial sliding gate with heavy pillars, ground track, and open/partially-open leaf."""
    rot_m = Euler((0.0, 0.0, heading), "XYZ").to_matrix()
    c = Vector((center[0], center[1], Z_ASPHALT))
    hw = width * 0.5

    def wpt(lx, ly, lz=0.0):
        return c + rot_m @ Vector((lx, ly, lz))

    # Ground steel guide rail flush with asphalt
    p_rail = wpt(width * 0.45, 0.0, 0.0)
    add_box_grounded(f"{name}_track", p_rail.x, p_rail.y, Z_ASPHALT, width * 2.0, 0.09, 0.018, mat["steel"], zone, rot_z=heading)

    # Heavy structural gate pillars on both sides of the opening
    for side in (-1, 1):
        pp = wpt(side * (hw + 0.14), 0.0, 0.0)
        add_cylinder_collider(f"gate_pillar_{name}_{side}", pp.x, pp.y, 0.22, Z_ASPHALT, Z_ASPHALT + 2.66)
        add_box_grounded(f"{name}_pillar_base_{side}", pp.x, pp.y, Z_ASPHALT, 0.42, 0.42, 0.14, mat["concreteDark"], zone, bevel=0.02, rot_z=heading)
        add_box_grounded(f"{name}_pillar_{side}", pp.x, pp.y, Z_ASPHALT + 0.14, 0.22, 0.22, 2.38, mat["darkSteel"], zone, bevel=0.015, rot_z=heading)
        # Yellow safety stripe + warning beacon on gate pillar
        add_box_grounded(f"{name}_pillar_band_{side}", pp.x, pp.y, Z_ASPHALT + 1.05, 0.23, 0.23, 0.18, mat["yellow"], zone, rot_z=heading)
        add_cylinder_grounded(f"{name}_beacon_base_{side}", pp.x, pp.y, Z_ASPHALT + 2.52, 0.055, 0.04, mat["darkSteel"], zone, segments=12)
        add_sphere(f"{name}_beacon_{side}", (pp.x, pp.y, Z_ASPHALT + 2.60), (0.052, 0.052, 0.065), mat["ledAmber"], zone, segments=12, rings=8)

    # Sliding gate leaf slid cleanly to the positive-local-X side behind the fence line (offset clearly by +0.25 in local Y)
    leaf_shift = hw * 2.0 * open_fraction + 0.28
    leaf_center = wpt(leaf_shift, 0.25, 0.0)
    leaf_h = 1.84
    z_bot = Z_ASPHALT + 0.08
    # Outer perimeter frame of gate leaf
    add_box_grounded(f"{name}_leaf_bot", leaf_center.x, leaf_center.y, z_bot, width, 0.07, 0.08, mat["darkSteel"], zone, bevel=0.008, rot_z=heading)
    add_box_grounded(f"{name}_leaf_top", leaf_center.x, leaf_center.y, z_bot + leaf_h - 0.08, width, 0.07, 0.08, mat["darkSteel"], zone, bevel=0.008, rot_z=heading)
    add_box_grounded(f"{name}_leaf_mid", leaf_center.x, leaf_center.y, z_bot + leaf_h * 0.5, width, 0.06, 0.055, mat["yellow"], zone, rot_z=heading)
    for side in (-1, 1):
        ep = wpt(leaf_shift + side * (hw - 0.04), 0.25, 0.0)
        add_box_grounded(f"{name}_leaf_stile_{side}", ep.x, ep.y, z_bot, 0.08, 0.07, leaf_h, mat["darkSteel"], zone, bevel=0.008, rot_z=heading)
    # Gate pickets
    bm = bmesh.new()
    n_p = int(width / 0.20)
    rm4 = rot_m.to_4x4()
    for k in range(1, n_p):
        lx = leaf_shift - hw + width * (k / n_p)
        gp = wpt(lx, 0.25, z_bot + leaf_h * 0.5)
        verts = bmesh.ops.create_cube(bm, size=1.0)["verts"]
        bmesh.ops.scale(bm, vec=(0.02, 0.02, leaf_h - 0.12), verts=verts)
        bmesh.ops.transform(bm, matrix=rm4, verts=verts)
        bmesh.ops.translate(bm, vec=gp, verts=verts)
    create_mesh_object(f"{name}_leaf_pickets", bm, mat["steel"], zone, smooth=False)


def build_perimeter_fence(mat):
    zone = "Perimeter_Fence"
    xmin, xmax = -23.6, 23.6
    ymin, ymax = -23.6, 24.8
    z_curb = Z_TURF - 0.05

    # North side (continuous, owns both NW and NE corner posts)
    build_fence_segment("Fence_North", (xmin, ymin), (xmax, ymin), z_curb, mat, zone, add_start_post=True, add_end_post=True)
    # East side (continuous, owns SE corner post, shares NE)
    build_fence_segment("Fence_East", (xmax, ymin), (xmax, ymax), z_curb, mat, zone, add_start_post=False, add_end_post=True)
    # West side split cleanly around Hangar Service Gate Y in [-5.2, +0.4]
    build_fence_segment("Fence_West_N", (xmin, ymin), (xmin, -5.2), z_curb, mat, zone, add_start_post=False, add_end_post=False)
    build_fence_segment("Fence_West_S", (xmin, 0.4), (xmin, ymax), z_curb, mat, zone, add_start_post=False, add_end_post=True)
    build_sliding_gate("Gate_HangarService", (xmin, -2.4), 5.3, math.pi * 0.5, mat, zone, open_fraction=1.0)

    # South side split cleanly around Main Entrance Gate X in [11.5, 16.5]
    build_fence_segment("Fence_South_W", (xmin, ymax), (11.5, ymax), z_curb, mat, zone, add_start_post=False, add_end_post=False)
    build_fence_segment("Fence_South_E", (16.5, ymax), (xmax, ymax), z_curb, mat, zone, add_start_post=False, add_end_post=False)
    build_sliding_gate("Gate_MainEntrance", (14.0, ymax), 4.7, 0.0, mat, zone, open_fraction=0.92)


# ---------------------------------------------------------------------------
# 4. Examiners' Control Pavilion (Completely Clear of Fence & Gate!)
# ---------------------------------------------------------------------------

def build_examiners_pavilion(mat):
    zone = "Examiner_Pavilion"
    cx, cy = 1.6, 21.4
    deck_w, deck_d = 8.6, 4.4
    z0 = Z_PAVILION_DECK

    # Raised chamfered concrete viewing platform seated firmly on the south concrete apron (Z = 0.0)
    add_box_collider("pavilion_deck", cx - deck_w * 0.5, cx + deck_w * 0.5, cy - deck_d * 0.5, cy + deck_d * 0.5, Z_ASPHALT, z0)
    add_box_grounded("Pavilion_Deck", cx, cy, Z_ASPHALT, deck_w, deck_d, z0, mat["concreteDark"], zone, bevel=0.025)
    add_box_grounded("Pavilion_DeckTop", cx, cy, z0 - 0.008, deck_w - 0.24, deck_d - 0.24, 0.012, mat["concrete"], zone, bevel=0.005)
    # Front access step along -Y edge with high-vis yellow anti-slip nosing
    add_box_grounded("Pavilion_Step", cx, cy - deck_d * 0.5 - 0.26, Z_ASPHALT, 3.6, 0.52, z0 * 0.5, mat["concreteDark"], zone, bevel=0.015)
    add_box_grounded("Pavilion_StepNosing", cx, cy - deck_d * 0.5 - 0.50, z0 * 0.5 - 0.005, 3.55, 0.055, 0.010, mat["yellow"], zone)
    add_box_grounded("Pavilion_DeckNosing", cx, cy - deck_d * 0.5 + 0.03, z0 - 0.003, deck_w - 0.16, 0.06, 0.008, mat["yellow"], zone)

    # Structural aluminum pavilion frame (8 grounded flanged columns + perimeter truss + knee braces)
    col_h = 2.95
    col_xs = (-3.6, -1.2, 1.2, 3.6)
    col_ys = (-1.65, 1.65)
    for px in col_xs:
        for py in col_ys:
            wx, wy = cx + px, cy + py
            add_cylinder_collider(f"pavilion_col_{px:.1f}_{py:.1f}", wx, wy, 0.09, z0, z0 + col_h)
            add_box_grounded(f"Pav_Foot_{px:.1f}_{py:.1f}", wx, wy, z0, 0.26, 0.26, 0.03, mat["darkSteel"], zone, bevel=0.006)
            add_box_grounded(f"Pav_Col_{px:.1f}_{py:.1f}", wx, wy, z0 + 0.03, 0.11, 0.11, col_h, mat["aluminum"], zone, bevel=0.01)
            # Corner diagonal knee braces
            if abs(px) > 2.0:
                bx = wx - math.copysign(0.55, px)
                add_beam(f"Pav_BraceX_{px:.1f}_{py:.1f}", (wx, wy, z0 + col_h - 0.52), (bx, wy, z0 + col_h - 0.04), 0.026, mat["steel"], zone, 8)
                by = wy - math.copysign(0.55, py)
                add_beam(f"Pav_BraceY_{px:.1f}_{py:.1f}", (wx, wy, z0 + col_h - 0.52), (wx, by, z0 + col_h - 0.04), 0.026, mat["steel"], zone, 8)

    # Perimeter fascia beams & underside LED lighting bars
    z_eave = z0 + col_h
    add_box_grounded("Pav_Beam_Front", cx, cy - 1.65, z_eave - 0.16, 7.36, 0.12, 0.18, mat["darkSteel"], zone, bevel=0.012)
    add_box_grounded("Pav_Beam_Back", cx, cy + 1.65, z_eave - 0.16, 7.36, 0.12, 0.18, mat["darkSteel"], zone, bevel=0.012)
    for px in (-3.6, 3.6):
        add_box_grounded(f"Pav_Beam_Side_{px:.1f}", cx + px, cy, z_eave - 0.16, 0.12, 3.42, 0.18, mat["darkSteel"], zone, bevel=0.012)
    # Recessed LED ceiling light strips
    for lx in (-2.0, 0.0, 2.0):
        add_box_grounded(f"Pav_LED_{lx:.0f}", cx + lx, cy - 0.35, z_eave - 0.03, 1.45, 0.10, 0.03, mat["ledWarm"], zone)

    # Architectural pitched tensioned PVC roof (true pitched gable, NOT a flat slab!)
    add_prism_roof("Pavilion_Roof", cx, cy, z_eave, 7.6, 3.6, 0.72, 0.42, mat["canvas"], zone, ridge_along="X")
    # Roof + valance collision envelope (hollow interior below val_z0 = z_eave - 0.44 stays open!)
    add_box_collider("pavilion_roof_eave", cx - 4.22, cx + 4.22, cy - 2.22, cy + 2.22, z_eave - 0.46, z_eave + 0.32)
    add_box_collider("pavilion_roof_ridge", cx - 4.22, cx + 4.22, cy - 1.15, cy + 1.15, z_eave + 0.30, z_eave + 0.88)
    # Blue valance fascia banner hung cleanly BELOW the roof eave (z_eave - 0.44 to z_eave - 0.04 -> ZERO roof clipping!)
    val_z0 = z_eave - 0.44
    add_box_grounded("Pavilion_Valance", cx, cy - 1.72, val_z0, 7.56, 0.07, 0.38, mat["blue"], zone, bevel=0.01)
    add_box_grounded("Pavilion_ValanceTrim", cx, cy - 1.72, val_z0 - 0.04, 7.58, 0.085, 0.042, mat["yellow"], zone)
    # Properly oriented text facing -Y (readable from the flight field, centered vertically inside valance!)
    add_text_mesh(
        "Pavilion_Sign_Front",
        "FLIGHT EXAM CONTROL",
        (cx, cy - 1.762, val_z0 + 0.19),
        0.22,
        mat["white"],
        zone,
        rotation=(math.pi * 0.5, 0.0, 0.0),
        extrude=0.003,
    )
    # Rear banner facing +Y (visible from overview camera & entrance!)
    add_box_grounded("Pavilion_ValanceBack", cx, cy + 1.72, val_z0, 7.56, 0.07, 0.38, mat["blue"], zone, bevel=0.01)
    add_box_grounded("Pavilion_ValanceBackTrim", cx, cy + 1.72, val_z0 - 0.04, 7.58, 0.085, 0.042, mat["yellow"], zone)
    add_text_mesh(
        "Pavilion_Sign_Back",
        "EXAMINER PAVILION",
        (cx, cy + 1.762, val_z0 + 0.19),
        0.22,
        mat["white"],
        zone,
        rotation=(math.pi * 0.5, 0.0, math.pi),
        extrude=0.003,
    )

    # Multi-bay Examiner Command Desk (grounded cleanly on z0)
    desk_y = cy - 0.78
    desk_h = 0.78
    add_box_collider("examiner_desk_and_monitors", cx - 2.92, cx + 2.92, desk_y - 0.50, desk_y + 0.50, z0, z0 + desk_h + 0.58)
    add_box_grounded("ExaminerDesk_Top", cx, desk_y, z0 + desk_h - 0.045, 5.8, 0.96, 0.045, mat["wood"], zone, bevel=0.012)
    add_box_grounded("ExaminerDesk_Modesty", cx, desk_y - 0.42, z0 + 0.10, 5.55, 0.035, desk_h - 0.15, mat["hangarTrim"], zone, bevel=0.006)
    add_box_grounded("ExaminerDesk_AccentStripe", cx, desk_y - 0.44, z0 + 0.56, 5.45, 0.012, 0.06, mat["blue"], zone)
    for lx in (-2.72, -0.92, 0.92, 2.72):
        add_box_grounded(f"ExaminerDesk_LegF_{lx:.2f}", cx + lx, desk_y - 0.40, z0, 0.055, 0.055, desk_h - 0.045, mat["darkSteel"], zone)
        add_box_grounded(f"ExaminerDesk_LegB_{lx:.2f}", cx + lx, desk_y + 0.40, z0, 0.055, 0.055, desk_h - 0.045, mat["darkSteel"], zone)
        add_box_grounded(f"ExaminerDesk_FootBar_{lx:.2f}", cx + lx, desk_y, z0, 0.055, 0.86, 0.035, mat["darkSteel"], zone)

    # 3 Examiner Telemetry Workstations (aligned monitor stands, angled displays, keyboards & mice)
    desk_top_z = z0 + desk_h
    for idx, ox in enumerate((-1.85, 0.0, 1.85)):
        wx = cx + ox
        # Monitor stand base & vertical column
        add_box_grounded(f"MonBase_{idx + 1}", wx, desk_y - 0.18, desk_top_z, 0.34, 0.24, 0.022, mat["darkSteel"], zone, bevel=0.005)
        add_box_grounded(f"MonPole_{idx + 1}", wx, desk_y - 0.24, desk_top_z + 0.022, 0.055, 0.04, 0.30, mat["steel"], zone)
        # Monitor bezel + glowing telemetry screen facing +Y (toward seated examiners!)
        mon_z = desk_top_z + 0.36
        add_box(f"MonBezel_{idx + 1}", (wx, desk_y - 0.20, mon_z), (0.68, 0.045, 0.40), mat["darkSteel"], zone, bevel=0.01)
        add_box(f"MonScreen_{idx + 1}", (wx, desk_y - 0.175, mon_z), (0.62, 0.008, 0.34), mat["screen"], zone)
        # Compact keyboard + mouse + status indicator box
        add_box_grounded(f"Keyboard_{idx + 1}", wx - 0.05, desk_y + 0.14, desk_top_z, 0.38, 0.14, 0.018, mat["darkSteel"], zone, bevel=0.004)
        add_box_grounded(f"Mouse_{idx + 1}", wx + 0.24, desk_y + 0.14, desk_top_z, 0.068, 0.11, 0.024, mat["darkSteel"], zone, bevel=0.008)
        # Red/green exam timer puck
        add_cylinder_grounded(f"Timer_{idx + 1}", wx - 0.44, desk_y + 0.05, desk_top_z, 0.055, 0.045, mat["darkSteel"], zone, segments=16)
        add_cylinder_grounded(f"TimerLED_{idx + 1}", wx - 0.44, desk_y + 0.05, desk_top_z + 0.045, 0.032, 0.008, mat["ledGreen"], zone, segments=12)

    # 3 Detailed Ergonomic Examiner Chairs (grounded cleanly on z0!)
    chair_y = cy + 0.24
    for idx, ox in enumerate((-1.85, 0.0, 1.85)):
        wx = cx + ox
        # 5-star caster base grounded at z0
        add_cylinder_grounded(f"ChairHub_{idx + 1}", wx, chair_y, z0 + 0.055, 0.045, 0.36, mat["steel"], zone, segments=14)
        for spoke in range(5):
            a = math.tau * spoke / 5.0
            sx, sy = wx + 0.28 * math.cos(a), chair_y + 0.28 * math.sin(a)
            add_beam(f"ChairLeg_{idx + 1}_{spoke}", (wx, chair_y, z0 + 0.075), (sx, sy, z0 + 0.052), 0.018, mat["darkSteel"], zone, 8)
            add_cylinder_grounded(f"ChairWheel_{idx + 1}_{spoke}", sx, sy, z0, 0.026, 0.048, mat["rubber"], zone, segments=10)
        # Seat cushion, backrest spine, contoured backrest, armrests
        add_box_grounded(f"ChairSeat_{idx + 1}", wx, chair_y, z0 + 0.415, 0.48, 0.46, 0.075, mat["darkSteel"], zone, bevel=0.025)
        add_beam(f"ChairSpine_{idx + 1}", (wx, chair_y + 0.16, z0 + 0.44), (wx, chair_y + 0.26, z0 + 0.78), 0.026, mat["steel"], zone, 8)
        add_box(f"ChairBack_{idx + 1}", (wx, chair_y + 0.26, z0 + 0.78), (0.46, 0.07, 0.50), mat["darkSteel"], zone, bevel=0.025, rotation=(0.12, 0.0, 0.0))
        for side in (-1, 1):
            add_beam(f"ChairArmPost_{idx + 1}_{side}", (wx + side * 0.24, chair_y + 0.02, z0 + 0.44), (wx + side * 0.24, chair_y + 0.02, z0 + 0.64), 0.016, mat["steel"], zone, 8)
            add_box_grounded(f"ChairArmPad_{idx + 1}_{side}", wx + side * 0.24, chair_y - 0.02, z0 + 0.64, 0.055, 0.28, 0.028, mat["rubber"], zone, bevel=0.008)

    # Seated chief examiner at the center station facing -Y (heading = pi)
    build_human_figure("Examiner_Chief", cx, chair_y - 0.03, z0, math.pi, mat, zone, pose="examiner", seated=True)

    # Protective canopy corner ballast blocks cleanly outside the platform corners (grounded at Z = 0.0)
    for sx in (-1, 1):
        add_box_collider(f"pavilion_ballast_{sx}", cx + sx * 4.75 - 0.28, cx + sx * 4.75 + 0.28, cy + 1.55 - 0.28, cy + 1.55 + 0.28, Z_ASPHALT, Z_ASPHALT + 0.42)
        add_box_grounded(f"Pav_Ballast_{sx}", cx + sx * 4.75, cy + 1.55, Z_ASPHALT, 0.56, 0.56, 0.42, mat["rubber"], zone, bevel=0.03)
        add_box_grounded(f"Pav_BallastStripe_{sx}", cx + sx * 4.75, cy + 1.55, Z_ASPHALT + 0.36, 0.57, 0.57, 0.045, mat["yellow"], zone)


# ---------------------------------------------------------------------------
# 5. Pilot Operating Box, Ground Station & Preflight Check-In Station
# ---------------------------------------------------------------------------

def build_pilot_and_preflight(mat):
    zone = "Pilot_And_Equipment"

    # ---- PILOT OPERATING BOX at (-5.2, 17.0) ----
    px, py = -5.2, 17.0
    # Painted yellow hazard operating box border on asphalt (non-overlapping corner segments -> ZERO z-fighting!)
    add_box_grounded("PilotBox_North", px, py - 0.95, Z_MARKING, 2.49, 0.09, 0.003, mat["yellow"], zone)
    add_box_grounded("PilotBox_South", px, py + 0.95, Z_MARKING, 2.49, 0.09, 0.003, mat["yellow"], zone)
    add_box_grounded("PilotBox_West", px - 1.2, py, Z_MARKING, 0.09, 1.81, 0.003, mat["yellow"], zone)
    add_box_grounded("PilotBox_East", px + 1.2, py, Z_MARKING, 0.09, 1.81, 0.003, mat["yellow"], zone)

    # Textured anti-fatigue standing rubber mat (Z = 0.0 to 0.022)
    add_box_grounded("Pilot_StandingMat", px, py, Z_ASPHALT, 1.65, 1.15, 0.022, mat["rubber"], zone, bevel=0.008)
    for side in (-0.14, 0.14):
        add_box_grounded(f"Pilot_FootGuide_{side:.2f}", px + side, py, Z_ASPHALT + 0.022, 0.15, 0.34, 0.004, mat["yellow"], zone, bevel=0.001)
    add_text_mesh("Pilot_FloorLabel", "PILOT BOX", (px, py + 1.32, Z_MARKING + 0.003), 0.32, mat["white"], zone, rotation=(0.0, 0.0, math.pi), extrude=0.002)

    # Pilot standing cleanly ON the standing mat facing -Y (toward the helipad at 0, 0!)
    build_human_figure("Pilot_Candidate", px, py, Z_ASPHALT + 0.022, math.pi, mat, zone, pose="pilot", seated=False)

    # Dedicated telemetry ground-station tripod/pedestal neatly to the pilot's LEFT-FRONT (zero foot collision!)
    gx, gy = px - 1.55, py - 0.35
    add_cylinder_collider("pilot_gcs_pedestal", gx, gy, 0.40, Z_ASPHALT, Z_ASPHALT + 1.72)
    add_box_grounded("GCS_BasePlate", gx, gy, Z_ASPHALT, 0.62, 0.56, 0.028, mat["darkSteel"], zone, bevel=0.008)
    add_cylinder_grounded("GCS_Column", gx, gy, Z_ASPHALT + 0.028, 0.038, 1.04, mat["aluminum"], zone, segments=16)
    add_box_grounded("GCS_Tray", gx, gy, Z_ASPHALT + 1.06, 0.72, 0.48, 0.035, mat["darkSteel"], zone, bevel=0.01)
    # Angled telemetry field monitor with sun-hood facing the pilot
    add_box("GCS_Monitor", (gx + 0.04, gy - 0.06, Z_ASPHALT + 1.24), (0.50, 0.045, 0.32), mat["darkSteel"], zone, bevel=0.008, rotation=(-0.22, 0.0, -0.45))
    add_box("GCS_Screen", (gx + 0.06, gy - 0.04, Z_ASPHALT + 1.24), (0.44, 0.008, 0.26), mat["screen"], zone, rotation=(-0.22, 0.0, -0.45))
    # Ground-link dual telemetry receiver mast behind GCS
    add_cylinder_grounded("GCS_AntMast", gx - 0.22, gy - 0.16, Z_ASPHALT + 1.09, 0.014, 0.62, mat["steel"], zone, segments=10)
    add_box_grounded("GCS_PatchAnt", gx - 0.22, gy - 0.18, Z_ASPHALT + 1.52, 0.18, 0.035, 0.18, mat["white"], zone, bevel=0.008)

    # Cable protector ramp running neatly from GCS toward Examiner Pavilion
    add_box_grounded("CableRamp_1", -3.8, 19.1, Z_ASPHALT, 0.34, 3.2, 0.035, mat["rubber"], zone, bevel=0.012, rot_z=-0.52)
    add_box_grounded("CableRamp_Top", -3.8, 19.1, Z_ASPHALT + 0.032, 0.16, 3.1, 0.006, mat["yellow"], zone, rot_z=-0.52)

    # Safety Observer / Assistant Examiner standing cleanly at (+3.8, 17.2) angled slightly toward helipad
    build_human_figure("Safety_Observer", 3.8, 17.2, Z_ASPHALT, math.pi + 0.26, mat, zone, pose="observer", seated=False)

    # ---- PREFLIGHT & BATTERY CHECK-IN BENCH at (+11.2, 17.4) ----
    bx, by = 11.2, 17.4
    bench_w, bench_d, bench_h = 4.0, 1.32, 0.88
    add_box_collider("preflight_bench_and_cases", bx - bench_w * 0.5, bx + bench_w * 0.5, by - bench_d * 0.5, by + bench_d * 0.5 + 0.15, Z_ASPHALT, Z_ASPHALT + bench_h + 0.72)
    # Industrial steel workbench frame grounded cleanly at Z = 0.0
    for lx in (-1.82, 0.0, 1.82):
        for ly in (-0.54, 0.54):
            add_box_grounded(f"Bench_Foot_{lx:.1f}_{ly:.1f}", bx + lx, by + ly, Z_ASPHALT, 0.11, 0.11, 0.025, mat["rubber"], zone)
            add_box_grounded(f"Bench_Leg_{lx:.1f}_{ly:.1f}", bx + lx, by + ly, Z_ASPHALT + 0.025, 0.06, 0.06, bench_h - 0.085, mat["darkSteel"], zone)
    # Lower steel storage shelf & side cross-bars
    add_box_grounded("Bench_LowerShelf", bx, by, Z_ASPHALT + 0.24, bench_w - 0.22, bench_d - 0.20, 0.035, mat["steel"], zone, bevel=0.006)
    add_box_grounded("Bench_Worktop", bx, by, Z_ASPHALT + bench_h - 0.06, bench_w, bench_d, 0.06, mat["wood"], zone, bevel=0.014)
    add_box_grounded("Bench_ESDMat", bx, by, Z_ASPHALT + bench_h, bench_w - 0.24, bench_d - 0.18, 0.008, mat["esdMat"], zone, bevel=0.002)

    top_z = Z_ASPHALT + bench_h + 0.008
    # Case 1 (Left): Closed rugged Pelican UAV transport case with molded ribs, handles & latches
    c1x = bx - 1.25
    add_box_grounded("Case1_Body", c1x, by, top_z, 0.92, 0.72, 0.24, mat["pelican"], zone, bevel=0.024)
    add_box_grounded("Case1_Lid", c1x, by, top_z + 0.24, 0.92, 0.72, 0.065, mat["hangarTrim"], zone, bevel=0.02)
    for rx in (-0.30, -0.10, 0.10, 0.30):
        add_box_grounded(f"Case1_Rib_{rx:.2f}", c1x + rx, by, top_z + 0.305, 0.045, 0.60, 0.014, mat["pelican"], zone, bevel=0.004)
    for lx in (-0.28, 0.28):
        add_box_grounded(f"Case1_Latch_{lx:.2f}", c1x + lx, by - 0.365, top_z + 0.19, 0.075, 0.025, 0.11, mat["yellow"], zone, bevel=0.004)
    add_box_grounded("Case1_Handle", c1x, by - 0.38, top_z + 0.11, 0.24, 0.035, 0.045, mat["rubber"], zone, bevel=0.008)

    # Case 2 (Center): OPEN Pelican battery case showing EVA foam tray & 4 LiPo flight batteries!
    c2x = bx - 0.02
    add_box_grounded("Case2_Body", c2x, by + 0.04, top_z, 0.88, 0.66, 0.20, mat["pelican"], zone, bevel=0.022)
    add_box_grounded("Case2_Foam", c2x, by + 0.04, top_z + 0.18, 0.80, 0.58, 0.025, mat["pelicanFoam"], zone)
    # 4 blue LiPo flight battery packs nested cleanly in the open foam case
    for bi in range(4):
        bat_x = c2x - 0.27 + bi * 0.18
        add_box_grounded(f"LiPo_Pack_{bi + 1}", bat_x, by + 0.04, top_z + 0.19, 0.13, 0.34, 0.085, mat["battery"], zone, bevel=0.008)
        add_box_grounded(f"LiPo_Label_{bi + 1}", bat_x, by + 0.04, top_z + 0.275, 0.09, 0.18, 0.005, mat["yellow"], zone)
    # Hinged open lid pivoted EXACTLY at rear top rim (by + 0.37, top_z + 0.20), tilted back 76 deg
    hinge_y = by + 0.37
    hinge_z = top_z + 0.20
    add_beam("Case2_HingePin", (c2x - 0.34, hinge_y, hinge_z), (c2x + 0.34, hinge_y, hinge_z), 0.014, mat["steel"], zone, 10)
    theta = math.radians(76.0)
    lid_half = 0.33
    lid_cy = hinge_y + lid_half * math.cos(theta)
    lid_cz = hinge_z + lid_half * math.sin(theta)
    add_box("Case2_OpenLid", (c2x, lid_cy, lid_cz), (0.88, 0.66, 0.055), mat["hangarTrim"], zone, bevel=0.018, rotation=(theta, 0.0, 0.0))

    # Right side of bench: Multi-channel smart LiPo charger + telemetry readout + spare battery on lower shelf
    c3x = bx + 1.18
    add_box_grounded("Charger_Chassis", c3x, by + 0.05, top_z, 0.52, 0.38, 0.18, mat["darkSteel"], zone, bevel=0.014)
    add_box("Charger_Panel", (c3x, by - 0.145, top_z + 0.11), (0.42, 0.015, 0.11), mat["screen"], zone, rotation=(-0.2, 0.0, 0.0))
    for led_i in range(4):
        add_cylinder_grounded(f"Charger_LED_{led_i}", c3x - 0.15 + led_i * 0.10, by - 0.12, top_z + 0.18, 0.014, 0.01, mat["ledGreen"], zone, segments=10)
    # Storage bin on lower shelf
    add_box_grounded("Shelf_Crate_1", bx - 0.95, by, Z_ASPHALT + 0.275, 0.72, 0.54, 0.30, mat["blue"], zone, bevel=0.015)
    add_box_grounded("Shelf_Crate_2", bx + 0.95, by, Z_ASPHALT + 0.275, 0.72, 0.54, 0.30, mat["pelican"], zone, bevel=0.015)

    # Fire safety station beside check-in bench at (+14.0, 17.4): extinguisher + sand bucket
    fx, fy = bx + 2.85, by
    add_box_collider("fire_safety_station", fx - 0.48, fx + 0.48, fy - 0.28, fy + 0.28, Z_ASPHALT, Z_ASPHALT + 0.74)
    add_box_grounded("FireStation_Stand", fx, fy, Z_ASPHALT, 0.95, 0.55, 0.06, mat["red"], zone, bevel=0.012)
    # Red fire extinguisher
    ex_x = fx - 0.22
    add_cylinder_grounded("FireExt_Tank", ex_x, fy, Z_ASPHALT + 0.06, 0.095, 0.52, mat["red"], zone, segments=20)
    add_sphere("FireExt_Dome", (ex_x, fy, Z_ASPHALT + 0.58), (0.095, 0.095, 0.065), mat["red"], zone, segments=16, rings=8)
    add_cylinder_grounded("FireExt_Valve", ex_x, fy, Z_ASPHALT + 0.64, 0.032, 0.08, mat["steel"], zone, segments=12)
    add_beam("FireExt_Hose", (ex_x + 0.03, fy, Z_ASPHALT + 0.66), (ex_x + 0.13, fy - 0.05, Z_ASPHALT + 0.38), 0.014, mat["rubber"], zone, 8)
    # Red fire-sand bucket
    sb_x = fx + 0.22
    add_cylinder_grounded("SandBucket_Body", sb_x, fy, Z_ASPHALT + 0.06, 0.125, 0.34, mat["red"], zone, r_top=0.165, segments=20)
    add_cylinder_grounded("SandBucket_Sand", sb_x, fy, Z_ASPHALT + 0.35, 0.152, 0.025, mat["wood"], zone, segments=16)

    # Grounded steel safety bollards flanking the preflight station
    build_safety_bollard("CheckIn_Bollard_L", bx - 2.45, by, Z_ASPHALT, mat, zone)
    build_safety_bollard("CheckIn_Bollard_R", bx + 3.65, by, Z_ASPHALT, mat, zone)
    add_text_mesh("CheckIn_FloorLabel", "PREFLIGHT CHECK", (bx, by + 1.48, Z_MARKING + 0.003), 0.32, mat["white"], zone, rotation=(0.0, 0.0, math.pi), extrude=0.002)


# ---------------------------------------------------------------------------
# 6. Aviation Windsock (Horizontal Curved/Drooping Hollow Fabric!) & Weather Station
# ---------------------------------------------------------------------------

def build_windsock(mat):
    zone = "Lighting_And_Windsock"
    mx, my = 19.8, 6.2
    # Concrete circular foundation plinth
    add_cylinder_collider("windsock_mast", mx, my, 0.18, Z_ASPHALT, Z_ASPHALT + 7.12)
    add_box_collider("windsock_fabric", mx - 2.60, mx + 0.65, my - 1.10, my + 0.40, 6.20, 7.10)
    add_cylinder_collider("weather_station_box", mx, my + 0.72, 0.24, Z_ASPHALT, Z_ASPHALT + 1.40)
    add_cylinder_grounded("Windsock_Pad", mx, my, Z_ASPHALT, 1.05, 0.05, mat["concrete"], zone, segments=24)
    add_cylinder_grounded("Windsock_Plinth", mx, my, Z_ASPHALT + 0.05, 0.38, 0.26, mat["concreteDark"], zone, r_top=0.34, segments=12)
    add_cylinder_grounded("Windsock_Flange", mx, my, Z_ASPHALT + 0.31, 0.24, 0.03, mat["darkSteel"], zone, segments=16)

    # Tapered galvanized mast with aviation red/white obstacle striping
    mast_z0 = Z_ASPHALT + 0.34
    mast_h = 6.55
    mast_top = mast_z0 + mast_h
    add_cylinder_grounded("Windsock_Mast", mx, my, mast_z0, 0.072, mast_h, mat["steel"], zone, r_top=0.042, segments=20)
    for idx, f0 in enumerate((0.20, 0.45, 0.70)):
        zb = mast_z0 + mast_h * f0
        r0 = 0.072 + (0.042 - 0.072) * f0 + 0.002
        r1 = 0.072 + (0.042 - 0.072) * (f0 + 0.12) + 0.002
        add_cylinder_grounded(f"Windsock_MastStripe_{idx}", mx, my, zb, r0, mast_h * 0.12, mat["orange"], zone, r_top=r1, segments=20, cap_ends=False)

    # 3 properly anchored triangular base gusset struts (connected at BOTH ends — ZERO floating sticks!)
    for g in range(3):
        a = math.tau * g / 3.0
        add_beam(
            f"Windsock_Gusset_{g + 1}",
            (mx + 0.21 * math.cos(a), my + 0.21 * math.sin(a), mast_z0),
            (mx + 0.068 * math.cos(a), my + 0.068 * math.sin(a), mast_z0 + 0.58),
            0.016,
            mat["darkSteel"],
            zone,
            8,
        )

    # Top aviation red obstruction beacon + 3-cup anemometer crossarm
    add_cylinder_grounded("Windsock_TopCap", mx, my, mast_top, 0.055, 0.08, mat["darkSteel"], zone, segments=14)
    add_sphere("Windsock_ObsLight", (mx, my, mast_top + 0.12), (0.055, 0.055, 0.065), mat["ledRed"], zone, segments=14, rings=8)
    # Anemometer side arm
    ane_end = (mx + 0.55, my, mast_top - 0.35)
    add_beam("Anemometer_Arm", (mx, my, mast_top - 0.35), ane_end, 0.015, mat["steel"], zone, 8)
    add_cylinder_grounded("Anemometer_Shaft", ane_end[0], ane_end[1], ane_end[2], 0.012, 0.26, mat["darkSteel"], zone, segments=10)
    for c in range(3):
        ca = math.tau * c / 3.0
        cp = (ane_end[0] + 0.14 * math.cos(ca), ane_end[1] + 0.14 * math.sin(ca), ane_end[2] + 0.23)
        add_beam(f"Anemometer_Spoke_{c}", (ane_end[0], ane_end[1], ane_end[2] + 0.23), cp, 0.006, mat["steel"], zone, 6)
        add_sphere(f"Anemometer_Cup_{c}", cp, (0.032, 0.032, 0.032), mat["darkSteel"], zone, segments=10, rings=6)

    # Swivel assembly & HORIZONTAL DROOPING HOLLOW FABRIC WINDSOCK!
    wind_dir = Vector((-0.94, -0.34, 0.0)).normalized()
    up_v = Vector((0.0, 0.0, 1.0))
    side_v = up_v.cross(wind_dir).normalized()
    swivel_pos = Vector((mx, my, mast_top - 0.18))
    add_cylinder_grounded("Windsock_Swivel", mx, my, swivel_pos.z - 0.06, 0.068, 0.12, mat["aluminum"], zone, segments=16)

    # Throat steel hoop 0.42m downwind from mast + 4 steel bridle struts connecting hoop to swivel collar
    hoop_center = swivel_pos + wind_dir * 0.42
    r_mouth = 0.29
    r_tail = 0.13
    sock_len = 2.15

    # Build throat metal hoop ring
    bm_hoop = bmesh.new()
    segs = 28
    tube_r = 0.012
    ring_loops = []
    for i in range(segs):
        a = math.tau * i / segs
        radial = side_v * math.cos(a) + up_v * math.sin(a)
        pt_c = hoop_center + radial * r_mouth
        sub_loop = []
        for j in range(8):
            b = math.tau * j / 8
            offset = radial * (tube_r * math.cos(b)) + wind_dir * (tube_r * math.sin(b))
            sub_loop.append(bm_hoop.verts.new(pt_c + offset))
        ring_loops.append(sub_loop)
    for i in range(segs):
        ni = (i + 1) % segs
        for j in range(8):
            nj = (j + 1) % 8
            bm_hoop.faces.new((ring_loops[i][j], ring_loops[ni][j], ring_loops[ni][nj], ring_loops[i][nj]))
    bmesh.ops.recalc_face_normals(bm_hoop, faces=bm_hoop.faces)
    create_mesh_object("Windsock_ThroatHoop", bm_hoop, mat["aluminum"], zone, smooth=True)

    # 4 crisp bridle struts from swivel collar to throat hoop
    for k in range(4):
        a = math.tau * k / 4.0 + math.pi / 4.0
        target = hoop_center + (side_v * math.cos(a) + up_v * math.sin(a)) * r_mouth
        add_beam(f"Windsock_Bridle_{k + 1}", swivel_pos, target, 0.008, mat["steel"], zone, 8)

    # 5 alternating orange/white curved hollow double-sided fabric bands (true horizontal droop!)
    band_mats = [mat["orange"], mat["white"], mat["orange"], mat["white"], mat["orange"]]
    n_bands = len(band_mats)
    sub_per_band = 5
    shell_thick = 0.007

    def sock_center_and_radius(t):
        # Gentle aerodynamic gravity droop along wind direction + subtle wind wave
        dist = t * sock_len
        droop = -0.32 * (t ** 1.55) + 0.025 * math.sin(t * math.pi * 2.5)
        rad = r_mouth + (r_tail - r_mouth) * t
        return hoop_center + wind_dir * dist + up_v * droop, rad

    for b_idx, b_mat in enumerate(band_mats):
        bm = bmesh.new()
        outer_rings = []
        inner_rings = []
        for s in range(sub_per_band + 1):
            t = (b_idx + s / sub_per_band) / n_bands
            c_pt, rad = sock_center_and_radius(t)
            # Tangent tilt for natural cross-section perpendicular to fabric droop
            c_next, _ = sock_center_and_radius(min(1.0, t + 0.01))
            tang = (c_next - c_pt).normalized() if t < 0.99 else wind_dir
            local_up = tang.cross(side_v).normalized()
            o_ring, i_ring = [], []
            for i in range(segs):
                a = math.tau * i / segs
                radial = side_v * math.cos(a) + local_up * math.sin(a)
                o_ring.append(bm.verts.new(c_pt + radial * rad))
                i_ring.append(bm.verts.new(c_pt + radial * max(0.02, rad - shell_thick)))
            outer_rings.append(o_ring)
            inner_rings.append(i_ring)
        for s in range(sub_per_band):
            for i in range(segs):
                ni = (i + 1) % segs
                bm.faces.new((outer_rings[s][i], outer_rings[s + 1][i], outer_rings[s + 1][ni], outer_rings[s][ni]))
                bm.faces.new((inner_rings[s][ni], inner_rings[s + 1][ni], inner_rings[s + 1][i], inner_rings[s][i]))
        # Stitch front & rear rims of the hollow sock
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((outer_rings[0][ni], inner_rings[0][ni], inner_rings[0][i], outer_rings[0][i]))
            bm.faces.new((outer_rings[-1][i], inner_rings[-1][i], inner_rings[-1][ni], outer_rings[-1][ni]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        create_mesh_object(f"Windsock_Band_{b_idx + 1}", bm, b_mat, zone, smooth=True)

    # Compact weather telemetry enclosure mounted beside the mast on the pad
    wx, wy = mx, my + 0.72
    add_cylinder_grounded("WeatherBox_Post", wx, wy, Z_ASPHALT + 0.05, 0.032, 1.15, mat["steel"], zone, segments=12)
    add_box_grounded("WeatherBox_Cabinet", wx, wy, Z_ASPHALT + 0.85, 0.34, 0.24, 0.44, mat["white"], zone, bevel=0.014)
    add_box_grounded("WeatherBox_Solar", wx, wy, Z_ASPHALT + 1.34, 0.38, 0.30, 0.024, mat["glass"], zone, bevel=0.005)


# ---------------------------------------------------------------------------
# 7. Flight Support Hangar (Outside West Fence, Facing +X Toward the Field!)
# ---------------------------------------------------------------------------

def build_hangar(mat):
    zone = "Flight_Hangar"
    # Centered at X = -32.4, Y = -2.4 -> East facade at X = -26.8 (canopy tip at -24.94 -> 1.34m clear of West Fence at X = -23.6!)
    hx, hy = -32.4, -2.4
    w_x, d_y = 11.2, 14.0
    wall_h = 5.6
    ridge_h = 1.65
    x_east = hx + w_x * 0.5  # -25.4 (main facade facing the flight field!)
    x_west = hx - w_x * 0.5  # -36.6
    y_north = hy - d_y * 0.5  # -9.4
    y_south = hy + d_y * 0.5  # +4.6

    # Foundation concrete plinth flush with west hangar apron (Z = 0.0)
    add_box_collider("hangar_building_shell", x_west - 0.25, x_east + 0.25, y_north - 0.25, y_south + 0.25, Z_ASPHALT, wall_h + 0.14)
    # Tiered AABB envelope matching the pitched gable roof slope (ridge runs along X)
    add_box_collider("hangar_roof_tier1", x_west - 0.58, x_east + 0.58, y_north - 0.58, y_south + 0.58, wall_h, wall_h + 0.46)
    add_box_collider("hangar_roof_tier2", x_west - 0.58, x_east + 0.58, hy - 5.2, hy + 5.2, wall_h + 0.44, wall_h + 0.96)
    add_box_collider("hangar_roof_tier3", x_west - 0.58, x_east + 0.58, hy - 3.0, hy + 3.0, wall_h + 0.94, wall_h + 1.44)
    add_box_collider("hangar_roof_ridge", x_west - 0.58, x_east + 0.58, hy - 1.2, hy + 1.2, wall_h + 1.42, wall_h + ridge_h + 0.24)
    # Cantilevered east weather canopy (hollow underneath below Z = 4.44!)
    add_box_collider("hangar_east_canopy", x_east, x_east + 1.88, hy - 4.90, hy + 6.80, 4.44, 4.72)
    # Side-pad HVAC condensers on south wall
    add_box_collider("hangar_hvac_units", hx - 4.05, hx + 0.45, y_south + 0.20, y_south + 1.90, Z_ASPHALT, 1.38)
    add_box_grounded("Hangar_Plinth", hx, hy, Z_ASPHALT, w_x + 0.45, d_y + 0.45, 0.16, mat["concreteDark"], zone, bevel=0.03)
    # Concrete architectural lower dado kick-wall (Z = 0.16 to 1.16)
    add_box_grounded("Hangar_Dado", hx, hy, 0.16, w_x + 0.12, d_y + 0.12, 1.00, mat["concrete"], zone, bevel=0.015)
    # Main insulated metal shell (Z = 1.16 to 5.60)
    add_box_grounded("Hangar_Shell", hx, hy, 1.16, w_x, d_y, wall_h - 1.16, mat["hangarWall"], zone, bevel=0.02)

    # True triangular gable walls on East (+X) and West (-X) ends (ridge runs along X!)
    add_gable_triangle("Hangar_Gable_East", x_east - 0.10, hy, wall_h, d_y, ridge_h, 0.20, mat["hangarWall"], zone)
    add_gable_triangle("Hangar_Gable_West", x_west + 0.10, hy, wall_h, d_y, ridge_h, 0.20, mat["hangarWall"], zone)

    # True pitched standing-seam steel gable roof with overhang
    overhang = 0.55
    add_prism_roof("Hangar_Roof", hx, hy, wall_h, w_x, d_y, ridge_h, overhang, mat["hangarRoof"], zone, ridge_along="X")
    # Ridge cap beam running along the roof peak
    add_box_grounded("Hangar_RidgeCap", hx, hy, wall_h + ridge_h + 0.12, w_x + overhang * 2.0 + 0.06, 0.34, 0.11, mat["hangarTrim"], zone, bevel=0.015)

    # Standing-seam ribs along both pitched roof slopes (batched in one clean bmesh!)
    bm_ribs = bmesh.new()
    slope_len = math.hypot(d_y * 0.5 + overhang, ridge_h)
    slope_angle = math.atan2(ridge_h, d_y * 0.5 + overhang)
    n_seams = 19
    for idx in range(n_seams):
        rx = (hx - w_x * 0.5 - overhang + 0.25) + (w_x + overhang * 2.0 - 0.50) * (idx / (n_seams - 1))
        for side in (-1, 1):
            mid_y = hy + side * (d_y * 0.25 + overhang * 0.5)
            mid_z = wall_h + 0.15 + ridge_h * 0.5
            verts = bmesh.ops.create_cube(bm_ribs, size=1.0)["verts"]
            bmesh.ops.scale(bm_ribs, vec=(0.045, slope_len, 0.045), verts=verts)
            bmesh.ops.transform(bm_ribs, matrix=Euler((-side * slope_angle, 0.0, 0.0), "XYZ").to_matrix().to_4x4(), verts=verts)
            bmesh.ops.translate(bm_ribs, vec=(rx, mid_y, mid_z), verts=verts)
    create_mesh_object("Hangar_RoofSeams", bm_ribs, mat["hangarTrim"], zone, smooth=False)

    # Horizontal rain gutters & corner downspouts (grounded cleanly to Z = 0.0!)
    for side, gy in ((-1, y_north - overhang), (1, y_south + overhang)):
        add_box_grounded(f"Hangar_Gutter_{side}", hx, gy, wall_h - 0.06, w_x + overhang * 2.0, 0.16, 0.12, mat["hangarTrim"], zone, bevel=0.01)
        for cx_d in (x_east + 0.06, x_west - 0.06):
            # Angled elbow from gutter to wall corner + vertical downspout to apron
            wall_y = hy + side * (d_y * 0.5 + 0.06)
            add_beam(f"Hangar_Elbow_{side}_{cx_d:.1f}", (cx_d, gy, wall_h - 0.04), (cx_d, wall_y, wall_h - 0.45), 0.045, mat["hangarTrim"], zone, 10)
            add_beam(f"Hangar_Downspout_{side}_{cx_d:.1f}", (cx_d, wall_y, wall_h - 0.45), (cx_d, wall_y, Z_ASPHALT), 0.045, mat["hangarTrim"], zone, 10)

    # 3D vertical corrugated wall ribs on North/South/West walls (proud of wall — ZERO wall clipping!)
    bm_wall = bmesh.new()
    for ry in np.linspace(y_north + 0.45, y_south - 0.45, 22):
        # West wall ribs
        verts = bmesh.ops.create_cube(bm_wall, size=1.0)["verts"]
        bmesh.ops.scale(bm_wall, vec=(0.04, 0.05, wall_h - 1.30), verts=verts)
        bmesh.ops.translate(bm_wall, vec=(x_west - 0.02, ry, 1.16 + (wall_h - 1.30) * 0.5), verts=verts)
    for rx in np.linspace(x_west + 0.45, x_east - 0.45, 18):
        for side, wy in ((-1, y_north - 0.02), (1, y_south + 0.02)):
            verts = bmesh.ops.create_cube(bm_wall, size=1.0)["verts"]
            bmesh.ops.scale(bm_wall, vec=(0.05, 0.04, wall_h - 1.30), verts=verts)
            bmesh.ops.translate(bm_wall, vec=(rx, wy, 1.16 + (wall_h - 1.30) * 0.5), verts=verts)
    create_mesh_object("Hangar_WallRibs", bm_wall, mat["steel"], zone, smooth=False)

    # Dark architectural corner pilasters
    for cx_p in (x_east, x_west):
        for cy_p in (y_north, y_south):
            add_box_grounded(f"Hangar_Corner_{cx_p:.1f}_{cy_p:.1f}", cx_p, cy_p, 0.16, 0.24, 0.24, wall_h - 0.16, mat["hangarTrim"], zone, bevel=0.015)

    # ---- EAST MAIN FACADE (+X, facing the Flight Exam Field!) ----
    # Primary Industrial Sectional Roller Bay Door (proud of dado/wall in a deep portal frame — ZERO wall/dado clipping!)
    door_cy = hy - 0.9
    door_w, door_h = 5.4, 4.15
    # Heavy portal surround frame extending cleanly to x_east + 0.26
    add_box_grounded("BayDoor_Header", x_east + 0.14, door_cy, door_h, 0.28, door_w + 0.44, 0.24, mat["darkSteel"], zone, bevel=0.015)
    for side in (-1, 1):
        add_box_grounded(f"BayDoor_Jamb_{side}", x_east + 0.14, door_cy + side * (door_w * 0.5 + 0.11), Z_ASPHALT, 0.28, 0.22, door_h, mat["darkSteel"], zone, bevel=0.015)
    # Recessed sectional door backing proud of dado (+0.06) so dado never pokes through threshold
    add_box_grounded("BayDoor_Panel", x_east + 0.10, door_cy, Z_ASPHALT + 0.02, 0.08, door_w, door_h - 0.02, mat["hangarTrim"], zone)
    for slat in range(11):
        sz = Z_ASPHALT + 0.36 + slat * 0.34
        # Skip rib crossing right through the vision-lite row (z ~ 2.95..3.39)
        if 2.86 <= sz <= 3.44:
            continue
        add_box_grounded(f"BayDoor_Rib_{slat}", x_east + 0.145, door_cy, sz, 0.025, door_w - 0.08, 0.036, mat["steel"], zone)
    # 4 crisp vision windows cleanly inside a hollow 4-bar frame (no rib cutting across glass!)
    for w_i in range(4):
        wy = door_cy - 1.80 + w_i * 1.20
        wz = 2.94
        lw, lh = 0.86, 0.42
        ft = 0.04
        add_box_grounded(f"BayDoor_LiteGlass_{w_i}", x_east + 0.15, wy, wz + ft, 0.018, lw - ft * 2, lh - ft * 2, mat["glass"], zone)
        add_box_grounded(f"BayDoor_LiteTop_{w_i}", x_east + 0.16, wy, wz + lh - ft, 0.035, lw, ft, mat["darkSteel"], zone)
        add_box_grounded(f"BayDoor_LiteBot_{w_i}", x_east + 0.16, wy, wz, 0.035, lw, ft, mat["darkSteel"], zone)
        add_box_grounded(f"BayDoor_LiteL_{w_i}", x_east + 0.16, wy - (lw - ft) * 0.5, wz + ft, 0.035, ft, lh - ft * 2, mat["darkSteel"], zone)
        add_box_grounded(f"BayDoor_LiteR_{w_i}", x_east + 0.16, wy + (lw - ft) * 0.5, wz + ft, 0.035, ft, lh - ft * 2, mat["darkSteel"], zone)

    # Yellow/black protective crash bollards flanking the roller bay door
    build_safety_bollard("BayDoor_Bollard_N", x_east + 0.65, door_cy - door_w * 0.5 - 0.38, Z_ASPHALT, mat, zone, height=0.95)
    build_safety_bollard("BayDoor_Bollard_S", x_east + 0.65, door_cy + door_w * 0.5 + 0.38, Z_ASPHALT, mat, zone, height=0.95)

    # Operations office window on south half of East facade (true 4-piece HOLLOW frame — glass & mullions 100% visible!)
    # Spans Y in [hy + 2.75, hy + 4.95] -> cleanly 0.45m clear of personnel entry door!
    office_y = hy + 3.85
    ow, oh, oz = 2.20, 1.72, 1.58
    ft = 0.085
    add_box_grounded("Office_WinGlass", x_east + 0.045, office_y, oz + ft, 0.03, ow - ft * 2, oh - ft * 2, mat["glass"], zone)
    add_box_grounded("Office_WinHead", x_east + 0.085, office_y, oz + oh - ft, 0.14, ow, ft, mat["darkSteel"], zone, bevel=0.008)
    add_box_grounded("Office_WinSill", x_east + 0.095, office_y, oz, 0.18, ow + 0.06, ft, mat["darkSteel"], zone, bevel=0.008)
    for side in (-1, 1):
        add_box_grounded(f"Office_WinJamb_{side}", x_east + 0.085, office_y + side * (ow - ft) * 0.5, oz + ft, 0.14, ft, oh - ft * 2, mat["darkSteel"], zone)
    for my_off in (-0.68, 0.0, 0.68):
        add_box_grounded(f"Office_Mullion_{my_off:.2f}", x_east + 0.08, office_y + my_off, oz + ft, 0.06, 0.05, oh - ft * 2, mat["darkSteel"], zone)

    # Personnel glazed entry door cleanly spaced at hy + 5.95 (true 4-piece HOLLOW frame — ZERO overlap with window!)
    entry_y = hy + 5.95
    dw, dh = 1.06, 2.20
    add_box_grounded("Entry_Step", x_east + 0.46, entry_y, Z_ASPHALT, 0.90, 1.32, 0.14, mat["concreteDark"], zone, bevel=0.015)
    add_box_grounded("Entry_StepNosing", x_east + 0.89, entry_y, 0.135, 0.05, 1.28, 0.010, mat["yellow"], zone)
    # Hollow portal frame (header + left/right jambs proud of wall/dado)
    add_box_grounded("Entry_Head", x_east + 0.11, entry_y, 0.14 + dh - 0.08, 0.16, dw, 0.08, mat["darkSteel"], zone, bevel=0.008)
    for side in (-1, 1):
        add_box_grounded(f"Entry_Jamb_{side}", x_east + 0.11, entry_y + side * (dw * 0.5 - 0.04), 0.14, 0.16, 0.08, dh - 0.08, mat["darkSteel"], zone)
    # Door leaf recessed cleanly inside the hollow frame, with clear upper glazed window + brushed aluminum handle
    add_box_grounded("Entry_Leaf", x_east + 0.085, entry_y, 0.15, 0.055, dw - 0.16, dh - 0.10, mat["hangarTrim"], zone)
    add_box_grounded("Entry_Glass", x_east + 0.115, entry_y, 1.18, 0.022, 0.60, 0.86, mat["glass"], zone)
    add_box_grounded("Entry_Handle", x_east + 0.145, entry_y - 0.34, 1.06, 0.045, 0.032, 0.24, mat["aluminum"], zone, bevel=0.006)

    # Cantilevered Steel Weather Canopy over bay door & office (supported by diagonal tension tie-rods — ZERO floating posts!)
    canopy_z = 4.48
    add_box_grounded("Hangar_Canopy", x_east + 0.92, hy + 0.95, canopy_z, 1.85, 11.6, 0.14, mat["hangarTrim"], zone, bevel=0.018)
    add_box_grounded("Hangar_CanopyTrim", x_east + 1.84, hy + 0.95, canopy_z + 0.02, 0.05, 11.62, 0.06, mat["yellow"], zone)
    for ty in (hy - 4.4, hy - 1.0, hy + 2.4, hy + 5.9):
        add_beam(f"Hangar_TieRod_{ty:.1f}", (x_east, ty, canopy_z + 0.96), (x_east + 1.62, ty, canopy_z + 0.14), 0.022, mat["steel"], zone, 8)
    # Recessed under-canopy LED downlights
    for ly in (hy - 2.4, hy + 0.6, hy + 4.4):
        add_box_grounded(f"Hangar_CanopyLED_{ly:.1f}", x_east + 0.95, ly, canopy_z - 0.025, 0.26, 0.92, 0.025, mat["ledWarm"], zone)

    # Properly oriented East Fascia Signage facing +X (readable left-to-right from field & overview!)
    add_box_grounded("Hangar_SignBoard", x_east + 0.08, hy, 5.12, 0.09, 7.6, 0.92, mat["blue"], zone, bevel=0.015)
    add_text_mesh(
        "Hangar_SignText",
        "UAS TRAINING HANGAR",
        (x_east + 0.135, hy, 5.58),
        0.46,
        mat["white"],
        zone,
        rotation=(math.pi * 0.5, 0.0, math.pi * 0.5),
        extrude=0.004,
    )

    # South facade clerestory windows (true 4-piece HOLLOW frames — crisp dark tinted glass!)
    for idx, wx in enumerate((hx - 2.9, hx + 0.1, hx + 3.1)):
        sw, sh, sz = 2.25, 1.12, 3.65
        sft = 0.075
        add_box_grounded(f"SouthWin_Glass_{idx + 1}", wx, y_south + 0.045, sz + sft, sw - sft * 2, 0.03, sh - sft * 2, mat["glass"], zone)
        add_box_grounded(f"SouthWin_Head_{idx + 1}", wx, y_south + 0.075, sz + sh - sft, sw, 0.12, sft, mat["darkSteel"], zone)
        add_box_grounded(f"SouthWin_Sill_{idx + 1}", wx, y_south + 0.085, sz, sw + 0.06, 0.15, sft, mat["darkSteel"], zone)
        for side in (-1, 1):
            add_box_grounded(f"SouthWin_Jamb_{idx + 1}_{side}", wx + side * (sw - sft) * 0.5, y_south + 0.075, sz + sft, sft, 0.12, sh - sft * 2, mat["darkSteel"], zone)
        add_box_grounded(f"SouthWin_Mullion_{idx + 1}", wx, y_south + 0.075, sz + sft, 0.055, 0.06, sh - sft * 2, mat["darkSteel"], zone)

    # ---- SIDE-PAD HVAC CONDENSER UNITS (South-West Concrete Pad, Properly Oriented Horizontal Fans!) ----
    hvac_y = y_south + 1.05
    add_box_grounded("HVAC_Pad", hx - 1.8, hvac_y, Z_ASPHALT, 4.4, 1.65, 0.12, mat["concreteDark"], zone, bevel=0.02)
    for idx, ox in enumerate((-1.15, 1.15)):
        ux = hx - 1.8 + ox
        # Steel vibration rails
        for ry in (-0.42, 0.42):
            add_box_grounded(f"HVAC_Rail_{idx}_{ry:.2f}", ux, hvac_y + ry, 0.12, 1.48, 0.08, 0.08, mat["darkSteel"], zone)
        # Main condenser housing
        add_box_grounded(f"HVAC_Unit_{idx + 1}", ux, hvac_y, 0.20, 1.42, 0.92, 1.08, mat["hangarWall"], zone, bevel=0.03)
        add_box_grounded(f"HVAC_TopCap_{idx + 1}", ux, hvac_y, 1.28, 1.46, 0.96, 0.06, mat["hangarTrim"], zone, bevel=0.012)
        # Properly rotated HORIZONTAL fan shroud facing +Y (outward!)
        add_cylinder(
            f"HVAC_FanRing_{idx + 1}",
            (ux - 0.18, hvac_y + 0.47, 0.76),
            0.34,
            0.05,
            mat["darkSteel"],
            zone,
            segments=24,
            rotation=(math.pi * 0.5, 0.0, 0.0),
        )
        add_cylinder(
            f"HVAC_FanHub_{idx + 1}",
            (ux - 0.18, hvac_y + 0.49, 0.76),
            0.08,
            0.04,
            mat["steel"],
            zone,
            segments=14,
            rotation=(math.pi * 0.5, 0.0, 0.0),
        )
        # Wire grille bars in the XZ plane on the +Y face (properly oriented!)
        for bar in range(4):
            a = math.tau * bar / 8.0
            add_box(
                f"HVAC_Grille_{idx + 1}_{bar}",
                (ux - 0.18, hvac_y + 0.50, 0.76),
                (0.64, 0.015, 0.018),
                mat["steel"],
                zone,
                rotation=(0.0, a, 0.0),
            )
        # Insulated copper/black refrigerant pipe neatly entering hangar wall
        add_beam(f"HVAC_Pipe_{idx + 1}", (ux + 0.52, hvac_y - 0.42, 0.55), (ux + 0.52, y_south, 0.55), 0.032, mat["rubber"], zone, 10)


# ---------------------------------------------------------------------------
# 8. Corner Stadium Floodlight Towers (Well Separated from Boundary Markers!)
# ---------------------------------------------------------------------------

def build_floodlight_towers(mat):
    zone = "Lighting_And_Windsock"
    # Placed at (+/-21.2, -21.2) and (+/-21.2, +22.2) -> > 3.5m clear of boundary pylons & > 2.2m inside fence!
    towers = [
        (-21.2, -21.2),
        (21.2, -21.2),
        (-21.2, 22.2),
        (21.2, 22.2),
    ]
    field_center = Vector((0.0, -2.0, 0.0))

    for idx, (tx, ty) in enumerate(towers):
        aim_vec = field_center - Vector((tx, ty, 0.0))
        yaw = math.atan2(aim_vec.y, aim_vec.x)
        # Grounded chamfered concrete pedestal
        add_cylinder_collider(f"floodlight_tower_{idx + 1}", tx, ty, 0.22, Z_ASPHALT, 9.55)
        add_cylinder_collider(f"floodlight_head_{idx + 1}", tx, ty, 0.95, 9.05, 9.75)
        add_box_grounded(f"Tower_{idx + 1}_Pedestal", tx, ty, Z_ASPHALT, 0.68, 0.68, 0.44, mat["concreteDark"], zone, bevel=0.035)
        add_cylinder_grounded(f"Tower_{idx + 1}_Flange", tx, ty, 0.44, 0.24, 0.035, mat["darkSteel"], zone, segments=12)
        # Tapered octagonal galvanized steel mast (height = 9.0m)
        mast_top = 9.48
        add_cylinder_grounded(f"Tower_{idx + 1}_Mast", tx, ty, 0.475, 0.135, 9.0, mat["steel"], zone, r_top=0.072, segments=8)
        # Maintenance access hatch near base
        add_box_grounded(f"Tower_{idx + 1}_Hatch", tx, ty, 1.05, 0.16, 0.26, 0.48, mat["darkSteel"], zone, bevel=0.008, rot_z=yaw)

        # Top T-bar crossarm perpendicular to aim direction
        rot_m = Euler((0.0, 0.0, yaw), "XYZ").to_matrix()
        top_pt = Vector((tx, ty, mast_top - 0.15))
        arm_fwd = top_pt + rot_m @ Vector((0.45, 0.0, 0.12))
        add_beam(f"Tower_{idx + 1}_Neck", top_pt, arm_fwd, 0.048, mat["darkSteel"], zone, 10)
        p_left = arm_fwd + rot_m @ Vector((0.0, -0.78, 0.0))
        p_right = arm_fwd + rot_m @ Vector((0.0, 0.78, 0.0))
        add_beam(f"Tower_{idx + 1}_Crossbar", p_left, p_right, 0.038, mat["darkSteel"], zone, 10)

        # 3 tilted stadium LED floodlight housings facing inward & downward toward exam field
        for f_i, offset_y in enumerate((-0.58, 0.0, 0.58)):
            fp = arm_fwd + rot_m @ Vector((0.14, offset_y, -0.04))
            # Local pitch down ~34 deg toward field (+X local is aim direction)
            m_lamp = (
                Euler((0.0, 0.0, yaw), "XYZ").to_matrix()
                @ Euler((0.0, math.radians(36.0), 0.0), "XYZ").to_matrix()
            ).to_euler("XYZ")
            add_box(f"Tower_{idx + 1}_LampBody_{f_i + 1}", fp, (0.18, 0.36, 0.26), mat["darkSteel"], zone, bevel=0.018, rotation=m_lamp)
            lens_p = fp + Euler(m_lamp, "XYZ").to_matrix() @ Vector((0.095, 0.0, 0.0))
            add_box(f"Tower_{idx + 1}_LampLens_{f_i + 1}", lens_p, (0.018, 0.30, 0.20), mat["ledWarm"], zone, rotation=m_lamp)


# ---------------------------------------------------------------------------
# 9. Perimeter Landscaping & Environmental Realism (Outside Fence, Clear of Cameras!)
# ---------------------------------------------------------------------------

def build_stylized_tree(name, x, y, z_ground, scale, seed, mat, zone):
    rng = np.random.default_rng(seed)
    trunk_h = 2.0 * scale
    add_cylinder_collider(f"tree_trunk_{name}", x, y, 0.25 * scale, z_ground, z_ground + trunk_h + 0.4 * scale)
    add_cylinder_collider(f"tree_canopy_{name}", x, y, 1.55 * scale, z_ground + trunk_h + 0.25 * scale, z_ground + trunk_h + 2.85 * scale)
    add_cylinder_grounded(f"{name}_trunk", x, y, z_ground, 0.23 * scale, trunk_h, mat["bark"], zone, r_top=0.11 * scale, segments=10)
    # 3 visible organic primary branches
    for b in range(3):
        ba = math.tau * b / 3.0 + float(rng.uniform(-0.3, 0.3))
        b_end = (x + 0.85 * scale * math.cos(ba), y + 0.85 * scale * math.sin(ba), z_ground + trunk_h + 0.82 * scale)
        add_beam(f"{name}_branch_{b}", (x, y, z_ground + trunk_h * 0.72), b_end, 0.085 * scale, mat["bark"], zone, segments=8, r_end=0.045 * scale)

    foliage_mats = (mat["foliageA"], mat["foliageB"], mat["foliageC"])
    clusters = [
        (0.0, 0.0, trunk_h + 1.35 * scale, 1.30 * scale, 1.05 * scale),
        (0.95 * scale, 0.35 * scale, trunk_h + 0.82 * scale, 0.95 * scale, 0.80 * scale),
        (-0.88 * scale, 0.45 * scale, trunk_h + 0.92 * scale, 1.00 * scale, 0.85 * scale),
        (0.32 * scale, -0.92 * scale, trunk_h + 0.86 * scale, 0.96 * scale, 0.82 * scale),
        (-0.55 * scale, -0.78 * scale, trunk_h + 1.08 * scale, 0.88 * scale, 0.76 * scale),
        (0.55 * scale, 0.82 * scale, trunk_h + 1.15 * scale, 0.86 * scale, 0.74 * scale),
        (-0.22 * scale, -0.18 * scale, trunk_h + 2.08 * scale, 0.92 * scale, 0.78 * scale),
        (0.45 * scale, -0.25 * scale, trunk_h + 1.85 * scale, 0.76 * scale, 0.68 * scale),
    ]
    for idx, (ox, oy, oz, r_xy, r_z) in enumerate(clusters):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
        for v in bm.verts:
            jitter = float(rng.uniform(0.84, 1.16))
            v.co.x *= r_xy * jitter
            v.co.y *= r_xy * jitter
            v.co.z *= r_z * jitter
        bmesh.ops.translate(bm, vec=(x + ox, y + oy, z_ground + oz), verts=bm.verts)
        create_mesh_object(f"{name}_canopy_{idx + 1}", bm, foliage_mats[idx % len(foliage_mats)], zone, smooth=False)


def build_perimeter_nature(mat):
    zone = "Perimeter_Nature"
    # Curated perimeter tree windbreak outside the north, far-west, and north-east fence
    # Carefully placed outside the camera sightlines (overview cam is at +37, +40, +39)
    tree_specs = [
        (-36.5, -26.0, 1.25, 101),
        (-28.0, -28.5, 1.10, 102),
        (-19.5, -28.0, 1.32, 103),
        (-11.0, -29.2, 1.15, 104),
        (-2.5, -28.4, 1.28, 105),
        (6.8, -28.8, 1.18, 106),
        (16.0, -28.2, 1.35, 107),
        (25.5, -27.5, 1.22, 108),
        (29.2, -19.0, 1.12, 109),
        (29.8, -10.5, 1.24, 110),
        (29.0, -1.5, 1.08, 111),
        (-43.0, -15.5, 1.22, 112),
        (-43.0, 8.5, 1.18, 113),
        (-33.5, 16.5, 1.05, 114),
        (-28.5, 22.8, 1.12, 115),
    ]
    for idx, (tx, ty, sc, seed) in enumerate(tree_specs):
        build_stylized_tree(f"Tree_{idx + 1}", tx, ty, Z_TURF, sc, seed, mat, zone)

    # Low trimmed ornamental hedge strips along the outer south-west fence & driveway entrance
    for idx, (hx, hy, lx, ly) in enumerate((
        (-16.0, 26.2, 9.5, 0.95),
        (-4.0, 26.2, 9.5, 0.95),
        (6.5, 26.2, 6.2, 0.95),
        (20.6, 26.2, 5.2, 0.95),
    )):
        add_box_collider(f"hedge_{idx + 1}", hx - lx * 0.5, hx + lx * 0.5, hy - ly * 0.5, hy + ly * 0.5, Z_TURF, Z_TURF + 0.68)
        add_box_grounded(f"Hedge_{idx + 1}", hx, hy, Z_TURF, lx, ly, 0.68, mat["foliageB"], zone, bevel=0.18)


# ---------------------------------------------------------------------------
# Programmatic Clearance & Grounding Audit (Anti-Clipping Gate)
# ---------------------------------------------------------------------------

def world_bbox(obj):
    pts = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
    return (
        Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))),
        Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts))),
    )


def audit_scene():
    errors = []
    bpy.context.view_layer.update()

    # 1. Verify Hangar does NOT cross West Fence (X = -23.6)
    hangar_objs = ZONES.get("Flight_Hangar", [])
    hangar_max_x = max(world_bbox(o)[1].x for o in hangar_objs)
    if hangar_max_x >= -23.7:
        errors.append(f"Hangar clips/touches west fence: hangar max_x={hangar_max_x:.3f} >= -23.7")

    # 2. Verify Examiner Pavilion does NOT cross South Fence (Y = +24.8)
    pav_objs = ZONES.get("Examiner_Pavilion", [])
    pav_max_y = max(world_bbox(o)[1].y for o in pav_objs)
    if pav_max_y >= 24.5:
        errors.append(f"Examiner pavilion clips/touches south fence: max_y={pav_max_y:.3f} >= 24.5")

    # 3. Verify Helipad H marking is FLAT (max Z < 0.02, NOT standing vertically!)
    for name in ("Helipad_H_Left", "Helipad_H_Right", "Helipad_H_Bar"):
        obj = bpy.data.objects.get(name)
        bmin, bmax = world_bbox(obj)
        if bmax.z > 0.02:
            errors.append(f"{name} is protruding vertically! z_max={bmax.z:.3f}")

    # 4. Verify Windsock fabric extends HORIZONTALLY (span in XY > 1.8m, not vertical cylinders!)
    sock_objs = [o for o in ZONES.get("Lighting_And_Windsock", []) if o.name.startswith("Windsock_Band_")]
    s_min_x = min(world_bbox(o)[0].x for o in sock_objs)
    s_max_x = max(world_bbox(o)[1].x for o in sock_objs)
    if (s_max_x - s_min_x) < 1.6:
        errors.append(f"Windsock horizontal extent too short: dx={s_max_x - s_min_x:.3f}")

    # 5. Verify Pilot & Examiner shoes sit on their supporting surfaces (no floating!)
    for shoe_name, expected_z in (
        ("Pilot_Candidate_shoe_-1", Z_ASPHALT + 0.022),
        ("Safety_Observer_shoe_-1", Z_ASPHALT),
        ("Examiner_Chief_shoe_-1", Z_PAVILION_DECK),
    ):
        obj = bpy.data.objects.get(shoe_name)
        bmin, _ = world_bbox(obj)
        if abs(bmin.z - expected_z) > 0.015:
            errors.append(f"{shoe_name} floating/sunk: z_min={bmin.z:.3f} vs expected {expected_z:.3f}")

    # 6. Verify Helipad surface is flush at Z = 0.0
    pad_obj = bpy.data.objects.get("Helipad_DarkDeck")
    _, pad_max = world_bbox(pad_obj)
    if abs(pad_max.z - 0.0018) > 0.005:
        errors.append(f"Helipad deck elevation drift: z_max={pad_max.z:.4f}")

    # 7. Verify Hangar office window & personnel door have clean wall clearance (zero overlap!)
    win_max_y = world_bbox(bpy.data.objects["Office_WinJamb_1"])[1].y
    door_min_y = world_bbox(bpy.data.objects["Entry_Jamb_-1"])[0].y
    if win_max_y >= door_min_y - 0.15:
        errors.append(f"Hangar office window too close/clips entry door: win_max_y={win_max_y:.3f} vs door_min_y={door_min_y:.3f}")

    # 8. Verify Pavilion signage sits cleanly below roof eave
    sign_max_z = world_bbox(bpy.data.objects["Pavilion_Sign_Front"])[1].z
    roof_min_z = world_bbox(bpy.data.objects["Pavilion_Roof"])[0].z
    if sign_max_z >= roof_min_z:
        errors.append(f"Pavilion front sign clips roof eave: sign_max_z={sign_max_z:.3f} >= roof_min_z={roof_min_z:.3f}")

    if errors:
        for e in errors:
            print(f"[AUDIT FAIL] {e}")
        raise RuntimeError("Geometry audit failed! Fix clipping/grounding errors before exporting.")
    print(
        f"[AUDIT PASS] hangar_max_x={hangar_max_x:.2f} (fence -23.60), "
        f"pav_max_y={pav_max_y:.2f} (fence +24.80), "
        f"windsock_dx={s_max_x - s_min_x:.2f}m, helipad_z={pad_max.z:.4f}m"
    )


# ---------------------------------------------------------------------------
# Scene Lighting, Rendering & Optimized Zone-Batched GLB Export
# ---------------------------------------------------------------------------

def setup_render(samples):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1000
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 93
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = -0.35
    scene.render.film_transparent = False

    # Balanced daylight physical sky (sun_disc disabled on sky so our single Sun lamp controls shadows cleanly — zero double-sun overexposure!)
    world = bpy.data.worlds.new("ClearTrainingFieldSky")
    world.use_nodes = True
    nodes = world.node_tree.nodes
    links = world.node_tree.links
    bg = next(n for n in nodes if n.type == "BACKGROUND")
    sky = nodes.new("ShaderNodeTexSky")
    valid_sky_types = [item.identifier for item in sky.bl_rna.properties["sky_type"].enum_items]
    for preferred in ("MULTIPLE_SCATTERING", "NISHITA", "SINGLE_SCATTERING", "HOSEK_WILKIE"):
        if preferred in valid_sky_types:
            sky.sky_type = preferred
            break
    if hasattr(sky, "sun_disc"):
        sky.sun_disc = False
    if hasattr(sky, "sun_elevation"):
        sky.sun_elevation = math.radians(34.0)
    if hasattr(sky, "sun_rotation"):
        sky.sun_rotation = math.radians(135.0)
    if hasattr(sky, "air_density"):
        sky.air_density = 1.25
    if hasattr(sky, "dust_density"):
        sky.dust_density = 1.1
    links.new(sky.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 0.24
    scene.world = world

    # Single crisp warm morning sunlight key casting sharp architectural shadows
    bpy.ops.object.light_add(type="SUN", location=(20.0, 20.0, 35.0))
    sun = bpy.context.active_object
    sun.name = "Daylight_Sun"
    sun.data.energy = 2.8
    sun.data.color = (1.0, 0.97, 0.91)
    sun.data.angle = math.radians(1.2)
    sun.rotation_euler = (math.radians(46.0), math.radians(12.0), math.radians(142.0))

    bpy.ops.object.camera_add(location=(34.0, 38.0, 28.0))
    cam = bpy.context.active_object
    cam.name = "Hero_Camera"
    cam.data.lens = 40
    cam.data.clip_end = 300
    scene.camera = cam
    return cam


def aim_camera(cam, location, target, lens=40):
    cam.location = Vector(location)
    cam.data.lens = lens
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()


def render_diagnostic_views(cam, samples):
    INSPECT_DIR.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    scene.cycles.samples = max(24, samples // 2)
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 800

    shots = [
        ("01_helipad_closeup.jpg", (5.8, 7.2, 4.4), (0.0, 0.0, 0.15), 42),
        ("02_figure8_closeup.jpg", (9.5, -1.5, 8.8), (0.0, -10.5, 0.2), 38),
        ("03_pilot_pavilion_checkin.jpg", (-9.5, 11.2, 4.8), (3.5, 19.2, 1.3), 34),
        ("04_hangar_westgate.jpg", (-12.5, 8.5, 6.2), (-29.0, -2.0, 2.8), 38),
        ("05_windsock_closeup.jpg", (13.8, 10.5, 7.8), (19.0, 6.0, 6.4), 45),
        ("06_pilot_pov.jpg", (-7.8, 22.5, 3.2), (0.0, -2.5, 0.8), 32),
    ]
    for filename, loc, tgt, lens in shots:
        aim_camera(cam, loc, tgt, lens)
        out = INSPECT_DIR / filename
        scene.render.filepath = str(out)
        bpy.ops.render.render(write_still=True)
        print(f"[INSPECT] rendered {out}")


def join_and_export_glb():
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    exported = []
    for zone_name, objs in ZONES.items():
        meshes = [o for o in objs if o and o.name in bpy.data.objects and o.type == "MESH"]
        if not meshes:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for m in meshes:
            m.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        if len(meshes) > 1:
            bpy.ops.object.join()
        joined = bpy.context.active_object
        joined.name = zone_name
        exported.append(joined)

    bpy.ops.object.select_all(action="DESELECT")
    for obj in exported:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = exported[0]

    bpy.ops.export_scene.gltf(
        filepath=str(MODEL_PATH),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    total_verts = sum(len(o.data.vertices) for o in exported)
    total_polys = sum(len(o.data.polygons) for o in exported)
    size_mb = MODEL_PATH.stat().st_size / (1024 * 1024)
    print(f"[FLIGHT EXAM FIELD] exported {MODEL_PATH} ({size_mb:.2f} MB, {len(exported)} zone meshes, {total_verts} verts, {total_polys} polys)")


def export_colliders():
    COLLIDERS_PATH.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "version": 1,
        "defaultTurfElevation": _r3(Z_TURF),
        "worldBounds": {
            "minX": -56.0,
            "maxX": 52.0,
            "minZ": -48.0,
            "maxZ": 46.0,
            "maxY": 24.0,
        },
        "groundZones": GROUND_ZONES,
        "obstacles": COLLIDERS,
    }
    COLLIDERS_PATH.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    print(f"[COLLIDERS] exported {COLLIDERS_PATH} ({len(COLLIDERS)} obstacles, {len(GROUND_ZONES)} ground zones)")


def main():
    args = parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ZONES.clear()
    COLLIDERS.clear()
    GROUND_ZONES.clear()

    mat = build_materials()
    build_site_ground(mat)
    build_field_markings(mat)
    build_perimeter_fence(mat)
    build_examiners_pavilion(mat)
    build_pilot_and_preflight(mat)
    build_windsock(mat)
    build_hangar(mat)
    build_floodlight_towers(mat)
    build_perimeter_nature(mat)

    audit_scene()
    export_colliders()
    if args.colliders_only:
        return

    cam = setup_render(args.samples)
    if args.inspect:
        render_diagnostic_views(cam, args.samples)

    # Render hero overview preview — framed so Hangar, Helipad, Figure-8, Windsock, Pavilion & Check-In Bench are ALL visible!
    scene = bpy.context.scene
    scene.cycles.samples = args.samples
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1000
    aim_camera(cam, (36.5, 43.0, 31.5), (-3.0, -0.5, 0.4), lens=37)
    PREVIEW_PATH.parent.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(PREVIEW_PATH)
    bpy.ops.render.render(write_still=True)
    print(f"[FLIGHT EXAM FIELD] preview {PREVIEW_PATH}")

    join_and_export_glb()


if __name__ == "__main__":
    main()
