p = r"D:\myTest\vue3-element-app\src\views\HouseScene\model.js"
s = open(p, encoding="utf-8").read()

subs = [
    ("  brick: 0xc5884b,\n  brickDark: 0xb0743c,\n  pillar: 0x8a3b2b,",
     "  brick: 0xb87a42,\n  brickDark: 0x9a6234,\n  pillar: 0x7c3222,"),
    ("  tile: 0x363b44,\n  tileRidge: 0x424852,",
     "  tile: 0x3a4049,\n  tileRidge: 0x474e58,"),
    ("const PLINTH_W = 16\nconst PLINTH_D = 10\nconst PLINTH_H = 1.35",
     "const PLINTH_W = 18\nconst PLINTH_D = 12\nconst PLINTH_H = 1.35"),
    ("      const lift = 0.62 * edge * edge * Math.pow(1 - t, 2.2)",
     "      const lift = 0.3 * edge * edge * Math.pow(1 - t, 3)"),
    ("  const count = 46\n  const slopeLen", "  const count = 68\n  const slopeLen"),
    ("  const geo = new THREE.BoxGeometry(0.12, 0.1, slopeLen * 0.98)",
     "  const geo = new THREE.BoxGeometry(0.072, 0.062, slopeLen * 0.98)"),
    ("    const y = EAVE_Y + t * RISE + 0.055 + 0.3 * edge * edge",
     "    const y = EAVE_Y + t * RISE + 0.04 + 0.16 * edge * edge"),
    ("  const y = EAVE_Y + 0.16\n  const count = 34", "  const y = EAVE_Y - 0.2\n  const count = 34"),
    ("  const stepW = 3.6", "  const stepW = 4.2"),
]

for a, b in subs:
    assert a in s, a[:50]
    s = s.replace(a, b)

open(p, "w", encoding="utf-8").write(s)
print("patched")
