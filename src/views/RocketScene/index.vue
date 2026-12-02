<script setup>
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue'
import * as THREE from 'three'
import SceneView from '@/components/SceneView/index.js'
import { createRocketModel, buildPad, createSatellite } from './model.js'
import { createEarth, createLocalGround } from './earth.js'
import { createChinaOutline } from './chinaOutline.js'
import { createGlobeGrid } from './globeGrid.js'
import { createRocketAudio } from './audio.js'

const container = ref(null)

let sceneView = null
let scene = null
let camera = null
let controls = null
let rocket = null
let flame = null
let groundJet = null
let sky = null
let stars = null
let earthBody = null
let earthAtmo = null
let earthHalo = null
let earthClouds = null
let chinaOutline = null

let ROCKET_Y0 = 0.19
let ROCKET_S = 1 // 模型（按 11.8 单位高建）→ 真实 58 m 的缩放比
let CAM_START = { x: 17.5, y: 8.6, z: 23 } // 默认档：机位钉在发射场侧后方，只把准星交给火箭
// 准星高度：取箭体中下部（原来 7.25 过半，整箭在画面里偏下，喷口和尾焰被底部面板吃掉）
const FOCUS_Y_K = 5.2
// 尾焰挂点：抬到一级尾段裙（0.58），不然点火时整根焰都埋在台面圆孔下，俯视根本看不见
const FLAME_ANCHOR_Y = 0.09
const VIEW_TARGET = new THREE.Vector3(0, 6.3, 0)

// ==================== 尺度 / 物理口径 ====================
// 1 场景单位 = 1 km：地球半径按真实值 6371 km、大气层按真实厚度约 100 km，
// 高度与时间也用真实量纲；火箭本体同样按真实比例建（长征二号 F 全高 58 m → 0.058 单位）。
const EARTH_R = 6371
const EARTH_CENTER = new THREE.Vector3(0, -EARTH_R, 0)
const D2R_GEO = Math.PI / 180

/** 经纬度 → 贴图坐标系下的球面单位向量（与 earth.js 的贴图公式一致，未经地球姿态旋转） */
function geoUnit(lng, lat) {
  const theta = (90 - lat) * D2R_GEO
  const phi = (lng + 180) * D2R_GEO
  const st = Math.sin(theta)
  return new THREE.Vector3(-Math.cos(phi) * st, Math.cos(theta), Math.sin(phi) * st)
}
const LOCAL_CAP = 0.0039 // 发射场局部地表 ≈ 半径 25 km 的一小块球冠（再小就会在画面里露出"地面到此为止"的硬边）
// 展示比例：11.8 单位 = 11.8 km（模型按 11.8 单位高建 → ROCKET_S 恒为 1）
// 即"箭高 = 11.8 km 的视觉标尺"，牺牲绝对真实换可看性，高度读数仍是真实 km。
const ROCKET_H = 11.8
const LIFT_ACC = 0.02 // 兼容旧口径，实际高度走真实时序表
const GRAVITY = 0.06 // 分离件朝地心的重力加速度（略夸张，让掉落后段看得见）

// ==================== 发射场经纬度（酒泉卫星发射中心 · 东风航天城 921 工位） ====================
// 经纬度写进 SceneView 的 geo 配置，场景原点就代表这个点；worldScale 0.001 让 1 米 = 0.001 世界单位，
// 正好和"1 单位 = 1 km"的尺度对上，发射场/地球/弹道共用同一个地理基准。
const LAUNCH_LNG = 100.2954
const LAUNCH_LAT = 40.9606
const GEO_WORLD_SCALE = 0.001

// ==================== 真实时序（长征二号F / 神舟，公开资料近似值） ====================
const T_TOWER = 128 // 逃逸塔分离
const T_BOOSTER = 130 // 助推器分离
const T_STAGE1 = 160 // 一级分离（二级点火）
const T_FAIRING = 196 // 整流罩分离
const T_SECO = 580 // 二级发动机关机
const T_SEP = 583 // 船箭分离，入轨
// 高度口径按真实来：长二F 打神舟，入轨是 200×330 km 左右的椭圆，飞船随后自己变轨几次，
// 最后爬升到天宫所在高度（公开轨道根数 近地点 381.8 / 远地点 394 km）后再交会对接。
const ORBIT_ALT_INIT = 202 // 入轨瞬时高度（近地点 200 km 量级）
const ORBIT_ALT_APO = 330 // 入轨椭圆远地点
const ORBIT_ALT_FINAL = 390 // 变轨后与天宫同高
const T_TRANSFER1 = 596 // 第一次变轨：近地点抬到 330，轨道圆化
const T_TRANSFER2 = 612 // 第二次变轨：爬升到 390，稳定在空间站轨道上
const ORBIT_TILT = 41.5 // 轨道倾角（天宫 / 神舟都是 41.5°）

// 视觉高度系数：HUD 报的 km 与画面里的单位 1:1（1 单位 = 1 km），
// 火箭本体是刻意放大的展示比例，所以它飞到 190 km 时看着还认得出，但绝不可能是真照片里的小点。
const ALT_VIS_K = 1
const visAlt = (a) => a * ALT_VIS_K
const ORBIT_W = 0.0011 // 真实近地轨道角速度：90 分钟一圈
const ORBIT_SPEEDUP = 20 // 轨道演示倍速

// 轨道平面：既要在 41.5° 倾角上，又要正好经过发射点 —— 发射点纬度 40.96° 比倾角略低，
// 所以这个平面存在且唯一。u1 取"球顶方向"（即发射点），u2 是面内与它正交的另一根轴。
const LAUNCH_THETA = ((90 - LAUNCH_LAT) * Math.PI) / 180 // 发射点余纬 49.04°
const ORBIT_SIN_B = -Math.cos((ORBIT_TILT * Math.PI) / 180) / Math.sin(LAUNCH_THETA)
const ORBIT_COS_B = Math.sqrt(Math.max(0, 1 - ORBIT_SIN_B * ORBIT_SIN_B))
const ORBIT_U2 = new THREE.Vector3(-ORBIT_SIN_B, 0, ORBIT_COS_B)
const EARTH_SPIN = 0.0044 // 地球自转（比真实 15°/h 快约 60 倍，否则肉眼看不出来）

// 竖直方向的高度-时间曲线：[秒, 高度 km]。起飞先猛后缓、越往上越接近停泊高度。
// 注意顺序是"时间在前"，之前写成 [高度, 时间] 被当时间用，等于整条弹道都被压缩成了地面蠕动。
const ALT_PROFILE = [
  [0, 0],
  [2, 1],
  [5, 5],
  [8, 12],
  [12, 22],
  [18, 34],
  [26, 48],
  [36, 64],
  [50, 82],
  [70, 102],
  [90, 120],
  [110, 138],
  [128, 152],
  [160, 172],
  [196, 186],
  [240, 194],
  [300, 198],
  [583, ORBIT_ALT_INIT], // 船箭分离：202 km 入轨
  [590, ORBIT_ALT_INIT], // 先无动力滑行一段
  [T_TRANSFER1, ORBIT_ALT_APO], // 第一次变轨，抬到 330
  [T_TRANSFER2, ORBIT_ALT_FINAL], // 第二次变轨，爬到天宫高度 390
  [900, ORBIT_ALT_FINAL],
]

function altAt(t) {
  if (t <= 0) return 0
  const P = ALT_PROFILE
  for (let i = 1; i < P.length; i++) {
    if (t <= P[i][0]) {
      const [t0, a0] = P[i - 1]
      const [t1, a1] = P[i]
      return a0 + (a1 - a0) * ((t - t0) / (t1 - t0))
    }
  }
  return P[P.length - 1][1]
}

/** 卫星轨道位置：φ=0 时正好压在发射点正上方，之后沿 41.5° 倾角的面走；
 *  高度从 202 起步、两次变轨爬到 390，全由 altAt 决定 */
function orbitPos(phi, altKm) {
  const r = EARTH_R + visAlt(altKm)
  const s = Math.sin(phi)
  return new THREE.Vector3(ORBIT_U2.x * s * r, -EARTH_R + Math.cos(phi) * r, ORBIT_U2.z * s * r)
}

const errText = ref('')
const phase = ref('ready') // ready | ignition | flight
const separated = reactive({ boosters: false, stage1: false, fairing: false, escapeTower: false })
const audioMuted = ref(false)

// 起飞计时（T+）与真实高度读数
const clockText = ref('T+ 00:00.0')
const altText = ref('0.0')
const stageText = ref('待发射')
let lastHudAt = -1
let baseTilt = 0 // 弹道倾角基线，抖动只在它上面加噪
let readyAt = 0 // 解锁手动点火前的等待时间（保留作状态记录，点火已改为按钮触发）
let payload = null // 入轨后的卫星组合体
let orbitPhi = 0
let sepAt = -1
const UP = new THREE.Vector3(0, 1, 0)

