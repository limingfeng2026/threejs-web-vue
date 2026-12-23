# step17: 水纹加浓缩短带起伏、红枫再让位
import bpy
import math
import random

random.seed(20261226)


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

ob = bpy.data.objects.get('SM_tree_red')
if ob:
    ob.location.x -= 5.0
bpy.context.view_layer.update()

WL = {}
for i, t in enumerate((0.22, 0.30, 0.38, 0.48)):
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
    (-225, 30, 20, 95),
    (-25, 300, 90, 172),
    (-165, 160, -45, 48),
]


def on_land(x, y):
    for x0, x1, y0, y1 in BLOCK:
        if x0 <= x <= x1 and y0 <= y <= y1:
            return True
    return False


n_line = 0
tries = 0
while n_line < 170 and tries < 900:
    tries += 1
    y = random.uniform(-115, 285)
    x = random.uniform(-380, 380)
    if on_land(x, y):
        continue
    far = cl((y + 115) / 400.0)
    ln = 5.0 + far * 22.0 + random.uniform(0, 7)
    amp = 0.30 + far * 0.45
    N = 16
    phase = random.uniform(0, 6.28)
    pts = []
    for k in range(N):
        t = k / (N - 1)
        pts.append((x - ln / 2 + ln * t,
                    y + amp * math.sin(t * 5.4 + phase),
                    0.34 + random.uniform(0, 0.05)))
    w = 0.13 + random.uniform(0, 0.16) * (1.0 - far * 0.30)
    tone = 0 if far > 0.60 else (1 if far > 0.30 else 2)
    if random.random() < 0.32:
        tone = 3
    make_ribbon('SM_water_line_%03d' % n_line, pts, up=w, dn=w, col_lin=WL[tone])
    n_line += 1
print('water_lines', n_line, 'tries', tries)

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.view_settings.exposure = 0.16
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p17.png'
bpy.ops.render.render(write_still=True)

bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(
    filepath=r'D:\myTest\vue3-element-app\public\models\ink-landscape\autumn-river-v2.glb',
    export_format='GLB', export_apply=True, export_yup=True,
    use_selection=False, export_cameras=False, export_lights=False,
)
bpy.ops.wm.save_as_mainfile(
    filepath=r'D:\myTest\vue3-element-app\scripts\blender\ink_v2\autumn_river_v2.blend')
print('STEP17_OK')
