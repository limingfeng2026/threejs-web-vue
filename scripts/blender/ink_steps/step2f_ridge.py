"""第2步f：主山——不对称高斯峰（左陡右缓）+ 山体做薄，做出立面感。"""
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
C_INK = (0.135, 0.150, 0.135)
SINK = 6.0

for ob in list(bpy.data.objects):
    if ob.name.startswith("SM_ridge"):
        bpy.data.objects.remove(ob, do_unlink=True)


def mountain(name, cx, cy, w, d, height, peaks, green, seed, res=120,
             jag_amp=0.08, base_amp=0.28, base_w=0.14):
    """peaks 每项: (px, py, amp, sx_left, sx_right, sy)"""
    V, F = [], []
    for j in range(res + 1):
        for i in range(res + 1):
            u, v = i / res, j / res
            x = cx + (u - 0.5) * w
            y = cy + (v - 0.5) * d
            h = 0.0
            for (px, py, amp, sxl, sxr, sy) in peaks:
                du = u - px
                sx = sxr if du >= 0 else sxl
                dx = du / sx
                dy = (v - py) / sy
                d2 = dx * dx + dy * dy
                h = max(h, amp * math.exp(-(d2 ** 0.78)))
            if base_amp:
                h = max(h, base_amp * math.exp(-((u - 0.48) ** 2) / base_w)
                        * math.exp(-((v - 0.50) ** 2) / 0.34))
            edge = min(u, 1 - u, v, 1 - v)
            h *= min(1.0, edge * 3.4)
            jag = fbm((x * 0.38, y * 0.55, seed), 0.07, 3)
            h = max(0.0, h * (1.0 + jag * jag_amp) + jag * 0.02)
            V.append((x, y, h * height - SINK))
    for j in range(res):
        for i in range(res):
            a = j * (res + 1) + i
            F.append((a, a + 1, a + res + 2, a + res + 1))

    zmax = height * 0.90

    def col(co, green=green, seed=seed, zmax=zmax):
        t = max(0.0, min(1.0, (co.z + SINK) / zmax))
        body = smoothstep(0.09, 0.36, t)
        c = [C_PAPER[k] * (1 - body) + green[k] * body for k in range(3)]
        layer = math.sin(co.z * 0.9 + fbm((co.x, co.y, seed + 5), 0.05, 2) * 2.6)
        c = [c[k] * (1.0 - 0.08 * layer) for k in range(3)]
        ridge = smoothstep(0.50, 1.0, t)
        shadow = fbm((co.x, co.y, seed + 3), 0.07, 2)
        c = [c[k] * (1.0 - ridge * 0.32 - max(0.0, shadow) * 0.22) for k in range(3)]
        dot = fbm((co.x * 1.9, co.y * 2.6, seed + 7), 0.38, 3)
        if dot > 0.28:
            w2 = min(0.95, (dot - 0.28) * 2.0) * smoothstep(0.12, 0.30, t)
            c = [c[k] * (1 - w2) + C_INK[k] * w2 for k in range(3)]
        return tuple(max(0.0, min(1.0, q)) for q in c)

    return mesh_from(name, V, F, col)


# 主山：山体薄（d 小）+ 山峰左陡右缓，形成书法的"侧锋"
mountain(
    "SM_ridge_main_l", -36.0, 130.0, 94.0, 24.0, 35.0,
    [(0.385, 0.46, 1.000, 0.052, 0.120, 0.42),
     (0.550, 0.50, 0.910, 0.048, 0.105, 0.40),
     (0.230, 0.52, 0.540, 0.045, 0.090, 0.34),
     (0.725, 0.55, 0.450, 0.040, 0.085, 0.30),
     (0.885, 0.60, 0.230, 0.035, 0.070, 0.24)],
    (0.430, 0.530, 0.440), seed=3.0, res=140, jag_amp=0.075,
    base_amp=0.28, base_w=0.15,
)

mountain(
    "SM_ridge_edge", -108.0, 116.0, 66.0, 24.0, 31.0,
    [(0.545, 0.50, 1.000, 0.070, 0.190, 0.40),
     (0.820, 0.56, 0.480, 0.045, 0.100, 0.28),
     (0.310, 0.48, 0.430, 0.050, 0.095, 0.30)],
    (0.385, 0.480, 0.400), seed=11.0, res=90, jag_amp=0.09,
    base_amp=0.25, base_w=0.19,
)

print("STEP2F_OK")
