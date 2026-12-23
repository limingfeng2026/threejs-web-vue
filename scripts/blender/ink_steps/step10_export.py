"""第10步：存盘并导出 GLB（材质临时切成 Principled，让顶点色正确写入 COLOR_0）。"""
import os

import bpy

def s2l(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


m = bpy.data.materials["MAT_ink"]
nt = m.node_tree
nt.nodes.clear()
out = nt.nodes.new("ShaderNodeOutputMaterial")
out.location = (400, 0)
bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
bsdf.location = (120, 0)
bsdf.inputs["Roughness"].default_value = 1.0
bsdf.inputs["Metallic"].default_value = 0.0
attr = nt.nodes.new("ShaderNodeAttribute")
attr.attribute_type = "GEOMETRY"
attr.attribute_name = "Col"
attr.location = (-140, 0)
nt.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

SKIP = ("SM_ring_hill",)

for ob in bpy.data.objects:
    ok = ob.type == "MESH" and ob.name.startswith("SM_")
    ok = ok and not ob.name.startswith(SKIP)
    ob.select_set(ok)

dest_dir = r"D:\myTest\vue3-element-app\public\models\ink-landscape"
os.makedirs(dest_dir, exist_ok=True)
glb = os.path.join(dest_dir, "autumn-river.glb")

bpy.ops.export_scene.gltf(
    filepath=glb,
    export_format="GLB",
    use_selection=True,
    export_yup=True,
    export_apply=True,
    export_materials="EXPORT",
    export_cameras=False,
    export_lights=False,
)
bpy.ops.wm.save_as_mainfile(filepath=r"C:\Users\yx-user\AppData\Local\Temp\ink\autumn_v3.blend")
print("EXPORT_OK", glb, os.path.getsize(glb))