// ==================== 时间轴：真实时间等比 + 节点刻度 + 可拖动指针 ====================
// 进度条严格按真实时间等比：位置 = t / T_SEP，所以拖到哪，T+ 就是真实的那一秒
const MARKERS = [
  { t: 0, label: '起飞', align: 'start' },
  { t: T_TOWER, label: '逃逸塔', row: 1 },
  { t: T_BOOSTER, label: '助推', row: 0 },
  { t: T_STAGE1, label: '一级', row: 1 },
  { t: T_FAIRING, label: '整流罩', row: 0 },
  { t: T_SECO, label: '关机', row: 1, align: 'end' },
  { t: T_SEP, label: '入轨', row: 0, align: 'end' },
]

const markerFrac = (t) => clamp01(t / T_SEP) * 100

// 阶段标签排版：相邻节点太近（128 逃逸塔 / 130 助推只差 0.3%）文字会叠在一起，
// 所以按估算的文字宽度逐行装箱，能塞进第一行就塞，塞不下往下掉一行，最多三行
const LABEL_ROW_H = 12
const LABEL_MAX_ROW = 3
const markerRows = computed(() => {
  const TRACK_W = 800 // 估算点：轨道最宽 820px，两边留一点余量
  const rowEnd = new Array(LABEL_MAX_ROW).fill(-1e9)
  const usedRow = []
  return MARKERS.map((m) => {
    const p = markerFrac(m.t)
    // 汉字按 11px 宽估，两侧各留 4px 气口
    const wPct = (((m.label.length * 11 + 8) / TRACK_W) * 100)
    let left = p - wPct / 2
    if (m.align === 'start') left = p
    else if (m.align === 'end') left = p - wPct
    left = Math.max(0, Math.min(100 - wPct, left))
    let row = 0
    while (row < LABEL_MAX_ROW && left <= rowEnd[row] + 0.8) row++
    if (row >= LABEL_MAX_ROW) row = usedRow.reduce((a, b) => (b < a ? b : a), 0)
    rowEnd[row] = left + wPct
    usedRow[row] = (usedRow[row] || 0) + 1
    return { ...m, left, row, passed: p / 100 <= progress.value + 1e-4 }
  })
})
const labelsHeight = computed(() => LABEL_ROW_H * LABEL_MAX_ROW - 2)

// 中间按钮的文字：未点火显示"点火"，点过了才显示"复位"（详见 centerBtnText）
const canIgnite = computed(() => phase.value === 'ready')

const trackRef = ref(null)
const progress = ref(0) // 0~1，播放头 / 拖动指针位置
const dragging = ref(false)

const timeAtProgress = (p) => clamp01(p) * T_SEP
const progressAtTime = (t) => clamp01(t / T_SEP)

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
let flying = false // 是否已经离架起飞（不能用 liftStart 的正负判断，跳到后段时它会算成负数）
let resetting = false
let ascentVel = 0 // 当前上升速度（单位/s），分离件继承它才有"一起往上飞再掉下来"的惯性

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
  // 已经抛掉的助推器不再跟着芯级重新点火
  boosterFlames.forEach((f) => {
    if (f.parent && f.parent.userData.fly) return
    f.userData.setPower(p * 0.95)
  })

  // 音效跟着推力走，差值太小就不重复下发，免得每帧写一堆调度
  thrustLevel = p
  if (Math.abs(p - lastThrustSent) > 0.06) {
    lastThrustSent = p
    audio.setThrust(p)
  }
}

/** 焰长系数：点火那一下从 0.2 拉到 1，尾焰才有"从喷口射出来"的动态，而不是整根瞬间点亮 */
const setFlameLen = (k) => {
  if (flame && flame.userData.setLen) flame.userData.setLen(k)
  boosterFlames.forEach((f) => {
    if (f.parent && f.parent.userData.fly) return
    if (f.userData.setLen) f.userData.setLen(k)
  })
}

/** 横向铺开系数：点火瞬间火焰往四周翻卷，包住箭尾，之后收成一根 */
const setFlameWide = (w) => {
  if (flame && flame.userData.setWide) flame.userData.setWide(w)
  boosterFlames.forEach((f) => {
    if (f.parent && f.parent.userData.fly) return
    if (f.userData.setWide) f.userData.setWide(w)
  })
}

const ignite = () => {
  if (phase.value !== 'ready') return
  phase.value = 'ignition'
  ignStart = elapsed
  stageText.value = '点火 · 推力建立'
  lastThrustSent = -1
  // 一按就有半截火冲出来，剩下的在 ignition 段里长满
  setFlameLen(0.5)
  setFlamePower(0.38)
  setFlameWide(1.5)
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
    flame.position.set(0, rocket.userData.nozzleY.stage2, 0) // 二级底部，继续点火
  }
  launchPart(parts.stage1, [0, -2.6, 0], [0.16, 0, -0.26])
}

function sepFairing(parts) {
  if (phase.value === 'ready' || separated.fairing) return
  separated.fairing = true
  // 整流罩是两瓣对开：只甩开外面这层壳，里面的飞船三舱原样留着
  launchPart(parts.fairingHalfA, [0.4, 1.0, 2.8], [0.28, 0.12, 0.5])
  launchPart(parts.fairingHalfB, [-0.4, 1.05, -2.8], [-0.24, -0.12, -0.46])
}

function sepTower(parts) {
  if (phase.value === 'ready' || separated.escapeTower) return
  separated.escapeTower = true
  launchPart(parts.escapeTower, [-1.4, 4.2, 0], [0, 0, -0.5])
}

/** 船箭分离：二级关机后放出卫星，转入近地轨道（先 202 km，随后自行变轨爬升） */
function startOrbit(alt, skipCam) {
  if (payload || !scene) return

  // 先抛二级：二级带着余速往后退开、慢慢掉下去，画面里能看到"船走了、箭留在这儿"
  const parts = rocket?.userData.parts
  if (parts && parts.stage2 && !parts.stage2.userData.fly) {
    launchPart(parts.stage2, [0, -2.2, -0.7], [0.16, 0, -0.22])
  }

  payload = createSatellite()
  payload.position.copy(orbitPos(0, ORBIT_ALT_INIT))
  payload.scale.setScalar(ROCKET_S * 1.05) // 模型本身就是箭体那把尺子（约 1.66 单位高），按真身 9 m 再补一点
  payload.userData.deploy(0)
  scene.add(payload)
  orbitPhi = 0
  sepAt = elapsed
  // 箭体已到终点，收掉；后续镜头跟着卫星走
  if (rocket) rocket.visible = false
  setFlamePower(0)
  audio.stop()
  stageText.value = `船箭分离 · 入轨 ${ORBIT_ALT_INIT} km（随后变轨爬升到 ${ORBIT_ALT_FINAL} km）`

  // 入轨那一下别让镜头"嗖"地瞬移过去：沿用当前相对机位，从箭体旁边弧线飞到飞船旁边
  if (!skipCam && !overviewMode.value && camera && controls && camTween == null) {
    const off = camera.position.clone().sub(controls.target)
    if (off.length() > 10) off.setLength(10) // 高空箭体旁那个机位离得远，收进来才看得清飞船
    const to = payload.position.clone().add(off)
    controls.target.copy(payload.position)
    flyToCamera(to, camera.up.clone(), 1.5)
  }
}

/** 把箭体所有分段挂回原位、显形（拖时间轴前先清场） */
function restoreStack() {
  originals.forEach((d, o) => {
    if (o.parent !== d.parent) d.parent.attach(o)
    o.position.copy(d.pos)
    o.rotation.copy(d.rot)
    o.visible = true
    o.userData.fly = null
  })
  Object.keys(separated).forEach((k) => (separated[k] = false))
  boosterFlames.forEach((f) => f.userData.setPower(0))
}

function hideNode(o, key) {
  if (!o) return
  o.visible = false
  o.userData.fly = null
  if (key) separated[key] = true
}

