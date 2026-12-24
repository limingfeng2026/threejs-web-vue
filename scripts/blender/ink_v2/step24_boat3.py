# step24: 篷加大拱起、舱底抬到水面之上
import bpy
import math
from mathutils import Vector

MAT = bpy.data.materials.get('MAT_ink')
OL_MAT = bpy.data.materials.get('MAT_outline')
COLL = bpy.context.scene.collection


def s2l(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


C_INNER = (0.470, 0.390, 0.295)
C_CANOPY = (0.430, 0.370, 0.305)
C_RIM = (0.395, 0.325, 0.245)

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


def new_mesh(name, verts, faces, rgb, shade=0.0):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    me.update()
    ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    lin = s2l(rgb)
    f = 1.0 - max(0.0, min(0.85, shade))
    for i in range(len(me.vertices)):
        ca.data[i].color = (lin[0] * f, lin[1] * f, lin[2] * f, 1.0)
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    COLL.objects.link(ob)
    me.materials.append(MAT)
    ob.location = (BX, BY, BZ)
    ob.rotation_euler = (0, 0, BROT)
    return ob


def drop(names):
    for n in names:
        for o in list(bpy.data.objects):
            if o.name == n or o.name == n + '_ol':
                me = o.data
                bpy.data.objects.remove(o, do_unlink=True)
                if me.users == 0:
                    bpy.data.meshes.remove(me)


# ---------- 舱内：整体抬到水面以上 ----------
drop(['SM_boat_inner'])
verts, faces = [], []
for i in range(NS + 1):
    sx, hw, hz, lift = section(i)
    for k in WID:
        verts.append((sx, k * hw * 0.88, hz * (abs(k) ** 1.7) + lift - 0.28))
for i in range(NS):
    for j in range(NW - 1):
        a = i * NW + j
        faces.append((a + NW, a + NW + 1, a + 1, a))
new_mesh('SM_boat_inner', verts, faces, C_INNER, shade=0.16)

# ---------- 乌篷：加宽加高 ----------
drop(['SM_boat_canopy'] + ['SM_boat_hoop_%d' % i for i in range(6)])
CV0, CV1 = -L * 0.32, L * 0.14
NR, NC = 18, 12
cv, cf = [], []
for i in range(NR + 1):
    ax = CV0 + (CV1 - CV0) * i / NR
    t = i / NR
    rad = W * 0.62 * (0.82 + 0.18 * math.sin(math.pi * (0.10 + 0.80 * t)))
    for k in range(NC + 1):
        a = math.pi * k / NC
        cv.append((ax, -rad * math.cos(a), H * 0.56 + rad * 0.92 * math.sin(a)))
for i in range(NR):
    for k in range(NC):
        a = i * (NC + 1) + k
        cf.append((a, a + 1, a + NC + 2, a + NC + 1))
new_mesh('SM_boat_canopy', cv, cf, C_CANOPY, shade=0.05)

for hi, hf in enumerate((0.20, 0.42, 0.64, 0.86)):
    hv, hhf = [], []
    px = CV0 + (CV1 - CV0) * hf
    rad = W * 0.62 * (0.82 + 0.18 * math.sin(math.pi * (0.10 + 0.80 * (hf + 0.012))))
    for k in range(NC + 1):
        a = math.pi * k / NC
        for dx in (-0.18, 0.18):
            hv.append((px + dx, -rad * 1.04 * math.cos(a),
                       H * 0.56 + rad * 0.94 * math.sin(a) + 0.03))
    for k in range(NC):
        a = k * 2
        hhf.append((a, a + 1, a + 3, a + 2))
    new_mesh('SM_boat_hoop_%d' % hi, hv, hhf, C_RIM, shade=0.14)

# ---------- 勾边 ----------
def make_outline(ob, thick):
    import bmesh
    me = ob.data.copy()
    me.name = ob.name + '_ol'
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    for v in bm.verts:
        v.co = v.co + v.normal * thick
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    while me.color_attributes:
        me.color_attributes.remove(me.color_attributes[0])
    ol = bpy.data.objects.new(ob.name + '_ol', me)
    ol.matrix_world = ob.matrix_world.copy()
    COLL.objects.link(ol)
    me.materials.clear()
    me.materials.append(OL_MAT)
    return ol


for n in ['SM_boat_inner', 'SM_boat_canopy'] + ['SM_boat_hoop_%d' % i for i in range(4)]:
    ob = bpy.data.objects.get(n)
    if ob:
        make_outline(ob, 0.18)

# 水面不接收船影
wat = bpy.data.objects.get('SM_water')
if wat:
    wat.visible_shadow = False
print('boat v2 ok')

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.view_settings.exposure = 0.16
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p24.png'
bpy.ops.render.render(write_still=True)
print('STEP24_OK')
