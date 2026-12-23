# step10: 开背面剔除，只给山/房/船/石做墨线勾边
import bpy, bmesh
from mathutils import Vector

OL_MAT = bpy.data.materials.get('MAT_outline')
if OL_MAT:
    OL_MAT.use_backface_culling = True
    for attr in ('use_backface_culling_shadow', 'use_backface_culling_lightprobe_volume'):
        if hasattr(OL_MAT, attr):
            setattr(OL_MAT, attr, True)

# 清掉全部旧壳
n_rm = 0
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.name.endswith('_ol'):
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)
        n_rm += 1
print('removed_outline', n_rm)

THICK = {'ridge': 1.30, 'house': 0.50, 'boat': 0.34, 'front_rock': 0.48}


def make_outline(ob, thick):
    me = ob.data.copy()
    me.name = ob.name + '_ol'
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    for v in bm.verts:
        v.co = v.co + v.normal * thick
    # 绕序反转：配合背面剔除即等价于只画背面壳
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    while me.color_attributes:
        me.color_attributes.remove(me.color_attributes[0])
    ol = bpy.data.objects.new(ob.name + '_ol', me)
    ol.matrix_world = ob.matrix_world.copy()
    bpy.context.scene.collection.objects.link(ol)
    me.materials.clear()
    me.materials.append(OL_MAT)
    return ol


made = 0
for o in list(bpy.data.objects):
    if o.type != 'MESH' or o.name.endswith('_ol'):
        continue
    n = o.name.lower()
    th = None
    for k, v in THICK.items():
        if k in n:
            th = v
            break
    if th is None:
        continue
    make_outline(o, th)
    made += 1
print('outline_made', made)

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.view_settings.exposure = 0.16
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p10.png'
bpy.ops.render.render(write_still=True)

bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(
    filepath=r'D:\myTest\vue3-element-app\public\models\ink-landscape\autumn-river-v2.glb',
    export_format='GLB', export_apply=True, export_yup=True,
    use_selection=False, export_cameras=False, export_lights=False,
)
bpy.ops.wm.save_as_mainfile(
    filepath=r'D:\myTest\vue3-element-app\scripts\blender\ink_v2\autumn_river_v2.blend')
print('STEP10_OK')
