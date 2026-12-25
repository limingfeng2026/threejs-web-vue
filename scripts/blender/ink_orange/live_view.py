import bpy

# 切相机视角 + 材质预览，让用户一眼看到模型
for area in bpy.context.screen.areas:
    if area.type != 'VIEW_3D':
        continue
    for sp in area.spaces:
        if sp.type != 'VIEW_3D':
            continue
        sp.shading.type = 'MATERIAL'
        sp.region_3d.view_perspective = 'CAMERA'
        sp.overlay.show_floor = False
print('VIEW_READY')
