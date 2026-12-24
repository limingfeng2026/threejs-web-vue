# step32: 山体重刷 —— 干净的分层 + 体积明暗
import bpy
from mathutils import Vector


def s2l(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


C_INK = s2l((0.175, 0.198, 0.192))
C_FOG = s2l((0.905, 0.880, 0.840))

TIERS = [
    ('SM_ridge_far3', (0.800, 0.858, 0.828)),
    ('SM_ridge_far2', (0.712, 0.800, 0.762)),
    ('SM_ridge_L', (0.660, 0.760, 0.720)),
    ('SM_ridge_R', (0.660, 0.760, 0.720)),
    ('SM_ridge_right', (0.430, 0.575, 0.495)),
    ('SM_ridge_main', (0.330, 0.470, 0.398)),
]


def tier_of(name):
    for k, v in TIERS:
        if name.startswith(k):
            return v
    return (0.50, 0.60, 0.55)


for ob in [o for o in bpy.data.objects
           if o.type == 'MESH' and o.name.startswith('SM_ridge') and not o.name.endswith('_ol')]:
    me = ob.data
    bb = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    xs = [v.x for v in bb]
    zs = [v.z for v in bb]
    cx = (min(xs) + max(xs)) * 0.5
    half = max(1e-3, (max(xs) - min(xs)) * 0.5)
    z0, span = min(zs), max(1e-3, max(zs) - min(zs))
    base = s2l(tier_of(ob.name))
    ca = me.color_attributes.get('Col')
    if ca is None:
        ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')

    for i, v in enumerate(me.vertices):
        w = ob.matrix_world @ v.co
        u = min(1.0, max(-1.0, (w.x - cx) / half))
        h = min(1.0, max(0.0, (w.z - z0) / span))
        steep = min(1.0, max(0.0, (1.0 - abs(v.normal.z)) * 1.7))
        side = min(1.0, max(0.0, (1.0 - u) * 0.5))
        dark = min(0.62, 0.44 * (1.0 - side) + 0.24 * steep + 0.20 * (1.0 - h))
        c = [base[k] * (1.0 - dark) + C_INK[k] * dark for k in range(3)]
        if h > 0.78:
            g = (h - 0.78) / 0.22 * 0.24
            c = [c[k] + (0.94 - c[k]) * g for k in range(3)]
        if h < 0.18:
            f = (0.18 - h) / 0.18 * 0.62
            c = [c[k] + (C_FOG[k] - c[k]) * f for k in range(3)]
        ca.data[i].color = (c[0], c[1], c[2], 1.0)

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p32.png'
bpy.ops.render.render(write_still=True)
print('STEP32_OK')
