# step34: 删除漂到船边的黑石副本，重新导出
import bpy
import os

for n in ('SM_front_rock_4.001', 'SM_front_rock_4_ol.001'):
    o = bpy.data.objects.get(n)
    if o:
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)
        print('removed', n)

for ob in bpy.data.objects:
    if ob.type == 'LIGHT':
        ob.data.use_shadow = False

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p34.png'
bpy.ops.render.render(write_still=True)

bpy.ops.object.select_all(action='DESELECT')
out = r'D:\myTest\vue3-element-app\public\models\ink-landscape\autumn-river-v2.glb'
bpy.ops.export_scene.gltf(
    filepath=out, export_format='GLB', export_apply=True, export_yup=True,
    use_selection=False, export_cameras=False, export_lights=False,
)
bpy.ops.wm.save_as_mainfile(
    filepath=r'D:\myTest\vue3-element-app\scripts\blender\ink_v2\autumn_river_v2.blend')
print('glb bytes', os.path.getsize(out))
print('STEP34_OK')
