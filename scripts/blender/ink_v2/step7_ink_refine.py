# step7: 墨团树重做 + 水色留白 + 山体晕染重涂
import bpy, bmesh, math, random
from mathutils import Vector
from mathutils.noise import noise as mnoise

random.seed(20261223)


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
C_WATER = (0.898, 0.889, 0.870)
C_RIVER = (0.812, 0.856, 0.876)
C_SHOAL = (0.878, 0.818, 0.712)
C_GROUND = (0.856, 0.806, 0.716)
C_SOIL = (0.822, 0.770, 0.672)
C_ROCK = (0.612, 0.588, 0.536)
C_ROCK_D = (0.442, 0.428, 0.398)
C_ROOF = (0.238, 0.250, 0.268)
C_INK = (0.205, 0.222, 0.222)
C_MOSS = (0.255, 0.330, 0.290)
C_PINE = (0.222, 0.300, 0.255)
C_LEAF_RED = (0.812, 0.322, 0.148)

MAT = bpy.data.materials.get('MAT_ink')

# ---- 1. 清掉旧的锥形树/墨丛 ----
KEYS = ('grove', 'tree', 'pine', 'dead', 'maple', 'leaf', 'evergreen')
removed = 0
for o in list(bpy.data.objects):
    if o.type != 'MESH':
        continue
    low = o.name.lower()
    if any(k in low for k in KEYS):
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if me.users == 0:
            bpy.data.meshes.remove(me)
        removed += 1
print('removed_objs', removed)

# ---- 2. 墨团树生成 ----
def ink_tree(name, bx, by, h, spread, leaf_col, seed, nblob=5, trunk_ratio=0.55, jitter=1.0):
    rnd = random.Random(seed)
    th = h * trunk_ratio
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=True, segments=5,
        radius1=spread * 0.075, radius2=spread * 0.040, depth=th,
    )
    for v in bm.verts:
        v.co.z += th * 0.5
        v.co.x += bx
        v.co.y += by
    n_trunk = len(bm.verts)

    segs = []
    for _ in range(nblob):
        r = spread * rnd.uniform(0.30, 0.50)
        ang = rnd.uniform(0, math.tau)
        rr = spread * rnd.uniform(0.0, 0.62) * jitter
        cx = bx + math.cos(ang) * rr
        cy = by + math.sin(ang) * rr * 0.55
        cz = th * 0.92 + rnd.uniform(0.0, h - th * 0.7)
        tmp = bmesh.new()
        bmesh.ops.create_icosphere(tmp, subdivisions=1, radius=r)
        for v in tmp.verts:
            n = 1.0 + 0.28 * rnd.uniform(-1, 1) + 0.12 * fbm(v.co.x * 2.6, v.co.y * 2.6, v.co.z * 2.6)
            v.co.x = v.co.x * n + cx
            v.co.y = v.co.y * n + cy
            v.co.z = v.co.z * n * 0.66 + cz
        me_t = bpy.data.meshes.new('tmp_blob')
        tmp.to_mesh(me_t)
        tmp.free()
        start = len(bm.verts)
        bm.from_mesh(me_t)
        bpy.data.meshes.remove(me_t)
        shade = 0.86 + 0.26 * rnd.random()
        segs.append((start, len(bm.verts), tuple(cl(leaf_col[i] * shade) for i in range(3))))

    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    vcol = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    for i, v in enumerate(me.vertices):
        c = C_INK
        for (s, e, lc) in segs:
            if s <= i < e:
                c = lc
                break
        vcol.data[i].color = (*s2l(c), 1.0)
    bm.free()

    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if MAT:
        me.materials.append(MAT)
    return ob


# 远山脚墨丛（矮，纯墨团）
grove_n = 0
for i in range(36):
    x = -104 + i * 7.4 + random.uniform(-2.6, 2.6)
    y = 208 + random.uniform(-4, 5)
    base = 2.0 + random.uniform(-0.6, 1.0)
    ink_tree(f'SM_grove_{i:02d}', x, y, 7.0 + random.uniform(-1.5, 3.0),
             spread=3.4 + random.uniform(-0.6, 1.2),
             leaf_col=mix(C_MOSS, C_INK, random.uniform(0.15, 0.6)),
             seed=900 + i, nblob=random.randint(3, 5), trunk_ratio=0.30)
    grove_n += 1

# 沙洲树（稍高，带长干）
for i, (sx, sy, sh) in enumerate([(96, 128, 13), (112, 136, 11), (86, 140, 12), (124, 124, 10)]):
    ink_tree(f'SM_shoal_tree_{i}', sx, sy, sh, spread=sh * 0.42,
             leaf_col=mix(C_PINE, C_INK, 0.2), seed=1200 + i,
             nblob=random.randint(4, 6), trunk_ratio=0.62)

# 左岸红枫：多而小的叶团
for tag, (hx, hy, hh) in {
    'SM_tree_red': (-58, 62, 26),
    'SM_tree_red_s': (-74, 50, 17),
}.items():
    ink_tree(tag, hx, hy, hh, spread=hh * 0.40, leaf_col=C_LEAF_RED,
             seed=hash(tag) % 1000, nblob=16, trunk_ratio=0.46, jitter=1.35)

