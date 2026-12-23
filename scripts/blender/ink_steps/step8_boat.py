"""第8步：乌篷小船、远处斜向沙洲与小树林、岸边杂草。"""
import math
import random

import bpy

def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

from mathutils import Vector

C_HULL = (0.300, 0.255, 0.215)
C_HULL_D = (0.165, 0.145, 0.125)
C_CANOPY = (0.175, 0.170, 0.155)
C_MAST = (0.290, 0.250, 0.210)
C_SHOAL = (0.902, 0.878, 0.840)
C_SHOAL_D = (0.858, 0.832, 0.788)
C_GRASS = (0.400, 0.430, 0.330)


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


for ob in list(bpy.data.objects):
    if ob.name.startswith(("SM_boat", "SM_shoal", "SM_grass")):
        bpy.data.objects.remove(ob, do_unlink=True)


# ---------- 乌篷小船 ----------
def build_boat(cx, cy, cz, length=11.0, beam=3.4, height=1.9, rot=0.12):
    V, F = [], []
    NS, NR = 18, 8  # 沿船长采样、截面采样
    ca_, sa_ = math.cos(rot), math.sin(rot)

    def world(lx, ly, lz):
        return (cx + lx * ca_ - ly * sa_, cy + lx * sa_ + ly * ca_, cz + lz)

    for i in range(NS + 1):
        t = i / NS
        half_w = beam * 0.5 * (math.sin(math.pi * t) ** 0.55)
        half_h = height * (0.55 + 0.45 * math.sin(math.pi * t) ** 0.7)
        lx = (t - 0.5) * length
        for k in range(NR + 1):
            a = math.pi * k / NR
            ly = -math.cos(a) * half_w
            tip_up = 0.9 * max(0.0, (abs(t - 0.5) * 2 - 0.55)) ** 1.5 * 2.2
            lz = math.sin(a) * half_h * 0.85 - 0.35 + tip_up * math.cos(a * 0.5)
            V.append(world(lx, ly, lz))
    for i in range(NS):
        for k in range(NR):
            a = i * (NR + 1) + k
            b = a + NR + 1
            F.append((a, a + 1, b + 1, b))

    def hull_col(co):
        t = max(0.0, min(1.0, (co.z - cz) / height))
        k = 0.72 + 0.34 * t
        return tuple(min(1.0, C_HULL[i] * k + C_HULL_D[i] * (1 - k) * 0.4) for i in range(3))

    mesh_from("SM_boat_hull", V, F, hull_col)

    # 船篷：半圆筒
    V2, F2 = [], []
    CL, CRAD, NSEG, NARC = 6.6, 1.65, 10, 12
    for i in range(NSEG + 1):
        t = i / NSEG
        lx = (t - 0.5) * CL + 0.6
        taper = math.sin(math.pi * t) ** 0.35
        for k in range(NARC + 1):
            a = math.pi * k / NARC
            V2.append(world(lx, -math.cos(a) * 2.20 * taper,
                            math.sin(a) * CRAD * taper + 2.1))
    for i in range(NSEG):
        for k in range(NARC):
            a = i * (NARC + 1) + k
            b = a + NARC + 1
            F2.append((a, a + 1, b + 1, b))

    def canopy_col(co):
        k = 0.84 + 0.30 * max(0.0, min(1.0, (co.z - cz) / 2.6))
        return tuple(min(1.0, C_CANOPY[i] * k) for i in range(3))

    mesh_from("SM_boat_canopy", V2, F2, canopy_col)

    # 细桅杆
    V3, F3 = [], []
    mg = 0.13
    top = 19.0
    base_p = world(length * 0.30, 0, 0.4)
    rings = [(base_p, mg), (world(length * 0.30, 0, top), mg * 0.5)]
    seg = 5
    for p, r in rings:
        for i in range(seg):
            a = 2 * math.pi * i / seg
            V3.append((p[0] + math.cos(a) * r, p[1] + math.sin(a) * r, p[2]))
    for i in range(seg):
        j = (i + 1) % seg
        F3.append((i, j, seg + j, seg + i))
    mesh_from("SM_boat_mast", V3, F3, lambda co: C_MAST)


