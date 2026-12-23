"""第12步：把画面四周补齐——左右近景山丘、前景低岸、天边一轮落日。"""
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
C_NEAR = (0.360, 0.395, 0.345)
C_SOIL = (0.862, 0.822, 0.748)
C_SOIL_D = (0.700, 0.648, 0.560)
C_SUN = (0.895, 0.545, 0.360)
C_SUN_EDGE = (0.950, 0.745, 0.575)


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


for ob in list(bpy.data.objects):
    if ob.name.startswith(("SM_hill_near", "SM_bank_front", "SM_sun")):
        bpy.data.objects.remove(ob, do_unlink=True)


def ridge_profile(x0, x1, peaks, base=-6.0, n=100):
    xs = np.linspace(x0, x1, n)
    zs = []
    for x in xs:
        z = base
        for (cx, w, h) in peaks:
            z += h * math.exp(-((x - cx) / w) ** 2)
        zs.append(z)
    return list(zip([float(x) for x in xs], zs))


def layered(name, profile, plane_y, depth, wash, tone=C_MID, sink=-6.0, res_v=8):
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

    def col(co, zt=zt, wash=wash, tone=tone):
        t = max(0.0, min(1.0, (co.z - sink) / max(1.0, zt - sink)))
        k = smoothstep(0.08, 0.85, t)
        c = [C_PAPER[i] * (1 - k) + tone[i] * k for i in range(3)]
        c = [c[i] * (1 - wash) + C_AIR[i] * wash for i in range(3)]
        stroke = fbm((co.x * 0.3, co.z * 0.2, 3.7), 0.06, 2)
        return tuple(max(0.0, min(1.0, q * (1.0 + stroke * 0.06))) for q in c)

    mesh_from(name, V, F, col)


# 左近景山丘：压在主山之前，把画面左缘填住
layered("SM_hill_near_left",
        ridge_profile(-120.0, -46.0, [(-106, 22, 5), (-86, 18, 8), (-64, 18, 4)]),
        plane_y=50.0, depth=26.0, wash=0.10, tone=C_NEAR)

# 右侧保持留白江面，近景只靠远山和树丛，不在这里加矮丘


# 前景低岸：贴着画面下缘的一条土坡，接住近景
def build_front_bank():
    NX, NY = 74, 20
    X0, X1 = -230.0, 260.0
    Y0, Y1 = 16.0, 62.0
    rnd = random.Random(9.1)
    V, F = [], []
    for j in range(NY + 1):
        v = j / NY
        y = Y0 + (Y1 - Y0) * v
        for i in range(NX + 1):
            x = X0 + (X1 - X0) * i / NX
            h = 1.2 + 2.6 * v * v
            h += 1.1 * fbm((x * 0.02, y * 0.02, 0.5), 0.7, 2)
            h += 0.4 * rnd.uniform(-1, 1)
            V.append((x, y, h - 0.6))
    for j in range(NY):
        for i in range(NX):
            a = j * (NX + 1) + i
            F.append((a, a + 1, a + NX + 2, a + NX + 1))

    def col(co):
        t = max(0.0, min(1.0, (co.z + 0.6) / 3.6))
        c = [C_SOIL[i] * (1 - t) + C_SOIL_D[i] * t for i in range(3)]
        k = 0.96 + 0.06 * fbm((co.x * 0.05, co.y * 0.05, 8.2), 0.9, 2)
        return tuple(max(0.0, min(1.0, q * k)) for q in c)

    mesh_from("SM_bank_front", V, F, col)


# 前景低岸在正交平涂下会糊成一大块地砖，暂不生成


# 天边一轮落日：外圈光晕 + 实心日轮，压在最远山之后
def build_sun(cx, cy, cz, r):
    for tag, scale, tone, alpha in (("halo", 1.14, C_SUN_EDGE, 0.10),
                                    ("disc", 1.0, C_SUN, 0.95)):
        N = 64
        V = [(cx, cy + (0.4 if tag == "halo" else 0.0), cz)]
        for i in range(N):
            a = 2 * math.pi * i / N
            V.append((cx + math.cos(a) * r * scale,
                      cy + (0.4 if tag == "halo" else 0.0),
                      cz + math.sin(a) * r * scale))
        F = [(0, i + 1, (i + 1) % N + 1) for i in range(N)]

        def col(co, tone=tone, alpha=alpha, cx=cx, cz=cz, rr=r * scale):
            d = math.hypot(co.x - cx, co.z - cz) / max(0.001, rr)
            k = alpha * (1.0 - smoothstep(0.55, 1.0, d))
            return tuple(C_PAPER[i] * (1 - k) + tone[i] * k for i in range(3))

        mesh_from("SM_sun_%s" % tag, V, F, col, smooth=False)


build_sun(40.0, 226.0, 7.5, 8.6)

print("STEP12_OK")
