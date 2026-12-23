"""诊断：只保留高度渐变，关掉所有噪声笔触，看条纹是否消失。"""
import bpy
from mathutils import Vector

C_PAPER = (0.968, 0.932, 0.872)
C_DARK = (0.190, 0.198, 0.170)
C_MID = (0.430, 0.458, 0.395)
C_LIGHT = (0.665, 0.660, 0.580)


def smoothstep(a, b, v):
    t = max(0.0, min(1.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


for nm in ("SM_ridge_main_l",):
    ob = bpy.data.objects.get(nm)
    me = ob.data
    ca = me.color_attributes["Col"]
    zs = [v.co.z for v in me.vertices]
    lo, hi = min(zs), max(zs)
    for i, v in enumerate(me.vertices):
        t = (v.co.z - lo) / max(1e-4, hi - lo)
        if t < 0.30:
            k = smoothstep(0.0, 0.30, t)
            c = [C_PAPER[j] * (1 - k) + C_LIGHT[j] * k for j in range(3)]
        else:
            k = smoothstep(0.30, 1.0, t)
            c = [C_LIGHT[j] * (1 - k) + C_DARK[j] * k for j in range(3)]
        ca.data[i].color = (c[0], c[1], c[2], 1.0)

print("DIAG_PLAIN_OK")
