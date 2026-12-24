# -*- coding: utf-8 -*-
"""《水墨橘子洲》步骤3：非均匀网格地形铺满画幅 + 多层远山 + 更强山体层次"""
import bpy
import math
import random
from mathutils import Vector, noise

random.seed(20261224)
scene = bpy.context.scene
for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob, do_unlink=True)


def s2l(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def fbm(x, y, scale, octaves=3, seed=0.0):
    v, amp, freq = 0.0, 1.0, scale
    for _ in range(octaves):
        v += noise.noise(Vector((x * freq + seed, y * freq - seed, seed + 11.3))) * amp
        amp *= 0.5
        freq *= 2.1
    return v


def smoothstep(a, b, t):
    if b <= a:
        return 0.0 if t < a else 1.0
    t = max(0.0, min(1.0, (t - a) / (b - a)))
    return t * t * (3 - 2 * t)


def get_mat(name, kind='ink'):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Strength'].default_value = 1.0
    if kind == 'ink':
        vc = nt.nodes.new('ShaderNodeVertexColor')
        vc.layer_name = 'Col'
        nt.links.new(vc.outputs['Color'], em.inputs['Color'])
    else:
        em.inputs['Color'].default_value = (0.055, 0.062, 0.058, 1.0)
    nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
    return m


MAT_INK = get_mat('MAT_ink')
MAT_OL = get_mat('MAT_outline', 'ol')

C_SAND = (0.672, 0.648, 0.576)
C_BANK = (0.548, 0.548, 0.500)
C_BED = (0.500, 0.542, 0.526)
C_GRASS = (0.458, 0.536, 0.462)
C_GRASS2 = (0.504, 0.572, 0.496)
C_HILL = (0.340, 0.440, 0.408)
C_MOSS = (0.234, 0.318, 0.298)
C_DEEP = (0.158, 0.222, 0.218)
C_BARK = (0.205, 0.188, 0.170)
C_LEAF = (0.146, 0.196, 0.176)
C_LEAF2 = (0.196, 0.252, 0.230)
C_ROCK = (0.462, 0.462, 0.444)
C_DECK = (0.190, 0.198, 0.192)
C_PREVIEW_WATER = (0.648, 0.690, 0.680)


# ---------------------------------------------------------------- 河道与地形场
def river_center(y):
    return 27.0 * math.sin(y * 0.0052) + 9.0 * math.sin(y * 0.0135 + 0.6)


def river_half(y):
    return 50.0 + 8.0 * math.sin(y * 0.0086 + 1.2)


ISLE_Y0, ISLE_Y1 = -206.0, 130.0


def isle_half(y):
    t = (y - ISLE_Y0) / (ISLE_Y1 - ISLE_Y0)
    if t <= 0 or t >= 1:
        return -1.0, 0.0
    return 23.0 * (math.sin(math.pi * t) ** 0.46), t


def isle_center(y):
    t = (y - ISLE_Y0) / (ISLE_Y1 - ISLE_Y0)
    return river_center(y) - 5.0 + 4.6 * math.sin(t * 3.1)


MOUNTS = [
    # 西岸岳麓山主体（体量加厚）
    (-120, -80, 56, 72, 126), (-162, -152, 50, 56, 96), (-92, -178, 40, 45, 66),
    (-192, 16, 56, 72, 102), (-142, 104, 45, 55, 70), (-238, -56, 62, 82, 84),
    # 近景取景山（画面下方两角，压住构图）
    (-252, -392, 84, 94, 128), (278, -352, 94, 102, 104),
    # 东岸低丘与城郭台地
    (120, -62, 40, 50, 36), (172, -142, 46, 50, 30), (160, 92, 50, 60, 40),
    (92, 200, 45, 50, 26), (252, 40, 70, 100, 52), (196, -246, 55, 55, 30),
    # 远景主山（画面顶部，河道从山间穿过）
    (-300, 300, 132, 100, 96), (-120, 312, 120, 95, 106), (70, 320, 120, 100, 92),
    (250, 300, 120, 95, 100), (-30, 384, 150, 110, 70), (340, 358, 112, 90, 72),
    (-424, 340, 122, 92, 68), (452, 330, 118, 88, 64),
    # 河口正对的远山，靠 gate 让河道切出峡口
    (-6, 316, 96, 86, 112), (-86, 344, 104, 92, 92), (86, 338, 104, 92, 96),
]


PAPER_LIN = s2l((0.906, 0.867, 0.808))
MIST_LIN = s2l((0.949, 0.933, 0.892))


def atmos(y):
    """越远越淡，空气透视"""
    return smoothstep(300.0, 660.0, max(0.0, y)) * 0.42 + smoothstep(90.0, 280.0, y) * 0.08


def mount_h(x, y):
    h = 0.0
    for (cx, cy, sx, sy, amp) in MOUNTS:
        dx, dy = (x - cx) / sx, (y - cy) / sy
        h += amp * math.exp(-(dx * dx + dy * dy))
    return h


RIVER_Z = -7.5


def field(x, y):
    """返回 (高度, 类型, 到岸距离)"""
    xc, w = river_center(y), river_half(y)
    d = abs(x - xc) - w
    hw, t = isle_half(y)
    if hw > 0:
        di = abs(x - isle_center(y)) - hw
        if di < 3.0:
            top = 3.2 + 2.6 * (math.sin(math.pi * t) ** 0.45) + fbm(x, y, 0.05, 2, 4.1) * 1.0
            k = smoothstep(-3.0, 3.0, di)
            return RIVER_Z + (top - RIVER_Z) * (1.0 - k), 'isle', di
    base = 1.7 + 0.030 * d + fbm(x, y, 0.032, 3, 1.7) * 1.7
    gate = smoothstep(14.0, 60.0, d)
    h = base + mount_h(x, y) * gate + fbm(x, y, 0.085, 3, 7.3) * 1.3 * gate
    k = smoothstep(-8.0, 2.0, d)
    return RIVER_Z + (h - RIVER_Z) * k, 'land', d


# ---------------------------------------------------------------- 地形网格（非均匀，铺到画外）
AX, AY = 640.0, 740.0
nx = ny = 300


def axis(n, amp):
    out = []
    for i in range(n + 1):
        t = -1.0 + 2.0 * i / n
        out.append(amp * t * (0.58 + 0.42 * t * t))
    return out


xs = axis(nx, AX)
ys = axis(ny, AY)
H = [[0.0] * (nx + 1) for _ in range(ny + 1)]
KIND = [[0] * (nx + 1) for _ in range(ny + 1)]
DIST = [[0.0] * (nx + 1) for _ in range(ny + 1)]
for j, y in enumerate(ys):
    for i, x in enumerate(xs):
        h, kind, d = field(x, y)
        H[j][i] = h
        KIND[j][i] = 0 if kind == 'land' else (1 if kind == 'isle' else 2)
        DIST[j][i] = d

HMAX = max(max(row) for row in H)
verts, colors, faces = [], [], []


def vert_color(i, j):
    x, y, h = xs[i], ys[j], H[j][i]
    isle = KIND[j][i] == 1
    d = DIST[j][i]
    dx = xs[min(nx, i + 1)] - xs[max(0, i - 1)]
    dy = ys[min(ny, j + 1)] - ys[max(0, j - 1)]
    gx = (H[j][min(nx, i + 1)] - H[j][max(0, i - 1)]) / max(1e-3, dx)
    gy = (H[min(ny, j + 1)][i] - H[max(0, j - 1)][i]) / max(1e-3, dy)
    slope = math.hypot(gx, gy)
    rough = fbm(x, y, 0.055, 3, 2.9)
    broad = fbm(x, y, 0.014, 2, 5.5)
    t = smoothstep(6.0, HMAX, h)
    dn = d + rough * 1.2

    if t < 0.16:
        land_rgb = C_GRASS if broad < 0.02 else C_GRASS2
    elif t < 0.48:
        land_rgb = C_HILL
    elif t < 0.74:
        land_rgb = C_MOSS
    else:
        land_rgb = C_DEEP

    if h < 0.6:
        lin = s2l(C_BED)
    elif isle:
        k = smoothstep(0.8, 3.2, abs(d) + rough * 1.4)
        a1, b1 = s2l(C_SAND), s2l(land_rgb)
        lin = tuple(a1[i] * (1 - k) + b1[i] * k for i in range(3))
    else:
        low = 1.0 - smoothstep(4.0, 13.0, h)
        shore = smoothstep(1.4, 4.6, dn) * low + (1.0 - low)
        a1, b1 = s2l(C_SAND), s2l(C_BANK)
        b2 = s2l(land_rgb)
        mid = tuple(a1[i] * (1 - shore) + b1[i] * shore for i in range(3))
        k2 = smoothstep(4.2, 12.0, dn) * low + (1.0 - low)
        lin = tuple(mid[i] * (1 - k2) + b2[i] * k2 for i in range(3))
    dark = 0.24 + 0.34 * (t ** 1.15) + 0.12 * max(0.0, rough) + 0.05 * min(1.0, slope * 0.12)
    lit = max(-0.07, min(0.10, -gx * 0.011))
    if h > 0.6 and not isle and 0 <= d < 1.8:
        dark = min(0.72, dark + 0.32)
    if isle and 0.6 < h and abs(d) < 1.4:
        dark = min(0.66, dark + 0.22)
    f = max(0.30, min(1.0, 1.0 - dark + lit))
    a = atmos(y)
    mist = 0.34 * math.exp(-(((y - 252.0) / 26.0) ** 2))
    a = min(0.9, a + mist)
    return (lin[0] * f * (1 - a) + MIST_LIN[0] * a,
            lin[1] * f * (1 - a) + MIST_LIN[1] * a,
            lin[2] * f * (1 - a) + MIST_LIN[2] * a, 1.0)


for j in range(ny + 1):
    for i in range(nx + 1):
        verts.append((xs[i], ys[j], H[j][i]))
        colors.append(vert_color(i, j))
for j in range(ny):
    for i in range(nx):
        a = j * (nx + 1) + i
        faces.append((a, a + 1, a + nx + 2, a + nx + 1))

me = bpy.data.meshes.new('SM_terrain')
me.from_pydata(verts, [], faces)
me.update()
ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
for k, c in enumerate(colors):
    ca.data[k].color = c
for p in me.polygons:
    p.use_smooth = True
me.materials.append(MAT_INK)
terrain = bpy.data.objects.new('SM_terrain', me)
scene.collection.objects.link(terrain)
print('terrain verts', len(verts), 'hmax', round(HMAX, 1))

# ---------------------------------------------------------------- 树
REGION = {k: {'v': [], 'f': [], 'c': []} for k in ('west', 'east', 'isle')}


def tube_into(r, p0, p1, r0, r1, col, seg=5):
    g = REGION[r]
    a, b = Vector(p0), Vector(p1)
    axis_v = (b - a)
    if axis_v.length < 1e-6:
        return
    axis_v.normalize()
    up = Vector((0, 0, 1)) if abs(axis_v.z) < 0.95 else Vector((0, 1, 0))
    side = axis_v.cross(up).normalized()
    up2 = side.cross(axis_v).normalized()
    off = len(g['v'])
    for p, rr in ((a, r0), (b, r1)):
        for k in range(seg):
            ang = 2 * math.pi * k / seg
            g['v'].append(tuple(p + side * (math.cos(ang) * rr) + up2 * (math.sin(ang) * rr)))
            g['c'].append(col)
    for k in range(seg):
        g['f'].append((off + k, off + (k + 1) % seg, off + seg + (k + 1) % seg, off + seg + k))


def blob_into(r, cx, cy, cz, rad, sq, col, seg=8, ring=5, jitter=0.18):
    g = REGION[r]
    off = len(g['v'])
    for jj in range(ring + 1):
        phi = math.pi * jj / ring
        for k in range(seg):
            th = 2 * math.pi * k / seg
            kk = 1.0 + noise.noise(Vector((math.cos(th) * 2.3 + cx * 0.1, math.sin(th) * 2.3,
                                           phi * 1.9 + cy * 0.1))) * jitter
            g['v'].append((cx + math.sin(phi) * math.cos(th) * rad * kk,
                           cy + math.sin(phi) * math.sin(th) * rad * kk,
                           cz + math.cos(phi) * rad * sq * kk))
            g['c'].append(col)
    for jj in range(ring):
        for k in range(seg):
            a = off + jj * seg + k
            b = off + jj * seg + (k + 1) % seg
            c = off + (jj + 1) * seg + (k + 1) % seg
            d = off + (jj + 1) * seg + k
            g['f'].append((a, b, c, d))


def add_tree(region, x, y, z, scale=1.0, pine=False):
    j = random.uniform(0.84, 1.16)
    a = min(atmos(y), 0.16)
    mix = lambda c: (c[0] * (1 - a) + MIST_LIN[0] * a,
                     c[1] * (1 - a) + MIST_LIN[1] * a,
                     c[2] * (1 - a) + MIST_LIN[2] * a)
    bark = mix(s2l(C_BARK))
    leaf = mix(s2l(C_LEAF if random.random() < 0.6 else C_LEAF2))
    bark = (bark[0] * j, bark[1] * j, bark[2] * j)
    leaf = (leaf[0] * j, leaf[1] * j, leaf[2] * j)
    hgt = (8.2 if pine else 5.8) * scale * random.uniform(0.82, 1.2)
    r0 = 0.30 * scale
    tube_into(region, (x, y, z - 0.9), (x, y, z + hgt * 0.62), r0, r0 * 0.55, bark)
    if pine:
        for k in range(3):
            blob_into(region, x, y, z + hgt * (0.50 + k * 0.22),
                      (2.8 - k * 0.62) * scale, 0.60, leaf, 7, 4, 0.22)
    else:
        blob_into(region, x, y, z + hgt * 0.80, 3.1 * scale, 0.88, leaf, 8, 5)
        blob_into(region, x + random.uniform(-1.3, 1.3) * scale, y + random.uniform(-1.3, 1.3) * scale,
                  z + hgt * 0.97, 2.2 * scale, 0.85, leaf, 7, 4)


def build_trees():
    total = 0
    for region, count, hmax in (('west', 520, 96.0), ('east', 420, 66.0), ('isle', 200, 9.5)):
        placed, guard = 0, 0
        while placed < count and guard < count * 30:
            guard += 1
            if region == 'isle':
                y = random.uniform(ISLE_Y0 + 3, ISLE_Y1 - 3)
                hw, _t = isle_half(y)
                if hw <= 0:
                    continue
                x = isle_center(y) + random.uniform(-hw, hw)
            else:
                # 靠近河道的一侧多长树，形成夹岸林带
                side = -1 if region == 'west' else 1
                off = random.uniform(5.0, 200.0) ** 0.86 * 2.0
                y = random.uniform(-440.0, 205.0)
                x = river_center(y) + side * (river_half(y) + off)
            h, kind, d = field(x, y)
            if h < 1.4:
                continue
            if region == 'isle':
                if kind != 'isle' or d > -1.6:
                    continue
            else:
                if kind != 'land' or d < 4.5 or h > hmax:
                    continue
                if h > 40 and random.random() > 0.5:
                    continue
            add_tree(region, x, y, h, random.uniform(0.85, 1.45), random.random() < (0.6 if h > 26 else 0.16))
            placed += 1
            total += 1
    print('trees', total)


build_trees()

for region, g in REGION.items():
    if not g['v']:
        continue
    me = bpy.data.meshes.new('SM_trees_' + region)
    me.from_pydata(g['v'], [], g['f'])
    me.update()
    ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    for i, c in enumerate(g['c']):
        ca.data[i].color = (c[0], c[1], c[2], 1.0)
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(MAT_INK)
    ob = bpy.data.objects.new('SM_trees_' + region, me)
    scene.collection.objects.link(ob)
    print(region, len(g['v']), 'verts')


# ---------------------------------------------------------------- 石桥、亭台、礁石
def box_geo(cx, cy, cz, sx, sy, sz):
    v = [(cx - sx / 2, cy - sy / 2, cz), (cx + sx / 2, cy - sy / 2, cz),
         (cx + sx / 2, cy + sy / 2, cz), (cx - sx / 2, cy + sy / 2, cz),
         (cx - sx / 2, cy - sy / 2, cz + sz), (cx + sx / 2, cy - sy / 2, cz + sz),
         (cx + sx / 2, cy + sy / 2, cz + sz), (cx - sx / 2, cy + sy / 2, cz + sz)]
    f = [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return v, f


def merge(parts):
    v, f = [], []
    for vv, ff in parts:
        off = len(v)
        v.extend(vv)
        f.extend([tuple(i + off for i in fc) for fc in ff])
    return v, f


def make_obj(name, v, f, col):
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    me.update()
    ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    lin = s2l(col)
    for i in range(len(me.vertices)):
        ca.data[i].color = (lin[0], lin[1], lin[2], 1.0)
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(MAT_INK)
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    return ob


bridges = []
for by, bk in ((-24.0, 1.0), (138.0, 0.78)):
    xc, w = river_center(by), river_half(by)
    span = w * 2 + 8
    bridges.append(box_geo(xc, by, 5.0, span, 2.0 * bk, 0.9))
    bridges.append(box_geo(xc, by, 5.9, span, 1.0 * bk, 0.4))
    for tt in (-0.30, 0.30):
        bridges.append(box_geo(xc + tt * span, by, 0.2, 1.6 * bk, 1.8 * bk, 4.8))
make_obj('SM_bridge', *merge(bridges), C_DECK)

px, py = isle_center(ISLE_Y1 - 22), ISLE_Y1 - 22
h2, _, _ = field(px, py)
pav = []
for dx, dy in ((-4.6, -4.6), (4.6, -4.6), (4.6, 4.6), (-4.6, 4.6)):
    pav.append(box_geo(px + dx, py + dy, h2 + 3.4, 1.1, 1.1, 7.2))
pav.append(box_geo(px, py, h2 + 10.6, 15.6, 15.6, 1.2))
pav.append(box_geo(px, py, h2 + 12.0, 10.0, 10.0, 1.1))
pav.append(box_geo(px, py, h2 + 13.2, 4.8, 4.8, 1.0))
make_obj('SM_pavilion', *merge(pav), C_DECK)

rocks = []
for _ in range(24):
    y = random.uniform(-380.0, 380.0)
    xc, w = river_center(y), river_half(y)
    sgn = 1 if random.random() < 0.5 else -1
    x = xc + sgn * (w + random.uniform(-9.0, -1.5))
    r = random.uniform(2.0, 4.2)
    rocks.append(box_geo(x, y, -3.4, r * 1.8, r * 1.3, r * 0.9))
make_obj('SM_rocks', *merge(rocks), C_ROCK)


# ---------------------------------------------------------------- 远山（多层，无勾边壳）
def ridge(name, cx, cy, w, d, height, peaks, base_rgb, res=52, contrast=1.0, seed=1.0, margin=0.26):
    v, f = [], []
    for j in range(res + 1):
        for i in range(res + 1):
            u, vv = i / res, j / res
            x = cx + (u - 0.5) * w
            y = cy + (vv - 0.5) * d
            h = 0.0
            for (ppx, ppy, amp, sx, sy) in peaks:
                h += amp * math.exp(-(((u - ppx) / sx) ** 2 + ((vv - ppy) / sy) ** 2))
            h *= smoothstep(0.0, margin, min(u, 1 - u, vv, 1 - vv))
            h = max(0.0, h + fbm(x, y, 0.045, 3, seed) * 0.05 * (0.15 + h))
            v.append((x, y, h * height - 3.0))
    for j in range(res):
        for i in range(res):
            a = j * (res + 1) + i
            f.append((a, a + 1, a + res + 2, a + res + 1))
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    me.update()
    ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    lin = s2l(base_rgb)
    zmax = max(pp.co.z for pp in me.vertices) or 1.0
    ymin = min(pp.co.y for pp in me.vertices)
    yspan = max(1e-3, max(pp.co.y for pp in me.vertices) - ymin)
    for i, vv in enumerate(me.vertices):
        t = max(0.0, min(1.0, vv.co.z / zmax))
        rough = fbm(vv.co.x, vv.co.y, 0.09, 3, seed * 3)
        s = 0.16 + t * (0.46 + rough * 0.24) * contrast + max(0.0, rough) * 0.10 \
            - (vv.co.y - ymin) / yspan * 0.14
        s = max(0.0, min(0.80, s))
        fv = 1.0 - s
        ca.data[i].color = (lin[0] * fv, lin[1] * fv, lin[2] * fv, 1.0)
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(MAT_INK)
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    return ob


RINGS = []
for (nm, cx, cy, w, d, hh, peaks, col, ct, mg) in RINGS:
    ridge(nm, cx, cy, w, d, hh, peaks, col, contrast=ct, seed=hash(nm) % 61 + 2.0, margin=mg)

# 预览用水面（导出时按 PRE_ 前缀剔除）
wv, wf = box_geo(0.0, 0.0, -0.30, 1900.0, 2100.0, 0.30)
make_obj('PRE_water', wv, wf, C_PREVIEW_WATER)

# ---------------------------------------------------------------- 相机与渲染
cam_data = bpy.data.cameras.new('CAM_ink')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 600.0
cam_data.clip_start = 1.0
cam_data.clip_end = 6000.0
cam = bpy.data.objects.new('CAM_ink', cam_data)
cam.location = (0.0, -780.0, 270.0)
cam.rotation_euler = (math.radians(74.0), 0.0, 0.0)
scene.collection.objects.link(cam)
scene.camera = cam

world = bpy.data.worlds.get('World') or bpy.data.worlds.new('World')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get('Background')
if bg:
    bg.inputs['Color'].default_value = (0.906, 0.867, 0.808, 1.0)
    bg.inputs['Strength'].default_value = 1.0

scene.render.engine = 'BLENDER_EEVEE'
try:
    scene.eevee.taa_render_samples = 32
except Exception:
    pass
scene.view_settings.view_transform = 'Standard'
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\or5.png'
bpy.ops.render.render(write_still=True)

bpy.ops.wm.save_as_mainfile(filepath=r'D:\myTest\vue3-element-app\scripts\blender\ink_orange\orange_isle.blend')
print('STEP3_DONE')
