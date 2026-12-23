# -*- coding: utf-8 -*-
"""《秋江小景》v2 · 步骤2：江面 + 右侧沙洲 + 沙洲小河 + 沙洲树林"""
import bpy
import math
import random
from mathutils import Vector, noise

random.seed(20261224)
coll = bpy.context.collection
scene = bpy.context.scene


def s2l(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


C_WATER = (0.832, 0.872, 0.888)
C_SEPIA = (0.855, 0.752, 0.578)
C_MOSS = (0.150, 0.215, 0.175)
C_DARK = (0.130, 0.190, 0.160)

MAT = bpy.data.materials.get('MAT_ink')


def fbm(co, scale, octaves=3):
    v = 0.0
    amp = 1.0
    freq = scale
    for _ in range(octaves):
        v += noise.noise(Vector((co[0] * freq, co[1] * freq, co[2] * freq + 11.3))) * amp
        amp *= 0.5
        freq *= 2.1
    return v


def new_mesh(name, verts, faces, base_rgb, shade=None, smooth=True):
    old = bpy.data.objects.get(name)
    if old:
        bpy.data.objects.remove(old, do_unlink=True)
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    me.update()
    ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    lin = s2l(base_rgb)
    for i, v in enumerate(me.vertices):
        s = 0.0 if shade is None else max(0.0, min(1.0, shade(v.co)))
        f = 1.0 - s
        ca.data[i].color = (lin[0] * f, lin[1] * f, lin[2] * f, 1.0)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    ob.data.materials.append(MAT)
    return ob


def merge(parts):
    verts, faces = [], []
    for v, f in parts:
        off = len(verts)
        verts.extend(v)
        faces.extend([tuple(i + off for i in fc) for fc in f])
    return verts, faces


def tube(p0, p1, r0, r1, seg=6):
    p0, p1 = Vector(p0), Vector(p1)
    axis = (p1 - p0)
    if axis.length < 1e-6:
        axis = Vector((0, 0, 1))
    axis.normalize()
    up = Vector((0, 0, 1))
    if abs(axis.dot(up)) > 0.95:
        up = Vector((0, 1, 0))
    side = axis.cross(up).normalized()
    up2 = side.cross(axis).normalized()
    v = []
    for p, r in ((p0, r0), (p1, r1)):
        for i in range(seg):
            a = 2 * math.pi * i / seg
            v.append(tuple(p + side * (math.cos(a) * r) + up2 * (math.sin(a) * r)))
    f = [(i, (i + 1) % seg, seg + (i + 1) % seg, seg + i) for i in range(seg)]
    return v, f


# ---------------------------------------------------------------- 江面
new_mesh('SM_water',
         [(-260, -120, 0), (260, -120, 0), (260, 300, 0), (-260, 300, 0)],
         [(0, 1, 2, 3)], C_WATER, smooth=False)

# 几道极淡的水痕，别让江面死平
for i, (wx, wy, ww, wd) in enumerate(((-70, 60, 120, 1.2), (-30, 85, 150, 1.0),
                                     (10, 40, 90, 0.9), (-90, 25, 70, 0.8))):
    new_mesh('SM_wave_%d' % i,
             [(wx, wy, 0.05), (wx + ww, wy + wd, 0.05), (wx + ww, wy + wd + 0.35, 0.05), (wx, wy + 0.35, 0.05)],
             [(0, 1, 2, 3)], (0.815, 0.845, 0.845), smooth=False)

# ---------------------------------------------------------------- 右侧沙洲（不规则岛）
SH_CX, SH_CY, SH_W, SH_D, SH_TOP = 58.0, 128.0, 156.0, 56.0, 3.4
RES = 44


def shoal_k(u, v, x, y):
    rr = math.sqrt(((u - 0.5) * 2.0) ** 2 + ((v - 0.5) * 2.0) ** 2)
    wob = fbm((x * 0.06, y * 0.06, 3.3), 1.0, 2)
    k = 1.0 - rr * 1.28 * (0.90 + wob * 0.26)
    return max(0.0, k)


sv, sf = [], []
for j in range(RES + 1):
    for i in range(RES + 1):
        u, v = i / RES, j / RES
        x = SH_CX + (u - 0.5) * SH_W
        y = SH_CY + (v - 0.5) * SH_D
        k = shoal_k(u, v, x, y)
        h = SH_TOP * (k ** 0.65) * (0.86 + 0.28 * fbm((x, y, 6.1), 0.10, 2)) - 2.2 * max(0.0, 1.0 - k * 11.0)
        sv.append((x, y, h))
for j in range(RES):
    for i in range(RES):
        a = j * (RES + 1) + i
        sf.append((a, a + 1, a + RES + 2, a + RES + 1))
new_mesh('SM_shoal', sv, sf, C_SEPIA,
         shade=lambda co: 0.06 + max(0.0, fbm((co.x, co.y, 4.4), 0.10, 2)) * 0.34,
         smooth=True)

# ---------------------------------------------------------------- 沙洲上的蜿蜒小河
river_pts = []
N = 30
for i in range(N + 1):
    t = i / N
    rx = 130.0 - 122.0 * t + 8.0 * math.sin(t * 5.6)
    ry = 146.0 - 40.0 * t + 8.0 * math.cos(t * 4.6) + 3.0 * math.sin(t * 9.0)
    u = (rx - (SH_CX - SH_W / 2)) / SH_W
    v = (ry - (SH_CY - SH_D / 2)) / SH_D
    k = shoal_k(u, v, rx, ry)
    rz = SH_TOP * (k ** 0.65) * 1.18 + 0.40 - 2.2 * max(0.0, 1.0 - k * 11.0)
    river_pts.append(Vector((rx, ry, rz)))

rv, rf = [], []
for i, p in enumerate(river_pts):
    hw = 5.2 + 2.4 * math.sin(i * 0.9)
    if i == 0 or i == len(river_pts) - 1:
        hw *= 0.55
    rv.append((p.x, p.y - hw, p.z))
    rv.append((p.x, p.y + hw, p.z))
for i in range(len(river_pts) - 1):
    a = i * 2
    rf.append((a, a + 1, a + 3, a + 2))
new_mesh('SM_river', rv, rf, (0.790, 0.848, 0.878), smooth=True)

# ---------------------------------------------------------------- 沙洲上的墨树
rnd = random.Random(909)
for i in range(26):
    px = rnd.uniform(-6, 112)
    py = rnd.uniform(132, 172)
    u = (px - (SH_CX - SH_W / 2)) / SH_W
    v = (py - (SH_CY - SH_D / 2)) / SH_D
    k = shoal_k(u, v, px, py)
    if k < 0.32:
        continue
    base = SH_TOP * (k ** 0.65) * 0.86 - 2.2 * max(0.0, 1.0 - k * 11.0)
    hh = rnd.uniform(3.2, 6.4)
    v1, f1 = tube((px, py, base - 0.2), (px, py, base + hh * 0.55), 0.11, 0.05, seg=4)
    v2, f2 = tube((px, py, base + hh * 0.10), (px, py, base + hh), 1.75, 0.30, seg=8)
    vv, ff = merge([(v1, f1), (v2, f2)])
    new_mesh('SM_shoal_tree_%02d' % i, vv, ff, C_MOSS if i % 4 else C_DARK,
             shade=lambda co: 0.18 + max(0.0, fbm((co.x, co.y, 8.0), 0.5, 2)) * 0.30)

path = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p2.png'
scene.render.filepath = path
bpy.ops.render.render(write_still=True)
print('STEP2_OK', path)