/** 拖到什么进度，就把整枚火箭的全部状态切到那一刻 */
function seekTo(t) {
  if (!rocket) return
  const parts = rocket.userData.parts

  restoreStack()
  if (payload) {
    scene.remove(payload)
    payload = null
  }
  orbitPhi = 0
  sepAt = -1
  resetting = false

  phase.value = t <= 0.05 ? 'ready' : 'flight'
  flying = t > 0.05
  liftStart = flying ? elapsed - t : -1
  ignStart = -1
  if (!flying) readyAt = elapsed + 2 // 拖回起点先歇两秒再自动点火，不然松手就窜
  ascentVel = (visAlt(altAt(t + 0.4)) - visAlt(altAt(t))) / 0.4

  const alt = altAt(t)
  baseTilt = -pathTilt(visAlt(alt))
  rocket.position.set(driftX(t), ROCKET_Y0 + visAlt(alt), 0)
  rocket.rotation.set(0, 0, baseTilt)
  rocket.visible = true
  if (sky) sky.material.uniforms.uSpace.value = clamp01((alt - 8) / 120)

  // 尾焰跟着级别走：一级在芯级底部，一级抛掉后挂到二级底部
  if (flame) {
    if (t >= T_STAGE1 && parts.stage2) {
      parts.stage2.add(flame)
      flame.position.set(0, rocket.userData.nozzleY.stage2, 0)
    } else {
      rocket.add(flame)
      flame.position.set(0, FLAME_ANCHOR_Y, 0)
    }
    flame.scale.set(1, 1, 1)
  }
  setFlamePower(t > 0.05 && t < T_SECO ? 0.95 : 0)
  setFlameLen(1)
  setFlameWide(1)

  // 已经过掉的节点：直接从箭体上摘掉，当作早抛了
  if (t >= T_TOWER) hideNode(parts.escapeTower, 'escapeTower')
  if (t >= T_BOOSTER) boosterGroups.forEach((b) => hideNode(b, 'boosters'))
  if (t >= T_STAGE1) hideNode(parts.stage1, 'stage1')
  if (t >= T_FAIRING) {
    hideNode(parts.fairingHalfA, 'fairing')
    hideNode(parts.fairingHalfB, 'fairing')
  }

  if (t >= T_SEP) {
    // 拖到入轨段时镜头不能留在"箭体那一帧"的位置：先记住现在的相对机位，
    // 等飞船就位后原样搬过去。不走进 startOrbit 的飞行动画（camera 已被用户拖过，硬飞会二次抖）
    const prevOff = camera && controls ? camera.position.clone().sub(controls.target) : null
    startOrbit(alt, true)
    orbitPhi = (t - T_SEP) * ORBIT_W * ORBIT_SPEEDUP
    if (payload) {
      // 跳到入轨：卫星落到对应轨道相位，太阳翼从头开始展开（8s 动画，看得见）
      sepAt = elapsed
      payload.position.copy(orbitPos(orbitPhi, altAt(t)))
      const radial = payload.position.clone().setY(payload.position.y + EARTH_R).normalize()
      payload.quaternion.setFromUnitVectors(UP, radial)
      payload.scale.setScalar(ROCKET_S * 1.05)
      payload.userData.deploy(0)

      // 机位：方向沿用刚才的视角，距离收进到能看清飞船的范围
      if (prevOff && camera && controls && !overviewMode.value) {
        camTween = null
        const off = prevOff.clone()
        if (off.length() > 10) off.setLength(10)
        controls.target.copy(payload.position)
        camera.position.copy(payload.position).add(off)
        camera.lookAt(controls.target)
        controls.update()
      }
    }
  }

  stageText.value = t >= T_SEP ? '船箭分离 · 太阳翼展开中' : stageNameAt(t)

  clockText.value = fmtClock(t)
  altText.value = alt.toFixed(1)
  progress.value = progressAtTime(t)
  rebuildTrail(t)
  if (payload) pushTrail(payload.position.x, payload.position.y, payload.position.z)
}

// —— 指针拖动（window 级监听，指针拖出进度条也不会断）——
const dragTip = ref('')
let dragPointerId = null
let lastPreview = 0

const posToProgress = (clientX) => {
  const el = trackRef.value
  if (!el) return 0
  const r = el.getBoundingClientRect()
  if (!r.width) return 0
  return clamp01((clientX - r.left) / r.width)
}

// ==================== 飞行轨迹 + 相机（全景 / 火箭发射中心 两档） ====================
const overviewMode = ref(false)
// 全景机位不再写死坐标，而是"从地心沿中国中心方向退出去"：
// 这样画面正中心永远压在中国版图中心，地球弧面也完整入画（不随地球姿态变化而偏）
const CHINA_LNG = 104.113164 // china.json 里的 centroid
const CHINA_LAT = 37.570667
const OVERVIEW_DIST = 26000 // 距地心距离：地球盘约占画面高度八成
const OVERVIEW_TILT_DEG = 0 // 只在需要侧一点角度时用，默认正对
let overviewDir = new THREE.Vector3(0, 1, 0) // 中国中心方向，挂载后按地球姿态算
let earthAxisVec = new THREE.Vector3(0, 1, 0) // 地球自转轴（南北极连线），全景时当"上方向"
let gridGroup = null // 经纬网 + 极轴 + 赤道的图层
const padCenter = new THREE.Vector3(0, 6, 0) // 发射中心注视点，挂载后按发射台位置算

// 全景自己的一套镜头：绕极轴转方位角 + 在极平面里改俯仰 + 推拉。
// 为什么不用 OrbitControls：它的球坐标是绕场景 y 轴算的，而地球极轴是斜的，
// 交给它就会被拽回 y 轴方向，中国直接被甩到画面边上去。
const OV_MIN_DIST = 12000 // 再近地球就切边了
const OV_MAX_DIST = 36000
const OV_PHI_MIN = 0.36 // 极角下限：不许翻到北极正上方
const OV_PHI_MAX = THREE.MathUtils.degToRad(124) // 极角上限：能往下压着看南半球，但永远到不了南极
// 全景镜头带"笨重手感"：拖的是目标角，镜头用阻尼去追目标（追不上才有重量感），
// 松手后按拖拽末速度继续滑一段，再指数衰减停下 —— 像手推一颗很重的球，推得动、停得慢
const ovView = {
  az: 0, // 实际方位角
  phi: 0, // 实际极角
  dist: OVERVIEW_DIST,
  targetAz: 0, // 手指指向的目标方位角
  targetPhi: 0,
  velAz: 0, // 松手瞬间的角速度（rad/s）
  velPhi: 0,
  dragging: false,
  x: 0,
  y: 0,
  lastT: 0,
}

const OV_DRAG_GAIN_AZ = 0.0042 // 每像素改多少弧度
const OV_DRAG_GAIN_PHI = 0.0035
const OV_FOLLOW_K = 4.6 // 镜头追目标的速度：越小越"沉"
const OV_INERTIA_DAMP = 3.2 // 惯性衰减速度：越小滑得越久
const OV_VEL_MAX = 3.4 // 甩太快就限一下，别让镜头原地转晕

/** 极角 phi = 视线方向与北极轴的夹角；0 在北极头顶、π 在南极头顶 */
function ovDirection() {
  const base = overviewDir.clone().applyAxisAngle(earthAxisVec, ovView.az)
  const phiNow = Math.acos(Math.min(1, Math.max(-1, base.dot(earthAxisVec))))
  // phi 没设过（<=0）就用中国中心自身的极角，别被下限硬拽到北极那边去
  const phi = Math.min(OV_PHI_MAX, Math.max(OV_PHI_MIN, ovView.phi > 0 ? ovView.phi : phiNow))
  if (Math.abs(phi - phiNow) < 1e-6) return base
  // 绕"极轴 × 当前方向"这根横轴转，等于在过中国中心的极平面里上下摆
  const tiltAxis = new THREE.Vector3().crossVectors(earthAxisVec, base)
  if (tiltAxis.lengthSq() < 1e-9) return base
  tiltAxis.normalize()
  return base.applyAxisAngle(tiltAxis, phi - phiNow)
}

/** 按"地心 + 当前视线方向 + 距离"重新摆机位，北永远朝上 */
function ovApply() {
  if (!camera || !controls) return
  const dir = ovDirection()
  camera.up.copy(earthAxisVec)
  controls.target.copy(EARTH_CENTER)
  camera.position.copy(EARTH_CENTER).addScaledVector(dir, ovView.dist)
  camera.lookAt(EARTH_CENTER)
}

/** 全景机位的世界坐标（给飞行动画算终点用） */
function ovWorldPos() {
  return EARTH_CENTER.clone().addScaledVector(ovDirection(), ovView.dist)
}

/** 每帧推进全景镜头：先跑惯性，再让实际角度阻尼追目标 */
function ovTick(step) {
  const now = performance.now()
  // 松手后 160ms 内的速度算"甩出去"的余力；更久的停顿就是停稳了
  if (!ovView.dragging && now - ovView.lastT < 160) {
    ovView.targetAz += ovView.velAz * step
    const rawPhi = ovView.targetPhi + ovView.velPhi * step
    const phi = Math.min(OV_PHI_MAX, Math.max(OV_PHI_MIN, rawPhi))
    if (phi !== rawPhi) ovView.velPhi = 0 // 撞到上下限就别硬顶了
    ovView.targetPhi = phi
  }
  const decay = Math.exp(-step * OV_INERTIA_DAMP)
  ovView.velAz *= decay
  ovView.velPhi *= decay
  if (Math.abs(ovView.velAz) < 1e-4) ovView.velAz = 0
  if (Math.abs(ovView.velPhi) < 1e-4) ovView.velPhi = 0

  // 阻尼追随：手指已经走远了，镜头还在后面慢慢跟上，这就是"沉"
  const ease = 1 - Math.exp(-step * OV_FOLLOW_K)
  ovView.az += (ovView.targetAz - ovView.az) * ease
  ovView.phi += (ovView.targetPhi - ovView.phi) * ease
}

