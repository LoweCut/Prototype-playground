"""Render review sheets of an exported GLB: colour, side-lit clay and wireframe.

  python review.py model.glb out/                          8-angle turn, crown and underside
  python review.py model.glb out/ --clip TPose             the same, in the T-pose clip
  python review.py model.glb out/ --view 30,10 --reference reference.png
                                                           one view beside the reference
  python review.py model.glb out/ --target 0,5,0 --span 1  close-up of one region

With a Blender install: blender --background --factory-startup --python review.py -- <args>
Yaw 0 is the front, 90 the model's left. Positions use glTF axes: Y up, +Z forward.
"""

import argparse
import math
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

TURN = [(yaw, 0) for yaw in range(0, 360, 45)] + [(0, 90), (0, -90)]


def numbers(text):
    return tuple(float(n) for n in text.split(","))


def arguments():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("glb", type=Path)
    p.add_argument("out", type=Path)
    p.add_argument("--clip", help="animation clip to pose the model with (default: Idle, or the first)")
    p.add_argument("--frame", type=float, default=0, help="frame within the clip")
    p.add_argument("--view", type=numbers, action="append", help="yaw,elevation in degrees; repeatable")
    p.add_argument("--target", type=numbers, help="x,y,z to look at")
    p.add_argument("--span", type=float, help="visible height in model units")
    p.add_argument("--reference", type=Path, help="image to place on the left of each sheet")
    p.add_argument("--size", type=int, default=480, help="pixels per view")
    p.add_argument("--modes", default="colour,clay,wire")
    p.add_argument("--name", default="", help="suffix for the file names, e.g. left-hand")
    return p.parse_args(argv)


def pose(clip, frame):
    """Play only `clip`. The glTF importer puts each clip on an NLA track of that name."""
    owners = [*bpy.data.objects, *bpy.data.shape_keys]
    animated = [o.animation_data for o in owners if o.animation_data]
    clips = list(dict.fromkeys(t.name for a in animated for t in a.nla_tracks))
    if clip and clip not in clips:
        sys.exit(f"No clip named {clip}. This file has: {', '.join(clips) or 'none'}")
    clip = clip or ("Idle" if "Idle" in clips else next(iter(clips), None))
    start = 0
    for data in animated:
        data.action = None
        for t in data.nla_tracks:
            t.is_solo = False
            t.mute = t.name != clip
            if not t.mute and t.strips:
                start = t.strips[0].frame_start
    when = start + frame
    bpy.context.scene.frame_set(int(when), subframe=when % 1)
    return clip, clips


def bounds():
    graph = bpy.context.evaluated_depsgraph_get()
    low, high = np.full(3, np.inf), np.full(3, -np.inf)
    for inst in graph.object_instances:
        if inst.object.type != "MESH":
            continue
        mesh = inst.object.data
        if not mesh.vertices:
            continue
        points = np.empty(len(mesh.vertices) * 3, np.float32)
        mesh.vertices.foreach_get("co", points)
        matrix = np.array(inst.matrix_world)
        points = points.reshape(-1, 3) @ matrix[:3, :3].T + matrix[:3, 3]
        low, high = np.minimum(low, points.min(0)), np.maximum(high, points.max(0))
    if not np.isfinite(low).all():
        sys.exit("The file has no meshes.")
    return low, high


def material(name, wire):
    mat = bpy.data.materials.new(name)
    if bpy.app.version < (5, 0, 0):
        mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    clay = nodes.new("ShaderNodeBsdfDiffuse")
    clay.inputs["Color"].default_value = (0.6, 0.6, 0.6, 1)
    if not wire:
        links.new(clay.outputs[0], out.inputs[0])
        return mat
    lines = nodes.new("ShaderNodeWireframe")
    lines.use_pixel_size = True
    lines.inputs[0].default_value = 1
    ink = nodes.new("ShaderNodeEmission")
    ink.inputs["Color"].default_value = (0.01, 0.02, 0.05, 1)
    mix = nodes.new("ShaderNodeMixShader")
    links.new(lines.outputs[0], mix.inputs[0])
    links.new(clay.outputs[0], mix.inputs[1])
    links.new(ink.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], out.inputs[0])
    return mat


def pixels(image):
    width, height = image.size
    data = np.empty(width * height * 4, np.float32)
    image.pixels.foreach_get(data)
    return data.reshape(height, width, 4)


def reference_tile(path, size):
    image = bpy.data.images.load(str(path.resolve()))
    image.scale(max(1, round(image.size[0] * size / image.size[1])), size)
    data = pixels(image)
    alpha = data[..., 3:]
    data[..., :3] = data[..., :3] * alpha + 0.8 * (1 - alpha)
    data[..., 3] = 1
    return data


