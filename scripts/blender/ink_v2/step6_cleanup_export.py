# -*- coding: utf-8 -*-
"""《秋江小景》v2 · 步骤6：清理残留对象与重名后缀，重新导出 GLB"""
import bpy
import os
import re

for ob in list(bpy.data.objects):
    if ob.name.startswith('SM_wave'):
        bpy.data.objects.remove(ob, do_unlink=True)

for ob in list(bpy.data.objects):
    if not ob.name.startswith('SM_'):
        continue
    base = re.sub(r'\.\d{3}$', '', ob.name)
    if base == ob.name:
        continue
    if bpy.data.objects.get(base):
        continue
    ob.name = base
    if ob.data and not bpy.data.meshes.get(base):
        ob.data.name = base

OUT = r'D:\myTest\vue3-element-app\public\models\ink-landscape\autumn-river-v2.glb'
bpy.ops.object.select_all(action='DESELECT')
for o in bpy.data.objects:
    if o.name.startswith('SM_'):
        o.select_set(True)
bpy.context.view_layer.objects.active = bpy.data.objects.get('SM_ridge_main')
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format='GLB',
    use_selection=True,
    export_apply=True,
    export_yup=True,
)
bpy.ops.wm.save_as_mainfile(filepath=r'D:\myTest\vue3-element-app\scripts\blender\ink_v2\autumn_river_v2.blend')
print('GLB_OK', os.path.getsize(OUT))
