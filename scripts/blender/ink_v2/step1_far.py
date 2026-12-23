# -*- coding: utf-8 -*-
"""《秋江小景》v2 · 步骤1：纸底 / 相机 / 三层远山 / 山脚坡地与排树"""
import bpy
import math
import random
from mathutils import Vector, noise

random.seed(20261223)

bpy.ops.wm.read_homefile(use_empty=True)
scene = bpy.context.scene
coll = bpy.context.collection

# ---------------------------------------------------------------- 色板（sRGB，写入前转线性）
def s2l(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


C_PAPER = (0.965, 0.945, 0.910)
C_FAR1 = (0.760, 0.830, 0.790)
C_FAR2 = (0.640, 0.745, 0.700)
C_MAIN = (0.380, 0.530, 0.450)
C_DARK = (0.195, 0.265, 0.225)
C_MOSS = (0.150, 0.215, 0.175)
C_SEPIA = (0.870, 0.780, 0.620)
C_BARK = (0.255, 0.215, 0.180)

MAT = None


def make_ink_material():
    m = bpy.data.materials.new('MAT_ink')
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf is None:
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    out = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None)
    if out is None:
        out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    bsdf.inputs['Roughness'].default_value = 1.0
    bsdf.inputs['Metallic'].default_value = 0.0
    for key in ('Specular IOR Level', 'Specular'):
        if key in bsdf.inputs:
            bsdf.inputs[key].default_value = 0.0
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Col'
    vc.location = (-320, 260)
    nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
    return m


MAT = make_ink_material()


