# step28: 重做乌篷船（细长 + 深墨拱篷 + 浅色竹箍），不生成外扩勾边
import bpy
import math
from mathutils import Vector

MAT = bpy.data.materials.get('MAT_ink')
COLL = bpy.context.scene.collection


def s2l(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


C_HULL = (0.520, 0.408, 0.300)
C_HULL_D = (0.300, 0.240, 0.185)
C_CAN = (0.255, 0.268, 0.275)
C_CAN_D = (0.150, 0.160, 0.168)
C_HOOP = (0.760, 0.700, 0.590)
C_CREW = (0.300, 0.290, 0.270)

BX, BY, BZ, BROT = -6.0, 44.0, 0.0, 0.09
L, W = 21.0, 4.4
NS = 22
WID = [-1.0, -0.9, -0.66, -0.34, 0.0, 0.34, 0.66, 0.9, 1.0]
NW = len(WID)


def section(i):
    t = i / NS
    sx = (t - 0.5) * L
    taper = math.sin(math.pi * (0.02 + 0.96 * t)) ** 0.5
    hw = W * 0.5 * (0.06 + 0.94 * taper)
    hz = 2.0 * (0.62 + 0.38 * taper)
    lift = 1.05 * ((abs(t - 0.5) * 2.0) ** 2.8)
    return sx, hw, hz, lift


def put(name, verts, faces, rgb, smooth=True, shade=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    for i in range(len(me.vertices)):
        c = shade(i) if shade else s2l(rgb)
        ca.data[i].color = (c[0], c[1], c[2], 1.0)
    for p in me.polygons:
        p.use_smooth = smooth
    ob = bpy.data.objects.new(name, me)
    COLL.objects.link(ob)
    me.materials.append(MAT)
    ob.location = (BX, BY, BZ)
    ob.rotation_euler = (0, 0, BROT)
    return ob


for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.name.startswith('SM_boat'):
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)

# 船体
verts, faces, zs = [], [], []
for i in range(NS + 1):
    sx, hw, hz, lift = section(i)
    for k in WID:
        z = hz * (abs(k) ** 1.75) + lift + 0.06
        verts.append((sx, k * hw, z))
        zs.append(z)
for i in range(NS):
    for j in range(NW - 1):
        a = i * NW + j
        faces.append((a, a + NW, a + NW + 1, a + 1))
hull = put('SM_boat_hull', verts, faces, C_HULL)
zmax = max(zs)
linb, lind = s2l(C_HULL), s2l(C_HULL_D)
ca = hull.data.color_attributes['Col']
for i, v in enumerate(hull.data.vertices):
    t = min(1.0, max(0.0, (v.co.z - (zmax - 1.1)) / 1.1)) ** 2
    ca.data[i].color = tuple(linb[k] * (1 - t) + lind[k] * t for k in range(3)) + (1.0,)

# 舱底内衬
verts2, faces2 = [], []
for i in range(NS + 1):
    sx, hw, hz, lift = section(i)
    for k in WID:
        verts2.append((sx, k * hw * 0.84, max(0.5, hz * (abs(k) ** 1.75) + lift - 0.55)))
for i in range(NS):
    for j in range(NW - 1):
        a = i * NW + j
        faces2.append((a + NW, a + NW + 1, a + 1, a))
put('SM_boat_inner', verts2, faces2, (0.400, 0.322, 0.245))

# 深墨拱篷
CT0, CT1, NCS, NA = 0.28, 0.74, 14, 10
cv, cf, cz = [], [], []
for i in range(NCS + 1):
    t = CT0 + (CT1 - CT0) * i / NCS
    sx, hw, hz, lift = section(t)
    rad = hw * 1.02
    z0 = hz + lift * 0.45
    arch = 2.05 * math.sin(math.pi * (i / NCS)) ** 0.35
    for a in range(NA + 1):
        ang = math.pi * a / NA
        cv.append((sx, rad * math.cos(ang), z0 + arch * (math.sin(ang) ** 0.85)))
        cz.append(a / NA)
NAW = NA + 1
for i in range(NCS):
    for j in range(NA):
        a = i * NAW + j
        cf.append((a, a + NAW, a + NAW + 1, a + 1))
linc, lincd = s2l(C_CAN), s2l(C_CAN_D)
can = put('SM_boat_canopy', cv, cf, C_CAN)
cac = can.data.color_attributes['Col']
for i in range(len(can.data.vertices)):
    h = cz[i]
    w = 1.0 - abs(h - 0.5) * 1.2
    t = min(1.0, max(0.0, w)) ** 0.7
    cac.data[i].color = tuple(lincd[k] * (1 - t) + linc[k] * t for k in range(3)) + (1.0,)

# 篷两端封头
for t_end in (CT0, CT1):
    sx, hw, hz, lift = section(int(t_end * NS))
    rad = hw * 1.02
    z0 = hz + lift * 0.45
    v3, f3 = [], []
    v3.append((sx, 0.0, z0))
    for a in range(NA + 1):
        ang = math.pi * a / NA
        v3.append((sx, rad * math.cos(ang), z0 + 2.05 * math.sin(ang) ** 0.85))
    for a in range(NA):
        f3.append((0, a + 1, a + 2))
    put('SM_boat_can_end', v3, f3, C_CAN_D, smooth=False)


# 竹箍
def tube(name, pts, r, rgb, seg=6):
    vs, fs = [], []
    for idx, p in enumerate(pts):
        if idx < len(pts) - 1:
            d = Vector(pts[idx + 1]) - Vector(p)
        else:
            d = Vector(p) - Vector(pts[idx - 1])
        d.normalize()
        up = Vector((0, 0, 1))
        n1 = d.cross(up)
        if n1.length < 1e-4:
            n1 = Vector((1, 0, 0))
        n1.normalize()
        n2 = d.cross(n1)
        for s in range(seg):
            ang = 2 * math.pi * s / seg
            vs.append(tuple(Vector(p) + n1 * (r * math.cos(ang)) + n2 * (r * math.sin(ang))))
    for i in range(len(pts) - 1):
        for s in range(seg):
            a = i * seg + s
            b = i * seg + (s + 1) % seg
            fs.append((a, b, b + seg, a + seg))
    put(name, vs, fs, rgb)


for hi, ht in enumerate((0.33, 0.45, 0.58, 0.70)):
    sx, hw, hz, lift = section(int(ht * NS))
    rad = hw * 1.04
    z0 = hz + lift * 0.45
    arch = 2.05 * math.sin(math.pi * ht) ** 0.35
    pts = []
    for a in range(11):
        ang = math.pi * a / 10
        pts.append((sx, rad * math.cos(ang), z0 + arch * (math.sin(ang) ** 0.85)))
    tube('SM_boat_hoop_%d' % hi, pts, 0.10, C_HOOP)


# 渔人
def man(name, x, y, z, h=2.5, r=0.42):
    vs, fs = [], []
    seg = 8
    vs.append((x, y, z + h))
    vs.append((x, y, z + h + 0.34))
    for s in range(seg):
        ang = 2 * math.pi * s / seg
        vs.append((x + r * 0.5 * math.cos(ang), y + r * 0.5 * math.sin(ang), z + h - 0.1))
    vs.append((x, y, z + h - 0.55))
    for s in range(seg):
        ang = 2 * math.pi * s / seg
        vs.append((x + r * math.cos(ang), y + r * math.sin(ang), z + 0.05))
    vs.append((x, y, z))
    for s in range(seg):
        fs.append((1, 2 + s, 2 + (s + 1) % seg))
        fs.append((2 + s, 2 + seg, 2 + seg + s, 2 + (s + 1) % seg))
    for s in range(seg):
        fs.append((2 + s, 2 + (s + 1) % seg, 2 + seg + (s + 1) % seg, 2 + seg + s))
    put(name, vs, fs, C_CREW)


man('SM_boat_crew_a', -7.2, 0.9, 1.4, 2.6, 0.44)
man('SM_boat_crew_b', 3.6, -0.7, 1.5, 2.5, 0.42)

# 篙 与 桨
tube('SM_boat_pole', [(8.6, 1.4, 3.4), (4.4, 0.9, 9.6)], 0.10, (0.360, 0.300, 0.235))
tube('SM_boat_oar', [(-1.2, 2.0, 2.5), (-7.6, 3.4, 0.5)], 0.11, (0.330, 0.275, 0.220))

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p28.png'
bpy.ops.render.render(write_still=True)
print('STEP28_OK', len([o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('SM_boat')]))
