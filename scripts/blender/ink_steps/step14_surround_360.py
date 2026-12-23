"""第14步：把场景补成一个能转着看的完整环境——大水面 + 环绕一圈的体量山丘。"""
import math
import random

import bpy
from mathutils import Vector, noise


def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


C_PAPER = (0.968, 0.932, 0.872)
C_AIR = (0.905, 0.908, 0.892)
C_MID = (0.430, 0.458, 0.395)
C_DARK = (0.265, 0.290, 0.250)
C_WATER = (0.918, 0.912, 0.888)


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
    if ob.name.startswith(("SM_ring_hill", "SM_lake")):
        bpy.data.objects.remove(ob, do_unlink=True)


# 大水面：一整块铺满，边缘淡到纸色，转视角也不会露底
def build_lake():
    N = 24
    R = 620.0
    V, F = [], []
    V.append((0.0, 40.0, -0.05))
    for j in range(1, N + 1):
        r = R * (j / N) ** 1.6
        for i in range(48):
            a = 2 * math.pi * i / 48
            V.append((math.cos(a) * r, 40.0 + math.sin(a) * r, -0.05))
    for i in range(48):
        F.append((0, 1 + i, 1 + (i + 1) % 48))
    for j in range(N - 1):
        base = 1 + j * 48
        for i in range(48):
            a = base + i
            b = base + (i + 1) % 48
            F.append((a, b, b + 48, a + 48))

    def col(co):
        d = math.hypot(co.x, co.y - 40.0)
        k = smoothstep(60.0, 460.0, d)
        c = [C_WATER[i] * (1 - k) + C_PAPER[i] * k for i in range(3)]
        return tuple(c)

    mesh_from("SM_lake", V, F, col, smooth=False)


# 大湖会盖掉远山层次，保留原来的局部水面


# 体量圆丘：极坐标网格，顶浓脚淡，靠距离和色调分层
def hill(name, cx, cy, R, H, tone, alpha, seed):
    NA, NR = 44, 12
    rnd = random.Random(seed)
    wob = [(1.0 + rnd.uniform(-0.18, 0.18)) for _ in range(NA)]
    V, F = [], []
    V.append((cx, cy, -5.0 + H * (1.0 + rnd.uniform(-0.06, 0.06))))
    for j in range(1, NR + 1):
        r = R * j / NR
        for i in range(NA):
            a = 2 * math.pi * i / NA
            k = wob[i]
            x = cx + math.cos(a) * r * k
            y = cy + math.sin(a) * r * k
            t = 1.0 - r / R
            z = -5.0 + H * (t ** 0.62)
            z += 1.1 * noise.noise(Vector((x * 0.03, y * 0.03, seed)))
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
        t = max(0.0, min(1.0, (co.z + 5.0) / max(1.0, H)))
        k = smoothstep(0.05, 0.9, t) * alpha
        return tuple(max(0.0, min(1.0, C_PAPER[i] * (1 - k) + tone[i] * k))
                     for i in range(3))

    mesh_from(name, V, F, col)


# 环绕一圈：左右后都有山，前方留给近岸
RING = [
    (-620.0, 80.0, 240.0, 74.0, 0.40),
    (-470.0, 330.0, 210.0, 62.0, 0.32),
    (-190.0, 520.0, 260.0, 86.0, 0.24),
    (200.0, 560.0, 250.0, 78.0, 0.26),
    (520.0, 400.0, 230.0, 68.0, 0.32),
    (620.0, 100.0, 220.0, 60.0, 0.38),
    (520.0, -260.0, 210.0, 54.0, 0.38),
    (160.0, -380.0, 200.0, 46.0, 0.44),
    (-240.0, -340.0, 210.0, 48.0, 0.42),
    (-520.0, -170.0, 220.0, 56.0, 0.40),
    (-60.0, 700.0, 300.0, 96.0, 0.16),
    (320.0, 720.0, 290.0, 90.0, 0.14),
]

for idx, (cx, cy, R, H, alpha) in enumerate(RING):
    hill("SM_ring_hill_%02d" % idx, cx, cy, R, H, C_MID, alpha, 3.7 + idx * 1.9)

print("STEP14_OK")
