import bpy
import math
import random
from mathutils import Vector, noise

random.seed(20261224)

TERR = bpy.data.objects['SM_terrain']
TIPX, TIPY = -100.0, -190.0
hit, loc, nor, idx = TERR.ray_cast(Vector((TIPX, TIPY, 500.0)), Vector((0, 0, -1)))
Z0 = loc.z if hit else 1.2

MAT = bpy.data.materials['MAT_ink']
L = Vector((-0.45, -0.75, 0.48)).normalized()   # 假想光：左上前

V, F, C = [], [], []


def s2l(c):
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


C_ROCK = s2l((0.46, 0.45, 0.42))
C_ROCK2 = s2l((0.34, 0.34, 0.32))
C_SKIN = s2l((0.52, 0.50, 0.46))
C_HAIR = s2l((0.26, 0.27, 0.25))


def shade(base, n):
    """法线方向假光，做出体积"""
    d = max(0.0, n.normalized().dot(L))
    k = 0.42 + 0.78 * d
    return (min(1.0, base[0] * k), min(1.0, base[1] * k), min(1.0, base[2] * k))


def push_v(v, c):
    V.append((v[0], v[1], v[2]))
    C.append(c)
    return len(V) - 1


# ---------------------------------------------------------------- 岩体（肩）
RX, RY = 7.2, 2.3
NX, NY = 44, 10
idx_grid = []
for j in range(NY + 1):
    row = []
    ty = j / NY
    y = -RY + 2 * RY * ty
    for i in range(NX + 1):
        tx = i / NX
        x = -RX + 2 * RX * tx
        # 顶面：中间隆起托住脖颈，两端低，叠层起伏
        top = 3.0 + 1.5 * math.exp(-((x / 2.6) ** 2)) - 0.55 * abs(tx - 0.5) * 2
        top += noise.noise(Vector((x * 0.30, y * 0.30, 0.0))) * 0.45
        top += 0.16 * math.sin(x * 2.7 + y * 1.3)
        edge = min(tx, 1 - tx, ty, 1 - ty)
        top *= 0.72 + 0.28 * min(1.0, edge * 6)
        z = top
        # 侧面鼓胀与凿痕
        bulge = 0.14 * noise.noise(Vector((x * 0.5, y * 0.5, 3.0)))
        px = x + bulge * (1 if tx > 0.5 else -1)
        py = y + bulge
        col = C_ROCK if ((z * 3.1 + noise.noise(Vector((x * 0.6, y * 0.6, 9.0))) * 0.4) % 1.0) > 0.42 else C_ROCK2
        n = Vector((0.2 * (1 if tx > 0.5 else -1), 0.1 * (1 if ty > 0.5 else -1), 1.0))
        row.append(push_v((px, py, z), shade(col, n)))
    idx_grid.append(row)

for j in range(NY):
    for i in range(NX):
        a = idx_grid[j][i]
        F.append((a, idx_grid[j][i + 1], idx_grid[j + 1][i + 1], idx_grid[j + 1][i]))

# 岩体立面（沿外缘下落到地面，形成整块山体感）
def skirt():
    loops = []
    for side in range(4):
        pass


# ---------------------------------------------------------------- 头颈
HEADC = Vector((0.0, -0.15, 6.15))
HS = Vector((1.42, 1.32, 1.72))     # 头椭球半径
SEG, RING = 40, 28


