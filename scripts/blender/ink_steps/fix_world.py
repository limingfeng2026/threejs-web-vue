"""修复世界纸色，并打印当前世界节点，确认是否生效。"""
import bpy

def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

w = bpy.context.scene.world
print("WORLD_OBJ", w.name if w else None)
w.use_nodes = True
nt = w.node_tree
print("NODES", [(n.name, n.bl_idname) for n in nt.nodes])
bg = None
for n in nt.nodes:
    if n.bl_idname == "ShaderNodeBackground":
        bg = n
if bg is None:
    bg = nt.nodes.new("ShaderNodeBackground")
    out = [n for n in nt.nodes if n.bl_idname == "ShaderNodeOutputWorld"][0]
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
bg.inputs["Color"].default_value = (s2l(0.968), s2l(0.932), s2l(0.872), 1.0)
bg.inputs["Strength"].default_value = 1.0

sc = bpy.context.scene
sc.view_settings.view_transform = "Standard"
sc.view_settings.exposure = 0.0
sc.render.film_transparent = False
print("BG", [round(v, 4) for v in bg.inputs["Color"].default_value[:3]])
