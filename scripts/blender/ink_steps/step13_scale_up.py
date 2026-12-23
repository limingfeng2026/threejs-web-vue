"""第13步：整体放大近景主体（树、民居），让画面不再小气。"""
import bpy


def bbox(objs):
    xs, ys, zs = [], [], []
    for ob in objs:
        for v in ob.data.vertices:
            xs.append(v.co.x)
            ys.append(v.co.y)
            zs.append(v.co.z)
    return (min(xs), max(xs), min(ys), max(ys), min(zs), max(zs))


def scale_group(objs, factor):
    if not objs:
        return
    x0, x1, y0, y1, z0, z1 = bbox(objs)
    px, py = (x0 + x1) * 0.5, (y0 + y1) * 0.5
    for ob in objs:
        for v in ob.data.vertices:
            co = v.co
            v.co = (px + (co.x - px) * factor,
                    py + (co.y - py) * factor,
                    z0 + (co.z - z0) * factor)
        ob.data.update()


# 每棵树单独放大，绕自身脚下缩放，不会穿地
for name in ("SM_tree_autumn", "SM_tree_autumn_b", "SM_tree_dead",
             "SM_tree_pine", "SM_tree_pine_b"):
    objs = [o for o in bpy.data.objects if o.name.startswith(name)]
    scale_group(objs, 1.12)

# 三栋民居按整栋放大，避免墙、顶、基座错位
# 民居维持原比例，放大后三栋会挤成一团

# 岸边岩石略微放大，跟主体比例协调
rocks = [o for o in bpy.data.objects if o.name.startswith("SM_rock")]
scale_group(rocks, 1.10)

print("STEP13_OK")
