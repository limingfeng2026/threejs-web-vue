# step31: 船放大加长篷 + 山体提亮，然后导出 GLB
import bpy
import math
from mathutils import Vector

MAT = bpy.data.materials.get('MAT_ink')
COLL = bpy.context.scene.collection


def s2l(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


# ---- 山体：降低暗部上限 ----
C_INK = (0.185, 0.205, 0.200)
for ob in [o for o in bpy.data.objects
           if o.type == 'MESH' and o.name.startswith('SM_ridge') and not o.name.endswith('_ol')]:
    me = ob.data
    bb = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    xs = [v.x for v in bb]
    zs = [v.z for v in bb]
    cx = (min(xs) + max(xs)) * 0.5
    half = max(1e-3, (max(xs) - min(xs)) * 0.5)
    z0, span = min(zs), max(1e-3, max(zs) - min(zs))
    ca = me.color_attributes.get('Col')
    cur = [tuple(ca.data[i].color) for i in range(len(me.vertices))]
    for i, v in enumerate(me.vertices):
        w = ob.matrix_world @ v.co
        u = min(1.0, max(-1.0, (w.x - cx) / half))
        h = min(1.0, max(0.0, (w.z - z0) / span))
        steep = min(1.0, max(0.0, (1.0 - abs(v.normal.z)) * 1.7))
        side = min(1.0, max(0.0, (1.0 - u) * 0.5))
        dark = min(0.58, 0.42 * (1.0 - side) + 0.26 * steep + 0.16 * (1.0 - h))
        base = [1.0 - 0.0] * 3
        c = list(cur[i])[:3]
        # 按减少的量回到亮部：朝雾色/纸色方向回提
        lift = 1.0 - dark / max(1e-4, min(0.74, 0.50 * (1 - side) + 0.34 * steep + 0.20 * (1 - h)) + 1e-4)
        c = [c[k] + (0.80 - c[k]) * max(0.0, lift) * 0.55 for k in range(3)]
        ca.data[i].color = (c[0], c[1], c[2], 1.0)

# ---- 船：放大 + 篷更长 ----
BX, BY, BZ, BROT = -4.0, 43.0, 0.0, 0.10
L, W = 25.0, 5.0
NS = 24
WID = [-1.0, -0.9, -0.66, -0.34, 0.0, 0.34, 0.66, 0.9, 1.0]
NW = len(WID)
C_HULL = (0.545, 0.425, 0.310)
C_HULL_D = (0.290, 0.228, 0.172)
C_CAN = (0.170, 0.180, 0.188)
C_CAN_D = (0.088, 0.096, 0.104)
C_HOOP = (0.805, 0.750, 0.660)
C_CREW = (0.255, 0.248, 0.238)
ARCH = 3.75


def section(i):
    t = i / NS
    sx = (t - 0.5) * L
    taper = math.sin(math.pi * (0.02 + 0.96 * t)) ** 0.5
    hw = W * 0.5 * (0.06 + 0.94 * taper)
    hz = 1.55 * (0.60 + 0.40 * taper)
    lift = 1.30 * ((abs(t - 0.5) * 2.0) ** 2.8)
    return sx, hw, hz, lift


def put(name, verts, faces, rgb, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    lin = s2l(rgb)
    for i in range(len(me.vertices)):
        ca.data[i].color = (lin[0], lin[1], lin[2], 1.0)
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

verts, faces = [], []
for i in range(NS + 1):
    sx, hw, hz, lift = section(i)
    for k in WID:
        verts.append((sx, k * hw, hz * (abs(k) ** 1.75) + lift + 0.04))
for i in range(NS):
    for j in range(NW - 1):
        a = i * NW + j
        faces.append((a, a + NW, a + NW + 1, a + 1))
hull = put('SM_boat_hull', verts, faces, C_HULL)
zmax = max(v.co.z for v in hull.data.vertices)
linb, lind = s2l(C_HULL), s2l(C_HULL_D)
ca = hull.data.color_attributes['Col']
for i, v in enumerate(hull.data.vertices):
    t = min(1.0, max(0.0, (v.co.z - (zmax - 0.95)) / 0.95)) ** 2
    ca.data[i].color = tuple(linb[k] * (1 - t) + lind[k] * t for k in range(3)) + (1.0,)

verts2, faces2 = [], []
for i in range(NS + 1):
    sx, hw, hz, lift = section(i)
    for k in WID:
        verts2.append((sx, k * hw * 0.84, max(0.45, hz * (abs(k) ** 1.75) + lift - 0.45)))
for i in range(NS):
    for j in range(NW - 1):
        a = i * NW + j
        faces2.append((a + NW, a + NW + 1, a + 1, a))
put('SM_boat_inner', verts2, faces2, (0.395, 0.318, 0.240))

CT0, CT1, NCS, NA = 0.19, 0.81, 18, 12
cv, cf, cz = [], [], []
for i in range(NCS + 1):
    t = CT0 + (CT1 - CT0) * i / NCS
    sx, hw, hz, lift = section(t * NS)
    rad = hw * 1.16
    z0 = hz * 0.92 + lift * 0.4
    arch = ARCH * math.sin(math.pi * (i / NCS)) ** 0.26
    for a in range(NA + 1):
        ang = math.pi * a / NA
        cv.append((sx, rad * math.cos(ang), z0 + arch * (math.sin(ang) ** 0.88)))
        cz.append(a / NA)
NAW = NA + 1
for i in range(NCS):
    for j in range(NA):
        a = i * NAW + j
        cf.append((a, a + NAW, a + NAW + 1, a + 1))
can = put('SM_boat_canopy', cv, cf, C_CAN)
cac = can.data.color_attributes['Col']
linc, lincd = s2l(C_CAN), s2l(C_CAN_D)
for i in range(len(can.data.vertices)):
    t = min(1.0, max(0.0, 1.0 - abs(cz[i] - 0.5) * 1.5)) ** 0.6
    cac.data[i].color = tuple(linc[k] * t + lincd[k] * (1 - t) for k in range(3)) + (1.0,)

for t_end in (CT0, CT1):
    sx, hw, hz, lift = section(int(round(t_end * NS)))
    rad = hw * 1.16
    z0 = hz * 0.92 + lift * 0.4
    v3, f3 = [], []
    v3.append((sx, 0.0, z0))
    for a in range(NA + 1):
        ang = math.pi * a / NA
        v3.append((sx, rad * math.cos(ang), z0 + ARCH * math.sin(ang) ** 0.88))
    for a in range(NA):
        f3.append((0, a + 1, a + 2))
    put('SM_boat_can_end', v3, f3, C_CAN_D, smooth=False)


def tube(name, pts, r, rgb, seg=6):
    vs, fs = [], []
    for idx, p in enumerate(pts):
        d = Vector(pts[idx + 1]) - Vector(p) if idx < len(pts) - 1 else Vector(p) - Vector(pts[idx - 1])
        d.normalize()
        n1 = d.cross(Vector((0, 0, 1)))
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


for hi, ht in enumerate((0.24, 0.37, 0.50, 0.63, 0.76)):
    sx, hw, hz, lift = section(int(round(ht * NS)))
    rad = hw * 1.18
    z0 = hz * 0.92 + lift * 0.4
    arch = ARCH * math.sin(math.pi * ((ht - CT0) / (CT1 - CT0))) ** 0.26
    pts = [(sx, rad * math.cos(math.pi * a / 10),
            z0 + arch * math.sin(math.pi * a / 10) ** 0.88) for a in range(11)]
    tube('SM_boat_hoop_%d' % hi, pts, 0.095, C_HOOP)


def man(name, x, y, z, h=2.6, r=0.44):
    vs, fs, seg = [], [], 8
    vs.append((x, y, z + h + 0.34))
    for s in range(seg):
        ang = 2 * math.pi * s / seg
        vs.append((x + r * 0.5 * math.cos(ang), y + r * 0.5 * math.sin(ang), z + h - 0.08))
    vs.append((x, y, z + h - 0.52))
    for s in range(seg):
        ang = 2 * math.pi * s / seg
        vs.append((x + r * math.cos(ang), y + r * math.sin(ang), z + 0.06))
    vs.append((x, y, z))
    for s in range(seg):
        fs.append((0, 1 + s, 1 + (s + 1) % seg))
    for s in range(seg):
        fs.append((1 + s, 1 + (s + 1) % seg, 1 + seg + (s + 1) % seg, 1 + seg + s))
    put(name, vs, fs, C_CREW)


man('SM_boat_crew_a', -9.6, 0.95, 1.05, 2.55, 0.44)
man('SM_boat_crew_b', 5.4, -0.7, 1.15, 2.45, 0.42)

tube('SM_boat_pole', [(11.0, 1.5, 3.3), (5.4, 1.0, 10.2)], 0.10, (0.330, 0.278, 0.218))
tube('SM_boat_oar', [(-1.2, 2.1, 2.4), (-9.2, 3.7, 0.4)], 0.11, (0.310, 0.258, 0.205))

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p31.png'
bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_mainfile()
print('STEP31_OK')
