"""第7步：岸边树木——S形主干、粗壮主枝、点叶式树冠（小片叶法）。"""
import math
import random

import bpy

def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

from mathutils import Vector, noise

C_BARK = (0.225, 0.190, 0.150)
C_DEAD = (0.315, 0.300, 0.280)
C_RED = [(0.700, 0.300, 0.110), (0.620, 0.245, 0.095), (0.790, 0.420, 0.165),
         (0.560, 0.215, 0.090), (0.735, 0.360, 0.130)]
C_GREEN = [(0.240, 0.300, 0.230), (0.300, 0.360, 0.275), (0.195, 0.255, 0.195)]


def nz(v):
    return noise.noise(Vector(v))


def mesh_from(name, verts, faces, colfn):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ca = me.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
    for i, co in enumerate(verts):
        c = colfn(Vector(co))
        ca.data[i].color = (s2l(c[0]), s2l(c[1]), s2l(c[2]), 1.0)
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(bpy.data.materials["MAT_ink"])
    return ob


def tube(V, F, p0, p1, r0, r1, seg):
    axis = p1 - p0
    L = axis.length
    if L < 1e-5:
        return
    axis = axis / L
    up = Vector((0, 0, 1)) if abs(axis.z) < 0.92 else Vector((1, 0, 0))
    n1 = axis.cross(up).normalized()
    n2 = axis.cross(n1).normalized()
    b = len(V)
    for p, r in ((p0, r0), (p1, r1)):
        for i in range(seg):
            a = 2 * math.pi * i / seg
            V.append(tuple(p + n1 * (math.cos(a) * r) + n2 * (math.sin(a) * r)))
    for i in range(seg):
        j = (i + 1) % seg
        F.append((b + i, b + j, b + seg + j, b + seg + i))


def leaf_quad(V, F, c, size, rnd):
    """随机朝向的小片叶"""
    ax = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 0.35)))
    if ax.length < 1e-4:
        ax = Vector((1, 0, 0))
    ax.normalize()
    ay = ax.cross(Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1)))).normalized()
    s = size * rnd.uniform(0.65, 1.35)
    b = len(V)
    V.extend([
        tuple(c - ax * s * 0.5 - ay * s * 0.34),
        tuple(c + ax * s * 0.5 - ay * s * 0.34),
        tuple(c + ax * s * 0.5 + ay * s * 0.34),
        tuple(c - ax * s * 0.5 + ay * s * 0.34),
    ])
    F.append((b, b + 1, b + 2, b + 3))


def branch(V, F, LEAF, p0, d0, length, rad, depth, rnd, style, leaf_size, crowd):
    segs = 3 if depth >= 2 else 2
    p = p0.copy()
    d = d0.copy()
    for i in range(segs):
        d = (d + Vector((rnd.gauss(0, 0.16), rnd.gauss(0, 0.11), rnd.gauss(0, 0.07)))).normalized()
        p2 = p + d * (length / segs)
        tube(V, F, p, p2, rad * (1 - 0.09 * i), rad * (1 - 0.09 * (i + 1)), 6 if depth >= 2 else 5)
        p = p2

    if depth <= 0:
        if style == "none":
            return
        n = 46 if style == "full" else 18
        spread = leaf_size * 1.15
        for _ in range(n):
            c = p + Vector((rnd.gauss(0, spread), rnd.gauss(0, spread * 0.6), rnd.gauss(0, spread * 0.8)))
            leaf_quad(V, F, c, leaf_size, rnd)
            LEAF.append((c, leaf_size * 1.6))
        return

    nb = 3 if depth >= 2 else 2
    for i in range(nb):
        ang = (i - (nb - 1) / 2.0) * (0.72 + rnd.uniform(-0.18, 0.18)) + rnd.uniform(-0.25, 0.25)
        lift = crowd * (1.0 - 0.12 * depth) + rnd.uniform(-0.10, 0.14)
        d = Vector((math.sin(ang) * 0.78, math.sin(rnd.uniform(-1, 1) * 0.8) * 0.30, lift)).normalized()
        L2 = length * rnd.uniform(0.58, 0.80)
        branch(V, F, LEAF, p, d, L2, rad * 0.58, depth - 1, rnd, style, leaf_size * 0.94, crowd)


