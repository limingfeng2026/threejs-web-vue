# step27: 船不再生成外扩勾边壳（会出黑片），改用深色舷口条
import bpy

removed = 0
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.name.startswith('SM_boat') and o.name.endswith('_ol'):
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)
        removed += 1

# 舷口条加深，充当船的轮廓线
C_ROOF = (0.238, 0.250, 0.268)


def s2l(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


rim = bpy.data.objects.get('SM_boat_rim')
if rim:
    ca = rim.data.color_attributes.get('Col')
    lin = s2l((C_ROOF[0] * 0.34, C_ROOF[1] * 0.34, C_ROOF[2] * 0.34))
    for i in range(len(rim.data.vertices)):
        ca.data[i].color = (lin[0], lin[1], lin[2], 1.0)
    print('rim recolored')

# hull 顶部一圈压深，形成描边感
hull = bpy.data.objects.get('SM_boat_hull')
if hull:
    me = hull.data
    ca = me.color_attributes.get('Col')
    zs = [v.co.z for v in me.vertices]
    zmax = max(zs)
    base = (0.465, 0.380, 0.285)
    linb = s2l(base)
    lind = s2l((base[0] * 0.48, base[1] * 0.48, base[2] * 0.48))
    for i, v in enumerate(me.vertices):
        t = min(1.0, max(0.0, (v.co.z - (zmax - 0.55)) / 0.55))
        t = t * t
        c = [linb[k] * (1 - t) + lind[k] * t for k in range(3)]
        ca.data[i].color = (c[0], c[1], c[2], 1.0)
    print('hull top darkened')

sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p27.png'
bpy.ops.render.render(write_still=True)
print('STEP27_OK removed', removed)
