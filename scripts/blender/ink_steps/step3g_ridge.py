"""第3步g：主山定稿——几何干净（无垂帘纹），笔触全部落在顶点色里。"""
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
C_DARK = (0.190, 0.198, 0.170)
C_MID = (0.430, 0.458, 0.395)
C_LIGHT = (0.665, 0.660, 0.580)
C_GREEN = (0.400, 0.470, 0.395)


def px_to_wx(px):
    return (px / IMG_W - 0.5) * ORTHO


def py_to_wz(py):
    return (0.5 - py / IMG_H) * 99.68


def smoothstep(a, b, v):
    t = max(0.0, min(1.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


def fbm(p, freq, octaves=3):
    """真 Perlin 噪声（mathutils.noise），各向同性，不会产生方向性条纹"""
    z0 = p[2] if len(p) > 2 else 0.0
    v, amp, f = 0.0, 1.0, freq
    for _ in range(octaves):
        v += amp * noise.noise(Vector((p[0] * f, p[1] * f, z0 * f)))
        f *= 2.03
        amp *= 0.52
    return v * 1.45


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
sx = np.concatenate([[sx[0] - 4.0], sx, [sx[-1] + 3.0]])
sy = np.concatenate([[SINK], sy, [SINK]])

NT, NV = 200, 26
Y0, Y1 = PLANE_Y - 20.0, PLANE_Y + 20.0
xs_lin = np.linspace(sx[0], sx[-1], NT)
top = np.interp(xs_lin, sx, sy)

V, F = [], []
for j in range(NV + 1):
    v = j / NV
    prof = math.sin(math.pi * v) ** 0.55
    y = Y0 + (Y1 - Y0) * v
    for i in range(NT):
        V.append((float(xs_lin[i]), y, SINK + (top[i] - SINK) * prof))

for j in range(NV):
    for i in range(NT - 1):
        a = j * NT + i
        F.append((a, a + 1, a + NT + 1, a + NT))

ZT = float(top.max())


def col(co):
    t = max(0.0, min(1.0, (co.z - SINK) / max(1.0, ZT - SINK)))
    # 底：纸色→浅灰；中：中墨偏绿；顶：焦墨
    if t < 0.16:
        k = smoothstep(0.0, 0.16, t)
        c = [C_PAPER[i] * (1 - k) + C_LIGHT[i] * k for i in range(3)]
    elif t < 0.46:
        k = smoothstep(0.16, 0.46, t)
        c = [C_LIGHT[i] * (1 - k) + C_MID[i] * k for i in range(3)]
    else:
        k = smoothstep(0.46, 0.96, t)
        c = [C_MID[i] * (1 - k) + C_DARK[i] * k for i in range(3)]
    # 极少量石绿，压在整个山腰
    gk = smoothstep(0.18, 0.55, t) * 0.30
    c = [c[i] * (1 - gk) + C_GREEN[i] * gk for i in range(3)]

    # 纵向笔触：只随 x 与 z 变化，形成披麻皴的竖向拉丝
    stroke = fbm((co.x * 1.15, co.z * 0.30, 3.7), 0.15, 3)
    c = [c[i] * (1.0 + stroke * 0.16) for i in range(3)]

    # 山腰树丛墨点：竖向拉长的小簇
    dot = fbm((co.x * 1.30, co.z * 0.55, 6.9), 0.30, 3)
    if dot > 0.30:
        w2 = min(0.85, (dot - 0.30) * 1.7) * smoothstep(0.16, 0.34, t)
        c = [c[i] * (1 - w2) + C_DARK[i] * w2 for i in range(3)]

    # 山脊再压一道
    ridge = smoothstep(0.80, 1.0, t)
    c = [c[i] * (1.0 - ridge * 0.18) for i in range(3)]

    return tuple(max(0.0, min(1.0, q)) for q in c)


mesh_from("SM_ridge_main_l", V, F, col)
print("STEP3G_OK top=%.1f x=[%.1f, %.1f]" % (ZT, float(sx[0]), float(sx[-1])))
