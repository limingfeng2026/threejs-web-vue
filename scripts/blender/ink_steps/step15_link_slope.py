"""第15步：房子背后垫几座墨色小丘，与主山衔接；岸边补杂草。"""
import math
import random

import bpy
from mathutils import Vector, noise


def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


C_PAPER = (0.968, 0.932, 0.872)
C_NEAR = (0.352, 0.386, 0.338)
C_DARK = (0.250, 0.276, 0.238)
C_GRASS = (0.330, 0.362, 0.288)


def smoothstep(a, b, v):
    t = max(0.0, min(1.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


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
    if ob.name.startswith(("SM_link_slope", "SM_small_tree", "SM_weed", "SM_foot_hill")):
        bpy.data.objects.remove(ob, do_unlink=True)


# 房子背后的墨色小丘：把主山山脚与岸坡之间接上
def foot_hill(name, cx, cy, R, H, tone, alpha, seed):
    NA, NR = 40, 10
    rnd = random.Random(seed)
    wob = [(1.0 + rnd.uniform(-0.15, 0.15)) for _ in range(NA)]
    V, F = [], []
    V.append((cx, cy, -2.0 + H))
    for j in range(1, NR + 1):
        r = R * j / NR
        for i in range(NA):
            a = 2 * math.pi * i / NA
            k = wob[i]
            x = cx + math.cos(a) * r * k
            y = cy + math.sin(a) * r * k * 0.7
            t = 1.0 - r / R
            z = -2.0 + H * (t ** 0.55)
            z += 0.9 * noise.noise(Vector((x * 0.05, y * 0.05, seed)))
            V.append((x, y, z))
    for i in range(NA):
        F.append((0, 1 + i, 1 + (i + 1) % NA))
    for j in range(NR - 1):
        base = 1 + j * NA
        for i in range(NA):
            a = base + i
            b = base + (i + 1) % NA
            F.append((a, b, b + NA, a + NA))

    def col(co, H=H, tone=tone, alpha=alpha):
        t = max(0.0, min(1.0, (co.z + 2.0) / max(1.0, H)))
        k = smoothstep(0.0, 0.85, t) * alpha
        return tuple(max(0.0, min(1.0, C_PAPER[i] * (1 - k) + tone[i] * k))
                     for i in range(3))

    mesh_from(name, V, F, col)


# 三座递次的小丘，主山脚下自然过渡到屋子后面
# foot_hill("SM_foot_hill_0", -82.0, 96.0, 64.0, 27.0, C_DARK, 0.92, 2.3)
# foot_hill("SM_foot_hill_1", -34.0, 92.0, 52.0, 21.0, C_NEAR, 0.86, 6.1)
# foot_hill("SM_foot_hill_2", -2.0, 88.0, 30.0, 13.0, C_NEAR, 0.84, 9.7)
# foot_hill("SM_foot_hill_3", 10.0, 74.0, 18.0, 7.0, C_NEAR, 0.74, 13.2)


# 岸边杂草：深墨细叶，成簇
def build_weeds():
    rnd = random.Random(77)
    for k in range(46):
        cx = rnd.uniform(-104.0, 4.0)
        cy = rnd.uniform(-34.0, 11.0)
        cz = 13.4 if cy < 12.0 else 13.4 + (cy - 12.0) * 0.22
        V, F = [], []
        for _ in range(rnd.randint(5, 9)):
            bx = cx + rnd.uniform(-2.0, 2.0)
            by = cy + rnd.uniform(-1.3, 1.3)
            bh = rnd.uniform(1.0, 2.4)
            bw = rnd.uniform(0.26, 0.44)
            i0 = len(V)
            V += [(bx - bw, by, cz - 0.5), (bx + bw, by, cz - 0.5),
                  (bx + rnd.uniform(-0.9, 0.9), by + rnd.uniform(-0.3, 0.3), cz + bh)]
            F.append((i0, i0 + 1, i0 + 2))

        def col(co, cz=cz):
            t = max(0.0, min(1.0, (co.z - cz + 0.5) / 2.4))
            k = 0.62 + 0.38 * t
            return tuple(max(0.0, min(1.0, C_DARK[i] * (1 - k) + C_GRASS[i] * k))
                         for i in range(3))

        mesh_from("SM_weed_%02d" % k, V, F, col, smooth=False)


# 坡上的小树：细干 + 少量点叶，用来把岸边填满
def build_small_tree(name, cx, cy, cz, H, W, seed, tone="green"):
    rnd = random.Random(seed)
    V, F = [], []
    tw = W * 0.10
    topx = cx + rnd.uniform(-W * 0.12, W * 0.12)
    topy = cy + rnd.uniform(-0.3, 0.3)
    ztop = cz + H * 0.42
    i0 = len(V)
    V += [(cx - tw, cy - tw, cz - 0.6), (cx + tw, cy - tw, cz - 0.6),
          (cx + tw, cy + tw, cz - 0.6), (cx - tw, cy + tw, cz - 0.6),
          (topx - tw * 0.45, topy - tw * 0.45, ztop), (topx + tw * 0.45, topy - tw * 0.45, ztop),
          (topx + tw * 0.45, topy + tw * 0.45, ztop), (topx - tw * 0.45, topy + tw * 0.45, ztop)]
    for i in range(4):
        F.append((i0 + i, i0 + (i + 1) % 4, i0 + (i + 1) % 4 + 4, i0 + i + 4))

    nb = rnd.randint(4, 6)
    for k in range(nb):
        ang = -1.15 + 2.3 * (k + rnd.uniform(0.1, 0.9)) / nb
        base_z = cz + H * (0.28 + 0.16 * rnd.random())
        L = W * rnd.uniform(0.55, 0.95)
        ex = topx + math.cos(ang) * L
        ey = topy + rnd.uniform(-0.5, 0.5)
        ez = cz + H * rnd.uniform(0.62, 0.94)
        w = tw * 0.34
        j0 = len(V)
        V += [(topx - w, topy, base_z), (topx + w, topy, base_z),
              (ex - w * 0.6, ey, ez), (ex + w * 0.6, ey, ez)]
        F.append((j0, j0 + 1, j0 + 3, j0 + 2))
        for _ in range(rnd.randint(6, 11)):
            t = rnd.uniform(0.25, 1.0)
            lx = topx + (ex - topx) * t + rnd.uniform(-W * 0.22, W * 0.22)
            ly = ey + rnd.uniform(-1.0, 1.0)
            lz = base_z + (ez - base_z) * t + rnd.uniform(-W * 0.18, W * 0.22)
            s = W * rnd.uniform(0.10, 0.17)
            m = len(V)
            V += [(lx - s, ly, lz - s), (lx + s, ly, lz - s * 0.6),
                  (lx + s * 0.7, ly, lz + s), (lx - s * 0.7, ly, lz + s * 0.6)]
            F.append((m, m + 1, m + 2, m + 3))

    def col(co):
        t = max(0.0, min(1.0, (co.z - cz) / max(1.0, H)))
        if tone == "red":
            k = smoothstep(0.42, 0.82, t)
            tone_col = (0.742, 0.372, 0.238) if (co.x * 0.7 + co.z * 0.3) % 1.0 > 0.3 else (0.800, 0.470, 0.300)
        else:
            k = smoothstep(0.46, 0.86, t)
            tone_col = C_GRASS if noise.noise(Vector((co.x * 0.4, co.z * 0.4, seed))) > -0.15 else (0.300, 0.330, 0.262)
        return tuple(max(0.0, min(1.0, C_DARK[i] * (1 - k) + tone_col[i] * k)) for i in range(3))

    mesh_from(name, V, F, col, smooth=False)


# 岸边散布的小树，树冠要露在屋顶之上同山脚接上 (x, y, 树高, 冠宽, 叶色)
SMALL = [
    (-94.0, 0.0, 14.5, 5.2, "green"),
    (-86.0, 6.0, 12.6, 5.6, "red"),
    (-78.0, 2.0, 15.2, 5.8, "green"),
    (-69.0, 7.0, 11.8, 4.6, "green"),
    (-60.0, 3.0, 15.6, 5.4, "red"),
    (-51.0, 8.0, 12.2, 4.8, "green"),
    (-42.0, 1.0, 14.8, 5.0, "green"),
    (-33.0, 6.5, 11.6, 4.4, "red"),
    (-24.0, 2.0, 13.8, 4.8, "green"),
    (-15.0, 5.5, 11.2, 4.2, "green"),
    (-6.0, 1.0, 12.4, 4.4, "green"),
]
for idx, (tx, ty, th, twid, ttone) in enumerate(SMALL):
    base_z = 13.4 if ty < 12.0 else 13.4 + (ty - 12.0) * 0.22
    build_small_tree("SM_small_tree_%02d" % idx, tx, ty, base_z - 0.3, th, twid, 21.7 + idx * 3.1, ttone)


build_weeds()

print("STEP15_OK")
