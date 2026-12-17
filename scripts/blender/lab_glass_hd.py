# -*- coding: utf-8 -*-
"""
写实玻璃器材高模生成器（无头 Blender）
第一批：beaker / erlenmeyer，真实壁厚、圆唇、烧杯导流嘴。

用法：
  blender.exe -b -P scripts/blender/lab_glass_hd.py
  blender.exe -b -P scripts/blender/lab_glass_hd.py -- --render   # 额外出预览图

产物覆盖 public/models/lab-app/<id>.glb（前端按 REAL_SIZE 再归一化）。
坐标：直接按米建模，Z-up，底面 z=0，水平居中；导出转 Y-up。
"""
import bpy
import math
import os
import sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT_DIR = os.path.join(PROJ, 'public', 'models', 'lab-app')
PREVIEW_DIR = os.path.join(os.environ.get('TEMP', HERE), 'lab-hd')
SEG = 96  # 车削圆周分段


# ---------------------------------------------------------------- 材质

def make_glass():
    mat = bpy.data.materials.new('MAT_hd_glass')
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (0.90, 0.97, 1.0, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.018
    if 'IOR' in bsdf.inputs:
        bsdf.inputs['IOR'].default_value = 1.46
    if 'Transmission Weight' in bsdf.inputs:
        bsdf.inputs['Transmission Weight'].default_value = 1.0
    if 'Coat Weight' in bsdf.inputs:
        bsdf.inputs['Coat Weight'].default_value = 1.0
        bsdf.inputs['Coat Roughness'].default_value = 0.018
    return mat


# ---------------------------------------------------------------- 车削

def lathe(name, profile, mat, seg=SEG):
    """profile: [(r, z), ...] 闭合截面轮廓（含外壁->唇口->内壁->厚底）。
    r 允许为 0，内部用极小 epsilon 避免重复极点。"""
    eps = 0.00005
    prof = [(max(r, eps), z) for r, z in profile]
    n = len(prof)
    verts = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        ca, sa = math.cos(a), math.sin(a)
        for r, z in prof:
            verts.append((r * ca, r * sa, z))
    faces = []
    for i in range(seg):
        ni = (i + 1) % seg
        for j in range(n - 1):
            a = i * n + j
            b = ni * n + j
            faces.append((a, b, b + 1, a + 1))
    mesh = bpy.data.meshes.new(name + '_mesh')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    ob = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(mat)
    for p in mesh.polygons:
        p.use_smooth = True
    return ob


def deform_spout(ob, height, radius, depth=0.006, width=0.42):
    """烧杯导流嘴：前侧(-Y)上口局部外翻并轻微下压。"""
    for v in ob.data.vertices:
        x, y, z = v.co
        if z < height * 0.80:
            continue
        r = math.hypot(x, y)
        if r < 1e-5:
            continue
        theta = math.atan2(y, x)
        # 与 -Y 方向的夹角
        d = abs(math.atan2(math.sin(theta + math.pi / 2), math.cos(theta + math.pi / 2)))
        ang = math.exp(-(d * d) / (2 * width * width))
        vh = max(0.0, (z - height * 0.80) / (height * 0.20))
        infl = ang * vh * vh
        nr = r + depth * infl
        v.co.x = x / r * nr
        v.co.y = y / r * nr
        v.co.z = z - 0.0022 * infl
    ob.data.update()


# ---------------------------------------------------------------- 器材

def build_beaker(mat):
    # 250mL 高硼硅烧杯：Ø70 × 95mm，壁厚 1.8mm，底厚 3mm，卷边圆唇
    R = 0.035
    H = 0.095
    t = 0.0018
    bt = 0.003
    lip = 0.0016
    p = []
    # 外底中心 -> 外底圆角 -> 外壁
    p += [(0.0, 0.0), (R - 0.004, 0.0), (R - 0.0012, 0.0008), (R, 0.0032)]
    p += [(R, H - 0.004)]
    # 卷边唇口（外 -> 顶 -> 内）
    for k in range(7):
        a = math.pi * k / 6
        p.append((R - t / 2 + lip * math.cos(a), H - 0.002 + lip * math.sin(a)))
    # 内壁向下 -> 内底圆角 -> 内底中心
    p += [(R - t, bt + 0.004), (R - t - 0.0012, bt + 0.001), (R - t - 0.004, bt), (0.0, bt)]
    ob = lathe('SM_beaker', p, mat)
    deform_spout(ob, H, R)
    return ob


def build_erlenmeyer(mat):
    # 250mL 锥形瓶：底 Ø85、高 145、颈外径约 28，壁厚 1.8
    R = 0.0425
    H = 0.145
    t = 0.0018
    bt = 0.0032
    neck_r = 0.014
    body_top_z = 0.092
    shoulder_z = 0.118
    neck_top = H - 0.004
    p = []
    p += [(0.0, 0.0), (R - 0.005, 0.0), (R - 0.0014, 0.001), (R, 0.0036)]
    # 锥形外壁（微弧：用两段近似）
    p += [(R * 0.93, 0.02), (R * 0.62, body_top_z * 0.72), (R * 0.40, body_top_z)]
    # 收肩到颈
    for k in range(9):
        u = k / 8
        z = body_top_z + (shoulder_z - body_top_z) * u
        r = (R * 0.40) * (1 - _ease(u)) + neck_r * _ease(u)
        p.append((r, z))
    # 直颈 + 圆唇
    p += [(neck_r, neck_top)]
    lip = 0.0015
    for k in range(7):
        a = math.pi * k / 6
        p.append((neck_r - t / 2 + lip * math.cos(a), neck_top + lip * math.sin(a)))
    # 内壁：颈 -> 肩 -> 锥身 -> 底
    p += [(neck_r - t, shoulder_z)]
    for k in range(9, -1, -1):
        u = k / 8
        z = body_top_z + (shoulder_z - body_top_z) * u
        r = (R * 0.40) * (1 - _ease(u)) + neck_r * _ease(u) - t
        p.append((max(r, 0.004), z))
    p += [(R * 0.62 - t, 0.02), (R - t, bt + 0.004), (R - t - 0.0014, bt + 0.001),
          (R - t - 0.005, bt), (0.0, bt)]
    return lathe('SM_erlenmeyer', p, mat)


def _ease(u):
    return u * u * (3 - 2 * u)


def lip_arc(rt, zt, t, lip=0.0014, n=7):
    """从外壁顶经过圆唇到内壁顶的半圆弧。"""
    rc = rt - t / 2
    return [
        (rc + (t / 2) * math.cos(math.pi * k / (n - 1)),
         zt + lip * math.sin(math.pi * k / (n - 1)))
        for k in range(n)
    ]


def shell(outer, t, bt, lip=0.0014):
    """由“外底中心 -> 外壁 -> 口沿”轮廓生成带厚度的闭合瓶壁截面。"""
    rt, zt = outer[-1]
    p = list(outer)
    p += lip_arc(rt, zt, t, lip)[1:]
    for r, z in reversed(outer[:-1]):
        if z <= bt + 0.006:
            p.append((max(r - t, 0.0), bt))
        else:
            p.append((max(r - t, 0.0005), z))
    p.append((0.0, bt))
    return p


def smooth_keys(keys, per=7):
    """(z,r) 关键尺寸之间做 smoothstep 加密，避免瓶肩出现折线棱角。"""
    out = []
    for i in range(len(keys) - 1):
        z0, r0 = keys[i]
        z1, r1 = keys[i + 1]
        for k in range(per):
            u = k / per
            e = u * u * (3 - 2 * u)
            out.append((r0 + (r1 - r0) * e, z0 + (z1 - z0) * e))
    z, r = keys[-1]
    out.append((r, z))
    return out


def rounded_cap_profile(r, h, rim=0.004):
    """塑料帽闭合圆角剖面：平底、直壁、圆弧顶。"""
    p = [(0.0, 0.0), (r - 0.002, 0.0), (r, 0.002), (r, h - rim)]
    for k in range(1, 9):
        a = (math.pi / 2) * k / 8
        p.append((max(r * math.cos(a), 0.00005), h - rim + rim * math.sin(a)))
    return p


def straight_outer(r, body_h, shoulder_h, neck_r, top_z):
    p = [(0.0, 0.0), (r - 0.004, 0.0), (r - 0.0012, 0.001), (r, 0.0035), (r, body_h)]
    if shoulder_h > body_h:
        for k in range(1, 9):
            u = k / 8
            z = body_h + (shoulder_h - body_h) * u
            rr = r * (1 - _ease(u)) + neck_r * _ease(u)
            p.append((rr, z))
    p.append((neck_r, top_z))
    return p


def add_cyl(name, radius, depth, z, mat, radius_top=None, seg=48):
    if radius_top is None:
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=seg, radius=radius, depth=depth, location=(0, 0, z),
        )
    else:
        bpy.ops.mesh.primitive_cone_add(
            vertices=seg, radius1=radius, radius2=radius_top,
            depth=depth, location=(0, 0, z),
        )
    ob = bpy.context.object
    ob.name = name
    ob.data.materials.append(mat)
    for poly in ob.data.polygons:
        poly.use_smooth = True
    bevel = ob.modifiers.new('edge', 'BEVEL')
    bevel.width = min(0.0008, depth * 0.18)
    bevel.segments = 2
    return ob