build_boat(8.0, -16.0, 0.30, 17.0, 5.0, 3.2, 0.10)


# ---------- 远处斜向沙洲 ----------
def build_shoal(cx, cy, w, h, rot, seed):
    rnd = random.Random(seed)
    NX, NY = 26, 6
    V, F = [], []
    ca_, sa_ = math.cos(rot), math.sin(rot)
    for j in range(NY + 1):
        for i in range(NX + 1):
            u, v = i / NX, j / NY
            lx = (u - 0.5) * w
            ly = (v - 0.5) * h * (1.0 - 0.45 * abs(u - 0.5) * 2)
            wx = cx + lx * ca_ - ly * sa_
            wy = cy + lx * sa_ + ly * ca_
            nzz = math.sin(u * 11.3 + seed) * 0.6 + math.cos(v * 7.1 + seed) * 0.4
            V.append((wx + nzz * 1.6, wy + nzz * 1.2, -0.02 + 0.035 * math.sin(math.pi * v)))
    for j in range(NY):
        for i in range(NX):
            a = j * (NX + 1) + i
            F.append((a, a + 1, a + NX + 2, a + NX + 1))

    def col(co):
        t = max(0.0, min(1.0, (co.z + 0.05) / 0.12))
        c = [C_SHOAL_D[i] * (1 - t) + C_SHOAL[i] * t for i in range(3)]
        k = 0.93 + 0.12 * math.sin(co.x * 0.9 + co.y * 0.4)
        return tuple(min(1.0, c[i] * k) for i in range(3))

    mesh_from("SM_shoal_%d" % seed, V, F, col, smooth=False)


# 沙洲在平涂水墨下容易变成亮条纹，先不生成，靠留白表现江面
for ob in list(bpy.data.objects):
    if ob.name.startswith('SM_shoal'):
        bpy.data.objects.remove(ob, do_unlink=True)


# ---------- 岸边杂草 ----------
def build_grass(cx, cy, cz, n, seed, spread=4.0):
    rnd = random.Random(seed)
    V, F = [], []
    for _ in range(n):
        bx = cx + rnd.gauss(0, spread)
        by = cy + rnd.gauss(0, spread * 0.55)
        h = rnd.uniform(1.1, 2.8)
        lean = rnd.uniform(-0.5, 0.5)
        seg = 3
        prev = (bx, by, cz)
        for s in range(seg):
            t = (s + 1) / seg
            nxt = (bx + lean * t * 1.3, by + rnd.uniform(-0.25, 0.25) * t,
                   cz + h * t)
            r0, r1 = 0.17 * (1 - t) + 0.03, 0.17 * (1 - t - 1 / seg) + 0.02
            r1 = max(0.01, r1)
            b = len(V)
            up = Vector((0, 0, 1))
            d = (Vector(nxt) - Vector(prev))
            if d.length < 1e-5:
                break
            d.normalize()
            n1 = d.cross(up).normalized() if abs(d.z) < 0.95 else Vector((1, 0, 0))
            n2 = d.cross(n1).normalized()
            for p, r in ((Vector(prev), max(0.01, r0)), (Vector(nxt), r1)):
                for i in range(3):
                    a = 2 * math.pi * i / 3
                    V.append(tuple(p + n1 * (math.cos(a) * r) + n2 * (math.sin(a) * r)))
            for i in range(3):
                j = (i + 1) % 3
                F.append((b + i, b + j, b + 3 + j, b + 3 + i))
            prev = nxt

    def col(co):
        k = 0.75 + 0.5 * max(0.0, min(1.0, (co.z - cz) / 2.5))
        return tuple(min(1.0, C_GRASS[i] * k) for i in range(3))

    mesh_from("SM_grass_%d" % seed, V, F, col)


build_grass(-30.0, -1.0, 12.8, 26, 21, 5.0)
build_grass(-64.0, 2.0, 12.7, 18, 22, 4.0)
build_grass(-82.0, -8.0, 12.6, 14, 23, 3.5)

print("STEP8_OK")