// ---------- 相机飞行：绕地心的弧线插值，不会从球里穿过去 ----------
const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2)
let camTween = null

function flyToCamera(toPos, toUp, dur = 1.0) {
  if (!camera) return
  const d0 = camera.position.clone().sub(EARTH_CENTER)
  const d1 = toPos.clone().sub(EARTH_CENTER)
  const r0 = d0.length()
  const r1 = d1.length()
  const n0 = d0.clone().normalize()
  const n1 = d1.clone().normalize()
  const axis = new THREE.Vector3().crossVectors(n0, n1)
  let angle = Math.acos(Math.min(1, Math.max(-1, n0.dot(n1))))
  if (axis.lengthSq() < 1e-7) {
    // 几乎同方向：随便找根垂直轴，保证插值能走
    axis.crossVectors(n0, new THREE.Vector3(0, 1, 0))
    if (axis.lengthSq() < 1e-7) axis.set(1, 0, 0)
    angle = 0
  }
  axis.normalize()
  camTween = {
    t: 0,
    dur,
    n0,
    r0,
    r1,
    axis,
    angle,
    u0: camera.up.clone(),
    u1: toUp.clone(),
  }
  if (controls) controls.enabled = false
}

function stepCameraTween(step) {
  if (!camTween || !camera) return
  camTween.t += step
  const k = easeInOut(Math.min(1, camTween.t / camTween.dur))
  const dir = camTween.n0.clone().applyAxisAngle(camTween.axis, camTween.angle * k)
  camera.position
    .copy(EARTH_CENTER)
    .addScaledVector(dir, camTween.r0 + (camTween.r1 - camTween.r0) * k)
  camera.up.copy(camTween.u0).lerp(camTween.u1, k)
  if (camera.up.lengthSq() < 1e-6) camera.up.copy(camTween.u1)
  camera.up.normalize()
  if (overviewMode.value) camera.lookAt(EARTH_CENTER)
  else {
    // 飞行途中准星一路收到最终注视点：没点火收发射台，点了火就收火箭
    if (controls) controls.target.lerp(aimPoint(), k)
    camera.lookAt(controls ? controls.target : padCenter)
  }
  if (k >= 1) {
    camTween = null
    if (overviewMode.value) {
      ovApply()
    } else if (controls) {
      controls.enabled = true
      controls.target.copy(aimPoint())
      camera.lookAt(controls.target)
    }
  }
}

/** 相机近远裁面按档切换：这是修"叠面闪烁"的关键一招。
 *  深度缓冲精度大致按 Δz ≈ 2^-24 · (far−near) z² / (2·far·near) 走，near 越小越糊；
 *  原来 near 0.05 全场景通用，在 26000 距离处精度只有几百千米，网格和贴图必然互相抢占像素。
 *  全景档 near 提到 2000（最近物体也在 4800 开外，不会切到东西），精度立刻到十公里级。 */
function setCameraClip(near, far) {
  if (!camera) return
  camera.near = near
  camera.far = far
  camera.updateProjectionMatrix()
}

/** 进全景：从当前机位飞过去，落到中国正上方，露出经纬网 */
function enterOverview(instant = false) {
  overviewMode.value = true
  // 极角取中国中心自身的角度：这样落点正对中国，不偏南北
  const homePhi = overviewDir.angleTo(earthAxisVec)
  ovView.az = 0
  ovView.phi = homePhi
  ovView.targetAz = 0
  ovView.targetPhi = homePhi
  ovView.velAz = 0
  ovView.velPhi = 0
  ovView.dragging = false
  ovView.dist = OVERVIEW_DIST
  if (chinaOutline) chinaOutline.visible = true
  if (gridGroup) gridGroup.visible = true
  // 全景：near 拉远换深度精度；星空壳（半径 380~660）会被裁掉，整体放大 4 倍留在画面里
  setCameraClip(2000, 60000)
  if (stars) stars.scale.setScalar(5)
  if (!camera) return
  if (instant) {
    ovApply()
    if (controls) controls.enabled = false
    return
  }
  flyToCamera(ovWorldPos(), earthAxisVec, 1.15)
}

/** 进发射中心档：飞到发射场侧后方，机位从此钉死，只让准星锁发射中心 */
function enterCenter(instant = false) {
  overviewMode.value = false
  if (chinaOutline) chinaOutline.visible = false
  if (gridGroup) gridGroup.visible = false
  // 回近景：near 恢复贴地精度，星空壳也恢复原尺寸
  setCameraClip(0.05, 40000)
  if (stars) stars.scale.setScalar(1)
  const focus = aimPoint()
  const to = camPosFor(focus)
  if (instant || !camera) {
    camera.position.copy(to)
    camera.up.set(0, 1, 0)
    if (controls) {
      controls.enabled = true
      controls.target.copy(focus)
    }
    camera.lookAt(focus)
    return
  }
  controls.target.copy(focus)
  flyToCamera(to, new THREE.Vector3(0, 1, 0), 1.15)
}

/** 中间那颗按钮：全景档是「火箭发射中心」，切进近景就变成「点火」，点完火再变成「复位」 */
const centerBtnText = computed(() =>
  overviewMode.value ? '火箭发射中心' : canIgnite.value ? '点火' : '复位',
)
const onCenterBtn = () => {
  if (overviewMode.value) enterCenter()
  else if (canIgnite.value) ignite()
  else resetAll()
}

/** 操作提示随档位换，省得全景看一套、近景还看全景的说明 */
const hintText = computed(() =>
  overviewMode.value
    ? '全景：左键拖动绕南北极轴转 · 滚轮缩放 · 俯仰有上限，翻不到南极 · 切视角走飞行动画'
    : '近景：左键拖动绕火箭环视 · 滚轮缩放 · 点火后相机自动跟拍，点「复位」或「全景」回到初始',
)

/** 回全景 = 一切归零：火箭、分离件、时间轴、HUD 全回初始，再从当前机位弧线飞回全景 */
function backToOverview() {
  if (overviewMode.value) {
    enterOverview(true)
    return
  }
  resetAll(true) // keepCamera：镜头不挪，物件瞬间归位
  enterOverview()
}

const ovDown = (e) => {
  if (!overviewMode.value || camTween) return
  ovView.dragging = true
  ovView.x = e.clientX
  ovView.y = e.clientY
  ovView.velAz = 0
  ovView.velPhi = 0
  ovView.lastT = performance.now()
}
const ovMove = (e) => {
  if (!overviewMode.value || !ovView.dragging || camTween) return
  const dx = e.clientX - ovView.x
  const dy = e.clientY - ovView.y
  ovView.x = e.clientX
  ovView.y = e.clientY
  // 横向拖动 → 绕南北极轴转圈（手往右拖，地球就往右转，跟捏着地球仪一致）；
  // 纵向拖动 → 手往下拖视线上抬看北半球，往上拖则压下来看南半球，但夹在南极之前
  const dAz = -dx * OV_DRAG_GAIN_AZ
  const dPhi = -dy * OV_DRAG_GAIN_PHI
  const now = performance.now()
  const dt = Math.max(0.008, (now - ovView.lastT) / 1000)
  ovView.lastT = now
  ovView.targetAz += dAz
  const rawPhi = ovView.targetPhi + dPhi
  const clampedPhi = Math.min(OV_PHI_MAX, Math.max(OV_PHI_MIN, rawPhi))
  if (clampedPhi === rawPhi) {
    // 只有还能动的时候才记速度，撞到上下限就归零
    const vAz = dAz / dt
    const vPhi = dPhi / dt
    ovView.velAz = Math.max(-OV_VEL_MAX, Math.min(OV_VEL_MAX, ovView.velAz * 0.55 + vAz * 0.45))
    ovView.velPhi = Math.max(-OV_VEL_MAX, Math.min(OV_VEL_MAX, ovView.velPhi * 0.55 + vPhi * 0.45))
  } else {
    ovView.velAz = ovView.velAz * 0.55
    ovView.velPhi = 0
  }
  ovView.targetPhi = clampedPhi
}
const ovUp = () => {
  ovView.dragging = false
  ovView.lastT = performance.now()
}
const ovWheel = (e) => {
  if (!overviewMode.value || camTween) return
  e.preventDefault()
  const step = e.deltaY > 0 ? 1.08 : 1 / 1.08
  ovView.dist = Math.min(OV_MAX_DIST, Math.max(OV_MIN_DIST, ovView.dist * step))
  ovApply()
}
const TRAIL_MAX = 4000
let trailLine = null
let trailDots = null
let trailGeo = null
let trailPos = null
let trailCount = 0
const lastTrailPt = new THREE.Vector3()

