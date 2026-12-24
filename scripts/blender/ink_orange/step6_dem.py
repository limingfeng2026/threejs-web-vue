# -*- coding: utf-8 -*-
"""《水墨橘子洲》step6：用真实 DEM 高程场（AWS terrarium z13）重建湘江、橘子洲与岳麓山"""
import bpy
import os
import math
import random
import numpy as np
from mathutils import Vector, noise

random.seed(20261224)
np.random.seed(20261224)
scene = bpy.context.scene
for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob, do_unlink=True)

DEM = r'D:\myTest\vue3-element-app\scripts\blender\ink_orange\dem\grid.npz'
g = np.load(DEM)
T, D, W, ISLE = g['terr'], g['dist'], g['water'], g['isle']
N = T.shape[0]

WORLD = 1000.0            # 世界边长（单位），覆盖约 12.2km
UPM = 12200.0 / WORLD     # 每单位米数
VEX = 7.5                 # 垂直夸张倍数
KZ = VEX / UPM
WL = 28.0                 # 水面高程（米）
RIVER_Z = -3.0            # 河床 z
CROP_Y0 = 0               # 网格行 0 = 北


def smoothstep(a, b, t):
    if b <= a:
        return 0.0 if t < a else 1.0
    t = max(0.0, min(1.0, (t - a) / (b - a)))
    return t * t * (3 - 2 * t)


