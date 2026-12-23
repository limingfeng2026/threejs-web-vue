"""第0步：校准相机，对齐参考图构图。
主山脚 y=50%、峰顶离顶 12%、民居 72~88%、近岸坡底 93%。
"""
import math

import bpy

def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

from mathutils import Vector

cam = bpy.data.objects.get("CAM_main")
if cam is None:
    cam_data = bpy.data.cameras.new("CAM_main")
    cam = bpy.data.objects.new("CAM_main", cam_data)
    bpy.context.collection.objects.link(cam)

cam.data.type = "ORTHO"
cam.data.ortho_scale = 172.0
cam.data.clip_start = 1.0
cam.data.clip_end = 900.0

TARGET = Vector((0.0, 30.0, 25.0))
PITCH = math.radians(14.0)
DIST = 180.0
cam.location = Vector((TARGET.x, TARGET.y - DIST, TARGET.z + DIST * math.tan(PITCH)))
cam.rotation_euler = (TARGET - cam.location).to_track_quat("-Z", "Y").to_euler()

bpy.context.scene.camera = cam

# 岩石改成重墨（原色乘系数会发灰）
for ob in bpy.data.objects:
    if not ob.name.startswith("SM_rock_"):
        continue
    me = ob.data
    ca = me.color_attributes.get("Col")
    if not ca:
        continue
    zmax = max(v.co.z for v in me.vertices) or 1.0
    for i, v in enumerate(me.vertices):
        t = max(0.0, min(1.0, v.co.z / zmax))
        # 顶部受光略浅、背光侧压深，墨色整体偏重
        k = 0.55 + 0.85 * (1.0 - t)
        ca.data[i].color = (0.30 * k, 0.30 * k, 0.285 * k, 1.0)

print("STEP0_OK", cam.data.ortho_scale, tuple(round(c, 1) for c in cam.location))
