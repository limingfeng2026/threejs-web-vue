"""探测参考图：尺寸、山体区域的颜色/亮度分布，为提取轮廓做准备。"""
import bpy
import numpy as np

PATH = r"C:\Users\yx-user\AppData\Local\Doubao\User Data\ClipboardTemp\390b626d-4b56-456b-90a6-a91b040f39d2.png"

img = bpy.data.images.load(PATH, check_existing=False)
W, H = img.size
arr = np.array(img.pixels[:], dtype=np.float32).reshape(H, W, 4)
# Blender 图像原点在左下，翻成"从上往下"便于按视觉坐标说话
arr = arr[::-1]

print("SIZE", W, H)

def sample(x, y):
    c = arr[min(H - 1, y), min(W - 1, x)]
    return tuple(round(float(v), 3) for v in c[:3])

for name, (x, y) in {
    "天空_右上": (1750, 80),
    "宣纸_右中": (1500, 700),
    "主山_峰顶": (560, 150),
    "主山_山腰": (450, 300),
    "主山_山脚雾": (500, 460),
    "远山灰": (900, 280),
    "民居_白墙": (230, 830),
    "民居_黑瓦": (250, 780),
    "秋树_红叶": (400, 700),
    "岸坡_土": (200, 950),
    "岩石_墨": (330, 1000),
    "江水_留白": (1100, 750),
    "题字_墨": (1790, 120),
}.items():
    print("COLOR", name, sample(x, y))

print("DONE")
