"""第4步c：远山层叠——薄片 + 平滑山脊 + 越远越淡，只露出山脊被主山压住。"""
import math

import bpy

def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

import numpy as np
from mathutils import Vector, noise

ORTHO = 172.0
C_PAPER = (0.968, 0.932, 0.872)
C_MID = (0.430, 0.458, 0.395)
SINK = -6.0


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


def ridge_profile(x0, x1, peaks, base=-6.0, n=90):
    xs = np.linspace(x0, x1, n)
    zs = []
    for x in xs:
        z = base
        for (cx, w, h) in peaks:
            z += h * math.exp(-((x - cx) / w) ** 2)
        zs.append(z)
    return list(zip([float(x) for x in xs], zs))


def layered(name, profile, plane_y, depth, wash, sink=SINK, res_v=10):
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
        k = smoothstep(0.10, 0.80, t)
        c = [C_PAPER[i] * (1 - k) + C_MID[i] * k for i in range(3)]
        c = [c[i] * (1 - wash) + C_PAPER[i] * wash for i in range(3)]
        stroke = fbm((co.x * 0.28, co.z * 0.18, 2.1), 0.05, 2)
        c = [c[i] * (1.0 + stroke * 0.05) for i in range(3)]
        return tuple(max(0.0, min(1.0, q)) for q in c)

    mesh_from(name, V, F, col)


# 三层远山，从右向左铺开，越远越淡
layered(
    "SM_ridge_far_1",
    ridge_profile(-14.0, 66.0, [(-2, 16, 11), (22, 14, 14), (44, 18, 9), (58, 12, 5)]),
    plane_y=152.0, depth=9.0, wash=0.38,
)
layered(
    "SM_ridge_far_2",
    ridge_profile(10.0, 96.0, [(26, 18, 13), (52, 16, 16), (78, 20, 10)]),
    plane_y=166.0, depth=8.0, wash=0.55,
)
layered(
    "SM_ridge_far_3",
    ridge_profile(30.0, 130.0, [(48, 22, 14), (78, 18, 17), (110, 24, 11)]),
    plane_y=182.0, depth=7.0, wash=0.70,
)

# 主山右侧的中景山（有体积、偏青绿）
layered(
    "SM_ridge_right",
    ridge_profile(60.0, 130.0, [(80, 13, 20), (100, 15, 24), (118, 12, 15)]),
    plane_y=136.0, depth=26.0, wash=0.16,
)

print("STEP4C_OK")
