# -*- coding: utf-8 -*-
"""《秋江小景》v2 · 步骤3：左岸台地 + 村居 + 红枫/枯树/常绿 + 沙洲村居"""
import bpy
import math
import random
from mathutils import Vector, noise

random.seed(20261225)
coll = bpy.context.collection
scene = bpy.context.scene


def s2l(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


C_WALL = (0.938, 0.922, 0.882)
C_ROOF = (0.145, 0.155, 0.168)
C_FOUND = (0.560, 0.545, 0.510)
C_BARK = (0.250, 0.210, 0.175)
C_LEAF_RED = (0.760, 0.280, 0.130)
C_PINE = (0.195, 0.270, 0.215)
C_MOSS = (0.145, 0.205, 0.170)
C_GROUND = (0.780, 0.700, 0.570)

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


def box_geo(cx, cy, cz, sx, sy, sz):
    hx, hy = sx / 2, sy / 2
    v = [(cx - hx, cy - hy, cz), (cx + hx, cy - hy, cz), (cx + hx, cy + hy, cz), (cx - hx, cy + hy, cz),
         (cx - hx, cy - hy, cz + sz), (cx + hx, cy - hy, cz + sz),
         (cx + hx, cy + hy, cz + sz), (cx - hx, cy + hy, cz + sz)]
    f = [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return v, f


# ---------------------------------------------------------------- 左岸台地
def platform(name, cx, cy, rx, ry, top, res=40, seed=1.0):
    verts, faces = [], []
    for j in range(res + 1):
        for i in range(res + 1):
            u, v = i / res, j / res
            x = cx + (u - 0.5) * 2 * rx
            y = cy + (v - 0.5) * 2 * ry
            rr = math.sqrt(((u - 0.5) * 2) ** 2 + ((v - 0.5) * 2) ** 2)
            wob = fbm((x * 0.05, y * 0.05, seed), 1.0, 2)
            k = max(0.0, 1.0 - rr * (1.02 + wob * 0.16))
            h = top * (k ** 0.55) - 1.8 * max(0.0, 1.0 - k * 9.0)
            verts.append((x, y, h))
    for j in range(res):
        for i in range(res):
            a = j * (res + 1) + i
            faces.append((a, a + 1, a + res + 2, a + res + 1))
    new_mesh(name, verts, faces, C_GROUND,
             shade=lambda co: 0.05 + max(0.0, fbm((co.x, co.y, 3.1), 0.10, 2)) * 0.30)


platform('SM_bank_left', -56, 56, 46, 28, 3.2, seed=2.2)

# ---------------------------------------------------------------- 民居
def house(name, x, y, z, w, d, h, rot=0.0):
    rh = h * 0.44
    parts = [(box_geo(0, 0, 0, w * 1.06, d * 1.06, h * 0.16), C_FOUND, lambda co: 0.34),
             (box_geo(0, 0, h * 0.16, w, d, h * 0.84), C_WALL, lambda co: 0.02)]
    hx, hy = w / 2 * 1.10, d / 2 * 1.10
    rv = [(-hx, -hy, h), (hx, -hy, h), (hx, hy, h), (-hx, hy, h),
          (0, -hy, h + rh), (0, hy, h + rh)]
    rf = [(0, 1, 4), (1, 2, 5, 4), (2, 3, 5), (3, 0, 4, 5), (0, 3, 2, 1)]
    parts.append(((rv, rf), C_ROOF, lambda co, r=rh: 0.12 if co.z > h + r * 0.55 else 0.0))

    for suffix, (geo, rgb, sh) in zip(('_found', '_body', '_roof'), parts):
        pv, pf = geo
        ob = new_mesh(name + suffix, pv, pf, rgb, shade=sh, smooth=False)
        ob.location = (x, y, z)
        ob.rotation_euler = (0, 0, rot)


house('SM_house_L1', -74.0, 50.0, 1.4, 15.0, 11.0, 7.0, rot=0.14)
house('SM_house_L2', -55.0, 57.0, 1.8, 17.5, 12.0, 8.0, rot=-0.20)
house('SM_house_L3', -36.0, 48.0, 1.2, 13.0, 10.0, 6.4, rot=0.30)
house('SM_house_R1', 42.0, 140.0, 1.7, 14.5, 10.5, 6.8, rot=0.10)
house('SM_house_R2', 58.0, 146.0, 1.8, 12.0, 9.0, 6.0, rot=-0.24)

# ---------------------------------------------------------------- 树
def tree(name, x, y, z, height, kind='pine', seed=0.0, clusters=None):
    rnd = random.Random(int(seed * 100) + 3)
    parts = []
    trunk_r = height * 0.030

    def limb(p0, p1, r0, r1, depth):
        parts.append(tube(p0, p1, r0, r1, seg=5))
        if depth <= 0:
            return
        for k in range(2 if depth > 1 else 1):
            t = 0.52 + 0.36 * rnd.random()
            base = Vector(p0).lerp(Vector(p1), t)
            ang = rnd.uniform(0, math.pi * 2)
            spread = height * rnd.uniform(0.15, 0.30)
            tip = base + Vector((math.cos(ang) * spread, math.sin(ang) * spread * 0.75,
                                 height * rnd.uniform(0.10, 0.26)))
            limb(base, tip, (r1 if k else r0) * 0.66, r1 * 0.34, depth - 1)

    top = (x + rnd.uniform(-1.0, 1.0), y + rnd.uniform(-1.0, 1.0), z + height)
    limb((x, y, z), top, trunk_r, trunk_r * 0.48, 2)
    bv, bf = merge(parts)
    new_mesh(name + '_trunk', bv, bf, C_BARK,
             shade=lambda co: 0.24 + max(0.0, fbm((co.x, co.y, seed), 0.3, 2)) * 0.34)

    leaf_parts = []
    if kind == 'bare':
        for _ in range(16):
            a = rnd.uniform(0, math.pi * 2)
            d = rnd.uniform(0.4, 1.15) * height * 0.40
            lz = z + height * rnd.uniform(0.52, 0.98)
            v, f = tube((x, y, lz), (x + math.cos(a) * d, y + math.sin(a) * d * 0.55, lz + height * 0.16),
                        trunk_r * 0.34, trunk_r * 0.05, seg=4)
            leaf_parts.append((v, f))
        lv, lf = merge(leaf_parts)
        new_mesh(name + '_twig', lv, lf, C_BARK, shade=lambda co: 0.40)
        return

    colour = C_LEAF_RED if kind == 'red' else C_MOSS
    n = clusters or (58 if kind == 'red' else 12)
    reach = 0.52 if kind == 'red' else 0.34
    for i in range(n):
        a = rnd.uniform(0, math.pi * 2)
        rr = rnd.uniform(0.06, reach) * height
        lx = x + math.cos(a) * rr
        ly = y + math.sin(a) * rr * 0.72
        lz = z + height * rnd.uniform(0.36 if kind == 'red' else 0.52, 1.02)
        sc = height * rnd.uniform(0.020, 0.046)
        v, f = uv_sphere(lx, ly, lz, sc * 1.7, sc * 1.35, sc, seg=8, ring=6, jitter=0.36, seed=seed + i)
        leaf_parts.append((v, f))
    lv, lf = merge(leaf_parts)
    new_mesh(name + '_leaf', lv, lf, colour,
             shade=lambda co: 0.08 + max(0.0, fbm((co.x, co.y, seed + 2), 0.5, 2)) * 0.30)


tree('SM_tree_red', -50.0, 62.0, 2.6, 27.0, 'red', seed=1.4)
tree('SM_tree_red_s', -33.0, 55.0, 2.2, 17.0, 'red', seed=3.1, clusters=24)
tree('SM_tree_bare', -78.0, 58.0, 2.4, 21.0, 'bare', seed=5.2)
tree('SM_tree_bare_s', -26.0, 40.0, 1.6, 14.0, 'bare', seed=6.4)
tree('SM_tree_pine', -64.0, 68.0, 2.8, 17.0, 'pine', seed=2.2)
tree('SM_tree_pine_s', -20.0, 60.0, 2.0, 12.0, 'pine', seed=8.1)
tree('SM_tree_shoal', 30.0, 150.0, 2.4, 13.0, 'pine', seed=4.4)
tree('SM_tree_shoal_b', 68.0, 152.0, 2.2, 10.0, 'pine', seed=7.7)

path = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p3.png'
scene.render.filepath = path
bpy.ops.render.render(write_still=True)
print('STEP3_OK', path)
