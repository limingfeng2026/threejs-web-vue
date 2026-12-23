# step8: 墨点更细碎更圆 + 树冠结构 + 沙洲/山色回收
import bpy, bmesh, math, random
from mathutils import Vector
from mathutils.noise import noise as mnoise

random.seed(771223)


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


PAPER = (0.905, 0.868, 0.808)
C_WATER = (0.892, 0.884, 0.868)
C_SHOAL = (0.868, 0.800, 0.686)
C_MAIN = (0.470, 0.598, 0.530)
C_INK = (0.205, 0.222, 0.222)
C_MOSS = (0.255, 0.330, 0.290)
C_PINE = (0.222, 0.300, 0.255)
C_LEAF_RED = (0.800, 0.365, 0.180)

MAT = bpy.data.materials.get('MAT_ink')

# ---- 1. 清旧树 ----
for o in list(bpy.data.objects):
    if o.type != 'MESH':
        continue
    low = o.name.lower()
    if any(k in low for k in ('grove', 'tree', 'pine', 'dead', 'maple', 'leaf', 'evergreen')):
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)

# ---- 2. 树枝 + 细碎墨球 ----
def add_blob(bm, cx, cy, cz, r, rnd, squash=0.68, amp=0.26):
    tmp = bmesh.new()
    bmesh.ops.create_icosphere(tmp, subdivisions=2, radius=r)
    for v in tmp.verts:
        n = 1.0 + amp * rnd.uniform(-1, 1) + 0.13 * fbm(v.co.x * 2.4, v.co.y * 2.4, v.co.z * 2.4)
        v.co.x = v.co.x * n + cx
        v.co.y = v.co.y * n + cy
        v.co.z = v.co.z * n * squash + cz
    m = bpy.data.meshes.new('tmp_blob')
    tmp.to_mesh(m)
    tmp.free()
    start = len(bm.verts)
    bm.from_mesh(m)
    bpy.data.meshes.remove(m)
    return start, len(bm.verts)


def add_branch(bm, x0, y0, z0, x1, y1, z1, r0, r1, seg=4):
    d = Vector((x1 - x0, y1 - y0, z1 - z0))
    ln = d.length or 0.01
    tmp = bmesh.new()
    bmesh.ops.create_cone(tmp, cap_ends=True, cap_tris=True, segments=seg,
                          radius1=r0, radius2=r1, depth=ln)
    for v in tmp.verts:
        v.co.z += ln * 0.5
        v.co.x += x0
        v.co.y += y0
        v.co.z += z0
    if d.x or d.y:
        ang = math.atan2(d.y, d.x) - math.pi / 2
        for v in tmp.verts:
            px, py = v.co.x - x0, v.co.y - y0
            v.co.x = x0 + px * math.cos(ang) - py * math.sin(ang)
            v.co.y = y0 + px * math.sin(ang) + py * math.cos(ang)
    m = bpy.data.meshes.new('tmp_br')
    tmp.to_mesh(m)
    tmp.free()
    start = len(bm.verts)
    bm.from_mesh(m)
    bpy.data.meshes.remove(m)
    return start, len(bm.verts)


def ink_tree(name, bx, by, h, crown_w, crown_h, leaf_col, seed,
             nblob=10, blob_mul=0.22, trunk_ratio=0.5, branch=3, bark=C_INK, squash=0.68):
    rnd = random.Random(seed)
    bm = bmesh.new()
    tr_h = h * trunk_ratio
    segs = []
    s, e = add_branch(bm, bx, by, 0, bx + rnd.uniform(-0.4, 0.4), by + rnd.uniform(-0.3, 0.3),
                      tr_h, crown_w * 0.10, crown_w * 0.045, seg=5)
    segs.append((s, e, bark))
    # 分叉
    for _ in range(branch):
        ang = rnd.uniform(0, math.tau)
        rr = crown_w * rnd.uniform(0.20, 0.46)
        s, e = add_branch(bm, bx, by, tr_h * rnd.uniform(0.72, 0.98),
                          bx + math.cos(ang) * rr, by + math.sin(ang) * rr,
                          tr_h + (h - tr_h) * rnd.uniform(0.30, 0.72),
                          crown_w * 0.045, crown_w * 0.014, seg=4)
        segs.append((s, e, bark))
    # 叶团：冠幅内多层散布
    for _ in range(nblob):
        ang = rnd.uniform(0, math.tau)
        rr = crown_w * (rnd.random() ** 0.62) * 0.52
        cx = bx + math.cos(ang) * rr
        cy = by + math.sin(ang) * rr * 0.55
        cz = tr_h + (h - tr_h) * (0.10 + 0.88 * rnd.random() ** 0.85)
        r = crown_w * blob_mul * rnd.uniform(0.65, 1.35)
        s, e = add_blob(bm, cx, cy, cz, r, rnd, squash=squash)
        shade = 0.80 + 0.34 * rnd.random()
        segs.append((s, e, tuple(cl(leaf_col[i] * shade) for i in range(3))))

    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    vc = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    for i, v in enumerate(me.vertices):
        c = bark
        for (s2, e2, lc) in segs:
            if s2 <= i < e2:
                c = lc
                break
        vc.data[i].color = (*s2l(c), 1.0)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if MAT:
        me.materials.append(MAT)
    return ob


# 远山脚墨丛：矮、密、细点
for i in range(44):
    x = -108 + i * 6.1 + random.uniform(-2.2, 2.2)
    y = 209 + random.uniform(-5, 6)
    hh = 6.0 + random.uniform(-1.6, 3.4)
    ink_tree(f'SM_grove_{i:02d}', x, y, hh, crown_w=hh * 0.72, crown_h=hh * 0.55,
             leaf_col=mix(C_MOSS, C_INK, random.uniform(0.20, 0.68)),
             seed=1900 + i, nblob=random.randint(4, 7), blob_mul=0.22,
             trunk_ratio=0.26, branch=1, squash=0.72)

