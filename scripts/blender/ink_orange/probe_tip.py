import bpy
from mathutils import Vector

TERR = bpy.data.objects['SM_terrain']
best = None
for j in range(-240, -140, 4):
    for i in range(-130, -30, 4):
        hit, loc, nor, idx = TERR.ray_cast(Vector((i, j, 400.0)), Vector((0, 0, -1)))
        if hit and loc.z > 1.0:
            if best is None or loc.y < best[1]:
                best = (loc.x, loc.y, loc.z)
print('SOUTH_TIP', best)
