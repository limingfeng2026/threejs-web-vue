# step23: 船身加高、篷加大、补回渔人、排查多余件
import bpy
import math
import bmesh
from mathutils import Vector

MAT = bpy.data.materials.get('MAT_ink')
OL_MAT = bpy.data.materials.get('MAT_outline')
COLL = bpy.context.scene.collection


def s2l(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


C_HULL = (0.760, 0.640, 0.470)
C_RIM = (0.395, 0.325, 0.245)
C_INNER = (0.470, 0.390, 0.295)
C_CANOPY = (0.430, 0.370, 0.305)
C_POLE = (0.320, 0.270, 0.215)
C_MAN = (0.230, 0.245, 0.235)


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
    return ob


print('--- 现有 boat 件 ---')
for o in sorted([x for x in bpy.data.objects if x.name.startswith('SM_boat')
                 and not x.name.endswith('_ol')], key=lambda x: x.name):
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    print(' ', o.name, 'x %.1f..%.1f' % (min(v.x for v in bb), max(v.x for v in bb)),
          'y %.1f..%.1f' % (min(v.y for v in bb), max(v.y for v in bb)),
          'z %.2f..%.2f' % (min(v.z for v in bb), max(v.z for v in bb)))

BX, BY, BZ, BROT = -6.0, 44.0, 0.0, 0.09

for o in list(bpy.data.objects):
    if o.name.startswith('SM_boat'):
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)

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


def set_xf(ob):
    ob.location = (BX, BY, BZ)
    ob.rotation_euler = (0, 0, BROT)
    return ob


# 外壁
verts, faces = [], []
for i in range(NS + 1):
    sx, hw, hz, lift = section(i)
    for k in WID:
        verts.append((sx, k * hw, hz * (abs(k) ** 1.7) + lift))
for i in range(NS):
    for j in range(NW - 1):
        a = i * NW + j
        faces.append((a, a + 1, a + NW + 1, a + NW))
set_xf(new_mesh('SM_boat_hull', verts, faces, C_HULL))

# 舷沿
verts, faces = [], []
for i in range(NS + 1):
    sx, hw, hz, lift = section(i)
    for k in (-1.0, 1.0):
        zz = hz * (abs(k) ** 1.7) + lift
        verts.append((sx, k * hw, zz))
        verts.append((sx, k * hw * 0.88, zz - 0.20))
for i in range(NS):
    for side in (0, 1):
        o = side * 2
        a, b = i * 4 + o, i * 4 + o + 1
        c, d = (i + 1) * 4 + o + 1, (i + 1) * 4 + o
        faces.append((a, b, c, d) if side else (b, a, d, c))
set_xf(new_mesh('SM_boat_rim', verts, faces, C_RIM, shade=0.10))

# 舱内
verts, faces = [], []
for i in range(NS + 1):
    sx, hw, hz, lift = section(i)
    for k in WID:
        verts.append((sx, k * hw * 0.88, hz * (abs(k) ** 1.7) + lift - 0.70))
for i in range(NS):
    for j in range(NW - 1):
        a = i * NW + j
        faces.append((a + NW, a + NW + 1, a + 1, a))
set_xf(new_mesh('SM_boat_inner', verts, faces, C_INNER, shade=0.16))

# 乌篷（更高更明显的拱）
CV0, CV1 = -L * 0.30, L * 0.16
NR, NC = 18, 12
cv, cf = [], []
for i in range(NR + 1):
    ax = CV0 + (CV1 - CV0) * i / NR
    t = i / NR
    rad = W * 0.46 * (0.80 + 0.20 * math.sin(math.pi * (0.10 + 0.80 * t)))
    for k in range(NC + 1):
        a = math.pi * k / NC
        cv.append((ax, -rad * math.cos(a), H * 0.62 + rad * 0.78 * math.sin(a)))
for i in range(NR):
    for k in range(NC):
        a = i * (NC + 1) + k
        cf.append((a, a + 1, a + NC + 2, a + NC + 1))
set_xf(new_mesh('SM_boat_canopy', cv, cf, C_CANOPY, shade=0.05))

