import bpy
import math
import numpy as np
from mathutils import Vector, noise

BASE = r'D:\myTest\vue3-element-app\scripts\blender\ink_orange'
G = np.load(BASE + r'\dem\grid.npz')
T, D, W, ISLE = G['terr'], G['dist'], G['water'], G['isle']
N = T.shape[0]
WORLD = 1000.0
UPM = 12200.0 / WORLD
VEX = 7.5
KZ = VEX / UPM
WL = 28.0
RIVER_Z = -3.0


def s2l(c):
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


def smoothstep(a, b, t):
    if b <= a:
        return 0.0 if t < a else 1.0
    t = max(0.0, min(1.0, (t - a) / (b - a)))
    return t * t * (3 - 2 * t)


def bilin(a, fx, fy):
    x = max(0.0, min(N - 1.001, fx * (N - 1)))
    y = max(0.0, min(N - 1.001, fy * (N - 1)))
    i0, j0 = int(x), int(y)
    tx, ty = x - i0, y - j0
    return float(a[j0, i0] * (1 - tx) * (1 - ty) + a[j0, i0 + 1] * tx * (1 - ty)
                 + a[j0 + 1, i0] * (1 - tx) * ty + a[j0 + 1, i0 + 1] * tx * ty)


def samp(x, y):
    fx, fy = x / WORLD + 0.5, 0.5 - y / WORLD
    return bilin(T, fx, fy), bilin(D, fx, fy), bilin(W, fx, fy), bilin(ISLE, fx, fy)


def ground_z(x, y):
    h, dd, w, _ = samp(x, y)
    if w > 0.5:
        return RIVER_Z
    raw = max((h - WL) * KZ, 1.2)
    return max(RIVER_Z + (raw - RIVER_Z) * smoothstep(0.0, 26.0, dd), 1.2)


LIGHT = Vector((-0.45, -0.72, 0.52))
C_TRUNK = s2l((0.15, 0.145, 0.14))
C_LEAF = s2l((0.19, 0.21, 0.20))
C_LEAF2 = s2l((0.27, 0.29, 0.27))
C_AUT = s2l((0.56, 0.23, 0.10))
C_AUT2 = s2l((0.70, 0.40, 0.15))
C_WILLOW = s2l((0.30, 0.34, 0.28))
MAT = bpy.data.materials['MAT_ink']
rng = np.random.default_rng(31)


class MB:
    def __init__(self, name, smooth=False):
        self.name = name
        self.V, self.F, self.C = [], [], []
        self.smooth = smooth

    def v(self, p, col):
        self.V.append((p[0], p[1], p[2]))
        self.C.append(col)
        return len(self.V) - 1

    def sh(self, col, n, k=1.0):
        nv = Vector(n).normalized()
        s = 0.58 + 0.56 * max(0.0, nv.dot(LIGHT)) + 0.14 * max(0.0, nv.z)
        return tuple(min(1.0, c * s * k) for c in col)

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


tree = MB('SM_trees_fine', smooth=True)
willow = MB('SM_willow', smooth=True)


def limb(mb, p0, p1, r0, r1, col):
    """锥形枝干（四棱）"""
    d = Vector((p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]))
    if d.length < 1e-5:
        return
    d.normalize()
    up = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))
    u = d.cross(up).normalized()
    w = d.cross(u).normalized()
    ring0, ring1 = [], []
    for k in range(4):
        a = math.pi * 0.5 * k + 0.6
        off = u * math.cos(a) + w * math.sin(a)
        ring0.append(mb.v((p0[0] + off.x * r0, p0[1] + off.y * r0, p0[2] + off.z * r0),
                          mb.sh(col, (off.x, off.y, 0.3))))
        ring1.append(mb.v((p1[0] + off.x * r1, p1[1] + off.y * r1, p1[2] + off.z * r1),
                          mb.sh(col, (off.x, off.y, 0.6))))
    for k in range(4):
        k2 = (k + 1) % 4
        mb.F.append((ring0[k], ring0[k2], ring1[k2], ring1[k]))


