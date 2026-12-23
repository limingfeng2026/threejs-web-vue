"""第4步b：远山层叠——俯角下"更远=更高"，所以靠测深靠颜色变淡，几何只略后移。"""
import math

import bpy

def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

import numpy as np
from mathutils import Vector, noise

IMG_W, IMG_H = 2048, 1152
ORTHO = 172.0

C_PAPER = (0.968, 0.932, 0.872)
C_DARK = (0.190, 0.198, 0.170)
C_MID = (0.430, 0.458, 0.395)
C_LIGHT = (0.665, 0.660, 0.580)
C_GREEN = (0.400, 0.470, 0.395)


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
    if ob.name.startswith("SM_ridge_far"):
        bpy.data.objects.remove(ob, do_unlink=True)


def layered(name, profile, plane_y, depth, sink, wash, res_u=150, res_v=16):
    """profile: [(x, z)] 世界坐标轮廓"""
    sx = np.array([p[0] for p in profile], dtype=np.float64)
    sz = np.array([p[1] for p in profile], dtype=np.float64)
    sx = np.linspace(sx[0], sx[-1], res_u)
    sz = np.interp(sx, [p[0] for p in profile], [p[1] for p in profile])
    Y0, Y1 = plane_y - depth * 0.5, plane_y + depth * 0.5

    V, F = [], []
    for j in range(res_v + 1):
        v = j / res_v
        prof = math.sin(math.pi * v) ** 0.50
        y = Y0 + (Y1 - Y0) * v
        for i in range(res_u):
            V.append((float(sx[i]), y, sink + (sz[i] - sink) * prof))
    for j in range(res_v):
        for i in range(res_u - 1):
            a = j * res_u + i
            F.append((a, a + 1, a + res_u + 1, a + res_u))

    zt = float(sz.max())
    zlo = float(sz.min())

    def col(co, zt=zt, zlo=zlo, wash=wash):
        t = max(0.0, min(1.0, (co.z - sink) / max(1.0, zt - sink)))
        k = smoothstep(0.05, 0.75, t)
        c = [C_PAPER[i] * (1 - k) + C_MID[i] * k for i in range(3)]
        c = [c[i] * (1 - wash) + C_PAPER[i] * wash for i in range(3)]
        stroke = fbm((co.x * 0.30, co.z * 0.20, 2.1), 0.05, 2)
        c = [c[i] * (1.0 + stroke * 0.05) for i in range(3)]
        return tuple(max(0.0, min(1.0, q)) for q in c)

    mesh_from(name, V, F, col)


# 远山一：主山右侧的淡山（低矮、连绵）
layered("SM_ridge_far_1", [
    (-34, -6), (-26, 3), (-18, 8), (-10, 6), (-2, 10), (6, 8), (14, 13),
    (22, 11), (30, 16), (40, 13), (50, 10), (58, -6),
], plane_y=162.0, depth=30.0, sink=-6.0, wash=0.42, res_u=170, res_v=14)

# 远山二：更淡更高一点，露出山脊
layered("SM_ridge_far_2", [
    (18, -8), (28, 4), (38, 12), (48, 10), (58, 17), (68, 14), (78, 21),
    (88, 18), (100, 14), (112, -8),
], plane_y=196.0, depth=26.0, sink=-8.0, wash=0.66, res_u=160, res_v=12)

# 更远的一抹：几乎化入纸色
layered("SM_ridge_far_3", [
    (46, -8), (60, 2), (74, 9), (88, 7), (102, 14), (116, 11), (132, 16),
    (148, 12), (164, -8),
], plane_y=236.0, depth=22.0, sink=-9.0, wash=0.80, res_u=150, res_v=10)

print("STEP4B_OK")
