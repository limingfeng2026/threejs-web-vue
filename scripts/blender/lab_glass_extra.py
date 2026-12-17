# -*- coding: utf-8 -*-
"""剩余玻璃器材高模批次：复用 lab_glass_hd 的车削、材质和导出流程。"""
import bpy
import math
import os
import sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import lab_glass_hd as H

OUT_DIR = H.OUT_DIR
PREVIEW_DIR = H.PREVIEW_DIR


def rod(name, p1, p2, radius, mat, radius2=None, seg=40):
    a, b = Vector(p1), Vector(p2)
    d = b - a
    if radius2 is None:
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=seg, radius=radius, depth=d.length, location=(a + b) / 2,
        )
    else:
        bpy.ops.mesh.primitive_cone_add(
            vertices=seg, radius1=radius, radius2=radius2,
            depth=d.length, location=(a + b) / 2,
        )
    ob = bpy.context.object
    ob.name = name
    ob.rotation_mode = 'QUATERNION'
    ob.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    ob.data.materials.append(mat)
    for poly in ob.data.polygons:
        poly.use_smooth = True
    bevel = ob.modifiers.new('edge', 'BEVEL')
    bevel.width = min(0.0007, radius * 0.12)
    bevel.segments = 2
    return ob


def sphere(name, loc, scale, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=48, ring_count=24, radius=1.0, location=loc,
    )
    ob = bpy.context.object
    ob.name = name
    ob.scale = scale
    ob.data.materials.append(mat)
    for poly in ob.data.polygons:
        poly.use_smooth = True
    return ob


def neck(name, p1, p2, radius, mat):
    a, b = Vector(p1), Vector(p2)
    direction = (b - a).normalized()
    tube = rod(name, a, b, radius, mat)
    lip = rod(
        name + '_lip',
        b - direction * 0.004,
        b + direction * 0.0025,
        radius * 1.18,
        mat,
    )
    return [tube, lip]


def cone_flask_outer(r, h, neck_r, body_z, shoulder_z):
    p = [
        (0.0, 0.0), (r - 0.005, 0.0), (r - 0.0014, 0.001), (r, 0.0036),
        (r * 0.93, 0.02), (r * 0.62, body_z * 0.72), (r * 0.40, body_z),
    ]
    for k in range(1, 10):
        u = k / 9
        z = body_z + (shoulder_z - body_z) * u
        rr = r * 0.40 * (1 - H._ease(u)) + neck_r * H._ease(u)
        p.append((rr, z))
    p.append((neck_r, h - 0.004))
    return p


def ball_outer(r, center_z, neck_r, top_z):
    end = math.acos(neck_r / r)
    p = [(0.0, center_z - r)]
    for k in range(1, 25):
        a = -math.pi / 2 + (end + math.pi / 2) * k / 24
        p.append((r * math.cos(a), center_z + r * math.sin(a)))
    z0 = p[-1][1]
    p += [(neck_r, z0 + 0.012), (neck_r, top_z)]
    return p


def stopcock(z, mat_glass, mat_ptfe, width=0.030):
    plug = rod('stopcock_plug', (-width / 2, 0, z), (width / 2, 0, z), 0.0042, mat_ptfe)
    barrel = rod('stopcock_barrel', (-0.009, 0, z), (0.009, 0, z), 0.006, mat_glass)
    handle = rod('stopcock_handle', (width / 2 + 0.002, -0.010, z),
                 (width / 2 + 0.002, 0.010, z), 0.0022, mat_ptfe, seg=20)
    return [barrel, plug, handle]


def build_filter_flask(g):
    outer = cone_flask_outer(0.047, 0.195, 0.016, 0.112, 0.153)
    body = H.lathe('SM_filter_flask', H.shell(outer, 0.0019, 0.0034), g)
    arm = neck('side_arm', (0.013, 0, 0.145), (0.064, 0, 0.169), 0.0048, g)
    return [body] + arm


def build_fbf(g):
    outer = [
        (0.0, 0.0), (0.029, 0.0), (0.038, 0.004), (0.043, 0.018),
        (0.044, 0.043), (0.039, 0.068), (0.029, 0.088), (0.017, 0.101),
        (0.013, 0.111), (0.013, 0.166),
    ]
    return H.lathe('SM_fbf', H.shell(outer, 0.0018, 0.0032), g)


