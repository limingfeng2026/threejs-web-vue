import bpy
import math
import numpy as np
from mathutils import Vector, noise

# ---------------------------------------------------------------- 数据与坐标系
BASE = r'D:\myTest\vue3-element-app\scripts\blender\ink_orange'
H = np.load(BASE + r'\dem\height.npy')
G = np.load(BASE + r'\dem\grid.npz')
T500, W500, ISLE500 = G['terr'], G['water'], G['isle']
N500 = T500.shape[0]

WORLD = 1000.0
UPM = 12200.0 / WORLD          # 每世界单位多少米
VEX = 1.0
KZ = VEX / UPM
WL = 28.0
RIVER_Z = -3.0
LON0, LON1 = 112.8516, 113.0713
LAT0, LAT1 = 28.072, 28.3044

CX, CY = 20.0, 95.0            # 取景中心（天心阁外临江一带）
HALF_X, HALF_Y = 95.0, 80.0
STEP = 0.55                     # 地形网格间距（世界单位，约 6.7m）


def s2l(c):
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


def smoothstep(a, b, t):
    if b <= a:
        return 0.0 if t < a else 1.0
    t = max(0.0, min(1.0, (t - a) / (b - a)))
    return t * t * (3 - 2 * t)


def bilin(a, fx, fy):
    ny, nx = a.shape
    x = max(0.0, min(nx - 1.001, fx * (nx - 1)))
    y = max(0.0, min(ny - 1.001, fy * (ny - 1)))
    i0, j0 = int(x), int(y)
    tx, ty = x - i0, y - j0
    return float(a[j0, i0] * (1 - tx) * (1 - ty) + a[j0, i0 + 1] * tx * (1 - ty)
                 + a[j0 + 1, i0] * (1 - tx) * ty + a[j0 + 1, i0 + 1] * tx * ty)


def height_m(x, y):
    """世界坐标 -> 真实高程（米），用 1536×1080 的原始 DEM"""
    lon = LON0 + (x / WORLD + 0.5) * (LON1 - LON0)
    lat = LAT1 - (0.5 - y / WORLD) * (LAT1 - LAT0)
    return bilin(H, (lon - LON0) / (LON1 - LON0), (LAT1 - lat) / (LAT1 - LAT0))


def dist500(x, y):
    fx, fy = x / WORLD + 0.5, 0.5 - y / WORLD
    g = np.load if False else None
    return bilin(G['dist'], fx, fy)


def ground_z(x, y):
    h = height_m(x, y)
    raw = max((h - WL) * KZ, 0.02)
    dd = dist500(x, y)
    return max(RIVER_Z + (raw - RIVER_Z) * smoothstep(0.0, 26.0, dd), 0.02)


def is_water(x, y):
    return height_m(x, y) < WL - 0.6


LIGHT = Vector((-0.45, -0.72, 0.52))
C_ROCK = s2l((0.52, 0.52, 0.48))
C_SOIL = s2l((0.60, 0.58, 0.50))
C_WATER = s2l((0.62, 0.68, 0.70))
C_WALL = s2l((0.80, 0.78, 0.71))
C_TILE = s2l((0.22, 0.23, 0.25))
C_WOOD = s2l((0.28, 0.24, 0.21))
C_TRUNK = s2l((0.26, 0.24, 0.22))
C_LEAF = s2l((0.24, 0.29, 0.26))
C_WILLOW = s2l((0.30, 0.35, 0.30))
C_ROAD = s2l((0.66, 0.63, 0.55))
MAT = bpy.data.materials['MAT_ink']


