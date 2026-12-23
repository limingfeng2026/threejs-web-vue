# step14: 树根落地、水面波纹加密、场景横向铺开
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

# ---------- 1. 树根落到地表 ----------
TREE_PREFIX = ('SM_tree_', 'SM_grove_', 'SM_shoal_tree_', 'SM_dead_', 'SM_pine_')
trees = [o for o in bpy.data.objects
         if o.type == 'MESH' and o.name.startswith(TREE_PREFIX) and not o.name.endswith('_ol')]

for t in trees:
    t.hide_viewport = True
bpy.context.view_layer.update()
deps = bpy.context.evaluated_depsgraph_get()

moved = 0
for t in trees:
    bb = [t.matrix_world @ Vector(c) for c in t.bound_box]
    cx = sum(v.x for v in bb) / 8.0
    cy = sum(v.y for v in bb) / 8.0
    zmin = min(v.z for v in bb)
    hit, loc, nor, idx, obj, mat = bpy.context.scene.ray_cast(
        deps, Vector((cx, cy, 320.0)), Vector((0, 0, -1)))
    if not hit:
        continue
    dz = (loc.z + 0.30) - zmin
    if abs(dz) < 0.15:
        continue
    t.location.z += dz
    moved += 1

for t in trees:
    t.hide_viewport = False
bpy.context.view_layer.update()
print('tree_grounded', moved, 'of', len(trees))

# ---------- 2. 横向铺开 ----------
RIDGE_X = 1.72
GROUND_X = 1.38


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
        stretch(o, 1.62)
    elif n.startswith('SM_grove_'):
        o.location.x *= 1.45
    elif n == 'SM_grass':
        stretch(o, 1.30)
print('stretched')

# ---------- 3. 水面波纹 ----------
WL = {}
for i, t in enumerate((0.055, 0.075, 0.095, 0.115)):
    WL[i] = s2l(mix(C_WATER, C_INK, t))


def make_ribbon(name, pts, up, dn, y_off, col_lin, taper=True):
    verts, faces = [], []
    n = len(pts)
    for i, (x, z, y) in enumerate(pts):
        tt = 1.0 if not taper else min(1.0, 4.0 * min(i + 1, n - i) / n)
        verts.append((x, y - y_off, z + up))
        verts.append((x, y - y_off, z - dn * (0.30 + 0.70 * tt)))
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

# 陆地/沙洲占位，波纹不落在上面
BLOCK = [
    (-170, 20, 22, 92),
    (-15, 225, 92, 168),
    (-120, 120, -40, 46),
]

def on_land(x, y):
    for x0, x1, y0, y1 in BLOCK:
        if x0 <= x <= x1 and y0 <= y <= y1:
            return True
    return False


n_line = 0
for i in range(78):
    # 越靠近画面前方（y 小）波纹越密越短，远处拉长
    y = random.uniform(-95, 288)
    x = random.uniform(-330, 330)
    if on_land(x, y):
        continue
    far = cl((y + 95) / 383.0)
    ln = 6.0 + far * 30.0 + random.uniform(0, 6)
    amp = 0.25 + far * 0.5
    pts = []
    N = 14 if ln < 20 else 20
    for k in range(N):
        t = k / (N - 1)
        pts.append((x - ln / 2 + ln * t,
                    y + amp * math.sin(t * 3.1 + i * 0.7),
                    0.18 + random.uniform(0, 0.05)))
    w = 0.10 + random.uniform(0, 0.16) * (1.0 - far * 0.4)
    tone = 0 if far > 0.55 else (1 if far > 0.25 else 2)
    if random.random() < 0.22:
        tone = 3
    make_ribbon('SM_water_line_%02d' % n_line, pts, up=w, dn=w, y_off=0.0, col_lin=WL[tone])
    n_line += 1
print('water_lines', n_line)

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.view_settings.exposure = 0.16
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p14.png'
bpy.ops.render.render(write_still=True)

bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(
    filepath=r'D:\myTest\vue3-element-app\public\models\ink-landscape\autumn-river-v2.glb',
    export_format='GLB', export_apply=True, export_yup=True,
    use_selection=False, export_cameras=False, export_lights=False,
)
bpy.ops.wm.save_as_mainfile(
    filepath=r'D:\myTest\vue3-element-app\scripts\blender\ink_v2\autumn_river_v2.blend')
print('STEP14_OK')
