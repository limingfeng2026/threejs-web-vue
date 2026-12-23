"""第1步b：把岸坡改成台地——左侧高台、前缘与右侧陡坎落水，岩石压重墨。"""
import math

import bpy

def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

from mathutils import Vector, noise


def fbm(p, freq, octaves=3):
    """真 Perlin 噪声（mathutils.noise），各向同性，不会产生方向性条纹"""
    z0 = p[2] if len(p) > 2 else 0.0
    v, amp, f = 0.0, 1.0, freq
    for _ in range(octaves):
        v += amp * noise.noise(Vector((p[0] * f, p[1] * f, z0 * f)))
        f *= 2.03
        amp *= 0.52
    return v * 1.45


def smoothstep(a, b, v):
    t = max(0.0, min(1.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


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
    ob.data.materials.append(bpy.data.materials["MAT_ink"])
    return ob


for ob in list(bpy.data.objects):
    if ob.name.startswith("SM_bank") or ob.name.startswith("SM_rock_"):
        bpy.data.objects.remove(ob, do_unlink=True)

C_SOIL = (0.862, 0.822, 0.748)
C_SOIL_D = (0.700, 0.648, 0.560)
C_PAPER = (0.905, 0.875, 0.80)

RES = 72
X0, X1 = -100.0, 8.0
Y0, Y1 = -42.0, 14.0
TOPH = 13.5
V, F = [], []
for j in range(RES + 1):
    for i in range(RES + 1):
        u, v = i / RES, j / RES
        x = X0 + (X1 - X0) * u
        y = Y0 + (Y1 - Y0) * v
        # 台地：右侧 (x>-14) 与前缘 (y>-6) 陡坎落水
        fx = 1.0 - smoothstep(-16.0, 2.0, x)
        fy = 1.0 - smoothstep(-8.0, 12.0, y)
        h = TOPH * fx * fy
        h += fbm((x, y, 3.1), 0.032, 3) * 1.9 * min(1.0, h * 0.5)
        h += fbm((x * 2.2, y * 2.2, 7.7), 0.07, 2) * 0.55 * fx
        V.append((x, y, h - 1.6))
for j in range(RES):
    for i in range(RES):
        a = j * (RES + 1) + i
        F.append((a, a + 1, a + RES + 2, a + RES + 1))


def soil_col(co):
    t = max(0.0, min(1.0, (co.z + 1.6) / TOPH))
    n = fbm((co.x, co.y, 9.3), 0.085, 2)
    # 低处（坎面）压低变暗，高处留赭石亮面
    shade = 0.52 + 0.48 * smoothstep(0.15, 0.75, t) + n * 0.14
    dark = max(0.0, min(0.6, (0.55 - t) * 1.2 + n * 0.35))
    base = [C_SOIL[k] * shade * (1.0 - dark) + C_SOIL_D[k] * dark * shade for k in range(3)]
    # 极低处向纸色淡出（水线附近的雾感）
    fade = max(0.0, min(1.0, (0.10 - t) / 0.10)) * 0.55
    return tuple(base[k] * (1 - fade) + C_PAPER[k] * fade for k in range(3))


mesh_from("SM_bank", V, F, soil_col)

# 陡坎与台地前缘的重墨岩
ROCKS = [
    (-74, 6, 9.5, 6.0, 4.6, 0.30),
    (-58, 8, 7.0, 5.0, 3.6, -0.25),
    (-44, 5, 5.6, 4.0, 2.8, 0.85),
    (-86, -8, 7.5, 5.2, 4.0, 0.12),
    (-66, -10, 5.4, 4.0, 2.9, -0.55),
    (-30, 6, 4.0, 3.0, 2.0, 0.40),
    (-16, 2, 3.2, 2.6, 1.6, -0.70),
]
for idx, (rx, ry, sx, sy, sz, rot) in enumerate(ROCKS):
    RR = 12
    rv, rf = [], []
    for j in range(RR + 1):
        for i in range(RR + 1):
            u, v = i / RR, j / RR
            px, py = (u - 0.5) * 2.0, (v - 0.5) * 2.0
            r2 = px * px + py * py
            if r2 > 0.999:
                s = 1.0 / math.sqrt(r2) * 0.999
                px, py, r2 = px * s, py * s, 0.998
            dome = math.sqrt(max(0.0, 1.0 - r2))
            nz = fbm((px * 2.6 + idx * 3, py * 2.6, idx * 1.9), 0.85, 2) * 0.30
            zz = max(0.0, dome + nz) * sz
            ca_, sa_ = math.cos(rot), math.sin(rot)
            wx = rx + (px * ca_ - py * sa_) * sx
            wy = ry + (px * sa_ + py * ca_) * sy
            wz = zz + 2.6
            rv.append((wx, wy, wz))
    for j in range(RR):
        for i in range(RR):
            a = j * (RR + 1) + i
            rf.append((a, a + 1, a + RR + 2, a + RR + 1))

    def rock_col(co, sz=sz):
        t = max(0.0, min(1.0, (co.z - 2.6) / max(0.6, sz)))
        n = fbm((co.x, co.y, 4.4), 0.35, 2)
        k = 0.50 + 0.80 * (1.0 - t) + n * 0.22
        return (min(0.55, 0.17 * k + 0.05), min(0.55, 0.17 * k + 0.05),
                min(0.55, 0.165 * k + 0.05))

    mesh_from("SM_rock_%d" % idx, rv, rf, rock_col, smooth=False)

print("STEP1B_OK")