def build_dist_flask(g):
    outer = ball_outer(0.041, 0.043, 0.012, 0.158)
    body = H.lathe('SM_dist_flask', H.shell(outer, 0.0018, 0.003), g)
    arm = neck('side_arm', (0.011, 0, 0.132), (0.058, 0, 0.151), 0.0044, g)
    return [body] + arm


def build_two_neck(g):
    outer = ball_outer(0.043, 0.045, 0.012, 0.142)
    body = H.lathe('SM_two_neck', H.shell(outer, 0.0018, 0.003), g)
    side = neck('side_neck', (0.029, 0, 0.073), (0.052, 0, 0.112), 0.010, g)
    return [body] + side


def build_three_neck(g):
    outer = ball_outer(0.043, 0.045, 0.011, 0.132)
    body = H.lathe('SM_three_neck', H.shell(outer, 0.0018, 0.003), g)
    left = neck('left_neck', (-0.029, 0, 0.073), (-0.052, 0, 0.110), 0.0095, g)
    right = neck('right_neck', (0.029, 0, 0.073), (0.052, 0, 0.110), 0.0095, g)
    return [body] + left + right


def funnel_profile(stem_h, cone_r, cone_h):
    top_z = stem_h + cone_h
    p = [(0.0058, 0.0), (0.0058, stem_h), (cone_r, top_z)]
    p += H.lip_arc(cone_r, top_z, 0.0012, 0.001)
    p += [(0.0042, stem_h + 0.003), (0.0042, 0.002), (0.0058, 0.0)]
    return p


def build_funnel(g):
    return H.lathe('SM_funnel', funnel_profile(0.068, 0.047, 0.062), g, seg=80)


def build_long_funnel(g):
    return H.lathe('SM_long_funnel', funnel_profile(0.185, 0.034, 0.052), g, seg=80)


def sep_body(g, name, keys, top_z):
    outer = [(0.0, keys[0][0])]
    outer += H.smooth_keys(keys, 7)
    body = H.lathe(name, H.shell(outer, 0.0018, 0.003), g)
    stem = H.add_cyl('stem', 0.0034, 0.026, 0.013, g, seg=32)
    ptfe = H.make_solid('MAT_ptfe', (0.86, 0.88, 0.88), 0.42, 0.0)
    parts = [body, stem] + stopcock(0.024, g, ptfe)
    stopper = H.add_cyl('stopper', 0.010, 0.016, top_z + 0.006, g, radius_top=0.0115)
    parts.append(stopper)
    return parts


def build_pear_sep(g):
    keys = [
        (0.018, 0.020), (0.026, 0.029), (0.050, 0.036), (0.082, 0.035),
        (0.112, 0.027), (0.130, 0.016), (0.142, 0.011), (0.158, 0.011),
    ]
    return sep_body(g, 'SM_pear_sep', keys, 0.158)


def build_ball_sep(g):
    outer = ball_outer(0.037, 0.073, 0.010, 0.145)
    body = H.lathe('SM_ball_sep', H.shell(outer, 0.0018, 0.003), g)
    stem = H.add_cyl('stem', 0.0034, 0.026, 0.013, g, seg=32)
    ptfe = H.make_solid('MAT_ptfe', (0.86, 0.88, 0.88), 0.42, 0.0)
    stopper = H.add_cyl('stopper', 0.010, 0.016, 0.153, g, radius_top=0.0115)
    return [body, stem] + stopcock(0.024, g, ptfe) + [stopper]


def build_drop_bottle(g):
    outer = H.straight_outer(0.022, 0.052, 0.064, 0.009, 0.075)
    body = H.lathe('SM_drop_bottle', H.shell(outer, 0.0016, 0.003), g, seg=72)
    rubber = H.make_solid('MAT_dropper_rubber', (0.12, 0.13, 0.15), 0.78, 0.0)
    collar = H.add_cyl('dropper_collar', 0.0105, 0.012, 0.081, rubber, seg=40)
    bulb = sphere('dropper_bulb', (0, 0, 0.098), (0.0105, 0.0105, 0.016), rubber)
    return [body, collar, bulb]


def build_dropper(g):
    profile = [
        (0.0, 0.0), (0.0012, 0.0), (0.0027, 0.010), (0.0032, 0.074),
        (0.0032, 0.088), (0.0, 0.088),
    ]
    tube = H.lathe('SM_dropper', profile, g, seg=40)
    rubber = H.make_solid('MAT_dropper_rubber', (0.13, 0.14, 0.16), 0.8, 0.0)
    bulb = sphere('rubber_bulb', (0, 0, 0.101), (0.0085, 0.0085, 0.014), rubber)
    return [tube, bulb]


