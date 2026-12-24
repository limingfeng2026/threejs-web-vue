# -*- coding: utf-8 -*-
"""《水墨橘子洲》步骤2：连续地形（河床没入水下，岸线自然）+ 更大的洲 + 推远的环山"""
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

C_SAND = (0.800, 0.726, 0.588)
C_BANK = (0.700, 0.700, 0.592)
C_BED = (0.560, 0.600, 0.545)
C_GRASS = (0.600, 0.678, 0.545)
C_HILL = (0.452, 0.588, 0.505)
C_MOSS = (0.352, 0.472, 0.402)
C_DEEP = (0.268, 0.372, 0.330)
C_BARK = (0.245, 0.215, 0.185)
C_LEAF = (0.196, 0.276, 0.228)
C_LEAF2 = (0.262, 0.352, 0.290)
C_ROCK = (0.545, 0.545, 0.520)
C_DECK = (0.200, 0.208, 0.200)
C_PREVIEW_WATER = (0.660, 0.700, 0.690)


# ---------------------------------------------------------------- 河道与地形场
def river_center(y):
    return 16.0 * math.sin(y * 0.0041) + 6.0 * math.sin(y * 0.0105 + 0.6)


def river_half(y):
    return 50.0 + 8.0 * math.sin(y * 0.0088 + 1.2)


ISLE_Y0, ISLE_Y1 = -140.0, 92.0


def isle_half(y):
    t = (y - ISLE_Y0) / (ISLE_Y1 - ISLE_Y0)
    if t <= 0 or t >= 1:
        return -1.0, 0.0
    return 17.0 * (math.sin(math.pi * t) ** 0.55), t


def isle_center(y):
    t = (y - ISLE_Y0) / (ISLE_Y1 - ISLE_Y0)
    return river_center(y) - 4.0 + 4.2 * math.sin(t * 3.1)


MOUNTS = [
    (-124, -100, 54, 60, 74), (-86, -156, 44, 48, 60), (-158, -26, 48, 54, 52),
    (-72, -52, 26, 30, 28), (-176, 140, 60, 54, 42), (-120, 46, 34, 40, 32),
    (112, -66, 38, 44, 38), (146, -140, 44, 44, 34), (156, 100, 52, 58, 38),
    (98, 184, 38, 42, 28), (58, -206, 40, 34, 24), (-52, 202, 44, 36, 26),
]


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
            top = 3.0 + 2.4 * (math.sin(math.pi * t) ** 0.5) + fbm(x, y, 0.05, 2, 4.1) * 0.9
            k = smoothstep(-3.0, 3.0, di)
            return RIVER_Z + (top - RIVER_Z) * (1.0 - k), 'isle', di
    base = 1.6 + 0.032 * d + fbm(x, y, 0.035, 3, 1.7) * 1.6
    gate = smoothstep(14.0, 62.0, d)
    h = base + mount_h(x, y) * gate + fbm(x, y, 0.09, 3, 7.3) * 1.2 * gate
    # 河床平滑没入水下，岸线不留硬边
    k = smoothstep(-8.0, 2.0, d)
    h = RIVER_Z + (h - RIVER_Z) * k
    # 地形远端没入雾中，避免露出网格硬边
    e = max(smoothstep(360.0, 495.0, abs(y)), smoothstep(300.0, 420.0, abs(x)))
    return h * (1.0 - e) + (-9.0) * e, 'land', d


# ---------------------------------------------------------------- 地形网格
X0, X1, Y0, Y1 = -430.0, 430.0, -520.0, 520.0
nx = ny = 300
xs = [X0 + (X1 - X0) * i / nx for i in range(nx + 1)]
ys = [Y0 + (Y1 - Y0) * j / ny for j in range(ny + 1)]
H = [[0.0] * (nx + 1) for _ in range(ny + 1)]
KIND = [[0] * (nx + 1) for _ in range(ny + 1)]
DIST = [[0.0] * (nx + 1) for _ in range(ny + 1)]
for j, y in enumerate(ys):
    for i, x in enumerate(xs):
        h, kind, d = field(x, y)
        H[j][i] = h
        KIND[j][i] = 0 if kind == 'land' else (1 if kind == 'isle' else 2)
        DIST[j][i] = d

verts, colors, faces = [], [], []
SX = (X1 - X0) / nx
SY = (Y1 - Y0) / ny
HMAX = max(max(row) for row in H)


