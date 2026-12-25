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
L = Vector((-0.45, -0.72, 0.52)).normalized()

V, F, C = [], [], []


def s2l(c):
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


C_ROCK = s2l((0.50, 0.49, 0.46))
C_ROCK2 = s2l((0.36, 0.36, 0.34))
C_SKIN = s2l((0.56, 0.53, 0.49))
C_HAIR = s2l((0.24, 0.25, 0.24))


def push(v, c):
    V.append((v[0], v[1], v[2]))
    C.append(c)
    return len(V) - 1


def shade(base, n):
    d = max(0.0, n.normalized().dot(L))
    k = 0.40 + 0.80 * d
    return (min(1.0, base[0] * k), min(1.0, base[1] * k), min(1.0, base[2] * k))


# ---------------------------------------------------------------- 岩体（有厚度、有层理）
RX, RY = 7.4, 2.4
NX, NY = 46, 10
Z_BOT = -0.8


def strata(x, y):
    return 0.13 * math.sin(x * 0.9 + y * 0.6) + 0.09 * noise.noise(Vector((x * 0.7, y * 0.7, 4.0)))


def top_z(x, y, tx, ty):
    base = 3.1 + 1.35 * math.exp(-((x / 2.4) ** 2)) - 0.75 * abs(tx - 0.5)
    base += noise.noise(Vector((x * 0.32, y * 0.32, 0.0))) * 0.40
    base += 0.18 * math.sin(x * 2.6)
    edge = min(tx, 1 - tx, ty, 1 - ty)
    return base * (0.74 + 0.26 * min(1.0, edge * 7))


top_rows = []
for j in range(NY + 1):
    ty = j / NY
    y = -RY + 2 * RY * ty
    row = []
    for i in range(NX + 1):
        tx = i / NX
        x = -RX + 2 * RX * tx
        z = top_z(x, y, tx, ty)
        n = Vector((0.0, 0.0, 1.0)) + Vector(((tx - 0.5) * 0.9, (ty - 0.5) * 0.6, 0.0))
        col = C_ROCK if strata(x, y) > -0.02 else C_ROCK2
        row.append(push((x, y, z), shade(col, n)))
    top_rows.append(row)

for j in range(NY):
    for i in range(NX):
        a = top_rows[j][i]
        F.append((a, top_rows[j][i + 1], top_rows[j + 1][i + 1], top_rows[j + 1][i]))

# 四周裙墙：分层台阶下落
def wall(idx_list, outward):
    prev = idx_list
    zs = [V[k][2] for k in idx_list]
    steps = 4
    for s in range(steps):
        t0 = s / steps
        t1 = (s + 1) / steps
        cur = []
        for n_, k in enumerate(idx_list):
            x, y, z = V[k]
            zz = z * (1 - t1) + Z_BOT * t1
            # 台阶外扩
            off = 0.04 * s
            px = x + outward[0] * off
            py = y + outward[1] * off
            nrm = Vector((outward[0], outward[1], 0.15))
            col = C_ROCK if (s % 2 == 0) else C_ROCK2
            cur.append(push((px, py, zz), shade(col, nrm)))
        for n_ in range(len(prev) - 1):
            F.append((prev[n_], prev[n_ + 1], cur[n_ + 1], cur[n_]))
        prev = cur


wall(top_rows[0], (0, -1))
wall(top_rows[NY], (0, 1))
wall([r[0] for r in top_rows], (-1, 0))
wall([r[NX] for r in top_rows], (1, 0))

# 层理块：几块横向凸出的岩板
for (bx, by, bz, sx, sy, sz) in ((3.2, -RY - 0.15, 1.5, 3.4, 0.5, 0.55),
                                 (-2.6, -RY - 0.1, 2.1, 2.6, 0.45, 0.5),
                                 (5.4, -1.2, 1.1, 1.8, 2.2, 0.5),
                                 (-5.6, 0.6, 1.6, 2.0, 1.8, 0.45)):
    off = []
    for (dx, dy, dz) in ((-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0),
                         (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)):
        off.append(push((bx + dx * sx / 2, by + dy * sy / 2, bz + dz * sz), shade(C_ROCK2, Vector((0, -1, 0.3)))))
    for f in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        F.append(tuple(off[i] for i in f))