def build_hard_tube(g):
    r, ri, h = 0.006, 0.0046, 0.235
    profile = [(r, 0), (r, h), (ri, h), (ri, 0), (r, 0)]
    return H.lathe('SM_hard_tube', profile, g, seg=48)


def build_u_tube(g):
    return H.add_wick_curve('SM_u_tube', [
        (-0.034, 0, 0.125), (-0.034, 0, 0.045), (-0.026, 0, 0.014),
        (0.0, 0, 0.009), (0.026, 0, 0.014), (0.034, 0, 0.045),
        (0.034, 0, 0.125),
    ], 0.0042, g)


def build_adapter(g):
    return H.add_wick_curve('SM_adapter', [
        (0.0, 0, 0.125), (0.0, 0, 0.060), (0.012, 0, 0.034),
        (0.038, 0, 0.018), (0.060, 0, 0.012),
    ], 0.0052, g)


def annular_tube(name, radius, inner_radius, z0, z1, mat, seg=56):
    profile = [
        (radius, z0), (radius, z1), (inner_radius, z1),
        (inner_radius, z0), (radius, z0),
    ]
    return H.lathe(name, profile, mat, seg=seg)


def build_side_arm_tube(g):
    body = H.build_test_tube(g)
    arm = neck('side_arm', (0.006, 0, 0.112), (0.038, 0, 0.132), 0.0032, g)
    return [body] + arm


def build_watch_glass(g):
    profile = [
        (0.0, 0.006), (0.014, 0.0045), (0.028, 0.008), (0.039, 0.013),
        (0.041, 0.016), (0.039, 0.0175), (0.028, 0.011),
        (0.014, 0.0075), (0.0, 0.009),
    ]
    return H.lathe('SM_watch_glass', profile, g, seg=80)


def build_thermometer(g):
    stem = annular_tube('SM_thermometer', 0.0023, 0.0015, 0.006, 0.275, g, 32)
    silver = H.make_solid('MAT_thermo_silver', (0.72, 0.75, 0.78), 0.24, 0.65)
    red = H.make_solid('MAT_thermo_red', (0.72, 0.05, 0.04), 0.35, 0.0)
    capillary = H.add_cyl('capillary', 0.00055, 0.19, 0.145, red, seg=16)
    bulb_outer = sphere('bulb_glass', (0, 0, 0.006), (0.0032, 0.0032, 0.005), g)
    bulb_red = sphere('bulb_red', (0, 0, 0.0055), (0.0021, 0.0021, 0.0034), red)
    return [stem, capillary, bulb_outer, bulb_red]


def build_dry_tube(g):
    profile = [
        (0.0, 0.0), (0.004, 0.0), (0.004, 0.034), (0.011, 0.050),
        (0.014, 0.073), (0.011, 0.098), (0.004, 0.114),
        (0.004, 0.150), (0.0, 0.150),
    ]
    return H.lathe('SM_dry_tube', profile, g, seg=56)


def build_bulb_bubble(g):
    tube = annular_tube('SM_bulb_bubble', 0.0036, 0.0026, 0.0, 0.145, g, 32)
    bulbs = [sphere('bubble_%d' % i, (0, 0, z), (0.009, 0.009, 0.011), g)
             for i, z in enumerate((0.045, 0.073, 0.101))]
    return [tube] + bulbs


def build_pipette(g):
    profile = [
        (0.0, 0.0), (0.0008, 0.0), (0.0027, 0.018), (0.0032, 0.083),
        (0.0075, 0.103), (0.009, 0.120), (0.0075, 0.137),
        (0.0032, 0.155), (0.0032, 0.285), (0.0, 0.285),
    ]
    return H.lathe('SM_pipette', profile, g, seg=48)