# 常绿 / 枯树
ink_tree('SM_pine_a', -88, 66, 20, spread=7.0, leaf_col=C_PINE, seed=77, nblob=6, trunk_ratio=0.55)
ink_tree('SM_pine_b', -46, 74, 17, spread=6.0, leaf_col=mix(C_PINE, C_INK, 0.3), seed=78, nblob=5, trunk_ratio=0.58)
ink_tree('SM_dead_a', -70, 72, 18, spread=5.4, leaf_col=C_INK, seed=79, nblob=0, trunk_ratio=1.0)
ink_tree('SM_dead_b', -36, 58, 14, spread=4.2, leaf_col=C_INK, seed=80, nblob=0, trunk_ratio=1.0)
# 右侧沙洲边小屋旁小树
ink_tree('SM_tree_r_a', 74, 118, 15, spread=5.6, leaf_col=mix(C_PINE, C_INK, 0.15), seed=81, nblob=5, trunk_ratio=0.6)
ink_tree('SM_tree_r_b', 92, 110, 12, spread=4.6, leaf_col=C_LEAF_RED, seed=82, nblob=9, trunk_ratio=0.5)

print('trees_built', grove_n + 12)

# ---- 3. 重涂现有对象颜色 ----
def repaint(ob, fn):
    me = ob.data
    ca = me.color_attributes.get('Col')
    if ca is None:
        ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    if ca.domain != 'POINT':
        return False
    mw = ob.matrix_world
    for i, v in enumerate(me.vertices):
        ca.data[i].color = (*s2l(fn((mw @ v.co), i)), 1.0)
    return True


zs = {}
for o in bpy.data.objects:
    if o.type == 'MESH':
        zz = [(o.matrix_world @ v.co).z for v in o.data.vertices]
        if zz:
            zs[o.name] = (min(zz), max(zz))

RIDGE_BASE = {
    'sm_ridge_far3': (0.760, 0.830, 0.790),
    'sm_ridge_far2': (0.640, 0.745, 0.700),
    'sm_ridge_main': (0.412, 0.556, 0.482),
    'sm_ridge_right': (0.545, 0.645, 0.585),
}

for o in list(bpy.data.objects):
    if o.type != 'MESH':
        continue
    n = o.name.lower()
    if 'ridge' in n:
        z0, z1 = zs[o.name]
        rng = max(z1 - z0, 0.001)
        base = None
        for k, v in RIDGE_BASE.items():
            if n.startswith(k):
                base = s2l(v)
                break
        if base is None:
            continue
        def f(co, i, base=base, z0=z0, rng=rng):
            t = cl((co.z - z0) / rng)
            t = t ** 0.72
            c = mix(mix(base, s2l(PAPER), 0.52), base, t)
            k = 1.0 + 0.13 * fbm(co.x * 0.09, co.y * 0.09, co.z * 0.12)
            return tuple(cl(v * k) for v in c)
        repaint(o, f)
    elif n.startswith('sm_water'):
        repaint(o, lambda co, i: C_WATER)
    elif n.startswith('sm_river'):
        repaint(o, lambda co, i: C_RIVER)
    elif n.startswith('sm_shoal'):
        z0, z1 = zs[o.name]
        rng = max(z1 - z0, 0.001)
        def f(co, i, z0=z0, rng=rng):
            t = cl((co.z - z0) / rng)
            c = mix(mix(C_SHOAL, s2l(PAPER), 0.42), C_SHOAL, t ** 0.8)
            k = 1.0 + 0.06 * fbm(co.x * 0.22, co.y * 0.22, co.z * 0.3)
            return tuple(cl(v * k) for v in c)
        repaint(o, f)
    elif 'bank' in n:
        z0, z1 = zs[o.name]
        rng = max(z1 - z0, 0.001)
        def f(co, i, z0=z0, rng=rng):
            t = cl((co.z - z0) / rng)
            c = mix(mix(C_SOIL, s2l(PAPER), 0.30), C_GROUND, t)
            k = 1.0 + 0.07 * fbm(co.x * 0.2, co.y * 0.2, co.z * 0.25)
            return tuple(cl(v * k) for v in c)
        repaint(o, f)
    elif n.startswith('sm_front_rock'):
        base = C_ROCK if ('_d' in n or o.name.endswith(('1', '3', '5'))) else C_ROCK_D
        def f(co, i, base=base):
            k = 1.0 + 0.10 * fbm(co.x * 0.5, co.y * 0.5, co.z * 0.5)
            return tuple(cl(v * k) for v in base)
        repaint(o, f)
    elif n.endswith('_roof') or '_roof' in n:
        repaint(o, lambda co, i: C_ROOF)
    elif n.startswith('sm_grass'):
        repaint(o, lambda co, i: mix(C_MOSS, C_INK, 0.35))

print('repaint_done')

# ---- 4. 渲染 + 导出 ----
sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 64
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Base Contrast'
sc.view_settings.exposure = 0.18
sc.render.resolution_x = 1920
sc.render.resolution_y = 1080
sc.render.filepath = r'C:\Users\yx-user\AppData\Local\Temp\ink\v2_p7.png'
bpy.ops.render.render(write_still=True)
print('render_ok')

bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(
    filepath=r'D:\myTest\vue3-element-app\public\models\ink-landscape\autumn-river-v2.glb',
    export_format='GLB',
    export_apply=True,
    export_yup=True,
    use_selection=False,
    export_cameras=False,
    export_lights=False,
)
bpy.ops.wm.save_as_mainfile(
    filepath=r'D:\myTest\vue3-element-app\scripts\blender\ink_v2\autumn_river_v2.blend'
)
print('STEP7_OK')