def make_solid(name, color, roughness=0.4, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    return mat


def make_lamp_glass():
    # 厚壁高硼硅：物理透射 + 很轻的青绿色衰减，棉芯为不透明件可正常透见
    mat = bpy.data.materials.new('MAT_lamp_glass')
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (0.92, 0.98, 0.96, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.018
    if 'IOR' in bsdf.inputs:
        bsdf.inputs['IOR'].default_value = 1.46
    if 'Transmission Weight' in bsdf.inputs:
        bsdf.inputs['Transmission Weight'].default_value = 1.0
    if 'Alpha' in bsdf.inputs:
        bsdf.inputs['Alpha'].default_value = 1.0
    if 'Coat Weight' in bsdf.inputs:
        bsdf.inputs['Coat Weight'].default_value = 1.0
        bsdf.inputs['Coat Roughness'].default_value = 0.018
    return mat


def add_wick_curve(name, points, radius, mat):
    """棉芯用贝塞尔圆管，末端自然垂弯到壶底。"""
    cu = bpy.data.curves.new(name + '_curve', 'CURVE')
    cu.dimensions = '3D'
    cu.resolution_u = 14
    cu.bevel_depth = radius
    cu.bevel_resolution = 3
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(points) - 1)
    for bp, co in zip(sp.bezier_points, points):
        bp.co = co
        bp.handle_left_type = 'AUTO'
        bp.handle_right_type = 'AUTO'
    ob = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.convert(target='MESH')
    for poly in ob.data.polygons:
        poly.use_smooth = True
    return ob


def build_vol_flask(mat):
    # 250mL 容量瓶：梨形瓶身 + 细长颈，约 Ø80 × 225mm
    outer = [
        (0.0, 0.0), (0.020, 0.0), (0.032, 0.006), (0.039, 0.028),
        (0.040, 0.052), (0.034, 0.080), (0.024, 0.104), (0.015, 0.122),
        (0.011, 0.138), (0.011, 0.221),
    ]
    body = lathe('SM_vol_flask', shell(outer, 0.0016, 0.003), mat)
    stopper = add_cyl('cap', 0.0105, 0.018, 0.228, mat, radius_top=0.012)
    return [body, stopper]


def build_narrow_bottle(mat):
    # 500mL 细口试剂瓶：直身、溜肩、小口、玻璃塞
    outer = straight_outer(0.037, 0.104, 0.128, 0.013, 0.150)
    body = lathe('SM_narrow_bottle', shell(outer, 0.0018, 0.0032), mat)
    stopper = add_cyl('cap', 0.0125, 0.026, 0.158, mat, radius_top=0.014)
    knob = add_cyl('cap_knob', 0.010, 0.008, 0.174, mat)
    return [body, stopper, knob]


def build_wide_bottle(mat):
    # 500mL 广口瓶：粗颈、大口、磨砂玻璃塞
    outer = straight_outer(0.041, 0.102, 0.114, 0.033, 0.128)
    body = lathe('SM_wide_bottle', shell(outer, 0.0019, 0.0034), mat)
    cap_mat = make_solid('MAT_screw_cap', (0.10, 0.19, 0.24), 0.34, 0.08)
    cap = add_cyl('cap', 0.035, 0.026, 0.139, cap_mat)
    return [body, cap]


def build_cylinder(mat):
    # 100mL 量筒：矮宽底座 + 细长筒身 + 导流嘴
    r, h, t = 0.0165, 0.245, 0.0015
    outer = [(0.0, 0.0), (r - 0.002, 0.0), (r, 0.003), (r, h - 0.003)]
    body = lathe('SM_cylinder', shell(outer, t, 0.004, lip=0.0011), mat, seg=72)
    deform_spout(body, h, r, depth=0.0032, width=0.34)
    base = add_cyl('cylinder_base', 0.024, 0.008, 0.004, mat)
    return [body, base]


def build_rbf(mat):
    # 250mL 圆底烧瓶：球身 Ø86 + 圆柱颈
    R = 0.043
    nr = 0.013
    outer = [(0.0, 0.0)]
    end = math.acos(nr / R)
    for k in range(1, 25):
        a = -math.pi / 2 + (end + math.pi / 2) * k / 24
        outer.append((R * math.cos(a), R + R * math.sin(a)))
    z0 = outer[-1][1]
    outer += [(nr, z0 + 0.012), (nr, 0.138)]
    return lathe('SM_rbf', shell(outer, 0.0018, 0.003, lip=0.0014), mat)


def build_test_tube(mat):
    # Ø16 × 150mm 试管，半圆底、卷边
    r, h, t = 0.008, 0.150, 0.0012
    p = [(0.0, 0.0)]
    for k in range(1, 13):
        a = -math.pi / 2 + (math.pi / 2) * k / 12
        p.append((r * math.cos(a), r + r * math.sin(a)))
    p += [(r, h - 0.002)]
    p += lip_arc(r, h - 0.002, t, 0.001, 7)[1:]
    p += [(r - t, r)]
    for k in range(11, -1, -1):
        a = -math.pi / 2 + (math.pi / 2) * k / 12
        rr = r - t
        p.append((rr * math.cos(a), r + rr * math.sin(a)))
    return lathe('SM_test_tube', p, mat, seg=64)


def build_alcohol_lamp(_glass_mat):
    # 150mL 常规酒精灯：厚壁壶身、螺纹金属灯座、垂到壶底的棉芯
    glass = make_lamp_glass()
    # 参考实物：矮胖直筒瓶身 + 圆肩 + 短颈，轮廓用 smoothstep 加密
    body_keys = [
        (0.000, 0.026), (0.003, 0.031), (0.008, 0.0335), (0.026, 0.034),
        (0.032, 0.0325), (0.038, 0.027), (0.042, 0.019), (0.045, 0.013),
    ]
    outer = [(0.0, 0.0)] + smooth_keys(body_keys, 8)
    outer += [(0.0125, 0.050)]
    body = lathe('SM_alcohol_lamp', shell(outer, 0.0022, 0.0035, lip=0.0011), glass)
    ceramic = make_solid('MAT_lamp_ceramic', (0.82, 0.84, 0.82), 0.58, 0.0)
    cotton = make_solid('MAT_cotton_wick', (0.88, 0.85, 0.76), 0.95, 0.0)
    collar = add_cyl('wick_collar', 0.0142, 0.018, 0.055, ceramic)
    nozzle = add_cyl('wick_nozzle', 0.0095, 0.010, 0.068, ceramic, radius_top=0.0042)
    # 外露短芯 + 穿过灯座 + 垂入酒精并在底部弯曲
    wick = add_wick_curve('cotton_wick', [
        (0.000, 0.0, 0.079),
        (0.000, 0.0, 0.071),
        (0.001, 0.0, 0.062),
        (0.002, 0.0, 0.050),
        (0.004, 0.0, 0.034),
        (0.010, 0.0, 0.018),
        (0.006, 0.0, 0.011),
        (-0.006, 0.0, 0.010),
    ], 0.0022, cotton)
    # 顶端棉线轻微散开
    fray = add_cyl('wick_tip', 0.0028, 0.004, 0.080, cotton, radius_top=0.0036, seg=20)
    # 蓝色塑料灯帽：圆角车削件，柜内罩住灯芯；前端上台时按 cap 节点移除
    cap_mat = make_solid('MAT_lamp_cap', (0.07, 0.20, 0.52), 0.38, 0.0)
    cap_bsdf = cap_mat.node_tree.nodes.get('Principled BSDF')
    if 'Coat Weight' in cap_bsdf.inputs:
        cap_bsdf.inputs['Coat Weight'].default_value = 0.18
        cap_bsdf.inputs['Coat Roughness'].default_value = 0.3
    cap = lathe('cap', rounded_cap_profile(0.0165, 0.034, 0.0045), cap_mat, seg=72)
    cap.location.z = 0.058
    return [body, collar, nozzle, wick, fray, cap]


# ---------------------------------------------------------------- 导出

def export_glb(obs, path):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in obs:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials='EXPORT',
        export_image_format='AUTO',
    )


