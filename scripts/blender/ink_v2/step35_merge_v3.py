# 合并几何降 draw call：按类别 join，保留顶点色 Col，删掉已由 Water 接管的水面
import bpy
import os

OUT = r'D:\myTest\vue3-element-app\public\models\ink-landscape\autumn-river-v3.glb'
BLEND = r'D:\myTest\vue3-element-app\scripts\blender\ink_v2\autumn_river_v3.blend'


def meshes():
    return [o for o in bpy.data.objects if o.type == 'MESH']


def join(obj_names, name):
    objs = [bpy.data.objects[n] for n in obj_names if n in bpy.data.objects]
    if not objs:
        return
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    bpy.context.view_layer.objects.active.name = name


# 1. 水面交给 three 的 Water，模型里的水面与水纹全部删掉
drops = [o.name for o in meshes() if o.name.startswith('SM_water')]
print('drop water meshes', len(drops))
for n in drops:
    bpy.data.objects.remove(bpy.data.objects[n], do_unlink=True)

# 2. 房屋基座并进 body，body / roof 名字留给前端定位烟囱
for f in [o.name for o in meshes() if o.name.startswith('SM_house_') and o.name.endswith('_found')]:
    body = f.replace('_found', '_body')
    if body in bpy.data.objects:
        join([body, f], body)

# 3. 按类别合并其余实体
groups = {
    'SM_trees': ('SM_grove', 'SM_pine', 'SM_tree', 'SM_shoal_tree', 'SM_dead'),
    'SM_rocks': ('SM_front_rock',),
    'SM_boat': ('SM_boat',),
    'SM_grass': ('SM_grass',),
}
names = [o.name for o in meshes()]
buckets = {k: [] for k in groups}
terrain = []
for n in names:
    if n.endswith('_ol') or n.startswith('SM_house'):
        continue
    for gname, prefixes in groups.items():
        if any(n.startswith(p) for p in prefixes):
            buckets[gname].append(n)
            break
    else:
        if (n in ('SM_shoal', 'SM_river') or n.startswith('SM_ridge')
                or n.startswith('SM_bank_left') or n.startswith('SM_foot_bank')
                or n.startswith('SM_front_bank')):
            terrain.append(n)

for gname, objs in buckets.items():
    join(objs, gname)
join(terrain, 'SM_terrain')

# 4. 所有勾边壳并成一个，前端只按名字给一次深墨材质
join([o.name for o in meshes() if o.name.endswith('_ol')], 'SM_outline')

final = meshes()
print('final meshes', len(final))
print('names', sorted(o.name for o in final))

bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(
    filepath=OUT, export_format='GLB', export_apply=True, export_yup=True,
    use_selection=False, export_cameras=False, export_lights=False,
)
bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print('glb bytes', os.path.getsize(OUT))
print('MERGE_OK')