# ---------------------------------------------------------------- 头
HEADC = Vector((0.0, -0.45, 6.62))
HS = Vector((1.58, 1.44, 1.94))
SEG, RING = 44, 30


def face_disp(nx, ny, nz):
    d = 0.0
    d += 0.52 * math.exp(-((nx / 0.13) ** 2 + ((nz - 0.04) / 0.26) ** 2)) * max(0.0, ny) ** 1.2
    d += 0.16 * math.exp(-(((abs(nx) - 0.17) / 0.09) ** 2 + ((nz + 0.12) / 0.09) ** 2)) * max(0.0, ny)
    d += 0.14 * math.exp(-((nz - 0.33) / 0.09) ** 2) * math.exp(-((nx / 0.46) ** 2)) * max(0.0, ny)
    d -= 0.13 * math.exp(-(((abs(nx) - 0.30) / 0.12) ** 2 + ((nz - 0.17) / 0.10) ** 2)) * max(0.0, ny)
    d += 0.10 * math.exp(-(((abs(nx) - 0.44) / 0.13) ** 2 + ((nz + 0.02) / 0.16) ** 2)) * max(0.0, ny)
    d += 0.12 * math.exp(-((nx / 0.21) ** 2 + ((nz + 0.31) / 0.08) ** 2)) * max(0.0, ny)
    d += 0.12 * math.exp(-((nx / 0.28) ** 2 + ((nz + 0.60) / 0.15) ** 2)) * max(0.0, ny)
    d += 0.14 * math.exp(-(((abs(nx) - 0.92) / 0.09) ** 2 + ((nz - 0.02) / 0.15) ** 2))
    return d


head_rows = []
for j in range(RING + 1):
    phi = math.pi * j / RING
    row = []
    for k in range(SEG):
        th = 2 * math.pi * k / SEG
        nx = math.sin(phi) * math.sin(th)
        ny = -math.sin(phi) * math.cos(th)
        nz = math.cos(phi)
        dsp = face_disp(nx, -ny, nz)
        taper = 1.0 - 0.17 * max(0.0, -nz - 0.26)
        base = Vector((nx * HS.x * taper, ny * HS.y, nz * HS.z))
        nrm = Vector((base.x / (HS.x ** 2), base.y / (HS.y ** 2), base.z / (HS.z ** 2))).normalized()
        p = HEADC + base + nrm * dsp
        row.append(push(p, shade(C_SKIN, nrm)))
    head_rows.append(row)

for j in range(RING):
    for k in range(SEG):
        a = head_rows[j][k]
        b = head_rows[j][(k + 1) % SEG]
        F.append((a, b, head_rows[j + 1][(k + 1) % SEG], head_rows[j + 1][k]))

# ---------------------------------------------------------------- 颈
NSEG = 24
neck = []
for j in range(6):
    t = j / 5.0
    z = 4.05 + t * 1.75
    r = 1.02 + 0.26 * (1 - t)
    row = []
    for k in range(NSEG):
        th = 2 * math.pi * k / NSEG
        jag = 1.0 + 0.09 * noise.noise(Vector((math.cos(th) * 2.2, math.sin(th) * 2.2, j * 0.6)))
        row.append(push((math.cos(th) * r * jag, math.sin(th) * r * 0.90 * jag - 0.30, z),
                        shade(C_SKIN, Vector((math.cos(th), math.sin(th), 0.2)))))
    neck.append(row)
for j in range(5):
    for k in range(NSEG):
        a = neck[j][k]
        b = neck[j][(k + 1) % NSEG]
        F.append((a, b, neck[j + 1][(k + 1) % NSEG], neck[j + 1][k]))