def ink_clump(mb, c, size, col, layers=3):
    """一坨墨：多层不规则团块，边缘破碎"""
    for L in range(layers):
        r = size * (1.0 - 0.20 * L)
        zc = c[2] + size * 0.16 * L - size * 0.12
        n = 7
        ring = []
        for k in range(n):
            a = 2 * math.pi * k / n + rng.uniform(-0.26, 0.26)
            rr = r * rng.uniform(0.58, 1.06)
            ring.append(mb.v((c[0] + math.cos(a) * rr, c[1] + math.sin(a) * rr,
                              zc + rng.uniform(-0.34, 0.34) * size * 0.32),
                             mb.sh(col, (0, 0, 1), rng.uniform(0.80, 1.14))))
        ctr = mb.v((c[0], c[1], zc + r * 0.34), mb.sh(col, (0, 0, 1), rng.uniform(0.90, 1.10)))
        for k in range(n):
            mb.F.append((ctr, ring[k], ring[(k + 1) % n]))


def leaf_points(mb, c, n, size, col):
    """墨点：零散溅落的小墨片"""
    for _ in range(n):
        px = c[0] + rng.normal(0.0, size * 1.9)
        py = c[1] + rng.normal(0.0, size * 1.9)
        pz = c[2] + rng.normal(0.0, size * 0.8)
        ang = rng.uniform(0, math.pi * 2)
        u = size * rng.uniform(0.30, 0.70)
        v = size * rng.uniform(0.18, 0.44)
        tone = col if rng.random() < 0.6 else C_LEAF2
        k = rng.uniform(0.82, 1.18)
        ux, uy = math.cos(ang) * u, math.sin(ang) * u
        vx, vy = -math.sin(ang) * v, math.cos(ang) * v
        a = mb.v((px - ux, py - uy, pz), mb.sh(tone, (0, 0, 1), k))
        b = mb.v((px + ux, py + uy, pz), mb.sh(tone, (0, 0, 1), k))
        c2 = mb.v((px + ux + vx, py + uy + vy, pz + v * 0.45), mb.sh(tone, (0, 0, 1), k * 0.86))
        d2 = mb.v((px - ux + vx, py - uy + vy, pz + v * 0.45), mb.sh(tone, (0, 0, 1), k * 0.86))
        mb.F.append((a, b, c2, d2))


def tree_ink(auto=False):
    """树冠用色：墨或秋橙红"""
    if auto:
        return C_AUT if rng.random() < 0.65 else C_AUT2
    return C_LEAF if rng.random() < 0.55 else C_LEAF2


def fine_tree(x, y, z, s, col=None):
    """水墨树：微斜主干 + 折枝 + 坨状墨叶"""
    auto = col is None and rng.random() < 0.34
    col = col or tree_ink(auto)
    a0 = rng.uniform(0, math.pi * 2)
    trunk_h = s * rng.uniform(0.44, 0.58)
    top = (x + math.cos(a0) * s * rng.uniform(0.03, 0.09),
           y + math.sin(a0) * s * rng.uniform(0.03, 0.09), z + trunk_h)
    limb(tree, (x, y, z), top, s * 0.038, s * 0.020, C_TRUNK)
    nb = rng.integers(3, 5)
    for b in range(nb):
        a = 2 * math.pi * b / nb + rng.uniform(-0.5, 0.5)
        l1 = s * rng.uniform(0.20, 0.34)
        mid = (top[0] + math.cos(a) * l1 * 0.55, top[1] + math.sin(a) * l1 * 0.55,
               top[2] + l1 * rng.uniform(0.5, 0.85))
        limb(tree, top, mid, s * 0.020, s * 0.012, C_TRUNK)
        for _k in range(rng.integers(2, 4)):
            a2 = a + rng.uniform(-1.15, 1.15)
            l2 = l1 * rng.uniform(0.65, 1.10)
            tip = (mid[0] + math.cos(a2) * l2, mid[1] + math.sin(a2) * l2,
                   mid[2] + l2 * rng.uniform(0.30, 0.85))
            limb(tree, mid, tip, s * 0.011, s * 0.004, C_TRUNK)
            ink_clump(tree, tip, s * rng.uniform(0.25, 0.35), col)
            if rng.random() < 0.5:
                ink_clump(tree, (tip[0] + rng.uniform(-0.1, 0.1) * s,
                                 tip[1] + rng.uniform(-0.1, 0.1) * s,
                                 tip[2] + rng.uniform(0.02, 0.10) * s),
                          s * rng.uniform(0.16, 0.23), col, layers=2)
            leaf_points(tree, tip, 3, s * 0.075, col)
        ink_clump(tree, mid, s * rng.uniform(0.17, 0.25), col, layers=2)


