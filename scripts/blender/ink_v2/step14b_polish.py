# step14b: 树根正确落地、克制的横向铺开、水面波纹加显
import bpy
import math
import random
from mathutils import Vector

random.seed(20261223)


def s2l(c):
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c)


def cl(v):
    return 0.0 if v < 0 else (1.0 if v > 1 else v)


def mix(a, b, t):
    t = cl(t)
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


C_WATER = (0.892, 0.884, 0.868)
C_INK = (0.205, 0.222, 0.222)
MAT = bpy.data.materials.get('MAT_ink')

# ---------- 1. 树根落到地表（只对地面对象求交，避免命中自身） ----------
GROUND_NAMES = ('SM_bank_left', 'SM_shoal', 'SM_foot_bank',
                'SM_front_bank', 'SM_front_bank_b')
GROUND = [o for o in bpy.data.objects
          if o.type == 'MESH' and any(o.name.startswith(g) for g in GROUND_NAMES)]
print('ground objs', [o.name for o in GROUND])


def ground_z(cx, cy):
    best = None
    d_local = Vector((0.0, 0.0, -1.0))
    for g in GROUND:
        inv = g.matrix_world.inverted()
        origin = inv @ Vector((cx, cy, 400.0))
        d = (inv.to_3x3() @ d_local).normalized()
        hit, loc, nor, idx = g.ray_cast(origin, d)
        if hit:
            z = (g.matrix_world @ loc).z
            if best is None or z > best:
                best = z
    return best


TREE_PREFIX = ('SM_tree_', 'SM_grove_', 'SM_shoal_tree_', 'SM_dead_', 'SM_pine_')
trees = [o for o in bpy.data.objects
         if o.type == 'MESH' and o.name.startswith(TREE_PREFIX) and not o.name.endswith('_ol')]

moved, skipped = 0, []
for t in trees:
    bb = [t.matrix_world @ Vector(c) for c in t.bound_box]
    cx = sum(v.x for v in bb) / 8.0
    cy = sum(v.y for v in bb) / 8.0
    zmin = min(v.z for v in bb)
    gz = ground_z(cx, cy)
    if gz is None:
        skipped.append(t.name)
        continue
    dz = (gz + 0.12) - zmin
    if abs(dz) < 0.10 or abs(dz) > 8.0:
        if abs(dz) > 8.0:
            skipped.append(t.name)
        continue
    t.location.z += dz
    moved += 1
bpy.context.view_layer.update()
print('tree_grounded', moved, 'of', len(trees), 'skipped', skipped)

# ---------- 2. 克制的横向铺开 ----------
RIDGE_X, GROUND_X, WATER_X = 1.34, 1.30, 1.44


def stretch(ob, k):
    for v in ob.data.vertices:
        v.co.x *= k
    ob.data.update()


for o in bpy.data.objects:
    if o.type != 'MESH':
        continue
    n = o.name
    base = n.replace('_ol', '')
    if n.startswith('SM_ridge_'):
        stretch(o, RIDGE_X)
    elif base in ('SM_shoal', 'SM_river', 'SM_foot_bank'):
        stretch(o, GROUND_X)
    elif n == 'SM_water':
        stretch(o, WATER_X)
    elif n.startswith('SM_grove_'):
        o.location.x *= GROUND_X
    elif n == 'SM_grass':
        stretch(o, 1.24)
    elif n.startswith(('SM_house_', 'SM_tree_', 'SM_shoal_tree_', 'SM_dead_', 'SM_pine_')):
        o.location.x *= 1.12
print('stretched')

# ---------- 3. 水面波纹 ----------
WL = {}
for i, t in enumerate((0.10, 0.13, 0.16, 0.20)):
    WL[i] = s2l(mix(C_WATER, C_INK, t))


def make_ribbon(name, pts, up, dn, col_lin):
    verts, faces = [], []
    n = len(pts)
    for i, (x, z, y) in enumerate(pts):
        tt = min(1.0, 4.0 * min(i + 1, n - i) / n)
        verts.append((x, y, z + up))
        verts.append((x, y, z - dn * (0.30 + 0.70 * tt)))
    for i in range(n - 1):
        a, b, c, d = i * 2, i * 2 + 1, (i + 1) * 2, (i + 1) * 2 + 1
        faces.append((b, a, c, d))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.validate()
    vc = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    for i in range(len(me.vertices)):
        vc.data[i].color = (*col_lin, 1.0)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if MAT:
        me.materials.append(MAT)
    return ob


for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.name.startswith('SM_water_line'):
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)

# 陆地占位（x 已随地面一起放大）
BLOCK = [
    (-220, 30, 22, 92),
    (-20, 295, 92, 168),
    (-160, 158, -40, 46),
]


def on_land(x, y):
    for x0, x1, y0, y1 in BLOCK:
        if x0 <= x <= x1 and y0 <= y <= y1:
            return True
    return False


n_line = 0
for i in range(180):
    if n_line >= 96:
        break
    y = random.uniform(-100, 292)
    x = random.uniform(-380, 380)
    if on_land(x, y):
        continue
    far = cl((y + 100) / 392.0)
    ln = 8.0 + far * 34.0 + random.uniform(0, 8)
    amp = 0.22 + far * 0.42
    N = 14 if ln < 20 else 20
    pts = []
    for k in range(N):
        t = k / (N - 1)
        pts.append((x - ln / 2 + ln * t,
                    y + amp * math.sin(t * 3.1 + i * 0.7),
                    0.16 + random.uniform(0, 0.05)))
    w = 0.16 + random.uniform(0, 0.26) * (1.0 - far * 0.35)
    tone = 0 if far > 0.55 else (1 if far > 0.25 else 2)
    if random.random() < 0.28:
        tone = 3
    make_ribbon('SM_water_line_%02d' % n_line, pts, up=w, dn=w, col_lin=WL[tone])
    n_line += 1
print('water_lines', n_line)

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.view_settings.exposure = 0.16
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p14b.png'
bpy.ops.render.render(write_still=True)

bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(
    filepath=r'D:\myTest\vue3-element-app\public\models\ink-landscape\autumn-river-v2.glb',
    export_format='GLB', export_apply=True, export_yup=True,
    use_selection=False, export_cameras=False, export_lights=False,
)
bpy.ops.wm.save_as_mainfile(
    filepath=r'D:\myTest\vue3-element-app\scripts\blender\ink_v2\autumn_river_v2.blend')
print('STEP14B_OK')
