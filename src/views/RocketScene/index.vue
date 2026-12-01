<script setup>
import { ref, reactive, onMounted, onUnmounted } from 'vue'
import * as THREE from 'three'
import SceneView from '@/components/SceneView/index.js'
import { createRocketModel, buildPad } from './model.js'
import { createRocketAudio } from './audio.js'

const container = ref(null)

let sceneView = null
let scene = null
let camera = null
let controls = null
let rocket = null
let flame = null
let sky = null
let stars = null

const ROCKET_Y0 = -0.95 // 火箭模型底在 y=1.0，往下压到发射台面
const VIEW_TARGET = new THREE.Vector3(0, 6.3, 0)
const CAM_START = { x: 17.5, y: 7.4, z: 23 }

const errText = ref('')
const phase = ref('ready') // ready | ignition | flight
const separated = reactive({ boosters: false, stage1: false, fairing: false, escapeTower: false })
const audioMuted = ref(false)

const audio = createRocketAudio()
let thrustLevel = 0
let lastThrustSent = -1

const toggleAudio = () => {
  audioMuted.value = !audioMuted.value
  audio.setMuted(audioMuted.value)
}

let prevRocketY = ROCKET_Y0
let shakeAmp = 0
let elapsed = 0
let ignStart = -1
let liftStart = -1
let resetting = false

const boosterGroups = []
const originals = new Map() // obj -> { pos, rot }
let boosterFlames = []

// 所有自带补间都用时间函数自己算，不引外部 tween 库：
// 之前挂在 SceneView 的 TWEEN 调度上和页面里的 TWEEN 实例不是同一条更新链，
// 点了按钮状态变了但画面不动，就是那个坑。
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const easeOutQuad = (k) => 1 - (1 - k) * (1 - k)
const easeInQuad = (k) => k * k

// ==================== 环境：渐变天穹 + 星空 ====================

function buildSky() {
  const geo = new THREE.SphereGeometry(420, 32, 24)
  const mtl = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying float vY;
      void main() {
        vY = normalize(position).y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vY;
      void main() {
        float up = max(vY, 0.0);
        vec3 horizon = vec3(0.99, 0.60, 0.34);
        vec3 mid = vec3(0.14, 0.27, 0.47);
        vec3 top = vec3(0.02, 0.04, 0.10);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.26, up));
        col = mix(col, top, smoothstep(0.20, 0.92, up));
        col = mix(vec3(0.015, 0.025, 0.045), col, smoothstep(-0.04, 0.03, vY));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
  const s = new THREE.Mesh(geo, mtl)
  s.name = 'sky'
  return s
}

function buildStars() {
  const COUNT = 2400
  const pos = new Float32Array(COUNT * 3)
  const size = new Float32Array(COUNT)
  for (let i = 0; i < COUNT; i++) {
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(Math.random() * 0.9)
    const r = 400
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
    pos[i * 3 + 1] = r * Math.cos(phi)
    pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
    size[i] = 0.6 + Math.random() * 1.8
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))

  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float aSize;
      uniform float uTime;
      varying float vTwinkle;
      void main() {
        vTwinkle = 0.6 + 0.4 * sin(uTime * 1.6 + aSize * 24.0 + position.x * 0.05);
        gl_PointSize = aSize * 1.6;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.1, d) * vTwinkle;
        gl_FragColor = vec4(0.85, 0.92, 1.0, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  return new THREE.Points(g, m)
}

function buildGround() {
  const g = new THREE.Group()
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(200, 64),
    new THREE.MeshStandardMaterial({ color: 0x24262c, roughness: 0.95 }),
  )
  disc.rotation.x = -Math.PI / 2
  disc.position.y = -0.02
  disc.receiveShadow = true
  g.add(disc)

  const apron = new THREE.Mesh(
    new THREE.RingGeometry(6.5, 26, 64),
    new THREE.MeshStandardMaterial({ color: 0x3a3d45, roughness: 0.9 }),
  )
  apron.rotation.x = -Math.PI / 2
  apron.position.y = 0.01
  apron.receiveShadow = true
  g.add(apron)

  return g
}

// ==================== 动作 ====================

