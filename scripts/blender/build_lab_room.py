# -*- coding: utf-8 -*-
"""化实验室静态房间 GLB：建筑、实验台、器材柜、药品柜和动态挂点。"""
import math
import os
import sys
import bpy

OUT = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else \
    os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'models', 'lab-app', 'lab-room.glb')

COLS, ROWS = 11, 5
CELL_W, CELL_H, CELL_D = 0.30, 0.245, 0.22
SHELF_T = 0.024
CAB_W = COLS * CELL_W + SHELF_T
CAB_H = ROWS * CELL_H + SHELF_T
CAB_Y, CAB_Z = 1.76, -0.72

BENCH_W, BENCH_D, BENCH_H, BENCH_Z = 3.4, 0.78, 0.88, -0.55
BENCH_TOP_T = 0.04
BENCH_Y = BENCH_H + BENCH_TOP_T

RG = {'w': 0.92, 'h': 1.12, 'd': 0.26, 'x': 3.455, 'y': 1.62, 'z': -0.43, 'rows': 5, 'cols': 6}
ROOM = {'minX': -3.6, 'maxX': 3.6, 'minZ': -1.1, 'maxZ': 4.1, 'h': 3.6}


def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def material(name, color, roughness=0.6, metallic=0.0, alpha=1.0, emission=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    if alpha < 1:
        bsdf.inputs['Alpha'].default_value = alpha
        mat.surface_render_method = 'BLENDED'
    if emission:
        bsdf.inputs['Emission Color'].default_value = (*emission, 1)
        bsdf.inputs['Emission Strength'].default_value = 1.2
    return mat


def load_image(name, filename, colorspace='sRGB'):
    """从 scripts/blender/textures 加载贴图并打包进 GLB。"""
    path = os.path.join(os.path.dirname(__file__), 'textures', filename)
    if not os.path.exists(path):
        raise FileNotFoundError('缺少贴图文件: %s' % path)
    img = bpy.data.images.load(path)
    img.name = name
    if colorspace:
        img.colorspace_settings.name = colorspace
    img.pack()
    return img


def marble_floor_material(repeats=3.0):
    """用 ambientCG CC0 白色大理石地砖贴图构建地面材质，repeats 控制平铺密度。"""
    diff = load_image('marble_white_tiles_diff', 'marble_white_tiles_diff_2k.jpg', 'sRGB')
    rough = load_image('marble_white_tiles_rough', 'marble_white_tiles_rough_2k.jpg', 'Non-Color')
    mat = bpy.data.materials.new('MAT_floor_marble')
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links

    # 地板顶面非正方形，按世界尺寸缩放 UV 保持方形平铺
    floor_w = ROOM['maxX'] - ROOM['minX']
    floor_d = ROOM['maxZ'] - ROOM['minZ']
    coord = nodes.new('ShaderNodeTexCoord')
    mapping = nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = (repeats, repeats * floor_d / floor_w, 1.0)
    links.new(mapping.inputs['Vector'], coord.outputs['UV'])

    diff_tex = nodes.new('ShaderNodeTexImage')
    diff_tex.image = diff
    links.new(diff_tex.inputs['Vector'], mapping.outputs['Vector'])
    links.new(bsdf.inputs['Base Color'], diff_tex.outputs['Color'])

    rough_tex = nodes.new('ShaderNodeTexImage')
    rough_tex.image = rough
    links.new(rough_tex.inputs['Vector'], mapping.outputs['Vector'])
    links.new(bsdf.inputs['Roughness'], rough_tex.outputs['Color'])

    bsdf.inputs['Metallic'].default_value = 0.0
    return mat


def p3(x, y, z):
    # glTF 导出时 Blender +Z 会转成 Three +Y，Three +Z 对应 Blender -Y。
    return (x, -z, y)


def box(name, x, y, z, w, h, d, mat, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=p3(x, y, z))
    ob = bpy.context.object
    ob.name = name
    ob.dimensions = (w, d, h)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        ob.data.materials.append(mat)
    if bevel > 0:
        mod = ob.modifiers.new('soft_edges', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
    return ob


def anchor(name, x, y, z):
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_type = 'PLAIN_AXES'
    ob.empty_display_size = 0.05
    ob.location = p3(x, y, z)
    bpy.context.collection.objects.link(ob)
    return ob


def cell_pos(col, row):
    x = -CAB_W / 2 + CELL_W * (col + 0.5) + 0.012
    y = CAB_Y + CAB_H / 2 - CELL_H * (row + 1)
    return x, y, CAB_Z + 0.01


def rg_world(lx, ly, lz):
    # 药品柜在 Three 中绕 Y 旋转 -90°。
    return RG['x'] - lz, RG['y'] + ly, RG['z'] + lx


def build_room(mats):
    w = ROOM['maxX'] - ROOM['minX']
    d = ROOM['maxZ'] - ROOM['minZ']
    cx = (ROOM['minX'] + ROOM['maxX']) / 2
    cz = (ROOM['minZ'] + ROOM['maxZ']) / 2
    left_x = ROOM['minX']

    box('chem-floor', cx, -0.02, cz, w, 0.04, d, mats['floor'])
    box('wall-back', cx, ROOM['h'] / 2, ROOM['minZ'] - 0.02, w, ROOM['h'], 0.04, mats['wall'])
    box('wall-front', cx, ROOM['h'] / 2, ROOM['maxZ'] + 0.02, w, ROOM['h'], 0.04, mats['wall'])
    box('wall-right', ROOM['maxX'] + 0.02, ROOM['h'] / 2, cz, 0.04, ROOM['h'], d, mats['wall'])

    door = {'z1': 2.25, 'z2': 3.2, 'y2': 2.18}
    win = {'z1': -0.9, 'z2': 0.72, 'y1': 1.18, 'y2': 2.32}

    def left_piece(z1, z2, y1, y2):
        box('wall-left', left_x - 0.02, (y1 + y2) / 2, (z1 + z2) / 2,
            0.04, y2 - y1, z2 - z1, mats['wall'])

    left_piece(ROOM['minZ'], win['z1'], 0, ROOM['h'])
    left_piece(win['z2'], door['z1'], 0, ROOM['h'])
    left_piece(door['z2'], ROOM['maxZ'], 0, ROOM['h'])
    left_piece(win['z1'], win['z2'], 0, win['y1'])
    left_piece(win['z1'], win['z2'], win['y2'], ROOM['h'])
    left_piece(door['z1'], door['z2'], door['y2'], ROOM['h'])
    box('chem-ceiling', cx, ROOM['h'] + 0.02, cz, w, 0.04, d, mats['ceiling'])

    door_z = (door['z1'] + door['z2']) / 2
    door_w = door['z2'] - door['z1'] - 0.08
    glass_h, glass_w = 0.48, 0.32
    glass_y1, glass_y2 = 1.58 - glass_h / 2, 1.58 + glass_h / 2
    door_top = 2.08

    # 门板拆成玻璃洞四周的四块，避免实心门板挡在玻璃后面。
    box('door-bottom', left_x + 0.035, glass_y1 / 2, door_z,
        0.05, glass_y1, door_w, mats['door'], 0.006)
    box('door-top-panel', left_x + 0.035, (glass_y2 + door_top) / 2, door_z,
        0.05, door_top - glass_y2, door_w, mats['door'], 0.006)
    stile_w = (door_w - glass_w) / 2
    for side, zc in (
        ('a', door_z - glass_w / 2 - stile_w / 2),
        ('b', door_z + glass_w / 2 + stile_w / 2),
    ):
        box(f'door-stile-{side}', left_x + 0.035, (glass_y1 + glass_y2) / 2, zc,
            0.05, glass_h, stile_w, mats['door'], 0.006)

    for z in (door['z1'], door['z2']):
        box('door-frame', left_x + 0.045, 1.11, z, 0.1, 2.22, 0.08, mats['frame'], 0.004)
    box('door-frame-top', left_x + 0.045, door['y2'] + 0.03, door_z,
        0.1, 0.1, door['z2'] - door['z1'] + 0.14, mats['frame'], 0.004)
    box('door-glass', left_x + 0.066, 1.58, door_z, 0.014, 0.48, 0.32, mats['glass'])
    box('door-handle', left_x + 0.085, 1.04, door['z1'] + 0.18, 0.04, 0.035, 0.15, mats['metal'], 0.008)

    win_z = (win['z1'] + win['z2']) / 2
    win_y = (win['y1'] + win['y2']) / 2
    box('window-view', left_x - 0.025, win_y, win_z, 0.012,
        win['y2'] - win['y1'] - 0.04, win['z2'] - win['z1'] - 0.04, mats['outside'])
    box('window-glass', left_x + 0.03, win_y, win_z, 0.014,
        win['y2'] - win['y1'] - 0.06, win['z2'] - win['z1'] - 0.06, mats['glass'])
    for y in (win['y1'], win['y2']):
        box('window-frame', left_x + 0.05, y, win_z, 0.09, 0.08,
            win['z2'] - win['z1'] + 0.14, mats['frame'], 0.004)
    for z in (win['z1'], win['z2']):
        box('window-frame', left_x + 0.05, win_y, z, 0.09,
            win['y2'] - win['y1'] + 0.08, 0.08, mats['frame'], 0.004)
    box('window-mullion-v', left_x + 0.055, win_y, win_z, 0.075,
        win['y2'] - win['y1'] - 0.06, 0.045, mats['frame'])
    box('window-mullion-h', left_x + 0.055, win_y, win_z, 0.075, 0.045,
        win['z2'] - win['z1'] - 0.06, mats['frame'])
    box('window-sill', left_x + 0.08, win['y1'] - 0.055, win_z, 0.18, 0.05,
        win['z2'] - win['z1'] + 0.2, mats['frame'], 0.006)

    # 踢脚线
    for name, x, z, bw, bd in [
        ('skirt-back', cx, ROOM['minZ'] + 0.01, w, 0.02),
        ('skirt-front', cx, ROOM['maxZ'] - 0.01, w, 0.02),
        ('skirt-right', ROOM['maxX'] - 0.01, cz, 0.02, d),
        ('skirt-left-a', left_x + 0.01, (ROOM['minZ'] + door['z1']) / 2, 0.02, door['z1'] - ROOM['minZ']),
        ('skirt-left-b', left_x + 0.01, (door['z2'] + ROOM['maxZ']) / 2, 0.02, ROOM['maxZ'] - door['z2']),
    ]:
        box(name, x, 0.06, z, bw, 0.12, bd, mats['skirt'])

    box('ceiling-lamp-a', cx, ROOM['h'] - 0.025, 0.55, 1.15, 0.025, 0.3, mats['lamp'], 0.01)
    box('ceiling-lamp-b', cx, ROOM['h'] - 0.025, 2.35, 1.15, 0.025, 0.3, mats['lamp'], 0.01)


def build_bench(mats):
    box('bench-body', 0, BENCH_H - 0.03, BENCH_Z, BENCH_W, 0.06, BENCH_D, mats['bench'], 0.012)
    box('chem-bench-top', 0, BENCH_H + BENCH_TOP_T / 2, BENCH_Z,
        BENCH_W + 0.04, BENCH_TOP_T, BENCH_D + 0.04, mats['bench'], 0.014)

    trim_y = BENCH_H + BENCH_TOP_T * 0.55
    trim_h = BENCH_TOP_T * 0.72
    box('bench-trim-front', 0, trim_y, BENCH_Z + BENCH_D / 2 + 0.032,
        BENCH_W + 0.08, trim_h, 0.026, mats['trim'], 0.006)
    box('bench-trim-back', 0, trim_y, BENCH_Z - BENCH_D / 2 - 0.032,
        BENCH_W + 0.08, trim_h, 0.026, mats['trim'], 0.006)
    for sx in (-1, 1):
        box('bench-trim-side', sx * (BENCH_W / 2 + 0.032), trim_y, BENCH_Z,
            0.026, trim_h, BENCH_D + 0.08, mats['trim'], 0.006)
    for sx in (-1, 1):
        for sz in (-1, 1):
            box('bench-leg', sx * (BENCH_W / 2 - 0.14), (BENCH_H - 0.06) / 2,
                BENCH_Z + sz * (BENCH_D / 2 - 0.1), 0.045, BENCH_H - 0.06, 0.045, mats['metal'], 0.006)
    box('bench-back-lip', 0, BENCH_Y + 0.035, BENCH_Z - BENCH_D / 2 + 0.012,
        BENCH_W, 0.07, 0.02, mats['lip'], 0.004)


def build_cabinet(mats):
    box('cabinet-back', 0, CAB_Y, CAB_Z - CELL_D / 2, CAB_W, CAB_H, 0.02, mats['cabBack'])
    for c in range(COLS + 1):
        x = -CAB_W / 2 + SHELF_T / 2 + c * CELL_W
        box('cabinet-vertical', x, CAB_Y, CAB_Z, SHELF_T, CAB_H, CELL_D, mats['wood'], 0.003)
    for r in range(ROWS + 1):
        y = CAB_Y + CAB_H / 2 - SHELF_T / 2 - r * CELL_H
        box('cabinet-shelf', 0, y, CAB_Z, CAB_W, SHELF_T, CELL_D, mats['wood'], 0.003)
    box('cabinet-cap', 0, CAB_Y + CAB_H / 2 + 0.02, CAB_Z,
        CAB_W + 0.06, 0.03, CELL_D + 0.08, mats['wood'], 0.006)

    for row in range(ROWS):
        for col in range(COLS):
            x, y, z = cell_pos(col, row)
            anchor(f'cab-cell-{row}-{col}', x, y, z)
            bottom = CAB_Y + CAB_H / 2 - CELL_H * (row + 1)
            anchor(f'cab-label-{row}-{col}', x, bottom - SHELF_T * 0.5,
                   CAB_Z + CELL_D / 2 + 0.018)


def build_reagent_cabinet(mats):
    w, h, d = RG['w'], RG['h'], RG['d']
    t = SHELF_T

    def board(name, lx, ly, lz, bw, bh, bd, mat):
        x, y, z = rg_world(lx, ly, lz)
        # 旋转 -90° 后，本地深度变世界宽度，本地宽度变世界深度。
        return box(name, x, y, z, bd, bh, bw, mat, 0.003)

    board('rg-back', 0, 0, -d / 2, w, h, 0.02, mats['rgBack'])
    board('rg-bottom', 0, -h / 2 + t / 2, 0, w, t, d, mats['wood'])
    board('rg-top', 0, h / 2 - t / 2, 0, w, t, d, mats['wood'])
    board('rg-left', -w / 2 + t / 2, 0, 0, t, h, d, mats['wood'])
    board('rg-right', w / 2 - t / 2, 0, 0, t, h, d, mats['wood'])

    cell_h = (h - t * 2) / RG['rows']
    for r in range(1, RG['rows']):
        board('rg-shelf', 0, -h / 2 + t / 2 + r * cell_h, 0, w, t, d, mats['wood'])

    cell_w = (w - t * 2) / RG['cols']
    for i in range(RG['rows'] * RG['cols']):
        row, col = divmod(i, RG['cols'])
        lx = -w / 2 + t + cell_w * (col + 0.5)
        ly = -h / 2 + t + row * cell_h + 0.002
        lz = d / 2 - 0.052
        x, y, z = rg_world(lx, ly, lz)
        anchor(f'rg-slot-{i}', x, y, z)

    x, y, z = rg_world(0, h / 2 + 0.058, d / 2 + 0.014)
    anchor('rg-title', x, y, z)


def main():
    clear_scene()
    mats = {
        'wall': material('MAT_wall', (0.78, 0.83, 0.86), 0.94),
        'floor': marble_floor_material(),
        'ceiling': material('MAT_ceiling', (0.88, 0.91, 0.93), 0.9),
        'wood': material('MAT_lab_wood', (0.46, 0.28, 0.16), 0.62, 0.05),
        'bench': material('MAT_bench_top', (0.17, 0.23, 0.27), 0.24, 0.34),
        'metal': material('MAT_metal', (0.61, 0.66, 0.70), 0.3, 0.82),
        'trim': material('MAT_dark_trim', (0.09, 0.14, 0.17), 0.28, 0.55),
        'lip': material('MAT_lip', (0.20, 0.27, 0.31), 0.52, 0.18),
        'skirt': material('MAT_skirt', (0.36, 0.43, 0.47), 0.62, 0.1),
        'cabBack': material('MAT_cabinet_back', (0.14, 0.10, 0.08), 0.9),
        'rgBack': material('MAT_rg_back', (0.17, 0.13, 0.11), 0.82),
        'frame': material('MAT_window_frame', (0.91, 0.93, 0.95), 0.42, 0.12),
        'door': material('MAT_door', (0.19, 0.33, 0.43), 0.48, 0.08),
        'glass': material('MAT_room_glass', (0.72, 0.86, 0.95), 0.08, 0.0, 0.34),
        'outside': material('MAT_window_view', (0.62, 0.79, 0.91), 0.8, 0.0, 1.0, (0.55, 0.72, 0.88)),
        'lamp': material('MAT_lamp', (0.96, 0.98, 1.0), 0.2, 0.0, 1.0, (0.9, 0.96, 1.0)),
    }
    build_room(mats)
    build_bench(mats)
    build_cabinet(mats)
    build_reagent_cabinet(mats)

    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(OUT),
        export_format='GLB',
        use_selection=False,
        export_apply=True,
        export_yup=True,
    )
    print(f'[lab-room] exported: {os.path.abspath(OUT)}')


if __name__ == '__main__':
    main()
