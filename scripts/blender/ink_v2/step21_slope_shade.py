# step21: 山体按坡度重刷，山腰出阴影带显体积
import bpy
import random
from mathutils import Vector, noise

random.seed(20261229)


def s2l(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def fbm(co, scale, octaves=3):
    v = 0.0
    amp = 1.0
    freq = scale
    for _ in range(octaves):
        v += noise.noise(Vector((co[0] * freq, co[1] * freq, co[2] * freq + 11.3))) * amp
        amp *= 0.5
        freq *= 2.1
    return v


# 每座山的本色（线性），用于重算时还原
BASE = {
    'SM_ridge_main': (0.380, 0.530, 0.450),
    'SM_ridge_far2': (0.640, 0.745, 0.700),
    'SM_ridge_far3': (0.760, 0.830, 0.790),
    'SM_ridge_right': (0.520, 0.625, 0.560),
    'SM_ridge_L1': (0.760, 0.830, 0.790),
    'SM_ridge_L2': (0.640, 0.745, 0.700),
    'SM_ridge_L3': (0.470, 0.600, 0.520),
    'SM_ridge_R1': (0.760, 0.830, 0.790),
    'SM_ridge_R2': (0.640, 0.745, 0.700),
    'SM_ridge_R3': (0.500, 0.620, 0.545),
}
CONTRAST = {
    'SM_ridge_main': 1.15, 'SM_ridge_far2': 0.62, 'SM_ridge_far3': 0.42,
    'SM_ridge_right': 0.95, 'SM_ridge_L1': 0.48, 'SM_ridge_L2': 0.70,
    'SM_ridge_L3': 0.95, 'SM_ridge_R1': 0.48, 'SM_ridge_R2': 0.70,
    'SM_ridge_R3': 0.92,
}

done = 0
for name, base in BASE.items():
    ob = bpy.data.objects.get(name)
    if not ob:
        continue
    me = ob.data
    me.update()
    ca = me.color_attributes.get('Col')
    if not ca:
        continue
    lin = s2l(base)
    zs = [v.co.z for v in me.vertices]
    zmax = max(zs) or 1.0
    ymin = min(v.co.y for v in me.vertices)
    yspan = max(1e-3, max(v.co.y for v in me.vertices) - ymin)
    ct = CONTRAST.get(name, 0.9)
    for i, v in enumerate(me.vertices):
        nz = abs(v.normal.z)
        steep = max(0.0, min(1.0, (1.0 - nz) * 1.6))
        t = max(0.0, min(1.0, v.co.z / zmax))
        rough = fbm((v.co.x, v.co.y, 17.0), 0.085, 3)
        depth = (v.co.y - ymin) / yspan
        s = 0.16 + steep * 0.46 * ct + t * 0.10 + max(0.0, rough) * 0.20 - depth * 0.16
        s = max(0.0, min(0.86, s))
        f = 1.0 - s
        ca.data[i].color = (lin[0] * f, lin[1] * f, lin[2] * f, 1.0)
    me.update()
    done += 1
    print('shaded', name)
print('total', done)

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.view_settings.exposure = 0.16
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p21.png'
bpy.ops.render.render(write_still=True)
print('STEP21_OK')