class MB:
    """简易网格构建器"""

    def __init__(self, name, smooth=False):
        self.name = name
        self.V, self.F, self.C = [], [], []
        self.smooth = smooth

    def v(self, p, col):
        self.V.append((p[0], p[1], p[2]))
        self.C.append(col)
        return len(self.V) - 1

    def quad(self, a, b, c, d):
        self.F.append((a, b, c, d))

    def shade(self, col, nrm, k=1.0):
        n = Vector(nrm).normalized()
        s = 0.60 + 0.55 * max(0.0, n.dot(LIGHT)) + 0.14 * max(0.0, n.z)
        return tuple(min(1.0, c * s * k) for c in col)

    def box(self, cx, cy, cz, w, d, h, col):
        cols = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        low, high = [], []
        for (sx, sy) in cols:
            low.append(self.v((cx + sx * w * 0.5, cy + sy * d * 0.5, cz), self.shade(col, (sx, sy, 0.1))))
            high.append(self.v((cx + sx * w * 0.5, cy + sy * d * 0.5, cz + h), self.shade(col, (sx, sy, 0.4))))
        for k in range(4):
            k2 = (k + 1) % 4
            self.F.append((low[k], low[k2], high[k2], high[k]))
        self.F.append((high[0], high[1], high[2], high[3]))
        return cz + h

    def hip_roof(self, cx, cy, cz, w, d, h, col, over=1.22, lift=0.0):
        """四坡顶：四条檐边 + 角部微翘"""
        ring = []
        for (sx, sy) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            x = cx + sx * w * over * 0.5
            y = cy + sy * d * over * 0.5
            ring.append(self.v((x, y, cz + lift), self.shade(col, (sx, sy, 0.5))))
        mid = []
        for (sx, sy) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            x = cx + sx * w * over * 0.28
            y = cy + sy * d * over * 0.28
            mid.append(self.v((x, y, cz + h * 0.72), self.shade(col, (sx * 0.5, sy * 0.5, 1.0))))
        ridge_a = self.v((cx, cy - d * 0.12, cz + h), self.shade(col, (0, 0, 1)))
        ridge_b = self.v((cx, cy + d * 0.12, cz + h), self.shade(col, (0, 0, 1)))
        for k in range(4):
            k2 = (k + 1) % 4
            self.F.append((ring[k], ring[k2], mid[k2], mid[k]))
        self.F.append((mid[0], mid[1], ridge_a))
        self.F.append((mid[3], ridge_b, mid[2]))
        self.F.append((mid[0], ridge_a, mid[3]))
        self.F.append((mid[1], mid[2], ridge_b))
        return cz + h

    def make(self):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata(self.V, [], self.F)
        me.update()
        ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
        for i, c in enumerate(self.C):
            ca.data[i].color = (c[0], c[1], c[2], 1.0)
        for p in me.polygons:
            p.use_smooth = self.smooth
        me.materials.append(MAT)
        old = bpy.data.objects.get(self.name)
        if old:
            bpy.data.objects.remove(old, do_unlink=True)
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


# ---------------------------------------------------------------- 局部地形
NX = int(HALF_X * 2 / STEP) + 1
NY = int(HALF_Y * 2 / STEP) + 1
terr = MB('SM_terrain_fine', smooth=True)
grid = []
for j in range(NY):
    row = []
    y = CY - HALF_Y + j * STEP
    for i in range(NX):
        x = CX - HALF_X + i * STEP
        h = height_m(x, y)
        if h < WL - 0.6:
            z = RIVER_Z
            col = C_WATER
        else:
            z = ground_z(x, y) + noise.noise(Vector((x * 2.2, y * 2.2, 1.0))) * 0.05
            k = smoothstep(WL, WL + 40, h)
            col = tuple(C_SOIL[c] * (1 - k) + C_ROCK[c] * k for c in range(3))
            if h < WL + 2.5:
                col = tuple(C_SOIL[c] * 1.05 for c in range(3))
        row.append(terr.v((x, y, z), terr.shade(col, (0, 0, 1))))
    grid.append(row)
for j in range(NY - 1):
    for i in range(NX - 1):
        terr.quad(grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i])
terr.make()

# 颜色按坡度重刷，做出山体阴影
for p in bpy.data.objects['SM_terrain_fine'].data.polygons:
    pass

# ---------------------------------------------------------------- 城墙与城门
M = 1.0 / UPM              # 米 -> 世界单位


def shore_x(y):
    """东岸水线 x（向内陆插值）"""
    best = None
    for k in range(60):
        x = -20.0 + k * 1.2
        if not is_water(x, y):
            best = x
            break
    return best if best is not None else 6.0


wall = MB('SM_city_wall')
Y0, Y1 = CY - HALF_Y + 6, CY + HALF_Y - 6
gate_y = CY + 6
pts = []
yy = Y0
while yy <= Y1:
    pts.append((shore_x(yy) + 9.0, yy))
    yy += 2.0
