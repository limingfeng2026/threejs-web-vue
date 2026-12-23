# -*- coding: utf-8 -*-
"""《秋江小景》v2 · 步骤5：调色收尾 + 导出 GLB"""
import bpy
import os

scene = bpy.context.scene

# 篷亮一档，与船身分开
ob = bpy.data.objects.get('SM_boat_canopy')
if ob and ob.data.color_attributes.get('Col'):
    ca = ob.data.color_attributes['Col']
    for d in ca.data:
        d.color = (min(1.0, d.color[0] * 1.28), min(1.0, d.color[1] * 1.30), min(1.0, d.color[2] * 1.34), 1.0)

# 宣纸色偏暖 + 曝光收敛，去掉过曝的塑料感
world = scene.world
if world and world.node_tree:
    bg = next((n for n in world.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg:
        bg.inputs['Color'].default_value = (0.905, 0.868, 0.808, 1.0)
        bg.inputs['Strength'].default_value = 1.30
scene.view_settings.exposure = 0.08

scene.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p5.png'
bpy.ops.render.render(write_still=True)
print('RENDER_OK')

OUT = r'D:\myTest\vue3-element-app\public\models\ink-landscape\autumn-river-v2.glb'
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.object.select_all(action='DESELECT')
n = 0
for o in bpy.data.objects:
    if o.name.startswith('SM_'):
        o.select_set(True)
        n += 1
bpy.context.view_layer.objects.active = bpy.data.objects.get('SM_ridge_main')
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format='GLB',
    use_selection=True,
    export_apply=True,
    export_yup=True,
)
print('GLB_OK', n, os.path.getsize(OUT), OUT)
