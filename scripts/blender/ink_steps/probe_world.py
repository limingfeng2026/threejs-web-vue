"""定位背景：暂时隐藏水面与背板，把世界设成纯红，看画面上部是否变红。"""
import bpy
import numpy as np

def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

def l2s(v):
    return v * 12.92 if v <= 0.0031308 else 1.055 * (v ** (1 / 2.4)) - 0.055

sc = bpy.context.scene
for s in bpy.data.scenes:
    s.view_settings.view_transform = "Standard"
    s.view_settings.look = "None"
    s.view_settings.exposure = 0.0

for n in ("SM_water", "SM_backdrop"):
    ob = bpy.data.objects.get(n)
    if ob:
        ob.hide_render = True

w = sc.world
bg = [n for n in w.node_tree.nodes if n.bl_idname == "ShaderNodeBackground"][0]
bg.inputs["Color"].default_value = (1.0, 0.0, 0.0, 1.0)
bg.inputs["Strength"].default_value = 1.0

sc.render.filepath = r"C:\Users\yx-user\AppData\Local\Temp\ink\probe_world.png"
bpy.ops.render.render(write_still=True)
img = bpy.data.images.load(sc.render.filepath)
px = np.array(img.pixels[:]).reshape(img.size[1], img.size[0], 4)
print("TOP_LEFT_LINEAR", [round(v, 3) for v in px[-100, 100][:3]])
print("TOP_RIGHT_LINEAR", [round(v, 3) for v in px[-100, 1800][:3]])
print("TOP_RIGHT_SRGB", [round(l2s(v), 3) for v in px[-100, 1800][:3]])
bpy.data.images.remove(img)