def willow_tree(x, y, z, s):
    """水墨柳：主干 + 上扬枝 + 下垂柳丝带叶"""
    trunk_h = s * 0.40
    top = (x + rng.uniform(-0.05, 0.05) * s, y + rng.uniform(-0.05, 0.05) * s, z + trunk_h)
    limb(willow, (x, y, z), top, s * 0.048, s * 0.030, C_TRUNK)
    nb = 5
    for b in range(nb):
        a = 2 * math.pi * b / nb + rng.uniform(-0.35, 0.35)
        ln = s * rng.uniform(0.26, 0.40)
        mid = (top[0] + math.cos(a) * ln * 0.7, top[1] + math.sin(a) * ln * 0.7,
               top[2] + ln * 0.55)
        limb(willow, top, mid, s * 0.026, s * 0.014, C_TRUNK)
        # 柳丝：从枝端垂落
        ns = rng.integers(3, 5)
        for k in range(ns):
            aa = a + rng.uniform(-0.7, 0.7)
            bx = mid[0] + math.cos(aa) * rng.uniform(0.1, 0.35) * s
            by = mid[1] + math.sin(aa) * rng.uniform(0.1, 0.35) * s
            bz = mid[2] + rng.uniform(-0.05, 0.14) * s
            prev = None
            seg = 5
            for q in range(seg + 1):
                t = q / seg
                px = bx + math.cos(aa) * s * 0.14 * math.sin(t * 1.8)
                py = by + math.sin(aa) * s * 0.14 * math.sin(t * 1.8)
                pz = bz + s * 0.10 * math.sin(t * 2.2) - s * 0.62 * (t ** 1.55)
                wd = s * 0.042 * (1.0 - 0.75 * t)
                ox, oy = -math.sin(aa) * wd, math.cos(aa) * wd
                if prev is not None:
                    a0 = willow.v((prev[0] - ox, prev[1] - oy, prev[2]), willow.sh(C_WILLOW, (0, 0, 1)))
                    a1 = willow.v((prev[0] + ox, prev[1] + oy, prev[2]), willow.sh(C_WILLOW, (0, 0, 1)))
                    b0 = willow.v((px - ox, py - oy, pz), willow.sh(C_WILLOW, (0, 0, 1)))
                    b1 = willow.v((px + ox, py + oy, pz), willow.sh(C_WILLOW, (0, 0, 1)))
                    willow.F.append((a0, a1, b1, b0))
                prev = (px, py, pz)
        leaf_points(willow, mid, 4, s * 0.060, C_WILLOW)

# ---------------------------------------------------------------- 水线定位
def shore_of(y, side):
    """沿 x 扫水掩膜，返回西岸/东岸水线 x"""
    xs = np.arange(-330.0, 330.0, 0.8)
    wet = np.array([samp(x, y)[2] > 0.5 for x in xs])
    idx = np.where(wet)[0]
    if len(idx) < 3:
        return None
    return xs[idx[0]] - 1.0 if side < 0 else xs[idx[-1]] + 1.0


# 建筑占位（与 live_buildings 摆位一致）：种树留空，避免与楼阁重叠
BLD = [
    (-8.0, 95.0, 42.0), (-26.0, -120.0, 33.0), (-20.0, 160.0, 27.0),
    (-30.0, 20.0, 46.0), (-26.0, 158.0, 46.0), (-42.0, -186.0, 44.0),
    (-168.0, 128.0, 42.0), (-178.0, 36.0, 44.0), (-152.0, -46.0, 42.0),
    (-20.0, -40.0, 46.0), (-16.0, -95.0, 46.0), (-26.0, -20.0, 46.0), (-34.0, 70.0, 46.0),
    (-70.0, -230.0, 42.0), (-150.0, 175.0, 46.0), (-140.0, -5.0, 46.0),
    (-176.0, -120.0, 46.0), (-146.0, 250.0, 42.0), (-196.0, 265.0, 42.0),
    (-160.0, 60.0, 46.0), (-120.0, 300.0, 42.0),
    (-186.0, 214.0, 40.0), (-206.0, 58.0, 26.0),
    (-88.0, -58.0, 21.0), (-82.0, 96.0, 25.0), (-92.0, -158.0, 19.0),
    (-86.0, 210.0, 40.0), (-80.0, 20.0, 40.0),
]


def near_bld(x, y, k=1.0):
    return any((x - bx) ** 2 + (y - by) ** 2 < (r * k * 0.55) ** 2 for bx, by, r in BLD)