def vert_color(i, j):
    x, y, h = xs[i], ys[j], H[j][i]
    isle = KIND[j][i] == 1
    d = DIST[j][i]
    gx = (H[j][min(nx, i + 1)] - H[j][max(0, i - 1)]) / (2 * SX)
    gy = (H[min(ny, j + 1)][i] - H[max(0, j - 1)][i]) / (2 * SY)
    slope = math.hypot(gx, gy)
    rough = fbm(x, y, 0.08, 3, 2.9)
    t = smoothstep(6.0, HMAX, h)

    if h < 0.6:
        base = C_BED
    elif isle:
        base = C_SAND if abs(d) < 2.0 else C_GRASS
    elif d < 4.0:
        base = C_SAND
    elif d < 11.0:
        base = C_BANK
    elif t < 0.18:
        base = C_GRASS
    elif t < 0.52:
        base = C_HILL
    elif t < 0.78:
        base = C_MOSS
    else:
        base = C_DEEP
    lin = s2l(base)
    dark = min(0.86, 0.62 * t ** 0.85 + 0.16 * max(0.0, rough) + 0.16 * min(1.0, slope * 0.20))
    lit = max(-0.12, min(0.16, -gx * 0.016))
    if h > 0.6 and not isle and 0 <= d < 2.4:
        dark = min(0.86, dark + 0.34)
    if isle and 0.6 < h and abs(d) < 1.8:
        dark = min(0.80, dark + 0.26)
    f = max(0.16, 1.0 - dark + lit)
    return (lin[0] * f, lin[1] * f, lin[2] * f, 1.0)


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
    axis = (b - a)
    if axis.length < 1e-6:
        return
    axis.normalize()
    up = Vector((0, 0, 1)) if abs(axis.z) < 0.95 else Vector((0, 1, 0))
    side = axis.cross(up).normalized()
    up2 = side.cross(axis).normalized()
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
    bark = s2l(C_BARK)
    leaf = s2l(C_LEAF if random.random() < 0.6 else C_LEAF2)
    bark = (bark[0] * j, bark[1] * j, bark[2] * j)
    leaf = (leaf[0] * j, leaf[1] * j, leaf[2] * j)
    hgt = (7.8 if pine else 5.6) * scale * random.uniform(0.82, 1.2)
    r0 = 0.30 * scale
    tube_into(region, (x, y, z - 0.9), (x, y, z + hgt * 0.62), r0, r0 * 0.55, bark)
    if pine:
        for k in range(3):
            blob_into(region, x, y, z + hgt * (0.50 + k * 0.22),
                      (2.7 - k * 0.6) * scale, 0.60, leaf, 7, 4, 0.22)
    else:
        blob_into(region, x, y, z + hgt * 0.80, 3.0 * scale, 0.88, leaf, 8, 5)
        blob_into(region, x + random.uniform(-1.3, 1.3) * scale, y + random.uniform(-1.3, 1.3) * scale,
                  z + hgt * 0.97, 2.1 * scale, 0.85, leaf, 7, 4)


def build_trees():
    total = 0
    for region, count, hmax in (('west', 460, 92.0), ('east', 380, 64.0), ('isle', 180, 9.5)):
        placed, guard = 0, 0
        while placed < count and guard < count * 26:
            guard += 1
            if region == 'isle':
                y = random.uniform(ISLE_Y0 + 3, ISLE_Y1 - 3)
                hw, _t = isle_half(y)
                if hw <= 0:
                    continue
                x = isle_center(y) + random.uniform(-hw, hw)
            else:
                x = random.uniform(X0 + 6, X1 - 6)
                y = random.uniform(Y0 + 6, Y1 - 6)
            h, kind, d = field(x, y)
            if h < 1.4:
                continue
            if region == 'isle':
                if kind != 'isle' or d > -1.6:
                    continue
            else:
                if kind != 'land':
                    continue
                if (x < river_center(y)) != (region == 'west'):
                    continue
                if h > hmax or d < 5.0:
                    continue
                if h > 36 and random.random() > 0.55:
                    continue
            add_tree(region, x, y, h, random.uniform(0.85, 1.4), random.random() < (0.62 if h > 24 else 0.18))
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
for by, bk in ((-16.0, 1.0), (126.0, 0.8)):
    xc, w = river_center(by), river_half(by)
    span = w * 2 + 6
    bridges.append(box_geo(xc, by, 4.6, span, 2.4 * bk, 1.2))
    for tt in (-0.66, -0.28, 0.28, 0.66):
        bridges.append(box_geo(xc + tt * span, by, 0.4, 1.8 * bk, 2.2 * bk, 4.0))
make_obj('SM_bridge', *merge(bridges), C_DECK)