const setFlamePower = (p) => {
  // 芯级主焰 + 四台助推器尾焰同时受控
  if (flame) flame.userData.setPower(p)
  boosterFlames.forEach((f) => f.userData.setPower(p * 0.95))

  // 音效跟着推力走，差值太小就不重复下发，免得每帧写一堆调度
  thrustLevel = p
  if (Math.abs(p - lastThrustSent) > 0.06) {
    lastThrustSent = p
    audio.setThrust(p)
  }
}

const ignite = () => {
  if (phase.value !== 'ready') return
  phase.value = 'ignition'
  ignStart = elapsed
  lastThrustSent = -1
  audio.start() // 必须在点击里创建 AudioContext，否则浏览器不给放
}

/** 点燃分离件：给它一个速度和自旋，之后每帧自己积分 */
function launchPart(obj, vel, rot) {
  if (!obj) return
  obj.userData.fly = {
    vel: new THREE.Vector3(vel[0], vel[1], vel[2]),
    rot: new THREE.Vector3(rot[0], rot[1], rot[2]),
  }
}

function sepBoosters() {
  if (phase.value === 'ready' || separated.boosters || !rocket) return
  separated.boosters = true
  boosterGroups.forEach((b, i) => {
    const a = (Math.PI / 2) * i + Math.PI / 4
    const dx = Math.cos(a)
    const dz = Math.sin(a)
    launchPart(b, [dx * 3.2, -1.6, dz * 3.2], [(Math.random() - 0.5) * 1.6, 0, (Math.random() - 0.5) * 2.2])
    // 分离即关机：助推器自己的尾焰灭掉，只有芯级继续喷
    boosterFlames.filter((f) => f.parent === b).forEach((f) => f.userData.setPower(0))
  })
}

function sepStage1(parts) {
  if (phase.value === 'ready' || separated.stage1) return
  separated.stage1 = true

  const stage2 = parts.stage2
  if (flame && stage2) {
    stage2.add(flame)
    flame.position.set(0, 4.95, 0) // 二级底部，继续点火
  }
  launchPart(parts.stage1, [0, -2.6, 0], [0.16, 0, -0.26])
}

function sepFairing(parts) {
  if (phase.value === 'ready' || separated.fairing) return
  separated.fairing = true
  launchPart(parts.fairing, [2.6, 1.1, 1.0], [0.2, 0.5, 0.6])
}

function sepTower(parts) {
  if (phase.value === 'ready' || separated.escapeTower) return
  separated.escapeTower = true
  launchPart(parts.escapeTower, [-1.4, 4.2, 0], [0, 0, -0.5])
}

function resetAll() {
  phase.value = 'ready'
  Object.keys(separated).forEach((k) => (separated[k] = false))
  setFlamePower(0)
  audio.stop()
  lastThrustSent = -1
  shakeAmp = 0
  ignStart = -1
  liftStart = -1
  resetting = true

  // 尾焰回到一级底部
  if (flame && rocket) {
    rocket.add(flame)
    flame.position.set(0, rocket.userData.nozzleY.stage1 + 0.05, 0)
    flame.scale.set(1, 1, 1)
  }
  originals.forEach((d, o) => (o.userData.fly = null))
}

// ==================== 初始化 ====================

