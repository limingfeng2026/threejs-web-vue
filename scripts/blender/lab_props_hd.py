# -*- coding: utf-8 -*-
"""金属/木质支撑工具高模：试管架、试管夹、铁架台、三脚架、坩埚钳。"""
import bpy
import math
import os
import sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import lab_glass_hd as H

OUT_DIR = H.OUT_DIR


def material(name, color, roughness, metallic=0.0):
    return H.make_solid(name, color, roughness, metallic)


def box(name, loc, dims, mat, bevel=0.002, rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    ob = bpy.context.object
    ob.name = name
    ob.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if rot:
        ob.rotation_euler = rot
    ob.data.materials.append(mat)
    if bevel > 0:
        mod = ob.modifiers.new('rounded_edges', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
    return ob


def rod(name, p1, p2, radius, mat, radius2=None, seg=32):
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
    bevel.width = min(radius * 0.12, 0.0008)
    bevel.segments = 2
    return ob


def ring(name, major, minor, z, mat):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major, minor_radius=minor, major_segments=64,
        minor_segments=12, location=(0, 0, z),
    )
    ob = bpy.context.object
    ob.name = name
    ob.data.materials.append(mat)
    for poly in ob.data.polygons:
        poly.use_smooth = True
    return ob


def build_tube_rack(_g):
    wood = material('MAT_rack_wood', (0.48, 0.27, 0.12), 0.42, 0.0)
    dark = material('MAT_hole_shadow', (0.055, 0.035, 0.022), 0.8, 0.0)
    parts = [
        box('base', (0, 0, 0.008), (0.210, 0.074, 0.016), wood, 0.003),
        box('top_plate', (0, 0, 0.078), (0.210, 0.064, 0.012), wood, 0.0025),
        box('left_side', (-0.098, 0, 0.043), (0.014, 0.064, 0.070), wood, 0.002),
        box('right_side', (0.098, 0, 0.043), (0.014, 0.064, 0.070), wood, 0.002),
    ]
    for i in range(6):
        x = -0.075 + i * 0.030
        parts.append(H.add_cyl('hole_%d' % i, 0.0105, 0.002, 0.085, dark, seg=32))
        parts[-1].location.x = x
        parts.append(H.add_cyl('peg_%d' % i, 0.0032, 0.020, 0.026, wood, seg=20))
        parts[-1].location.x = x
    return parts


def build_tube_clamp(_g):
    wood = material('MAT_clamp_wood', (0.56, 0.34, 0.16), 0.46, 0.0)
    brass = material('MAT_brass', (0.72, 0.49, 0.20), 0.24, 0.95)
    left = box('left_arm', (-0.008, 0, 0.078), (0.013, 0.016, 0.150), wood, 0.004,
               rot=(0, -0.13, 0))
    right = box('right_arm', (0.008, 0, 0.078), (0.013, 0.016, 0.150), wood, 0.004,
                rot=(0, 0.13, 0))
    pivot = rod('brass_pivot', (0, -0.014, 0.078), (0, 0.014, 0.078), 0.006, brass)
    rivet_l = rod('rivet_left', (0, -0.017, 0.078), (0, -0.014, 0.078), 0.008, brass)
    rivet_r = rod('rivet_right', (0, 0.014, 0.078), (0, 0.017, 0.078), 0.008, brass)
    return [left, right, pivot, rivet_l, rivet_r]


def build_iron_stand(_g):
    paint = material('MAT_stand_paint', (0.075, 0.105, 0.135), 0.36, 0.62)
    steel = material('MAT_steel', (0.56, 0.60, 0.64), 0.27, 0.9)
    brass = material('MAT_brass', (0.72, 0.49, 0.20), 0.24, 0.95)
    rubber = material('MAT_rubber_tip', (0.08, 0.085, 0.09), 0.82, 0.0)
    base = box('heavy_base', (0, 0, 0.014), (0.225, 0.135, 0.028), paint, 0.010)
    rod_v = rod('vertical_rod', (-0.078, 0, 0.026), (-0.078, 0, 0.560), 0.006, steel)
    boss = box('boss_head', (-0.078, 0, 0.350), (0.034, 0.030, 0.034), brass, 0.005)
    screw = rod('boss_screw', (-0.078, -0.026, 0.350), (-0.078, -0.044, 0.350), 0.004, steel)
    knob = rod('screw_knob', (-0.078, -0.044, 0.350), (-0.078, -0.052, 0.350), 0.009, brass)
    arm = rod('horizontal_rod', (-0.078, 0, 0.350), (0.092, 0, 0.350), 0.005, steel)
    jaw_a = rod('clamp_jaw_a', (0.092, 0, 0.350), (0.122, 0.018, 0.365), 0.004, steel)
    jaw_b = rod('clamp_jaw_b', (0.092, 0, 0.350), (0.122, -0.018, 0.365), 0.004, steel)
    tip_a = rod('rubber_tip_a', (0.116, 0.015, 0.362), (0.128, 0.022, 0.368), 0.005, rubber)
    tip_b = rod('rubber_tip_b', (0.116, -0.015, 0.362), (0.128, -0.022, 0.368), 0.005, rubber)
    return [base, rod_v, boss, screw, knob, arm, jaw_a, jaw_b, tip_a, tip_b]


def build_tripod(_g):
    iron = material('MAT_tripod_iron', (0.16, 0.18, 0.20), 0.34, 0.86)
    top = ring('support_ring', 0.056, 0.0045, 0.145, iron)
    parts = [top]
    for i in range(3):
        a = i * math.pi * 2 / 3 + math.pi / 6
        upper = (0.050 * math.cos(a), 0.050 * math.sin(a), 0.142)
        lower = (0.070 * math.cos(a), 0.070 * math.sin(a), 0.006)
        parts.append(rod('leg_%d' % i, lower, upper, 0.0042, iron))
        parts.append(rod('foot_%d' % i,
                         (lower[0] - 0.010 * math.cos(a), lower[1] - 0.010 * math.sin(a), 0.004),
                         (lower[0] + 0.010 * math.cos(a), lower[1] + 0.010 * math.sin(a), 0.004),
                         0.0045, iron))
    return parts


def build_crucible_tongs(_g):
    steel = material('MAT_tongs_steel', (0.58, 0.61, 0.64), 0.25, 0.92)
    brass = material('MAT_brass_rivet', (0.70, 0.47, 0.18), 0.22, 0.95)
    left = H.add_wick_curve('left_arm', [
        (-0.018, 0, 0.000), (-0.014, 0, 0.070), (0.000, 0, 0.132),
        (-0.014, 0, 0.190), (-0.020, 0, 0.225), (-0.010, 0, 0.238),
    ], 0.0038, steel)
    right = H.add_wick_curve('right_arm', [
        (0.018, 0, 0.000), (0.014, 0, 0.070), (0.000, 0, 0.132),
        (0.014, 0, 0.190), (0.020, 0, 0.225), (0.010, 0, 0.238),
    ], 0.0038, steel)
    rivet = rod('pivot_rivet', (0, -0.009, 0.132), (0, 0.009, 0.132), 0.007, brass)
    return [left, right, rivet]


BUILDERS = {
    'tube-rack': build_tube_rack,
    'tube-clamp': build_tube_clamp,
    'iron-stand': build_iron_stand,
    'tripod': build_tripod,
    'crucible-tongs': build_crucible_tongs,
}


def main():
    do_render = '--render' in sys.argv
    only = None
    for arg in sys.argv:
        if arg.startswith('--only='):
            only = arg.split('=', 1)[1].split(',')
    items = list(BUILDERS.items())
    if only:
        items = [(n, f) for n, f in items if n in only]
    for name, fn in items:
        H.reset_scene()
        obs = fn(None)
        for ob in obs:
            bpy.context.view_layer.objects.active = ob
            ob.select_set(True)
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        out = os.path.join(OUT_DIR, name + '.glb')
        H.export_glb(obs, out)
        max_z = max(o.dimensions.z for o in obs)
        max_x = max(o.dimensions.x for o in obs)
        print('[PROP+] %-16s %6.1f KB  h=%.4f w=%.4f' % (
            name, os.path.getsize(out) / 1024.0, max_z, max_x))
        if do_render:
            H.render_preview(obs, os.path.join(H.PREVIEW_DIR, name + '.png'))
    print('[PROP+] done ->', OUT_DIR)


if __name__ == '__main__':
    main()