def burette_parts(g, base=False):
    tube = annular_tube('burette_tube', 0.0056, 0.0044, 0.052, 0.700, g, 48)
    tip = rod('tip', (0, 0, 0.004), (0, 0, 0.045), 0.0011, g, 0.0038, 32)
    parts = [tube, tip]
    if base:
        rubber = H.make_solid('MAT_rubber_tube', (0.10, 0.11, 0.12), 0.82, 0.0)
        connector = H.add_cyl('rubber_connector', 0.0052, 0.034, 0.047, rubber, seg=32)
        bead_mat = H.make_solid('MAT_glass_bead', (0.35, 0.20, 0.16), 0.25, 0.0)
        bead = sphere('pinch_bead', (0, 0, 0.047), (0.0032, 0.0032, 0.004), bead_mat)
        parts += [connector, bead]
    else:
        ptfe = H.make_solid('MAT_ptfe', (0.84, 0.87, 0.90), 0.38, 0.0)
        parts += stopcock(0.047, g, ptfe, width=0.034)
    return parts


def build_acid_burette(g):
    return burette_parts(g, False)


def build_base_burette(g):
    return burette_parts(g, True)


def build_kipp(g):
    bottom = sphere('bottom_chamber', (0, 0, 0.052), (0.058, 0.058, 0.046), g)
    middle = sphere('middle_chamber', (0, 0, 0.145), (0.050, 0.050, 0.055), g)
    top = sphere('top_chamber', (0, 0, 0.235), (0.034, 0.034, 0.040), g)
    center_neck = H.add_cyl('center_neck', 0.012, 0.075, 0.285, g, seg=40)
    funnel_tube = H.add_cyl('inner_funnel_tube', 0.006, 0.170, 0.145, g, seg=32)
    outlet = neck('gas_outlet', (0.043, 0, 0.158), (0.082, 0, 0.178), 0.005, g)
    base = H.add_cyl('glass_base', 0.052, 0.010, 0.005, g, seg=64)
    return [bottom, middle, top, center_neck, funnel_tube, base] + outlet


def build_desiccator(g):
    outer = H.straight_outer(0.071, 0.105, 0.126, 0.064, 0.136)
    body = H.lathe('SM_desiccator', H.shell(outer, 0.0022, 0.004), g, seg=80)
    lid_profile = [
        (0.0, 0.136), (0.064, 0.136), (0.073, 0.142), (0.070, 0.151),
        (0.052, 0.162), (0.020, 0.170), (0.0, 0.171),
    ]
    lid = H.lathe('lid', lid_profile, g, seg=80)
    knob = sphere('lid_knob', (0, 0, 0.178), (0.012, 0.012, 0.010), g)
    porcelain = H.make_solid('MAT_porcelain_plate', (0.91, 0.91, 0.88), 0.26, 0.0)
    plate = H.add_cyl('porcelain_plate', 0.055, 0.006, 0.052, porcelain, seg=72)
    return [body, lid, knob, plate]


def jacket_nozzles(g, z1, z2, r):
    low = neck('water_in', (r * 0.8, 0, z1), (r + 0.030, 0, z1 - 0.014), 0.0038, g)
    high = neck('water_out', (-r * 0.8, 0, z2), (-r - 0.030, 0, z2 + 0.014), 0.0038, g)
    return low + high


def build_jacket_funnel(g):
    inner = H.lathe('inner_funnel', funnel_profile(0.075, 0.040, 0.058), g, seg=72)
    jacket_outer = [
        (0.014, 0.030), (0.020, 0.045), (0.034, 0.075), (0.043, 0.108),
    ]
    jacket = H.lathe('jacket', H.shell(jacket_outer, 0.0016, 0.002), g, seg=72)
    return [inner, jacket] + jacket_nozzles(g, 0.045, 0.100, 0.030)


def build_air_cond(g):
    return annular_tube('SM_air_cond', 0.0075, 0.0060, 0.0, 0.350, g, 48)


def build_straight_cond(g):
    inner = annular_tube('inner_tube', 0.0046, 0.0034, 0.0, 0.380, g, 40)
    jacket = annular_tube('outer_jacket', 0.014, 0.0124, 0.070, 0.310, g, 64)
    return [inner, jacket] + jacket_nozzles(g, 0.105, 0.275, 0.014)


def build_bulb_cond(g):
    inner_profile = [
        (0.0038, 0.0), (0.0038, 0.045),
    ]
    for i in range(5):
        z = 0.060 + i * 0.045
        inner_profile += [(0.004, z - 0.014), (0.011, z), (0.004, z + 0.014)]
    inner_profile += [(0.0038, 0.300), (0.0038, 0.360)]
    inner = H.lathe('bulb_inner', inner_profile, g, seg=48)
    jacket = annular_tube('outer_jacket', 0.015, 0.0134, 0.060, 0.315, g, 64)
    return [inner, jacket] + jacket_nozzles(g, 0.095, 0.280, 0.015)


