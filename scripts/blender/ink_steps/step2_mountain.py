"""第2步：左侧主山（石绿 + 墨点皴擦，山脚化入云雾，轮廓多层锯齿）。"""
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
C_GREEN = (0.50, 0.585, 0.505)     # 石绿
C_INK = (0.17, 0.185, 0.17)        # 焦墨

for ob in list(bpy.data.objects):
    if ob.name.startswith("SM_ridge_main"):
        bpy.data.objects.remove(ob, do_unlink=True)


def mountain(name, cx, cy, w, d, height, peaks, green, seed, res=72, base_y=130.0):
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
            # 边缘收敛，避免出现方角
            edge = min(u, 1 - u, v, 1 - v)
            h *= min(1.0, edge * 2.6)
            # 锯齿状小峰：沿横向的高频起伏，模拟层叠山脊
            jag = fbm((x * 0.55, y * 0.55, seed), 0.085, 3)
            h = max(0.0, h * (1.0 + jag * 0.30) + jag * 0.05)
            V.append((x, y, h * height - 6.0))
    for j in range(res):
        for i in range(res):
            a = j * (res + 1) + i
            F.append((a, a + 1, a + res + 2, a + res + 1))

    zmax = height * 0.98

    def col(co, green=green, seed=seed, zmax=zmax):
        t = max(0.0, min(1.0, (co.z + 6.0) / zmax))
        # 山脚化入云雾
        body = smoothstep(0.02, 0.34, t)
        c = [C_PAPER[k] * (1 - body) + green[k] * body for k in range(3)]
        # 山脊与背光面压深
        ridge = smoothstep(0.52, 1.0, t)
        dark = 1.0 - ridge * 0.34 - max(0.0, fbm((co.x, co.y, seed + 3), 0.09, 2)) * 0.16
        c = [c[k] * dark for k in range(3)]
        # 墨点：模拟山间树丛与皴笔
        dot = fbm((co.x * 2.4, co.y * 2.4, seed + 7), 0.5, 3)
        if dot > 0.42:
            w = min(0.85, (dot - 0.42) * 2.6) * smoothstep(0.12, 0.35, t)
            c = [c[k] * (1 - w) + C_INK[k] * w for k in range(3)]
        return tuple(max(0.0, min(1.0, x)) for x in c)

    return mesh_from(name, V, F, col)


mountain(
    "SM_ridge_main_l", -38.0, 132.0, 66.0, 62.0, 39.0,
    [(0.55, 0.52, 1.00, 0.095, 0.30),
     (0.38, 0.47, 0.70, 0.070, 0.24),
     (0.70, 0.55, 0.56, 0.070, 0.22),
     (0.24, 0.53, 0.36, 0.060, 0.20)],
    C_GREEN, seed=3.0, res=80,
)

# 左边缘被画框裁切的那座山（更近更绿，只露半壁）
mountain(
    "SM_ridge_main_edge", -104.0, 118.0, 56.0, 52.0, 33.0,
    [(0.62, 0.50, 1.00, 0.16, 0.32),
     (0.80, 0.56, 0.55, 0.10, 0.24)],
    (0.46, 0.555, 0.475), seed=11.0, res=56,
)

print("STEP2_OK")
