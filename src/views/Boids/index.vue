<template>
  <div class="boids-stage">
    <div ref="container" class="boids-canvas"></div>

    <header class="boids-head">
      <div class="eyebrow">EMERGENCE / BOID FLOCK</div>
      <h1>{{ t('boids.title') }}</h1>
      <p>{{ t('boids.desc') }}</p>
    </header>

    <section class="boids-panel">
      <div class="row">
        <div class="row-head">
          <span>{{ t('boids.alignment') }}</span>
          <i>{{ alignment.toFixed(2) }}</i>
        </div>
        <el-slider v-model="alignment" :min="0" :max="2" :step="0.05" size="small" />
      </div>
      <div class="row">
        <div class="row-head">
          <span>{{ t('boids.cohesion') }}</span>
          <i>{{ cohesion.toFixed(2) }}</i>
        </div>
        <el-slider v-model="cohesion" :min="0" :max="2" :step="0.05" size="small" />
      </div>
      <div class="row">
        <div class="row-head">
          <span>{{ t('boids.separation') }}</span>
          <i>{{ separation.toFixed(2) }}</i>
        </div>
        <el-slider v-model="separation" :min="0" :max="3" :step="0.05" size="small" />
      </div>
      <div class="row">
        <div class="row-head">
          <span>{{ t('boids.radius') }}</span>
          <i>{{ perception.toFixed(1) }}</i>
        </div>
        <el-slider v-model="perception" :min="1" :max="4" :step="0.1" size="small" />
      </div>
      <div class="stat">
        <span>{{ t('boids.count') }} {{ COUNT }}</span>
        <span>{{ fps }} FPS</span>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import * as THREE from 'three'
import SceneView from '@/components/SceneView/index.js'

const { t } = useI18n()

const container = ref(null)
const alignment = ref(1.45)
const cohesion = ref(0.95)
const separation = ref(1.1)
const perception = ref(2.6)
const fps = ref(0)

const COUNT = 1400
const BOUND = 13
const SEP_RADIUS = 0.9
const MAX_SPEED = 6.4
const MIN_SPEED = 2.4

let sceneView = null
let points = null
let positions = null
let velocities = null
let fpsTimer = 0
let fpsFrames = 0

// 圆形点精灵，避免默认方块点看起来像噪点
function dotTexture() {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255, 255, 255, 1)')
  g.addColorStop(0.35, 'rgba(180, 240, 255, 0.85)')
  g.addColorStop(1, 'rgba(80, 180, 255, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function initBoids() {
  positions = new Float32Array(COUNT * 3)
  velocities = new Float32Array(COUNT * 3)
  for (let i = 0; i < COUNT; i++) {
    const r = BOUND * Math.cbrt(Math.random())
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
    positions[i * 3 + 1] = r * Math.cos(phi)
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
    velocities[i * 3] = Math.random() - 0.5
    velocities[i * 3 + 1] = Math.random() - 0.5
    velocities[i * 3 + 2] = Math.random() - 0.5
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      size: 0.42,
      map: dotTexture(),
      color: 0x9fe6ff,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    }),
  )
  points.frustumCulled = false
  sceneView.scene.add(points)
}

// 每帧重算空间哈希，邻域只看 3x3x3 个格子
function buildGrid(cell) {
  const grid = new Map()
  for (let i = 0; i < COUNT; i++) {
    const k = `${Math.floor(positions[i * 3] / cell)},${Math.floor(positions[i * 3 + 1] / cell)},${Math.floor(positions[i * 3 + 2] / cell)}`
    const list = grid.get(k)
    if (list) list.push(i)
    else grid.set(k, [i])
  }
  return grid
}

