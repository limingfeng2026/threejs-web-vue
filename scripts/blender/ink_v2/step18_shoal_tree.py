# step18: 修正沙洲树的顶点色（树干褐 / 树冠墨绿）
import bpy
import random
from mathutils import Vector

random.seed(20261227)


def s2l(c):
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c)


C_BARK = (0.262, 0.232, 0.205)
C_PINE = (0.222, 0.300, 0.255)
C_MOSS = (0.255, 0.330, 0.290)

# 先扫描：哪些树还带着沙洲土黄
print('--- scan ---')
for o in bpy.data.objects:
    if o.type != 'MESH' or 'tree' not in o.name or o.name.endswith('_ol'):
        continue
    ca = o.data.color_attributes.get('Col')
    if not ca:
        continue
    n = len(ca.data)
    r = sum(ca.data[i].color[0] for i in range(n)) / n
    g = sum(ca.data[i].color[1] for i in range(n)) / n
    b = sum(ca.data[i].color[2] for i in range(n)) / n
    if r > 0.3:
        print('  DIRTY', o.name, '%.3f %.3f %.3f' % (r, g, b))

print('--- fix ---')
fixed = 0
for o in bpy.data.objects:
    if o.type != 'MESH' or not o.name.startswith('SM_shoal_tree') or o.name.endswith('_ol'):
        continue
    ca = o.data.color_attributes.get('Col')
    if not ca:
        continue
    ws = [(o.matrix_world @ v.co).z for v in o.data.vertices]
    zmin, zmax = min(ws), max(ws)
    span = max(0.001, zmax - zmin)
    bark = s2l(C_BARK)
    leaf = s2l(C_MOSS if random.random() < 0.4 else C_PINE)
    for i, v in enumerate(o.data.vertices):
        t = ((o.matrix_world @ v.co).z - zmin) / span
        if t < 0.40:
            j = 0.9 + random.uniform(0, 0.2)
            col = (bark[0] * j, bark[1] * j, bark[2] * j)
        else:
            j = 0.85 + random.uniform(0, 0.4)
            col = (leaf[0] * j, leaf[1] * j, leaf[2] * j)
        ca.data[i].color = (col[0], col[1], col[2], 1.0)
    o.data.update()
    fixed += 1
    print('  recolor', o.name, 'z %.2f..%.2f' % (zmin, zmax))
print('fixed', fixed)

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.view_settings.exposure = 0.16
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p18.png'
bpy.ops.render.render(write_still=True)

bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(
    filepath=r'D:\myTest\vue3-element-app\public\models\ink-landscape\autumn-river-v2.glb',
    export_format='GLB', export_apply=True, export_yup=True,
    use_selection=False, export_cameras=False, export_lights=False,
)
bpy.ops.wm.save_as_mainfile(
    filepath=r'D:\myTest\vue3-element-app\scripts\blender\ink_v2\autumn_river_v2.blend')
print('STEP18_OK')