/** 轨迹点用的软圆点贴图，避免默认方块点 */
function makeTrailDot() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.3, 'rgba(214,236,255,0.9)')
  g.addColorStop(0.65, 'rgba(140,190,255,0.35)')
  g.addColorStop(1, 'rgba(90,140,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(c)
  tex.needsUpdate = true
  return tex
}

function buildTrail() {
  trailPos = new Float32Array(TRAIL_MAX * 3)
  trailGeo = new THREE.BufferGeometry()
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3))
  trailGeo.setDrawRange(0, 0)

  trailLine = new THREE.Line(
    trailGeo,
    new THREE.LineBasicMaterial({
      color: 0xcfe9ff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  )
  trailDots = new THREE.Points(
    trailGeo,
    new THREE.PointsMaterial({
      color: 0xeaf6ff,
      size: 2.6, // 固定像素大小，拉远也看得见这串点
      sizeAttenuation: false,
      map: makeTrailDot(),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  )
  trailLine.frustumCulled = false
  trailDots.frustumCulled = false
  trailLine.renderOrder = 3
  trailDots.renderOrder = 4
  scene.add(trailLine, trailDots)
  trailCount = 0
}

function clearTrail() {
  trailCount = 0
  if (trailGeo) trailGeo.setDrawRange(0, 0)
}

function pushTrail(x, y, z) {
  if (!trailGeo || trailCount >= TRAIL_MAX) return
  const i = trailCount * 3
  trailPos[i] = x
  trailPos[i + 1] = y
  trailPos[i + 2] = z
  trailCount++
  trailGeo.setDrawRange(0, trailCount)
  trailGeo.attributes.position.needsUpdate = true
  lastTrailPt.set(x, y, z)
}

/** 真实弹道有重力转向：横向位移随高度累积，箭体跟着压低机头，轨迹才是一条能看见的斜线 */
const pathX = (a) => (0.3 * a * a) / (a + 30)
const driftX = (t) => pathX(visAlt(altAt(t)))
const pathTilt = (a) => Math.atan2(pathX(a + 0.05) - pathX(a), 0.05)

/** 按真实高度曲线把 0~t 的路径整段补出来，跳段之后轨迹也不会断 */
function rebuildTrail(t) {
  clearTrail()
  lastTrailPt.set(0, ROCKET_Y0, 0)
  for (let tt = 0; tt <= t; tt += 2) pushTrail(driftX(tt), ROCKET_Y0 + visAlt(altAt(tt)), 0)
  pushTrail(driftX(t), ROCKET_Y0 + visAlt(altAt(t)), 0)
}

/** 准星锁地心：只给全景用，镜头绕着地球这一个点转 */
function aimAtEarth() {
  if (!controls || !camera) return
  controls.target.copy(EARTH_CENTER)
  camera.lookAt(controls.target)
  controls.update()
}

/** 跟随相机的注视点：火箭阶段取箭体中下部，入轨后取卫星 */
function followFocus() {
  return payload
    ? payload.position.clone()
    : new THREE.Vector3(rocket.position.x, rocket.position.y + FOCUS_Y_K * ROCKET_S, 0)
}

/** 默认档的准星：盯火箭，但相机自己一步都不挪（靠原地转头目送） */
function aimAtRocket() {
  if (!controls || !camera || !rocket) return
  controls.target.copy(followFocus())
  camera.lookAt(controls.target)
  controls.update()
}

/** 发射中心档的准星：没点火时钉在发射台；一点火就改咬火箭，入轨后再咬卫星。
 *  这就是"跟着火箭走"的那根视线，和下面的跟拍机位是一对 */
function aimPoint() {
  return phase.value === 'ready' || !rocket ? padCenter.clone() : followFocus()
}

/** 立刻把准星挪到当前该看的东西上（初始化/复位用，不做插值） */
function aimAtCenter() {
  if (!controls || !camera) return
  controls.target.copy(aimPoint())
  camera.lookAt(controls.target)
  controls.update()
}

/** 跟拍机位：相对注视点的固定偏移，点火后整台相机就跟着这个偏移平移 */
const CAM_START_V = new THREE.Vector3(CAM_START.x, CAM_START.y, CAM_START.z)

/** 相机摆到"注视点 + 固定偏移"的位置（点火后用来跟拍火箭） */
function camPosFor(target) {
  return target.clone().add(CAM_START_V.clone().sub(padCenter))
}

const stageNameAt = (t) =>
  t >= T_SEP
    ? '在轨飞行'
    : t >= T_SECO
      ? '二级关机'
      : t >= T_FAIRING
        ? '整流罩分离后 · 二级飞行'
        : t >= T_STAGE1
          ? '一级分离后 · 二级点火'
          : t >= T_BOOSTER
            ? '助推器分离后'
            : t >= T_TOWER
              ? '逃逸塔分离后'
              : t > 0.05
                ? '一级飞行'
                : '待发射'

const previewAt = (p) => {
  const t = timeAtProgress(p)
  return { t, text: `${fmtClock(t)} · ${stageNameAt(t)}` }
}

const applySeek = (t) => {
  try {
    seekTo(t)
  } catch (e) {
    errText.value = '时间轴：' + (e && e.message ? e.message : String(e))
    console.error(e)
  }
}



const onDown = (e) => {
  if (!trackRef.value) return
  dragging.value = true
  dragPointerId = e.pointerId
  const p = posToProgress(e.clientX)
  progress.value = p
  dragTip.value = previewAt(p).text
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
  if (previewAt(p).t < T_SECO) applySeek(previewAt(p).t)
}

const onMove = (e) => {
  if (!dragging.value || e.pointerId !== dragPointerId) return
  const p = posToProgress(e.clientX)
  progress.value = p
  const { t, text } = previewAt(p)
  dragTip.value = text
  // 拖动时即时预演（关机之后不动，避免每一帧重新造卫星）
  const now = performance.now()
  if (t < T_SECO && now - lastPreview > 70) {
    lastPreview = now
    applySeek(t)
  }
}

const snapTime = (t, p) => (p > 0.99 ? T_SEP : t) // 拖到最右端一定进得了轨

const onUp = (e) => {
  if (!dragging.value) return
  if (e && e.pointerId != null && e.pointerId !== dragPointerId) return
  dragging.value = false
  dragPointerId = null
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('pointerup', onUp)
  window.removeEventListener('pointercancel', onUp)
  applySeek(snapTime(timeAtProgress(progress.value), progress.value))
  dragTip.value = ''
}

function resetAll(keepCamera = false) {
  phase.value = 'ready'
  Object.keys(separated).forEach((k) => (separated[k] = false))
  setFlamePower(0)
  audio.stop()
  lastThrustSent = -1
  shakeAmp = 0
  ignStart = -1
  liftStart = -1
  flying = false
  baseTilt = 0
  readyAt = elapsed
  ascentVel = 0
  setFlameLen(0)
  setFlameWide(1)
  clearTrail()
  clockText.value = 'T+ 00:00.0'
  altText.value = '0.0'
  stageText.value = '待发射'
  progress.value = 0
  dragging.value = false
  lastHudAt = -1
  // 卫星复位
  if (payload) {
    scene.remove(payload)
    payload = null
  }
  orbitPhi = 0
  sepAt = -1
  if (rocket) rocket.visible = true
  if (sky) sky.material.uniforms.uSpace.value = 0
  resetting = !keepCamera
  // 机位也一并回家，省得用户哭诉"复位只复位了火箭"；复位一律回发射中心档
  camTween = null
  if (keepCamera) {
    // 全景档里复位：镜头留在全景不许挪，箭体/分离件直接瞬回原位
    // （26000 外这点位移看不见，没必要再做一段插值动画）
    if (rocket) {
      rocket.position.set(0, ROCKET_Y0, 0)
      rocket.rotation.set(0, 0, 0)
    }
    originals.forEach((d, o) => {
      if (o.parent !== d.parent) d.parent.attach(o)
      o.position.copy(d.pos)
      o.rotation.copy(d.rot)
      o.visible = true
      o.userData.fly = null
    })
    prevRocketY = rocket ? rocket.position.y : 0
  } else if (camera) {
    enterCenter(true)
  }

  // 尾焰回到一级底部
  if (flame && rocket) {
    rocket.add(flame)
    flame.position.set(0, FLAME_ANCHOR_Y, 0)
    flame.scale.set(1, 1, 1)
  }
  originals.forEach((d, o) => (o.userData.fly = null))
}

// ==================== 初始化 ====================

onMounted(() => {
  sceneView = new SceneView(container.value, {
    mode: '',
    bgColor: 0x070a12,
    // 地理投影：投影中心 = 酒泉卫星发射中心，场景原点就落在这个经纬度上
    geo: { center: [LAUNCH_LNG, LAUNCH_LAT], worldScale: GEO_WORLD_SCALE },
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
      maxDistance: 60000,
      minPolarAngle: 0.001,
      maxPolarAngle: Math.PI - 0.001,
      enablePan: true,
      zoomSpeed: 1.2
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
  const earth = createEarth(EARTH_R)
  earthBody = earth.getObjectByName('earthBody')
  earthAtmo = earth.getObjectByName('earthAtmosphere')
  earthHalo = earth.getObjectByName('earthHalo')
  earthClouds = earth.getObjectByName('earthClouds')
  // 中国國界动态描边挂在 earth group 里：父级的经纬度对齐旋转会一并套到轮廓上
  chinaOutline = createChinaOutline(EARTH_R)
  chinaOutline.visible = false
  earth.add(chinaOutline)
  // 全景要对着"中国版图中心"：把贴图坐标下的中国中心转到场景里，机位就顺着这根轴往外退
  overviewDir = geoUnit(CHINA_LNG, CHINA_LAT).applyQuaternion(earth.quaternion).normalize()
  earthAxisVec = new THREE.Vector3(0, 1, 0).applyQuaternion(earth.quaternion).normalize()
  // 经纬网 + 南北极轴 + 赤道 + 文字标签：只在全景档露脸（近景离地几公里，网格全是干扰）
  gridGroup = createGlobeGrid(EARTH_R)
  gridGroup.visible = false
  earth.add(gridGroup)
  scene.add(earth)
  scene.add(createLocalGround(EARTH_R, LOCAL_CAP))
  const apronG = buildApron()

  const pad = buildPad()
  pad.position.y = 0

  // 侧后方冷光补轮廓，避免纯逆光把箭体压成剪影
  const rim = new THREE.DirectionalLight(0x9dc6ff, 1.1)
  rim.position.set(-0.064, 0.049, -0.074)
  scene.add(rim)

  // 箭塔/发射台/水泥坪都是按"箭模型旧单位"建的，统一缩到真 1:1，才算和高度同一把尺子
  rocket = createRocketModel()
  ROCKET_S = ROCKET_H / (rocket.userData.totalHeight || 11.8)
  ROCKET_Y0 = 0.19 * ROCKET_S
  CAM_START = { x: 17.5 * ROCKET_S, y: 8.6 * ROCKET_S, z: 23 * ROCKET_S }
  // 发射场位置走 SceneView 的地理投影：传入酒泉经纬度，结果就是相对 geo.center 的场景坐标。
  // 现在 geo.center 就取发射场的经纬度，所以结果是 (0,0,0)；换了投影中心发射场会跟着挪，不用改代码。
  const launchBase = sceneView.projectToScene(LAUNCH_LNG, LAUNCH_LAT, 0)
  rocket.scale.setScalar(ROCKET_S)
  rocket.position.set(launchBase.x, launchBase.y + ROCKET_Y0, launchBase.z)
  scene.add(rocket)
  pad.scale.setScalar(ROCKET_S)
  pad.position.copy(launchBase)
  scene.add(pad)
  groundJet = pad.userData.groundJet || null
  apronG.scale.setScalar(ROCKET_S)
  apronG.position.copy(launchBase)
  scene.add(apronG)
  // 发射中心注视点：发射台中部，两个档位共用一个准星
  padCenter.set(launchBase.x, launchBase.y + 5.2 * ROCKET_S, launchBase.z)
  buildTrail()

  flame = rocket.userData.flame
  boosterFlames = rocket.userData.boosterFlames || []
  prevRocketY = rocket.position.y
  setFlamePower(0)

  const parts = rocket.userData.parts
  ;['stage1', 'stage2', 'fairingHalfA', 'fairingHalfB', 'spacecraft', 'escapeTower'].forEach((k) => {
    const o = parts[k]
    originals.set(o, { pos: o.position.clone(), rot: o.rotation.clone(), parent: o.parent })
  })
  parts.boosters.children.forEach((b) => {
    boosterGroups.push(b)
    originals.set(b, { pos: b.position.clone(), rot: b.rotation.clone(), parent: b.parent })
  })

  camera.fov = 34
  // far 必须大于天穹球半径（20000），否则抬头看火箭时天穹球面被远裁掉一片、露出黑色背景
  camera.near = 0.05
  camera.far = 40000
  camera.position.set(CAM_START.x, CAM_START.y, CAM_START.z)
  camera.updateProjectionMatrix()

  controls.rotateSpeed = 0.55
  controls.zoomSpeed = 1.2
  controls.enablePan = false
  // 准星一直在火箭身上，距离按"离火箭"算：最近贴到箭体表面，最远拉到 2000 看整条轨迹
  controls.minDistance = 0.6
  controls.maxDistance = 34000 // 准星在发射中心，最远得能退到看整颗地球
  aimAtCenter()

  // ==================== 每帧推进 ====================
  sceneView.animateCallback = (dt) => {
    try {
      const step = Math.min(dt || 0, 0.05)
      elapsed += step

      if (flame) flame.userData.tick(elapsed)
      // 音效随观测距离衰减：贴近发射台是满功率轰鸣，往外退越听越闷，超出听觉半径就彻底安静
      if (camera) {
        const soundAt = payload ? payload.position : rocket ? rocket.position : null
        if (soundAt) audio.setProximity(camera.position.distanceTo(soundAt))
      }
      boosterFlames.forEach((f) => f.userData.tick(elapsed + 0.7))
      if (stars) stars.material.uniforms.uTime.value = elapsed
      // 中国国界流光：只在全景档跑（不可见时也照样推进时间，切过去就是接上状态）
      if (chinaOutline) chinaOutline.userData.tick(elapsed)
      // 云层漂移：两层反向差速绕本地 y 轴（地球自转轴）转，低层厚云慢、高层卷云快，
      // 交错处出视差；uTime 另外驱动 uv 自漂和噪声扭曲，云边一直在缓慢"长"
      if (earthClouds) {
        const cl = earthClouds.children
        if (cl[0]) {
          cl[0].rotation.y += step * 0.0026
          cl[0].material.uniforms.uTime.value = elapsed
        }
        if (cl[1]) {
          cl[1].rotation.y -= step * 0.0011
          cl[1].material.uniforms.uTime.value = elapsed
        }
      }
      // 外层辉光壳是 BackSide：相机一旦落进球内（近景发射场、起飞爬升段），
      // 它就会把整片天空糊成蓝色。所以只在相机跑出大气层以后才放它出来
      if (earthHalo) {
        earthHalo.visible = camera.position.distanceTo(EARTH_CENTER) > EARTH_R * 1.05
      }

      // 导流槽火舌：跟着推力亮，箭一离台就随高度淡掉
      if (groundJet) {
        const gjp = thrustLevel * clamp01(1 - altAt(elapsed) / 5)
        groundJet.visible = gjp > 0.04
        groundJet.material.opacity = gjp * 0.8
        groundJet.scale.set(0.85 + 0.28 * Math.sin(elapsed * 9.3), 1, 0.9 + 0.18 * Math.sin(elapsed * 6.1 + 1.2))
      }

      // 点火交给"点火"按钮（复位后不再自己偷偷烧起来），这里只跑点火过程的动画
      // 0–0.45s：焰长从 0.18 拉到满、推力过冲一下再回落 —— 尾焰是"射出来"的，不是整根瞬间亮
      if (phase.value === 'ignition' && ignStart >= 0) {
        const sinceIgn = elapsed - ignStart
        const jet = clamp01(sinceIgn / 0.28) // 喷射展开：0.28s 内整根焰冲出来
        const k = clamp01(sinceIgn / 1.2) // 推力建立
        const over = 1 + 0.35 * Math.exp(-sinceIgn * 3) // 点火那一下的过冲
        setFlameLen(0.5 + 0.5 * easeOutQuad(jet))
        // 点火瞬间横向铺开包住箭尾，0.5s 内收成一根
        setFlameWide(1 + 0.5 * Math.exp(-sinceIgn * 2.2))
        // 别从 0 开始涨：一按就有一团火冲出来（0.4 起步），0.28s 内到 1
        setFlamePower(Math.min(1, (0.4 + 0.6 * easeOutQuad(jet)) * over) * 0.95)
        shakeAmp = easeOutQuad(k) * 0.9
        if (k >= 1) {
          phase.value = 'flight'
          flying = true
          liftStart = elapsed
          setFlameLen(1)
          setFlameWide(1)
        }
      }

      // 升空：按真实时序的高度-时间曲线走，不再用匀加速硬推
      if (phase.value === 'flight' && flying) {
        const t = elapsed - liftStart
        const alt = altAt(t)
        // 竖直速度用差分取，分离件继承它才有真实惯性
        ascentVel = (visAlt(altAt(t + 0.4)) - visAlt(alt)) / 0.4
        baseTilt = -pathTilt(visAlt(alt))
        rocket.position.set(driftX(t), ROCKET_Y0 + visAlt(alt), 0)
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

        // 真时序还没到第一个分离点时，阶段文案得说"正在爬升"，别一路挂着"待发射"
        if (t < T_TOWER) stageText.value = `起飞 · 一级飞行 · ${alt.toFixed(0)} km`

        // 真实时序分级：T+128 逃逸塔、130 助推、160 一级、196 整流罩
        const parts = rocket.userData.parts
        if (t >= T_TOWER && !separated.escapeTower) {
          sepTower(parts)
          stageText.value = `逃逸塔分离 · ${alt.toFixed(0)} km`
        }
        if (t >= T_BOOSTER && !separated.boosters) {
          sepBoosters()
          stageText.value = `助推器分离 · ${alt.toFixed(0)} km`
        }
        if (t >= T_STAGE1 && !separated.stage1) {
          sepStage1(parts)
          stageText.value = `一级分离 · 二级点火 · ${alt.toFixed(0)} km`
        }
        if (t >= T_FAIRING && !separated.fairing) {
          sepFairing(parts)
          stageText.value = `整流罩分离 · ${alt.toFixed(0)} km`
        }

        // 二级关机：真空里没有明显火焰，尾焰直接收掉
        if (t >= T_SECO) {
          setFlamePower(0)
          if (!payload) {
            stageText.value = '二级关机'
            startOrbit(alt)
          }
        } else if (t < T_SECO) {
          setFlamePower(0.95)
        }

        // 天空随高度褪向深空（100 km 附近基本全黑）
        if (sky) sky.material.uniforms.uSpace.value = clamp01((alt - 8) / 120)
      }

      // 入轨后：卫星沿近地圆轨道飞，太阳翼展开
      if (payload) {
        orbitPhi += step * ORBIT_W * ORBIT_SPEEDUP
        const altNow = Math.max(altAt(elapsed), ORBIT_ALT_INIT)
        const pos = orbitPos(orbitPhi, altNow)
        payload.position.copy(pos)
        const radial = pos.clone().setY(pos.y + EARTH_R).normalize()
        payload.quaternion.setFromUnitVectors(UP, radial)
        const k = sepAt >= 0 ? (elapsed - sepAt) / 8 : 0
        payload.userData.deploy(k)
        if (sepAt >= 0 && elapsed - sepAt > 8.2) stageText.value = '在轨飞行 · 太阳翼展开'
      }

      // 轨迹：飞行段按位移补点，入轨后继续画轨道弧
      if (payload) {
        if (lastTrailPt.distanceToSquared(payload.position) > 900) {
          pushTrail(payload.position.x, payload.position.y, payload.position.z)
        }
      } else if (flying && rocket) {
        if (lastTrailPt.distanceToSquared(rocket.position) > 9) {
          pushTrail(rocket.position.x, rocket.position.y, rocket.position.z)
        }
      }

      // 地球自转（加速演示，否则真实 15°/h 肉眼看不出来）
      // 地球不再自转：火箭、发射平台、地表球冠都钉死在酒泉这个经纬度上，
      // 一转贴图就跟场景里的发射场错开（看着像发射场漂洋过海）


      // 起飞计时 + 真实高度读数：约 12Hz 刷新，不动 60fps 的渲染节奏
      if (elapsed - lastHudAt > 0.08) {
        lastHudAt = elapsed
        const tFly = flying ? Math.max(0, elapsed - liftStart) : 0
        clockText.value = fmtClock(tFly)
        altText.value = payload ? Math.max(altAt(tFly), ORBIT_ALT_INIT).toFixed(1) : altAt(tFly).toFixed(1)
        if (!dragging.value) progress.value = progressAtTime(tFly)
      }

      // 抖动：高频小幅，不能像乱飘；基线是弹道倾角，别把姿态抖没了
      if (shakeAmp > 0.001) {
        const s = shakeAmp * 0.004
        rocket.rotation.z = baseTilt + Math.sin(elapsed * 78) * s
        rocket.rotation.x = Math.cos(elapsed * 66) * s
      } else {
        rocket.rotation.z = baseTilt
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
        rocket.position.x += (0 - rocket.position.x) * lerpK
        rocket.rotation.x *= 0.9
        rocket.rotation.z *= 0.9
        if (Math.abs(rocket.position.y - ROCKET_Y0) > 0.02) done = false

        originals.forEach((d, o) => {
          o.visible = true
          o.userData.fly = null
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

      // 相机两档：全景（自定义机位，绕南北极轴转）/ 火箭发射中心（机位钉死，准星锁发射台）
      if (!resetting && controls && rocket) {
        if (camTween) {
          // 视角切换一律走飞行插值，不生硬跳
          stepCameraTween(step)
        } else if (overviewMode.value) {
          // 全景：先跑惯性 + 阻尼追随，再机位落到"地心 + 当前视线方向"上
          ovTick(step)
          ovApply()
        } else {
          // 发射中心档：准星钉住该看的点 —— 没点火是发射台，点火后是火箭本身。
          // 机位一律按"注视点 + 相对偏移"显式摆回去，不指望 OrbitControls 自己搬相机：
          //   · 未点火：偏移每帧重算，机位原地不动，纯目送
          //   · 点火后：偏移被按住不动，整台相机跟着准星平移，等于一台跟拍摄像机
          const lifted = phase.value !== 'ready'
          const off = camera.position.clone().sub(controls.target)
          if (lifted) {
            if (payload) {
              // 入轨后飞船在轨道上拖着 144 单位/秒跑，阻尼追会永远差 20 多单位 → 船直接飘出画面。
              // 这一段不追，准星死死钉在飞船上
              controls.target.copy(followFocus())
            } else {
              // 上升段：指数阻尼追，准星不会跟着弹道一跳一跳，而是稳稳咬住箭体
              const kFollow = 1 - Math.exp(-step * 6.5)
              controls.target.lerp(aimPoint(), kFollow)
            }
          } else {
            controls.target.copy(padCenter)
          }
          controls.update()
          camera.position.copy(controls.target).add(off)
          camera.lookAt(controls.target)
        }

        // 天空色按"相机自身高度"算，镜头被拉得很高时天才该发黑
        const camAlt = camera.position.distanceTo(EARTH_CENTER) - EARTH_R
        if (sky) sky.material.uniforms.uSpace.value = clamp01((camAlt - 8) / 120)
      }

      if (sky) sky.position.copy(camera.position)
      if (stars) stars.position.copy(camera.position)
    } catch (e) {
      errText.value = e && e.message ? e.message : String(e)
      console.error(e)
    }
  }

  sceneView.start()

  // 默认一进来就是全景：先站近景再看它飞出去，也耽误用户时间
  enterOverview(true)

  // 全景的手动镜头：在画布上拖动 = 绕极轴转 + 有限俯仰，滚轮 = 推拉
  const el = container.value
  if (el) {
    el.addEventListener('pointerdown', ovDown)
    el.addEventListener('wheel', ovWheel, { passive: false })
    window.addEventListener('pointermove', ovMove)
    window.addEventListener('pointerup', ovUp)
  }
})

onUnmounted(() => {
  const el = container.value
  if (el) {
    el.removeEventListener('pointerdown', ovDown)
    el.removeEventListener('wheel', ovWheel)
  }
  window.removeEventListener('pointermove', ovMove)
  window.removeEventListener('pointerup', ovUp)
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
        <li>尾焰：GPU 粒子羽流（冷青白主焰 / 蓝焰芯）+ 竖向菱形激波串 + 焰尾偏金火星</li>
        <li>真实时序：T+128 逃逸塔 / 130 助推 / 160 一级 / 196 整流罩 / 580 二级关机 / 583 船箭分离</li>
        <li>高度：按公开弹道的近似曲线爬升，低空猛抬、过卡门线后转平，HUD 实时读 T+ 与高度</li>
        <li>入轨：船箭分离后先入 202 km 初始轨道，两次变轨爬到约 390 km（天宫高度），倾角 41.5°</li>
        <li>地球：1:1 真实尺度（半径 6371 km）、大气层真实厚度 100 km，球缘带散射辉光</li>
        <li>分离件：脱离箭体后继承上升速度，再受地心重力逐渐掉回地面</li>
        <li>相机：默认打开就是全景（中国正对画面中心）；全景可绕南北极轴转、上下有限俯仰并带经纬网与极轴标注，按「火箭发射中心」飞回发射场近景，切换是弧线飞行不是硬切</li>
        <li>音效：Web Audio 现场合成，低频轰鸣 + 噪声咆哮 + 点火爆响，随推力变化</li>
      </ul>
    </aside>

    <div v-show="!overviewMode" class="timeline">
      <div class="tl-main">
        <div class="tl-labels" :style="{ height: labelsHeight + 'px' }">
          <span
            v-for="(m, i) in markerRows"
            :key="i"
            class="tl-label"
            :class="[m.align || '', m.passed ? 'passed' : '']"
            :style="{ left: m.left + '%', top: m.row * 12 + 'px' }"
            >{{ m.label }}</span
          >
        </div>
        <div ref="trackRef" class="tl-track" @pointerdown.stop="onDown">
          <span
            v-for="(m, i) in MARKERS"
            :key="'k' + i"
            class="tl-tick"
            :style="{ left: markerFrac(m.t) + '%' }"
          ></span>
          <div class="tl-fill" :style="{ width: progress * 100 + '%' }"></div>
          <div class="tl-pointer" :style="{ left: progress * 100 + '%' }">
            <span class="tl-tip" :class="{ show: dragging }">{{ dragTip || clockText }}</span>
          </div>
        </div>
      </div>

      <div class="tl-hud">
        <span class="hud-clock">{{ clockText }}</span>
        <span class="hud-divider"></span>
        <span class="hud-alt">高度 <b>{{ altText }}</b> km</span>
        <span class="hud-divider"></span>
        <span class="hud-stage">{{ stageText }}</span>
      </div>
    </div>

    <div class="ctrl-dock">
      <button class="ctrl-btn ghost" :class="{ active: overviewMode }" @click="backToOverview">
        {{ overviewMode ? '全景中' : '全景' }}
      </button>
      <button
        class="ctrl-btn ghost"
        :class="{ active: !overviewMode, 'ignite-btn': canIgnite && !overviewMode }"
        @click="onCenterBtn"
      >
        {{ centerBtnText }}
      </button>
      <button class="ctrl-btn ghost" @click="toggleAudio">{{ audioMuted ? '🔇 静音' : '🔊 音效' }}</button>
    </div>

    <div class="scale-card">
      <div class="sc-title">比例尺度</div>
      <div class="sc-row"><span>地球直径</span><b>12 742 km</b></div>
      <div class="sc-row"><span>场景单位</span><b>1 = 1 km</b></div>
      <div class="sc-row"><span>火箭全长</span><b>58.3 m</b></div>
      <div class="sc-row"><span>尺度比</span><b>≈ 21.9 万倍</b></div>
      <div class="sc-note">地球按 1:1 真实尺寸，箭体放大以便观看</div>
    </div>

    <div class="hint">{{ hintText }}</div>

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

  // 计时 / 高度 / 阶段：塞在进度条容器里、压在进度条下方，跟进度条同一块面板
  .tl-hud {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    margin-top: 8px;
    padding-top: 7px;
    border-top: 1px solid rgba(120, 170, 255, 0.14);
    color: #cfe0ff;
    font-variant-numeric: tabular-nums;
    pointer-events: none;

    .hud-clock {
      font-size: 13.5px;
      font-weight: 600;
      letter-spacing: 1px;
      color: #eaf3ff;
      text-shadow: 0 0 12px rgba(120, 180, 255, 0.45);
    }

    .hud-divider {
      width: 1px;
      height: 13px;
      background: rgba(120, 170, 255, 0.28);
    }

    .hud-alt {
      font-size: 11.5px;
      color: #93a6c4;

      b {
        color: #d7e6ff;
        font-weight: 600;
      }
    }

    .hud-stage {
      font-size: 11px;
      color: #7fb6ff;
      letter-spacing: 0.5px;
    }
  }

  // 进度条单独一块浮层，浮在按钮条上方；全景档整块不出现
  .timeline {
    position: absolute;
    left: 50%;
    bottom: 52px;
    transform: translateX(-50%);
    width: min(820px, calc(100% - 40px));
    padding: 8px 14px;
    border-radius: 10px;
    background: rgba(10, 16, 28, 0.68);
    border: 1px solid rgba(120, 170, 255, 0.18);
    backdrop-filter: blur(10px);
    user-select: none;
  }

  // 按钮条自己一块容器，常驻底部居中
  .ctrl-dock {
    position: absolute;
    left: 50%;
    bottom: 14px;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    padding: 6px 12px;
    border-radius: 10px;
    background: rgba(10, 16, 28, 0.68);
    border: 1px solid rgba(120, 170, 255, 0.18);
    backdrop-filter: blur(10px);
    user-select: none;

    .ctrl-btn {
      height: 22px;
      padding: 0 10px;
      font-size: 11px;
      line-height: 1;
      white-space: nowrap;
    }
  }

  .tl-main {
    min-width: 0;
  }

  .tl-labels {
    position: relative;
    height: 34px;
    margin-bottom: 0;
  }

  .tl-label {
    position: absolute;
    top: 0;
    font-size: 9.5px;
    font-weight: 500;
    line-height: 12px;
    letter-spacing: 0.4px;
    color: #7d90ad;
    white-space: nowrap;
    pointer-events: none;
    transition:
      color 0.25s ease,
      text-shadow 0.25s ease;

    // 已经飞过的阶段亮一档，一眼能看出走到哪了
    &.passed {
      color: #9fc9ff;
      text-shadow: 0 0 8px rgba(120, 180, 255, 0.35);
    }

    &.start {
      transform: none;
    }

    &.end {
      transform: none;
    }
  }

  .tl-track {
    position: relative;
    height: 8px;
    margin: 0 0 14px;
    border-radius: 4px;
    cursor: pointer;
    touch-action: none;
    background: rgba(38, 55, 86, 0.9);

    // 视觉只有 8px，但上下各扩十几像素的命中区，三角指针也一并罩住
    &::after {
      content: '';
      position: absolute;
      left: -4px;
      right: -4px;
      top: -12px;
      bottom: -20px;
    }
  }

  .tl-tick {
    position: absolute;
    top: -3px;
    bottom: -3px;
    width: 1px;
    background: rgba(150, 190, 255, 0.38);
    pointer-events: none;
  }

  .tl-fill {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    border-radius: 4px;
    background: linear-gradient(90deg, #ffcf7a, #6fb6ff);
    box-shadow: 0 0 12px rgba(120, 180, 255, 0.45);
    pointer-events: none;
  }

  .tl-pointer {
    position: absolute;
    bottom: -14px;
    width: 0;
    height: 0;
    transform: translateX(-50%);
    border-left: 9px solid transparent;
    border-right: 9px solid transparent;
    border-bottom: 14px solid #bfe0ff;
    filter: drop-shadow(0 0 7px rgba(130, 190, 255, 0.85));
    pointer-events: none;

    .tl-tip {
      position: absolute;
      left: 50%;
      bottom: 14px;
      transform: translateX(-50%);
      padding: 2px 8px;
      border-radius: 6px;
      font-size: 11px;
      line-height: 17px;
      color: #dbe9ff;
      white-space: nowrap;
      background: rgba(18, 30, 52, 0.92);
      border: 1px solid rgba(130, 180, 255, 0.35);
      opacity: 0;
      transition: opacity 0.15s;
      pointer-events: none;
    }

    &:hover .tl-tip,
    &.show .tl-tip {
      opacity: 1;
    }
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

    &.active {
      color: #eaf4ff;
      border-color: rgba(150, 205, 255, 0.85);
      background: rgba(58, 110, 180, 0.85);
      box-shadow: 0 0 12px rgba(110, 180, 255, 0.45);
    }

    // 未点火：这颗按钮是"点火"，给个暖色警示，跟灰色复位区分开
    &.ignite-btn {
      color: #ffe7cf;
      border-color: rgba(255, 168, 96, 0.75);
      background: rgba(120, 58, 26, 0.78);
      box-shadow: 0 0 12px rgba(255, 150, 70, 0.35);
    }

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

  // 右下角比例尺：告诉观众这颗球和这根箭到底各有多大
  .scale-card {
    position: absolute;
    right: 18px;
    bottom: 58px;
    min-width: 174px;
    padding: 9px 12px 8px;
    border-radius: 10px;
    background: rgba(10, 16, 28, 0.62);
    border: 1px solid rgba(120, 170, 255, 0.18);
    backdrop-filter: blur(10px);
    color: #93a6c4;
    font-variant-numeric: tabular-nums;
    text-align: right;
    pointer-events: none;

    .sc-title {
      font-size: 10px;
      letter-spacing: 1.4px;
      color: #6f86a8;
      margin-bottom: 4px;
    }

    .sc-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      font-size: 11px;
      line-height: 17px;

      span {
        color: #7f93b1;
      }

      b {
        color: #d9e8ff;
        font-weight: 600;
        font-size: 11px;
      }
    }

    .sc-note {
      margin-top: 5px;
      padding-top: 4px;
      border-top: 1px solid rgba(120, 170, 255, 0.14);
      font-size: 9.5px;
      line-height: 13px;
      color: #6a7d9c;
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

    .timeline {
      bottom: 52px;
      width: calc(100% - 24px);
      padding: 8px 10px 10px;
    }

    .ctrl-dock {
      bottom: 12px;
      width: calc(100% - 24px);
      justify-content: center;
    }

    .tl-labels span {
      font-size: 9px;
    }

    .hint {
      display: none;
    }

    .scale-card {
      display: none;
    }
  }
}
</style>
