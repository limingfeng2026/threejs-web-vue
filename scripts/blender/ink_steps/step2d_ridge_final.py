"""第2步d：主山定稿——峰间留鞍部（max 混合）、山脊多峰、横向岩层纹理。"""
import math

import bpy

def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

from mathutils import Vector, noise


def fbm(p, freq, octaves=3):
    """真 Perlin 噪声（mathutils.noise），各向同性，不会产生方向性条纹"""
    z0 = p[2] if len(p) > 2 else 0.0
    v, amp, f = 0.0, 1.0, freq
    for _ in range(octaves):
        v += amp * noise.noise(Vector((p[0] * f, p[1] * f, z0 * f)))
        f *= 2.03
        amp *= 0.52
    return v * 1.45


def smoothstep(a, b, v):
    t = max(0.0, min(1.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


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


C_PAPER = (0.905, 0.875, 0.80)
C_INK = (0.155, 0.170, 0.155)

for ob in list(bpy.data.objects):
    if ob.name.startswith("SM_ridge"):
        bpy.data.objects.remove(ob, do_unlink=True)


def mountain(name, cx, cy, w, d, height, peaks, green, seed, res=96, sink=6.0, jag_amp=0.10):
    V, F = [], []
    for j in range(res + 1):
        for i in range(res + 1):
            u, v = i / res, j / res
            x = cx + (u - 0.5) * w
            y = cy + (v - 0.5) * d
            h = 0.0
            for (px, py, amp, sx, sy) in peaks:
                dx = (u - px) / sx
                dy = (v - py) / sy
                # 取最大值：峰与峰之间自然形成鞍部
                h = max(h, amp * math.exp(-(dx * dx + dy * dy)))
            edge = min(u, 1 - u, v, 1 - v)
            h *= min(1.0, edge * 3.4)
            jag = fbm((x * 0.40, y * 0.40, seed), 0.07, 3)
            h = max(0.0, h * (1.0 + jag * jag_amp) + jag * 0.02)
            V.append((x, y, h * height - sink))
    for j in range(res):
        for i in range(res):
            a = j * (res + 1) + i
            F.append((a, a + 1, a + res + 2, a + res + 1))

    zmax = height * 0.92

    def col(co, green=green, seed=seed, zmax=zmax):
        t = max(0.0, min(1.0, (co.z + sink_ref) / zmax))
        body = smoothstep(0.09, 0.40, t)
        c = [C_PAPER[k] * (1 - body) + green[k] * body for k in range(3)]
        # 横向岩层：沿高度做细密明暗，模拟皴线
        layer = math.sin(co.z * 0.85 + fbm((co.x, co.y, seed + 5), 0.05, 2) * 2.4)
        c = [c[k] * (1.0 - 0.055 * layer) for k in range(3)]
        # 山脊压深
        ridge = smoothstep(0.58, 1.0, t)
        c = [c[k] * (1.0 - ridge * 0.26) for k in range(3)]
        # 墨点树丛
        dot = fbm((co.x * 2.0, co.y * 2.0, seed + 7), 0.42, 3)
        if dot > 0.38:
            w2 = min(0.92, (dot - 0.38) * 2.3) * smoothstep(0.14, 0.34, t)
            c = [c[k] * (1 - w2) + C_INK[k] * w2 for k in range(3)]
        return tuple(max(0.0, min(1.0, q)) for q in c)

    sink_ref = sink
    return mesh_from(name, V, F, col)


MAIN_GREEN = (0.455, 0.552, 0.462)
mountain(
    "SM_ridge_main_l", -38.0, 130.0, 76.0, 44.0, 34.0,
    [(0.395, 0.48, 1.00, 0.105, 0.40),
     (0.545, 0.50, 0.930, 0.100, 0.38),
     (0.245, 0.52, 0.600, 0.090, 0.34),
     (0.700, 0.54, 0.540, 0.085, 0.30),
     (0.855, 0.58, 0.310, 0.075, 0.24)],
    MAIN_GREEN, seed=3.0, res=110, jag_amp=0.09,
)

mountain(
    "SM_ridge_edge", -104.0, 116.0, 60.0, 42.0, 30.0,
    [(0.560, 0.50, 1.00, 0.20, 0.38),
     (0.810, 0.55, 0.540, 0.12, 0.28),
     (0.330, 0.48, 0.480, 0.11, 0.30)],
    (0.400, 0.498, 0.418), seed=11.0, res=70, jag_amp=0.10,
)

print("STEP2D_OK")
