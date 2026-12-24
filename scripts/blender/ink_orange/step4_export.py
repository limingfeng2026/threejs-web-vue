# -*- coding: utf-8 -*-
"""导出《水墨橘子洲》GLB（剔除预览水面）"""
import bpy

out = r'D:\myTest\vue3-element-app\public\models\ink-orange\orange-isle-v1.glb'
bpy.ops.object.select_all(action='DESELECT')
keep = 0
for ob in bpy.data.objects:
    if ob.type == 'MESH' and not ob.name.startswith('PRE_'):
        ob.select_set(True)
        keep += 1
print('meshes', keep)
bpy.ops.export_scene.gltf(
    filepath=out,
    export_format='GLB',
    use_selection=True,
    export_apply=True,
    export_yup=True,
    export_normals=True,
    export_vertex_color='ACTIVE',
    export_all_vertex_colors=False,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=4,
)
import os
print('EXPORT_DONE', os.path.getsize(out))
