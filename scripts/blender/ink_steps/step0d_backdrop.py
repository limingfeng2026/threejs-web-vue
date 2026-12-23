"""第0步d：相机前方远处放一块纸色背板，替代不可靠的世界背景。"""
import bpy
from mathutils import Vector

def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


for ob in list(bpy.data.objects):
    if ob.name.startswith("SM_backdrop"):
        bpy.data.objects.remove(ob, do_unlink=True)

cam = bpy.data.objects["CAM_main"]
cam_loc = cam.matrix_world.translation.copy()
fwd = (cam.matrix_world.to_3x3() @ Vector((0, 0, -1))).normalized()
center = cam_loc + fwd * 620.0

# 正交视野宽 172、高 96.75，背板放大留余量
W, H = 260.0, 160.0
right = (cam.matrix_world.to_3x3() @ Vector((1, 0, 0))).normalized()
up = (cam.matrix_world.to_3x3() @ Vector((0, 1, 0))).normalized()

verts = []
for sy, sx in ((-1, -1), (-1, 1), (1, 1), (1, -1)):
    p = center + right * (sx * W / 2) + up * (sy * H / 2)
    verts.append(tuple(p))

me = bpy.data.meshes.new("SM_backdrop")
me.from_pydata(verts, [], [(0, 1, 2, 3)])
me.update()
ca = me.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
for i in range(4):
    ca.data[i].color = (s2l(0.968), s2l(0.932), s2l(0.872), 1.0)
ob = bpy.data.objects.new("SM_backdrop", me)
bpy.context.collection.objects.link(ob)
ob.data.materials.append(bpy.data.materials["MAT_ink"])
ob.visible_shadow = False

print("BACKDROP_OK", [round(v, 1) for v in center])