def build_coil_cond(g):
    inner = annular_tube('straight_inner', 0.0042, 0.0030, 0.0, 0.370, g, 40)
    jacket = annular_tube('outer_jacket', 0.016, 0.0144, 0.060, 0.315, g, 64)
    points = []
    turns = 8
    for i in range(turns * 10 + 1):
        u = i / (turns * 10)
        a = u * turns * math.pi * 2
        points.append((0.008 * math.cos(a), 0.008 * math.sin(a), 0.075 + u * 0.225))
    coil = H.add_wick_curve('coil', points, 0.0018, g)
    return [inner, jacket, coil] + jacket_nozzles(g, 0.095, 0.280, 0.016)


def build_equal_funnel(g):
    outer = [
        (0.0, 0.036), (0.011, 0.036), (0.019, 0.045), (0.021, 0.060),
        (0.021, 0.142), (0.016, 0.154), (0.010, 0.162), (0.010, 0.182),
    ]
    body = H.lathe('SM_equal_funnel', H.shell(outer, 0.0016, 0.0026), g, seg=72)
    stem = H.add_cyl('stem', 0.0030, 0.034, 0.017, g, seg=32)
    arm = H.add_wick_curve('equal_pressure_arm', [
        (0.012, 0, 0.047), (0.031, 0, 0.058), (0.033, 0, 0.145),
        (0.024, 0, 0.164), (0.010, 0, 0.170),
    ], 0.0028, g)
    ptfe = H.make_solid('MAT_ptfe', (0.84, 0.87, 0.90), 0.38, 0.0)
    stopper = H.add_cyl('stopper', 0.009, 0.014, 0.188, g, radius_top=0.0105)
    return [body, stem, arm, stopper] + stopcock(0.034, g, ptfe, width=0.026)


BUILDERS = {
    'filter-flask': build_filter_flask,
    'fbf': build_fbf,
    'dist-flask': build_dist_flask,
    'two-neck': build_two_neck,
    'three-neck': build_three_neck,
    'funnel': build_funnel,
    'long-funnel': build_long_funnel,
    'pear-sep': build_pear_sep,
    'ball-sep': build_ball_sep,
    'drop-bottle': build_drop_bottle,
    'dropper': build_dropper,
    'hard-tube': build_hard_tube,
    'u-tube': build_u_tube,
    'adapter': build_adapter,
    'side-arm-tube': build_side_arm_tube,
    'watch-glass': build_watch_glass,
    'thermometer': build_thermometer,
    'dry-tube': build_dry_tube,
    'bulb-bubble': build_bulb_bubble,
    'pipette': build_pipette,
    'acid-burette': build_acid_burette,
    'base-burette': build_base_burette,
    'kipp': build_kipp,
    'desiccator': build_desiccator,
    'jacket-funnel': build_jacket_funnel,
    'air-cond': build_air_cond,
    'straight-cond': build_straight_cond,
    'bulb-cond': build_bulb_cond,
    'coil-cond': build_coil_cond,
    'equal-funnel': build_equal_funnel,
}


def main():
    do_render = '--render' in sys.argv
    only = None
    for arg in sys.argv:
        if arg.startswith('--only='):
            only = arg.split('=', 1)[1].split(',')
    os.makedirs(OUT_DIR, exist_ok=True)
    items = list(BUILDERS.items())
    if only:
        items = [(n, f) for n, f in items if n in only]
    for name, fn in items:
        H.reset_scene()
        glass = H.make_glass()
        obs = fn(glass)
        if not isinstance(obs, (list, tuple)):
            obs = [obs]
        for ob in obs:
            bpy.context.view_layer.objects.active = ob
            ob.select_set(True)
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        out = os.path.join(OUT_DIR, name + '.glb')
        H.export_glb(obs, out)
        max_z = max(o.dimensions.z for o in obs)
        max_x = max(o.dimensions.x for o in obs)
        print('[GLASS+] %-16s %6.1f KB  h=%.4f w=%.4f' % (
            name, os.path.getsize(out) / 1024.0, max_z, max_x))
        if do_render:
            H.render_preview(obs, os.path.join(PREVIEW_DIR, name + '.png'))
    print('[GLASS+] done ->', OUT_DIR)


if __name__ == '__main__':
    main()
