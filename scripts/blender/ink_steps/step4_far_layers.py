"""第4步：修主山笔触 + 加远山层叠（越远越淡），拉出纵深。"""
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


def py_to_wz(py, plane_y=PLANE_Y):
    # 不同纵深平面上，同样的屏幕高度对应不同世界 z
    return (0.5 - py / IMG_H) * 96.75 * 1.030 + (plane_y - PLANE_Y) * 0.242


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


def build(name, ridge_px, plane_y, depth, sink, ink_scale=1.0, res_u=200, res_v=24):
    sx = np.array([px_to_wx(p[0]) for p in ridge_px])
    sy = np.array([py_to_wz(p[1], plane_y) for p in ridge_px])
    sx = np.concatenate([[sx[0] - 4.0], sx, [sx[-1] + 3.0]])
    sy = np.concatenate([[sink], sy, [sink]])

    xs = np.linspace(sx[0], sx[-1], res_u)
    top = np.interp(xs, sx, sy)
    Y0, Y1 = plane_y - depth * 0.5, plane_y + depth * 0.5

    V, F = [], []
    for j in range(res_v + 1):
        v = j / res_v
        prof = math.sin(math.pi * v) ** 0.55
        y = Y0 + (Y1 - Y0) * v
        for i in range(res_u):
            V.append((float(xs[i]), y, sink + (top[i] - sink) * prof))
    for j in range(res_v):
        for i in range(res_u - 1):
            a = j * res_u + i
            F.append((a, a + 1, a + res_u + 1, a + res_u))

    zt = float(top.max())

    def col(co, zt=zt, sink=sink, ink_scale=ink_scale):
        t = max(0.0, min(1.0, (co.z - sink) / max(1.0, zt - sink)))
        if t < 0.16:
            k = smoothstep(0.0, 0.16, t)
            c = [C_PAPER[i] * (1 - k) + C_LIGHT[i] * k for i in range(3)]
        elif t < 0.46:
            k = smoothstep(0.16, 0.46, t)
            c = [C_LIGHT[i] * (1 - k) + C_MID[i] * k for i in range(3)]
        else:
            k = smoothstep(0.46, 0.96, t)
            c = [C_MID[i] * (1 - k) + C_DARK[i] * k for i in range(3)]
        gk = smoothstep(0.18, 0.55, t) * 0.30
        c = [c[i] * (1 - gk) + C_GREEN[i] * gk for i in range(3)]

        # 笔触：低频、柔和，避免规则竖条
        stroke = fbm((co.x * 0.42, co.z * 0.16, 3.7), 0.06, 2)
        c = [c[i] * (1.0 + stroke * 0.10 * ink_scale) for i in range(3)]

        dot = fbm((co.x * 0.85, co.z * 0.40, 6.9), 0.16, 3)
        if dot > 0.34:
            w2 = min(0.80, (dot - 0.34) * 1.5) * smoothstep(0.16, 0.34, t) * ink_scale
            c = [c[i] * (1 - w2) + C_DARK[i] * w2 for i in range(3)]

        ridge = smoothstep(0.78, 1.0, t)
        c = [c[i] * (1.0 - ridge * 0.16) for i in range(3)]
        # 越远越淡
        c = [c[i] * (1 - 0.0) for i in range(3)]
        return tuple(max(0.0, min(1.0, q)) for q in c)

    mesh_from(name, V, F, col)
    return zt


zt = build("SM_ridge_main_l", RIDGE, PLANE_Y, 40.0, SINK, 1.0, 210, 26)

# 远山层：轮廓整体压矮、后移、淡化（在屏幕高度上比主山更低）
FAR1 = [(x, int(y + (y - 200) * 0.10 + 62)) for (x, y) in RIDGE]
FAR1 = [(x * 1.06 - 60, y) for (x, y) in FAR1]
zt2 = build("SM_ridge_far_1", FAR1, 200.0, 34.0, -8.0, 0.55, 160, 18)

FAR2 = [(x, int(y + 108)) for (x, y) in RIDGE]
FAR2 = [(x * 1.18 - 120, y) for (x, y) in FAR2]
zt3 = build("SM_ridge_far_2", FAR2, 270.0, 30.0, -10.0, 0.28, 130, 14)

# 远山整体再洗淡（乘纸色）
for nm, mix in (("SM_ridge_far_1", 0.45), ("SM_ridge_far_2", 0.68)):
    ob = bpy.data.objects.get(nm)
    if not ob:
        continue
    ca = ob.data.color_attributes["Col"]
    for i in range(len(ca.data)):
        c = ca.data[i].color
        ca.data[i].color = (
            c[0] * (1 - mix) + C_PAPER[0] * mix,
            c[1] * (1 - mix) + C_PAPER[1] * mix,
            c[2] * (1 - mix) + C_PAPER[2] * mix,
            1.0,
        )

print("STEP4_OK main=%.1f far1=%.1f far2=%.1f" % (zt, zt2, zt3))
