"""第2步b：重建主山——多峰连成锯齿山脊、山体厚实、山脚隐入雾；并加水面。
"""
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
C_INK = (0.16, 0.175, 0.16)
C_WATER = (0.878, 0.862, 0.818)

for ob in list(bpy.data.objects):
    if ob.name.startswith(("SM_ridge", "SM_water")):
        bpy.data.objects.remove(ob, do_unlink=True)


def mountain(name, cx, cy, w, d, height, peaks, green, seed, res=90, sink=7.0):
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
                h += amp * math.exp(-(dx * dx + dy * dy))
            edge = min(u, 1 - u, v, 1 - v)
            h *= min(1.0, edge * 3.2)
            # 山脊锯齿：沿横向的多频起伏，做出层叠峰头
            jag = fbm((x * 0.42, y * 0.42, seed), 0.075, 3)
            h = max(0.0, h * (1.0 + jag * 0.22) + jag * 0.035)
            V.append((x, y, h * height - sink))
    for j in range(res):
        for i in range(res):
            a = j * (res + 1) + i
            F.append((a, a + 1, a + res + 2, a + res + 1))

    zmax = height * 0.95

    def col(co, green=green, seed=seed, zmax=zmax):
        t = max(0.0, min(1.0, (co.z + 7.0) / zmax))
        body = smoothstep(0.10, 0.38, t)
        c = [C_PAPER[k] * (1 - body) + green[k] * body for k in range(3)]
        # 山脊与背光面压深
        ridge = smoothstep(0.55, 1.0, t)
        dark = 1.0 - ridge * 0.30 - max(0.0, fbm((co.x, co.y, seed + 3), 0.08, 2)) * 0.14
        c = [c[k] * dark for k in range(3)]
        # 墨点：山间树丛 / 皴笔
        dot = fbm((co.x * 2.2, co.y * 2.2, seed + 7), 0.45, 3)
        if dot > 0.40:
            w2 = min(0.9, (dot - 0.40) * 2.4) * smoothstep(0.10, 0.30, t)
            c = [c[k] * (1 - w2) + C_INK[k] * w2 for k in range(3)]
        return tuple(max(0.0, min(1.0, q)) for q in c)

    return mesh_from(name, V, F, col)


MAIN_GREEN = (0.465, 0.560, 0.470)
# 主山：六峰连脊，主峰偏左
mountain(
    "SM_ridge_main_l", -38.0, 130.0, 74.0, 42.0, 40.0,
    [(0.44, 0.50, 1.00, 0.255, 0.42),
     (0.20, 0.50, 0.60, 0.150, 0.32),
     (0.68, 0.52, 0.52, 0.140, 0.30),
     (0.84, 0.55, 0.30, 0.100, 0.24)],
    MAIN_GREEN, seed=3.0, res=96,
)

# 左框边被裁切的近山
mountain(
    "SM_ridge_edge", -106.0, 116.0, 58.0, 40.0, 34.0,
    [(0.56, 0.50, 1.00, 0.22, 0.38),
     (0.80, 0.54, 0.56, 0.12, 0.28)],
    (0.415, 0.510, 0.430), seed=11.0, res=64,
)

# 水面：网格细分，远端渐隐入纸色，避免出现水平硬边
NY, NX = 24, 2
WX = 400.0
Y0, Y1 = -60.0, 150.0
VW, FW = [], []
for j in range(NY + 1):
    yy = Y0 + (Y1 - Y0) * j / NY
    for i in range(NX + 1):
        VW.append((-WX + 2 * WX * i / NX, yy, -0.05))
for j in range(NY):
    for i in range(NX):
        a = j * (NX + 1) + i
        FW.append((a, a + 1, a + NX + 2, a + NX + 1))
me = bpy.data.meshes.new("SM_water")
me.from_pydata(VW, [], FW)
me.update()
ca = me.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
C_WATER_NEAR = (0.905, 0.898, 0.872)
for i, co in enumerate(VW):
    t = max(0.0, min(1.0, (co[1] - Y0) / (Y1 - Y0)))
    t = t * t
    c = [C_WATER_NEAR[k] * (1 - t) + C_PAPER[k] * t for k in range(3)]
    ca.data[i].color = (s2l(c[0]), s2l(c[1]), s2l(c[2]), 1.0)
ob = bpy.data.objects.new("SM_water", me)
bpy.context.collection.objects.link(ob)
ob.data.materials.append(bpy.data.materials["MAT_ink"])

print("STEP2B_OK")
