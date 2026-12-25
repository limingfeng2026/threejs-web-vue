# -*- coding: utf-8 -*-
"""CO₂ 制取实验补件：双孔橡胶塞、玻璃导气管、集气瓶、玻璃片。
复用 lab_glass_hd 的车削/圆管/材质/导出流程，直接按米建模（Z-up，底面 z=0）。
"""
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import lab_glass_hd as H

OUT_DIR = H.OUT_DIR


def build_stopper(mat):
    """双孔橡胶塞：倒圆台，两个贯穿孔位（大孔插漏斗、小孔插导气管）。"""
    rubber = H.make_solid('MAT_stopper_rubber', (0.10, 0.11, 0.125), 0.86, 0.0)
    body = H.add_cyl('stopper_body', 0.0115, 0.030, 0.015, rubber, radius_top=0.017, seg=64)
    dark = H.make_solid('MAT_hole_dark', (0.015, 0.017, 0.020), 0.72, 0.0)
    for sx, r in ((-0.0068, 0.0062), (0.0068, 0.0034)):
        cut = H.add_cyl('hole_cut', r, 0.046, 0.015, dark, seg=32)
        cut.location.x = sx
        cut.location.z = 0.015
        mod = body.modifiers.new(name='bool', type='BOOLEAN')
        mod.operation = 'DIFFERENCE'
        mod.object = cut
    # 直接烘焙倒角 + 布尔，孔壁用深色材质，避免依赖导出时应用布尔
    bpy.context.view_layer.objects.active = body
    body.select_set(True)
    for m in list(body.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    return [body]


def build_delivery_tube(mat):
    """玻璃导气管：左腿下插进塞孔，上弯横走，右腿下探进集气瓶。"""
    return H.add_wick_curve('SM_delivery_tube', [
        (0.000, 0, 0.000),
        (0.000, 0, 0.115),
        (0.045, 0, 0.115),
        (0.155, 0, 0.115),
        (0.200, 0, 0.080),
        (0.200, 0, 0.000),
    ], 0.0030, mat)


def build_gas_bottle(mat):
    """集气瓶：直筒宽口、磨砂口沿。"""
    outer = [
        (0.0, 0.0), (0.026, 0.0), (0.0285, 0.0025), (0.0295, 0.006),
        (0.0295, 0.080), (0.0315, 0.086),
    ]
    return H.lathe('SM_gas_bottle', H.shell(outer, 0.0018, 0.003), mat)


def build_glass_plate(mat):
    """玻璃片：圆形磨砂盖玻片。"""
    profile = [(0.0, 0.0), (0.035, 0.0), (0.035, 0.003), (0.0, 0.003)]
    return H.lathe('SM_glass_plate', profile, mat, seg=80)


BUILDERS = {
    'stopper-2hole': build_stopper,
    'delivery-tube': build_delivery_tube,
    'gas-bottle': build_gas_bottle,
    'glass-plate': build_glass_plate,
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
        result = fn(glass)
        obs = result if isinstance(result, (list, tuple)) else [result]
        for ob in obs:
            bpy.context.view_layer.objects.active = ob
            ob.select_set(True)
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        out = os.path.join(OUT_DIR, name + '.glb')
        H.export_glb(obs, out)
        max_z = max(o.dimensions.z for o in obs)
        max_x = max(o.dimensions.x for o in obs)
        print('[CO2] %-16s %6.1f KB  h=%.4f w=%.4f' % (
            name, os.path.getsize(out) / 1024.0, max_z, max_x))
        if do_render:
            H.render_preview(obs, os.path.join(H.PREVIEW_DIR, name + '.png'))
    print('[CO2] done ->', OUT_DIR)


if __name__ == '__main__':
    main()