# 竹箍
for hi, hf in enumerate((0.22, 0.44, 0.66, 0.86)):
    hv, hhf = [], []
    px = CV0 + (CV1 - CV0) * hf
    rad = W * 0.46 * (0.80 + 0.20 * math.sin(math.pi * (0.10 + 0.80 * (hf + 0.015))))
    for k in range(NC + 1):
        a = math.pi * k / NC
        for dx in (-0.20, 0.20):
            hv.append((px + dx, -rad * 1.04 * math.cos(a),
                       H * 0.62 + rad * 0.80 * math.sin(a) + 0.04))
    for k in range(NC):
        a = k * 2
        hhf.append((a, a + 1, a + 3, a + 2))
    set_xf(new_mesh('SM_boat_hoop_%d' % hi, hv, hhf, C_RIM, shade=0.14))

# 渔人：圆台身 + 球头
def man(name, mx, my, mz, hgt=2.6):
    vs, fs = [], []
    seg = 10
    prof = [(0.0, 0.46), (0.30, 0.40), (0.62, 0.34), (0.80, 0.30)]
    for (t, r) in prof:
        for s in range(seg):
            th = 2 * math.pi * s / seg
            vs.append((mx + math.cos(th) * r, my + math.sin(th) * r * 0.72, mz + t * hgt))
    for j in range(len(prof) - 1):
        for s in range(seg):
            a = j * seg + s
            b = j * seg + (s + 1) % seg
            fs.append((a, b, b + seg, a + seg))
    hr = 0.36
    cz = mz + hgt + hr * 0.6
    off = len(vs)
    for ring, phi in enumerate((0.0, 0.45, 0.9, 1.35, 1.8, 2.25, 2.7, 3.14)):
        for s in range(seg):
            th = 2 * math.pi * s / seg
            vs.append((mx + math.sin(phi) * math.cos(th) * hr,
                       my + math.sin(phi) * math.sin(th) * hr * 0.85,
                       cz + math.cos(phi) * hr))
    for j in range(7):
        for s in range(seg):
            a = off + j * seg + s
            b = off + j * seg + (s + 1) % seg
            fs.append((a, b, b + seg, a + seg))
    set_xf(new_mesh(name, vs, fs, C_MAN))


man('SM_boat_crew_a', -L * 0.34, 0.0, 1.5, 3.0)
man('SM_boat_crew_b', L * 0.36, 0.2, 1.7, 2.6)


def rod(name, p0, p1, r, rgb):
    p0, p1 = Vector(p0), Vector(p1)
    axis = (p1 - p0).normalized()
    up = Vector((0, 0, 1))
    if abs(axis.dot(up)) > 0.95:
        up = Vector((1, 0, 0))
    e1 = axis.cross(up).normalized()
    e2 = axis.cross(e1).normalized()
    seg = 6
    vs, fs = [], []
    for cap in (0, 1):
        for s in range(seg):
            th = 2 * math.pi * s / seg
            p = (p0 if cap == 0 else p1) + (e1 * math.cos(th) + e2 * math.sin(th)) * r
            vs.append(tuple(p))
    for s in range(seg):
        a, b = s, (s + 1) % seg
        fs.append((a, b, b + seg, a + seg))
    return new_mesh(name, vs, fs, rgb)


rod('SM_boat_pole', (BX + L * 0.44, BY - 0.5, BZ + 0.4),
    (BX + L * 0.26, BY - 1.2, BZ + H * 1.45), 0.15, C_POLE)
rod('SM_boat_oar', (BX - L * 0.06, BY + 1.4, BZ + H * 0.66),
    (BX - L * 0.34, BY - 4.2, BZ + H * 0.06), 0.12, C_POLE)

# 勾边
for o in list(bpy.data.objects):
    if o.name.startswith('SM_boat') and o.name.endswith('_ol'):
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)


def make_outline(ob, thick):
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


for o in list(bpy.data.objects):
    if o.name.startswith('SM_boat') and not o.name.endswith('_ol'):
        make_outline(o, 0.20)
print('boat done')

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.view_settings.exposure = 0.16
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p23.png'
bpy.ops.render.render(write_still=True)
print('STEP23_OK')
