# -*- coding: utf-8 -*-
"""
化学实验室器材批量生成器（无头 Blender）
生成 ChemLab3D 使用的基础 GLB 器材模型。

用法：
  blender.exe -b -P scripts/blender/lab_apparatus.py

产物：public/models/lab-app/<id>.glb
坐标：JS 建模空间（Y 向上）-> Blender（Z 向上），导出转 Y-up；
      导出前统一缩放并把包围盒底面归零、水平居中，前端可直接按米使用。
材质一律用真实位图贴图（程序化节点不会被 glTF 导出）。
"""
import bpy
import math
import os

import numpy as np
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT_DIR = os.path.join(PROJ, 'public', 'models', 'lab-app')
TEX_SIZE = 256
SCALE = 0.24  # JS 建模单位 -> 米

# ---------------------------------------------------------------- 贴图


def _noise(w, h, scale, seed=0):
    rng = np.random.default_rng(seed)
    base = rng.random((max(2, h // scale), max(2, w // scale)))
    src = np.linspace(0, base.shape[0] - 1, h)
    sc = np.linspace(0, base.shape[1] - 1, w)
    y0 = np.floor(src).astype(int)
    y1 = np.minimum(y0 + 1, base.shape[0] - 1)
    x0 = np.floor(sc).astype(int)
    x1 = np.minimum(x0 + 1, base.shape[1] - 1)
    fy = (src - y0)[:, None]
    fx = (sc - x0)[None, :]
    top = base[y0][:, x0] * (1 - fx) + base[y0][:, x1] * fx
    bot = base[y1][:, x0] * (1 - fx) + base[y1][:, x1] * fx
    return top * (1 - fy) + bot * fy


def _tex(name, rgb):
    h = w = TEX_SIZE
    img = bpy.data.images.new(name, w, h, alpha=False)
    px = np.ones((h, w, 4), dtype=np.float32)
    px[:, :, 0] = np.clip(rgb[0], 0, 1)
    px[:, :, 1] = np.clip(rgb[1], 0, 1)
    px[:, :, 2] = np.clip(rgb[2], 0, 1)
    img.pixels.foreach_set(px.ravel())
    img.pack()
    img.use_fake_user = True
    return img


def build_textures():
    h = w = TEX_SIZE
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    streak = np.sin(xx * 0.9) * 0.5 + 0.5
    brushed = 0.60 + 0.15 * _noise(w, h, 2, 1) + 0.05 * streak
    dark = 0.20 + 0.08 * _noise(w, h, 3, 2)
    porc = 0.90 + 0.05 * _noise(w, h, 1, 3)
    grain = 0.5 + 0.5 * np.sin((yy / 9.0 + _noise(w, h, 8, 4) * 2.6) * math.pi)
    wood = 0.34 + 0.22 * grain
    clay = 0.46 + 0.10 * _noise(w, h, 2, 5) + 0.06 * grain
    rubber = 0.10 + 0.05 * _noise(w, h, 2, 6)
    glass = 0.95 + 0.04 * _noise(w, h, 4, 7)
    red = 0.52 + 0.10 * _noise(w, h, 3, 8)
    stopper = 0.44 + 0.08 * _noise(w, h, 3, 9)
    return {
        'iron': _tex('tex_iron', (brushed, brushed, brushed * 1.03)),
        'brass': _tex('tex_brass', (brushed * 1.05, brushed * 0.74, brushed * 0.32)),
        'dark': _tex('tex_dark', (dark, dark * 1.04, dark * 1.12)),
        'porcelain': _tex('tex_porcelain', (porc, porc * 1.01, porc * 1.02)),
        'glass': _tex('tex_glass', (glass * 0.93, glass * 0.99, glass)),
        'wood': _tex('tex_wood', (wood * 1.45, wood * 0.95, wood * 0.6)),
        'clay': _tex('tex_clay', (clay * 1.35, clay * 0.72, clay * 0.5)),
        'rubber': _tex('tex_rubber', (rubber, rubber, rubber * 1.08)),
        'stopper': _tex('tex_stopper', (stopper, stopper * 1.02, stopper * 1.05)),
        'red': _tex('tex_red', (red, red * 0.16, red * 0.12)),
    }


# ---------------------------------------------------------------- 材质


def make_mat(name, tex_img, metallic=0.0, rough=0.5, ior=1.45, trans=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    node = nt.nodes.new('ShaderNodeTexImage')
    node.image = tex_img
    node.location = (-420, 0)
    nt.links.new(node.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = rough
    if 'IOR' in bsdf.inputs:
        bsdf.inputs['IOR'].default_value = ior
    if trans > 0 and 'Transmission Weight' in bsdf.inputs:
        bsdf.inputs['Transmission Weight'].default_value = trans
    m.use_backface_culling = False
    m.use_fake_user = True
    return m


MATS = {}


def build_materials(tex):
    MATS['glass'] = make_mat('MAT_glass', tex['glass'], metallic=0.0, rough=0.03, trans=0.88, ior=1.48)
    MATS['porcelain'] = make_mat('MAT_porcelain', tex['porcelain'], metallic=0.0, rough=0.4)
    MATS['iron'] = make_mat('MAT_iron', tex['iron'], metallic=0.9, rough=0.42)
    MATS['brass'] = make_mat('MAT_brass', tex['brass'], metallic=0.92, rough=0.3)
    MATS['rubber'] = make_mat('MAT_rubber', tex['rubber'], metallic=0.0, rough=0.92)
    MATS['wood'] = make_mat('MAT_wood', tex['wood'], metallic=0.0, rough=0.72)
    MATS['clay'] = make_mat('MAT_clay', tex['clay'], metallic=0.0, rough=0.95)
    MATS['stopper'] = make_mat('MAT_stopper', tex['stopper'], metallic=0.05, rough=0.6)
    MATS['liquidRed'] = make_mat('MAT_red_liquid', tex['red'], metallic=0.0, rough=0.22)
    MATS['dark'] = make_mat('MAT_dark', tex['dark'], metallic=0.35, rough=0.6)


# ---------------------------------------------------------------- 图元
# JS (x, y, z) -> Blender (x, -z, y)；rot: X=x, Z=y, Y=-z

PARTS = []


def _f(obj, mat, x, y, z, rx=0.0, ry=0.0, rz=0.0):
    obj.rotation_euler = (rx, -rz, ry)
    obj.location = (x, -z, y)
    obj.data.materials.append(MATS[mat] if isinstance(mat, str) else mat)
    PARTS.append(obj)
    return obj


def C(rt, rb, h, mat, x=0, y=0, z=0, seg=18, rx=0.0, ry=0.0, rz=0.0):
    """圆柱/圆台：底在 y，顶在 y+h（和 JS 的 C 一致）"""
    bpy.ops.mesh.primitive_cone_add(
        vertices=seg, radius1=rb, radius2=rt, depth=h, end_fill_type='NGON', location=(0, 0, 0),
    )
    return _f(bpy.context.active_object, mat, x, y + h / 2, z, rx, ry, rz)


def S(r, mat, x=0, y=0, z=0, scale=(1, 1, 1), seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=max(10, seg // 2), location=(0, 0, 0))
    ob = _f(bpy.context.active_object, mat, x, y, z)
    ob.scale = (scale[0], scale[2], scale[1])
    return ob


def B(w, h, d, mat, x=0, y=0, z=0, rx=0.0, ry=0.0, rz=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0))
    ob = _f(bpy.context.active_object, mat, x, y + h / 2, z, rx, ry, rz)
    ob.scale = (w, d, h)
    return ob


def T(R, tube, mat, x=0, y=0, z=0):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=R, minor_radius=tube, major_segments=28, minor_segments=10, location=(0, 0, 0),
    )
    return _f(bpy.context.active_object, mat, x, y, z)


def L(pts, mat, x=0, y=0, z=0, seg=22):
    """旋转体：剖面 [[半径, 高度], ...] 绕竖直轴旋转"""
    verts = []
    rings = []
    for r, hh in pts:
        if r < 1e-6:
            rings.append((True, len(verts)))
            verts.append((0.0, 0.0, hh))
        else:
            idx = []
            for i in range(seg):
                a = 2 * math.pi * i / seg
                verts.append((r * math.cos(a), r * math.sin(a), hh))
                idx.append(len(verts) - 1)
            rings.append((False, idx))
    faces = []
    for j in range(len(rings) - 1):
        c0, i0 = rings[j]
        c1, i1 = rings[j + 1]
        if not c0 and not c1:
            for i in range(seg):
                faces.append((i0[i], i0[(i + 1) % seg], i1[(i + 1) % seg], i1[i]))
        elif c0 and not c1:
            for i in range(seg):
                faces.append((i0, i1[i], i1[(i + 1) % seg]))
        elif not c0 and c1:
            for i in range(seg):
                faces.append((i0[i], i1, i0[(i + 1) % seg]))
    mesh = bpy.data.meshes.new('lathe')
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    ob = bpy.data.objects.new('lathe', mesh)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    return _f(ob, mat, x, y, z)


def _catmull(pts, n=8):
    p = [pts[0]] + list(pts) + [pts[-1]]
    out = []
    for i in range(len(p) - 3):
        p0, p1, p2, p3 = p[i], p[i + 1], p[i + 2], p[i + 3]
        for j in range(n):
            t = j / n
            t2, t3 = t * t, t * t * t
            v = []
            for k in range(3):
                v.append(0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t
                                + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2
                                + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3))
            out.append(tuple(v))
    out.append(pts[-1])
    return out


def TU(pts, r, mat, res=8):
    curve = bpy.data.curves.new('c', 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 4
    curve.bevel_depth = r
    curve.bevel_resolution = 3
    spl = curve.splines.new('POLY')
    sm = _catmull(pts, res)
    spl.points.add(len(sm) - 1)
    for p, pt in zip(spl.points, sm):
        p.co = (pt[0], -pt[2], pt[1], 1)
    ob = bpy.data.objects.new('tube', curve)
    bpy.context.collection.objects.link(ob)
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.convert(target='MESH')
    ob = bpy.context.active_object
    ob.data.materials.append(MATS[mat] if isinstance(mat, str) else mat)
    PARTS.append(ob)
    return ob


# ---------------------------------------------------------------- 50 件器材


def a_lamp(m):
    L([[0, 0], [0.9, 0], [0.95, 0.45], [0.7, 0.9], [0.3, 1.05], [0.3, 1.3]], m)
    C(0.22, 0.24, 0.3, 'stopper', 0, 1.25)
    C(0.07, 0.07, 0.4, 'rubber', 0, 1.45)


def a_blowtorch(m):
    C(0.7, 0.75, 0.35, m, 0, 0)
    C(0.42, 0.5, 0.9, m, 0, 0.35)
    C(0.16, 0.2, 0.85, m, 0, 1.25)
    C(0.08, 0.08, 0.7, m, 0.35, 0.8, 0, rz=math.pi / 2)
    C(0.1, 0.05, 0.25, 'dark', 0, 2.1)


def a_tube(m):
    C(0.28, 0.28, 2.3, m, 0, 0.28)
    S(0.28, m, 0, 0.28, 0, (1, 0.9, 1))


def a_side_tube(m):
    a_tube(m)
    C(0.09, 0.09, 0.7, m, 0.35, 1.7, 0, rz=math.pi / 2)


def a_beaker(m):
    C(0.75, 0.7, 1.7, m, 0, 0)
    T(0.75, 0.03, m, 0, 1.7)
    B(0.18, 0.12, 0.3, m, 0.72, 1.55)


def a_erlenmeyer(m):
    C(0.3, 0.8, 1.1, m, 0, 0)
    C(0.28, 0.3, 0.7, m, 0, 1.1)


def a_filter_flask(m):
    S(0.8, m, 0, 0.8, 0, (1, 0.9, 1))
    C(0.26, 0.28, 0.7, m, 0, 1.35)
    C(0.08, 0.08, 0.7, m, 0.35, 1.55, 0, rz=math.pi / 2)


def a_rbf(m):
    S(0.85, m, 0, 0.85, 0)
    C(0.26, 0.28, 0.7, m, 0, 1.5)


def a_fbf(m):
    C(0.8, 0.8, 1.05, m, 0, 0)
    C(0.26, 0.28, 0.7, m, 0, 1.05)


def a_dist_flask(m):
    a_rbf(m)
    C(0.09, 0.09, 0.8, m, 0.3, 0.1, 0, rz=2.4)


def a_two_neck(m):
    S(0.85, m, 0, 0.85, 0)
    C(0.24, 0.24, 0.8, m, -0.3, 1.3, 0, rz=0.25)
    C(0.24, 0.24, 0.8, m, 0.3, 1.3, 0, rz=-0.25)


def a_three_neck(m):
    S(0.85, m, 0, 0.85, 0)
    C(0.24, 0.24, 0.8, m, 0, 1.3)
    C(0.22, 0.22, 0.7, m, -0.45, 1.3, 0, rz=0.35)
    C(0.22, 0.22, 0.7, m, 0.45, 1.3, 0, rz=-0.35)


def a_evap_dish(m):
    L([[0, 0.05], [0.85, 0.05], [0.88, 0.35], [0.6, 0.45], [0.2, 0.42]], m)


def a_watch_glass(m):
    L([[0, 0.05], [0.85, 0.05], [0.8, 0.22], [0.4, 0.3], [0.05, 0.28]], m)


def a_crucible(m):
    C(0.55, 0.38, 0.7, m, 0, 0)
    C(0.5, 0.42, 0.16, m, 0, 0.7)


def a_mortar(m):
    L([[0, 0.05], [0.7, 0.05], [0.72, 0.35], [0.55, 0.42], [0.3, 0.38]], m)
    C(0.13, 0.1, 1.1, m, 0.55, 0.2, 0, rz=-0.5)
    S(0.14, m, 0.8, 0.7, 0, (1, 1.2, 1))


def a_cylinder(m):
    C(0.55, 0.55, 0.12, m, 0, 0)
    C(0.35, 0.35, 2.5, m, 0, 0.12)
    T(0.35, 0.03, m, 0, 2.62)
    for i in range(1, 6):
        C(0.355, 0.355, 0.02, 'dark', 0, 0.4 + i * 0.38)


def a_vol_flask(m):
    L([[0, 0.05], [0.7, 0.05], [0.78, 0.6], [0.4, 1.0], [0.15, 1.15], [0.15, 1.9]], m)
    T(0.15, 0.02, 'dark', 0, 1.55)


def a_wide_bottle(m):
    C(0.7, 0.7, 1.3, m, 0, 0)
    C(0.45, 0.5, 0.3, m, 0, 1.3)
    C(0.42, 0.42, 0.25, 'stopper', 0, 1.55)


def a_narrow_bottle(m):
    C(0.6, 0.62, 1.6, m, 0, 0)
    C(0.18, 0.22, 0.4, m, 0, 1.6)
    C(0.18, 0.18, 0.25, 'stopper', 0, 2.0)


def a_dropper(m):
    C(0.08, 0.05, 1.5, m, 0, 0.2)
    S(0.22, 'rubber', 0, 1.85, 0, (1, 1.25, 1))


def a_drop_bottle(m):
    C(0.45, 0.45, 1.0, m, 0, 0)
    C(0.3, 0.32, 0.25, 'stopper', 0, 1.0)
    C(0.07, 0.07, 0.7, m, 0, 1.1)
    S(0.18, 'rubber', 0, 1.9, 0, (1, 1.2, 1))


def a_thermometer(m):
    C(0.07, 0.07, 2.2, m, 0, 0.2)
    S(0.18, m, 0, 0.18, 0)
    C(0.04, 0.04, 1.8, 'liquidRed', 0, 0.3)


def a_dry_tube(m):
    C(0.09, 0.09, 0.6, m, -0.85, 0.6)
    C(0.09, 0.09, 0.6, m, 0.85, 0.6)
    S(0.34, m, 0, 0.6, 0)


def a_u_tube(m):
    TU([[-0.4, 1.6, 0], [-0.4, 0.25, 0], [0, 0.05, 0], [0.4, 0.25, 0], [0.4, 1.6, 0]], 0.1, m)


def a_bulb_bubble(m):
    C(0.08, 0.08, 0.7, m, 0.35, 0.6, 0, rz=math.pi / 2)
    S(0.3, m, 0.75, 0.6, 0)
    for i in range(5):
        S(0.04, 'dark', 0.75 + math.cos(i * 1.26) * 0.26, 0.6 + math.sin(i * 1.26) * 0.22, 0.08)


def a_pipette(m):
    C(0.09, 0.09, 1.0, m, 0, 0)
    S(0.26, m, 0, 1.1, 0)
    C(0.09, 0.09, 1.0, m, 0, 1.1)


def a_acid_burette(m):
    C(0.16, 0.16, 2.6, m, 0, 0.3)
    B(0.4, 0.14, 0.2, m, 0, 0.25)
    C(0.1, 0.05, 0.35, m, 0, 0)


def a_base_burette(m):
    C(0.16, 0.16, 2.2, m, 0, 0.55)
    C(0.11, 0.11, 0.4, 'rubber', 0, 0.15)
    S(0.1, 'rubber', 0, 0.35, 0)
    C(0.09, 0.04, 0.3, m, 0, 0)


def a_kipp(m):
    S(0.7, m, 0, 0.7, 0)
    S(0.85, m, 0, 1.7, 0)
    S(0.5, m, 0, 2.5, 0)
    C(0.12, 0.12, 0.9, m, 0, 2.5)
    C(0.09, 0.09, 0.7, m, 0.5, 1.6, 0, rz=math.pi / 2)


def a_desiccator(m):
    C(0.85, 0.85, 0.8, m, 0, 0)
    S(0.85, m, 0, 0.8, 0, (1, 0.7, 1))
    S(0.12, m, 0, 1.45, 0)


def a_funnel(m):
    C(0.75, 0.15, 0.8, m, 0, 0.7)
    C(0.15, 0.15, 0.7, m, 0, 0)


def a_long_funnel(m):
    C(0.75, 0.15, 0.8, m, 0, 1.4)
    C(0.15, 0.15, 1.4, m, 0, 0)


def a_pear_sep(m):
    L([[0, 0.05], [0.5, 0.05], [0.6, 0.6], [0.35, 1.0], [0.16, 1.15]], m)
    C(0.16, 0.16, 0.35, 'stopper', 0, 1.15)
    B(0.34, 0.12, 0.18, m, 0, 0.05)
    C(0.12, 0.08, 0.45, m, 0, -0.4)


def a_ball_sep(m):
    S(0.6, m, 0, 0.7, 0)
    C(0.16, 0.18, 0.3, 'stopper', 0, 1.2)
    B(0.34, 0.12, 0.18, m, 0, 0.05)
    C(0.12, 0.08, 0.5, m, 0, -0.45)


def a_equal_funnel(m):
    C(0.5, 0.5, 1.5, m, 0, 0.4)
    C(0.16, 0.18, 0.3, 'stopper', 0, 1.9)
    C(0.06, 0.06, 1.5, m, 0.55, 0.4)
    B(0.34, 0.12, 0.18, m, 0, 0.1)
    C(0.12, 0.08, 0.4, m, 0, -0.3)


def a_buechner(m):
    C(0.7, 0.7, 0.55, m, 0, 0.35)
    C(0.18, 0.18, 0.5, m, 0, 0)
    for i in range(6):
        S(0.04, 'dark', math.cos(i * 1.05) * 0.4, 0.9, math.sin(i * 1.05) * 0.4)


def a_jacket_funnel(m):
    C(0.85, 0.18, 0.9, m, 0, 0.6)
    C(0.55, 0.12, 0.9, m, 0, 0.6)
    C(0.15, 0.15, 0.6, m, 0, 0)


def a_air_cond(m):
    C(0.22, 0.22, 2.6, m, 0, 0)


def a_straight_cond(m):
    C(0.3, 0.3, 2.4, m, 0, 0.2)
    C(0.13, 0.13, 2.8, m, 0, 0)
    C(0.09, 0.09, 0.5, m, 0.3, 0.6, 0, rz=math.pi / 2)
    C(0.09, 0.09, 0.5, m, 0.3, 1.7, 0, rz=math.pi / 2)


def a_bulb_cond(m):
    C(0.32, 0.32, 2.4, m, 0, 0.2)
    for i in range(4):
        S(0.2, m, 0, 0.55 + i * 0.55, 0)


def a_coil_cond(m):
    C(0.32, 0.32, 2.4, m, 0, 0.2)
    pts = []
    for i in range(25):
        a = (i / 24) * math.pi * 4
        pts.append([math.cos(a) * 0.16, 0.3 + (i / 24) * 2.0, math.sin(a) * 0.16])
    TU(pts, 0.05, m)


def a_adapter(m):
    TU([[0, 0.9, 0], [0.5, 0.7, 0], [0.85, 0.3, 0], [1.0, 0.1, 0]], 0.1, m)
    C(0.16, 0.1, 0.25, m, 0, 0.78)


def a_tube_clamp(m):
    B(0.12, 1.1, 0.18, m, -0.15, 0.1, 0, rz=0.35)
    B(0.12, 1.1, 0.18, m, 0.15, 0.1, 0, rz=-0.35)
    B(0.4, 0.14, 0.2, m, 0, 0.5)


def a_tube_rack(m):
    B(2.4, 0.18, 0.9, m, 0, 0)
    B(2.4, 0.16, 0.9, m, 0, 1.1)
    C(0.07, 0.07, 1.1, m, -1.05, 0.18)
    C(0.07, 0.07, 1.1, m, 1.05, 0.18)
    for i in range(-2, 3):
        C(0.1, 0.1, 0.04, 'dark', i * 0.4, 1.24)


def a_iron_stand(m):
    B(1.8, 0.18, 1.0, m, 0, 0)
    C(0.07, 0.07, 2.6, m, -0.7, 0.18)
    B(0.8, 0.1, 0.12, m, -0.3, 1.6)


def a_hard_tube(m):
    C(0.22, 0.22, 2.8, m, 0, 0.4)


def a_clay_triangle(m):
    for x, z, ry in ((0, -0.5, 0), (0.43, 0.25, math.pi / 3), (-0.43, 0.25, -math.pi / 3)):
        B(0.18, 0.16, 0.9, 'clay', x, 0.1, z, ry=ry)


def a_tripod(m):
    T(0.7, 0.06, m, 0, 0.9)
    for i in range(3):
        a = (i / 3) * math.pi * 2
        C(0.06, 0.05, 0.9, m, math.cos(a) * 0.6, 0, math.sin(a) * 0.6, rz=math.cos(a) * 0.35)


def a_crucible_tongs(m):
    B(0.1, 1.3, 0.14, m, -0.12, 0.1, 0, rz=0.28)
    B(0.1, 1.3, 0.14, m, 0.12, 0.1, 0, rz=-0.28)
    S(0.12, m, 0, 0.8, 0)


APPS = [
    ('alcohol-lamp', a_lamp, 'glass'), ('blast-lamp', a_blowtorch, 'brass'),
    ('test-tube', a_tube, 'glass'), ('side-arm-tube', a_side_tube, 'glass'),
    ('beaker', a_beaker, 'glass'), ('erlenmeyer', a_erlenmeyer, 'glass'),
    ('filter-flask', a_filter_flask, 'glass'), ('rbf', a_rbf, 'glass'),
    ('fbf', a_fbf, 'glass'), ('dist-flask', a_dist_flask, 'glass'),
    ('two-neck', a_two_neck, 'glass'), ('three-neck', a_three_neck, 'glass'),
    ('evap-dish', a_evap_dish, 'porcelain'), ('watch-glass', a_watch_glass, 'glass'),
    ('crucible', a_crucible, 'porcelain'), ('mortar', a_mortar, 'porcelain'),
    ('cylinder', a_cylinder, 'glass'), ('vol-flask', a_vol_flask, 'glass'),
    ('wide-bottle', a_wide_bottle, 'glass'), ('narrow-bottle', a_narrow_bottle, 'glass'),
    ('dropper', a_dropper, 'glass'), ('drop-bottle', a_drop_bottle, 'glass'),
    ('thermometer', a_thermometer, 'glass'), ('dry-tube', a_dry_tube, 'glass'),
    ('u-tube', a_u_tube, 'glass'), ('bulb-bubble', a_bulb_bubble, 'glass'),
    ('pipette', a_pipette, 'glass'), ('acid-burette', a_acid_burette, 'glass'),
    ('base-burette', a_base_burette, 'glass'), ('kipp', a_kipp, 'glass'),
    ('desiccator', a_desiccator, 'glass'), ('funnel', a_funnel, 'glass'),
    ('long-funnel', a_long_funnel, 'glass'), ('pear-sep', a_pear_sep, 'glass'),
    ('ball-sep', a_ball_sep, 'glass'), ('equal-funnel', a_equal_funnel, 'glass'),
    ('buechner', a_buechner, 'porcelain'), ('jacket-funnel', a_jacket_funnel, 'glass'),
    ('air-cond', a_air_cond, 'glass'), ('straight-cond', a_straight_cond, 'glass'),
    ('bulb-cond', a_bulb_cond, 'glass'), ('coil-cond', a_coil_cond, 'glass'),
    ('adapter', a_adapter, 'glass'), ('tube-clamp', a_tube_clamp, 'wood'),
    ('tube-rack', a_tube_rack, 'wood'), ('iron-stand', a_iron_stand, 'iron'),
    ('hard-tube', a_hard_tube, 'glass'), ('clay-triangle', a_clay_triangle, 'clay'),
    ('tripod', a_tripod, 'iron'), ('crucible-tongs', a_crucible_tongs, 'iron'),
]

# 材质键 -> 材质表
MAT_OF = {
    'glass': 'glass', 'porcelain': 'porcelain', 'iron': 'iron', 'brass': 'brass',
    'rubber': 'rubber', 'wood': 'wood', 'clay': 'clay', 'stopper': 'stopper',
    'liquidRed': 'liquidRed', 'dark': 'dark',
}


# ---------------------------------------------------------------- 流程


def wipe():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.images):
        for b in list(block):
            if b.users == 0:
                block.remove(b)


def finalize(name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in PARTS:
        o.select_set(True)
    bpy.context.view_layer.objects.active = PARTS[0]
    bpy.ops.object.join()
    ob = bpy.context.active_object
    ob.name = 'SM_' + name
    ob.data.name = 'SM_' + name
    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # 底面归零 + 水平居中 + 统一缩放
    xs = [v.co.x for v in ob.data.vertices]
    ys = [v.co.y for v in ob.data.vertices]
    zs = [v.co.z for v in ob.data.vertices]
    ob.data.transform(Matrix.Translation((-(min(xs) + max(xs)) / 2, -(min(ys) + max(ys)) / 2, -min(zs))))
    ob.scale = (SCALE, SCALE, SCALE)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)

    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.02)
    bpy.ops.object.mode_set(mode='OBJECT')
    try:
        bpy.ops.object.shade_auto_smooth(angle=math.radians(46))
    except Exception:
        bpy.ops.object.shade_smooth()
    return ob


def export(path):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials='EXPORT',
        export_image_format='AUTO',
    )


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    wipe()
    build_materials(build_textures())

    total = 0
    for name, fn, mat in APPS:
        PARTS.clear()
        fn(MATS[mat])
        finalize(name)
        out = os.path.join(OUT_DIR, name + '.glb')
        export(out)
        total += os.path.getsize(out)
        print('[LAB] %-16s %6.1f KB' % (name, os.path.getsize(out) / 1024.0))
        bpy.ops.object.select_all(action='SELECT')
        bpy.ops.object.delete(use_global=False)

    print('[LAB] done, %d files, %.2f MB -> %s' % (len(APPS), total / 1048576.0, OUT_DIR))


main()