def render_preview(obs, png_path):
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    max_z = max(o.dimensions.z for o in obs)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 40
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 640
    scene.render.resolution_y = 640
    scene.render.filepath = png_path
    scene.world = bpy.data.worlds.new('W') if not scene.world else scene.world
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value = (0.78, 0.83, 0.88, 1)
    bg.inputs[1].default_value = 1.0
    dist = max_z * 1.9 + 0.08
    cam_data = bpy.data.cameras.new('CAM')
    cam = bpy.data.objects.new('CAM', cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (dist * 0.55, -dist * 0.75, max_z * 0.72)
    direction = Vector((0, 0, max_z * 0.52)) - cam.location
    cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam
    for loc, energy, size in [
        ((dist * 0.5, -dist * 0.7, max_z * 1.1), max_z * 55, max_z * 0.7),
        ((-dist * 0.5, dist * 0.3, max_z * 0.8), max_z * 30, max_z * 0.6),
    ]:
        ld = bpy.data.lights.new('L', 'AREA')
        ld.energy = energy
        ld.shape = 'DISK'
        ld.size = size
        lo = bpy.data.objects.new('L', ld)
        bpy.context.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector((0, 0, max_z * 0.5)) - lo.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.ops.render.render(write_still=True)


def reset_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.cameras, bpy.data.lights, bpy.data.materials):
        for x in list(block):
            if x.users == 0:
                block.remove(x)


