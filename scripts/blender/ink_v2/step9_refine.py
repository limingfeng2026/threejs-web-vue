# step9: 枯树/红枫修正 + 屋顶瓦垄 + 墨线勾边壳
import bpy, bmesh, math, random
from mathutils import Vector
from mathutils.noise import noise as mnoise

random.seed(9912)


def s2l(c):
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c)


def cl(v):
    return 0.0 if v < 0 else (1.0 if v > 1 else v)


def mix(a, b, t):
    t = cl(t)
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def fbm(x, y, z, oct=3):
    v, amp, f = 0.0, 0.5, 1.0
    for _ in range(oct):
        v += amp * mnoise(Vector((x * f, y * f, z * f)))
        amp *= 0.5
        f *= 2.0
    return v


C_INK = (0.205, 0.222, 0.222)
C_BARK = (0.262, 0.232, 0.205)
C_PINE = (0.222, 0.300, 0.255)
C_LEAF_RED = (0.800, 0.365, 0.180)
C_OL = (0.235, 0.248, 0.245)
MAT = bpy.data.materials.get('MAT_ink')
OL_MAT = bpy.data.materials.get('MAT_outline')
if OL_MAT is None:
    OL_MAT = bpy.data.materials.new('MAT_outline')
    OL_MAT.use_nodes = True
    bsdf = next((n for n in OL_MAT.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf:
        bsdf.inputs['Base Color'].default_value = (*s2l(C_OL), 1.0)
        bsdf.inputs['Roughness'].default_value = 1.0


def add_blob(bm, cx, cy, cz, r, rnd, squash=0.68, amp=0.26):
    tmp = bmesh.new()
    bmesh.ops.create_icosphere(tmp, subdivisions=2, radius=r)
    for v in tmp.verts:
        n = 1.0 + amp * rnd.uniform(-1, 1) + 0.13 * fbm(v.co.x * 2.4, v.co.y * 2.4, v.co.z * 2.4)
        v.co.x = v.co.x * n + cx
        v.co.y = v.co.y * n + cy
        v.co.z = v.co.z * n * squash + cz
    m = bpy.data.meshes.new('tb')
    tmp.to_mesh(m)
    tmp.free()
    s = len(bm.verts)
    bm.from_mesh(m)
    bpy.data.meshes.remove(m)
    return s, len(bm.verts)


def add_tube(bm, p0, p1, r0, r1, seg=4):
    d = Vector(p1) - Vector(p0)
    ln = d.length or 0.01
    tmp = bmesh.new()
    bmesh.ops.create_cone(tmp, cap_ends=True, cap_tris=True, segments=seg,
                          radius1=r0, radius2=r1, depth=ln)
    for v in tmp.verts:
        v.co.z += ln * 0.5
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    for v in tmp.verts:
        v.co = q @ v.co + Vector(p0)
    m = bpy.data.meshes.new('tt')
    tmp.to_mesh(m)
    tmp.free()
    s = len(bm.verts)
    bm.from_mesh(m)
    bpy.data.meshes.remove(m)
    return s, len(bm.verts)


def build(name, bm, segs, mat=MAT):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    vc = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    for i in range(len(me.vertices)):
        c = C_INK
        for (s, e, lc) in segs:
            if s <= i < e:
                c = lc
                break
        vc.data[i].color = (*s2l(c), 1.0)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if mat:
        me.materials.append(mat)
    return ob


# ---- 1. 重建枯树：主干 + 多级分叉，明显可见 ----
for o in list(bpy.data.objects):
    if o.type == 'MESH' and ('dead' in o.name.lower() or 'tree_red' in o.name.lower()):
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)


def dead_tree(name, bx, by, h, seed, trunk_r):
    rnd = random.Random(seed)
    bm = bmesh.new()
    segs = []
    top = (bx + rnd.uniform(-0.5, 0.5), by + rnd.uniform(-0.4, 0.4), h * 0.62)
    s, e = add_tube(bm, (bx, by, 0), top, trunk_r, trunk_r * 0.46, seg=5)
    segs.append((s, e, C_BARK))
    for _ in range(7):
        ang = rnd.uniform(0, math.tau)
        t = rnd.uniform(0.30, 0.92)
        base = (bx + (top[0] - bx) * t, by + (top[1] - by) * t, h * 0.62 * t)
        ln = h * rnd.uniform(0.24, 0.44)
        tip = (base[0] + math.cos(ang) * ln * 0.82, base[1] + math.sin(ang) * ln * 0.55,
               base[2] + ln * rnd.uniform(0.55, 1.05))
        s, e = add_tube(bm, base, tip, trunk_r * 0.40, trunk_r * 0.14, seg=4)
        segs.append((s, e, C_BARK))
        if rnd.random() < 0.55:
            tip2 = (tip[0] + rnd.uniform(-1.6, 1.6), tip[1] + rnd.uniform(-1.3, 1.3),
                    tip[2] + ln * rnd.uniform(0.28, 0.55))
            s, e = add_tube(bm, tip, tip2, trunk_r * 0.14, trunk_r * 0.05, seg=3)
            segs.append((s, e, C_BARK))
    return build(name, bm, segs)


dead_tree('SM_dead_a', -71, 73, 19, 71, 1.05)
dead_tree('SM_dead_b', -37, 59, 15, 72, 0.85)


def leaf_tree(name, bx, by, h, crown_w, leaf_col, seed, nblob, blob_mul, trunk_ratio, branch):
    rnd = random.Random(seed)
    bm = bmesh.new()
    tr = h * trunk_ratio
    segs = []
    top = (bx + rnd.uniform(-0.6, 0.6), by + rnd.uniform(-0.5, 0.5), tr)
    s, e = add_tube(bm, (bx, by, 0), top, crown_w * 0.10, crown_w * 0.038, seg=5)
    segs.append((s, e, C_BARK))
    for _ in range(branch):
        ang = rnd.uniform(0, math.tau)
        rr = crown_w * rnd.uniform(0.16, 0.40)
        base = (bx + (top[0] - bx) * 0.6, by + (top[1] - by) * 0.6, tr * 0.8)
        tip = (base[0] + math.cos(ang) * rr, base[1] + math.sin(ang) * rr, tr + (h - tr) * rnd.uniform(0.35, 0.8))
        s, e = add_tube(bm, base, tip, crown_w * 0.045, crown_w * 0.014, seg=4)
        segs.append((s, e, C_BARK))
    for _ in range(nblob):
        ang = rnd.uniform(0, math.tau)
        rr = crown_w * (rnd.random() ** 0.60) * 0.50
        cx = bx + math.cos(ang) * rr
        cy = by + math.sin(ang) * rr * 0.52
        cz = tr * 0.92 + (h - tr) * (0.06 + 0.94 * rnd.random() ** 0.85)
        r = crown_w * blob_mul * rnd.uniform(0.62, 1.4)
        s, e = add_blob(bm, cx, cy, cz, r, rnd)
        shade = 0.78 + 0.36 * rnd.random()
        segs.append((s, e, tuple(cl(leaf_col[i] * shade) for i in range(3))))
    return build(name, bm, segs)


# 红枫：干更低、叶从低处铺起
leaf_tree('SM_tree_red', -58, 62, 27, 18.0, C_LEAF_RED, 431, 40, 0.104, 0.30, 4)
leaf_tree('SM_tree_red_s', -74, 50, 18, 11.5, C_LEAF_RED, 432, 24, 0.106, 0.28, 3)
print('trees_fixed')

# ---- 2. 屋顶瓦垄 ----
for o in bpy.data.objects:
    if o.type != 'MESH' or 'roof' not in o.name.lower():
        continue
    me = o.data
    ca = me.color_attributes.get('Col')
    if ca is None or ca.domain != 'POINT':
        continue
    xs = [(o.matrix_world @ v.co).x for v in me.vertices]
    x0 = min(xs)
    base = tuple(ca.data[0].color[:3])
    for i, v in enumerate(me.vertices):
        wx = (o.matrix_world @ v.co).x
        k = 1.0 + 0.26 * (0.5 + 0.5 * math.sin((wx - x0) * 1.35)) + 0.04 * fbm(wx * 1.2, 0, 0)
        ca.data[i].color = (*tuple(cl(base[j] * k) for j in range(3)), 1.0)
print('roof_tiles')

# ---- 3. 墨线勾边壳 ----
THICK = {
    'ridge': 0.85, 'house': 0.42, 'boat': 0.30,
    'front_rock': 0.42, 'bank': 0.55, 'shoal': 0.42,
}


def make_outline(ob, thick):
    me = ob.data.copy()
    me.name = ob.name + '_ol'
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    for v in bm.verts:
        v.co = v.co + v.normal * thick
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    while me.color_attributes:
        me.color_attributes.remove(me.color_attributes[0])
    ol = bpy.data.objects.new(ob.name + '_ol', me)
    ol.matrix_world = ob.matrix_world.copy()
    bpy.context.scene.collection.objects.link(ol)
    me.materials.clear()
    me.materials.append(OL_MAT)
    return ol


# 清掉旧描边壳
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.name.endswith('_ol'):
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)

made = 0
for o in list(bpy.data.objects):
    if o.type != 'MESH':
        continue
    n = o.name.lower()
    if n.endswith('_ol'):
        continue
    th = None
    for k, v in THICK.items():
        if k in n:
            th = v
            break
    if th is None:
        continue
    if 'water' in n or 'river' in n or 'grass' in n or 'grove' in n:
        continue
    make_outline(o, th)
    made += 1
print('outline_made', made)

# ---- 4. 渲染 + 导出 ----
sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.view_settings.exposure = 0.16
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p9.png'
bpy.ops.render.render(write_still=True)

bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(
    filepath=r'D:\myTest\vue3-element-app\public\models\ink-landscape\autumn-river-v2.glb',
    export_format='GLB', export_apply=True, export_yup=True,
    use_selection=False, export_cameras=False, export_lights=False,
)
bpy.ops.wm.save_as_mainfile(
    filepath=r'D:\myTest\vue3-element-app\scripts\blender\ink_v2\autumn_river_v2.blend')
print('STEP9_OK')
