"""把 MAT_ink 改成自发光（Emission = 顶点色），让墨色不受光照影响。"""
import bpy

def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


m = bpy.data.materials.get("MAT_ink")
if m is None:
    m = bpy.data.materials.new("MAT_ink")

m.use_nodes = True
nt = m.node_tree
nt.nodes.clear()

out = nt.nodes.new("ShaderNodeOutputMaterial")
out.location = (400, 0)
emit = nt.nodes.new("ShaderNodeEmission")
emit.location = (120, 0)
emit.inputs["Strength"].default_value = 1.0
attr = nt.nodes.new("ShaderNodeAttribute")
attr.attribute_type = "GEOMETRY"
attr.attribute_name = "Col"
attr.location = (-140, 0)

nt.links.new(attr.outputs["Color"], emit.inputs["Color"])
nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])

# 世界背景直接给纸色，作为画面底色
world = bpy.context.scene.world
if world is None:
    world = bpy.data.worlds.new("World")
    bpy.context.scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
if bg:
    bg.inputs["Color"].default_value = (s2l(0.968), s2l(0.932), s2l(0.872), 1.0)
    bg.inputs["Strength"].default_value = 1.0

# 去掉直射太阳，避免任何硬阴影
for ob in list(bpy.data.objects):
    if ob.type == "LIGHT":
        bpy.data.objects.remove(ob, do_unlink=True)

sc = bpy.context.scene
sc.view_settings.view_transform = "Standard"
sc.view_settings.look = "None"
sc.view_settings.exposure = 0.0

print("MAT_EMISSION_OK")
