# step11: 山脊勾线 + 淡墨晕带
import bpy, bmesh
from mathutils import Vector


def s2l(c):
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c)


def cl(v):
    return 0.0 if v < 0 else (1.0 if v > 1 else v)


def mix(a, b, t):
    t = cl(t)
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


C_INK = (0.205, 0.222, 0.222)
MAT = bpy.data.materials.get('MAT_ink')

# 清掉旧脊线
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.name.startswith('SM_ridge_line'):
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)


def ridge_topline(ob, step=2.2):
    mw = ob.matrix_world
    bins = {}
    for v in ob.data.vertices:
        co = mw @ v.co
        k = round(co.x / step)
        if k not in bins or co.z > bins[k][1]:
            bins[k] = (co.x, co.z, co.y)
    return [(bins[k][0], bins[k][1], bins[k][2]) for k in sorted(bins)]


def base_color(ob):
    ca = ob.data.color_attributes.get('Col')
    if ca is None or not len(ca.data):
        return (0.5, 0.6, 0.55)
    n = len(ca.data)
    acc = [0.0, 0.0, 0.0]
    for i in range(0, n, max(1, n // 40)):
        c = ca.data[i].color
        acc[0] += c[0]
        acc[1] += c[1]
        acc[2] += c[2]
    cnt = len(range(0, n, max(1, n // 40)))
    return tuple(cl(x / cnt) for x in acc)


def make_ribbon(name, pts, up, dn, y_off, col_lin, taper=True):
    verts, faces = [], []
    n = len(pts)
    for i, (x, z, y) in enumerate(pts):
        t = 1.0 if not taper else min(1.0, 3.4 * min(i + 1, n - i) / n)
        verts.append((x, y - y_off, z + up))
        verts.append((x, y - y_off, z - dn * (0.40 + 0.60 * t)))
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


INK_LIN = s2l(C_INK)
made = 0
for o in list(bpy.data.objects):
    if o.type != 'MESH' or 'ridge' not in o.name.lower() or o.name.endswith('_ol'):
        continue
    pts = ridge_topline(o)
    if len(pts) < 5:
        continue
    base = base_color(o)
    # 先铺淡墨晕（宽），再压深墨脊线（窄、更靠前）
    make_ribbon(f'SM_ridge_line_soft_{made}', pts, up=0.15, dn=9.0, y_off=0.40,
                col_lin=tuple(mix(base, INK_LIN, 0.17)))
    make_ribbon(f'SM_ridge_line_{made}', pts, up=0.30, dn=1.05, y_off=0.75,
                col_lin=tuple(mix(base, INK_LIN, 0.62)))
    made += 1
print('ridge_lines', made)

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.view_settings.exposure = 0.16
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p11.png'
bpy.ops.render.render(write_still=True)

bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(
    filepath=r'D:\myTest\vue3-element-app\public\models\ink-landscape\autumn-river-v2.glb',
    export_format='GLB', export_apply=True, export_yup=True,
    use_selection=False, export_cameras=False, export_lights=False,
)
bpy.ops.wm.save_as_mainfile(
    filepath=r'D:\myTest\vue3-element-app\scripts\blender\ink_v2\autumn_river_v2.blend')
print('STEP11_OK')