# ---------------------------------------------------------------- 头发：贴头壳 + 后掠层
def hair_keep(nx, ny, nz):
    if ny > 0.10:
        return True
    return nz > 0.48 - 0.34 * nx * nx

shell, keep = [], []
for j in range(14):
    phi = math.pi * (0.05 + 0.46 * j / 13.0)
    srow, krow = [], []
    for k in range(24):
        th = 2 * math.pi * k / 24
        nx = math.sin(phi) * math.sin(th)
        ny = -math.sin(phi) * math.cos(th)
        nz = math.cos(phi)
        r = 1.13 + 0.09 * noise.noise(Vector((nx * 3.2, ny * 3.2, nz * 3.2)))
        px = HEADC.x + nx * HS.x * r
        py = HEADC.y + ny * HS.y * r + 0.12
        pz = HEADC.z + nz * HS.z * r
        srow.append(push((px, py, pz), shade(C_HAIR, Vector((nx, ny, nz)))))
        krow.append(hair_keep(nx, ny, nz))
    shell.append(srow)
    keep.append(krow)
for j in range(13):
    for k in range(24):
        k2 = (k + 1) % 24
        if not (keep[j][k] and keep[j][k2] and keep[j + 1][k] and keep[j + 1][k2]):
            continue
        F.append((shell[j][k], shell[j][k2], shell[j + 1][k2], shell[j + 1][k]))

# 后掠层：从头顶向后流动的扁片，越靠后越长
for i in range(24):
    t = i / 23.0
    u = -1.05 + 2.10 * t
    bx = u * 1.00
    by = -0.05 + 0.55 * (u * u)
    bz = HEADC.z + HS.z * (0.94 - 0.20 * u * u)
    ln = 1.15 + 0.55 * math.sin(u * 2.4 + 1.1) ** 2 + 0.30 * noise.noise(Vector((i * 1.1, 0.0, 3.0)))
    w = 0.42 + 0.12 * noise.noise(Vector((i * 1.3, 0.0, 1.0)))
    dv = Vector((0.30 * u, 1.10, 0.36 + 0.10 * noise.noise(Vector((i * 0.9, 0.0, 5.0)))))
    dv.normalize()
    quad = []
    for (u, vv) in ((-1, 0), (1, 0), (1, 1), (-1, 1)):
        k2 = 0.62 if vv else 1.0
        px = bx + dv.x * ln * vv + u * w * 0.90 * k2
        py = by + dv.y * ln * vv + u * w * 0.34
        pz = bz + dv.z * ln * vv - 0.34 * vv * vv
        quad.append(push((px, py, pz), shade(C_HAIR, Vector((u * 0.4, 0.6, 0.7)))))
    F.append((quad[0], quad[1], quad[2], quad[3]))

# ---------------------------------------------------------------- 生成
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

# 清掉雕像前方的树，别挡脸
cut = 0
for name in ('SM_trees_isle', 'SM_trees_west', 'SM_trees_east'):
    o = bpy.data.objects.get(name)
    if not o:
        continue
    mw = o.matrix_world
    kill = [v.index for v in o.data.vertices
            if (Vector(mw @ v.co) - Vector((TIPX, TIPY, Z0))).length < 11.0]
    if kill:
        import bmesh
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.verts.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[bm.verts[i] for i in kill], context='VERTS')
        bm.to_mesh(o.data)
        bm.free()
        cut += len(kill)
print('trees cut', cut)

cam = bpy.data.objects.get('CAM_statue')
sc = bpy.context.scene
sc.camera = cam
sc.render.resolution_x = 1400
sc.render.resolution_y = 900
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\statue2.png'
bpy.ops.render.render(write_still=True)
sc.camera = bpy.data.objects['CAM_ink']
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
print('STATUE_OK verts=%d faces=%d' % (len(V), len(F)))





