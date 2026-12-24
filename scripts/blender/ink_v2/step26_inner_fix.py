# step26: 舱底抬到水面之上、去掉 inner 勾边，验证黑块
import bpy
import math
from mathutils import Vector

MAT = bpy.data.materials.get('MAT_ink')
COLL = bpy.context.scene.collection


def s2l(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


BX, BY, BZ, BROT = -6.0, 44.0, 0.0, 0.09
L, W, H = 21.0, 5.2, 5.2
NS = 20
WID = [-1.0, -0.86, -0.55, 0.0, 0.55, 0.86, 1.0]
NW = len(WID)


def section(i):
    t = i / NS
    sx = (t - 0.5) * L
    taper = math.sin(math.pi * (0.02 + 0.96 * t)) ** 0.55
    hw = W * 0.5 * (0.05 + 0.95 * taper)
    hz = H * (0.72 + 0.28 * taper)
    lift = H * 0.26 * ((abs(t - 0.5) * 2.0) ** 2.6)
    return sx, hw, hz, lift


for n in ('SM_boat_inner', 'SM_boat_inner_ol'):
    o = bpy.data.objects.get(n)
    if o:
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)

# 舱内：一条贴舷口的深色内衬，位置全部高于水面
verts, faces = [], []
for i in range(NS + 1):
    sx, hw, hz, lift = section(i)
    for k in WID:
        verts.append((sx, k * hw * 0.86,
                      max(0.55, hz * (abs(k) ** 1.7) + lift - 0.9)))
for i in range(NS):
    for j in range(NW - 1):
        a = i * NW + j
        faces.append((a + NW, a + NW + 1, a + 1, a))
me = bpy.data.meshes.new('SM_boat_inner')
me.from_pydata(verts, [], faces)
me.update()
ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
lin = s2l((0.470, 0.390, 0.295))
for i in range(len(me.vertices)):
    ca.data[i].color = (lin[0] * 0.86, lin[1] * 0.86, lin[2] * 0.86, 1.0)
for p in me.polygons:
    p.use_smooth = True
ob = bpy.data.objects.new('SM_boat_inner', me)
COLL.objects.link(ob)
me.materials.append(MAT)
ob.location = (BX, BY, BZ)
ob.rotation_euler = (0, 0, BROT)

bb = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
print('inner z %.2f..%.2f' % (min(v.z for v in bb), max(v.z for v in bb)))

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.view_settings.exposure = 0.16
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p26.png'
bpy.ops.render.render(write_still=True)
print('STEP26_OK')
