# -*- coding: utf-8 -*-
"""《水墨橘子洲》步骤1：湘江河道 + 两岸陆地 + 橘子洲岛 + 山峦树林 + 石桥亭台"""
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

C_SAND = (0.795, 0.720, 0.580)
C_BANK = (0.690, 0.690, 0.585)
C_GRASS = (0.605, 0.680, 0.548)
C_MOSS = (0.400, 0.520, 0.430)
C_HILL = (0.470, 0.600, 0.520)
C_BARK = (0.245, 0.215, 0.185)
C_LEAF = (0.205, 0.285, 0.235)
C_LEAF2 = (0.255, 0.350, 0.285)
C_ROCK = (0.545, 0.545, 0.520)
C_DECK = (0.235, 0.240, 0.235)

# ---------------------------------------------------------------- 河道与地形场
def river_center(y):
    return 15.0 * math.sin(y * 0.0041) + 6.0 * math.sin(y * 0.0105 + 0.6)


def river_half(y):
    return 47.0 + 7.0 * math.sin(y * 0.0088 + 1.2)


ISLE_Y0, ISLE_Y1 = -122.0, 74.0


def isle_half(y):
    t = (y - ISLE_Y0) / (ISLE_Y1 - ISLE_Y0)
    if t <= 0 or t >= 1:
        return -1.0, 0.0
    return 13.8 * (math.sin(math.pi * t) ** 0.60), t


def isle_center(y):
    t = (y - ISLE_Y0) / (ISLE_Y1 - ISLE_Y0)
    return river_center(y) - 2.0 + 3.4 * math.sin(t * 3.1)


MOUNTS = [
    (-120, -96, 52, 58, 66), (-88, -150, 42, 46, 58), (-152, -30, 46, 52, 48),
    (-70, -58, 26, 30, 26), (-168, 132, 58, 52, 40), (-118, 40, 34, 40, 30),
    (108, -62, 38, 44, 36), (140, -134, 44, 44, 32), (152, 96, 52, 58, 36),
    (96, 178, 38, 42, 26), (60, -200, 40, 34, 22), (-52, 196, 44, 36, 24),
]


def mount_h(x, y):
    h = 0.0
    for (cx, cy, sx, sy, amp) in MOUNTS:
        dx, dy = (x - cx) / sx, (y - cy) / sy
        h += amp * math.exp(-(dx * dx + dy * dy))
    return h


def field(x, y):
    """返回 (高度, 类型, 到岸距离)；类型: river/isle/land"""
    xc, w = river_center(y), river_half(y)
    d = abs(x - xc) - w
    hw, t = isle_half(y)
    if hw > 0:
        di = abs(x - isle_center(y)) - hw
        if di < 0:
            top = 2.8 + 2.0 * (math.sin(math.pi * t) ** 0.5) + fbm(x, y, 0.05, 2, 4.1) * 0.8
            return top, 'isle', di
    if d < 0:
        return -9.0, 'river', d
    base = 1.4 + 0.035 * d + fbm(x, y, 0.035, 3, 1.7) * 1.5
    gate = min(1.0, max(0.0, (d - 14.0) / 46.0))
    gate = gate * gate * (3 - 2 * gate)
    h = base + mount_h(x, y) * gate
    h += fbm(x, y, 0.09, 3, 7.3) * 1.1 * gate
    return max(0.6, h), 'land', d


# ---------------------------------------------------------------- 地形网格
X0, X1, Y0, Y1 = -196.0, 196.0, -238.0, 238.0
nx = ny = 250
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
vmap = {}
SX = (X1 - X0) / nx
SY = (Y1 - Y0) / ny


def vid(i, j):
    key = (i, j)
    if key in vmap:
        return vmap[key]
    x, y, h = xs[i], ys[j], H[j][i]
    isle = KIND[j][i] == 1
    d = DIST[j][i]
    gx = (H[j][min(nx, i + 1)] - H[j][max(0, i - 1)]) / (2 * SX)
    gy = (H[min(ny, j + 1)][i] - H[max(0, j - 1)][i]) / (2 * SY)
    slope = math.hypot(gx, gy)
    rough = fbm(x, y, 0.08, 3, 2.9)
    t = min(1.0, max(0.0, (h - 8.0) / 62.0))

    if isle:
        base = C_GRASS if abs(d) > 2.6 else C_SAND
    elif d < 9.0:
        base = C_SAND
    elif d < 17.0:
        base = C_BANK
    elif t < 0.12:
        base = C_GRASS
    elif t < 0.5:
        base = C_HILL
    else:
        base = C_MOSS
    lin = s2l(base)
    # 高处加墨、受光面提亮，靠岸描一道深墨
    dark = min(0.80, 0.46 * t + 0.20 * max(0.0, rough) + 0.16 * min(1.0, slope * 0.22))
    lit = max(-0.10, min(0.12, -gx * 0.012))
    if not isle and 0 <= d < 2.6:
        dark = min(0.86, dark + 0.34)
    if isle and abs(d) < 1.8:
        dark = min(0.78, dark + 0.24)
    f = max(0.16, 1.0 - dark + lit)
    colors.append((lin[0] * f, lin[1] * f, lin[2] * f, 1.0))
    vmap[key] = len(verts)
    verts.append((x, y, h))
    return vmap[key]