px, py = isle_center(ISLE_Y1 - 20), ISLE_Y1 - 20
h2, _, _ = field(px, py)
pav = []
for dx, dy in ((-4.4, -4.4), (4.4, -4.4), (4.4, 4.4), (-4.4, 4.4)):
    pav.append(box_geo(px + dx, py + dy, h2 + 4.6, 1.2, 1.2, 8.4))
pav.append(box_geo(px, py, h2 + 13.0, 15.0, 15.0, 1.4))
pav.append(box_geo(px, py, h2 + 14.4, 9.6, 9.6, 1.3))
pav.append(box_geo(px, py, h2 + 15.7, 4.6, 4.6, 1.2))
make_obj('SM_pavilion', *merge(pav), C_DECK)

rocks = []
for _ in range(26):
    y = random.uniform(Y0 + 30, Y1 - 30)
    xc, w = river_center(y), river_half(y)
    sgn = 1 if random.random() < 0.5 else -1
    x = xc + sgn * (w + random.uniform(-9.0, -1.0))
    r = random.uniform(2.0, 4.4)
    rocks.append(box_geo(x, y, -3.2, r * 1.8, r * 1.3, r * 0.9))
make_obj('SM_rocks', *merge(rocks), C_ROCK)

# ---------------------------------------------------------------- 远景环山（推到画外，边缘柔化）
def ridge(name, cx, cy, w, d, height, peaks, base_rgb, res=44, contrast=1.0, seed=1.0, margin=0.26):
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
            h = max(0.0, h + fbm(x, y, 0.05, 3, seed) * 0.015 * (0.2 + h))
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
        rough = fbm(vv.co.x, vv.co.y, 0.1, 3, seed * 3)
        s = t * (0.44 + rough * 0.22) * contrast + max(0.0, rough) * 0.11 \
            - (vv.co.y - ymin) / yspan * 0.16
        s = max(0.0, min(0.86, s))
        fv = 1.0 - s
        ca.data[i].color = (lin[0] * fv, lin[1] * fv, lin[2] * fv, 1.0)
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(MAT_INK)
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    return ob


RINGS = [
    ('SM_ridge_N1', -20, 528, 1500, 300, 104.0,
     [(0.20, 0.50, 0.85, 0.11, 0.30), (0.50, 0.50, 0.55, 0.10, 0.26), (0.80, 0.52, 0.95, 0.11, 0.30)],
     (0.726, 0.806, 0.770), 0.46, 0.34),
    ('SM_ridge_N2', 10, 430, 1150, 230, 92.0,
     [(0.26, 0.50, 1.0, 0.13, 0.30), (0.62, 0.52, 0.72, 0.12, 0.28), (0.86, 0.50, 0.5, 0.10, 0.26)],
     (0.664, 0.752, 0.712), 0.70, 0.30),
    ('SM_ridge_W', -272, -20, 240, 1300, 138.0,
     [(0.46, 0.22, 0.9, 0.26, 0.11), (0.50, 0.52, 1.0, 0.24, 0.13), (0.52, 0.80, 0.7, 0.22, 0.11)],
     (0.694, 0.772, 0.736), 0.52, 0.24),
    ('SM_ridge_E', 286, -40, 240, 1200, 120.0,
     [(0.44, 0.28, 0.9, 0.24, 0.12), (0.50, 0.60, 1.0, 0.24, 0.13), (0.54, 0.86, 0.6, 0.22, 0.10)],
     (0.720, 0.794, 0.756), 0.48, 0.24),
]
for (nm, cx, cy, w, d, hh, peaks, col, ct, mg) in RINGS:
    ridge(nm, cx, cy, w, d, hh, peaks, col, res=48, contrast=ct, seed=hash(nm) % 61 + 2.0, margin=mg)


def make_outline(ob, thick):
    import bmesh
    me = ob.data.copy()
    me.name = ob.name + '_ol'
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    for vv in bm.verts:
        vv.co = vv.co + vv.normal * thick
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    while me.color_attributes:
        me.color_attributes.remove(me.color_attributes[0])
    ol = bpy.data.objects.new(ob.name + '_ol', me)
    bpy.context.scene.collection.objects.link(ol)
    me.materials.clear()
    me.materials.append(MAT_OL)
    return ol


for o in list(bpy.data.objects):
    if False:
        make_outline(o, 0.9)

# 预览用水面（导出时按 PRE_ 前缀剔除）
wv, wf = box_geo(0.0, 0.0, -0.30, 2400.0, 2400.0, 0.30)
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
scene.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\or2.png'
bpy.ops.render.render(write_still=True)

bpy.ops.wm.save_as_mainfile(filepath=r'D:\myTest\vue3-element-app\scripts\blender\ink_orange\orange_isle.blend')
print('STEP2_DONE')