onMounted(() => {
  sceneView = new SceneView(container.value, {
    mode: '',
    bgColor: 0x070a12,
    environment: false,
    shadowMapEnabled: true,
    floor: { enabled: false },
    floorReflection: { enabled: false },
    fog: { enabled: false },
    hemiLight: { enabled: true, skyColor: 0xa8c2e8, groundColor: 0x4a3a30, intensity: 0.5 },
    ambLight: { enabled: true, color: 0xffffff, intensity: 0.22 },
    dirLight: {
      enabled: true,
      color: 0xfff1da,
      intensity: 2.5,
      position: { x: 15, y: 14, z: 13 },
      castShadow: true,
      shadowCameraLeft: -30,
      shadowCameraRight: 30,
      shadowCameraTop: 40,
      shadowCameraBottom: -20,
      shadowCameraNear: 1,
      shadowCameraFar: 120,
      shadowRadius: 3,
      shadowCameraMapSize: { width: 2048, height: 2048 },
      normalBias: 0.04,
      bias: -0.0007,
    },
    control: {
      type: 'orbit',
      enableDamping: true,
      dampingFactor: 0.075,
      minDistance: 8,
      maxDistance: 110,
      minPolarAngle: 0,
      maxPolarAngle: Math.PI,
      enablePan: true,
    },
    postProcessing: {
      enabled: true,
      bloom: { enabled: true, strength: 0.3, radius: 0.6, threshold: 0.9 },
      gtao: { enabled: false },
      vignette: { enabled: true },
    },
  })

  scene = sceneView.scene
  camera = sceneView.camera
  controls = sceneView.controls
  scene.background = new THREE.Color(0x070a12)

  sky = buildSky()
  stars = buildStars()
  scene.add(sky, stars)
  scene.add(buildGround())

  const pad = buildPad()
  pad.position.y = 0
  scene.add(pad)

  // 侧后方冷光补轮廓，避免纯逆光把箭体压成剪影
  const rim = new THREE.DirectionalLight(0x9dc6ff, 1.1)
  rim.position.set(-13, 10, -15)
  scene.add(rim)

  rocket = createRocketModel()
  rocket.position.y = ROCKET_Y0
  scene.add(rocket)

  flame = rocket.userData.flame
  boosterFlames = rocket.userData.boosterFlames || []
  prevRocketY = rocket.position.y
  setFlamePower(0)

  const parts = rocket.userData.parts
  ;['stage1', 'stage2', 'fairing', 'escapeTower'].forEach((k) => {
    const o = parts[k]
    originals.set(o, { pos: o.position.clone(), rot: o.rotation.clone() })
  })
  parts.boosters.children.forEach((b) => {
    boosterGroups.push(b)
    originals.set(b, { pos: b.position.clone(), rot: b.rotation.clone() })
  })

  camera.fov = 34
  camera.position.set(CAM_START.x, CAM_START.y, CAM_START.z)
  camera.updateProjectionMatrix()

  controls.target.copy(VIEW_TARGET)
  controls.rotateSpeed = 0.55
  controls.zoomSpeed = 0.6
  controls.update()

  // ==================== 每帧推进 ====================
  sceneView.animateCallback = (dt) => {
    try {
      const step = Math.min(dt || 0, 0.05)
      elapsed += step

      if (flame) flame.userData.tick(elapsed)
      boosterFlames.forEach((f) => f.userData.tick(elapsed + 0.7))
      if (stars) stars.material.uniforms.uTime.value = elapsed

      // 点火：火焰 1.4s 起满，箭体轻微抖动，台面开始滚烟
      if (phase.value === 'ignition' && ignStart >= 0) {
        const k = clamp01((elapsed - ignStart) / 1.4)
        setFlamePower(easeOutQuad(k) * 0.95)
        shakeAmp = easeOutQuad(k) * 0.9
        if (k >= 1) {
          phase.value = 'flight'
          liftStart = elapsed
        }
      }

      // 升空：30s 内加速到 210 高度
      if (phase.value === 'flight' && liftStart >= 0) {
        const k = clamp01((elapsed - liftStart) / 30)
        rocket.position.y = ROCKET_Y0 + 210 * easeInQuad(k)
        shakeAmp = 0.6 - 0.35 * k
        const span = Math.min(1, (rocket.position.y - ROCKET_Y0) / 40)
        if (flame) flame.scale.set(1 + span * 0.35, 1 + span * 0.55, 1 + span * 0.35)
        // 起飞后助推器尾焰并进主焰，避免五束叠加糊成一片白
        const bp = 0.95 - span * 0.6
        boosterFlames.forEach((f) => {
          if (!(f.parent && f.parent.userData.fly)) f.userData.setPower(bp)
        })
      }

      // 抖动：高频小幅，不能像乱飘
      if (shakeAmp > 0.001) {
        const s = shakeAmp * 0.004
        rocket.rotation.z = Math.sin(elapsed * 78) * s
        rocket.rotation.x = Math.cos(elapsed * 66) * s
      } else {
        rocket.rotation.z *= 0.9
        rocket.rotation.x *= 0.9
      }

      // 分离件自由飞行 + 阻尼
      originals.forEach((d, o) => {
        const f = o.userData.fly
        if (!f) return
        const damp = Math.exp(-step * 0.6)
        o.position.x += f.vel.x * step
        o.position.y += f.vel.y * step
        o.position.z += f.vel.z * step
        o.rotation.x += f.rot.x * step
        o.rotation.y += f.rot.y * step
        o.rotation.z += f.rot.z * step
        f.vel.multiplyScalar(damp)
        f.rot.multiplyScalar(damp * 0.98)
      })

      // 复位：把箭体、分离件、相机同时插值归位
      if (resetting) {
        let done = true
        const lerpK = Math.min(1, step * 6)
        rocket.position.y += (ROCKET_Y0 - rocket.position.y) * lerpK
        rocket.rotation.x *= 0.9
        rocket.rotation.z *= 0.9
        if (Math.abs(rocket.position.y - ROCKET_Y0) > 0.02) done = false

        originals.forEach((d, o) => {
          o.position.x += (d.pos.x - o.position.x) * lerpK
          o.position.y += (d.pos.y - o.position.y) * lerpK
          o.position.z += (d.pos.z - o.position.z) * lerpK
          o.rotation.x += (d.rot.x - o.rotation.x) * lerpK
          o.rotation.y += (d.rot.y - o.rotation.y) * lerpK
          o.rotation.z += (d.rot.z - o.rotation.z) * lerpK
          if (o.position.distanceTo(d.pos) > 0.03) done = false
        })

        camera.position.x += (CAM_START.x - camera.position.x) * lerpK
        camera.position.y += (CAM_START.y - camera.position.y) * lerpK
        camera.position.z += (CAM_START.z - camera.position.z) * lerpK
        controls.target.x += (VIEW_TARGET.x - controls.target.x) * lerpK
        controls.target.y += (VIEW_TARGET.y - controls.target.y) * lerpK
        controls.target.z += (VIEW_TARGET.z - controls.target.z) * lerpK
        controls.update()
        prevRocketY = rocket.position.y
        if (done) resetting = false
        return
      }

      // 相机跟随：升降量与火箭同步，保持构图不变
      const dy = rocket.position.y - prevRocketY
      if (Math.abs(dy) > 1e-4 && controls) {
        camera.position.y += dy
        controls.target.y += dy
        controls.update()
      }
      prevRocketY = rocket.position.y

      if (sky) sky.position.copy(camera.position)
      if (stars) stars.position.copy(camera.position)
    } catch (e) {
      errText.value = e && e.message ? e.message : String(e)
      console.error(e)
    }
  }

  sceneView.start()
})