# ---------------------------------------------------------------- 种树
isle_ct = bank_e = bank_w = 0
tries = 0
while tries < 90000 and (isle_ct < 380 or bank_e < 1100 or bank_w < 1300):
    tries += 1
    x = rng.uniform(-WORLD * 0.5, WORLD * 0.5)
    y = rng.uniform(-WORLD * 0.45, WORLD * 0.48)
    h, dd, w, isl = samp(x, y)
    if w > 0.45:
        continue
    if isl > 0.5:
        if isle_ct >= 380:
            continue
        if near_bld(x, y):
            continue
        s = rng.uniform(1.8, 3.0)
        fine_tree(x, y, ground_z(x, y) - 0.08, s)
        isle_ct += 1
    elif x < -60:
        if bank_w >= 1300 or near_bld(x, y, 0.6):
            continue
        s = rng.uniform(3.6, 7.0)
        fine_tree(x, y, ground_z(x, y) - 0.12, s)
        bank_w += 1
    else:
        if bank_e >= 1100 or near_bld(x, y, 0.6):
            continue
        s = rng.uniform(3.2, 6.0)
        fine_tree(x, y, ground_z(x, y) - 0.12, s)
        bank_e += 1

# ---------------------------------------------------------------- 栽柳
wl = 0
for y in np.arange(-420.0, 470.0, 1.7):
    for side in (-1, 1):
        sx = shore_of(y, side)
        if sx is None:
            continue
        if rng.random() > 0.55:
            continue
        x = sx + side * rng.uniform(0.6, 3.4)
        if samp(x, y)[2] > 0.4 or near_bld(x, y, 0.7):
            continue
        willow_tree(x, y, ground_z(x, y) - 0.12, rng.uniform(3.4, 5.3))
        wl += 1
# 洲上沿边也栽一圈
yi = -190.0
while yi < 300.0:
    for xx in np.arange(-120.0, -40.0, 1.6):
        if samp(xx, yi)[3] > 0.5 and samp(xx, yi)[2] < 0.4:
            for dx in (-1.2, 1.2):
                if samp(xx + dx, yi)[2] > 0.45 or near_bld(xx + dx, yi, 0.7):
                    willow_tree(xx + dx * 0.8, yi, ground_z(xx + dx * 0.8, yi) - 0.08, rng.uniform(1.9, 2.9))
                    wl += 1
            break
    yi += 6.0

# 橘子洲专门密植（按掩膜逐格补，保证洲上长满）
isle_dense = 0
yi = -196.0
while yi < 306.0:
    xx = -118.0
    while xx < -38.0:
        h, dd, w, isl = samp(xx, yi)
        if isl > 0.5 and w < 0.35 and rng.random() < 0.07 and not near_bld(xx, yi):
            jx = xx + rng.uniform(-0.7, 0.7)
            jy = yi + rng.uniform(-0.7, 0.7)
            fine_tree(jx, jy, ground_z(jx, jy) - 0.08, rng.uniform(1.9, 3.4))
            isle_dense += 1
        xx += 1.5
    yi += 1.7

# 远坡林带：只留冠层的墨团，密而成片（坡上远看不散成一根根）
far_ct = 0
ft = 0
while ft < 140000 and far_ct < 3200:
    ft += 1
    x = rng.uniform(-WORLD * 0.5, WORLD * 0.5)
    y = rng.uniform(-WORLD * 0.48, WORLD * 0.48)
    h, dd, w, isl = samp(x, y)
    if w > 0.35 or isl > 0.5 or dd < 80 or near_bld(x, y, 0.7):
        continue
    s = rng.uniform(4.6, 8.4)
    z = ground_z(x, y) - 0.12
    col = tree_ink(rng.random() < 0.30)
    limb(tree, (x, y, z), (x, y, z + s * 0.28), s * 0.026, s * 0.013, C_TRUNK)
    ink_clump(tree, (x, y, z + s * 0.42), s * rng.uniform(0.40, 0.58), col, layers=2)
    if rng.random() < 0.65:
        ink_clump(tree, (x + rng.uniform(-0.18, 0.18) * s, y + rng.uniform(-0.18, 0.18) * s,
                         z + s * rng.uniform(0.30, 0.40)), s * rng.uniform(0.24, 0.40), col, layers=2)
    far_ct += 1

tob = tree.make()
wob = willow.make()

sc = bpy.context.scene
cam = bpy.data.objects['CAM_ink']
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 760.0
cam.location = (-40.0, -520.0, 190.0)
cam.rotation_euler = (math.radians(72.0), 0.0, math.radians(-2.0))
sc.camera = cam
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\or13.png'
bpy.ops.render.render(write_still=True)
print('LIFE_OK isle=%d west=%d east=%d willow=%d verts=%d' % (isle_ct, bank_w, bank_e, wl, len(tob.data.vertices)))


















