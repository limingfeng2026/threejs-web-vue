"""第3步：用参考图真实山脊线生成主山。
轮廓来自图像扫描（2048x1152），按正交相机的投影关系反算到世界坐标。
"""
import math

import bpy

def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

import numpy as np
from mathutils import Vector, noise

# ---- 从参考图扫出的山脊采样点（图像像素坐标）
RIDGE = [(102, 258), (132, 272), (162, 265), (192, 237), (222, 214), (252, 265),
         (282, 242), (312, 227), (342, 237), (372, 244), (402, 232), (432, 224),
         (462, 213), (492, 173), (522, 148), (552, 151), (582, 151), (612, 166),
         (642, 157), (672, 160), (702, 190), (732, 261), (762, 297), (792, 311),
         (822, 322), (852, 318), (882, 290)]

IMG_W, IMG_H = 2048, 1152
ORTHO = 172.0          # 相机正交宽度
PLANE_Y = 130.0        # 山所在纵深平面
SINK = -6.0

# 图像像素 → 世界坐标（正交相机 pitch 14° 反投影到 y=PLANE_Y 平面）
def px_to_wx(px):
    return (px / IMG_W - 0.5) * ORTHO


def py_to_wz(py):
    return (0.5 - py / IMG_H) * 99.68


# ---- 真实墨色（图像采样）
C_PAPER = (0.968, 0.932, 0.872)
C_DARK = (0.205, 0.210, 0.183)
C_MID = (0.438, 0.462, 0.402)
C_LIGHT = (0.660, 0.655, 0.578)


def smoothstep(a, b, v):
    t = max(0.0, min(1.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


def fbm(p, freq, octaves=3):
    """真 Perlin 噪声（mathutils.noise），各向同性，不会产生方向性条纹"""
    z0 = p[2] if len(p) > 2 else 0.0
    v, amp, f = 0.0, 1.0, freq
    for _ in range(octaves):
        v += amp * noise.noise(Vector((p[0] * f, p[1] * f, z0 * f)))
        f *= 2.03
        amp *= 0.52
    return v * 1.45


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
    if ob.name.startswith("SM_ridge"):
        bpy.data.objects.remove(ob, do_unlink=True)

# ---- 轮廓插值成稠密曲线
sx = np.array([px_to_wx(p[0]) for p in RIDGE], dtype=np.float64)
sy = np.array([py_to_wz(p[1]) for p in RIDGE], dtype=np.float64)
# 两端补锚点，让山脚自然收进雾里
sx = np.concatenate([[sx[0] - 4.0], sx, [sx[-1] + 3.0]])
sy = np.concatenate([[SINK], sy, [SINK]])

NT, NV = 190, 30
Y0, Y1 = PLANE_Y - 22.0, PLANE_Y + 22.0
V, F = [], []
xs_lin = np.linspace(sx[0], sx[-1], NT)
top = np.interp(xs_lin, sx, sy)

for j in range(NV + 1):
    v = j / NV
    # 纵深剖面：中脊最高，两侧收到水线以下
    prof = math.sin(math.pi * v) ** 0.55
    y = Y0 + (Y1 - Y0) * v
    for i in range(NT):
        u = i / NT
        zt = top[i]
        # 山脊加一点横向的细微起伏（皴线的粗细变化）
        wob = fbm((xs_lin[i] * 0.70, y * 0.12, 4.2), 0.09, 2) * 0.34
        z = SINK + (zt - SINK + wob) * prof
        V.append((float(xs_lin[i]), y, z))

for j in range(NV):
    for i in range(NT):
        a = j * NT + i
        b = j * NT + (i + 1) % NT if i == NT - 1 else a + 1
        F.append((a, a + 1, a + NT + 1, a + NT))

ztop_max = float(top.max())


def col(co):
    t = max(0.0, min(1.0, (co.z - SINK) / max(1.0, ztop_max - SINK)))
    # 山脚化入雾，山腰中墨，山脊焦墨
    if t < 0.13:
        k = smoothstep(0.0, 0.13, t)
        c = [C_PAPER[i] * (1 - k) + C_LIGHT[i] * k for i in range(3)]
    elif t < 0.34:
        k = smoothstep(0.13, 0.34, t)
        c = [C_LIGHT[i] * (1 - k) + C_MID[i] * k for i in range(3)]
    else:
        k = smoothstep(0.34, 0.92, t)
        c = [C_MID[i] * (1 - k) + C_DARK[i] * k for i in range(3)]
    # 横向岩层与墨点
    layer = math.sin(co.z * 1.05 + fbm((co.x, co.y, 6.1), 0.06, 2) * 2.8)
    c = [c[i] * (1.0 - 0.035 * layer) for i in range(3)]
    dot = fbm((co.x * 1.4, co.y * 2.2, 8.3), 0.34, 3)
    if dot > 0.26:
        w2 = min(0.9, (dot - 0.26) * 1.9) * smoothstep(0.10, 0.30, t)
        c = [c[i] * (1 - w2) + C_DARK[i] * w2 for i in range(3)]
    return tuple(max(0.0, min(1.0, q)) for q in c)


mesh_from("SM_ridge_main_l", V, F, col)
print("STEP3_OK", len(V), "verts, top_z=%.1f" % ztop_max,
      "x=[%.1f, %.1f]" % (float(sx[0]), float(sx[-1])))