onUnmounted(() => {
  if (sceneView) {
    sceneView.clear()
    sceneView = null
  }
  audio.dispose()
  scene = camera = controls = rocket = flame = sky = stars = null
})
</script>

<template>
  <div class="rocket-scene">
    <div ref="container" class="stage"></div>

    <aside class="info-card">
      <h3 class="info-title">神舟飞船 · 运载火箭</h3>
      <p class="info-sub">分级拆解 · 点火升空 · 尾焰</p>
      <div class="info-tags">
        <span>芯一级</span>
        <span>四助推</span>
        <span>整流罩</span>
        <span>逃逸塔</span>
      </div>
      <ul class="info-list">
        <li>每节独立成组：助推器 / 一级 / 二级 / 整流罩 / 逃逸塔</li>
        <li>尾焰：三层 GPU 粒子（主焰 / 蓝焰芯 / 火星），流速快、长度持续长短脉动</li>
        <li>音效：Web Audio 现场合成，低频轰鸣 + 噪声咆哮 + 点火爆响，随推力变化</li>
        <li>升空阶段相机同步跟随，构图不掉</li>
      </ul>
    </aside>

    <div class="ctrl-bar">
      <button class="ctrl-btn primary" :disabled="phase !== 'ready'" @click="ignite">
        {{ phase === 'ready' ? '点火升空' : phase === 'ignition' ? '点火中…' : '飞行中' }}
      </button>
      <button class="ctrl-btn" :disabled="phase === 'ready' || separated.boosters" @click="sepBoosters">
        助推器分离
      </button>
      <button class="ctrl-btn" :disabled="phase === 'ready' || separated.stage1" @click="sepStage1(rocket && rocket.userData.parts)">
        一级分离
      </button>
      <button class="ctrl-btn" :disabled="phase === 'ready' || separated.fairing" @click="sepFairing(rocket && rocket.userData.parts)">
        整流罩分离
      </button>
      <button class="ctrl-btn" :disabled="phase === 'ready' || separated.escapeTower" @click="sepTower(rocket && rocket.userData.parts)">
        逃逸塔分离
      </button>
      <button class="ctrl-btn ghost" @click="resetAll">复位</button>
      <button class="ctrl-btn ghost" @click="toggleAudio">{{ audioMuted ? '🔇 已静音' : '🔊 音效开' }}</button>
    </div>

    <div class="hint">左键旋转 · 右键平移 · 滚轮缩放</div>

    <div v-if="errText" class="err-bar">{{ errText }}</div>
  </div>
