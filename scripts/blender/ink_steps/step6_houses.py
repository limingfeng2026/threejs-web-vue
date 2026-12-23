"""第6步：左侧民居三栋——白墙、深灰瓦顶（带瓦垄）、木门窗、石砌墙基。"""
import math

import bpy

def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

from mathutils import Vector, noise

C_WALL = (0.945, 0.935, 0.885)
C_WALL_SH = (0.760, 0.748, 0.700)
C_ROOF = (0.168, 0.172, 0.166)
C_ROOF_L = (0.330, 0.335, 0.325)
C_BASE = (0.470, 0.450, 0.405)
C_WOOD = (0.315, 0.235, 0.170)
C_PAPER = (0.968, 0.932, 0.872)


def smoothstep(a, b, v):
    t = max(0.0, min(1.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


def mesh_from(name, verts, faces, colfn, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ca = me.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
    for i, co in enumerate(verts):
        c = colfn(Vector(co))
        ca.data[i].color = (s2l(c[0]), s2l(c[1]), s2l(c[2]), 1.0)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(bpy.data.materials["MAT_ink"])
    return ob


def box(name, cx, cy, z0, sx, sy, sz, rot, rgb, shade_fn=None, merge_into=None):
    """轴对齐箱体，按 rot 绕自身中心旋转；返回 (verts, faces) 供合并"""
    local = [
        (-sx / 2, -sy / 2, 0), (sx / 2, -sy / 2, 0), (sx / 2, sy / 2, 0), (-sx / 2, sy / 2, 0),
        (-sx / 2, -sy / 2, sz), (sx / 2, -sy / 2, sz), (sx / 2, sy / 2, sz), (-sx / 2, sy / 2, sz),
    ]
    ca_, sa_ = math.cos(rot), math.sin(rot)
    v = []
    for (lx, ly, lz) in local:
        wx = cx + lx * ca_ - ly * sa_
        wy = cy + lx * sa_ + ly * ca_
        v.append((wx, wy, z0 + lz))
    f = [(0, 1, 2, 3)[::-1], (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    if merge_into is None:
        return v, f
    base = len(merge_into[0])
    merge_into[0].extend(v)
    merge_into[1].extend([tuple(i + base for i in fc) for fc in f])
    return v, f


def build_house(tag, cx, cy, z0, w, d, h, rot, roof_h=None):
    roof_h = roof_h if roof_h is not None else h * 0.46
    base_h = h * 0.13
    wall_h = h * 0.62

    # 石砌墙基
    V1, F1 = [], []
    box("base", cx, cy, z0 - 0.6, w * 1.04, d * 1.04, base_h + 0.6, rot, C_BASE, merge_into=(V1, F1))
    mesh_from(tag + "_base", V1, F1,
              lambda co: tuple(C_BASE[i] * (0.92 + noise.noise(Vector((co.x * 1.6, co.y * 1.6, 9.1))) * 0.14)
                               for i in range(3)))

    # 白墙
    V2, F2 = [], []
    box("wall", cx, cy, z0 + base_h, w, d, wall_h, rot, C_WALL, merge_into=(V2, F2))
    z_wall0 = z0 + base_h

    def wall_col(co, z_wall0=z_wall0, wall_h=wall_h):
        # 墙角与檐下略暗，其余留白
        t = max(0.0, min(1.0, (co.z - z_wall0) / max(0.1, wall_h)))
        k = 0.86 + 0.14 * smoothstep(0.0, 0.55, t)
        return tuple(C_WALL[i] * k for i in range(3))

    mesh_from(tag + "_wall", V2, F2, wall_col)

    # 门窗（贴在墙上的薄片）
    zw = z0 + base_h
    door_h = wall_h * 0.66
    box("%s_door" % tag, cx + (0.05 * w) * math.cos(rot), cy + (0.05 * w) * math.sin(rot),
        zw, w * 0.17, d * 1.02, door_h, rot, C_WOOD,
        merge_into=None)
    dv = []
    df = []
    box("%s_door" % tag, cx + (0.02 * w) * math.cos(rot), cy + (0.02 * w) * math.sin(rot),
        zw, w * 0.17, d * 1.03, door_h, rot, C_WOOD, merge_into=(dv, df))
    box("%s_win" % tag, cx - (0.24 * w) * math.cos(rot), cy - (0.24 * w) * math.sin(rot),
        zw + wall_h * 0.34, w * 0.20, d * 1.03, wall_h * 0.30, rot, C_WOOD, merge_into=(dv, df))
    mesh_from(tag + "_open", dv, df, lambda co: C_WOOD)

    # 屋顶：两坡 + 出檐 + 瓦垄
    zr = z0 + base_h + wall_h
    ex, ey = w / 2 * 1.14, d / 2 * 1.16
    ca_, sa_ = math.cos(rot), math.sin(rot)
    V4, F4 = [], []
    # 檐口四点（外扩）与屋脊两点
    pts_local = [
        (-ex, -ey, 0.0), (ex, -ey, 0.0), (ex, -ey, roof_h), (-ex, -ey, roof_h),   # 正面坡（外侧）
        (-ex, ey, 0.0), (ex, ey, 0.0),
    ]
    # 前后两坡：共 8 个顶点（两个坡面各 4）
    def W(lx, ly, lz):
        return (cx + lx * ca_ - ly * sa_, cy + lx * sa_ + ly * ca_, zr + lz)

    ridge_y = 0.0
    quad = {
        "front": [W(-ex, -ey, 0), W(ex, -ey, 0), W(ex, ridge_y, roof_h), W(-ex, ridge_y, roof_h)],
        "back": [W(ex, ey, 0), W(-ex, ey, 0), W(-ex, ridge_y, roof_h), W(ex, ridge_y, roof_h)],
    }
    for name, q in quad.items():
        b = len(V4)
        V4.extend(q)
        if name == "front":
            F4.append((b, b + 1, b + 2, b + 3))
        else:
            F4.append((b, b + 1, b + 2, b + 3))
    # 两侧山墙三角
    b = len(V4)
    V4.extend([W(-ex, -ey, 0), W(-ex, ey, 0), W(-ex, ridge_y, roof_h)])
    F4.append((b, b + 1, b + 2))
    b = len(V4)
    V4.extend([W(ex, ey, 0), W(ex, -ey, 0), W(ex, ridge_y, roof_h)])
    F4.append((b, b + 1, b + 2))

    def roof_col(co, zr=zr, roof_h=roof_h):
        t = max(0.0, min(1.0, (co.z - zr) / max(0.1, roof_h)))
        # 瓦垄：沿屋脊方向（局部 x）的细密条纹，用世界 x 近似
        ridge_line = 0.5 + 0.5 * math.sin(co.x * 2.4 + co.y * 1.1)
        k = 0.86 + 0.24 * t - 0.10 * ridge_line
        return tuple(min(1.0, C_ROOF[i] * (1.0 + k * 0.55)) for i in range(3))

    mesh_from(tag + "_roof", V4, F4, roof_col)


for ob in list(bpy.data.objects):
    if ob.name.startswith("SM_house"):
        bpy.data.objects.remove(ob, do_unlink=True)

Z = 12.2
build_house("SM_house_a", -62.0, -20.0, Z, 15.0, 9.0, 10.0, 0.42)
build_house("SM_house_b", -44.5, -12.5, Z, 14.0, 9.5, 11.0, -0.10)
build_house("SM_house_c", -26.5, -17.5, Z, 11.5, 8.5, 9.2, 0.16)

print("STEP6_OK", len([o for o in bpy.data.objects if o.name.startswith("SM_house")]))
