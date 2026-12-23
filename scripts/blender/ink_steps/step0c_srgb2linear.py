"""第0步c：把所有顶点色与世界背景从 sRGB 值转换为 Linear，避免整体发白。"""
import bpy

def s2l(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

n = 0
for ob in bpy.data.objects:
    if not ob.name.startswith("SM_"):
        continue
    for ca in ob.data.color_attributes:
        for d in ca.data:
            c = d.color
            d.color = (s2l(c[0]), s2l(c[1]), s2l(c[2]), 1.0)
    n += 1

w = bpy.context.scene.world
if w and w.use_nodes:
    bg = w.node_tree.nodes.get("Background")
    if bg:
        c = bg.inputs[0].default_value
        bg.inputs[0].default_value = (s2l(c[0]), s2l(c[1]), s2l(c[2]), 1.0)
        print("WORLD", [round(v, 4) for v in bg.inputs[0].default_value[:3]])

print("STEP0C_OK converted", n)