def face_disp(nx, ny, nz):
    """面部起伏：眉骨、鼻梁、鼻翼、颧、唇、下颌、耳"""
    d = 0.0
    # 鼻梁到鼻尖
    d += 0.46 * math.exp(-((nx / 0.15) ** 2 + ((nz - 0.02) / 0.30) ** 2)) * max(0.0, ny)
    # 鼻翼
    d += 0.10 * math.exp(-(((abs(nx) - 0.22) / 0.10) ** 2 + ((nz + 0.10) / 0.10) ** 2)) * max(0.0, ny)
    # 眉骨
    d += 0.11 * math.exp(-((nz - 0.34) / 0.10) ** 2) * math.exp(-((nx / 0.5) ** 2)) * max(0.0, ny)
    # 眼窝内凹
    d -= 0.10 * math.exp(-(((abs(nx) - 0.33) / 0.13) ** 2 + ((nz - 0.19) / 0.11) ** 2)) * max(0.0, ny)
    # 颧骨
    d += 0.07 * math.exp(-(((abs(nx) - 0.46) / 0.14) ** 2 + ((nz + 0.05) / 0.18) ** 2)) * max(0.0, ny)
    # 唇
    d += 0.09 * math.exp(-((nx / 0.24) ** 2 + ((nz + 0.30) / 0.09) ** 2)) * max(0.0, ny)
    # 下颌与下巴
    d += 0.10 * math.exp(-((nx / 0.30) ** 2 + ((nz + 0.62) / 0.16) ** 2)) * max(0.0, ny)
    # 耳
    d += 0.12 * math.exp(-(((abs(nx) - 0.93) / 0.10) ** 2 + ((nz - 0.02) / 0.16) ** 2))
    return d


head_idx = []
for j in range(RING + 1):
    phi = math.pi * j / RING
    row = []
    for k in range(SEG):
        th = 2 * math.pi * k / SEG
        nx = math.sin(phi) * math.sin(th)     # +x 右
        ny = -math.sin(phi) * math.cos(th)    # -y 前（面朝镜头）
        nz = math.cos(phi)
        dsp = face_disp(nx, -ny, nz)
        # 下颌收窄
        taper = 1.0 - 0.30 * max(0.0, -nz - 0.25)
        px = HEADC.x + (nx * HS.x * taper) * (1 + dsp / HS.x)
        py = HEADC.y + (ny * HS.y) * (1 + dsp / HS.y)
        pz = HEADC.z + nz * HS.z * (1 + dsp / HS.z * 0.7)
        n = Vector((nx, ny, nz))
        v = Vector((px, py, pz)) - HEADC
        v.normalize()
        row.append(push_v((px, py, pz), shade(C_SKIN, v)))
    head_idx.append(row)

for j in range(RING):
    for k in range(SEG):
        a = head_idx[j][k]
        b = head_idx[j][(k + 1) % SEG]
        F.append((a, b, head_idx[j + 1][(k + 1) % SEG], head_idx[j + 1][k]))

# 脖颈：从岩体顶穿入头部
NSEG = 20
neck_rows = []
for j in range(5):
    t = j / 4.0
    z = 4.15 + t * 1.15
    r = 0.92 + 0.30 * (1 - t)
    row = []
    for k in range(NSEG):
        th = 2 * math.pi * k / NSEG
        jag = 1.0 + 0.10 * noise.noise(Vector((math.cos(th) * 2.0, math.sin(th) * 2.0, j * 0.5)))
        px = math.cos(th) * r * 1.05 * jag
        py = math.sin(th) * r * 0.92 * jag - 0.15
        n = Vector((math.cos(th), math.sin(th), 0.15))
        row.append(push_v((px, py, z), shade(C_SKIN, n)))
    neck_rows.append(row)
for j in range(4):
    for k in range(NSEG):
        a = neck_rows[j][k]
        b = neck_rows[j][(k + 1) % NSEG]
        F.append((a, b, neck_rows[j + 1][(k + 1) % NSEG], neck_rows[j + 1][k]))

