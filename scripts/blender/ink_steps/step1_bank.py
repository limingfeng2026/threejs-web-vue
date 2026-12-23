"""第1步：清场 + 左侧近景岸坡地形 + 墨色岩石。
坐标：+X 向右，+Y 向远（画面纵深），+Z 向上。
"""
import math

import bpy

def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

from mathutils import Vector


def fbm(p, freq, octaves=3):
    """简化值噪声：几个不同频率正弦叠加，够做地形起伏"""
    x, y, z = p[0], p[1], p[2] if len(p) > 2 else 0.0
    total = 0.0
    amp = 1.0
    f = freq
    for i in range(octaves):
        total += amp * (
            math.sin(x * f + z * 1.7) * math.cos(y * f * 1.31 + z * 0.9)
            + 0.5 * math.sin((x + y) * f * 1.87 + z * 2.3)
        )
        f *= 2.03
        amp *= 0.52
    return total


def ink_material():
    m = bpy.data.materials.get("MAT_ink")
    if m:
        return m
    m = bpy.data.materials.new("MAT_ink")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 1.0
    bsdf.inputs["Metallic"].default_value = 0.0
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    nt.links.new(vc.outputs["Col"], bsdf.inputs["Base Color"])
    return m


def mesh_from(name, verts, faces, colfn, smooth=True):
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
    ob.data.materials.append(ink_material())
    return ob


# --------------------------------------------------------- 清场
for ob in list(bpy.data.objects):
    if ob.name.startswith(("SM_", "SK_")):
        bpy.data.objects.remove(ob, do_unlink=True)

C_SOIL = (0.80, 0.72, 0.60)      # 赭石土坡
C_SOIL_D = (0.62, 0.55, 0.45)    # 暗部
C_ROCK = (0.26, 0.26, 0.24)      # 重墨岩

# --------------------------------------------------------- 左岸坡
RES = 64
V, F = [], []
X0, X1 = -96.0, 6.0
Y0, Y1 = -38.0, 12.0
for j in range(RES + 1):
    for i in range(RES + 1):
        u, v = i / RES, j / RES
        x = X0 + (X1 - X0) * u
        y = Y0 + (Y1 - Y0) * v
        # 靠右侧（x→0）入水、靠前侧（y→Y1）入水，左侧边 0.5 处最高
        fall_x = min(1.0, max(0.0, (0.72 - u) / 0.5)) ** 0.9
        fall_y = min(1.0, max(0.0, (1.0 - v) / 0.75)) ** 1.25
        h = 9.0 * fall_x * fall_y
        h += fbm((x, y, 3.1), 0.035, 3) * 1.35 * min(1.0, h * 0.8)
        # 岸线处做一点不规则，避免直线入水
        h += fbm((x * 1.6, y * 1.6, 7.7), 0.08, 2) * 0.7
        V.append((x, y, h - 1.1))
for j in range(RES):
    for i in range(RES):
        a = j * (RES + 1) + i
        F.append((a, a + 1, a + RES + 2, a + RES + 1))


def soil_col(co):
    t = max(0.0, min(1.0, (co.z + 1.1) / 9.0))
    n = fbm((co.x, co.y, 9.3), 0.09, 2)
    k = 0.55 + 0.45 * t + n * 0.16
    mix_d = max(0.0, min(1.0, 0.35 - t * 0.5 + n * 0.3))
    return tuple(
        C_SOIL[i] * k * (1 - mix_d) + C_SOIL_D[i] * mix_d * k
        for i in range(3)
    )


mesh_from("SM_bank", V, F, soil_col)

# --------------------------------------------------------- 墨色岩石（左下角一组）
ROCKS = [
    (-78, 4, 7.2, 5.0, 3.4, 0.35),
    (-64, 7, 5.4, 4.0, 2.6, -0.2),
    (-52, 2, 4.2, 3.2, 2.0, 0.9),
    (-86, -6, 6.0, 4.4, 3.0, 0.1),
    (-70, -8, 4.6, 3.4, 2.2, -0.6),
    (-40, 6, 3.0, 2.4, 1.5, 0.5),
]
for idx, (rx, ry, sx, sy, sz, rot) in enumerate(ROCKS):
    RR = 10
    rv, rf = [], []
    for j in range(RR + 1):
        for i in range(RR + 1):
            u, v = i / RR, j / RR
            px = (u - 0.5) * 2.0
            py = (v - 0.5) * 2.0
            r2 = px * px + py * py
            if r2 > 1.0:
                px, py = px / math.sqrt(r2) * 0.999, py / math.sqrt(r2) * 0.999
                r2 = 0.998
            dome = math.sqrt(max(0.0, 1.0 - r2))
            nz = fbm((px * 3 + idx, py * 3, idx * 2.7), 0.9, 2) * 0.22
            zz = (dome + nz) * sz
            ca_, sa_ = math.cos(rot), math.sin(rot)
            wx = rx + (px * ca_ - py * sa_) * sx
            wy = ry + (px * sa_ + py * ca_) * sy
            # 岩石压进土坡里
            wz = zz + 1.2 - 0.8 * (1.0 - dome)
            rv.append((wx, wy, wz))
    for j in range(RR):
        for i in range(RR):
            a = j * (RR + 1) + i
            rf.append((a, a + 1, a + RR + 2, a + RR + 1))

    def rock_col(co, sz=sz):
        t = max(0.0, min(1.0, co.z / max(0.5, sz)))
        n = fbm((co.x, co.y, 4.4), 0.4, 2)
        k = 0.62 + 0.45 * (1.0 - t) + n * 0.2
        return tuple(min(1.0, C_ROCK[i] * k * 2.2) for i in range(3))

    mesh_from("SM_rock_%d" % idx, rv, rf, rock_col, smooth=False)

print("STEP1_OK", len([o for o in bpy.data.objects if o.name.startswith("SM_")]))