for k in range(len(pts) - 1):
    (x0, y0), (x1, y1) = pts[k], pts[k + 1]
    z0 = ground_z(x0, y0)
    z1 = ground_z(x1, y1)
    if abs(y0 - gate_y) < 6.0:
        continue
    mx, my, mz = (x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5
    wall.box(mx, my, mz - 0.1, 3.2, abs(y1 - y0) + 0.4, 8.0 * M, C_ROCK)
    # 垛口
    if int(y0) % 4 == 0:
        wall.box(mx, my, mz + 8.0 * M, 3.4, 0.8, 1.2 * M, C_ROCK)

# 城门 + 门楼
gx0 = shore_x(gate_y) + 9.0
gz = ground_z(gx0, gate_y)
wall.box(gx0, gate_y, gz - 0.1, 3.6, 6.0, 9.5 * M, C_ROCK)
wall.box(gx0, gate_y, gz + 9.5 * M, 4.6, 7.4, 3.2 * M, C_TILE)
wall.hip_roof(gx0, gate_y, gz + 12.7 * M, 4.6, 7.4, 2.6 * M, C_TILE, over=1.30, lift=0.25 * M)
wall.make()

# ---------------------------------------------------------------- 天心阁（真实尺度 17.5m）
pg = MB('SM_tianxin', smooth=False)
tx, ty = shore_x(CY) + 3.0, CY + 34.0
tz = ground_z(tx, ty)
pg.box(tx, ty, tz - 0.2, 11.0 * M, 9.0 * M, 1.6 * M, C_ROCK)     # 台基
cz = tz + 1.4 * M
for i in range(3):
    s = 1.0 - 0.22 * i
    w, d = 6.4 * M * s, 5.2 * M * s
    cz = pg.box(tx, ty, cz, w, d, 3.0 * M, C_WALL)
    cz = pg.hip_roof(tx, ty, cz, w, d, 1.9 * M, C_TILE, over=1.34, lift=0.30 * M)
    cz += 0.5 * M
pg.make()

# ---------------------------------------------------------------- 街巷
road = MB('SM_roads', smooth=True)
CZ0, CZ1 = Y0 + 4, Y1 - 4
XS = [shore_x(CY) + 6.0, shore_x(CY) + 13.0, shore_x(CY) + 21.0, shore_x(CY) + 29.0]
for xr in XS:
    yy = CZ0
    while yy < CZ1 - 2:
        z0 = ground_z(xr, yy) + 0.06
        z1 = ground_z(xr, yy + 2) + 0.06
        a = road.v((xr - 0.7, yy, z0), road.shade(C_ROAD, (0, 0, 1)))
        b = road.v((xr + 0.7, yy, z0), road.shade(C_ROAD, (0, 0, 1)))
        c = road.v((xr + 0.7, yy + 2, z1), road.shade(C_ROAD, (0, 0, 1)))
        d = road.v((xr - 0.7, yy + 2, z1), road.shade(C_ROAD, (0, 0, 1)))
        road.quad(a, b, c, d)
        yy += 2
for yc in (CY - 50, CY - 20, gate_y, CY + 30, CY + 62):
    x0 = XS[0] - 1.0
    x1 = XS[-1] + 1.0
    z0 = ground_z(x0, yc) + 0.06
    z1 = ground_z(x1, yc) + 0.06
    a = road.v((x0, yc - 0.8, z0), road.shade(C_ROAD, (0, 0, 1)))
    b = road.v((x1, yc - 0.8, z1), road.shade(C_ROAD, (0, 0, 1)))
    c = road.v((x1, yc + 0.8, z1), road.shade(C_ROAD, (0, 0, 1)))
    d = road.v((x0, yc + 0.8, z0), road.shade(C_ROAD, (0, 0, 1)))
    road.quad(a, b, c, d)
road.make()

# ---------------------------------------------------------------- 民居街坊
hs = MB('SM_houses')
rng = np.random.default_rng(23)
for xi in range(len(XS) - 1):
    for yc in np.arange(CZ0 + 3, CZ1 - 3, 3.6):
        for k in range(2):
            hx = XS[xi] + 1.6 + k * 2.2 + rng.uniform(-0.3, 0.3)
            hy = yc + rng.uniform(-0.6, 0.6)
            if is_water(hx, hy):
                continue
            hz = ground_z(hx, hy)
            w = rng.uniform(2.6, 4.4)
            d = rng.uniform(2.4, 3.6)
            h = rng.uniform(2.6, 4.0) * M * 3
            hs.box(hx, hy, hz - 0.05, w, d, h, C_WALL)
            hs.hip_roof(hx, hy, hz + h, w, d, rng.uniform(1.2, 1.8) * M * 3, C_TILE, over=1.20)
hs.make()

# ---------------------------------------------------------------- 细树与柳
tree = MB('SM_trees_fine')
willow = MB('SM_willow')


def fine_tree(x, y, z, s):
    th = 0.55 * s
    tree.v((x - 0.05 * s, y, z), tree.shade(C_TRUNK, (0, 0, 1)))
    tree.v((x + 0.04 * s, y + 0.03 * s, z + th), tree.shade(C_TRUNK, (0, 0, 1)))
    for Li in range(3):
        cz = z + th * (0.80 + 0.42 * Li)
        r = (0.46 - 0.09 * Li) * s
        seg = 7
        ring = []
        for k in range(seg):
            a = 2 * math.pi * k / seg
            ring.append(tree.v((x + math.cos(a) * r + rng.uniform(-0.05, 0.05) * s,
                                y + math.sin(a) * r * 0.88 + rng.uniform(-0.05, 0.05) * s,
                                cz + math.sin(a * 3) * 0.06 * s),
                               tree.shade(C_LEAF, (math.cos(a), math.sin(a), 0.5))))
        apex = tree.v((x + rng.uniform(-0.05, 0.05) * s, y + rng.uniform(-0.05, 0.05) * s,
                       cz + r * 1.05), tree.shade(C_LEAF, (0, 0, 1)))
        under = tree.v((x, y, cz - r * 0.25), tree.shade(C_LEAF, (0, 0, -1)))
        for k in range(seg):
            k2 = (k + 1) % seg
            tree.F.append((ring[k], ring[k2], apex))
            tree.F.append((ring[k2], ring[k], under))


def willow_tree(x, y, z, s):
    th = 0.9 * s
    willow.v((x, y, z), willow.shade(C_TRUNK, (0, 0, 1)))
    willow.v((x + 0.1 * s, y, z + th), willow.shade(C_TRUNK, (0, 0, 1)))
    nb = 7
    for b in range(nb):
        a = 2 * math.pi * b / nb + rng.uniform(-0.2, 0.2)
        bx = x + math.cos(a) * 0.18 * s
        by = y + math.sin(a) * 0.18 * s
        bz = z + th
        seg = 5
        prev = None
        for k in range(seg + 1):
            t = k / seg
            px = bx + math.cos(a) * 0.62 * s * math.sin(t * 1.9)
            py = by + math.sin(a) * 0.62 * s * math.sin(t * 1.9)
            pz = bz + 0.24 * s * math.sin(t * 2.4) - 1.30 * s * (t ** 1.7)
            wdt = 0.10 * s * (1.0 - 0.85 * t)
            # 叶片宽度方向取水平垂直分量
            ox, oy = -math.sin(a) * wdt, math.cos(a) * wdt
            if prev is not None:
                a0 = willow.v((prev[0] - ox, prev[1] - oy, prev[2]), willow.shade(C_WILLOW, (0, 0, 1)))
                a1 = willow.v((prev[0] + ox, prev[1] + oy, prev[2]), willow.shade(C_WILLOW, (0, 0, 1)))
                b0 = willow.v((px - ox, py - oy, pz), willow.shade(C_WILLOW, (0, 0, 1)))
                b1 = willow.v((px + ox, py + oy, pz), willow.shade(C_WILLOW, (0, 0, 1)))
                willow.F.append((a0, a1, b1, b0))
            prev = (px, py, pz)


# 沿水线栽柳、成片种树
for j in range(NY):
    y = CY - HALF_Y + j * STEP
    for side in (-1, 1):
        for k in range(120):
            x = CX + side * (4.0 + k * 0.5)
            if not is_water(x, y):
                if rng.random() < 0.55:
                    willow_tree(x + rng.uniform(-0.4, 0.4), y + rng.uniform(-0.5, 0.5),
                                ground_z(x, y), rng.uniform(0.9, 1.5))
                break

for _ in range(1600):
    x = CX + rng.uniform(-HALF_X, HALF_X)
    y = CY + rng.uniform(-HALF_Y, HALF_Y)
    if is_water(x, y):
        continue
    if x > shore_x(y) + 2.0 and rng.random() < 0.55:
        continue
    fine_tree(x, y, ground_z(x, y), rng.uniform(0.7, 1.3))

tob = tree.make()
wob = willow.make()

# 删掉旧版粗地形与粗树
for n in ('SM_terrain', 'SM_trees_west', 'SM_trees_east', 'SM_trees_isle', 'SM_buildings', 'PRE_water'):
    o = bpy.data.objects.get(n)
    if o:
        bpy.data.objects.remove(o, do_unlink=True)

sc = bpy.context.scene
cam = bpy.data.objects['CAM_ink']
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 125.0
A = math.radians(79.0)
d = 260.0
cam.location = (CX - 4.0, CY - d * math.sin(A), 22.0 + d * math.cos(A))
cam.rotation_euler = (A, 0.0, math.radians(2.0))
sc.camera = cam
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\city1.png'
bpy.ops.render.render(write_still=True)
print('CITY_OK trees=%d willowf=%d' % (len(tob.data.vertices), len(wob.data.polygons)))

