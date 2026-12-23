# step16: 水纹坐标修正、红枫让开房屋、清理悬空脊线
import bpy
import math
import random
from mathutils import Vector

random.seed(20261225)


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

# ---------- 1. 红枫让开房屋 ----------
for n, dx in (('SM_tree_red', -11.0), ('SM_tree_red_s', -7.0)):
    ob = bpy.data.objects.get(n)
    if ob:
        ob.location.x += dx
bpy.context.view_layer.update()

# ---------- 2. 清理悬空脊线 ----------
for o in list(bpy.data.objects):
    if o.name.split('.')[0].startswith('SM_ridge_line'):
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)

# ---------- 3. 水面波纹（pts 统一为 (x, y, z)） ----------
WL = {}
for i, t in enumerate((0.14, 0.19, 0.24, 0.30)):
    WL[i] = s2l(mix(C_WATER, C_INK, t))


def make_ribbon(name, pts, up, dn, col_lin):
    verts, faces = [], []
    n = len(pts)
    for i, (x, y, z) in enumerate(pts):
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
    if o.name.startswith('SM_water_line'):
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)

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
for i in range(300):
    if n_line >= 120:
        break
    y = random.uniform(-110, 292)
    x = random.uniform(-370, 370)
    if on_land(x, y):
        continue
    far = cl((y + 110) / 402.0)
    ln = 10.0 + far * 42.0 + random.uniform(0, 10)
    amp = 0.18 + far * 0.36
    N = 14 if ln < 22 else 22
    pts = []
    for k in range(N):
        t = k / (N - 1)
        pts.append((x - ln / 2 + ln * t,
                    y + amp * math.sin(t * 3.1 + i * 0.9),
                    0.35))
    w = 0.22 + random.uniform(0, 0.34) * (1.0 - far * 0.30)
    tone = 0 if far > 0.55 else (1 if far > 0.25 else 2)
    if random.random() < 0.30:
        tone = 3
    make_ribbon('SM_water_line_%02d' % n_line, pts, up=w, dn=w, col_lin=WL[tone])
    n_line += 1
print('water_lines', n_line)

zs = []
for o in bpy.data.objects:
    if o.name.startswith('SM_water_line'):
        for v in o.data.vertices:
            zs.append((o.matrix_world @ v.co).z)
print('water z %.2f..%.2f' % (min(zs), max(zs)))

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.view_settings.exposure = 0.16
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p16.png'
bpy.ops.render.render(write_still=True)

bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(
    filepath=r'D:\myTest\vue3-element-app\public\models\ink-landscape\autumn-river-v2.glb',
    export_format='GLB', export_apply=True, export_yup=True,
    use_selection=False, export_cameras=False, export_lights=False,
)
bpy.ops.wm.save_as_mainfile(
    filepath=r'D:\myTest\vue3-element-app\scripts\blender\ink_v2\autumn_river_v2.blend')
print('STEP16_OK')