for j in range(ny):
    for i in range(nx):
        if any(KIND[jj][ii] == 2 for jj, ii in ((j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i))):
            continue
        faces.append((vid(i, j), vid(i + 1, j), vid(i + 1, j + 1), vid(i, j + 1)))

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
print('terrain verts', len(verts), 'faces', len(faces))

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
    bark = s2l(C_BARK)
    leaf = s2l(C_LEAF if random.random() < 0.62 else C_LEAF2)
    j = random.uniform(0.84, 1.16)
    leaf = (leaf[0] * j, leaf[1] * j, leaf[2] * j)
    bark = (bark[0] * j, bark[1] * j, bark[2] * j)
    hgt = (7.6 if pine else 5.4) * scale * random.uniform(0.82, 1.2)
    r0 = 0.30 * scale
    tube_into(region, (x, y, z - 0.8), (x, y, z + hgt * 0.62), r0, r0 * 0.55, bark)
    if pine:
        for k in range(3):
            blob_into(region, x, y, z + hgt * (0.50 + k * 0.22),
                      (2.6 - k * 0.58) * scale, 0.62, leaf, 7, 4, 0.22)
    else:
        blob_into(region, x, y, z + hgt * 0.80, 2.9 * scale, 0.88, leaf, 8, 5)
        blob_into(region, x + random.uniform(-1.2, 1.2) * scale, y + random.uniform(-1.2, 1.2) * scale,
                  z + hgt * 0.96, 2.1 * scale, 0.85, leaf, 7, 4)


def build_trees():
    total = 0
    for region, count, hmax in (('west', 230, 82.0), ('east', 190, 54.0), ('isle', 110, 8.0)):
        placed, guard = 0, 0
        while placed < count and guard < count * 24:
            guard += 1
            x = random.uniform(X0 + 8, X1 - 8)
            y = random.uniform(Y0 + 8, Y1 - 8)
            h, kind, d = field(x, y)
            if kind == 'river':
                continue
            if region == 'isle':
                if kind != 'isle' or d > -2.0:
                    continue
            else:
                if kind != 'land':
                    continue
                if (x < river_center(y)) != (region == 'west'):
                    continue
                if h < 1.6 or h > hmax or d < 6.5:
                    continue
                if h > 34 and random.random() > 0.5:
                    continue
            add_tree(region, x, y, h, random.uniform(0.85, 1.35), random.random() < (0.6 if h > 22 else 0.2))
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
def box_geo(cx, cy, cz, sx, sy, sz, z0=0.0):
    v = [(cx - sx / 2, cy - sy / 2, z0 + cz), (cx + sx / 2, cy - sy / 2, z0 + cz),
         (cx + sx / 2, cy + sy / 2, z0 + cz), (cx - sx / 2, cy + sy / 2, z0 + cz),
         (cx - sx / 2, cy - sy / 2, z0 + cz + sz), (cx + sx / 2, cy - sy / 2, z0 + cz + sz),
         (cx + sx / 2, cy + sy / 2, z0 + cz + sz), (cx - sx / 2, cy + sy / 2, z0 + cz + sz)]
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


# 两座跨江石桥（橘子洲大桥与北桥）
bridges = []
for by, bk in ((-30.0, 1.0), (104.0, 0.82)):
    xc, w = river_center(by), river_half(by)
    span = w * 2 + 26
    bridges.append(box_geo(xc, by, 3.2, span, 3.4 * bk, 1.5))
    for t in (-0.55, -0.18, 0.18, 0.55):
        px = xc + t * span
        bridges.append(box_geo(px, by, -1.0, 3.0 * bk, 4.2 * bk, 5.4))
make_obj('SM_bridge', *merge(bridges), C_DECK)

# 洲头亭台
px, py = isle_center(ISLE_Y1 - 12), ISLE_Y1 - 12
h2, _, _ = field(px, py)
pav = []
for dx, dy in ((-4.2, -4.2), (4.2, -4.2), (4.2, 4.2), (-4.2, 4.2)):
    pav.append(box_geo(px + dx, py + dy, h2 + 5.0, 1.1, 1.1, 8.0))