# ---------------------------------------------------------------- 头发：向后上方掠起的碎浪
LOCKS = 16
for i in range(LOCKS):
    t = i / (LOCKS - 1.0)
    ang = math.pi * (0.18 + 1.64 * t)          # 绕头顶半圈
    # 发块起点在头顶偏后
    bx = math.cos(ang) * 1.30
    by = math.sin(ang) * 1.25 - 0.10
    bz = 6.15 + 1.34 + 0.30 * math.sin(ang * 1.1)
    ln = 1.55 + 0.95 * abs(math.sin(ang * 2.3 + 1.1))
    w = 0.42 + 0.16 * noise.noise(Vector((bx * 2.0, by * 2.0, 1.0)))
    # 向后上方扫
    dx, dy, dz = (0.62 * math.cos(ang), 0.95, 0.75 + 0.35 * noise.noise(Vector((i * 1.7, 0.0, 2.0))))
    nrm = math.sqrt(dx * dx + dy * dy + dz * dz)
    dx, dy, dz = dx / nrm * ln, dy / nrm * ln, dz / nrm * ln
    ex, ey, ez = bx + dx, by + dy, bz + dz
    quad = []
    for (u, vv) in ((-1, 0), (1, 0), (1, 1), (-1, 1)):
        tipk = 0.62 if vv else 1.0
        px = bx + dx * vv + u * w * tipk * 0.9
        py = by + dy * vv + u * w * 0.35
        pz = bz + dz * vv - 0.18 * vv * vv + 0.12 * noise.noise(Vector((px, py, pz0 := 3.0))) * vv
        n = Vector((u * 0.5, 0.55, 0.68))
        quad.append(push_v((px, py, pz), shade(C_HAIR, n)))
    F.append((quad[0], quad[1], quad[2], quad[3]))

# 发际内层：包住后脑
for j in range(10):
    phi = math.pi * (0.10 + 0.40 * j / 9.0)
    for k in range(16):
        th = 2 * math.pi * k / 16
        nx = math.sin(phi) * math.sin(th)
        ny = -math.sin(phi) * math.cos(th)
        nz = math.cos(phi)
        if ny < -0.35:
            continue
        r = 1.12 + 0.14 * noise.noise(Vector((nx * 3.0, ny * 3.0, nz * 3.0)))
        px = HEADC.x + nx * HS.x * r
        py = HEADC.y + ny * HS.y * r + 0.18
        pz = HEADC.z + nz * HS.z * r
        push_v((px, py, pz), shade(C_HAIR, Vector((nx, ny, nz))))

# ---------------------------------------------------------------- 生成网格
me = bpy.data.meshes.new('SM_monument')
me.from_pydata(V, [], F)
me.update()
ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
for i, c in enumerate(C[:len(me.vertices)]):
    ca.data[i].color = (c[0], c[1], c[2], 1.0)
for p in me.polygons:
    p.use_smooth = True
me.materials.append(MAT)

old = bpy.data.objects.get('SM_monument')
if old:
    bpy.data.objects.remove(old, do_unlink=True)
ob = bpy.data.objects.new('SM_monument', me)
bpy.context.scene.collection.objects.link(ob)
ob.location = (TIPX, TIPY, Z0)
ob.scale = (1.0, 1.0, 1.0)

# 近景相机
for cn in ('CAM_statue',):
    o = bpy.data.objects.get(cn)
    if o:
        bpy.data.objects.remove(o, do_unlink=True)
cam_d = bpy.data.cameras.new('CAM_statue')
cam_d.type = 'ORTHO'
cam_d.ortho_scale = 26.0
cam_d.clip_end = 4000.0
cam = bpy.data.objects.new('CAM_statue', cam_d)
cam.location = (TIPX + 9, TIPY - 26, Z0 + 9)
cam.rotation_euler = (math.radians(78.0), 0.0, math.radians(19.0))
bpy.context.scene.collection.objects.link(cam)

sc = bpy.context.scene
sc.camera = cam
sc.render.resolution_x = 1400
sc.render.resolution_y = 900
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\statue1.png'
bpy.ops.render.render(write_still=True)
sc.camera = bpy.data.objects['CAM_ink']
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
print('STATUE_OK verts=%d faces=%d z=%.2f' % (len(V), len(F), Z0))
