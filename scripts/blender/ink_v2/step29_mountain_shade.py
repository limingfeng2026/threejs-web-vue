# step29: 山体横向明暗 + 山脊受光，模拟国画皴擦的体积感
import bpy
from mathutils import Vector


def s2l(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


TIERS = {
    'SM_ridge_L': (0.690, 0.780, 0.740),
    'SM_ridge_R': (0.690, 0.780, 0.740),
    'SM_ridge_far3': (0.780, 0.845, 0.810),
    'SM_ridge_far2': (0.700, 0.790, 0.750),
    'SM_ridge_right': (0.430, 0.570, 0.490),
    'SM_ridge_main': (0.330, 0.485, 0.415),
}
C_INK = (0.185, 0.205, 0.200)


def tier_of(name):
    for k in sorted(TIERS, key=len, reverse=True):
        if name.startswith(k):
            return TIERS[k]
    return (0.50, 0.60, 0.55)


targets = [o for o in bpy.data.objects
           if o.type == 'MESH' and o.name.startswith('SM_ridge') and not o.name.endswith('_ol')]
print('ridges', len(targets))

for ob in targets:
    me = ob.data
    bb = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    xs = [v.x for v in bb]
    zs = [v.z for v in bb]
    cx = (min(xs) + max(xs)) * 0.5
    half = max(1e-3, (max(xs) - min(xs)) * 0.5)
    z0, z1 = min(zs), max(zs)
    span = max(1e-3, z1 - z0)

    base = s2l(tier_of(ob.name))
    ink = s2l(C_INK)
    ca = me.color_attributes.get('Col')
    if ca is None:
        ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')

    for i, v in enumerate(me.vertices):
        w = ob.matrix_world @ v.co
        u = min(1.0, max(-1.0, (w.x - cx) / half))
        h = min(1.0, max(0.0, (w.z - z0) / span))
        n = v.normal
        steep = min(1.0, max(0.0, (1.0 - abs(n.z)) * 1.7))
        # 左上受光：u<0 亮，u>0 暗；坡度越陡越暗；山脊顶提亮
        side = min(1.0, max(0.0, (1.0 - u) * 0.5))
        dark = 0.50 * (1.0 - side) + 0.34 * steep + 0.20 * (1.0 - h)
        dark = min(0.74, dark)
        c = [base[k] * (1.0 - dark) + ink[k] * dark for k in range(3)]
        if h > 0.80:
            gl = (h - 0.80) / 0.20 * 0.30
            c = [c[k] + (1.0 - c[k]) * gl for k in range(3)]
        # 山脚淡出到雾色
        if h < 0.14:
            f = (0.14 - h) / 0.14 * 0.55
            c = [c[k] + (0.905 - c[k]) * f for k in range(3)]
        ca.data[i].color = (c[0], c[1], c[2], 1.0)
    print('shaded', ob.name)

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p29.png'
bpy.ops.render.render(write_still=True)
print('STEP29_OK')
