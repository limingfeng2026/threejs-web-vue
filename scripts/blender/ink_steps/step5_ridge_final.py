"""第5步：主山定稿——干净高度渐变 + 山脊勾线 + 低幅笔触（不再有条纹）。"""
import math

import bpy

def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

import numpy as np
from mathutils import Vector, noise

RIDGE = [(102, 258), (132, 272), (162, 265), (192, 237), (222, 214), (252, 265),
         (282, 242), (312, 227), (342, 237), (372, 244), (402, 232), (432, 224),
         (462, 213), (492, 173), (522, 148), (552, 151), (582, 151), (612, 166),
         (642, 157), (672, 160), (702, 190), (732, 261), (762, 297), (792, 311),
         (822, 322), (852, 318), (882, 290)]

IMG_W, IMG_H = 2048, 1152
ORTHO = 172.0
PLANE_Y = 130.0
SINK = -6.0

C_PAPER = (0.968, 0.932, 0.872)
C_DARK = (0.185, 0.195, 0.165)
C_MID = (0.425, 0.455, 0.390)
C_LIGHT = (0.670, 0.665, 0.585)
C_GREEN = (0.395, 0.468, 0.390)


def px_to_wx(px):
    x = (px / IMG_W - 0.5) * ORTHO
    return -40.0 + (x + 40.0) * 1.30


def py_to_wz(py):
    z = (0.5 - py / IMG_H) * 99.68
    return -6.0 + (z + 6.0) * 1.28


def smoothstep(a, b, v):
    t = max(0.0, min(1.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


def nz(p, scale):
    return noise.noise(Vector((p[0] * scale, p[1] * scale, p[2] * scale)))


def mesh_from(name, verts, faces, colfn, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ca = me.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
    for i, co in enumerate(verts):
        c = colfn(Vector(co))
        ca.data[i].color = (s2l(c[0]), s2l(c[1]), s2l(c[2]), 1.0)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(bpy.data.materials["MAT_ink"])
    return ob


for ob in list(bpy.data.objects):
    if ob.name.startswith("SM_ridge"):
        bpy.data.objects.remove(ob, do_unlink=True)

sx = np.array([px_to_wx(p[0]) for p in RIDGE])
sy = np.array([py_to_wz(p[1]) for p in RIDGE])
sx = np.concatenate([[sx[0] - 5.0], sx, [sx[-1] + 12.0]])
sy = np.concatenate([[SINK - 1.0], sy, [SINK - 2.5]])

NT, NV = 220, 28
Y0, Y1 = PLANE_Y - 72.0, PLANE_Y + 26.0
xs = np.linspace(sx[0], sx[-1], NT)
top = np.interp(xs, sx, sy)

V, F = [], []
for j in range(NV + 1):
    v = j / NV
    prof = 0.26 + 0.74 * math.sin(math.pi * v) ** 0.60
    y = Y0 + (Y1 - Y0) * v
    for i in range(NT):
        V.append((float(xs[i]), y, SINK + (top[i] - SINK) * prof))
for j in range(NV):
    for i in range(NT - 1):
        a = j * NT + i
        F.append((a, a + 1, a + NT + 1, a + NT))

ZT = float(top.max())


def col(co):
    t = max(0.0, min(1.0, (co.z - SINK) / max(1.0, ZT - SINK)))

    if t < 0.30:
        k = smoothstep(0.0, 0.30, t)
        c = [C_PAPER[i] * (1 - k) + C_LIGHT[i] * k for i in range(3)]
    else:
        k = smoothstep(0.30, 1.0, t)
        c = [C_LIGHT[i] * (1 - k) + C_DARK[i] * k for i in range(3)]

    # 中墨带：山腰偏上的主体色
    gk = smoothstep(0.30, 0.72, t) * 0.34
    c = [c[i] * (1 - gk) + C_MID[i] * gk for i in range(3)]
    # 一点石绿
    green = smoothstep(0.35, 0.80, t) * 0.20
    c = [c[i] * (1 - green) + C_GREEN[i] * green for i in range(3)]

    # 山脊勾线：紧贴轮廓的一道重墨
    edge = smoothstep(0.90, 0.99, t) * (1.0 - smoothstep(0.99, 1.0, t))
    c = [c[i] * (1.0 - edge * 0.55) for i in range(3)]

    # 低幅笔触
    s = nz((co.x, co.z, 1.7), 0.035)
    c = [c[i] * (1.0 + s * 0.07) for i in range(3)]

    # 沿等高线的层叠山脊：多条平行于轮廓的暗带
    warp = nz((co.x, co.z * 3.0, 2.6), 0.045) * 0.10
    band = math.sin((t + warp) * 27.0)
    if band > 0.35:
        c = [c[i] * (1.0 - (band - 0.35) * 0.16) for i in range(3)]

    # 山腰树丛：竖向拉长的簇
    d = nz((co.x * 1.5, co.z * 0.42, 5.3), 0.075)
    if d > 0.14:
        w2 = min(0.55, (d - 0.14) * 1.5) * smoothstep(0.22, 0.55, t)
        c = [c[i] * (1 - w2) + C_DARK[i] * w2 for i in range(3)]

    return tuple(max(0.0, min(1.0, q)) for q in c)


mesh_from("SM_ridge_main_l", V, F, col)
print("STEP5_OK top=%.1f" % ZT)
