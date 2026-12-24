# step33: 关闭灯影后导出 GLB
import bpy
import os

for ob in bpy.data.objects:
    if ob.type == 'LIGHT':
        ob.data.use_shadow = False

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
print('STEP33_OK')
