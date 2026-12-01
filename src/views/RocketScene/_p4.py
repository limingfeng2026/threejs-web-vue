p = r"D:\myTest\vue3-element-app\src\views\RocketScene\index.vue"
s = open(p, encoding="utf-8").read()

def repl(a, b=""):
    global s
    assert a in s, "MISS: " + a[:60]
    s = s.replace(a, b)

repl("import { createRocketModel, buildPad, createSmokeTrail, createGroundSmoke } from './model.js'",
     "import { createRocketModel, buildPad } from './model.js'")

repl("""let smokeTrail = null
let groundSmoke = null
let smokeAcc = 0
""")

repl("""  smokeAcc = 0
  if (smokeTrail) smokeTrail.reset()
  if (groundSmoke) groundSmoke.set({ alpha: 0, spread: 0 })
""")

repl("""
  // 烟：台面积烟 + 拖尾烟柱
  smokeTrail = createSmokeTrail()
  groundSmoke = createGroundSmoke()
  scene.add(smokeTrail.object)
  scene.add(groundSmoke.object)
""")

repl("""        if (groundSmoke) {
          groundSmoke.set({ alpha: 0.72 * k, spread: 0.15 + k * 0.75, time: elapsed })
        }
        smokeAcc += step * 16
""")

repl("""        // 台面烟继续膨胀并逐渐散掉
        if (groundSmoke) {
          groundSmoke.set({ alpha: Math.max(0, 0.72 - span * 0.6), spread: 0.9 + span * 2.2, time: elapsed })
        }
        smokeAcc += step * (34 + span * 46)
""")

repl("""
      // 烟柱：从箭尾持续吐烟，烟留在世界坐标里，火箭爬走后就成了一条长柱
      if (smokeTrail) {
        while (smokeAcc >= 1) {
          smokeAcc -= 1
          smokeTrail.emit({ x: 0, y: rocket.position.y + 1.05, z: 0 }, 1, 0.5)
        }
        smokeTrail.update(step)
      }
""")

open(p, "w", encoding="utf-8").write(s)
print("smoke removed")
