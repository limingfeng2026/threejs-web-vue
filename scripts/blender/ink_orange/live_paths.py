# -*- coding: utf-8 -*-
"""《水墨橘子洲》石板路 + 码头石阶"""
import bpy
import math
import numpy as np
from mathutils import Vector

BASE = r'D:\myTest\vue3-element-app\scripts\blender\ink_orange'
G = np.load(BASE + r'\dem\grid.npz')
T, D, W, ISL = G['terr'], G['dist'], G['water'], G['isle']
N = T.shape[0]
WORLD = 1000.0
UPM = 12200.0 / WORLD
VEX = 7.5
KZ = VEX / UPM
WL = 28.0
RIVER_Z = -3.0


def s2l(c):
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


def smoothstep(a, b, t):
    if b <= a:
        return 0.0 if t < a else 1.0
    t = max(0.0, min(1.0, (t - a) / (b - a)))
    return t * t * (3 - 2 * t)


def bilin(a, fx, fy):
    x = max(0.0, min(N - 1.001, fx * (N - 1)))
    y = max(0.0, min(N - 1.001, fy * (N - 1)))
    i0, j0 = int(x), int(y)
    tx, ty = x - i0, y - j0
    return float(a[j0, i0] * (1 - tx) * (1 - ty) + a[j0, i0 + 1] * tx * (1 - ty)
                 + a[j0 + 1, i0] * (1 - tx) * ty + a[j0 + 1, i0 + 1] * tx * ty)


def samp(x, y):
    fx, fy = x / WORLD + 0.5, 0.5 - y / WORLD
    return bilin(T, fx, fy), bilin(D, fx, fy), bilin(W, fx, fy), bilin(ISL, fx, fy)


def ground_z(x, y):
    h, dd, w, _ = samp(x, y)
    if w > 0.5:
        return RIVER_Z
    raw = max((h - WL) * KZ, 1.2)
    return max(RIVER_Z + (raw - RIVER_Z) * smoothstep(0.0, 26.0, dd), 1.2)


LIGHT = Vector((-0.45, -0.72, 0.52))
C_PAVE = s2l((0.62, 0.60, 0.55))
C_PAVE2 = s2l((0.52, 0.50, 0.46))
C_STONE = s2l((0.48, 0.47, 0.44))
MAT = bpy.data.materials['MAT_ink']
rng = np.random.default_rng(77)

V, F, C = [], [], []


def push(p, col):
    V.append((p[0], p[1], p[2]))
    C.append(col)
    return len(V) - 1


def shade(col, nrm):
    n = Vector(nrm).normalized()
    k = 0.64 + 0.52 * max(0.0, n.dot(LIGHT)) + 0.12 * max(0.0, n.z)
    return tuple(min(1.0, c * k) for c in col)


def quad(p0, p1, p2, p3, col):
    up = shade(col, (0, 0, 1))
    a = push(p0, up)
    b = push(p1, up)
    c = push(p2, up)
    d = push(p3, up)
    F.append((a, b, c, d))


def pave_line(pts, width=5.0, lift=0.34):
    """沿折线铺石板，逐块换色"""
    for i in range(len(pts) - 1):
        ax, ay = pts[i]
        bx, by = pts[i + 1]
        dx, dy = bx - ax, by - ay
        L = math.hypot(dx, dy)
        if L < 1e-4:
            continue
        nx, ny = -dy / L, dx / L
        steps = max(1, int(L / 3.2))
        for s in range(steps):
            t0, t1 = s / steps, (s + 1) / steps
            x0, y0 = ax + dx * t0, ay + dy * t0
            x1, y1 = ax + dx * t1, ay + dy * t1
            hw = width * 0.5 * rng.uniform(0.88, 1.05)
            col = C_PAVE if rng.random() < 0.6 else C_PAVE2
            z0 = ground_z(x0, y0) + lift
            z1 = ground_z(x1, y1) + lift
            quad((x0 - nx * hw, y0 - ny * hw, z0), (x0 + nx * hw, y0 + ny * hw, z0),
                 (x1 + nx * hw, y1 + ny * hw, z1), (x1 - nx * hw, y1 - ny * hw, z1), col)


def dock(y, side, inset=22.0, steps=7):
    """码头石阶：从岸上往水里逐级下落"""
    xs = np.arange(-330.0, 330.0, 0.8)
    wet = np.array([samp(x, y)[2] > 0.5 for x in xs])
    idx = np.where(wet)[0]
    if len(idx) < 3:
        return
    sx = xs[idx[0]] - inset * 0.30 if side < 0 else xs[idx[-1]] + inset * 0.30
    w = 14.0
    for k in range(steps):
        x = sx + side * (-1) * k * 2.6
        z = ground_z(x, y) + 0.3 - k * 0.9
        if z < RIVER_Z - 1.0:
            break
        hw = w * 0.5
        quad((x - 1.4, y - hw, z), (x + 1.4, y - hw, z), (x + 1.4, y + hw, z), (x - 1.4, y + hw, z), C_STONE)


# ---------------------------------------------------------------- 沿岸石板路
for side in (-1, 1):
    pts = []
    for y in np.arange(-430.0, 470.0, 12.0):
        xs = np.arange(-330.0, 330.0, 0.8)
        wet = np.array([samp(x, y)[2] > 0.5 for x in xs])
        idx = np.where(wet)[0]
        if len(idx) < 3:
            continue
        sx = xs[idx[0]] if side < 0 else xs[idx[-1]]
        pts.append((sx + side * 13.0, y))
    for i in range(len(pts) - 1):
        pave_line([pts[i], pts[i + 1]], 6.0)

# ---------------------------------------------------------------- 聚落连路
CLUSTERS = [(-30, 20), (-26, 158), (-42, -186), (-20, -40), (-16, -95), (-26, -20),
            (-34, 70), (-70, -230), (-150, 175), (-140, -5), (-176, -120),
            (-146, 250), (-196, 265), (-160, 60), (-120, 300), (-178, 36),
            (-152, -46), (-186, 214), (-8, 95), (-26, -120), (-168, 128), (-20, 160)]
for cx, cy in CLUSTERS:
    side = -1 if cx < -60 else 1
    xs = np.arange(-330.0, 330.0, 0.8)
    wet = np.array([samp(x, cy)[2] > 0.5 for x in xs])
    idx = np.where(wet)[0]
    if len(idx) < 3:
        continue
    shore = xs[idx[0]] if side < 0 else xs[idx[-1]]
    road_x = shore + side * 13.0
    # 折两段，顺坡而下
    p0 = (cx, cy)
    p1 = (cx + (road_x - cx) * 0.5, cy + rng.uniform(-14, 14))
    p2 = (road_x, cy)
    pave_line([p0, p1, p2], 4.2)

# ---------------------------------------------------------------- 码头
for y in (-186.0, -60.0, 40.0, 158.0, 250.0):
    dock(y, -1)
for y in (-120.0, 20.0, 95.0, 205.0):
    dock(y, 1)

me = bpy.data.meshes.new('SM_paths')
me.from_pydata(V, [], F)
me.update()
ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
for i, c in enumerate(C):
    ca.data[i].color = (c[0], c[1], c[2], 1.0)
for p in me.polygons:
    p.use_smooth = False
me.materials.append(MAT)
old = bpy.data.objects.get('SM_paths')
if old:
    bpy.data.objects.remove(old, do_unlink=True)
ob = bpy.data.objects.new('SM_paths', me)
bpy.context.scene.collection.objects.link(ob)
bpy.ops.wm.save_mainfile()
print('PATHS_OK verts=%d faces=%d' % (len(V), len(F)))
