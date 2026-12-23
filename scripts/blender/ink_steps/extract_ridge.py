"""从参考图自动扫描主山脊线与山体色，输出可直接喂给建模的轮廓点。"""
import bpy
import numpy as np

PATH = r"C:\Users\yx-user\AppData\Local\Doubao\User Data\ClipboardTemp\390b626d-4b56-456b-90a6-a91b040f39d2.png"

img = bpy.data.images.load(PATH, check_existing=False)
W, H = img.size
a = np.array(img.pixels[:], dtype=np.float32).reshape(H, W, 4)[::-1]
rgb = a[:, :, :3]
lum = rgb[:, :, 0] * 0.30 + rgb[:, :, 1] * 0.59 + rgb[:, :, 2] * 0.11

print("SIZE", W, H)
print("PAPER_LUM", round(float(np.median(lum[H - 200:H - 40, W - 400:W - 40])), 4))

# ---- 主山脊线：逐列自上而下找第一个"明显暗于纸"的像素
THRESH = 0.80
X0, X1 = int(W * 0.05), int(W * 0.44)
YS, YE = int(H * 0.03), int(H * 0.60)
ridge = []
for x in range(X0, X1, 6):
    col = lum[YS:YE, x]
    idx = np.argmax(col < THRESH)
    y = YS + int(idx) if col[idx] < THRESH else None
    ridge.append((x, y))

pts = [(x, y) for x, y in ridge if y is not None]
print("RIDGE_POINTS", len(pts))
if pts:
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    print("RIDGE_X", min(xs), max(xs))
    print("RIDGE_Y", min(ys), max(ys))
    step = max(1, len(pts) // 24)
    print("RIDGE_SAMPLES", [(x, y) for x, y in pts[::step]])

# ---- 山体主色（取山腰暗部与亮部各一档）
band = lum[int(H * 0.18):int(H * 0.42), int(W * 0.10):int(W * 0.42)]
band_rgb = rgb[int(H * 0.18):int(H * 0.42), int(W * 0.10):int(W * 0.42)]
dark = band_rgb[band < 0.35]
mid = band_rgb[(band >= 0.35) & (band < 0.62)]
light = band_rgb[(band >= 0.62) & (band < 0.80)]
for nm, sel in (("DARK", dark), ("MID", mid), ("LIGHT", light)):
    if len(sel):
        m = sel.mean(axis=0)
        print("MOUNTAIN_%s" % nm, len(sel), tuple(round(float(v), 3) for v in m))

# ---- 纸色 / 水面
print("PAPER", tuple(round(float(v), 3) for v in rgb[H - 120:H - 60, W - 300:W - 100].reshape(-1, 3).mean(axis=0)))
print("WATER", tuple(round(float(v), 3) for v in rgb[int(H*0.72):int(H*0.80), int(W*0.55):int(W*0.70)].reshape(-1, 3).mean(axis=0)))
print("DONE")
