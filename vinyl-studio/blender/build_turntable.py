"""
Blender Cycles Asset & Bake Pipeline for Vinyl Studio.

Run with Blender CLI:
    blender --background --python vinyl-studio/blender/build_turntable.py

Or with standalone bpy (Python 3.11, bpy>=4.2):
    python3.11 vinyl-studio/blender/build_turntable.py

Outputs to public/vinyl-studio/:
    - turntable.glb        (precision-modelled turntable geometry)
    - bake_indirect.png    (Cycles multi-bounce indirect lighting map)
    - bake_ao.png          (Cycles ambient occlusion map)
"""

from pathlib import Path
import math
import bpy

OUT_DIR = Path("public/vinyl-studio").resolve()
OUT_DIR.mkdir(parents=True, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 64
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 4
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    return scene


def make_material(name, base_color, metallic=0.0, roughness=0.4, coat=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    return mat


def add_part(name, mat, x, z, y, w, d, h, bevel, sides=0):
    if sides:
        bpy.ops.mesh.primitive_cylinder_add(vertices=sides, radius=w / 2.0, depth=h)
    else:
        bpy.ops.mesh.primitive_cube_add(size=1.0)
        bpy.context.object.scale = (w, d, h)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)

    obj = bpy.context.object
    obj.name = name
    obj.location = (x, -z, y)
    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.use_smooth = True

    bev = obj.modifiers.new("Bevel", "BEVEL")
    bev.width = bevel
    bev.segments = 5 if sides < 256 else 3
    bev.harden_normals = True

    wn = obj.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
    wn.keep_sharp = True
    return obj


def add_disc(name, mat, x, z, y, radius, height, bevel, sides=160):
    return add_part(name, mat, x, z, y, radius * 2.0, radius * 2.0, height, bevel, sides)


def build_turntable():
    satin = make_material("satin_aluminum", (0.54, 0.54, 0.53), metallic=0.72, roughness=0.36)
    turned = make_material("turned_aluminum", (0.70, 0.70, 0.69), metallic=0.94, roughness=0.22)
    rubber = make_material("matte_rubber", (0.006, 0.006, 0.007), metallic=0.0, roughness=0.62)
    graphite = make_material("anodized_graphite", (0.018, 0.018, 0.020), metallic=0.08, roughness=0.36)
    vinyl = make_material("vinyl_pvc", (0.008, 0.008, 0.009), metallic=0.0, roughness=0.18, coat=0.55)
    porcelain = make_material("porcelain_dial", (0.86, 0.85, 0.82), metallic=0.05, roughness=0.30)
    signal = make_material("signal_orange", (0.96, 0.048, 0.004), metallic=0.0, roughness=0.28)

    # Plinth chassis & isolation base
    deck = add_part("deck", satin, 0.26, 0.0, -0.123, 4.06, 3.48, 0.246, 0.057)
    add_part("seal", rubber, 0.26, 0.0, -0.255, 4.012, 3.432, 0.025, 0.011)
    add_part("base", satin, 0.26, 0.0, -0.310, 4.00, 3.42, 0.095, 0.040)

    # Platter, slipmat & 12-inch vinyl record
    add_disc("mat", rubber, 0.0, 0.0, 0.040, 1.566, 0.078, 0.009, 512)
    add_disc("rim", turned, 0.0, 0.0, 0.111, 1.578, 0.095, 0.009, 512)
    add_disc("record", vinyl, 0.0, 0.0, 0.171, 1.545, 0.026, 0.005, 512)
    add_disc("spindle", turned, 0.0, 0.0, 0.205, 0.036, 0.075, 0.004, 64)

    # Tactile transport keys + indicator LEDs
    for i, x in enumerate([1.26, 1.63, 2.00]):
        add_part(f"socket{i}", rubber, x, 1.36, 0.004, 0.33, 0.33, 0.013, 0.005)
        add_part(f"key{i}", signal if i == 2 else graphite, x, 1.36, 0.048, 0.309, 0.309, 0.099, 0.021)
        if i:
            add_disc(f"led{i}", rubber, x - 0.117, 1.104, 0.002, 0.017, 0.006, 0.002, 48)

    # Volume / pitch rotary dial
    add_disc("well", rubber, 1.95, 0.54, 0.003, 0.208, 0.008, 0.003)
    add_disc("dial", porcelain, 1.95, 0.54, 0.045, 0.198, 0.084, 0.012)
    add_disc("grip", porcelain, 1.95, 0.54, 0.143, 0.110, 0.117, 0.011)
    add_disc("indicator", signal, 1.95, 0.468, 0.202, 0.012, 0.003, 0.001, 48)

    # Gimbal pedestal & tonearm rest
    add_disc("mount", rubber, 1.90, -1.0, 0.035, 0.245, 0.070, 0.012)
    add_disc("bearing", graphite, 1.90, -1.0, 0.145, 0.184, 0.155, 0.012)
    add_disc("trim", turned, 1.90, -1.0, 0.217, 0.168, 0.012, 0.004)
    add_disc("rest", rubber, 1.72, 0.0, 0.025, 0.078, 0.050, 0.007)
    add_disc("post", graphite, 1.72, 0.0, 0.183, 0.033, 0.285, 0.004, 64)
    add_part("cradle", rubber, 1.72, 0.0, 0.335, 0.132, 0.072, 0.032, 0.008)
    for idx, dx in enumerate([-0.052, 0.052]):
        add_part(f"clip{idx}", graphite, 1.72 + dx, 0.0, 0.369, 0.024, 0.067, 0.065, 0.009)

    # Moving tonearm assembly (grouped by arm_ prefix for runtime pivot)
    def add_shaft(name, mat, z, r, length, bevel):
        obj = add_disc(f"arm_{name}", mat, 1.90, z, 0.330, r, length, bevel, 80)
        obj.rotation_euler.x = math.pi / 2.0
        return obj

    add_shaft("tube", graphite, -0.155, 0.033, 2.44, 0.004)
    add_shaft("mass", graphite, -1.303, 0.128, 0.202, 0.012)
    add_shaft("band", turned, -1.360, 0.129, 0.012, 0.003)
    add_shaft("sleeve", rubber, 0.855, 0.044, 0.150, 0.005)
    add_shaft("collar", turned, 0.810, 0.045, 0.027, 0.003)
    add_part("arm_joint", graphite, 1.90, -1.0, 0.329, 0.269, 0.235, 0.215, 0.039)
    add_disc("arm_marker", signal, 1.90, -1.0, 0.437, 0.023, 0.003, 0.001, 48)
    add_part("arm_shell", graphite, 1.90, 0.968, 0.315, 0.145, 0.280, 0.066, 0.016)
    add_part("arm_cart", rubber, 1.90, 1.002, 0.258, 0.112, 0.180, 0.060, 0.009)
    add_part("arm_tip", signal, 1.90, 1.018, 0.220, 0.102, 0.143, 0.024, 0.004)
    add_disc("arm_stylus", turned, 1.90, 1.040, 0.197, 0.005, 0.024, 0.001, 32)
    add_part("arm_lift", graphite, 2.025, 0.952, 0.318, 0.150, 0.035, 0.027, 0.006)
    for i, x in enumerate([1.862, 1.938]):
        add_disc(f"arm_screw{i}", turned, x, 1.01, 0.349, 0.014, 0.006, 0.001, 40)
        add_part(f"arm_slot{i}", rubber, x, 1.01, 0.352, 0.022, 0.004, 0.002, 0.0005)

    return deck


def setup_interior_lighting(scene):
    # Subtle warm studio environment
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.14, 0.135, 0.128, 1.0)
    bg.inputs["Strength"].default_value = 0.7

    # Key softbox window
    bpy.ops.object.light_add(type="AREA", location=(-4.8, 1.2, 4.2))
    key = bpy.context.object
    key.data.shape = "RECTANGLE"
    key.data.size = 3.2
    key.data.size_y = 4.8
    key.data.energy = 680.0
    key.data.color = (1.0, 0.985, 0.96)
    key.rotation_euler = (math.radians(48), math.radians(-38), math.radians(-18))

    # Rim strip light
    bpy.ops.object.light_add(type="AREA", location=(4.2, 2.8, 2.4))
    rim = bpy.context.object
    rim.data.shape = "RECTANGLE"
    rim.data.size = 1.2
    rim.data.size_y = 5.0
    rim.data.energy = 260.0
    rim.data.color = (0.94, 0.96, 1.0)
    rim.rotation_euler = (math.radians(62), math.radians(45), math.radians(150))

    # Warm desk bounce surface
    plaster = make_material("desk_bounce", (0.72, 0.69, 0.65), metallic=0.0, roughness=0.82)
    bpy.ops.mesh.primitive_plane_add(size=18.0, location=(0.26, 0.0, -0.358))
    floor = bpy.context.object
    floor.name = "studio_floor"
    floor.data.materials.append(plaster)


