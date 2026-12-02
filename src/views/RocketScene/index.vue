<script setup>
import { ref, reactive, onMounted, onUnmounted } from 'vue'
import * as THREE from 'three'
import SceneView from '@/components/SceneView/index.js'
import { createRocketModel, buildPad } from './model.js'
import { createEarth, createLocalGround } from './earth.js'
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

const ROCKET_Y0 = -0.95
const VIEW_TARGET = new THREE.Vector3(0, 6.3, 0)
const CAM_START = { x: 17.5, y: 7.4, z: 23 }

// ==================== 尺度 / 物理口径 ====================
// 1 场景单位 = 1 km：地球半径按真实值 6371 km、大气层按真实厚度约 100 km，
// 高度与时间也用真实量纲；只有火箭本体保留视觉放大（真 1:1 会小到看不见）。
const EARTH_R = 6371
const EARTH_CENTER = new THREE.Vector3(0, -EARTH_R, 0)
const LOCAL_CAP = 0.0039 // 发射场局部地表 ≈ 半径 25 km 的一小块球冠
const LIFT_ACC = 0.02 // 单位/s² = 20 m/s² 量级：约 100 s 爬到 100 km 卡门线
const GRAVITY = 0.06 // 分离件朝地心的重力加速度（略夸张，让掉落后段看得见）

const errText = ref('')
const phase = ref('ready') // ready | ignition | flight
const separated = reactive({ boosters: false, stage1: false, fairing: false, escapeTower: false })
const audioMuted = ref(false)

// 起飞计时（T+）与真实高度读数
const clockText = ref('T+ 00:00.0')
const altText = ref('0.0')
let lastHudAt = -1

const fmtClock = (t) => {
  const m = Math.floor(t / 60)
  const s = t - m * 60
  const ss = s.toFixed(1).padStart(4, '0')
  return `T+ ${String(m).padStart(2, '0')}:${ss}`
}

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
let ascentVel = 0 // 当前上升速度（单位/s），分离件继承它才有"一起往上飞再掉下来"的惯性

const boosterGroups = []
const originals = new Map() // obj -> { pos, rot }
let boosterFlames = []
const prevCamTarget = new THREE.Vector3(0, 6.3, 0)
let camPitch = 0.038 // 初始视角几乎平视，随高度变陡
let userHoldUntil = 0 // 用户正在拖动/滚轮时暂停自动跟随，别抢鼠标
let userDragging = false

// 所有自带补间都用时间函数自己算，不引外部 tween 库：
// 之前挂在 SceneView 的 TWEEN 调度上和页面里的 TWEEN 实例不是同一条更新链，
// 点了按钮状态变了但画面不动，就是那个坑。
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const easeOutQuad = (k) => 1 - (1 - k) * (1 - k)
const easeInQuad = (k) => k * k

// ==================== 环境：渐变天穹 + 星空 ====================

