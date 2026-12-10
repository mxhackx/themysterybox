"""Rendus 3D du site : point d'interrogation, box ouverte et couvercle.

Usage : blender -b -P scripts/render-3d.py -- <dossier_sortie> [échantillons] [question|box|lid ...]
Les PNG obtenus sont ensuite convertis en WebP dans public/3d/.
"""

import math
import sys

import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1 :]
OUT = args[0]
SAMPLES = int(args[1]) if len(args) > 1 else 600
SIZE = 900


def linear(hex_color):
    def channel(i):
        c = int(hex_color[i : i + 2], 16) / 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (channel(0), channel(2), channel(4), 1)


def material(name, color, roughness, coat=0.0, grain=0.0, emission=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = linear(color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Coat Weight"].default_value = coat
    if emission:
        bsdf.inputs["Emission Color"].default_value = linear(color)
        bsdf.inputs["Emission Strength"].default_value = emission
    if grain:
        noise = tree.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 90
        coords = tree.nodes.new("ShaderNodeTexCoord")
        bump = tree.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = grain
        bump.inputs["Distance"].default_value = 0.02
        tree.links.new(coords.outputs["Object"], noise.inputs["Vector"])
        tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        tree.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = SAMPLES
    scene.cycles.use_denoising = False  # le Blender de la distribution n.a pas de débruiteur
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.02, 0.015, 0.02, 1)
    scene.world = world


def look_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def camera(location, target, lens):
    data = bpy.data.cameras.new("cam")
    data.lens = lens
    cam = bpy.data.objects.new("cam", data)
    cam.location = location
    look_at(cam, target)
    bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam


def area(location, color, energy, size, target=(0, 0, 0)):
    data = bpy.data.lights.new("l", "AREA")
    data.color = linear(color)[:3]
    data.energy = energy
    data.size = size
    light = bpy.data.objects.new("l", data)
    light.location = location
    look_at(light, target)
    bpy.context.scene.collection.objects.link(light)
    return light


def cube(name, location, size, mat, bevel=0.025):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 3
    return obj


def sphere(location, radius, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, location=location, segments=64, ring_count=32)
    obj = bpy.context.object
    obj.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return obj


def render(name):
    bpy.context.scene.render.filepath = f"{OUT}/{name}.png"
    bpy.ops.render.render(write_still=True)


def question_mark():
    reset()
    violet = material("violet", "7c3aed", 0.22, coat=0.6)
    thickness = 0.27

    # Crochet du « ? », dans le plan face à la caméra : (x, z) et poignées.
    points = [
        ((-0.66, 0.62), (-0.66, 0.30), (-0.66, 0.99)),
        ((0.02, 1.22), (-0.40, 1.22), (0.44, 1.22)),
        ((0.70, 0.62), (0.70, 0.99), (0.70, 0.22)),
        ((0.20, 0.06), (0.52, 0.22), (-0.04, -0.07)),
        ((0.00, -0.42), (0.00, -0.20), (0.00, -0.60)),
    ]
    curve = bpy.data.curves.new("q", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = thickness
    curve.bevel_resolution = 24
    curve.resolution_u = 48
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for bp, (co, left, right) in zip(spline.bezier_points, points):
        bp.co = (co[0], 0, co[1])
        bp.handle_left = (left[0], 0, left[1])
        bp.handle_right = (right[0], 0, right[1])
    hook = bpy.data.objects.new("q", curve)
    hook.data.materials.append(violet)
    bpy.context.scene.collection.objects.link(hook)

    parts = [hook]
    for co, _, _ in (points[0], points[-1]):
        parts.append(sphere((co[0], 0, co[1]), thickness, violet))
    parts.append(sphere((0, 0, -1.12), 0.32, violet))

    pivot = bpy.data.objects.new("pivot", None)
    bpy.context.scene.collection.objects.link(pivot)
    for part in parts:
        part.parent = pivot
    pivot.rotation_euler = (0, math.radians(7), math.radians(-20))

    camera((0, -9.2, 0.5), (0, 0, 0.02), 105)
    area((-3, -4, 3), "fff1e6", 160, 3)
    area((3.5, 1.5, 1.0), "ff6a1f", 420, 1.6)  # contour orange
    area((-3.5, 2.0, -0.5), "ffb02e", 240, 1.6)  # contour ambre
    area((0.5, -2.5, -2.8), "e5414c", 70, 2.5)  # rebond rouge
    render("question")


def box(layer):
    reset()
    card = material("carton", "121216", 0.55, grain=0.5)
    inside = material("interieur", "3a0d10", 0.7, grain=0.4)
    ribbon = material("ruban", "ff6a1f", 0.34, coat=0.25)

    width, height, wall = 2.2, 1.05, 0.08
    if layer == "box":
        cube("fond", (0, 0, wall / 2), (width, width, wall), inside)
        for sign in (-1, 1):
            cube("mur_x", (sign * (width - wall) / 2, 0, height / 2), (wall, width, height), card)
            cube("mur_y", (0, sign * (width - wall) / 2, height / 2), (width - 2 * wall, wall, height), card)
        # Ruban sur les faces visibles.
        cube("ruban_face", (0, -width / 2 - 0.006, height / 2), (0.26, 0.012, height), ribbon, 0)
        cube("ruban_cote", (width / 2 + 0.006, 0, height / 2), (0.012, 0.26, height), ribbon, 0)
        inner = bpy.data.lights.new("chaud", "POINT")
        inner.color = linear("ff7a1a")[:3]
        inner.energy = 110
        inner.shadow_soft_size = 0.4
        lamp = bpy.data.objects.new("chaud", inner)
        lamp.location = (0, 0, 0.42)
        bpy.context.scene.collection.objects.link(lamp)
    else:
        lid, depth = width + 0.14, 0.32
        top = height + 0.04
        cube("dessus", (0, 0, top), (lid, lid, wall), card)
        for sign in (-1, 1):
            cube("bord_x", (sign * (lid - wall) / 2, 0, top - depth / 2), (wall, lid, depth), card)
            cube("bord_y", (0, sign * (lid - wall) / 2, top - depth / 2), (lid - 2 * wall, wall, depth), card)
        z = top + wall / 2 + 0.006
        cube("ruban_a", (0, 0, z), (0.26, lid, 0.012), ribbon, 0)
        cube("ruban_b", (0, 0, z + 0.002), (lid, 0.26, 0.012), ribbon, 0)
        for sign in (-1, 1):
            cube("retour_x", (sign * (lid / 2 + 0.006), 0, top - depth / 2), (0.012, 0.26, depth), ribbon, 0)
            cube("retour_y", (0, sign * (lid / 2 + 0.006), top - depth / 2), (0.26, 0.012, depth), ribbon, 0)

    camera((4.6, -7.0, 5.4), (0, 0, 0.68), 98)
    area((-3.5, -3.0, 4.5), "eef0ff", 260, 4)
    area((3.0, 3.5, 2.5), "ff8a3d", 130, 1.5, (0, 0, 0.8))
    area((-4.0, 2.5, 1.5), "e5414c", 110, 2, (0, 0, 0.8))
    render(layer)


for name in args[2:] or ["question", "box", "lid"]:
    question_mark() if name == "question" else box(name)
