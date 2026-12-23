# step19: 导出用户手动调整后的当前场景
import bpy
import os

meshes = [o for o in bpy.data.objects if o.type == 'MESH']
print('meshes', len(meshes))
print('trees', len([o for o in meshes if 'tree' in o.name and not o.name.endswith('_ol')]))
print('water_lines', len([o for o in meshes if o.name.startswith('SM_water_line')]))
print('ridges', sorted(o.name for o in meshes if o.name.startswith('SM_ridge')
                      and not o.name.endswith('_ol')))
print('houses', len([o for o in meshes if o.name.startswith('SM_house_')]))

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.view_settings.exposure = 0.16
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p19.png'
bpy.ops.render.render(write_still=True)

bpy.ops.object.select_all(action='DESELECT')
out = r'D:\myTest\vue3-element-app\public\models\ink-landscape\autumn-river-v2.glb'
bpy.ops.export_scene.gltf(
    filepath=out, export_format='GLB', export_apply=True, export_yup=True,
    use_selection=False, export_cameras=False, export_lights=False,
)
print('glb bytes', os.path.getsize(out))
print('STEP19_OK')
