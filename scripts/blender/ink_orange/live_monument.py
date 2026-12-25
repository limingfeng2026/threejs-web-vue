import bpy
import math
from mathutils import Vector

# 橘子洲头地标：按真实尺寸 83x41x32m 折算（1 单位≈12.2m），水墨剪影风
TERR = bpy.data.objects.get('SM_terrain')
if not TERR:
    raise SystemExit('no terrain')

TIP = (-100.0, -188.0)  # 洲头（南端，真实掩膜算出的洲尖）


def ground(x, y):
    hit, loc, nor, idx = TERR.ray_cast(Vector((x, y, 400.0)), Vector((0, 0, -1)))
    return loc.z if hit else 0.0


z0 = ground(*TIP)
MAT = bpy.data.materials['MAT_ink']
V, F, C = [], [], []


def box(cx, cy, cz, sx, sy, sz, col, taper=1.0):
    off = len(V)
    for (dx, dy, dz, sc) in ((-1, -1, 0, 1), (1, -1, 0, 1), (1, 1, 0, 1), (-1, 1, 0, 1),
                             (-1, -1, 1, taper), (1, -1, 1, taper), (1, 1, 1, taper), (-1, 1, 1, taper)):
        V.append((cx + dx * sx / 2 * sc, cy + dy * sy / 2 * sc, cz + dz * sz))
        C.append(col)
    for f in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        F.append(tuple(i + off for i in f))


def blob(cx, cy, cz, rx, ry, rz, col, seg=12, ring=6):
    off = len(V)
    for j in range(ring + 1):
        phi = math.pi * j / ring
        for k in range(seg):
            th = 2 * math.pi * k / seg
            V.append((cx + math.sin(phi) * math.cos(th) * rx,
                      cy + math.sin(phi) * math.sin(th) * ry,
                      cz + math.cos(phi) * rz))
            C.append(col)
    for j in range(ring):
        for k in range(seg):
            a = off + j * seg + k
            b = off + j * seg + (k + 1) % seg
            F.append((a, b, b + seg, a + seg))


C_STONE = (0.44, 0.44, 0.42)
C_BODY = (0.30, 0.33, 0.31)
x, y = TIP
box(x, y, z0 - 0.3, 7.2, 4.6, 0.8, C_STONE)             # 台基
box(x, y, z0 + 0.5, 5.8, 3.6, 1.0, C_STONE, taper=0.94)  # 座
box(x, y, z0 + 1.5, 5.2, 2.8, 1.6, C_BODY, taper=0.92)   # 胸像主体
box(x, y, z0 + 2.9, 3.4, 2.1, 0.9, C_BODY, taper=0.72)   # 肩颈
blob(x, y - 0.2, z0 + 4.0, 1.0, 0.95, 1.2, C_BODY, 14, 7)  # 头部剪影

me = bpy.data.meshes.new('SM_monument')
me.from_pydata(V, [], F)
me.update()
ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
for i, c in enumerate(C):
    ca.data[i].color = (c[0], c[1], c[2], 1.0)
for p in me.polygons:
    p.use_smooth = True
me.materials.append(MAT)

old = bpy.data.objects.get('SM_monument')
if old:
    bpy.data.objects.remove(old, do_unlink=True)
ob = bpy.data.objects.new('SM_monument', me)
bpy.context.scene.collection.objects.link(ob)

# 洲头广场：一圈浅色石台
print('MONUMENT_OK z=%.2f' % z0)