def bake_top_down_passes(scene, deck):
    # Orthographic top-down camera aligned to the deck footprint for indirect & AO maps
    bpy.ops.object.camera_add(location=(0.26, 0.0, 4.0), rotation=(0.0, 0.0, 0.0))
    cam = bpy.context.object
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 4.06
    scene.camera = cam
    scene.render.resolution_x = 1024
    scene.render.resolution_y = 878
    scene.render.image_settings.file_format = "PNG"

    # Hide occluders from primary camera rays so Cycles bakes their shadows & bounce onto the deck
    for obj in bpy.data.objects:
        if obj.type == "MESH" and obj not in (deck, bpy.data.objects.get("studio_floor")):
            obj.visible_camera = False

    # 1. Indirect lighting / bounce pass
    scene.render.filepath = str(OUT_DIR / "bake_indirect.png")
    bpy.ops.render.render(write_still=True)

    # 2. Ambient Occlusion pass
    scene.view_layers[0].use_pass_ambient_occlusion = True
    scene.use_nodes = True
    tree = scene.node_tree
    tree.nodes.clear()
    rl = tree.nodes.new("CompositorNodeRLayers")
    comp = tree.nodes.new("CompositorNodeComposite")
    tree.links.new(rl.outputs["AO"], comp.inputs["Image"])
    scene.render.filepath = str(OUT_DIR / "bake_ao.png")
    bpy.ops.render.render(write_still=True)


def main():
    scene = reset_scene()
    deck = build_turntable()

    # Export optimized GLB before adding studio floor & lights
    bpy.ops.export_scene.gltf(
        filepath=str(OUT_DIR / "turntable.glb"),
        export_format="GLB",
        export_apply=True,
        export_texcoords=False,
        export_tangents=False,
    )

    setup_interior_lighting(scene)
    bake_top_down_passes(scene, deck)
    print(f"Exported Vinyl Studio assets to {OUT_DIR}")


if __name__ == "__main__":
    main()