# 沙洲树
for i, (sx, sy, sh) in enumerate([(96, 128, 14), (112, 136, 11), (86, 140, 12), (124, 124, 10)]):
    ink_tree(f'SM_shoal_tree_{i}', sx, sy, sh, crown_w=sh * 0.40, crown_h=sh * 0.4,
             leaf_col=mix(C_PINE, C_INK, 0.18), seed=2200 + i,
             nblob=8, blob_mul=0.20, trunk_ratio=0.58, branch=2)

# 左岸红枫：冠幅大、叶团密而小
ink_tree('SM_tree_red', -58, 62, 27, crown_w=17.0, crown_h=15.0, leaf_col=C_LEAF_RED,
         seed=331, nblob=34, blob_mul=0.115, trunk_ratio=0.44, branch=4)
ink_tree('SM_tree_red_s', -74, 50, 18, crown_w=11.0, crown_h=10.0, leaf_col=C_LEAF_RED,
         seed=332, nblob=22, blob_mul=0.115, trunk_ratio=0.42, branch=3)

# 常绿 / 枯树
ink_tree('SM_pine_a', -88, 66, 20, crown_w=8.0, crown_h=8.5, leaf_col=C_PINE,
         seed=337, nblob=9, blob_mul=0.19, trunk_ratio=0.52, branch=2, squash=0.8)
ink_tree('SM_pine_b', -46, 74, 17, crown_w=7.0, crown_h=7.0, leaf_col=mix(C_PINE, C_INK, 0.3),
         seed=338, nblob=7, blob_mul=0.19, trunk_ratio=0.56, branch=2, squash=0.8)
ink_tree('SM_dead_a', -70, 72, 18, crown_w=7.0, crown_h=1, leaf_col=C_INK,
         seed=339, nblob=0, trunk_ratio=1.0, branch=5)
ink_tree('SM_dead_b', -36, 58, 14, crown_w=5.4, crown_h=1, leaf_col=C_INK,
         seed=340, nblob=0, trunk_ratio=1.0, branch=4)
ink_tree('SM_tree_r_a', 74, 118, 15, crown_w=6.0, crown_h=6.0,
         leaf_col=mix(C_PINE, C_INK, 0.12), seed=341, nblob=7, blob_mul=0.20,
         trunk_ratio=0.58, branch=2)
ink_tree('SM_tree_r_b', 92, 110, 12, crown_w=5.6, crown_h=5.0, leaf_col=C_LEAF_RED,
         seed=342, nblob=10, blob_mul=0.15, trunk_ratio=0.46, branch=2)

print('trees_ok')

# ---- 3. 回收水/沙洲/山色 ----
def repaint(ob, fn):
    me = ob.data
    ca = me.color_attributes.get('Col')
    if ca is None or ca.domain != 'POINT':
        return
    mw = ob.matrix_world
    for i, v in enumerate(me.vertices):
        ca.data[i].color = (*s2l(fn(mw @ v.co, i)), 1.0)


zr = {}
for o in bpy.data.objects:
    if o.type == 'MESH':
        zz = [(o.matrix_world @ v.co).z for v in o.data.vertices]
        if zz:
            zr[o.name] = (min(zz), max(zz))

RIDGE_BASE = {
    'sm_ridge_far3': (0.780, 0.845, 0.808),
    'sm_ridge_far2': (0.665, 0.765, 0.720),
    'sm_ridge_main': C_MAIN,
    'sm_ridge_right': (0.560, 0.658, 0.600),
}

for o in list(bpy.data.objects):
    if o.type != 'MESH':
        continue
    n = o.name.lower()
    if 'ridge' in n:
        base = None
        for k, v in RIDGE_BASE.items():
            if n.startswith(k):
                base = s2l(v)
                break
        if base is None:
            continue
        z0, z1 = zr[o.name]
        rng = max(z1 - z0, 0.001)

        def f(co, i, base=base, z0=z0, rng=rng):
            t = cl((co.z - z0) / rng) ** 0.72
            c = mix(mix(base, s2l(PAPER), 0.50), base, t)
            k = 1.0 + 0.14 * fbm(co.x * 0.085, co.y * 0.085, co.z * 0.11)
            return tuple(cl(v * k) for v in c)
        repaint(o, f)
    elif n.startswith('sm_water'):
        repaint(o, lambda co, i: C_WATER)
    elif n.startswith('sm_shoal'):
        z0, z1 = zr[o.name]
        rng = max(z1 - z0, 0.001)

        def f(co, i, z0=z0, rng=rng):
            t = cl((co.z - z0) / rng)
            c = mix(mix(C_SHOAL, s2l(PAPER), 0.34), C_SHOAL, t ** 0.8)
            k = 1.0 + 0.07 * fbm(co.x * 0.2, co.y * 0.2, co.z * 0.3)
            return tuple(cl(v * k) for v in c)
        repaint(o, f)

print('repaint_ok')

# ---- 4. 渲染 + 导出 ----
sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.view_settings.exposure = 0.16
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p8.png'
bpy.ops.render.render(write_still=True)

bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(
    filepath=r'D:\myTest\vue3-element-app\public\models\ink-landscape\autumn-river-v2.glb',
    export_format='GLB', export_apply=True, export_yup=True,
    use_selection=False, export_cameras=False, export_lights=False,
)
bpy.ops.wm.save_as_mainfile(
    filepath=r'D:\myTest\vue3-element-app\scripts\blender\ink_v2\autumn_river_v2.blend')
print('STEP8_OK')