def main():
    args = arguments()
    args.out.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(args.glb.resolve()))
    # The importer adds a stand-in mesh for bones. It isn't part of the model.
    for collection in bpy.data.collections:
        if collection.name.startswith("glTF_not_exported"):
            collection.hide_render = collection.hide_viewport = True
    clip, clips = pose(args.clip, args.frame)

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 2
    scene.cycles.transparent_max_bounces = 32
    scene.render.use_persistent_data = True
    scene.render.resolution_x = scene.render.resolution_y = args.size
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"
    scene.render.film_transparent = True  # every mode gets the same flat backdrop

    low, high = bounds()
    if args.target:
        x, y, z = args.target
        centre = Vector((x, -z, y))
    else:
        centre = Vector((low + high) / 2)
    size = float(np.linalg.norm(high - low))

    camera = bpy.data.objects.new("Review camera", bpy.data.cameras.new("Review camera"))
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = args.span or float(max(high - low)) * 1.08
    camera.data.clip_end = size * 8
    scene.collection.objects.link(camera)
    scene.camera = camera
    camera.rotation_mode = "QUATERNION"

    sun = bpy.data.objects.new("Side light", bpy.data.lights.new("Side light", "SUN"))
    sun.data.energy = 3
    sun.rotation_mode = "QUATERNION"
    scene.collection.objects.link(sun)
    # Lights stored in the file would tint the comparison.
    for thing in bpy.data.objects:
        if thing.type == "LIGHT" and thing != sun:
            thing.hide_render = True

    world = scene.world = bpy.data.worlds.new("Review")
    if bpy.app.version < (5, 0, 0):
        world.use_nodes = True
    world.node_tree.nodes.clear()
    background = world.node_tree.nodes.new("ShaderNodeBackground")
    output = world.node_tree.nodes.new("ShaderNodeOutputWorld")
    world.node_tree.links.new(background.outputs[0], output.inputs[0])
    background.inputs[0].default_value = (0.6, 0.6, 0.6, 1)

    layer = bpy.context.view_layer
    overrides = {"colour": None, "clay": material("Clay", False), "wire": material("Wire", True)}
    views = args.view or TURN
    columns = len(views) if len(views) <= 4 else math.ceil(len(views) / 2)
    reference = reference_tile(args.reference, args.size) if args.reference else None

    with tempfile.TemporaryDirectory() as folder:
        for mode in args.modes.split(","):
            layer.material_override = overrides[mode]
            sun.hide_render = mode == "colour"
            background.inputs[1].default_value = 1.6 if mode == "colour" else 0.25
            tiles = []
            for index, (yaw, elevation) in enumerate(views):
                a, e = math.radians(yaw), math.radians(elevation)
                away = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
                camera.location = centre + away * size * 3
                if abs(elevation) > 89.9:  # straight down or up: keep the front at the bottom or top
                    up = Vector((-math.sin(a), math.cos(a), 0)) * math.copysign(1, elevation)
                    right = up.cross(away)
                    camera.rotation_quaternion = Matrix((right, up, away)).transposed().to_quaternion()
                else:
                    camera.rotation_quaternion = away.to_track_quat("Z", "Y")
                # Light from the camera's upper left, so it grazes every view equally.
                turn = camera.rotation_quaternion
                sun.rotation_quaternion = (turn @ Vector((-1, 0.6, 0.45))).to_track_quat("Z", "Y")
                path = Path(folder) / f"{mode}-{index}.png"
                scene.render.filepath = str(path)
                bpy.ops.render.render(write_still=True)
                image = bpy.data.images.load(str(path))
                tile = pixels(image)
                alpha = tile[..., 3:]
                tile[..., :3] = tile[..., :3] * alpha + 0.8 * (1 - alpha)
                tile[..., 3] = 1
                tiles.append(tile)
                bpy.data.images.remove(image)
            blank = np.full_like(tiles[0], 0.8)
            blank[..., 3] = 1
            while len(tiles) % columns:
                tiles.append(blank)
            rows = [np.concatenate(tiles[i : i + columns], 1) for i in range(0, len(tiles), columns)]
            if reference is not None:
                pad = np.full_like(reference, 0.8)
                rows = [np.concatenate([reference if i == 0 else pad, r], 1) for i, r in enumerate(rows)]
            sheet = np.concatenate(rows[::-1], 0)  # Blender stores images bottom row first
            stem = "-".join(filter(None, (args.glb.stem, args.clip, args.name, mode)))
            result = bpy.data.images.new(stem, sheet.shape[1], sheet.shape[0])
            result.pixels.foreach_set(sheet.ravel())
            result.filepath_raw = str(args.out.resolve() / f"{stem}.png")
            result.file_format = "PNG"
            result.save()
            print("Saved", result.filepath_raw)

    # glTF axes, to compare with the measurements in the brief.
    width, depth, height = high - low
    print(f"Clip: {clip or 'none'} (file has: {', '.join(clips) or 'none'})")
    print(f"Size: {width:.3f} wide, {height:.3f} tall, {depth:.3f} deep")


main()
