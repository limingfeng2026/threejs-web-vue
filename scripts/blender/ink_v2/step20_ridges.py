# step20: 山体加厚 + 四周环山 + 纵深着色
import bpy
import math
import random
import bmesh
from mathutils import Vector, noise

random.seed(20261228)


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


C_FAR1 = (0.760, 0.830, 0.790)
C_FAR2 = (0.640, 0.745, 0.700)
C_MAIN = (0.380, 0.530, 0.450)
MAT = bpy.data.materials.get('MAT_ink')
OL_MAT = bpy.data.materials.get('MAT_outline')


# ---------------------------------------------------------------- 山体生成
def ridge(name, cx, cy, w, d, height, peaks, base_rgb, res=40, noise_amt=1.8,
          seed=1.0, contrast=1.0):
    verts, faces = [], []
    for j in range(res + 1):
        for i in range(res + 1):
            u, v = i / res, j / res
            x = cx + (u - 0.5) * w
            y = cy + (v - 0.5) * d
            h = 0.0
            for (px, py, amp, sx, sy) in peaks:
                dx = (u - px) / sx
                dy = (v - py) / sy
                h += amp * math.exp(-(dx * dx + dy * dy))
            edge = min(u, 1 - u, v, 1 - v)
            h *= min(1.0, edge * 2.2)
            n = fbm((x, y, seed), 0.05, 3)
            h = max(0.0, h + n * noise_amt * 0.012 * (0.2 + h))
            verts.append((x, y, h * height - 2.0))
    for j in range(res):
        for i in range(res):
            a = j * (res + 1) + i
            faces.append((a, a + 1, a + res + 2, a + res + 1))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    lin = s2l(base_rgb)
    zmax = max(v.co.z for v in me.vertices) or 1.0
    ymin = min(v.co.y for v in me.vertices)
    yspan = max(1e-3, max(v.co.y for v in me.vertices) - ymin)
    for i, v in enumerate(me.vertices):
        t = max(0.0, min(1.0, v.co.z / zmax))
        rough = fbm((v.co.x, v.co.y, seed * 3), 0.11, 3)
        depth = (v.co.y - ymin) / yspan
        s = t * (0.50 + rough * 0.24) * contrast + max(0.0, rough) * 0.14 - depth * 0.20
        s = max(0.0, min(0.90, s))
        f = 1.0 - s
        ca.data[i].color = (lin[0] * f, lin[1] * f, lin[2] * f, 1.0)
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(MAT)
    return ob


# ---------------------------------------------------------------- 1. 已有主山向后加深
DEEP = 3.6
for n in ('SM_ridge_main', 'SM_ridge_far2', 'SM_ridge_far3', 'SM_ridge_right'):
    for ob in [bpy.data.objects.get(n), bpy.data.objects.get(n + '_ol')]:
        if not ob:
            continue
        ys = [v.co.y for v in ob.data.vertices]
        y0 = min(ys)
        for v in ob.data.vertices:
            v.co.y = y0 + (v.co.y - y0) * DEEP
        ob.data.update()
print('deepened')

# 主山按新纵深重刷顶点色（ol 壳不带着色层，跳过）
for n in ('SM_ridge_main', 'SM_ridge_far2', 'SM_ridge_far3', 'SM_ridge_right'):
    ob = bpy.data.objects.get(n)
    ca = ob.data.color_attributes.get('Col')
    if not ca:
        continue
    zs = [v.co.z for v in ob.data.vertices]
    zmax, ymin = max(zs) or 1.0, min(v.co.y for v in ob.data.vertices)
    yspan = max(1e-3, max(v.co.y for v in ob.data.vertices) - ymin)
    seed = hash(n) % 97 + 3.0
    for i, v in enumerate(ob.data.vertices):
        c = ca.data[i].color
        depth = (v.co.y - ymin) / yspan
        k = max(0.55, 1.0 - depth * 0.30)
        ca.data[i].color = (c[0] * k, c[1] * k, c[2] * k, 1.0)
    print('recolor', n)

# ---------------------------------------------------------------- 2. 四周环山
RINGS = [
    # name, cx, cy, w, d, h, peaks, color, contrast, res
    ('SM_ridge_L1', -175, 266, 210, 62, 20.0,
     [(0.30, 0.50, 0.9, 0.18, 0.36), (0.62, 0.52, 1.0, 0.20, 0.34),
      (0.86, 0.54, 0.55, 0.14, 0.32)], C_FAR1, 0.48),
    ('SM_ridge_L2', -132, 249, 168, 55, 22.0,
     [(0.26, 0.48, 0.95, 0.17, 0.34), (0.55, 0.52, 1.0, 0.16, 0.32),
      (0.80, 0.55, 0.52, 0.13, 0.30)], C_FAR2, 0.70),
    ('SM_ridge_L3', -92, 233, 126, 48, 17.0,
     [(0.34, 0.50, 1.0, 0.20, 0.34), (0.70, 0.54, 0.60, 0.15, 0.30)],
     (0.470, 0.600, 0.520), 0.95),
    ('SM_ridge_R1', 178, 267, 202, 62, 18.5,
     [(0.24, 0.50, 0.85, 0.18, 0.36), (0.56, 0.51, 1.0, 0.19, 0.34),
      (0.84, 0.53, 0.58, 0.14, 0.32)], C_FAR1, 0.48),
    ('SM_ridge_R2', 138, 250, 162, 54, 19.5,
     [(0.28, 0.49, 1.0, 0.17, 0.33), (0.62, 0.53, 0.72, 0.15, 0.31)],
     C_FAR2, 0.70),
    ('SM_ridge_R3', 100, 234, 120, 46, 13.0,
     [(0.40, 0.51, 1.0, 0.20, 0.34), (0.74, 0.55, 0.55, 0.15, 0.30)],
     (0.500, 0.620, 0.545), 0.92),
]

for (nm, cx, cy, w, d, h, peaks, col, ct) in RINGS:
    if bpy.data.objects.get(nm):
        me = bpy.data.objects[nm].data
        bpy.data.objects.remove(bpy.data.objects[nm], do_unlink=True)
    ridge(nm, cx, cy, w, d, h, peaks, col, res=44,
          noise_amt=2.0, seed=hash(nm) % 89 + 2.0, contrast=ct)
    print('ring', nm)

# ---------------------------------------------------------------- 3. 重建山体勾边
for o in list(bpy.data.objects):
    if o.type == 'MESH' and 'ridge' in o.name and o.name.endswith('_ol'):
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)


def make_outline(ob, thick):
    me = ob.data.copy()
    me.name = ob.name + '_ol'
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    for v in bm.verts:
        v.co = v.co + v.normal * thick
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    while me.color_attributes:
        me.color_attributes.remove(me.color_attributes[0])
    ol = bpy.data.objects.new(ob.name + '_ol', me)
    ol.matrix_world = ob.matrix_world.copy()
    bpy.context.scene.collection.objects.link(ol)
    me.materials.clear()
    me.materials.append(OL_MAT)
    return ol


n_ol = 0
for o in list(bpy.data.objects):
    if o.type == 'MESH' and 'ridge' in o.name and not o.name.endswith('_ol'):
        make_outline(o, 1.30)
        n_ol += 1
print('outline', n_ol)

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.view_settings.exposure = 0.16
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p20.png'
bpy.ops.render.render(write_still=True)
print('STEP20_OK')