pav.append(box_geo(px, py, h2 + 13.4, 14.0, 14.0, 1.4))
pav.append(box_geo(px, py, h2 + 14.8, 9.0, 9.0, 1.3))
pav.append(box_geo(px, py, h2 + 16.1, 4.4, 4.4, 1.2))
make_obj('SM_pavilion', *merge(pav), C_DECK)


# 岸边礁石
rocks = []
for _ in range(34):
    y = random.uniform(Y0 + 30, Y1 - 30)
    xc, w = river_center(y), river_half(y)
    sgn = 1 if random.random() < 0.5 else -1
    x = xc + sgn * (w + random.uniform(-3.5, 7.0))
    h, kind, d = field(x, y)
    if kind == 'river':
        h = 1.0
    r = random.uniform(2.2, 5.4)
    rocks.append(box_geo(x, y, h - 1.2, r * 1.8, r * 1.3, r * 0.9))
make_obj('SM_rocks', *merge(rocks), C_ROCK)

# ---------------------------------------------------------------- 远景山脊（画外纵深）
def ridge(name, cx, cy, w, d, height, peaks, base_rgb, res=40, contrast=1.0, seed=1.0):
    v, f = [], []
    for j in range(res + 1):
        for i in range(res + 1):
            u, vv = i / res, j / res
            x = cx + (u - 0.5) * w
            y = cy + (vv - 0.5) * d
            h = 0.0
            for (ppx, ppy, amp, sx, sy) in peaks:
                h += amp * math.exp(-(((u - ppx) / sx) ** 2 + ((vv - ppy) / sy) ** 2))
            h *= min(1.0, min(u, 1 - u, vv, 1 - vv) * 2.2)
            h = max(0.0, h + fbm(x, y, 0.05, 3, seed) * 0.02 * (0.2 + h))
            v.append((x, y, h * height - 2.0))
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
        s = t * (0.46 + rough * 0.24) * contrast + max(0.0, rough) * 0.12 \
            - (vv.co.y - ymin) / yspan * 0.18
        s = max(0.0, min(0.88, s))
        fv = 1.0 - s
        ca.data[i].color = (lin[0] * fv, lin[1] * fv, lin[2] * fv, 1.0)
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(MAT_INK)
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    return ob


RINGS = [
    ('SM_ridge_N1', -40, 300, 300, 70, 62.0, [(0.28, 0.50, 0.85, 0.16, 0.34), (0.55, 0.52, 1.0, 0.18, 0.32),
                                              (0.80, 0.54, 0.6, 0.13, 0.30)], (0.720, 0.800, 0.760), 0.45),
    ('SM_ridge_N2', 30, 268, 240, 58, 54.0, [(0.32, 0.50, 1.0, 0.19, 0.33), (0.68, 0.54, 0.62, 0.15, 0.30)],
     (0.660, 0.750, 0.706), 0.66),
    ('SM_ridge_W', -260, 60, 120, 330, 78.0, [(0.50, 0.28, 0.9, 0.34, 0.16), (0.52, 0.60, 1.0, 0.30, 0.18)],
     (0.700, 0.775, 0.740), 0.5),
    ('SM_ridge_E', 268, -20, 120, 320, 66.0, [(0.48, 0.34, 0.9, 0.33, 0.17), (0.50, 0.66, 1.0, 0.30, 0.18)],
     (0.730, 0.800, 0.765), 0.45),
    ('SM_ridge_S', 10, -300, 300, 66, 58.0, [(0.30, 0.50, 0.9, 0.17, 0.33), (0.62, 0.52, 1.0, 0.17, 0.31)],
     (0.745, 0.815, 0.780), 0.42),
]
for (nm, cx, cy, w, d, hh, peaks, col, ct) in RINGS:
    ridge(nm, cx, cy, w, d, hh, peaks, col, res=40, contrast=ct, seed=hash(nm) % 61 + 2.0)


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
    if o.type == 'MESH' and 'ridge' in o.name and not o.name.endswith('_ol'):
        make_outline(o, 1.1)

# ---------------------------------------------------------------- 相机与渲染
cam_data = bpy.data.cameras.new('CAM_ink')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 470.0
cam = bpy.data.objects.new('CAM_ink', cam_data)
cam.location = (0.0, -520.0, 210.0)
cam.rotation_euler = (math.radians(72.0), 0.0, 0.0)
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
scene.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\or1.png'
bpy.ops.render.render(write_still=True)

bpy.ops.wm.save_as_mainfile(filepath=r'D:\myTest\vue3-element-app\scripts\blender\ink_orange\orange_isle.blend')
print('STEP1_DONE')

