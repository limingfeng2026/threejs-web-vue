# -*- coding: utf-8 -*-
"""《秋江小景》v2 · 步骤4：乌篷小船 + 前景岩石坡 + 杂草"""
import bpy
import math
import random
from mathutils import Vector, noise

random.seed(20261226)
coll = bpy.context.collection
scene = bpy.context.scene


def s2l(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


C_ROCK = (0.545, 0.510, 0.440)
C_ROCK_D = (0.360, 0.345, 0.310)
C_SOIL = (0.700, 0.622, 0.498)
C_GRASS = (0.255, 0.320, 0.235)
C_BOAT = (0.520, 0.360, 0.230)
C_DECK = (0.640, 0.470, 0.310)
C_CANOPY = (0.520, 0.412, 0.268)
C_INK = (0.140, 0.155, 0.165)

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


def uv_sphere(cx, cy, cz, rx, ry, rz, seg=10, ring=7, jitter=0.0, seed=0.0):
    v = []
    for j in range(ring + 1):
        phi = math.pi * j / ring
        for i in range(seg):
            th = 2 * math.pi * i / seg
            k = 1.0
            if jitter:
                k += noise.noise(Vector((math.cos(th) * 2.1 + seed, math.sin(th) * 2.1, phi * 1.7))) * jitter
            v.append((cx + math.sin(phi) * math.cos(th) * rx * k,
                      cy + math.sin(phi) * math.sin(th) * ry * k,
                      cz + math.cos(phi) * rz * k))
    f = []
    for j in range(ring):
        for i in range(seg):
            a = j * seg + i
            b = j * seg + (i + 1) % seg
            c = (j + 1) * seg + (i + 1) % seg
            d = (j + 1) * seg + i
            f.append((a, b, c, d))
    return v, f


# ---------------------------------------------------------------- 乌篷小船
def boat(x, y, z, L=18.0, W=5.6, H=3.2, rot=0.0):
    NS = 16          # 横向分段
    wid = [-1.0, -0.62, 0.0, 0.62, 1.0]   # 截面横向位置系数
    prof = [0.94, 0.42, 0.0, 0.42, 0.94]  # 对应下沉量（0 = 龙骨最低）

    verts = []
    for i in range(NS + 1):
        t = i / NS
        sx = (t - 0.5) * L
        taper = math.sin(math.pi * (0.06 + 0.88 * t)) ** 0.42
        hw = W * 0.5 * (0.16 + 0.84 * taper)
        hz = H * (0.55 + 0.75 * taper)
        lift = H * 0.30 * (abs(t - 0.5) * 2.0) ** 2.6
        for j in range(5):
            verts.append((sx, wid[j] * hw, lift + hz * (1.0 - prof[j])))

    faces = []
    for i in range(NS):
        for j in range(4):
            a = i * 5 + j
            faces.append((a, a + 1, a + 6, a + 5))

    ob = new_mesh('SM_boat_hull', verts, faces, C_BOAT,
                  shade=lambda co: 0.18 + max(0.0, fbm((co.x, co.y, 1.7), 0.4, 2)) * 0.28)
    ob.location = (x, y, z)
    ob.rotation_euler = (0, 0, rot)

    # 船板：船舷内侧一片淡色木面，让船“有内容”
    dv, df = [], []
    NA, NC = 14, 6
    for i in range(NA + 1):
        ax = -L * 0.30 + (L * 0.62) * i / NA
        t = (ax / L) + 0.5
        taper = math.sin(math.pi * (0.06 + 0.88 * t)) ** 0.42
        hw = W * 0.5 * (0.16 + 0.84 * taper) * 0.72
        lift = H * 0.30 * (abs(t - 0.5) * 2.0) ** 2.6
        for k in range(NC + 1):
            dv.append((ax, -hw + 2 * hw * k / NC, lift + H * 0.30))
    for i in range(NA):
        for k in range(NC):
            a = i * (NC + 1) + k
            df.append((a, a + 1, a + NC + 2, a + NC + 1))
    o1 = new_mesh('SM_boat_deck', dv, df, C_DECK,
                  shade=lambda co: 0.10 + max(0.0, fbm((co.x, co.y, 2.9), 1.1, 2)) * 0.20)
    o1.location = (x, y, z)
    o1.rotation_euler = (0, 0, rot)

    # 编篷：明显拱起的半圆筒
    cv, cf = [], []
    NA, NC = 16, 9
    for i in range(NA + 1):
        ax = -L * 0.22 + (L * 0.40) * i / NA
        for k in range(NC + 1):
            a = math.pi * k / NC
            cv.append((ax, -W * 0.40 * math.cos(a), H * 0.50 + W * 0.52 * math.sin(a)))
    for i in range(NA):
        for k in range(NC):
            a = i * (NC + 1) + k
            cf.append((a, a + 1, a + NC + 2, a + NC + 1))
    o2 = new_mesh('SM_boat_canopy', cv, cf, C_CANOPY,
                  shade=lambda co: 0.12 + max(0.0, fbm((co.x, co.y, 5.5), 1.4, 2)) * 0.26)
    o2.location = (x, y, z)
    o2.rotation_euler = (0, 0, rot)

    # 船头船尾各一人：细长墨影 + 头
    pp = []
    for px in (-L * 0.40, L * 0.36):
        t = (px / L) + 0.5
        taper = math.sin(math.pi * (0.06 + 0.88 * t)) ** 0.42
        base_z = H * 0.30 + H * (0.55 + 0.75 * taper) * 0.30
        pp.append(tube((px, 0, base_z), (px, 0, base_z + 2.1), 0.26, 0.18, seg=6))
        v, f = uv_sphere(px, 0, base_z + 2.38, 0.30, 0.30, 0.33, seg=8, ring=6)
        pp.append((v, f))
    pv, pf = merge(pp)
    o3 = new_mesh('SM_boat_crew', pv, pf, C_INK, shade=lambda co: 0.08)
    o3.location = (x, y, z)
    o3.rotation_euler = (0, 0, rot)


boat(-6.0, 44.0, 0.02, L=21.0, W=4.5, H=2.5, rot=0.09)

# ---------------------------------------------------------------- 前景土坡
def mound(name, cx, cy, rx, ry, top, base_rgb, res=34, seed=1.0):
    verts, faces = [], []
    for j in range(res + 1):
        for i in range(res + 1):
            u, v = i / res, j / res
            x = cx + (u - 0.5) * 2 * rx
            y = cy + (v - 0.5) * 2 * ry
            rr = math.sqrt(((u - 0.5) * 2) ** 2 + ((v - 0.5) * 2) ** 2)
            wob = fbm((x * 0.06, y * 0.06, seed), 1.0, 2)
            k = max(0.0, 1.0 - rr * (1.02 + wob * 0.22))
            h = top * (k ** 0.55) - 1.8 * max(0.0, 1.0 - k * 9.0)
            verts.append((x, y, h))
    for j in range(res):
        for i in range(res):
            a = j * (res + 1) + i
            faces.append((a, a + 1, a + res + 2, a + res + 1))
    new_mesh(name, verts, faces, base_rgb,
             shade=lambda co, sd=seed: 0.10 + max(0.0, fbm((co.x, co.y, sd + 7), 0.10, 2)) * 0.30)


mound('SM_front_bank', -54.0, 6.0, 64.0, 30.0, 4.2, C_SOIL, seed=4.4)
mound('SM_front_bank_b', 18.0, -8.0, 32.0, 18.0, 2.4, C_SOIL, seed=9.1)

# 前景圆石：赭灰带墨，半埋在土里
for idx, (px, py, rx, ry, rz, sd) in enumerate([
        (-76, 10, 8.5, 6.0, 4.4, 1.1), (-60, 4, 10.0, 7.0, 5.0, 2.3),
        (-45, 12, 6.5, 5.0, 3.4, 3.7), (-88, 18, 6.0, 4.8, 3.0, 4.9),
        (-31, 0, 7.0, 5.4, 3.8, 6.1), (-16, 6, 4.6, 3.8, 2.4, 7.3),
        (-68, 24, 5.0, 4.0, 2.6, 8.5)]):
    v, f = uv_sphere(px, py, rz * 0.32, rx, ry, rz * 1.55, seg=18, ring=12, jitter=0.24, seed=sd)
    new_mesh('SM_front_rock_%d' % idx, v, f, C_ROCK if idx % 3 else C_ROCK_D,
             shade=lambda co, s=sd: 0.24 + max(0.0, fbm((co.x, co.y, s), 0.32, 2)) * 0.50)

# ---------------------------------------------------------------- 杂草
gp = []
rnd = random.Random(313)
for _ in range(320):
    gx = rnd.uniform(-104, 46)
    gy = rnd.uniform(-16, 40)
    gh = rnd.uniform(1.4, 3.6)
    lean = rnd.uniform(-0.9, 0.9)
    gp.append(tube((gx, gy, 0.2), (gx + lean, gy + lean * 0.6, gh), 0.17, 0.030, seg=3))
gv, gf = merge(gp)
new_mesh('SM_grass', gv, gf, C_GRASS, shade=lambda co: 0.14)

path = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p4.png'
scene.render.filepath = path
bpy.ops.render.render(write_still=True)
print('STEP4_OK', path)
