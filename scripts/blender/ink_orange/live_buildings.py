import bpy
import math
import numpy as np
from mathutils import Vector

DEM = r'D:\myTest\vue3-element-app\scripts\blender\ink_orange\dem\grid.npz'
g = np.load(DEM)
T, D, W, ISLE = g['terr'], g['dist'], g['water'], g['isle']
N = T.shape[0]
WORLD = 1000.0
UPM = 12200.0 / WORLD
VEX = 7.5
KZ = VEX / UPM
WL = 28.0
RIVER_Z = -3.0


def s2l(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def smoothstep(a, b, t):
    if b <= a:
        return 0.0 if t < a else 1.0
    t = max(0.0, min(1.0, (t - a) / (b - a)))
    return t * t * (3 - 2 * t)


def bilinear(a, fx, fy):
    x = max(0.0, min(N - 1.001, fx * (N - 1)))
    y = max(0.0, min(N - 1.001, fy * (N - 1)))
    i0, j0 = int(x), int(y)
    tx, ty = x - i0, y - j0
    return float(a[j0, i0] * (1 - tx) * (1 - ty) + a[j0, i0 + 1] * tx * (1 - ty)
                 + a[j0 + 1, i0] * (1 - tx) * ty + a[j0 + 1, i0 + 1] * tx * ty)


def sample(x, y):
    return (bilinear(T, x / WORLD + 0.5, 0.5 - y / WORLD),
            bilinear(D, x / WORLD + 0.5, 0.5 - y / WORLD),
            bilinear(W, x / WORLD + 0.5, 0.5 - y / WORLD))


def ground_z(x, y):
    h, dd, w = sample(x, y)
    if w > 0.5:
        return RIVER_Z
    raw = max((h - WL) * KZ, 1.2)
    return max(RIVER_Z + (raw - RIVER_Z) * smoothstep(0.0, 26.0, dd), 1.2)


def flat_ok(x, y, r=7.0, lim=7.5):
    """坡度检查：四角高差过大不放房子"""
    zs = [ground_z(x + dx, y + dy) for dx in (-r, 0.0, r) for dy in (-r, 0.0, r)]
    return (max(zs) - min(zs)) < lim


C_STONE = s2l((0.46, 0.45, 0.42))
C_WALL = s2l((0.80, 0.77, 0.70))
C_WOOD = s2l((0.30, 0.26, 0.23))
C_ROOF = s2l((0.24, 0.25, 0.26))
C_RIDGE = s2l((0.15, 0.16, 0.17))
C_THATCH = s2l((0.46, 0.40, 0.30))
C_WALL2 = s2l((0.72, 0.68, 0.60))
C_PLANK = s2l((0.44, 0.35, 0.26))
C_PLANK2 = s2l((0.34, 0.26, 0.19))
L = Vector((-0.45, -0.72, 0.52))
MAT = bpy.data.materials['MAT_ink']

V, F, C = [], [], []


def push(p, col):
    V.append((p[0], p[1], p[2]))
    C.append(col)
    return len(V) - 1


def shade(col, nrm):
    n = Vector(nrm).normalized()
    k = 0.62 + 0.55 * max(0.0, n.dot(L)) + 0.12 * max(0.0, n.z)
    return tuple(min(1.0, c * k) for c in col)


def square_ring(cx, cy, cz, w, d, lift, seg=28, pw=1.0):
    """方形环，四角按 corner 权重抬起（飞檐翘角）"""
    out = []
    for k in range(seg):
        t = 2 * math.pi * k / seg
        ct, st = math.cos(t), math.sin(t)
        m = max(abs(ct), abs(st), 1e-6)
        fx, fy = ct / m, st / m
        corner = min(1.0, (abs(fx) * abs(fy)) ** 2.6)
        z = cz + lift * corner ** pw
        out.append(push((cx + fx * w * 0.5, cy + fy * d * 0.5, z), (0, 0, 0)))
    return out


def ring_to_ring(a, b, col_top, dirn=(0, 0, 1)):
    seg = len(a)
    for k in range(seg):
        k2 = (k + 1) % seg
        col = shade(col_top, dirn)
        C[a[k]] = col
        C[b[k]] = col
        F.append((a[k], a[k2], b[k2], b[k]))


def box(cx, cy, cz, w, d, h, col):
    """方盒（山墙、柱脚用）"""
    low, high = [], []
    for k in range(4):
        t = 2 * math.pi * k / 4 + math.pi / 4
        ct, st = math.cos(t), math.sin(t)
        m = max(abs(ct), abs(st))
        fx, fy = ct / m, st / m
        low.append(push((cx + fx * w * 0.5, cy + fy * d * 0.5, cz), (0, 0, 0)))
        high.append(push((cx + fx * w * 0.5, cy + fy * d * 0.5, cz + h), (0, 0, 0)))
    for k in range(4):
        k2 = (k + 1) % 4
        sh = shade(col, (math.cos(k * math.pi / 2 + math.pi / 4),
                         math.sin(k * math.pi / 2 + math.pi / 4), 0.15))
        for idx in (low[k], low[k2], high[k], high[k2]):
            C[idx] = sh
        F.append((low[k], low[k2], high[k2], high[k]))
    top = push((cx, cy, cz + h), shade(col, (0, 0, 1)))
    for k in range(4):
        F.append((high[k], high[(k + 1) % 4], top))


def roof(cx, cy, cz, w, d, h, lift=1.1, seg=28, col=None, ribs=True):
    """檐口 + 凹面屋坡 + 收顶；ribs 为瓦垄"""
    col = col or C_ROOF
    eave = square_ring(cx, cy, cz, w, d, lift, seg)
    mid = square_ring(cx, cy, cz + h * 0.46, w * 0.60, d * 0.60, lift * 0.30, seg)
    top = square_ring(cx, cy, cz + h, w * 0.24, d * 0.24, lift * 0.06, seg)
    ring_to_ring(eave, mid, col, (0, 0, 1))
    ring_to_ring(mid, top, col, (0, 0, 1))
    # 檐下阴影面（朝下的檐板）
    under = square_ring(cx, cy, cz - 0.10, w * 0.97, d * 0.97, lift * 0.95, seg)
    inner = square_ring(cx, cy, cz + 0.28, w * 0.52, d * 0.52, 0.0, seg)
    ring_to_ring(under, inner, C_RIDGE, (0, 0, -1))
    if ribs:
        # 隔一垄压深一点，做出瓦垄明暗格
        for ring in (eave, mid, top):
            for k, idx in enumerate(ring):
                if k % 2 == 0:
                    p = V[idx]
                    V[idx] = (p[0], p[1], p[2] + h * 0.020)
                    C[idx] = tuple(min(1.0, c * 0.78) for c in C[idx])
    F.append(tuple(top))  # 封顶，避免屋顶中部留空洞
    return top


def wall_box(cx, cy, cz, w, d, h, seg=8, pillared=True):
    """墙体：白墙 + 立柱竖纹"""
    low = []
def wall_box(cx, cy, cz, w, d, h, seg=8, pillared=True, wood=False):
    """墙体：白墙或木板墙，转角立柱"""
    low = []
    high = []
    for k in range(seg):
        t = 2 * math.pi * k / seg
        ct, st = math.cos(t), math.sin(t)
        m = max(abs(ct), abs(st), 1e-6)
        fx, fy = ct / m, st / m
        low.append(push((cx + fx * w * 0.5, cy + fy * d * 0.5, cz), (0, 0, 0)))
        high.append(push((cx + fx * w * 0.5, cy + fy * d * 0.5, cz + h), (0, 0, 0)))
    for k in range(seg):
        k2 = (k + 1) % seg
        if wood:
            col = C_WOOD if (pillared and k % 4 == 0) else (C_PLANK if k % 2 == 0 else C_PLANK2)
        else:
            col = C_WOOD if (pillared and k % 4 == 0) else C_WALL
        sh = shade(col, (math.cos(2 * math.pi * k / seg), math.sin(2 * math.pi * k / seg), 0.2))
        for idx in (low[k], low[k2], high[k], high[k2]):
            C[idx] = sh
        F.append((low[k], low[k2], high[k2], high[k]))
    top = push((cx, cy, cz + h), shade(C_WOOD if wood else C_WOOD, (0, 0, 1)))
    for k in range(seg):
        F.append((high[k], high[(k + 1) % seg], top))
    if wood:
        for sx in (-1, 1):
            for sy in (-1, 1):
                box(cx + sx * (w * 0.5 - w * 0.04), cy + sy * (d * 0.5 - d * 0.04), cz,
                    w * 0.09, d * 0.09, h * 1.02, C_WOOD)
    return top


def cliff_base(cx, cy, cz, w, d, h):
    """城墙 / 石台基"""
    low = []
    high = []
    for k in range(4):
        t = 2 * math.pi * k / 4 + math.pi / 4
        ct, st = math.cos(t), math.sin(t)
        m = max(abs(ct), abs(st))
        fx, fy = ct / m, st / m
        low.append(push((cx + fx * w * 0.5, cy + fy * d * 0.5, cz - 0.6), (0, 0, 0)))
        high.append(push((cx + fx * w * 0.5, cy + fy * d * 0.5, cz + h), (0, 0, 0)))
    for k in range(4):
        k2 = (k + 1) % 4
        sh = shade(C_STONE, (math.cos(k * math.pi / 2), math.sin(k * math.pi / 2), 0.1))
        for idx in (low[k], low[k2], high[k], high[k2]):
            C[idx] = sh
        F.append((low[k], low[k2], high[k2], high[k]))
    a = push((cx - w * 0.5, cy - d * 0.5, cz + h), shade(C_STONE, (0, 0, 1)))
    b = push((cx + w * 0.5, cy - d * 0.5, cz + h), shade(C_STONE, (0, 0, 1)))
    c2 = push((cx + w * 0.5, cy + d * 0.5, cz + h), shade(C_STONE, (0, 0, 1)))
    d2 = push((cx - w * 0.5, cy + d * 0.5, cz + h), shade(C_STONE, (0, 0, 1)))
    F.append((a, b, c2, d2))
    return cz + h


def finial(cx, cy, cz, r, h):
    """宝顶"""
    base = square_ring(cx, cy, cz, r * 2, r * 2, 0.0, 8)
    tip = push((cx, cy, cz + h), shade(C_RIDGE, (0, 0, 1)))
    for k in range(8):
        F.append((base[k], base[(k + 1) % 8], tip))


def pagoda(cx, cy, z, tiers=5, w=8.0, h_each=2.4, shrink=0.78):
    """多层塔"""
    cz = cliff_base(cx, cy, z, w * 1.5, w * 1.5, 1.6)
    top_z, top_w = cz, w
    for i in range(tiers):
        wi = w * (shrink ** i)
        wall_box(cx, cy, cz, wi * 0.70, wi * 0.70, h_each * 0.62)
        roof(cx, cy, cz + h_each * 0.62, wi * 1.14, wi * 1.14, h_each * 0.58, lift=h_each * 0.22)
        top_z = cz + h_each * 1.20
        top_w = wi * 1.14 * 0.24
        cz += h_each * 0.92
    # 塔刹：覆钵 + 相轮 + 高尖
    finial(cx, cy, top_z, max(top_w * 0.40, w * 0.04), h_each * 0.35)
    bz = top_z + h_each * 0.26
    base = square_ring(cx, cy, bz, top_w * 1.05, top_w * 1.05, 0.0, 8)
    tip = push((cx, cy, top_z + h_each * 1.85), shade(C_RIDGE, (0, 0, 1)))
    for k in range(8):
        F.append((base[k], base[(k + 1) % 8], tip))


def pavilion(cx, cy, z, tiers=3, w=10.0, d=8.0, h=3.0, shrink=0.80, podium=2.2):
    """楼阁：石台基 + 多层出檐"""
    cz = cliff_base(cx, cy, z, w * 1.34, d * 1.34, podium)
    top_z, top_w = cz, w
    for i in range(tiers):
        wi, di = w * (shrink ** i), d * (shrink ** i)
        wall_box(cx, cy, cz, wi * 0.74, di * 0.74, h)
        roof(cx, cy, cz + h, wi * 1.18, di * 1.18, h * 0.95, lift=h * 0.30)
        top_z = cz + h * 1.95
        top_w = wi * 1.18 * 0.24
        cz += h + h * 0.34
    finial(cx, cy, top_z, max(top_w * 0.30, w * 0.03), h * 1.05)


def house(cx, cy, z, w=5.0, d=4.0, h=2.0, style=0):
    """民居五式：白墙黛瓦 / 两层楼 / 茅屋 / 马头墙 / 敞轩"""
    if style == 1:
        wall_box(cx, cy, z, w, d, h * 0.95, wood=True)
        roof(cx, cy, z + h * 0.95, w * 1.16, d * 1.16, h * 0.30, lift=h * 0.12, seg=16)
        wall_box(cx, cy, z + h * 1.08, w * 0.86, d * 0.86, h * 0.78, wood=True)
        roof(cx, cy, z + h * 1.86, w * 1.10, d * 1.10, h * 0.80, lift=h * 0.28, seg=16)
    elif style == 2:
        wall_box(cx, cy, z, w * 0.92, d * 0.92, h * 0.75, pillared=False, wood=True)
        roof(cx, cy, z + h * 0.75, w * 1.14, d * 1.14, h * 0.84, lift=h * 0.14, seg=16, col=C_THATCH)
    elif style == 3:
        wall_box(cx, cy, z, w, d, h, wood=True)
        roof(cx, cy, z + h, w * 1.16, d * 1.02, h * 0.74, lift=h * 0.24, seg=16)
        for sy in (-1, 1):
            box(cx, cy + sy * d * 0.50, z, w * 1.02, d * 0.14, h * 1.12, C_WALL2)
            box(cx, cy + sy * d * 0.36, z, w * 0.70, d * 0.12, h * 1.34, C_WALL)
    elif style == 4:
        for k in range(4):
            px = cx + (w * 0.40) * (1 if k % 2 else -1)
            py = cy + (d * 0.40) * (1 if k < 2 else -1)
            box(px, py, z, w * 0.07, d * 0.07, h * 0.95, C_WOOD)
        roof(cx, cy, z + h * 0.95, w * 1.18, d * 1.18, h * 0.80, lift=h * 0.30, seg=16)
    else:
        wall_box(cx, cy, z, w, d, h, wood=True)
        roof(cx, cy, z + h, w * 1.26, d * 1.26, h * 0.95, lift=h * 0.34, seg=16)


# ---------------------------------------------------------------- 水岸线
rows = range(20, N - 20, 4)
west_shore, east_shore = {}, {}
for j in rows:
    line = W[j]
    wet = np.where(line > 0.5)[0]
    if len(wet) > 8:
        west_shore[j] = int(wet[0])
        east_shore[j] = int(wet[-1])


def shore_x(j, side):
    return (j / (N - 1) - 0.5) * WORLD if side == 0 else (1.0 - j / (N - 1) - 0.5) * WORLD


def place(j, side, inset):
    """side: -1 西岸, +1 东岸；inset 为距水线向内陆的世界单位"""
    i = west_shore[j] if side < 0 else east_shore[j]
    x = (i / (N - 1) - 0.5) * WORLD + side * inset
    y = (0.5 - j / (N - 1)) * WORLD
    return x, y, ground_z(x, y)


# ---------------------------------------------------------------- 摆位
spots = [
    (-8, 95, 'pavilion', dict(tiers=3, w=30.0, d=23.0, h=7.2, podium=5.2)),      # 天心阁
    (-26, -120, 'pavilion', dict(tiers=4, w=22.0, d=17.0, h=6.0, podium=5.6)),   # 杜甫江阁
    (-20, 160, 'pagoda', dict(tiers=5, w=14.0, h_each=4.6)),                     # 东岸塔
    (-30, 20, 'cluster', dict(n=16)),
    (-26, 158, 'cluster', dict(n=14)),
    (-42, -186, 'cluster', dict(n=12)),
    (-20, -40, 'cluster', dict(n=18)),
    (-16, -95, 'cluster', dict(n=14)),
    (-26, -20, 'cluster', dict(n=12)),
    (-34, 70, 'cluster', dict(n=16)),
    (-70, -230, 'cluster', dict(n=12)),
    (-150, 175, 'cluster', dict(n=14)),
    (-140, -5, 'cluster', dict(n=12)),
    (-176, -120, 'cluster', dict(n=12)),
    (-146, 250, 'cluster', dict(n=10)),
    (-196, 265, 'cluster', dict(n=10)),
    (-160, 60, 'cluster', dict(n=12)),
    (-120, 300, 'cluster', dict(n=10)),
    (-168, 128, 'pavilion', dict(tiers=2, w=26.0, d=19.0, h=6.4, podium=4.0)),   # 岳麓书院
    (-178, 36, 'cluster', dict(n=14)),
    (-152, -46, 'cluster', dict(n=12)),
    (-186, 214, 'cluster', dict(n=10)),
    (-206, 58, 'pagoda', dict(tiers=7, w=13.0, h_each=4.0)),                     # 麓山寺塔
    (-88, -58, 'pavilion', dict(tiers=1, w=9.5, d=8.0, h=4.6, podium=1.8)),    # 洲上江亭
    (-82, 96, 'pavilion', dict(tiers=2, w=11.5, d=9.0, h=5.2, podium=2.4)),   # 洲上院落主楼
    (-92, -158, 'pavilion', dict(tiers=1, w=7.5, d=7.0, h=4.0, podium=1.6)),   # 洲头小亭
    (-86, 210, 'cluster', dict(n=6)),
    (-80, 20, 'cluster', dict(n=5)),
]

import random
random.seed(11)
PLACED = []  # 已落房子 (x, y, 半径)，保证互不重叠

# 城区加密：两岸内陆按网格补聚落，把江岸城市铺满
_g = random.Random(7)
_cand = []
for gy in range(-280, 340, 30):
    for gx in range(-340, 70, 28):
        if sample(gx, gy)[2] > 0.4:
            continue
        if any((gx - sx) ** 2 + (gy - sy) ** 2 < 24.0 ** 2 for sx, sy, _k, _w in spots):
            continue
        _cand.append((gx, gy))
_g.shuffle(_cand)
for gx, gy in _cand[:54]:
    spots.append((gx, gy, 'cluster', dict(n=_g.choice((10, 12, 14, 16)))))

# 真实比例：世界单位≈12.2m，房屋按米折算后再整体收一档，避免过小的看不见
KB = 0.32
spots = [(x, y, kind, {k: (v * KB if isinstance(v, float) else v) for k, v in kw.items()})
         for x, y, kind, kw in spots]


def free_of(hx, hy, rad):
    return all((hx - px) ** 2 + (hy - py) ** 2 > (rad + pr) ** 2 for px, py, pr in PLACED)


for x, y, kind, kw in spots:
    if sample(x, y)[2] > 0.4:
        continue
    z = max(ground_z(x, y), 2.5)
    if kind == 'pavilion':
        pavilion(x, y, z, **kw)
        PLACED.append((x, y, kw.get('w', 10.0) * 0.75))
    elif kind == 'pagoda':
        pagoda(x, y, z, **kw)
        PLACED.append((x, y, kw.get('w', 10.0) * 0.8))
    else:
        # 聚落：按街巷网格排布，五式混杂（比例缩小后加密铺满）
        n = int(kw['n'] * 3.4)
        cols = 7
        rows = max(2, int(math.ceil(n / float(cols))))
        sy_step = random.uniform(7.0, 9.6)
        sxx_step = random.uniform(6.4, 9.0)
        placed = 0
        for r in range(rows):
            for q in range(cols):
                if placed >= n:
                    break
                hx = x + (q - (cols - 1) * 0.5) * sxx_step + random.uniform(-1.1, 1.1)
                hy = y + (r - (rows - 1) * 0.5) * sy_step + random.uniform(-1.1, 1.1)
                hw = random.uniform(2.3, 3.9)
                hd = random.uniform(1.9, 3.1)
                if sample(hx, hy)[2] > 0.4:
                    continue
                hh = ground_z(hx, hy)
                if hh < 2.2 or not flat_ok(hx, hy) or not free_of(hx, hy, max(hw, hd) * 0.62):
                    continue
                st = random.choices((0, 1, 2, 3, 4), (0.40, 0.22, 0.16, 0.14, 0.08))[0]
                house(hx, hy, hh, hw, hd, random.uniform(0.85, 1.40), st)
                PLACED.append((hx, hy, max(hw, hd) * 0.62))
                placed += 1
# ---------------------------------------------------------------- 生成
me = bpy.data.meshes.new('SM_buildings')
me.from_pydata(V, [], F)
me.update()
ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
for i, c in enumerate(C):
    ca.data[i].color = (c[0], c[1], c[2], 1.0)
for p in me.polygons:
    p.use_smooth = False
me.materials.append(MAT)

old = bpy.data.objects.get('SM_buildings')
if old:
    bpy.data.objects.remove(old, do_unlink=True)
ob = bpy.data.objects.new('SM_buildings', me)
bpy.context.scene.collection.objects.link(ob)

sc = bpy.context.scene
cam = bpy.data.objects['CAM_ink']
cam.location = (-46.0, -260.0, 190.0)
cam.rotation_euler = (math.radians(68.0), 0.0, math.radians(-2.0))
cam.data.ortho_scale = 330.0
sc.camera = cam
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\or12.png'
# 渲染交给 cam 脚本
print('BLD_OK verts=%d faces=%d spots=%d' % (len(V), len(F), len(spots)))












