"""第11步：把远景撑开——更远的山丘三层、左侧远景低丘、山脚小片树林。"""
import math
import random

import bpy
import numpy as np
from mathutils import Vector, noise


def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


C_PAPER = (0.968, 0.932, 0.872)
C_AIR = (0.905, 0.908, 0.892)
C_MID = (0.430, 0.458, 0.395)
C_DARK = (0.300, 0.330, 0.285)
SINK = -6.0


def smoothstep(a, b, v):
    t = max(0.0, min(1.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


def fbm(p, freq, octaves=2):
    v, amp, f = 0.0, 1.0, freq
    for _ in range(octaves):
        v += amp * noise.noise(Vector((p[0] * f, p[1] * f, p[2] * f)))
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


# 清掉本步会重建的对象，反复调参时不叠加
for ob in list(bpy.data.objects):
    if ob.name.startswith(("SM_ridge_far4", "SM_ridge_far5", "SM_ridge_far6",
                           "SM_hill_left", "SM_grove")):
        bpy.data.objects.remove(ob, do_unlink=True)


def ridge_profile(x0, x1, peaks, base=-6.0, n=110):
    xs = np.linspace(x0, x1, n)
    zs = []
    for x in xs:
        z = base
        for (cx, w, h) in peaks:
            z += h * math.exp(-((x - cx) / w) ** 2)
        zs.append(z)
    return list(zip([float(x) for x in xs], zs))


def layered(name, profile, plane_y, depth, wash, sink=SINK, res_v=8):
    sx = np.array([p[0] for p in profile])
    sz = np.array([p[1] for p in profile])
    Y0, Y1 = plane_y - depth * 0.5, plane_y + depth * 0.5
    V, F = [], []
    for j in range(res_v + 1):
        v = j / res_v
        prof = math.sin(math.pi * v) ** 0.42
        y = Y0 + (Y1 - Y0) * v
        for i in range(len(sx)):
            V.append((float(sx[i]), y, sink + (sz[i] - sink) * prof))
    for j in range(res_v):
        for i in range(len(sx) - 1):
            a = j * len(sx) + i
            F.append((a, a + 1, a + len(sx) + 1, a + len(sx)))

    zt = float(sz.max())

    def col(co, zt=zt, wash=wash):
        t = max(0.0, min(1.0, (co.z - sink) / max(1.0, zt - sink)))
        k = smoothstep(0.10, 0.82, t)
        c = [C_PAPER[i] * (1 - k) + C_MID[i] * k for i in range(3)]
        # 远处靠空气色而不是纸色，避免整层泛黄
        c = [c[i] * (1 - wash) + C_AIR[i] * wash for i in range(3)]
        stroke = fbm((co.x * 0.28, co.z * 0.18, 2.1), 0.05, 2)
        return tuple(max(0.0, min(1.0, q * (1.0 + stroke * 0.05))) for q in c)

    mesh_from(name, V, F, col)


# 更远的三层：横向从 -150 铺到 210，矮而平缓，越远越淡
layered("SM_ridge_far4",
        ridge_profile(-150.0, 40.0, [(-110, 36, 8), (-62, 28, 11), (-18, 24, 7)],
                      base=-7.0),
        plane_y=200.0, depth=10.0, wash=0.58)
layered("SM_ridge_far5",
        ridge_profile(20.0, 210.0, [(62, 32, 9), (118, 28, 12), (168, 30, 7)],
                      base=-7.0),
        plane_y=214.0, depth=9.0, wash=0.70)
layered("SM_ridge_far6",
        ridge_profile(-120.0, 220.0, [(-70, 42, 7), (10, 38, 9),
                                      (96, 42, 11), (176, 38, 7)],
                      base=-8.0),
        plane_y=230.0, depth=8.0, wash=0.80)

# 左侧中景低丘：给主山一个身后的依靠，避免左边只剩一片空白
layered("SM_hill_left",
        ridge_profile(-160.0, -30.0, [(-124, 28, 8), (-88, 24, 11), (-52, 22, 7)],
                      base=-6.0),
        plane_y=176.0, depth=22.0, wash=0.42)

# 主山后方再压一层淡影，增加纵深
layered("SM_ridge_far4b",
        ridge_profile(-60.0, 90.0, [(-20, 22, 8), (24, 20, 10), (66, 22, 6)],
                      base=-6.0),
        plane_y=190.0, depth=12.0, wash=0.50)


def grove(name, cx, cy, cz, width, height, count, seed, tone, alpha=0.62):
    """远处小树林：三五个小簇，簇内尖顶竖三角，顶浓脚淡。"""
    rnd = random.Random(seed)
    clusters = [(rnd.uniform(-0.85, 0.85), rnd.uniform(0.62, 1.0))
                for _ in range(rnd.randint(3, 5))]
    V, F, cols = [], [], []
    for _ in range(count):
        cu, cf = clusters[rnd.randrange(len(clusters))]
        u = max(-1.0, min(1.0, cu + rnd.gauss(0, 0.16)))
        bx = cx + u * width
        fade = (1.0 - abs(u) * 0.42) * cf
        bh = height * rnd.uniform(0.42, 1.05) * fade
        bw = width * rnd.uniform(0.052, 0.100)
        bz = cz + rnd.uniform(-height * 0.10, height * 0.14)
        y = cy + rnd.uniform(-2.4, 2.4)
        # 每棵树叠两三层，方肩圆顶，像国画的点叶团
        for layer in range(rnd.randint(2, 3)):
            k_scale = 1.0 - layer * 0.30
            lw = bw * k_scale
            lh = bh * k_scale
            lz = bz + lh * layer * 0.38
            i0 = len(V)
            V += [(bx - lw, y, lz), (bx + lw, y, lz),
                  (bx + lw * 0.42, y, lz + lh), (bx - lw * 0.42, y, lz + lh)]
            F.append((i0, i0 + 1, i0 + 2, i0 + 3))
            for k in range(4):
                t = (0.30, 0.30, 1.0, 1.0)[k] * alpha * (0.82 if layer else 1.0)
                c = [C_PAPER[i] * (1 - t) + tone[i] * t for i in range(3)]
                cols.append(c)
    me = bpy.data.meshes.new(name)
    me.from_pydata(V, [], F)
    me.update()
    ca = me.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
    for i in range(len(V)):
        c = cols[i]
        ca.data[i].color = (s2l(c[0]), s2l(c[1]), s2l(c[2]), 1.0)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(bpy.data.materials["MAT_ink"])
    return ob


# 山脚零散树林：远树只是点叶，小而密，越远越淡
grove("SM_grove_1", 78.0, 148.0, -2.0, 26.0, 5.0, 60, 3.1, C_DARK, 0.50)
grove("SM_grove_2", 34.0, 143.0, -1.0, 20.0, 4.2, 44, 5.7, C_DARK, 0.58)
grove("SM_grove_3", 124.0, 156.0, -2.0, 28.0, 5.5, 52, 8.3, C_DARK, 0.36)
grove("SM_grove_4", -96.0, 160.0, -1.0, 24.0, 4.6, 44, 11.9, C_DARK, 0.42)
grove("SM_grove_5", -48.0, 150.0, -2.0, 18.0, 3.8, 34, 14.2, C_DARK, 0.54)
grove("SM_grove_6", 176.0, 205.0, -3.0, 26.0, 4.2, 34, 17.6, C_DARK, 0.24)
grove("SM_grove_7", -130.0, 172.0, -2.0, 22.0, 4.2, 32, 21.3, C_DARK, 0.28)

print("STEP11_OK")
