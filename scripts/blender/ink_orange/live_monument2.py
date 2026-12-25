import bpy
import math
from mathutils import Vector

# 放大洲头雕塑到可读尺寸，并出一张近景渲染
S = 1.8
C = bpy.data.objects.get('SM_monument')
if C:
    bpy.data.objects.remove(C, do_unlink=True)

TERR = bpy.data.objects['SM_terrain']
TIPX, TIPY = -100.0, -190.0
hit, loc, nor, idx = TERR.ray_cast(Vector((TIPX, TIPY, 400.0)), Vector((0, 0, -1)))
z0 = loc.z if hit else 1.2

MAT = bpy.data.materials['MAT_ink']
V, F, CC = [], [], []


def box(cx, cy, cz, sx, sy, sz, col, taper=1.0):
    off = len(V)
    for (dx, dy, dz, sc) in ((-1, -1, 0, 1), (1, -1, 0, 1), (1, 1, 0, 1), (-1, 1, 0, 1),
                             (-1, -1, 1, taper), (1, -1, 1, taper), (1, 1, 1, taper), (-1, 1, 1, taper)):
        V.append((cx + dx * sx / 2 * sc, cy + dy * sy / 2 * sc, cz + dz * sz))
        CC.append(col)
    for f in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        F.append(tuple(i + off for i in f))


def blob(cx, cy, cz, rx, ry, rz, col, seg=14, ring=7):
    off = len(V)
    for j in range(ring + 1):
        phi = math.pi * j / ring
        for k in range(seg):
            th = 2 * math.pi * k / seg
            V.append((cx + math.sin(phi) * math.cos(th) * rx,
                      cy + math.sin(phi) * math.sin(th) * ry,
                      cz + math.cos(phi) * rz))
            CC.append(col)
    for j in range(ring):
        for k in range(seg):
            a = off + j * seg + k
            b = off + j * seg + (k + 1) % seg
            F.append((a, b, b + seg, a + seg))


C_STONE = (0.34, 0.34, 0.32)
C_BODY = (0.13, 0.15, 0.14)


def s2l(c):
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


C_STONE = s2l(C_STONE)
C_BODY = s2l(C_BODY)
x, y = TIPX, TIPY
box(x, y, z0 - 0.3, 7.2 * S, 4.6 * S, 0.8 * S, C_STONE)
box(x, y, z0 + 0.5 * S, 5.8 * S, 3.6 * S, 1.0 * S, C_STONE, taper=0.94)
box(x, y, z0 + 1.5 * S, 5.2 * S, 2.8 * S, 1.6 * S, C_BODY, taper=0.92)
box(x, y, z0 + 2.9 * S, 3.4 * S, 2.1 * S, 0.9 * S, C_BODY, taper=0.72)
blob(x, y - 0.2, z0 + 4.0 * S, 1.0 * S, 0.95 * S, 1.2 * S, C_BODY)

me = bpy.data.meshes.new('SM_monument')
me.from_pydata(V, [], F)
me.update()
ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
for i, c in enumerate(CC):
    ca.data[i].color = (c[0], c[1], c[2], 1.0)
for p in me.polygons:
    p.use_smooth = True
me.materials.append(MAT)
ob = bpy.data.objects.new('SM_monument', me)
bpy.context.scene.collection.objects.link(ob)

# 近景相机
cam_d = bpy.data.cameras.new('CAM_close')
cam_d.type = 'ORTHO'
cam_d.ortho_scale = 90.0
cam_d.clip_end = 4000.0
cam = bpy.data.objects.new('CAM_close', cam_d)
cam.location = (x + 40, y - 90, z0 + 55)
cam.rotation_euler = (math.radians(70.0), 0.0, math.radians(20.0))
bpy.context.scene.collection.objects.link(cam)

sc = bpy.context.scene
sc.camera = cam
sc.render.resolution_x = 1200
sc.render.resolution_y = 800
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\monument.png'
bpy.ops.render.render(write_still=True)

sc.camera = bpy.data.objects['CAM_ink']
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
print('MONUMENT_SCALED_OK z=%.2f' % z0)
