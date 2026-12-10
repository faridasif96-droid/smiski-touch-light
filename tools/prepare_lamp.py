"""
Clean up a photogrammetry scan of the lamp and export it for the website.

Run headless (no Blender UI needed):

  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" -b -P tools\\prepare_lamp.py -- <scan file> [target triangles]

  <scan file>        the mesh from your scanning app: .obj, .glb/.gltf, .ply, .fbx or .stl
  target triangles   optional, default 60000 (keeps the web file small)

Writes site/models/lamp.glb, which the hero viewer loads automatically.

What it does:
  1. imports the scan
  2. keeps only the biggest connected piece (drops floating bits of table/background)
  3. cuts away anything below the lamp's base (leftover table surface)
  4. merges close vertices, recalculates normals, smooths lightly
  5. decimates to the target triangle count
  6. centres the lamp, puts the base at the origin, scales it to 1 unit tall
  7. keeps the scan's colour texture if it has one, otherwise uses a soft lime-white
  8. exports a compressed .glb
"""

import os
import sys

import bmesh
import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "site", "models", "lamp.glb")

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
if not argv:
    sys.exit("Usage: blender -b -P tools/prepare_lamp.py -- <scan file> [target triangles]")
SRC = os.path.abspath(argv[0])
TARGET_TRIS = int(argv[1]) if len(argv) > 1 else 60000
BASE_CUT = 0.02  # trim this fraction of the height above the lowest point (table remnants)


def log(msg):
    print(f"[prepare_lamp] {msg}", flush=True)


# ---------- 1. import ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
ext = os.path.splitext(SRC)[1].lower()
importers = {
    ".obj": lambda: bpy.ops.wm.obj_import(filepath=SRC),
    ".ply": lambda: bpy.ops.wm.ply_import(filepath=SRC),
    ".stl": lambda: bpy.ops.wm.stl_import(filepath=SRC),
    ".fbx": lambda: bpy.ops.import_scene.fbx(filepath=SRC),
    ".glb": lambda: bpy.ops.import_scene.gltf(filepath=SRC),
    ".gltf": lambda: bpy.ops.import_scene.gltf(filepath=SRC),
}
if ext not in importers:
    sys.exit(f"Unsupported file type: {ext}")
importers[ext]()

meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
if not meshes:
    sys.exit("No mesh found in the scan file.")

bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
obj.name = "Lamp"
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
log(f"imported {SRC} ({len(obj.data.polygons)} faces)")

# ---------- 2-4. clean ----------
bm = bmesh.new()
bm.from_mesh(obj.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)

# keep the largest connected island
bm.verts.ensure_lookup_table()
seen, islands = set(), []
for v in bm.verts:
    if v in seen:
        continue
    stack, island = [v], []
    seen.add(v)
    while stack:
        cur = stack.pop()
        island.append(cur)
        for e in cur.link_edges:
            other = e.other_vert(cur)
            if other not in seen:
                seen.add(other)
                stack.append(other)
    islands.append(island)
islands.sort(key=len, reverse=True)
dropped = [v for isl in islands[1:] for v in isl]
if dropped:
    bmesh.ops.delete(bm, geom=dropped, context="VERTS")
log(f"kept largest piece, removed {len(islands) - 1} loose pieces")

# trim table remnants under the base (scan's up axis is Z after import)
zs = [v.co.z for v in bm.verts]
zmin, zmax = min(zs), max(zs)
cut = zmin + (zmax - zmin) * BASE_CUT
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < cut], context="VERTS")
# close the hole left at the bottom
boundary = [e for e in bm.edges if e.is_boundary]
if boundary:
    bmesh.ops.holes_fill(bm, edges=boundary, sides=0)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(obj.data)
bm.free()

smooth = obj.modifiers.new("Smooth", "SMOOTH")
smooth.factor, smooth.iterations = 0.4, 2

# ---------- 5. decimate ----------
tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
if tris > TARGET_TRIS:
    dec = obj.modifiers.new("Decimate", "DECIMATE")
    dec.ratio = TARGET_TRIS / tris
bpy.ops.object.convert(target="MESH")  # apply modifiers
bpy.ops.object.shade_smooth()
log(f"triangles: {tris} -> {sum(len(p.vertices) - 2 for p in obj.data.polygons)}")

# ---------- 6. centre, base at origin, 1 unit tall ----------
corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
lo = Vector((min(c.x for c in corners), min(c.y for c in corners), min(c.z for c in corners)))
hi = Vector((max(c.x for c in corners), max(c.y for c in corners), max(c.z for c in corners)))
obj.location -= Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
height = hi.z - lo.z
obj.scale = (1 / height,) * 3
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# ---------- 7. material ----------
mat = obj.active_material
if mat is None or not any(n.type == "TEX_IMAGE" for n in (mat.node_tree.nodes if mat.use_nodes else [])):
    mat = bpy.data.materials.new("LampBody")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.78, 0.86, 0.6, 1)
    bsdf.inputs["Roughness"].default_value = 0.8
    obj.data.materials.clear()
    obj.data.materials.append(mat)
mat.name = "LampBody"

# ---------- 8. export ----------
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    use_selection=True,
    export_yup=True,
    export_apply=True,
    export_draco_mesh_compression_enable=False,  # plain GLB, no decoder needed in the browser
    export_image_format="JPEG",
)
log(f"wrote {OUT} ({os.path.getsize(OUT) / 1024:.0f} KB)")
