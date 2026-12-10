"""Build the original "Sprout" night-light in Blender and export it for the site.

Usage (from the project folder):
  blender -b -P tools/build_lamp.py

Writes:
  site/models/lamp.glb   the model the hero viewer loads
  blender/lamp.blend     the same scene, to open and tweak in Blender

The design: a softly ribbed pebble-shaped shade that glows, a small curled
sprout with two leaves on top, sitting in a low wooden base. Materials whose
name starts with "NoGlow" (the base) are left unlit by the viewer's glow.
"""
import math
import os

import bmesh
import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GLB = os.path.join(ROOT, "site", "models", "lamp.glb")
BLEND = os.path.join(ROOT, "blender", "lamp.blend")

bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, rgb, roughness):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    return m


def srgb(hex_):
    c = [int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


SHELL = material("Shell", srgb("#dfeab4"), 0.9)
WOOD = material("NoGlow_Base", srgb("#b98a5e"), 0.65)


def finish(name, verts, faces, mat, merge=1e-5):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=merge)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    mesh.shade_smooth()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def lathe(name, profile, mat, segs=128, rib=None):
    """Revolve (radius, height) points around the Z axis."""
    verts, faces = [], []
    n = len(profile)
    for i, (r, z) in enumerate(profile):
        for j in range(segs):
            a = 2 * math.pi * j / segs
            rr = r * (rib(i / (n - 1), a) if rib else 1)
            verts.append((rr * math.cos(a), rr * math.sin(a), z))
    for i in range(n - 1):
        for j in range(segs):
            k = (j + 1) % segs
            faces.append((i * segs + j, i * segs + k, (i + 1) * segs + k, (i + 1) * segs + j))
    return finish(name, verts, faces, mat)


# ---------- wooden base: a low rounded puck with a shallow dish on top ----------
base_profile = [(0, 0), (0.44, 0), (0.5, 0.012), (0.525, 0.04), (0.525, 0.09),
                (0.51, 0.125), (0.48, 0.14), (0.42, 0.135), (0.3, 0.125), (0, 0.125)]
lathe("Base", base_profile, WOOD)

# ---------- shade: a pebble, slightly narrower at the top, with soft vertical ribs ----------
shade_profile = [(0, 0.1)]
CENTRE = 0.66
for k in range(73):
    phi = -0.38 * math.pi + (0.88 * math.pi) * k / 72      # -0.38π .. +0.5π
    s = math.sin(phi)
    radius = (0.47 - 0.07 * max(0.0, s)) * math.cos(phi)
    height = CENTRE + (0.6 if s >= 0 else 0.6) * s
    shade_profile.append((max(radius, 0.0), height))


def ribs(t, a):
    # 14 gentle ribs that fade out towards the bottom and the crown
    return 1 + 0.02 * math.cos(14 * a) * math.sin(math.pi * min(1.0, t * 1.15)) ** 2


lathe("Shade", shade_profile, SHELL, rib=ribs)
TOP = CENTRE + 0.6

# ---------- sprout: a short curling stem ----------
def stem_point(s):
    return (0.07 * s * s, 0.0, TOP - 0.03 + 0.2 * s)


verts, faces = [], []
RINGS, SEGS = 24, 20
for i in range(RINGS + 1):
    s = i / RINGS
    cx, cy, cz = stem_point(s)
    r = 0.028 * (1 - 0.45 * s) if i < RINGS else 0.0
    for j in range(SEGS):
        a = 2 * math.pi * j / SEGS
        verts.append((cx + r * math.cos(a), cy + r * math.sin(a), cz))
for i in range(RINGS):
    for j in range(SEGS):
        k = (j + 1) % SEGS
        faces.append((i * SEGS + j, i * SEGS + k, (i + 1) * SEGS + k, (i + 1) * SEGS + j))
finish("Stem", verts, faces, SHELL)


# ---------- two leaves: pointed, cupped and tilted up ----------
def leaf(name, length, width, angle_z, lift):
    """A leaf built from a grid: pointed at both ends, thicker along the midrib,
    cupped across and curving upward towards the tip."""
    U, V = 32, 12
    thick = 0.018
    verts, faces = [], []
    for side in (1, -1):                       # top and bottom surfaces
        for i in range(U + 1):
            u = i / U
            w = width * math.sin(math.pi * u) ** 0.85 * (1 - 0.25 * u)
            for j in range(V + 1):
                v = -1 + 2 * j / V
                x = length * u
                y = w * v
                z = lift * u * u + 0.03 * v * v * math.sin(math.pi * u)   # curl up + cup
                z += side * thick * (1 - v * v) * math.sin(math.pi * u) ** 0.7
                verts.append((x, y, z))
    stride = V + 1
    half = (U + 1) * stride
    for i in range(U):
        for j in range(V):
            a = i * stride + j
            faces.append((a, a + 1, a + stride + 1, a + stride))                 # top
            b = half + a
            faces.append((b, b + stride, b + stride + 1, b + 1))                 # bottom
    obj = finish(name, verts, faces, SHELL, merge=1e-4)
    sx, sy, sz = stem_point(1.0)
    obj.location = (sx - 0.01, sy, sz - 0.015)
    obj.rotation_euler = (0, math.radians(-12), math.radians(angle_z))
    return obj


leaf("LeafBig", 0.30, 0.085, 10, 0.07)
leaf("LeafSmall", 0.22, 0.065, 165, 0.09)

# ---------- save + export ----------
os.makedirs(os.path.dirname(GLB), exist_ok=True)
os.makedirs(os.path.dirname(BLEND), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=BLEND)
bpy.ops.export_scene.gltf(filepath=GLB, export_format="GLB", export_yup=True, export_apply=True)
print("WROTE", GLB, os.path.getsize(GLB), "bytes")
