"""顺序重放所有建模步骤，并保存 .blend，避免崩溃丢进度。"""
import os
import runpy

BASE = r"D:\myTest\vue3-element-app\scripts\blender\ink_steps"
ORDER = [
    "step0_camera.py",
    "step0b_emission.py",
    "step1b_terrace.py",
    "step2b_ridge.py",
    "step3g_ridge.py",
    "step4c_far.py",
]

for f in ORDER:
    p = os.path.join(BASE, f)
    try:
        runpy.run_path(p, run_name="__main__")
        print("REPLAY_OK", f)
    except Exception as exc:
        print("REPLAY_FAIL", f, repr(exc))

import bpy

bpy.ops.wm.save_as_mainfile(filepath=r"C:\Users\yx-user\AppData\Local\Temp\ink\autumn_v2.blend")
print("SAVED", len(bpy.data.objects))