</template>

<style lang="scss" scoped>
.rocket-scene {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #070a12;

  .stage {
    width: 100%;
    height: 100%;
  }

  .info-card {
    position: absolute;
    left: 20px;
    top: 20px;
    width: 268px;
    padding: 16px 18px;
    border-radius: 14px;
    background: rgba(10, 16, 28, 0.72);
    border: 1px solid rgba(120, 170, 255, 0.22);
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
    backdrop-filter: blur(10px);
    color: #d8e2f5;
    pointer-events: none;
  }

  .info-title {
    font-size: 17px;
    font-weight: 600;
    letter-spacing: 1px;
    color: #f2f6ff;
  }

  .info-sub {
    margin-top: 4px;
    font-size: 12px;
    color: #8298bb;
  }

  .info-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 10px 0 12px;

    span {
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 999px;
      color: #9fc4ff;
      background: rgba(90, 150, 240, 0.14);
      border: 1px solid rgba(90, 150, 240, 0.28);
    }
  }

  .info-list {
    font-size: 11.5px;
    line-height: 1.75;
    color: #93a6c4;
    padding-left: 14px;
    list-style: disc;

    li::marker {
      color: #5f8fd6;
    }
  }

  .ctrl-bar {
    position: absolute;
    left: 50%;
    bottom: 24px;
    transform: translateX(-50%);
    display: flex;
    gap: 8px;
    padding: 8px;
    border-radius: 12px;
    background: rgba(10, 16, 28, 0.68);
    border: 1px solid rgba(120, 170, 255, 0.18);
    backdrop-filter: blur(10px);
  }

  .ctrl-btn {
    height: 34px;
    padding: 0 14px;
    border-radius: 8px;
    font-size: 12.5px;
    color: #c6d5ee;
    background: rgba(38, 52, 82, 0.7);
    border: 1px solid rgba(120, 170, 255, 0.24);
    cursor: pointer;
    transition: all 0.18s ease;

    &:hover:not(:disabled) {
      color: #fff;
      border-color: rgba(140, 190, 255, 0.6);
      background: rgba(50, 72, 112, 0.8);
    }

    &:disabled {
      opacity: 0.38;
      cursor: not-allowed;
    }

    &.primary {
      color: #100c06;
      font-weight: 600;
      background: linear-gradient(180deg, #ffcf7a, #ff9f43);
      border-color: rgba(255, 180, 90, 0.8);

      &:hover:not(:disabled) {
        background: linear-gradient(180deg, #ffdd9c, #ffb45c);
      }
    }

    &.ghost {
      color: #8fa3c2;
      background: transparent;
    }
  }

  .hint {
    position: absolute;
    left: 20px;
    bottom: 26px;
    font-size: 11px;
    color: #6a7b95;
    letter-spacing: 0.4px;
  }

  .err-bar {
    position: absolute;
    left: 50%;
    top: 16px;
    transform: translateX(-50%);
    max-width: 80%;
    padding: 6px 12px;
    border-radius: 8px;
    font-size: 12px;
    color: #ffd7d7;
    background: rgba(110, 20, 20, 0.85);
    border: 1px solid rgba(255, 120, 120, 0.5);
  }
}

@media (max-width: 768px) {
  .rocket-scene {
    .info-card {
      width: calc(100% - 24px);
      left: 12px;
      top: 12px;
      padding: 12px 14px;
    }

    .info-list {
      display: none;
    }

    .ctrl-bar {
      bottom: 14px;
      flex-wrap: wrap;
      justify-content: center;
      width: calc(100% - 24px);
    }

    .hint {
      display: none;
    }
  }
}
</style>
