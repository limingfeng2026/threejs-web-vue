"""灰阶探针：把背板设成三档灰，各渲一张，直接读回像素，定位色彩衰减。"""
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

bd = bpy.data.objects["SM_backdrop"]
ca = bd.data.color_attributes["Col"]

for target in (0.5, 0.9, 1.0):
    lin = s2l(target)
    for i in range(len(ca.data)):
        ca.data[i].color = (lin, lin, lin, 1.0)
    sc.render.filepath = r"C:\Users\yx-user\AppData\Local\Temp\ink\probe_%d.png" % int(target * 100)
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(sc.render.filepath)
    px = np.array(img.pixels[:]).reshape(img.size[1], img.size[0], 4)
    c = px[200, 1700][:3]
    print("TARGET", target, "IN_LINEAR", round(lin, 4), "OUT_LINEAR", [round(v, 4) for v in c],
          "OUT_SRGB", [round(l2s(v), 4) for v in c])
    bpy.data.images.remove(img)