function buildSky() {
  // 天穹半径要大于地球直径，否则爬到高空时天穹会挡在地球前面
  const geo = new THREE.SphereGeometry(20000, 32, 24)
  const mtl = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uSpace: { value: 0 } },
    vertexShader: /* glsl */ `
      varying float vY;
      void main() {
        vY = normalize(position).y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vY;
      uniform float uSpace;
      void main() {
        float up = max(vY, 0.0);
        vec3 horizon = vec3(0.99, 0.60, 0.34);
        vec3 mid = vec3(0.14, 0.27, 0.47);
        vec3 top = vec3(0.02, 0.04, 0.10);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.26, up));
        col = mix(col, top, smoothstep(0.20, 0.92, up));
        col = mix(vec3(0.015, 0.025, 0.045), col, smoothstep(-0.04, 0.03, vY));
        // 爬升越高，大气越薄：先褪掉地平线暖色，再整片压向深空
        col = mix(col, vec3(0.030, 0.048, 0.090), uSpace * 0.55);
        col = mix(col, vec3(0.006, 0.008, 0.018), uSpace);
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
    const r = 15000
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

function buildApron() {
  const g = new THREE.Group()
  // 发射场周围的一圈水泥地面（地表本身由地球球冠承担）
  const apron = new THREE.Mesh(
    new THREE.RingGeometry(6.5, 19, 64),
    new THREE.MeshStandardMaterial({ color: 0x3a3d45, roughness: 0.9 }),
  )
  apron.rotation.x = -Math.PI / 2
  apron.position.y = 0.03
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

/** 点燃分离件：脱离箭体、转成世界坐标，继承当下的上升速度，之后每帧自己积重力 */
function launchPart(obj, vel, rot) {
  if (!obj || !scene) return
  // 换父节点但保留世界变换：分离件之后不受火箭上升牵连，才能真的掉下去
  scene.attach(obj)
  const p = obj.position.clone()
  const v = new THREE.Vector3(0, ascentVel, 0).add(new THREE.Vector3(vel[0], vel[1], vel[2]))
  obj.userData.fly = {
    p,
    v,
    rot: new THREE.Vector3(rot[0], rot[1], rot[2]),
    born: elapsed,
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
  ascentVel = 0
  camPitch = 0.038
  userDragging = false
  userHoldUntil = 0
  clockText.value = 'T+ 00:00.0'
  altText.value = '0.0'
  lastHudAt = -1
  if (sky) sky.material.uniforms.uSpace.value = 0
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
      // 鼠标不设限：缩放范围开到几乎无限、上下俯仰全放开、平移不做盒子约束
      minDistance: 0.2,
      maxDistance: 6000,
      minPolarAngle: 0.001,
      maxPolarAngle: Math.PI - 0.001,
      enablePan: true,
      zoomSpeed: 1.2,
      panLimit: { enabled: false }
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
  scene.add(createEarth(EARTH_R))
  scene.add(createLocalGround(EARTH_R, LOCAL_CAP))
  scene.add(buildApron())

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
    originals.set(o, { pos: o.position.clone(), rot: o.rotation.clone(), parent: o.parent })
  })
  parts.boosters.children.forEach((b) => {
    boosterGroups.push(b)
    originals.set(b, { pos: b.position.clone(), rot: b.rotation.clone(), parent: b.parent })
  })

  camera.fov = 34
  // 1:1 地球半径 6371，默认 far=2000 会把整个地球裁掉，这里放开到 4 万
  camera.near = 0.15
  camera.far = 40000
  camera.position.set(CAM_START.x, CAM_START.y, CAM_START.z)
  camera.updateProjectionMatrix()

  controls.target.copy(VIEW_TARGET)
  controls.rotateSpeed = 0.55
  controls.zoomSpeed = 1.2
  controls.update()

  // 用户一动手就暂停镜头自动跟随，松手/停滚轮后 2 秒再交还给跟随逻辑
  controls.addEventListener('start', () => {
    userDragging = true
  })
  controls.addEventListener('end', () => {
    userDragging = false
    userHoldUntil = elapsed + 2
  })
  container.value.addEventListener(
    'wheel',
    () => {
      userHoldUntil = elapsed + 1.5
    },
    { passive: true }
  )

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

      // 升空：按真实量纲积分，匀加速一直往上爬，不设上限（1 单位 ≈ 1 km）
      if (phase.value === 'flight' && liftStart >= 0) {
        const t = elapsed - liftStart
        ascentVel = LIFT_ACC * t
        const alt = 0.5 * LIFT_ACC * t * t
        rocket.position.y = ROCKET_Y0 + alt
        shakeAmp = Math.max(0.05, 0.6 * Math.exp(-t * 0.35))

        // 真空段尾焰膨胀：越高越发散，但不改焰尾颜色
        const span = Math.min(1, alt / 40)
        const vac = Math.min(1, alt / 160)
        if (flame) {
          const k = 1 + span * 0.35 + vac * 0.55
          flame.scale.set(k, 1 + span * 0.55 + vac * 0.4, k)
        }
        // 起飞后助推器尾焰并进主焰，避免五束叠加糊成一片白
        const bp = 0.95 - span * 0.6
        boosterFlames.forEach((f) => {
          if (!(f.parent && f.parent.userData.fly)) f.userData.setPower(bp)
        })

        // 真实时序的自动分级：到高度就分离，手动按钮仍可提早触发
        const parts = rocket.userData.parts
        if (alt >= 6 && !separated.escapeTower) sepTower(parts)
        if (alt >= 32 && !separated.boosters) sepBoosters()
        if (alt >= 60 && !separated.stage1) sepStage1(parts)
        if (alt >= 88 && !separated.fairing) sepFairing(parts)

        // 天空随高度褪向深空（100 km 附近基本全黑）
        if (sky) sky.material.uniforms.uSpace.value = clamp01((alt - 8) / 120)
      }

      // 起飞计时 + 真实高度读数：约 12Hz 刷新，不动 60fps 的渲染节奏
      if (elapsed - lastHudAt > 0.08) {
        lastHudAt = elapsed
        const tFly = liftStart >= 0 ? Math.max(0, elapsed - liftStart) : 0
        clockText.value = fmtClock(tFly)
        altText.value = Math.max(0, rocket.position.y - ROCKET_Y0).toFixed(1)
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

      // 分离件：世界坐标里自己积分，朝地心受重力，掉到地面就停
      originals.forEach((d, o) => {
        const f = o.userData.fly
        if (!f) return

        const toCenter = EARTH_CENTER.clone().sub(f.p)
        const dist = toCenter.length()
        // 越靠近地面重力越像真实值，远处略放软，避免抛物线太陡
        const g = GRAVITY * Math.min(1.6, EARTH_R / Math.max(dist, EARTH_R * 0.9))
        f.v.addScaledVector(toCenter.normalize(), g * step)

        f.p.addScaledVector(f.v, step)
        o.position.copy(f.p)
        o.rotation.x += f.rot.x * step
        o.rotation.y += f.rot.y * step
        o.rotation.z += f.rot.z * step
        f.rot.multiplyScalar(Math.exp(-step * 0.9))

        // 触地：贴住地面停住（不再往下穿模）
        if (dist <= EARTH_R + 1.2) {
          o.visible = false
          o.userData.fly = null
        }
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
          // 分离件已换成世界坐标，直接挂回原父节点再写回本地位姿
          if (o.parent !== d.parent) {
            d.parent.attach(o)
            o.position.copy(d.pos)
            o.rotation.copy(d.rot)
            o.visible = true
            o.userData.fly = null
            return
          }
          o.position.x += (d.pos.x - o.position.x) * lerpK
          o.position.y += (d.pos.y - o.position.y) * lerpK
          o.position.z += (d.pos.z - o.position.z) * lerpK
          o.rotation.x += (d.rot.x - o.rotation.x) * lerpK
          o.rotation.y += (d.rot.y - o.rotation.y) * lerpK
          o.rotation.z += (d.rot.z - o.rotation.z) * lerpK
          if (o.position.distanceTo(d.pos) > 0.03) done = false
        })

        // camera.position.x += (CAM_START.x - camera.position.x) * lerpK
        // camera.position.y += (CAM_START.y - camera.position.y) * lerpK
        // camera.position.z += (CAM_START.z - camera.position.z) * lerpK
        // controls.target.x += (VIEW_TARGET.x - controls.target.x) * lerpK
        // controls.target.y += (VIEW_TARGET.y - controls.target.y) * lerpK
        // controls.target.z += (VIEW_TARGET.z - controls.target.z) * lerpK
        // controls.update()
        // prevCamTarget.copy(controls.target)
        prevRocketY = rocket.position.y
        if (done) resetting = false
        return
      }

      // 相机跟随：火箭永远框在中间，随高度逐步低头，让地球一直留在画面下方
      // 用户拖动/滚轮期间不介入，保证鼠标操作不被限制、不被抢镜头
      if (!resetting && controls && !userDragging && elapsed >= userHoldUntil) {
        const alt = Math.max(0, rocket.position.y - ROCKET_Y0)
        const pitchWant = 0.92 * clamp01((alt - 8) / 185) // 0 → 53°
        camPitch += (pitchWant - camPitch) * Math.min(1, step * 3)

        // 用当前构图（含用户自己转的方位/缩放）量出半径和方位，再按新目标重摆相机
        const off = camera.position.clone().sub(controls.target)
        const R = Math.max(6, off.length())
        const yaw = new THREE.Vector3(off.x, 0, off.z)
        if (yaw.lengthSq() < 1e-6) yaw.set(0.605, 0, 0.796)
        yaw.normalize()

        controls.target.set(0, rocket.position.y + 7.25, 0)
        camera.position.copy(controls.target)
          .addScaledVector(yaw, Math.cos(camPitch) * R)
          .add(new THREE.Vector3(0, Math.sin(camPitch) * R, 0))
        prevCamTarget.copy(controls.target)
        controls.update()
      }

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
        <li>尾焰：GPU 粒子羽流（冷青白主焰 / 蓝焰芯）+ 竖向线菱形激波串 + 焰尾偏金火星</li>
        <li>地球：1:1 真实尺度（半径 6371 km）、大气层真实厚度 100 km，球缘带散射辉光</li>
        <li>升空：按真实量纲积分（1 单位 = 1 km），面板实时显示 T+ 计时与真实高度</li>
        <li>分离件：脱离箭体后继承上升速度，再受地心重力逐渐掉回地面</li>
        <li>音效：Web Audio 现场合成，低频轰鸣 + 噪声咆哮 + 点火爆响，随推力变化</li>
      </ul>
    </aside>

    <div class="flight-hud">
      <span class="hud-clock">{{ clockText }}</span>
      <span class="hud-divider"></span>
      <span class="hud-alt">高度 <b>{{ altText }}</b> km</span>
    </div>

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

  .flight-hud {
    position: absolute;
    left: 50%;
    bottom: 82px;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 6px 16px;
    border-radius: 10px;
    background: rgba(10, 16, 28, 0.62);
    border: 1px solid rgba(120, 170, 255, 0.18);
    backdrop-filter: blur(10px);
    color: #cfe0ff;
    font-variant-numeric: tabular-nums;
    pointer-events: none;

    .hud-clock {
      font-size: 15px;
      font-weight: 600;
      letter-spacing: 1px;
      color: #eaf3ff;
      text-shadow: 0 0 12px rgba(120, 180, 255, 0.45);
    }

    .hud-divider {
      width: 1px;
      height: 14px;
      background: rgba(120, 170, 255, 0.28);
    }

    .hud-alt {
      font-size: 12px;
      color: #93a6c4;

      b {
        color: #d7e6ff;
        font-weight: 600;
      }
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
