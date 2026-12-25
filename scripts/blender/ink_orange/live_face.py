import bpy
import math
from mathutils import Vector

HEADC = Vector((0.0, -0.45, 6.62))
HS = Vector((1.58, 1.44, 1.94))


def s2l(c):
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


C_DARK = s2l((0.16, 0.16, 0.15))
C_LIP = s2l((0.42, 0.38, 0.35))
C_BROW = s2l((0.20, 0.20, 0.19))
C_EYEW = s2l((0.62, 0.60, 0.56))
MAT = bpy.data.materials['MAT_ink']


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


def surf(nx, ny, nz, lift=0.0):
    taper = 1.0 - 0.26 * max(0.0, -nz - 0.28)
    base = Vector((nx * HS.x * taper, ny * HS.y, nz * HS.z))
    nrm = Vector((base.x / HS.x ** 2, base.y / HS.y ** 2, base.z / HS.z ** 2)).normalized()
    p = HEADC + base + nrm * (face_disp(nx, -ny, nz) + lift)
    return p, nrm


V, F, C = [], [], []


def patch(cx_nx, cx_nz, w, h, col, lift=0.03, seg=10, tilt=0.0):
    """在面部参数空间贴一块椭圆斑（点安全沿椭球面展开）"""
    off = len(V)
    for k in range(seg + 1):
        th = 2 * math.pi * k / seg
        u = math.cos(th) * w
        v = math.sin(th) * h
        ux = u * math.cos(tilt) - v * math.sin(tilt)
        uz = u * math.sin(tilt) + v * math.cos(tilt)
        nx = cx_nx + ux
        nz = cx_nz + uz
        s = math.sqrt(max(0.02, 1.0 - nx * nx - nz * nz))
        p, nrm = surf(nx, -s, nz, lift)
        V.append((p.x, p.y, p.z))
        C.append(col)
    for k in range(seg):
        F.append((off + k, off + (k + 1) % seg, off + seg))
    return off


# 眉（左右，斜向上外）
patch(-0.33, 0.40, 0.22, 0.042, C_BROW, 0.050, 12, tilt=-0.16)
patch(0.33, 0.40, 0.22, 0.042, C_BROW, 0.050, 12, tilt=0.16)
# 眼（左右，杏仁形，略内凹）
patch(-0.33, 0.28, 0.17, 0.052, C_DARK, 0.012, 12, tilt=-0.08)
patch(0.33, 0.28, 0.17, 0.052, C_DARK, 0.012, 12, tilt=0.08)
# 上眼睑压暗
patch(-0.33, 0.325, 0.19, 0.020, C_BROW, 0.030, 10, tilt=-0.08)
patch(0.33, 0.325, 0.19, 0.020, C_BROW, 0.030, 10, tilt=0.08)
# 唇：上唇与下唇之间的一道暗线
patch(0.0, -0.22, 0.30, 0.018, C_DARK, 0.020, 12)
patch(0.0, -0.268, 0.26, 0.045, C_LIP, 0.030, 12)
# 鼻底暗影
patch(0.0, -0.075, 0.17, 0.032, C_BROW, 0.010, 12)
# 人中
patch(0.0, -0.175, 0.055, 0.036, C_BROW, 0.012, 8)

me = bpy.data.meshes.new('SM_monument_face')
me.from_pydata(V, [], F)
me.update()
ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
for i, c in enumerate(C):
    ca.data[i].color = (c[0], c[1], c[2], 1.0)
for p in me.polygons:
    p.use_smooth = True
me.materials.append(MAT)

old = bpy.data.objects.get('SM_monument_face')
if old:
    bpy.data.objects.remove(old, do_unlink=True)
ob = bpy.data.objects.new('SM_monument_face', me)
bpy.context.scene.collection.objects.link(ob)
ob.parent = bpy.data.objects['SM_monument']
ob.location = (0, 0, 0)
ob.matrix_parent_inverse.identity()

sc = bpy.context.scene
sc.camera = bpy.data.objects['CAM_statue']
sc.render.resolution_x = 1400
sc.render.resolution_y = 900
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\statue3.png'
bpy.ops.render.render(write_still=True)
sc.camera = bpy.data.objects['CAM_ink']
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
print('FACE_OK verts=%d' % len(V))