def s2l(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def fbm(x, y, scale, octaves=3, seed=0.0):
    v, amp, freq = 0.0, 1.0, scale
    for _ in range(octaves):
        v += noise.noise(Vector((x * freq + seed, y * freq - seed, seed + 11.3))) * amp
        amp *= 0.5
        freq *= 2.1
    return v


def gx(i):
    return (i / (N - 1) - 0.5) * WORLD


def gy(j):
    return (0.5 - j / (N - 1)) * WORLD


def bilinear(a, fx, fy):
    """fx,fy 为 [0,1] 归一化网格坐标"""
    x = max(0.0, min(N - 1.001, fx * (N - 1)))
    y = max(0.0, min(N - 1.001, fy * (N - 1)))
    i0, j0 = int(x), int(y)
    tx, ty = x - i0, y - j0
    v = (a[j0, i0] * (1 - tx) * (1 - ty) + a[j0, i0 + 1] * tx * (1 - ty)
         + a[j0 + 1, i0] * (1 - tx) * ty + a[j0 + 1, i0 + 1] * tx * ty)
    return float(v)


def sample(x, y):
    fx = (x / WORLD + 0.5)
    fy = (0.5 - y / WORLD)
    return bilinear(T, fx, fy), bilinear(D, fx, fy), bilinear(W, fx, fy), bilinear(ISLE, fx, fy)


def cell_z(h, dd, w):
    """陆地永远高于水面，只有掩膜内的江面下沉"""
    if w > 0.5:
        return RIVER_Z
    raw = max((h - WL) * KZ, 1.2)
    return max(RIVER_Z + (raw - RIVER_Z) * smoothstep(0.0, 26.0, dd), 1.2)


def ground_z(x, y):
    """世界坐标处的地面高度"""
    h, dd, w, isle = sample(x, y)
    return cell_z(h, dd, w)


# ---------------------------------------------------------------- 材质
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

C_PAPER = (0.906, 0.867, 0.808)
C_SAND = (0.700, 0.668, 0.590)
C_BANK = (0.560, 0.556, 0.500)
C_BED = (0.470, 0.520, 0.505)
C_GRASS = (0.470, 0.548, 0.470)
C_GRASS2 = (0.516, 0.582, 0.502)
C_HILL = (0.336, 0.436, 0.402)
C_MOSS = (0.222, 0.306, 0.286)
C_DEEP = (0.140, 0.202, 0.198)
C_BARK = (0.200, 0.184, 0.166)
C_LEAF = (0.132, 0.184, 0.166)
C_LEAF2 = (0.184, 0.242, 0.220)
C_WATER = (0.640, 0.686, 0.678)

PAPER_LIN = s2l(C_PAPER)
MIST_LIN = s2l((0.945, 0.930, 0.890))


def atmos(y, z):
    """空气透视：越远越高越淡"""
    a = smoothstep(180.0, 620.0, y) * 0.46 + smoothstep(-40.0, 200.0, y) * 0.06
    a += smoothstep(60.0, 130.0, z) * 0.10
    return min(0.92, a)


# ---------------------------------------------------------------- 地形
verts, colors, faces = [], [], []
HMAX = 0.0
for j in range(N):
    for i in range(N):
        x, y = gx(i), gy(j)
        dd = D[j, i]
        z = cell_z(T[j, i], dd, W[j, i])
        # 细节起伏（笔触感）
        z += fbm(x, y, 0.022, 3, 3.7) * 1.9 * smoothstep(0.0, 30.0, dd) * (0.0 if W[j, i] > 0.5 else 1.0)
        verts.append((x, y, z))
        HMAX = max(HMAX, z)
ZMAX = max(HMAX, 1.0)

for j in range(N):
    for i in range(N):
        x, y = gx(i), gy(j)
        z = verts[j * N + i][2]
        dd = D[j, i]
        w = W[j, i]
        isle = ISLE[j, i] > 0.5

        i0, i1 = max(0, i - 1), min(N - 1, i + 1)
        j0, j1 = max(0, j - 1), min(N - 1, j + 1)
        dzx = (verts[j * N + i1][2] - verts[j * N + i0][2]) / max(1e-3, (gx(i1) - gx(i0)))
        dzy = (verts[j1 * N + i][2] - verts[j0 * N + i][2]) / max(1e-3, (gy(j1) - gy(j0)))
        slope = math.hypot(dzx, dzy)

        rough = fbm(x, y, 0.06, 3, 2.9)
        broad = fbm(x, y, 0.012, 2, 5.5)
        t = smoothstep(2.0, 78.0, z)

        if t < 0.18:
            land_rgb = C_GRASS if broad < 0.02 else C_GRASS2
        elif t < 0.46:
            land_rgb = C_HILL
        elif t < 0.74:
            land_rgb = C_MOSS
        else:
            land_rgb = C_DEEP

        if z < -0.8:
            lin = s2l(C_BED)
        else:
            # 岸线：沙带 → 岸 → 植被
            sandk = 1.0 - smoothstep(10.0, 46.0, dd)
            bankk = 1.0 - smoothstep(46.0, 130.0, dd)
            base = s2l(land_rgb)
            if sandk > 0.01:
                a1 = s2l(C_SAND)
                base = tuple(a1[k] * sandk + base[k] * (1 - sandk) for k in range(3))
            if bankk > 0.01:
                b1 = s2l(C_BANK)
                base = tuple(b1[k] * bankk + base[k] * (1 - bankk) for k in range(3))
            lin = base

        dark = 0.22 + 0.36 * (t ** 1.1) + 0.12 * max(0.0, rough) + 0.10 * min(1.0, slope * 2.2)
        if z > 2.0 and not isle:
            # 陡坡积墨
            dark += 0.16 * smoothstep(0.6, 2.2, slope)
        lit = max(-0.08, min(0.09, dzx * 0.02))
        if isle:
            dark *= 0.86
        f = max(0.28, min(1.0, 1.0 - dark + lit))

        a = atmos(y, z)
        colors.append((lin[0] * f * (1 - a) + MIST_LIN[0] * a,
                       lin[1] * f * (1 - a) + MIST_LIN[1] * a,
                       lin[2] * f * (1 - a) + MIST_LIN[2] * a, 1.0))

for j in range(N - 1):
    for i in range(N - 1):
        a = j * N + i
        faces.append((a, a + 1, a + N + 1, a + N))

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
print('terrain verts', len(verts), 'zmax', round(ZMAX, 1))

# ---------------------------------------------------------------- 树
REGION = {k: {'v': [], 'f': [], 'c': []} for k in ('west', 'east', 'isle')}


def tube_into(r, p0, p1, r0, r1, col, seg=5):
    gg = REGION[r]
    a, b = Vector(p0), Vector(p1)
    av = (b - a)
    if av.length < 1e-6:
        return
    av.normalize()
    up = Vector((0, 0, 1)) if abs(av.z) < 0.95 else Vector((0, 1, 0))
    side = av.cross(up).normalized()
    up2 = side.cross(av).normalized()
    off = len(gg['v'])
    for p, rr in ((a, r0), (b, r1)):
        for k in range(seg):
            ang = 2 * math.pi * k / seg
            gg['v'].append(tuple(p + side * (math.cos(ang) * rr) + up2 * (math.sin(ang) * rr)))
            gg['c'].append(col)
    for k in range(seg):
        gg['f'].append((off + k, off + (k + 1) % seg, off + seg + (k + 1) % seg, off + seg + k))


def blob_into(r, cx, cy, cz, rad, sq, col, seg=9, ring=5, jitter=0.2):
    gg = REGION[r]
    off = len(gg['v'])
    for jj in range(ring + 1):
        phi = math.pi * jj / ring
        for k in range(seg):
            th = 2 * math.pi * k / seg
            kk = 1.0 + noise.noise(Vector((math.cos(th) * 2.3 + cx * 0.1, math.sin(th) * 2.3,
                                           phi * 1.9 + cy * 0.1))) * jitter
            gg['v'].append((cx + math.sin(phi) * math.cos(th) * rad * kk,
                            cy + math.sin(phi) * math.sin(th) * rad * kk,
                            cz + math.cos(phi) * rad * sq * kk))
            gg['c'].append(col)
    for jj in range(ring):
        for k in range(seg):
            a = off + jj * seg + k
            b = off + jj * seg + (k + 1) % seg
            c = off + (jj + 1) * seg + (k + 1) % seg
            d = off + (jj + 1) * seg + k
            gg['f'].append((a, b, c, d))


def add_tree(region, x, y, z, scale=1.0, pine=False):
    jj = random.uniform(0.86, 1.14)
    aa = min(atmos(y, z), 0.3)
    mix = lambda c: (c[0] * (1 - aa) + MIST_LIN[0] * aa,
                     c[1] * (1 - aa) + MIST_LIN[1] * aa,
                     c[2] * (1 - aa) + MIST_LIN[2] * aa)
    bark = s2l(C_BARK)
    leaf = s2l(C_LEAF if random.random() < 0.62 else C_LEAF2)
    bark = tuple(v * jj for v in mix(bark))
    leaf = tuple(v * jj for v in mix(leaf))
    hgt = (5.6 if pine else 4.2) * scale * random.uniform(0.82, 1.2)
    r0 = 0.24 * scale
    tube_into(region, (x, y, z - 0.7), (x, y, z + hgt * 0.6), r0, r0 * 0.55, bark)
    if pine:
        for k in range(3):
            blob_into(region, x, y, z + hgt * (0.48 + k * 0.22),
                      (1.95 - k * 0.44) * scale, 0.58, leaf, 7, 4, 0.24)
    else:
        blob_into(region, x, y, z + hgt * 0.78, 2.2 * scale, 0.86, leaf, 8, 5)
        blob_into(region, x + random.uniform(-0.9, 0.9) * scale, y + random.uniform(-0.9, 0.9) * scale,
                  z + hgt * 0.96, 1.55 * scale, 0.84, leaf, 7, 4)


def place(region, count, tries, ok):
    n = 0
    for _ in range(tries):
        if n >= count:
            break
        x = random.uniform(-WORLD * 0.5, WORLD * 0.5)
        y = random.uniform(-WORLD * 0.44, WORLD * 0.5)
        h, dd, w, isle = sample(x, y)
        if w > 0.5:
            continue
        z = ground_z(x, y)
        if not ok(dd, z, isle, w, x, y):
            continue
        add_tree(region, x, y, z, random.uniform(0.8, 1.5), random.random() < 0.55)
        n += 1
    print(region, 'trees', n)


def grove(x, y):
    """成片林：fbm 控制疏密，避免均匀撒点"""
    return max(0.0, fbm(x, y, 0.012, 3, 9.1)) + 0.35


# 西岸岳麓山：越高越密、循沟壑成片
place('west', 980, 60000,
      lambda dd, z, isle, w, x, y: (not isle) and z > 1.0
      and random.random() < (0.16 + 0.72 * smoothstep(2.0, 58.0, z)) * grove(x, y))
# 东岸：疏林台地
place('east', 430, 40000,
      lambda dd, z, isle, w, x, y: (not isle) and z > 0.8 and random.random() < 0.30 * grove(x, y))

# 橘子洲：按洲身像素直接撒点
iy, ix = np.where(ISLE > 0.5)
n_isle = 0
for _ in range(3000):
    if n_isle >= 340:
        break
    k = random.randrange(len(iy))
    x = gx(ix[k]) + random.uniform(-0.5, 0.5)
    y = gy(iy[k]) + random.uniform(-0.5, 0.5)
    add_tree('isle', x, y, ground_z(x, y), random.uniform(0.7, 1.2), random.random() < 0.4)
    n_isle += 1
print('isle trees', n_isle)

for region, gg in REGION.items():
    if not gg['v']:
        continue
    me2 = bpy.data.meshes.new('SM_trees_' + region)
    me2.from_pydata(gg['v'], [], gg['f'])
    me2.update()
    ca2 = me2.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    for i, c in enumerate(gg['c']):
        ca2.data[i].color = (c[0], c[1], c[2], 1.0)
    for p in me2.polygons:
        p.use_smooth = True
    me2.materials.append(MAT_INK)
    ob = bpy.data.objects.new('SM_trees_' + region, me2)
    scene.collection.objects.link(ob)
    print(region, len(gg['v']), 'verts')


# ---------------------------------------------------------------- 远景山（补天边，遮住网格北缘）
def ridge(name, cx, cy, w, d, height, peaks, base_rgb, res=54, margin=0.28, seed=1.0):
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
            h = max(0.0, h + fbm(x, y, 0.04, 3, seed) * 0.06 * (0.2 + h))
            v.append((x, y, h * height - 2.0))
    for j in range(res):
        for i in range(res):
            a = j * (res + 1) + i
            f.append((a, a + 1, a + res + 2, a + res + 1))
    me3 = bpy.data.meshes.new(name)
    me3.from_pydata(v, [], f)
    me3.update()
    ca3 = me3.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    lin = s2l(base_rgb)
    zmax = max(pp.co.z for pp in me3.vertices) or 1.0
    for i, vv in enumerate(me3.vertices):
        t = max(0.0, min(1.0, vv.co.z / zmax))
        rough = fbm(vv.co.x, vv.co.y, 0.08, 3, seed * 3)
        s = 0.14 + t * (0.5 + rough * 0.22) + max(0.0, rough) * 0.1
        s = max(0.0, min(0.82, s))
        fv = 1.0 - s
        ca3.data[i].color = (lin[0] * fv, lin[1] * fv, lin[2] * fv, 1.0)
    for p in me3.polygons:
        p.use_smooth = True
    me3.materials.append(MAT_INK)
    ob3 = bpy.data.objects.new(name, me3)
    scene.collection.objects.link(ob3)


ridge('SM_far_a', -120.0, 690.0, 1500.0, 420.0, 150.0,
      [(0.30, 0.5, 0.9, 0.16, 0.30), (0.55, 0.42, 1.0, 0.18, 0.26),
       (0.78, 0.55, 0.8, 0.14, 0.28)], (0.62, 0.70, 0.66), margin=0.3, seed=3.0)
ridge('SM_far_b', 60.0, 980.0, 1900.0, 520.0, 210.0,
      [(0.25, 0.5, 0.85, 0.18, 0.30), (0.52, 0.46, 1.0, 0.2, 0.26),
       (0.74, 0.52, 0.9, 0.16, 0.28)], (0.70, 0.76, 0.73), margin=0.32, seed=7.0)

# ---------------------------------------------------------------- 预览水面（导出时按 PRE_ 剔除）
def make_obj(name, v, f, col):
    me4 = bpy.data.meshes.new(name)
    me4.from_pydata(v, [], f)
    me4.update()
    ca4 = me4.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    lin = s2l(col)
    for i in range(len(me4.vertices)):
        ca4.data[i].color = (lin[0], lin[1], lin[2], 1.0)
    me4.materials.append(MAT_INK)
    ob4 = bpy.data.objects.new(name, me4)
    scene.collection.objects.link(ob4)
    return ob4


# 水面只按真实江道掩膜生成，不铺到画外
wv, wf = [], []
wmap = {}
for j in range(N):
    for i in range(N):
        if W[j, i] > 0.45:
            wmap[(j, i)] = len(wv)
            wv.append((gx(i), gy(j), -0.25))
for (j, i), k in wmap.items():
    if (j, i + 1) in wmap and (j + 1, i) in wmap and (j + 1, i + 1) in wmap:
        wf.append((k, wmap[(j, i + 1)], wmap[(j + 1, i + 1)], wmap[(j + 1, i)]))
make_obj('PRE_water', wv, wf, C_WATER)
print('water quads', len(wf))

# ---------------------------------------------------------------- 相机与渲染
cam_data = bpy.data.cameras.new('CAM_ink')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 760.0
cam_data.clip_start = 1.0
cam_data.clip_end = 8000.0
cam = bpy.data.objects.new('CAM_ink', cam_data)
cam.location = (-40.0, -520.0, 190.0)
cam.rotation_euler = (math.radians(72.0), 0.0, math.radians(-2.0))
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
out = os.path.join(os.environ.get('TEMP', 'C:\\Temp'), 'ink', 'or6.png')
scene.render.filepath = out
bpy.ops.render.render(write_still=True)

bpy.ops.wm.save_as_mainfile(filepath=r'D:\myTest\vue3-element-app\scripts\blender\ink_orange\orange_isle.blend')
print('STEP6_DONE', out)