def make_tree(name, x, y, z, height, trunk_r, depth, seed, style, leaf_size, palette, crowd, lean=0.0):
    rnd = random.Random(seed)
    V, F, LEAF = [], [], []
    base = Vector((x, y, z))

    # S 形主干
    p = base.copy()
    trunk_len = height * 0.40
    d = Vector((lean * 0.5, rnd.uniform(-0.12, 0.12), 1.0)).normalized()
    phase = rnd.uniform(0, 6.28)
    for i in range(5):
        sway = math.sin(phase + i * 1.15) * 0.20
        d = (d + Vector((sway, math.cos(phase + i * 0.9) * 0.13, 0))).normalized()
        p2 = p + d * (trunk_len / 5)
        tube(V, F, p, p2, trunk_r * (1 - 0.085 * i), trunk_r * (1 - 0.085 * (i + 1)), 8)
        p = p2

    # 根盘
    for k in range(6):
        a = 2 * math.pi * k / 6 + rnd.uniform(-0.35, 0.35)
        tip = base + Vector((math.cos(a) * trunk_r * 3.8, math.sin(a) * trunk_r * 3.4, -0.6))
        tube(V, F, base + Vector((0, 0, trunk_r * 1.1)), tip, trunk_r * 0.68, trunk_r * 0.09, 4)

    # 主枝：从主干中上段分出，粗壮外张
    n_main = 3 if style == "full" else 3
    for i in range(n_main):
        f = 0.48 + 0.16 * i
        o = base + Vector((0, 0, trunk_len * f)) + Vector((nz((seed, i, 3)) * 0.9, nz((seed, i, 4)) * 0.7, 0))
        a = (i - (n_main - 1) / 2.0) * 0.95 + lean * 2.0 + rnd.uniform(-0.22, 0.22)
        dd = Vector((math.sin(a) * 0.86, math.sin(rnd.uniform(-1, 1)) * 0.34, crowd + 0.60)).normalized()
        branch(V, F, LEAF, o, dd, height * 0.38, trunk_r * 0.62, depth, rnd, style, leaf_size, crowd)

    # 顶枝
    branch(V, F, LEAF, p, (d + Vector((0, 0, 0.55))).normalized(), height * 0.30,
           trunk_r * 0.55, depth, rnd, style, leaf_size, crowd)

    centers = [c for c, _ in LEAF]

    def col(co):
        best = 9e9
        for c in centers:
            dd = (co - c).length
            if dd < best:
                best = dd
                if best < leaf_size * 1.2:
                    break
        if best < leaf_size * 1.35:
            v = nz((co.x * 0.7, co.y * 0.7, co.z * 0.7))
            idx = int((v * 0.5 + 0.5) * (len(palette) - 1) + 0.5)
            base_col = palette[min(len(palette) - 1, max(0, idx))]
            k = 0.92 + 0.20 * (0.5 + 0.5 * nz((co.x * 2.6, co.y * 2.6, co.z * 2.2)))
            return tuple(min(1.0, base_col[i] * k) for i in range(3))
        k = 0.86 + 0.26 * (0.5 + 0.5 * nz((co.x * 2.2, co.y * 2.2, co.z * 1.8)))
        col_dead = C_DEAD if style == "none" else C_BARK
        return tuple(min(1.0, col_dead[i] * k) for i in range(3))

    return mesh_from(name, V, F, col)


for ob in list(bpy.data.objects):
    if ob.name.startswith("SM_tree"):
        bpy.data.objects.remove(ob, do_unlink=True)

make_tree("SM_tree_autumn", -49.0, -5.0, 12.6, 38.0, 1.55, 2, 3.7, "full", 1.15, C_RED, 0.46, lean=0.06)
make_tree("SM_tree_autumn_b", -59.0, 1.0, 12.4, 29.0, 1.15, 2, 8.2, "full", 0.98, C_RED, 0.42, lean=-0.08)
make_tree("SM_tree_dead", -39.0, -1.0, 12.8, 31.0, 0.95, 2, 5.1, "none", 0.90, C_RED, 0.52)
make_tree("SM_tree_pine", -70.5, -3.0, 12.9, 26.0, 1.20, 2, 11.4, "sparse", 1.05, C_GREEN, 0.40, lean=0.04)
make_tree("SM_tree_pine_b", -76.5, -13.0, 12.9, 20.0, 0.98, 2, 14.9, "sparse", 0.92, C_GREEN, 0.38)

print("STEP7_OK", len([o for o in bpy.data.objects if o.name.startswith("SM_tree")]))
