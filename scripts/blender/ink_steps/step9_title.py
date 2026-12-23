"""第9步：右上题款「秋江小景」竖排与朱红印章。"""
import os

import bpy

def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


for ob in list(bpy.data.objects):
    if ob.name.startswith(("SM_text", "SM_seal")):
        bpy.data.objects.remove(ob, do_unlink=True)

FONT_CANDIDATES = [
    r"C:\Windows\Fonts\simkai.ttf",
    r"C:\Windows\Fonts\STKAITI.TTF",
    r"C:\Windows\Fonts\simsun.ttc",
    r"C:\Windows\Fonts\msyh.ttc",
]
font = None
for fp in FONT_CANDIDATES:
    if os.path.exists(fp):
        try:
            font = bpy.data.fonts.load(fp)
            print("FONT", fp)
            break
        except Exception as exc:
            print("FONT_FAIL", fp, exc)

C_TITLE = (0.130, 0.120, 0.105)
C_SEAL = (0.640, 0.180, 0.150)

Y_PAPER = -120.0  # 题款贴在近处纸面


def add_char(ch, x, z, size):
    cu = bpy.data.curves.new(type="FONT", name="SM_text_c")
    cu.body = ch
    if font:
        cu.font = font
    cu.size = size
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    ob = bpy.data.objects.new("SM_text_" + ch, cu)
    bpy.context.collection.objects.link(ob)
    ob.location = (x, Y_PAPER, z)
    ob.rotation_euler = (1.5708, 0, 0)  # 正对相机
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.convert(target="MESH")
    ob = bpy.context.view_layer.objects.active
    ob.select_set(False)

    me = ob.data
    ca = me.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
    for i in range(len(me.vertices)):
        ca.data[i].color = (s2l(C_TITLE[0]), s2l(C_TITLE[1]), s2l(C_TITLE[2]), 1.0)
    if not me.materials:
        me.materials.append(bpy.data.materials["MAT_ink"])
    ob.name = "SM_text_" + ch
    return ob


TITLE = "秋江小景"
TX, TZ0, TSIZE, TGAP = 66.0, 90.0, 6.6, 7.4
for i, ch in enumerate(TITLE):
    add_char(ch, TX, TZ0 - i * TGAP, TSIZE)

# 印章：朱红方块
SZ = 5.4
sx, sz = TX - 0.2, TZ0 - len(TITLE) * TGAP - 3.5
V = [(sx - SZ / 2, Y_PAPER, sz - SZ / 2), (sx + SZ / 2, Y_PAPER, sz - SZ / 2),
     (sx + SZ / 2, Y_PAPER, sz + SZ / 2), (sx - SZ / 2, Y_PAPER, sz + SZ / 2)]
me = bpy.data.meshes.new("SM_seal")
me.from_pydata(V, [], [(0, 1, 2, 3)])
me.update()
ca = me.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
for i in range(4):
    ca.data[i].color = (s2l(C_SEAL[0]), s2l(C_SEAL[1]), s2l(C_SEAL[2]), 1.0)
ob = bpy.data.objects.new("SM_seal", me)
bpy.context.collection.objects.link(ob)
ob.data.materials.append(bpy.data.materials["MAT_ink"])

print("STEP9_OK")