function step(dt) {
  const range = perception.value
  const cell = Math.max(range, 0.5)
  const grid = buildGrid(cell)
  const keys = [-1, 0, 1]

  for (let i = 0; i < COUNT; i++) {
    const ix = positions[i * 3]
    const iy = positions[i * 3 + 1]
    const iz = positions[i * 3 + 2]
    const vx = velocities[i * 3]
    const vy = velocities[i * 3 + 1]
    const vz = velocities[i * 3 + 2]

    let ax = 0
    let ay = 0
    let az = 0
    let cx = 0
    let cy = 0
    let cz = 0
    let sx = 0
    let sy = 0
    let sz = 0
    let n = 0
    let sepN = 0

    const baseX = Math.floor(ix / cell)
    const baseY = Math.floor(iy / cell)
    const baseZ = Math.floor(iz / cell)

    for (const dx of keys) {
      for (const dy of keys) {
        for (const dz of keys) {
          const list = grid.get(`${baseX + dx},${baseY + dy},${baseZ + dz}`)
          if (!list) continue
          for (const j of list) {
            if (j === i) continue
            const ox = positions[j * 3] - ix
            const oy = positions[j * 3 + 1] - iy
            const oz = positions[j * 3 + 2] - iz
            const d2 = ox * ox + oy * oy + oz * oz
            if (d2 > range * range || d2 === 0) continue
            n++
            cx += ox
            cy += oy
            cz += oz
            ax += velocities[j * 3]
            ay += velocities[j * 3 + 1]
            az += velocities[j * 3 + 2]
            if (d2 < SEP_RADIUS * SEP_RADIUS) {
              const inv = 1 / d2
              sx -= ox * inv
              sy -= oy * inv
              sz -= oz * inv
              sepN++
            }
          }
        }
      }
    }

    let nvx = vx
    let nvy = vy
    let nvz = vz
    if (n > 0) {
      // 对齐：朝邻居平均速度靠；凝聚：朝邻居质心靠
      nvx += (ax / n - vx) * alignment.value * dt
      nvy += (ay / n - vy) * alignment.value * dt
      nvz += (az / n - vz) * alignment.value * dt
      nvx += (cx / n) * cohesion.value * 0.9 * dt
      nvy += (cy / n) * cohesion.value * 0.9 * dt
      nvz += (cz / n) * cohesion.value * 0.9 * dt
    }
    if (sepN > 0) {
      nvx += sx * separation.value * dt * 6
      nvy += sy * separation.value * dt * 6
      nvz += sz * separation.value * dt * 6
    }

    // 软边界：飞出球体就主动往回拉，避免整群贴边
    const dist = Math.hypot(ix, iy, iz)
    if (dist > BOUND) {
      const pull = (dist - BOUND) * 6 * dt
      nvx -= (ix / dist) * pull
      nvy -= (iy / dist) * pull
      nvz -= (iz / dist) * pull
    }

    const speed = Math.hypot(nvx, nvy, nvz) || 1
    const clamped = Math.min(MAX_SPEED, Math.max(MIN_SPEED, speed))
    const scale = clamped / speed
    velocities[i * 3] = nvx * scale
    velocities[i * 3 + 1] = nvy * scale
    velocities[i * 3 + 2] = nvz * scale
    positions[i * 3] = ix + velocities[i * 3] * dt
    positions[i * 3 + 1] = iy + velocities[i * 3 + 1] * dt
    positions[i * 3 + 2] = iz + velocities[i * 3 + 2] * dt
  }

  points.geometry.attributes.position.needsUpdate = true
}

onMounted(() => {
  sceneView = new SceneView(container.value, {
    mode: '',
    bgColor: 0x05080f,
    environment: false,
    backgroundIntensity: 0.2,
    shadowMapEnabled: false,
    camera: { fov: 55, near: 0.1, far: 400 },
    floor: { enabled: false },
    ambLight: { enabled: true, color: 0xa9d8ff, intensity: 1.1 },
    dirLight: { enabled: false },
    hemiLight: { enabled: false },
    fog: { enabled: true, color: 0x05080f, near: 26, far: 60 },
    control: {
      enabled: true,
      type: 'orbit',
      enableDamping: true,
      dampingFactor: 0.08,
      minDistance: 12,
      maxDistance: 70,
      autoRotate: true,
      autoRotateSpeed: 0.35,
    },
  })

  sceneView.camera.position.set(0, 8, 36)
  sceneView.controls?.update()
  sceneView.start()

  sceneView.animateCallback = (delta) => {
    if (!points) return
    const dt = Math.min(delta || 0.016, 0.05)
    step(dt)
    fpsFrames++
    fpsTimer += dt
    if (fpsTimer > 0.5) {
      fps.value = Math.round(fpsFrames / fpsTimer)
      fpsFrames = 0
      fpsTimer = 0
    }
  }

  sceneView.whenReady?.().then(() => {
    if (!sceneView) return
    initBoids()
  })
})

onBeforeUnmount(() => {
  sceneView?.dispose?.()
  sceneView = null
  points = null
})

watch(perception, (v) => {
  if (v < 1.6) separation.value = Math.min(separation.value, 2)
})
</script>

<style scoped>
.boids-stage {
  position: relative;
  width: 100%;
  height: 100vh;
  overflow: hidden;
  background: #05080f;
}
.boids-canvas {
  position: absolute;
  inset: 0;
}
.boids-head {
  position: absolute;
  top: 22px;
  left: 26px;
  max-width: 360px;
  color: #dbeaf7;
  pointer-events: none;
}
.boids-head .eyebrow {
  font-size: 10.5px;
  letter-spacing: 2px;
  color: rgba(120, 214, 255, 0.7);
  margin-bottom: 8px;
}
.boids-head h1 {
  margin: 0 0 8px;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: 0.5px;
}
.boids-head p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.7;
  color: rgba(207, 226, 242, 0.72);
}
.boids-panel {
  position: absolute;
  left: 26px;
  bottom: 26px;
  width: 268px;
  padding: 14px 16px 10px;
  border-radius: 14px;
  background: rgba(9, 18, 30, 0.72);
  border: 1px solid rgba(96, 172, 224, 0.24);
  backdrop-filter: blur(12px);
  color: #cfe6f7;
}
.boids-panel .row + .row {
  margin-top: 6px;
}
.boids-panel .row-head {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: rgba(206, 228, 245, 0.82);
}
.boids-panel .row-head i {
  font-style: normal;
  color: #6fd3ff;
}
.boids-panel .stat {
  display: flex;
  justify-content: space-between;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(96, 172, 224, 0.18);
  font-size: 11.5px;
  color: rgba(163, 197, 222, 0.66);
}
@media (max-width: 720px) {
  .boids-head {
    max-width: 62vw;
    left: 16px;
    top: 16px;
  }
  .boids-panel {
    left: 12px;
    right: 12px;
    bottom: 14px;
    width: auto;
  }
}
</style>