def main():
    do_render = '--render' in sys.argv
    only = None
    for arg in sys.argv:
        if arg.startswith('--only='):
            only = arg.split('=', 1)[1].split(',')
    os.makedirs(OUT_DIR, exist_ok=True)
    builders = [
        ('beaker', build_beaker),
        ('erlenmeyer', build_erlenmeyer),
        ('vol-flask', build_vol_flask),
        ('narrow-bottle', build_narrow_bottle),
        ('wide-bottle', build_wide_bottle),
        ('cylinder', build_cylinder),
        ('rbf', build_rbf),
        ('test-tube', build_test_tube),
        ('alcohol-lamp', build_alcohol_lamp),
    ]
    if only:
        builders = [x for x in builders if x[0] in only]
    for name, fn in builders:
        reset_scene()
        mat = make_glass()
        result = fn(mat)
        obs = result if isinstance(result, (list, tuple)) else [result]
        for ob in obs:
            bpy.context.view_layer.objects.active = ob
            ob.select_set(True)
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        out = os.path.join(OUT_DIR, name + '.glb')
        export_glb(obs, out)
        max_z = max(o.dimensions.z for o in obs)
        max_x = max(o.dimensions.x for o in obs)
        print('[HD] %-16s %6.1f KB  h=%.4f w=%.4f' % (
            name, os.path.getsize(out) / 1024.0, max_z, max_x))
        if do_render:
            for ob in obs:
                if ob.name == 'cap':
                    ob.hide_render = True
            render_preview(obs, os.path.join(PREVIEW_DIR, name + '.png'))
    print('[HD] done ->', OUT_DIR)


if __name__ == '__main__':
    main()
