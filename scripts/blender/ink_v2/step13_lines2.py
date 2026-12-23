# step13: 脊线定色收细，水纹改淡改平
import bpy, math

def s2l(c):
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c)


def cl(v):
    return 0.0 if v < 0 else (1.0 if v > 1 else v)


def mix(a, b, t):
    t = cl(t)
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


C_INK = (0.205, 0.222, 0.222)
C_WATER = (0.892, 0.884, 0.868)
MAT = bpy.data.materials.get('MAT_ink')

for o in list(bpy.data.objects):
    if o.type == 'MESH' and (o.name.startswith('SM_ridge_line') or o.name.startswith('SM_water_line')):
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)


def ridge_topline(ob, step=1.5):
    mw = ob.matrix_world
    bins = {}
    for v in ob.data.vertices:
        co = mw @ v.co
        k = round(co.x / step)
        if k not in bins or co.z > bins[k][1]:
            bins[k] = (co.x, co.z, co.y)
    return [(bins[k][0], bins[k][1], bins[k][2]) for k in sorted(bins)]


def make_ribbon(name, pts, up, dn, y_off, col_lin, taper=True):
    verts, faces = [], []
    n = len(pts)
    for i, (x, z, y) in enumerate(pts):
        t = 1.0 if not taper else min(1.0, 4.0 * min(i + 1, n - i) / n)
        verts.append((x, y - y_off, z + up))
        verts.append((x, y - y_off, z - dn * (0.30 + 0.70 * t)))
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


# 远近分层定色：越远的脊线越淡
LINE_COL = {
    'sm_ridge_far3': (0.688, 0.748, 0.722),
    'sm_ridge_far2': (0.548, 0.626, 0.596),
    'sm_ridge_main': (0.292, 0.362, 0.328),
    'sm_ridge_right': (0.394, 0.464, 0.428),
}

made = 0
for o in list(bpy.data.objects):
    if o.type != 'MESH' or 'ridge' not in o.name.lower() or o.name.endswith('_ol'):
        continue
    n = o.name.lower()
    col = None
    for k, v in LINE_COL.items():
        if n.startswith(k):
            col = s2l(v)
            break
    if col is None:
        continue
    pts = ridge_topline(o)
    if len(pts) < 6:
        continue
    make_ribbon(f'SM_ridge_line_{made}', pts, up=0.10, dn=0.34, y_off=0.62, col_lin=col)
    made += 1
print('ridge_lines', made)

# 水纹：极淡、长、平
WL = s2l(mix(C_WATER, C_INK, 0.075))
i = 0
for (cx, cy, ln, w) in [(-26, 96, 46, 0.26), (26, 72, 34, 0.22), (-56, 118, 40, 0.20)]:
    pts = []
    N = 20
    for k in range(N):
        t = k / (N - 1)
        pts.append((cx - ln / 2 + ln * t, cy + 0.7 * math.sin(t * 3.4 + cx), 0.26))
    make_ribbon(f'SM_water_line_{i}', pts, up=w, dn=w, y_off=0.0, col_lin=WL)
    i += 1
print('water_lines', i)

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.view_settings.exposure = 0.16
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p13.png'
bpy.ops.render.render(write_still=True)

bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(
    filepath=r'D:\myTest\vue3-element-app\public\models\ink-landscape\autumn-river-v2.glb',
    export_format='GLB', export_apply=True, export_yup=True,
    use_selection=False, export_cameras=False, export_lights=False,
)
bpy.ops.wm.save_as_mainfile(
    filepath=r'D:\myTest\vue3-element-app\scripts\blender\ink_v2\autumn_river_v2.blend')
print('STEP13_OK')