# ---------------------------------------------------------------- 工具
def new_mesh(name, verts, faces, base_rgb, shade=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    me.update()
    ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    lin = s2l(base_rgb)
    for i, v in enumerate(me.vertices):
        s = 0.0 if shade is None else max(0.0, min(1.0, shade(v.co)))
        f = 1.0 - s
        ca.data[i].color = (lin[0] * f, lin[1] * f, lin[2] * f, 1.0)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    ob.data.materials.append(MAT)
    return ob


def fbm(co, scale, octaves=3):
    v = 0.0
    amp = 1.0
    freq = scale
    for _ in range(octaves):
        v += noise.noise(Vector((co[0] * freq, co[1] * freq, co[2] * freq + 11.3))) * amp
        amp *= 0.5
        freq *= 2.1
    return v


def merge(parts):
    verts, faces = [], []
    for v, f in parts:
        off = len(verts)
        verts.extend(v)
        faces.extend([tuple(i + off for i in fc) for fc in f])
    return verts, faces


def tube(p0, p1, r0, r1, seg=6):
    p0, p1 = Vector(p0), Vector(p1)
    axis = (p1 - p0)
    if axis.length < 1e-6:
        axis = Vector((0, 0, 1))
    axis.normalize()
    up = Vector((0, 0, 1))
    if abs(axis.dot(up)) > 0.95:
        up = Vector((0, 1, 0))
    side = axis.cross(up).normalized()
    up2 = side.cross(axis).normalized()
    v = []
    for p, r in ((p0, r0), (p1, r1)):
        for i in range(seg):
            a = 2 * math.pi * i / seg
            v.append(tuple(p + side * (math.cos(a) * r) + up2 * (math.sin(a) * r)))
    f = [(i, (i + 1) % seg, seg + (i + 1) % seg, seg + i) for i in range(seg)]
    return v, f


def uv_sphere(cx, cy, cz, rx, ry, rz, seg=10, ring=7, jitter=0.0, seed=0.0):
    v = []
    for j in range(ring + 1):
        phi = math.pi * j / ring
        for i in range(seg):
            th = 2 * math.pi * i / seg
            k = 1.0
            if jitter:
                k += noise.noise(Vector((math.cos(th) * 2.1 + seed, math.sin(th) * 2.1, phi * 1.7))) * jitter
            v.append((cx + math.sin(phi) * math.cos(th) * rx * k,
                      cy + math.sin(phi) * math.sin(th) * ry * k,
                      cz + math.cos(phi) * rz * k))
    f = []
    for j in range(ring):
        for i in range(seg):
            a = j * seg + i
            b = j * seg + (i + 1) % seg
            c = (j + 1) * seg + (i + 1) % seg
            d = (j + 1) * seg + i
            f.append((a, b, c, d))
    return v, f


# ---------------------------------------------------------------- 远山
def ridge(name, cx, cy, w, d, height, peaks, base_rgb, res=40, noise_amt=1.8, seed=1.0, contrast=1.0):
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
    ob = new_mesh(name, verts, faces, base_rgb, smooth=False)
    me = ob.data
    ca = me.color_attributes['Col']
    zmax = max(v.co.z for v in me.vertices) or 1.0
    lin = s2l(base_rgb)
    for i, v in enumerate(me.vertices):
        t = max(0.0, min(1.0, v.co.z / zmax))
        rough = fbm((v.co.x * 1.0, v.co.y * 1.0, seed * 3), 0.11, 3)
        s = t * (0.50 + rough * 0.24) * contrast + max(0.0, rough) * 0.14
        s = max(0.0, min(0.88, s))
        f = 1.0 - s
        ca.data[i].color = (lin[0] * f, lin[1] * f, lin[2] * f, 1.0)
    return ob


# 最远一层：更淡更平，y 最大所以位置最高
ridge('SM_ridge_far3', -10, 258, 268, 9, 15.0,
      [(0.24, 0.5, 0.62, 0.20, 0.42), (0.52, 0.48, 0.80, 0.22, 0.40), (0.78, 0.52, 0.55, 0.18, 0.38)],
      C_FAR1, res=34, noise_amt=1.0, seed=31.0, contrast=0.42)

# 中层远山
ridge('SM_ridge_far2', -20, 244, 236, 9, 12.0,
      [(0.26, 0.5, 0.72, 0.16, 0.40), (0.55, 0.48, 0.95, 0.17, 0.38), (0.80, 0.54, 0.50, 0.13, 0.34)],
      C_FAR2, res=36, noise_amt=1.3, seed=17.0, contrast=0.62)

# 主山：青绿最重，主峰偏左
ridge('SM_ridge_main', -42, 221, 186, 10, 19.0,
      [(0.40, 0.50, 1.00, 0.150, 0.30), (0.18, 0.52, 0.62, 0.120, 0.26),
       (0.63, 0.47, 0.72, 0.125, 0.32), (0.82, 0.55, 0.38, 0.100, 0.28)],
      C_MAIN, res=44, noise_amt=2.2, seed=5.0, contrast=1.15)

# 右侧矮山，让主山向江面收尾
ridge('SM_ridge_right', 60, 214, 130, 10, 11.0,
      [(0.42, 0.52, 1.0, 0.18, 0.36), (0.72, 0.58, 0.48, 0.13, 0.30)],
      (0.520, 0.625, 0.560), res=32, noise_amt=1.6, seed=9.0, contrast=0.95)

# ---------------------------------------------------------------- 山脚坡地
def bank(name, cx, cy, w, d, top, base_rgb, shade_k=0.16, seed=9.0, res=28):
    verts, faces = [], []
    for j in range(res + 1):
        for i in range(res + 1):
            u, v = i / res, j / res
            x = cx + (u - 0.5) * w
            y = cy + (v - 0.5) * d
            edge = min(u, 1 - u)
            k = min(1.0, edge * 3.4)
            slope = min(1.0, (1.0 - v) * 2.6) ** 0.90
            h = top * k * slope * (0.82 + 0.30 * fbm((x, y, seed), 0.09, 2))
            verts.append((x, y, h))
    for j in range(res):
        for i in range(res):
            a = j * (res + 1) + i
            faces.append((a, a + 1, a + res + 2, a + res + 1))
    return new_mesh(name, verts, faces, base_rgb,
                    shade=lambda co: shade_k + fbm((co.x, co.y, seed + 1), 0.13, 2) * 0.22)


bank('SM_foot_bank', -30, 206, 250, 30, 4.2, C_SEPIA, 0.10, 9.0)

# 山脚一排树：小而密，压在山脚线上
gp = []
rnd = random.Random(404)
for i in range(34):
    px = -128 + i * 6.6 + rnd.uniform(-2.2, 2.2)
    py = 202 + rnd.uniform(-6, 7)
    hh = rnd.uniform(3.6, 6.8)
    v1, f1 = tube((px, py, 0.2), (px, py, hh * 0.8), 0.13, 0.06, seg=4)
    v2, f2 = tube((px, py, hh * 0.22), (px, py, hh), 1.85, 0.30, seg=8)
    vv, ff = merge([(v1, f1), (v2, f2)])
    new_mesh('SM_grove_%02d' % i, vv, ff, C_MOSS if i % 3 else C_DARK,
             shade=lambda co: 0.16 + max(0.0, fbm((co.x, co.y, 12.0), 0.5, 2)) * 0.34)

# ---------------------------------------------------------------- 纸底
world = bpy.data.worlds.new('WLD_paper')
scene.world = world
world.use_nodes = True
bg = next((n for n in world.node_tree.nodes if n.type == 'BACKGROUND'), None)
if bg is None:
    nt = world.node_tree
    bg = nt.nodes.new('ShaderNodeBackground')
    out = next((n for n in nt.nodes if n.type == 'OUTPUT_WORLD'), None) or nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(bg.outputs['Background'], out.inputs['Surface'])
bg.inputs['Color'].default_value = (*s2l(C_PAPER), 1.0)
bg.inputs['Strength'].default_value = 1.45

# ---------------------------------------------------------------- 软光（无硬阴影）
sun_data = bpy.data.lights.new('LGT_soft', type='SUN')
sun_data.energy = 1.0
sun_data.angle = math.radians(50)
sun_data.color = (1.0, 0.985, 0.95)
sun = bpy.data.objects.new('LGT_soft', sun_data)
coll.objects.link(sun)
sun.rotation_euler = (math.radians(52), 0, math.radians(-134))

# ---------------------------------------------------------------- 正交相机
cam_data = bpy.data.cameras.new('CAM_ink')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 172.0
cam_data.clip_start = 1.0
cam_data.clip_end = 1200.0
cam = bpy.data.objects.new('CAM_ink', cam_data)
coll.objects.link(cam)
cam.location = (0.0, -122.5, 68.5)
target = Vector((0.0, 120.0, 8.0))
cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam

# ---------------------------------------------------------------- 渲染设置
engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
for cand in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
    if cand in engines:
        scene.render.engine = cand
        break
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.resolution_percentage = 100
scene.render.film_transparent = False
scene.render.image_settings.file_format = 'PNG'
try:
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Base Contrast'
except Exception:
    pass
scene.view_settings.exposure = 0.35

ee = getattr(scene, 'eevee', None)
if ee:
    for attr, val in (('taa_render_samples', 48),):
        if hasattr(ee, attr):
            try:
                setattr(ee, attr, val)
            except Exception:
                pass

path = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p1.png'
scene.render.filepath = path
bpy.ops.render.render(write_still=True)
print('STEP1_OK', path)
