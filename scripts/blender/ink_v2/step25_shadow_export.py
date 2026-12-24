# step25: 关闭太阳硬阴影，导出
import bpy
import os

OFF = 0
for ob in bpy.data.objects:
    if ob.type == 'LIGHT':
        ob.data.use_shadow = False
        OFF += 1
print('shadow off on lights', OFF)

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.view_settings.exposure = 0.16
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p25.png'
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
print('meshes', len([o for o in bpy.data.objects if o.type == 'MESH']))
print('STEP25_OK')
