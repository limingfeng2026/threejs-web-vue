<template>
  <div class="ink-stage">
    <div ref="container" class="ink-canvas"></div>

    <div class="mist-top"></div>

    <!-- 题款与朱印 -->
    <div class="ink-inscription">
      <div class="ink-title">{{ t('inkOrange.inscription') }}</div>
      <div class="ink-seal"><span>{{ t('inkOrange.seal') }}</span></div>
    </div>

    <header class="ink-head">
      <p class="eyebrow">INK LANDSCAPE · ORANGE ISLE</p>
      <h1>{{ t('inkOrange.title') }}</h1>
    </header>

    <p class="ink-tip">{{ t('inkOrange.hint') }}</p>

    <!-- 页脚水墨工具条：设色 + 四季 -->
    <div class="ink-tools" :class="{ 'is-hold': !toolsReady }">
      <button
        v-for="tool in TOOLS"
        :key="tool.id"
        class="ink-tool"
        :class="{ 'is-on': toolOn[tool.id] }"
        type="button"
        @click="onToolClick(tool.id)"
      >
        <i class="ink-tool-dot" :style="{ background: tool.dot }"></i>
        <span>{{ t(`inkOrange.${tool.key}`) }}</span>
      </button>
    </div>

    <!-- 设色时的开篇题诗：竖排四列，从上到下、从左到右逐字显影 -->
    <div class="ink-credits" :class="{ 'is-on': creditsOn, 'is-latin': !isCJK }">
      <p v-for="(col, i) in creditColumns" :key="i" class="ink-credit">
        <span
          v-for="(item, j) in col"
          :key="j"
          class="ch"
          :style="{ animationDelay: item.delay + 's' }"
        >{{ item.ch }}</span>
      </p>
    </div>

    <!-- 入画邀请 -->
    <div class="ink-enter" :class="{ 'is-on': enterOn }">
      <span>{{ t('inkOrange.enterPainting') }}</span>
    </div>
    <!-- 入画时墨滴砸在纸上的一下 -->
    <div class="ink-dive" :class="{ 'is-on': diveOn }"></div>

    <!-- 上船后的下船按钮 -->
    <button v-show="aboard" class="ink-leave" type="button" @click="leaveBoat">
      {{ t('inkOrange.leaveBoat') }}
    </button>

    <div class="ink-loading" :class="{ 'is-done': !loading }">
      <svg class="ink-filter" aria-hidden="true">
        <filter id="inkBlot">
          <feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves="4" seed="9" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="42" xChannelSelector="R" yChannelSelector="G" />
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
        <!-- 标注底色：一笔竖涂，边缘毛糙 + 飞白 -->
        <filter id="annoBrush" x="-30%" y="-18%" width="160%" height="136%">
          <feTurbulence type="fractalNoise" baseFrequency="0.018 0.075" numOctaves="4" seed="23" result="n1" />
          <feDisplacementMap in="SourceGraphic" in2="n1" scale="14" xChannelSelector="R" yChannelSelector="G" result="edge" />
          <feTurbulence type="fractalNoise" baseFrequency="0.22 0.9" numOctaves="2" seed="7" result="n2" />
          <feColorMatrix in="n2" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.2 1.05" result="grain" />
          <feComposite in="edge" in2="grain" operator="in" result="dry" />
          <feGaussianBlur in="dry" stdDeviation="0.35" />
        </filter>
      </svg>
      <div class="ink-blot blot-a"></div>
      <div class="ink-blot blot-b"></div>
      <div class="ink-blot blot-c"></div>
      <div class="ink-ridge-shadow"></div>

      <!-- 题款与朱印 -->
      <div class="ink-load-inscription">
        <span class="ink-load-title">{{ t('inkOrange.title') }}</span>
        <span class="ink-load-seal">{{ t('inkOrange.seal') }}</span>
      </div>

      <!-- 几滴正在落的墨 -->
      <i class="ink-load-drop drop-1"></i>
      <i class="ink-load-drop drop-2"></i>
      <i class="ink-load-drop drop-3"></i>

      <!-- 工序走马灯 + 墨线进度 -->
      <div class="ink-load-meta">
        <em>{{ t('inkOrange.loading') }}</em>
        <div class="ink-load-line"><i :style="{ width: loadPct + '%' }"></i></div>
        <span class="ink-load-pct">{{ Math.round(loadPct) }}%</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import * as THREE from 'three'
import TWEEN from 'three/examples/jsm/libs/tween.module'
import { Water } from 'three/examples/jsm/objects/Water.js'
import SceneView from '@/components/SceneView/index.js'
import { TOOLS, TOOL_HANDLERS, TOOL_GROUP } from './inkTools.js'
import { inkColorU, INK_COLOR_GLSL, createColorize } from './colorize.js'
import { seasonU, SEASON_GLSL, SEASON_PAPER, SEASON_FOG, createSeason } from './season.js'

const { t } = useI18n()

const container = ref(null)
const loading = ref(true)
// 加载页的墨线进度
const loadPct = ref(8)
let loadTimer = null
const startLoadShow = () => {
  loadTimer = setInterval(() => {
    loadPct.value = Math.min(94, loadPct.value + (94 - loadPct.value) * 0.18)
  }, 260)
}
const stopLoadShow = () => {
  if (loadTimer) clearInterval(loadTimer)
  loadTimer = null
  loadPct.value = 100
}
// 加载页至少亮 3s，别一闪而过；进场镜头等它退场后再走
const LOAD_MIN_MS = 3000
const loadStartAt = Date.now()
let loadFinished = false
const finishLoading = (after) => {
  if (loadFinished) return
  loadFinished = true
  const wait = Math.max(0, LOAD_MIN_MS - (Date.now() - loadStartAt))
  setTimeout(() => {
    // 先把墨线走满到 100%，留一拍看清，再撤遮罩
    stopLoadShow()
    setTimeout(() => {
      loading.value = false
      if (typeof after === 'function') setTimeout(after, 120)
    }, 460)
  }, wait)
}
// 设色未完成前，页脚工具条先不露脸
const toolsReady = ref(false)
// 设色时的开篇字幕 / 设色完成后的入画邀请
const CREDITS = ['credit1', 'credit2', 'credit3', 'credit4']
const creditsOn = ref(false)
const enterOn = ref(false)
const diveOn = ref(false)

// 上船：每条船头上挂一个 3ds 文字的「上船」小签，点了就跟船走
const aboard = ref(false)
const boatsReady = ref(false)
let boatsRef = null
let followBoat = null
let boardedIdx = -1
const lastBoatPos = new THREE.Vector3()
const followDelta = new THREE.Vector3()
const projV = new THREE.Vector3()
// 具体实现要拿相机与控制器，等 SceneView 初始化后挂进来
const boardHooks = { board: null, leave: null }
const leaveBoat = () => { if (boardHooks.leave) boardHooks.leave() }
// 汉字按竖排逐字显影；拉丁文换横排
const isCJK = computed(() => /[\u4e00-\u9fa5]/.test(t('inkOrange.credit1')))
const creditColumns = computed(() => {
  let seq = 0
  return CREDITS.map((key) => [...t(`inkOrange.${key}`)].map((ch) => ({ ch, delay: (seq++) * 0.19 })))
})
const toolOn = reactive(Object.fromEntries(TOOLS.map((t) => [t.id, false])))

// 工具条点击：设色独立，四季互斥，可同时生效
const onToolClick = (id) => {
  const next = !toolOn[id]
  toolOn[id] = next
  if (next && TOOL_GROUP[id] === 'season') {
    TOOLS.forEach((t) => {
      if (t.id !== id && TOOL_GROUP[t.id] === 'season' && toolOn[t.id]) {
        toolOn[t.id] = false
        TOOL_HANDLERS[t.id]?.(false)
      }
    })
  }
  TOOL_HANDLERS[id]?.(next)
}

const PAPER = 0xe8e3d4
// 四季底色：宣纸随节气换色（春淡青绿、夏暖黄、秋赭黄、冬冷灰）
const MODEL_URL = `${import.meta.env.BASE_URL}models/ink-orange/orange-isle-v1.glb`
const WATER_NORMAL_URL = `${import.meta.env.BASE_URL}3d/textures/waternormals.png`

// Blender 导出转 Y-up：世界坐标 (x, z, -y)
const ANNO_LIST = [
  { pos: [-82, 10, -30], label: 'annoIsle', sub: 'annoIsleSub' },
  { pos: [-110, 1.5, 250], label: 'annoRiver', sub: 'annoRiverSub' },
  { pos: [-250, 52, -40], label: 'annoMount', sub: 'annoMountSub' },
]

const options = {
  bgColor: PAPER,
  environment: false,
  shadowMapEnabled: false,
  camera: { fov: 45, near: 0.1, far: 1000 },
  floor: { enabled: false },
  floorReflection: { enabled: false },
  ambLight: { enabled: false },
  hemiLight: { enabled: false },
  dirLight: { enabled: false },
  // 用 SceneView 自带雾：颜色与宣纸底同色，近处无雾、远处融进纸里
  fog: { enabled: false, type: 'Fog', color: PAPER, near: 680, far: 1780 },
  control: {
    enabled: true,
    enableDamping: true,
    dampingFactor: 0.1,
    enablePan: true,
    enableZoom: true,
    minDistance: 320,
    maxDistance: 3000,
    minPolarAngle: 0.06,
    maxPolarAngle: Math.PI * 0.5,
    // 拖动范围夹在江景内，拖不到地块外面的空白
    panLimit: { enabled: true, min: { x: -380, z: -340 }, max: { x: 180, z: 340 } },
  },
  postProcessing: {
    enabled: true,
    smaa: { enabled: true },
    gtao: { enabled: false },
    bloom: { enabled: false },
    vignette: { enabled: false },
    film: { enabled: false },
    bokeh: { enabled: false },
    outline: { enabled: false },
    output: { toneMapping: THREE.NoToneMapping, toneMappingExposure: 1.0 },
  },
}

let sceneView = null
let alive = true
let paperTex = null
let onResize = null

// 换底色：重画宣纸纹、雾色与清屏色一起换，远处仍融进纸里
const applyPaper = (hex, fog) => {
  if (!sceneView) return
  const next = makePaper('#' + hex.toString(16).padStart(6, '0'))
  if (paperTex) paperTex.dispose()
  paperTex = next
  sceneView.scene.background = next
  if (sceneView.scene.fog) {
    sceneView.scene.fog.color.setHex(hex)
    sceneView.scene.fog.near = fog?.near ?? 680
    sceneView.scene.fog.far = fog?.far ?? 1780
  }
  sceneView.renderer.setClearColor(hex, 1)
}

// 透视相机：站在江上高处俯看两岸，机位与 Blender 正交图同角度
const FOV = 34
const HOME = new THREE.Vector3(-78, 160, 600)
const TARGET = new THREE.Vector3(-96, 9, -160)
let orthoCam = null

// 宣纸底：暖白纤维噪点 + 折痕晕染，作场景背景
const makePaper = ( base = '#e8e3d4' ) => {
  const S = 1024
  const cv = document.createElement('canvas')
  cv.width = S
  cv.height = S
  const g = cv.getContext('2d')
  g.fillStyle = base
  g.fillRect(0, 0, S, S)
  // 大块晕染
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * S
    const y = Math.random() * S
    const r = 40 + Math.random() * 180
    const grd = g.createRadialGradient(x, y, 0, x, y, r)
    const dark = Math.random() > 0.5
    grd.addColorStop(0, dark ? 'rgba(120,120,116,0.05)' : 'rgba(250,250,246,0.07)')
    grd.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grd
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  // 纸纤维
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * S
    const y = Math.random() * S
    const len = 4 + Math.random() * 34
    const ang = Math.random() * Math.PI * 2
    g.strokeStyle = Math.random() > 0.4
      ? `rgba(126,126,122,${0.03 + Math.random() * 0.05})`
      : `rgba(252,252,248,${0.05 + Math.random() * 0.08})`
    g.lineWidth = 0.5 + Math.random() * 0.9
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo(
      x + Math.cos(ang + 0.5) * len * 0.5, y + Math.sin(ang + 0.5) * len * 0.5,
      x + Math.cos(ang) * len, y + Math.sin(ang) * len,
    )
    g.stroke()
  }
  // 四边压暗一点，像纸的卷边
  const vg = g.createRadialGradient(S / 2, S / 2, S * 0.28, S / 2, S / 2, S * 0.78)
  vg.addColorStop(0, 'rgba(0,0,0,0)')
  vg.addColorStop(1, 'rgba(108,108,104,0.14)')
  g.fillStyle = vg
  g.fillRect(0, 0, S, S)
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.ClampToEdgeWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  return tex
}

onMounted(() => {
  startLoadShow()
  sceneView = new SceneView(container.value, options)
  const { renderer, controls } = sceneView

  paperTex = makePaper(); sceneView.scene.background = paperTex
  sceneView.scene.backgroundIntensity = 1

  renderer.toneMapping = THREE.NoToneMapping
  renderer.outputColorSpace = THREE.SRGBColorSpace

  // 透视机位：只对齐视线，画幅交给相机自身
  const applyOrtho = () => {
    if (!orthoCam) {
      orthoCam = sceneView.camera
      orthoCam.fov = FOV
      orthoCam.near = 0.5
      orthoCam.far = 6000
      orthoCam.position.copy(HOME)
      sceneView.setCamera(orthoCam)
      if (controls) {
        controls.object = orthoCam
        controls.target.copy(TARGET)
        controls.update()
      }
    }
    orthoCam.aspect = window.innerWidth / Math.max(window.innerHeight, 1)
    orthoCam.updateProjectionMatrix()
    setTimeout(() => { if (sceneView) sceneView.resizeView() }, 60)
  }

  applyOrtho()
  onResize = applyOrtho
  window.addEventListener('resize', onResize)

  // 进场：从俯瞰江面的高空缓缓落到平视长卷
  const FLY_MS = 4200
  const FLY_FROM = new THREE.Vector3(-60, 1420, 120)
  const startFlyIn = (onArrive) => {
    if (!orthoCam) return
    orthoCam.position.copy(FLY_FROM)
    sceneView.flyTo(orthoCam.position, { x: HOME.x, y: HOME.y, z: HOME.z }, FLY_MS, null,
      TWEEN.Easing.Cubic.InOut).then(() => {
        setTimeout(applyOrtho, 0)
        if (typeof onArrive === 'function') onArrive()
      })
  }

  // 入画：请阁下入画之后，镜头顺着墨滴砸下的一下俯冲进画面，字留到落定才收
  const DIVE_MS = 3200
  const DIVE_POS = { x: -92, y: 44, z: 262 }
  const DIVE_TARGET = { x: -96, y: 7, z: -70 }
  const startDive = () => {
    if (!orthoCam) return
    // 先把视点挪到洲头，墨滴闪一下盖住这一下跳变
    if (controls) controls.target.set(DIVE_TARGET.x, DIVE_TARGET.y, DIVE_TARGET.z)
    diveOn.value = true
    setTimeout(() => { diveOn.value = false }, 1500)
    // 镜头快落定前让字慢慢淡开，不要硬切
    setTimeout(() => { if (alive) enterOn.value = false }, DIVE_MS - 1300)
    sceneView.flyTo(orthoCam.position, DIVE_POS, DIVE_MS, null, TWEEN.Easing.Quartic.InOut).then(() => {
      setTimeout(applyOrtho, 0)
      if (alive) {
        enterOn.value = false
        boatsReady.value = true
      }
    })
  }

  // 只补间视点：机位交给 sceneView.flyTo（它会锁控制器，不会被 update 反推）
  const tweenTarget = (toTarget, ms) => {
    if (!controls) return
    const ta = controls.target.clone()
    const tb = new THREE.Vector3(toTarget.x, toTarget.y, toTarget.z)
    new TWEEN.Tween({ k: 0 }).to({ k: 1 }, ms).easing(TWEEN.Easing.Cubic.InOut)
      .onUpdate((o) => { controls.target.lerpVectors(ta, tb, o.k) })
      .start()
  }

  // 分区标注走 SceneView 文本层，投影由组件每帧结算
  const addAnnotations = () => {
    ANNO_LIST.forEach((item) => {
      const el = document.createElement('div')
      el.className = 'ink-anno-item'
      // 底色单独一层，铺一张毛笔竖涂素材
      const paint = document.createElement('i')
      paint.className = 'ink-anno-paint'
      el.appendChild(paint)
      const label = document.createElement('span')
      label.className = 'ink-anno-label'
      label.textContent = t(`inkOrange.${item.label}`)
      el.appendChild(label)
      const obj = sceneView.createText({
        element: el,
        type: '3ds',
        position: { x: item.pos[0], y: item.pos[1], z: item.pos[2] },
      })
      obj.scale.set(0.1, 0.1, 0.1)
      sceneView.scene.add(obj)
    })
  }

  // 水面：官方 Water 接管江面，四周边缘被陆地压住，只留水色与细波
  let water = null
  let terrainMesh = null
  let colorize = null
  let season = null
  const wetGrid = new Set()   // 河道掩膜格子，key = ix|iz
  const addWater = () => {
    const tex = new THREE.TextureLoader().load(WATER_NORMAL_URL)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(6, 14)

    water = new Water(new THREE.PlaneGeometry(300, 1040, 1, 1), {
      textureWidth: 256,
      textureHeight: 256,
      waterNormals: tex,
      sunDirection: new THREE.Vector3(0.1, 0.94, 0.32).normalize(),
      sunColor: 0xb0b0ac,
      waterColor: 0x9c9c98,
      distortionScale: 0.1,
      fog: true,
    })
    water.material.uniforms.size.value = 14.0

    water.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, inkColorU, seasonU)
      // Water 自带顶点着色器已输出 worldPosition，直接复用，不再自造 varying
      shader.fragmentShader = INK_COLOR_GLSL + '\n' + SEASON_GLSL + '\n' + shader.fragmentShader.replace(
        'gl_FragColor = vec4( outgoingLight, alpha );',
        [
          '// 江面也走黑白：先收成墨灰，再铺一层纸上的淡墨',
          'outgoingLight = mix( vec3( 0.60 ), outgoingLight, 0.18 );',
          '{',
          '\tfloat wl = dot( outgoingLight, vec3( 0.299, 0.587, 0.114 ) );',
          '\toutgoingLight = vec3( mix( wl, 0.90, 0.34 ) );',
          '\tvec3 whue = inkHue( vec3( 0.42, 0.50, 0.48 ) );',
          '\toutgoingLight = inkReveal( outgoingLight, inkDye( whue, wl ), worldPosition.xz );',
          '// 江面跟着季节走：夏日暖橙、冬日泛冷白',
          '\toutgoingLight = mix( outgoingLight, outgoingLight * vec3( 1.10, 1.00, 0.80 ), uSummer * 0.6 );',
          '\toutgoingLight = mix( outgoingLight, vec3( 0.90, 0.93, 0.95 ), uWinter * 0.35 );',
          '}',
          '// 江面四边一起化开：首尾方向 + 两岸方向，都不留矩形硬边',
          'float wFar = 1.0 - smoothstep( -505.0, -400.0, worldPosition.z );', // 远端
          'float wNear = smoothstep( 400.0, 505.0, worldPosition.z );',        // 近端
          'float wz = max( wFar, wNear );',
          'float ax = abs( worldPosition.x + 96.0 );',
          'float wx = smoothstep( 132.0, 149.0, ax );',
          'float wEdge = clamp( max( wz, wx ), 0.0, 1.0 );',
          'wEdge = wEdge * wEdge * ( 3.0 - 2.0 * wEdge );',
          'gl_FragColor = vec4( outgoingLight, alpha * ( 1.0 - wEdge ) );',
        ].join('\n\t\t\t\t\t'),
      )
    }

    water.material.uniforms.alpha.value = 0.94
    water.material.transparent = true
    water.material.depthWrite = false
    water.rotation.x = -Math.PI / 2
    water.position.set(-96, -2.6, 20)
    water.renderOrder = 2
    sceneView.scene.add(water)
  }

  // 江上小舟：乌篷船数只，缓缓漂移、轻晃
  const BOATS = [
    { x: -104, z: 232, a: 0.10, s: 1.45, sp: 3.2 },
    { x: -120, z: 96, a: -0.22, s: 1.15, sp: -2.4 },
    { x: -76, z: -54, a: 0.06, s: 1.30, sp: 2.8 },
    { x: -110, z: -176, a: 0.26, s: 1.05, sp: -3.0 },
    { x: -88, z: 316, a: -0.08, s: 1.20, sp: 2.2 },
  ]
  let boats = null

  const makeBoat = (s) => {
    // 真实比例：一单位≈12m，乌篷船二三十米长
    const L = 2.6 * s
    const W = 0.74 * s
    const H = 0.30 * s
    const g = new THREE.Group()
    const hullGeo = new THREE.BoxGeometry(L, H, W, 10, 1, 1)
    const p = hullGeo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const t = Math.abs(x) / (L * 0.5)
      // 船首船尾收窄翘起，中段吃水深
      p.setZ(i, p.getZ(i) * (1 - Math.pow(t, 1.8) * 0.82))
      if (p.getY(i) > 0) p.setY(i, p.getY(i) + t * t * H * 1.5)
      else p.setY(i, p.getY(i) + t * t * H * 0.7)
    }
    hullGeo.computeVertexNormals()
    const hull = new THREE.Mesh(hullGeo, new THREE.MeshBasicMaterial({ color: 0x3b3b3b }))
    g.add(hull)
    // 乌篷：半圆筒
    const canopyGeo = new THREE.CylinderGeometry(W * 0.42, W * 0.42, L * 0.42, 10, 1, true, 0, Math.PI)
    canopyGeo.rotateZ(Math.PI / 2)
    const canopy = new THREE.Mesh(canopyGeo, new THREE.MeshBasicMaterial({
      color: 0x1d1d1d, side: THREE.DoubleSide,
    }))
    canopy.position.set(-L * 0.04, H * 0.95, 0)
    g.add(canopy)
    // 竹篙
    const pole = new THREE.Mesh(
      new THREE.BoxGeometry(L * 0.62, 0.28 * s, 0.28 * s),
      new THREE.MeshBasicMaterial({ color: 0x3a3a38 }),
    )
    pole.position.set(L * 0.34, H * 1.15, W * 0.24)
    pole.rotation.z = -0.22
    g.add(pole)
    return g
  }

  // 地形高度：把地形顶点落成粗网格，供相机防止钻到地底
  let heightGrid = null
  const buildHeightMap = () => {
    if (!terrainMesh) return
    terrainMesh.updateWorldMatrix(true, false)
    const pos = terrainMesh.geometry.attributes.position
    const m = terrainMesh.matrixWorld
    const N = 128
    const minX = -560
    const maxX = 240
    const minZ = -560
    const maxZ = 500
    const cells = new Float32Array(N * N)
    const v = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m)
      const ix = Math.floor(((v.x - minX) / (maxX - minX)) * N)
      const iz = Math.floor(((v.z - minZ) / (maxZ - minZ)) * N)
      if (ix < 0 || ix >= N || iz < 0 || iz >= N) continue
      const k = iz * N + ix
      if (v.y > cells[k]) cells[k] = v.y
    }
    heightGrid = { N, minX, maxX, minZ, maxZ, cells }
  }
  const heightAt = (x, z) => {
    if (!heightGrid) return 0
    const { N, minX, maxX, minZ, maxZ, cells } = heightGrid
    const ix = Math.min(N - 1, Math.max(0, Math.floor(((x - minX) / (maxX - minX)) * N)))
    const iz = Math.min(N - 1, Math.max(0, Math.floor(((z - minZ) / (maxZ - minZ)) * N)))
    return cells[iz * N + ix]
  }

  // 河道掩膜：直接读地形顶点，标出低于水面的格子（8 单位一格），供小船避岸
  const CELL = 8
  const buildRiverMap = () => {
    if (!terrainMesh) return
    terrainMesh.updateWorldMatrix(true, false)
    const pos = terrainMesh.geometry.attributes.position
    const m = terrainMesh.matrixWorld
    const v = new THREE.Vector3()
    for (let i = 0; i < pos.count; i += 3) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m)
      if (v.y > -2.4) continue
      wetGrid.add(Math.round(v.x / CELL) + '|' + Math.round(v.z / CELL))
    }
  }

  // 河道中心线：逐 z 取样，只接"离上一段最近"的水面，再多次平滑，免得在主江与汊港之间来回跳
  const RZ0 = -470
  const RZ1 = 470
  let riverPath = null
  const segsAt = (zz) => {
    const out = []
    let start = null
    for (let ix = -46; ix <= 12; ix++) {
      const wet = wetGrid.has(ix + '|' + zz)
      if (wet && start === null) start = ix
      if ((!wet || ix === 12) && start !== null) {
        const end = wet ? ix : ix - 1
        if (end - start >= 2) out.push([((start + end) / 2) * CELL, ((end - start) / 2) * CELL])
        start = null
      }
    }
    return out
  }
  const buildRiverPath = () => {
    const arr = []
    let prev = null
    for (let z = RZ0; z <= RZ1; z += CELL) {
      const segs = segsAt(Math.round(z / CELL))
      let pick = null
      if (segs.length) {
        pick = prev === null
          ? segs.reduce((a, b) => (b[1] > a[1] ? b : a))
          : segs.reduce((a, b) => (Math.abs(b[0] - prev) < Math.abs(a[0] - prev) ? b : a))
      }
      const node = pick ? { c: pick[0], h: pick[1] } : prev === null ? null : { c: prev, h: 6 }
      arr.push(node)
      if (node) prev = node.c
    }
    // 三次滑动平均，把台阶抹成缓弯
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i < arr.length - 1; i++) {
        if (!arr[i] || !arr[i - 1] || !arr[i + 1]) continue
        arr[i] = { c: (arr[i - 1].c + arr[i].c * 2 + arr[i + 1].c) / 4, h: arr[i].h }
      }
    }
    riverPath = arr
  }
  // 按 z 线性插值取中心线与半宽
  const pathAt = (z) => {
    if (!riverPath) return null
    const f = (z - RZ0) / CELL
    const i = Math.max(0, Math.min(riverPath.length - 2, Math.floor(f)))
    const k = Math.max(0, Math.min(1, f - i))
    const a = riverPath[i]
    const b = riverPath[i + 1]
    if (!a || !b) return a || b
    return { c: a.c + (b.c - a.c) * k, h: a.h + (b.h - a.h) * k }
  }

  const addBoats = () => {
    boats = BOATS.map((b, i) => {
      const g = makeBoat(b.s)
      g.position.set(b.x, -2.1, b.z)
      // 船身长轴沿江（z 向），船头指向行进方向
      g.rotation.y = b.sp > 0 ? -Math.PI / 2 : Math.PI / 2
      const ch = pathAt(b.z)
      if (ch) g.position.x = ch.c
      sceneView.scene.add(g)
      // 船头的「上船」小签走 3ds 文字层，跟着船在水上漂
      const el = document.createElement('div')
      el.className = 'ink-board'
      el.textContent = t('inkOrange.boardBoat')
      el.addEventListener('click', (e) => { e.stopPropagation(); boardTo(i) })
      const btn = sceneView.createText({
        element: el,
        type: '3ds',
        position: { x: g.position.x, y: g.position.y + 4.6 * b.s, z: g.position.z },
      })
      btn.scale.set(0.05, 0.05, 0.05)
      btn.visible = false
      sceneView.scene.add(btn)
      return { g, b, t: Math.random() * Math.PI * 2, ph: Math.random() * Math.PI * 2, btn }
    })
    boatsRef = boats
  }

  // 上船：镜头贴到船后上方，之后每帧跟着船平移；只能转视角，不能平移
  const boardTo = (i) => {
    const o = boats && boats[i]
    if (!o || !orthoCam || !controls || !boatsReady.value) return
    aboard.value = true
    boardedIdx = i
    const dir = o.b.sp > 0 ? 1 : -1
    // 站到船头：机位抬高并略往后退，既能俯看船首又顺着航向看出去
    const toPos = {
      x: o.g.position.x,
      y: o.g.position.y + 4.0 * o.b.s,
      z: o.g.position.z - dir * 7 * o.b.s,
    }
    const toTarget = { x: o.g.position.x, y: o.g.position.y + 0.3 * o.b.s, z: o.g.position.z + dir * 20 }
    controls.enablePan = false
    controls.enableZoom = false
    controls.minDistance = 2.5
    controls.maxDistance = 60
    if (controls.panLimit) controls.panLimit.enabled = false
    // 走 SceneView 自带补间：它会上 _animateLocks，别让 OrbitControls 每帧反推把机位顶回去
    tweenTarget(toTarget, 1400)
    sceneView.flyTo(orthoCam.position, toPos, 1500, null, TWEEN.Easing.Cubic.InOut).then(() => {
      if (!alive) return
      followBoat = o.g
      lastBoatPos.copy(o.g.position)
    })
  }

  const leaveTo = () => {
    if (!orthoCam || !controls) return
    aboard.value = false
    boardedIdx = -1
    followBoat = null
    // 距离上下限必须赶在补间前恢复：飞行结束那一下 controls.update() 会按当前
    // 上下限夹半径，还留着上船时的 60 就会被硬拽回来
    controls.minDistance = 320
    controls.maxDistance = 3000
    controls.enablePan = true
    controls.enableZoom = true
    if (controls.panLimit) controls.panLimit.enabled = true
    tweenTarget({ x: TARGET.x, y: TARGET.y, z: TARGET.z }, 1600)
    sceneView.flyTo(orthoCam.position, { x: HOME.x, y: HOME.y, z: HOME.z }, 1700, null,
      TWEEN.Easing.Cubic.InOut)
  }
  boardHooks.board = boardTo
  boardHooks.leave = leaveTo

  // 3ds 小签挂在 CSS3D 层上，命中被画布挡着，改成按投影位置在画布上拾取
  const pickBoat = (ev) => {
    if (!boats || !boatsReady.value || aboard.value || !container.value) return
    const rect = container.value.getBoundingClientRect()
    const px = ev.clientX - rect.left
    const py = ev.clientY - rect.top
    const cam = sceneView.camera
    let best = -1
    let bestD = 46
    boats.forEach((o, i) => {
      if (!o.btn || !o.btn.visible) return
      projV.set(o.g.position.x, o.g.position.y + 4.6 * o.b.s, o.g.position.z).project(cam)
      if (projV.z > 1) return
      const x = (projV.x * 0.5 + 0.5) * rect.width
      const y = (-projV.y * 0.5 + 0.5) * rect.height
      const d = Math.hypot(x - px, y - py)
      if (d < bestD) { bestD = d; best = i }
    })
    if (best >= 0) boardTo(best)
  }
  if (container.value) container.value.addEventListener('click', pickBoat)

  // 小签跟着船头上下漂，等入场动画走完才露脸；贴太近的船不挂签（会糊满屏）
  const placeBoatBtns = () => {
    if (!boats) return
    const camPos = sceneView.camera.position
    boats.forEach((o) => {
      if (!o.btn) return
      o.btn.position.set(o.g.position.x, o.g.position.y + 4.6 * o.b.s, o.g.position.z)
      const dist = o.g.position.distanceTo(camPos)
      o.btn.visible = boatsReady.value && !aboard.value && dist > 120 && dist < 950
    })
  }

  // 江上白鹭：几群点状鸟在峡口上空盘旋，给静态水墨一点气韵
  const uTime = { value: 0 }
  const clock = new THREE.Clock()
  const dummy = new THREE.Object3D()
  const tmpEuler = new THREE.Euler()
  const FLOCKS = [
    { cx: -20, cy: 132, cz: -230, r: 56, squash: 0.42, speed: 0.075, n: 9 },
    { cx: 84, cy: 148, cz: -300, r: 40, squash: 0.5, speed: -0.095, n: 7 },
  ]
  const BIRD_COUNT = FLOCKS.reduce((s, f) => s + f.n, 0)
  let birds = null
  const birdsData = []

  const addBirds = () => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      0, 0, 1.1, -0.24, 0, -0.06, 0.24, 0, -0.06,
      -2.6, 0, -1.7, 2.6, 0, -1.7,
    ]), 3))
    geo.setIndex([0, 1, 3, 0, 4, 2])

    const phases = new Float32Array(BIRD_COUNT)
    for (let i = 0; i < BIRD_COUNT; i++) phases[i] = Math.random() * Math.PI * 2
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1))

    const mat = new THREE.MeshBasicMaterial({
      color: 0x3d4441, transparent: true, opacity: 0.7,
      side: THREE.DoubleSide, depthWrite: false,
    })
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uTime
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nattribute float aPhase;')
        .replace('#include <begin_vertex>',
          '#include <begin_vertex>\ntransformed.y += abs(position.x) * sin(uTime * 5.4 + aPhase) * 1.4;')
    }

    FLOCKS.forEach((f) => {
      for (let i = 0; i < f.n; i++) {
        const ratio = i / Math.max(f.n - 1, 1)
        birdsData.push({
          cx: f.cx, cy: f.cy + (Math.random() - 0.5) * 10, cz: f.cz,
          r: f.r * (0.66 + Math.random() * 0.5),
          squash: f.squash,
          speed: f.speed * (0.85 + Math.random() * 0.3),
          phase: ratio * Math.PI * 1.7 + Math.random() * 0.4,
          scale: 0.9 + Math.random() * 0.5,
          bob: Math.random() * Math.PI * 2,
        })
      }
    })

    birds = new THREE.InstancedMesh(geo, mat, BIRD_COUNT)
    birds.frustumCulled = false
    sceneView.scene.add(birds)
  }

  const updateBirds = (elapsed) => {
    if (!birds) return
    for (let i = 0; i < birdsData.length; i++) {
      const g = birdsData[i]
      const a = g.phase + elapsed * g.speed
      dummy.position.set(
        g.cx + Math.cos(a) * g.r,
        g.cy + Math.sin(elapsed * 0.5 + g.bob) * 2.2,
        g.cz + Math.sin(a) * g.r * g.squash,
      )
      const yaw = Math.atan2(-Math.sin(a) * g.speed, Math.cos(a) * g.squash * g.speed)
      dummy.quaternion.setFromEuler(tmpEuler.set(0, yaw, 0))
      dummy.rotateZ(-Math.sign(g.speed) * 1.1)
      dummy.scale.setScalar(g.scale)
      dummy.updateMatrix()
      birds.setMatrixAt(i, dummy.matrix)
    }
    birds.instanceMatrix.needsUpdate = true
  }

  const loadGuard = setTimeout(() => { if (alive) finishLoading() }, 12000)

  sceneView.loadGLB(
    MODEL_URL,
    (gltf) => {
      if (!alive) return
      const root = gltf.scene
      // 地形外轮廓：四周一圈渐隐，避免看见模型硬边
      root.updateWorldMatrix(true, true)
      const box = new THREE.Box3().setFromObject(root)
      const edgeU = {
        uBMin: { value: new THREE.Vector2(box.min.x, box.min.z) },
        uBMax: { value: new THREE.Vector2(box.max.x, box.max.z) },
        uEdge: { value: 190 },
      }
      root.traverse((obj) => {
        if (!obj.isMesh) return
        if (/terrain/i.test(obj.name || '')) terrainMesh = obj
        obj.castShadow = false
        obj.receiveShadow = false
        // 顶点色直读偏暗，做一次提蒙（近似 Blender 色调映射）后交回着色
        const mat = new THREE.MeshBasicMaterial({
          vertexColors: true,
          side: THREE.DoubleSide,
          depthWrite: true,
          transparent: true,
          color: 0xffffff,
        })
        const leafOn = /tree|willow/i.test(obj.name || '') ? 1 : 0
        mat.onBeforeCompile = (shader) => {
          Object.assign(shader.uniforms, edgeU, inkColorU, seasonU, { uLeaf: { value: leafOn } })
          shader.vertexShader = 'varying vec3 vWP;\n' + shader.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\n\tvWP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;',
          )
          shader.fragmentShader = 'varying vec3 vWP;\n'
            + 'uniform vec2 uBMin;\nuniform vec2 uBMax;\nuniform float uEdge;\n'
            + INK_COLOR_GLSL + '\n' + SEASON_GLSL + '\n'
            + shader.fragmentShader.replace(
              '#include <color_fragment>',
              [
                '#include <color_fragment>',
                '{',
                '\tvec3 c = diffuseColor.rgb;',
                '\tfloat lr = dot( c, vec3( 0.299, 0.587, 0.114 ) );',
                '\tfloat l = dot( c, vec3( 0.299, 0.587, 0.114 ) );',
                '\tl = pow( l, 0.62 );',        // 提亮，抵掉顶点色偏暗
                '\tl = mix( l, 1.0, 0.035 );',   // 纸上留白
                '\tl = pow( l, 1.40 );',        // 收对比，浓处见墨
                '\tvec3 hue = inkHue( c );',
                '\tvec3 dye = inkDye( hue, l );', // 模型原色显影
                '\tvec3 col = inkReveal( vec3( l ), dye, vWP.xz );', // 墨底，设色后落点回原本的色相
                '\tdiffuseColor.rgb = seasonTint( col, dye, hue, l, lr );', // 季节色相叠加
                '}',
              ].join('\n'),
            ).replace(
              '#include <colorspace_fragment>',
              [
                '// 地块边界化开：只沿四条边按距离渐隐，不做圆形裁剪',
                'float fx = smoothstep( 0.0, uEdge, vWP.x - uBMin.x )',
                '         * smoothstep( 0.0, uEdge, uBMax.x - vWP.x );',
                'float fz = smoothstep( 0.0, uEdge, vWP.z - uBMin.y )',
                '         * smoothstep( 0.0, uEdge, uBMax.y - vWP.z );',
                'float fEdge = clamp( fx * fz, 0.0, 1.0 );',
                'gl_FragColor.a *= fEdge * fEdge * ( 3.0 - 2.0 * fEdge );',
                '#include <colorspace_fragment>',
              ].join('\n'),
            )
        }
        obj.material = mat
      })
      sceneView.scene.add(root)
      buildRiverMap()
      buildHeightMap()
      buildRiverPath()
      addAnnotations()
      addWater()
      addBoats()
      addBirds()
      // 先走进场镜头，落定后再落墨设色；设色期间锁住操作、藏起工具条
      if (controls) controls.enabled = false
      colorize = createColorize({
        scene: sceneView.scene,
        terrain: terrainMesh,
        onDone: () => {
          if (!alive) return
          creditsOn.value = false
          toolsReady.value = true
          // 设色既成：请阁下入画一露脸就起俯冲，字留到镜头落定
          enterOn.value = true
          setTimeout(() => {
            if (!alive) return
            startDive()
          }, 160)
        },
      })
      // 设色起手的同时上开篇字幕
      const openColorize = () => {
        creditsOn.value = true
        colorize.toggle(true)
      }
      finishLoading(() => { if (alive && colorize) startFlyIn(openColorize) })
      season = createSeason({ scene: sceneView.scene, terrain: terrainMesh, getCamera: () => sceneView.camera })
      // 预热一帧：着色器编译、贴图上传、相机跳到高空首帧，全都压在遮罩背后做完
      if (orthoCam) {
        orthoCam.position.copy(FLY_FROM)
        orthoCam.lookAt(TARGET)
        sceneView.camera.updateMatrixWorld(true)
        if (sceneView.renderer && sceneView.renderer.compile) sceneView.renderer.compile(sceneView.scene, sceneView.camera)
        sceneView.renderer.render(sceneView.scene, sceneView.camera)
      }
      TOOL_HANDLERS.spring = (on) => { season.setSpring(on); applyPaper(on ? SEASON_PAPER.spring : PAPER, on ? SEASON_FOG.spring : null) }
      TOOL_HANDLERS.summer = (on) => { season.setSummer(on); applyPaper(on ? SEASON_PAPER.summer : PAPER, on ? SEASON_FOG.summer : null) }
      TOOL_HANDLERS.autumn = (on) => { season.setAutumn(on); applyPaper(on ? SEASON_PAPER.autumn : PAPER, on ? SEASON_FOG.autumn : null) }
      TOOL_HANDLERS.winter = (on) => { season.setWinter(on); applyPaper(on ? SEASON_PAPER.winter : PAPER, on ? SEASON_FOG.winter : null) }
      clearTimeout(loadGuard)
    },
    undefined,
    () => {
      if (alive) finishLoading()
      clearTimeout(loadGuard)
    },
  )

  sceneView.animateCallback = (delta) => {
    const elapsed = clock.getElapsedTime()
    uTime.value = elapsed
    updateBirds(elapsed)
    // 别钻到底下：不用硬改相机坐标（会被 OrbitControls 顶回去，画面发抖），
    // 改成收窄最大俯仰角，让控制器自己把视点压在脚下地面之上
    if (orthoCam && controls) {
      // 上船后是贴着江面的低机位，+9 的余量会把视角硬顶高，此时按江面算
      const pad = aboard.value ? 0 : 9
      const floor = Math.max(heightAt(orthoCam.position.x, orthoCam.position.z) + pad, aboard.value ? -3 : 4)
      const d = orthoCam.position.distanceTo(controls.target)
      // 相机还在半空（比如刚下船落回全景机位）就别收窄俯仰：否则一越过阈值就被顶一下
      if (orthoCam.position.y > floor + 2) {
        controls.maxPolarAngle = Math.PI * 0.5
      } else if (d > 0.5) {
        const cosMin = THREE.MathUtils.clamp((floor - controls.target.y) / d, -1, 1)
        controls.maxPolarAngle = Math.min(Math.PI * 0.495, Math.max(0.12, Math.acos(cosMin)))
      }
    }
    if (colorize) colorize.update(delta)
    if (season) season.update(delta)
    // 上船后：相机与视点整体随船平移（不硬定机位，鼠标仍可绕船转）
    if (followBoat && orthoCam && controls) {
      followDelta.subVectors(followBoat.position, lastBoatPos)
      lastBoatPos.copy(followBoat.position)
      // 船到江尽头会瞬移到另一端，这一下别把相机一起甩过去
      if (followDelta.length() < 12) {
        orthoCam.position.add(followDelta)
        controls.target.add(followDelta)
      }
    }
    if (water) water.material.uniforms.time.value += delta * 0.22
    if (boats) {
      boats.forEach((o) => {
        o.t += delta
        o.g.position.z += o.b.sp * delta
        if (o.g.position.z > 460) o.g.position.z = -460
        if (o.g.position.z < -460) o.g.position.z = 460
        // 顺着平滑后的河道中心线走，只留极小的横向摆动，不再左右穿梭
        const ch = pathAt(o.g.position.z)
        if (ch) {
          const swing = Math.min(1.3, ch.h * 0.22)
          const want = ch.c + Math.sin(o.t * 0.35 + o.ph) * swing
          o.g.position.x += (want - o.g.position.x) * Math.min(1, delta * 0.9)
        }
        o.g.position.y = -2.1 + Math.sin(o.t * 1.3) * 0.32
        // 船艏随流向微摆
        o.g.rotation.y = (o.b.sp > 0 ? -Math.PI / 2 : Math.PI / 2) + Math.sin(o.t * 0.7) * 0.03
        o.g.rotation.z = Math.sin(o.t * 0.9) * 0.035
      })
    }
    placeBoatBtns()
  }

  sceneView.start()
})

onBeforeUnmount(() => {
  alive = false
  if (onResize) {
    window.removeEventListener('resize', onResize)
    onResize = null
  }
  if (sceneView) {
    sceneView.clear()
    sceneView = null
  }
})
</script>

<style scoped>
.ink-stage {
  position: relative;
  width: 100%;
  height: 100vh;
  overflow: hidden;
  background: #e8e3d4;
}
.ink-canvas {
  position: absolute;
  inset: 0;
}

/* 上缘雾：远处江天化入纸白 */
.mist-top {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(180deg,
    rgba(240, 239, 234, 0.94) 0%,
    rgba(240, 239, 234, 0.74) 8%,
    rgba(240, 239, 234, 0.40) 16%,
    rgba(240, 239, 234, 0.16) 26%,
    rgba(240, 239, 234, 0) 38%);
}

/* 题款 */
.ink-inscription {
  position: absolute;
  top: 5.2%;
  right: 4.6%;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  pointer-events: none;
  user-select: none;
}
.ink-title {
  writing-mode: vertical-rl;
  font-family: 'STXingkai', '华文行楷', 'KaiTi', '楷体', serif;
  font-size: clamp(24px, 3.1vw, 50px);
  line-height: 1.06;
  letter-spacing: 0.10em;
  color: #2a2622;
  text-shadow: 0 0 1px rgba(42, 38, 34, 0.5);
}
.ink-seal {
  width: clamp(30px, 3.1vw, 50px);
  aspect-ratio: 1;
  margin: 12px 0 0 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #b0392c;
  border-radius: 2px;
  box-shadow: inset 0 0 0 1.5px rgba(255, 244, 230, 0.55);
  opacity: 0.92;
}
.ink-seal span {
  writing-mode: vertical-rl;
  font-family: 'LiSu', '隶书', 'STKaiti', serif;
  font-size: clamp(16px, 1.05vw, 22px);
  letter-spacing: 0.04em;
  color: rgba(255, 245, 232, 0.94);
}

.ink-head {
  position: absolute;
  top: 24px;
  left: 28px;
  pointer-events: none;
  color: #3a352c;
}
.ink-head .eyebrow {
  margin: 0 0 6px;
  font-size: 10px;
  letter-spacing: 2.4px;
  color: rgba(120, 105, 84, 0.68);
}
.ink-head h1 {
  margin: 0;
  font-size: 19px;
  font-weight: 500;
  letter-spacing: 3px;
  font-family: 'STXingkai', '华文行楷', 'KaiTi', '楷体', serif;
}
.ink-tip {
  position: absolute;
  right: 28px;
  bottom: 20px;
  margin: 0;
  font-size: 11.5px;
  letter-spacing: 1.6px;
  color: rgba(120, 105, 84, 0.6);
  pointer-events: none;
}

/* 页脚水墨工具条 */
.ink-tools {
  position: absolute;
  left: 50%;
  bottom: 22px;
  transform: translateX(-50%);
  display: flex;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 999px;
  background: rgba(248, 246, 240, 0.72);
  box-shadow: 0 2px 18px rgba(70, 66, 58, 0.12), inset 0 0 0 1px rgba(120, 112, 96, 0.22);
  backdrop-filter: blur(3px);
  z-index: 30;
  opacity: 1;
  transition: opacity 0.6s ease 0.2s, transform 0.6s ease 0.2s;
}
/* 设色没化开之前，工具条先不出现 */
.ink-tools.is-hold {
  opacity: 0;
  pointer-events: none;
  transform: translateX(-50%) translateY(10px);
}
.ink-tool {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px 7px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: #3a352c;
  font-family: 'STXingkai', '华文行楷', 'KaiTi', '楷体', serif;
  font-size: 17px;
  letter-spacing: 0.14em;
  text-indent: 0.14em;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.25s ease, color 0.25s ease, transform 0.2s ease;
}
.ink-tool-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  filter: blur(0.4px);
  opacity: 0.85;
  transition: transform 0.25s ease, opacity 0.25s ease;
}
.ink-tool:hover {
  background: rgba(60, 55, 48, 0.08);
}
.ink-tool:hover .ink-tool-dot {
  transform: scale(1.25);
  opacity: 1;
}
.ink-tool.is-on {
  background: rgba(44, 40, 34, 0.9);
  color: #f4f1e8;
  box-shadow: 0 4px 14px rgba(44, 40, 34, 0.28);
}
.ink-tool.is-on .ink-tool-dot {
  box-shadow: 0 0 8px rgba(255, 255, 255, 0.5);
}

/* 设色时的开篇题诗：竖排四列，从上到下、从左到右逐字显影 */
.ink-credits {
  position: absolute;
  inset: 0;
  z-index: 300;
  display: flex;
  flex-direction: row-reverse;
  align-items: center;
  justify-content: center;
  gap: 1.4em;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.6s ease;
}
.ink-credits.is-on {
  opacity: 1;
}
.ink-credits::before {
  content: '';
  position: absolute;
  inset: 26% 0;
  pointer-events: none;
  background: radial-gradient(ellipse at 50% 50%, rgba(240, 234, 219, 0.92) 0%, rgba(240, 234, 219, 0.66) 34%, rgba(240, 234, 219, 0) 70%);
}
.ink-credit {
  margin: 0;
  writing-mode: vertical-rl;
  text-orientation: upright;
  font-family: 'KaiTi', '楷体', serif;
  font-size: clamp(17px, 1.9vw, 28px);
  line-height: 1.5;
  letter-spacing: 0.16em;
  color: rgba(26, 30, 24, 0.95);
  text-shadow: 0 0 26px rgba(246, 240, 228, 0.96), 0 0 8px rgba(246, 240, 228, 0.9);
}
.ink-credit .ch {
  display: inline-block;
  opacity: 0;
}
.ink-credits.is-on .ink-credit .ch {
  animation: charIn 1s ease both;
}
@keyframes charIn {
  0% { opacity: 0; filter: blur(6px); }
  100% { opacity: 1; filter: blur(0); }
}
/* 拉丁字母排不竖，落回横排逐字显影 */
.ink-credits.is-latin {
  flex-direction: column;
  align-items: center;
  gap: 0.6em;
}
.ink-credits.is-latin .ink-credit {
  writing-mode: horizontal-tb;
  font-size: clamp(15px, 1.5vw, 22px);
  letter-spacing: 0.2em;
}
/* 入画邀请 */
.ink-enter {
  position: absolute;
  inset: 0;
  z-index: 310;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  opacity: 0;
  transition: opacity 1.4s ease;
}
.ink-enter span {
  font-family: 'STXingkai', '华文行楷', 'KaiTi', '楷体', serif;
  font-size: clamp(30px, 4vw, 62px);
  letter-spacing: 0.2em;
  text-indent: 0.2em;
  color: rgba(26, 30, 24, 0.92);
  text-shadow: 0 0 34px rgba(246, 240, 228, 0.96), 0 0 10px rgba(246, 240, 228, 0.9);
  transform: scale(0.93);
  transition: transform 1.1s cubic-bezier(0.2, 0.7, 0.2, 1);
}
.ink-enter.is-on {
  opacity: 1;
}
.ink-enter::before {
  content: '';
  position: absolute;
  width: min(76vw, 720px);
  height: min(42vh, 300px);
  pointer-events: none;
  background: radial-gradient(ellipse at 50% 50%, rgba(240, 234, 219, 0.94) 0%, rgba(240, 234, 219, 0.62) 40%, rgba(240, 234, 219, 0) 72%);
}
.ink-enter.is-on span {
  transform: scale(1);
}
/* 入画时墨滴砸在纸上的一下 */
.ink-dive {
  position: absolute;
  inset: 0;
  z-index: 320;
  pointer-events: none;
  opacity: 0;
  background: radial-gradient(circle at 50% 50%, rgba(20, 24, 20, 0.9) 0%, rgba(20, 24, 20, 0.5) 26%, rgba(20, 24, 20, 0) 60%);
}
.ink-dive.is-on {
  animation: diveInk 1.5s ease-out both;
}
@keyframes diveInk {
  0% { opacity: 0; transform: scale(0.18); }
  26% { opacity: 0.62; }
  55% { opacity: 0.34; transform: scale(1.05); }
  100% { opacity: 0; transform: scale(1.7); }
}

/* 上船后的下船按钮 */
.ink-leave {
  position: absolute;
  right: 30px;
  bottom: 92px;
  z-index: 270;
  padding: 8px 18px 9px;
  font-family: 'KaiTi', '楷体', serif;
  font-size: 15px;
  letter-spacing: 0.2em;
  text-indent: 0.2em;
  color: rgba(246, 241, 228, 0.95);
  background: rgba(58, 52, 44, 0.78);
  border: 1px solid rgba(240, 234, 219, 0.5);
  border-radius: 999px;
  box-shadow: 0 4px 16px rgba(40, 44, 36, 0.24);
  cursor: pointer;
  transition: background 0.25s ease, transform 0.25s ease;
}
.ink-leave:hover {
  background: rgba(120, 44, 36, 0.86);
  transform: translateY(-2px);
}

.ink-loading {
  position: absolute;
  inset: 0;
  z-index: 400;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: #e8e3d4;
  color: rgba(78, 86, 72, 0.72);
  transition: opacity 0.75s ease, visibility 0.75s;
}
.ink-loading::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.5;
  mix-blend-mode: multiply;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='260' height='260'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='260' height='260' filter='url(%23g)' opacity='0.45'/></svg>");
}
.ink-loading.is-done {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
}
.ink-filter {
  position: absolute;
  width: 0;
  height: 0;
}
.ink-blot {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 44vmin;
  height: 44vmin;
  margin: -22vmin 0 0 -22vmin;
  border-radius: 50%;
  background: radial-gradient(
    circle at 46% 42%,
    rgba(24, 30, 26, 0.95) 0%,
    rgba(31, 38, 33, 0.86) 9%,
    rgba(45, 54, 47, 0.62) 21%,
    rgba(62, 72, 64, 0.35) 37%,
    rgba(88, 97, 88, 0.15) 55%,
    rgba(120, 128, 118, 0) 72%
  );
  mix-blend-mode: multiply;
  filter: url(#inkBlot);
  opacity: 0;
  will-change: transform, opacity;
  animation: blotSpread 3.6s cubic-bezier(0.2, 0.62, 0.26, 1) infinite;
}
.blot-b {
  width: 38vmin;
  height: 38vmin;
  margin: -20vmin 0 0 -34vmin;
  animation-delay: 0.85s;
  animation-duration: 3.9s;
}
.blot-c {
  width: 30vmin;
  height: 30vmin;
  margin: -14vmin 0 0 -14vmin;
  animation-delay: 1.75s;
  animation-duration: 4.2s;
}
@keyframes blotSpread {
  0% { transform: scale(0.05) rotate(0deg); opacity: 0; }
  10% { opacity: 0.92; }
  55% { opacity: 0.5; }
  100% { transform: scale(2.1) rotate(14deg); opacity: 0; }
}
.ink-ridge-shadow {
  position: absolute;
  left: 50%;
  bottom: 34%;
  width: 90vmin;
  height: 26vmin;
  transform: translateX(-50%);
  background:
    radial-gradient(58% 100% at 24% 100%, rgba(74, 92, 84, 0.4) 0%, rgba(74, 92, 84, 0) 70%),
    radial-gradient(64% 100% at 62% 100%, rgba(52, 68, 60, 0.34) 0%, rgba(52, 68, 60, 0) 72%),
    radial-gradient(48% 96% at 88% 100%, rgba(86, 102, 94, 0.26) 0%, rgba(86, 102, 94, 0) 74%);
  filter: blur(14px);
  opacity: 0;
  animation: ridgeRise 5.4s ease-in-out infinite;
}
@keyframes ridgeRise {
  0%, 22% { opacity: 0; transform: translateX(-50%) translateY(16px) scale(0.94); }
  62% { opacity: 0.9; transform: translateX(-50%) translateY(0) scale(1); }
  100% { opacity: 0; transform: translateX(-50%) translateY(-10px) scale(1.03); }
}
.ink-loading em {
  position: relative;
  z-index: 1;
  font-style: normal;
  font-family: 'STXingkai', '华文行楷', 'KaiTi', '楷体', serif;
  font-size: 28px;
  letter-spacing: 12px;
  margin-right: -12px;
  color: rgba(40, 44, 38, 0.92);
  text-shadow: 0 0 18px rgba(246, 240, 228, 0.95), 0 0 6px rgba(246, 240, 228, 0.8);
  animation: inkBreath 2.6s ease-in-out infinite;
}
@keyframes inkBreath {
  0%, 100% { opacity: 0.5; }
  50% { opacity: 1; }
}

/* 加载页题款：竖排小字 + 朱印 */
.ink-load-inscription {
  position: absolute;
  top: 8%;
  right: 7%;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  opacity: 0;
  animation: loadFadeIn 1.2s ease 0.3s forwards;
}
.ink-load-title {
  writing-mode: vertical-rl;
  font-family: 'STXingkai', '华文行楷', 'KaiTi', '楷体', serif;
  font-size: 26px;
  letter-spacing: 0.16em;
  color: rgba(58, 62, 54, 0.8);
}
.ink-load-seal {
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  writing-mode: vertical-rl;
  font-family: 'LiSu', '隶书', serif;
  font-size: 15px;
  color: rgba(255, 246, 236, 0.95);
  background: #b0392c;
  border-radius: 2px;
  box-shadow: inset 0 0 0 1.5px rgba(255, 244, 230, 0.5);
  transform: rotate(-2deg);
}

/* 空中几滴墨：慢慢坠下、到中间化开 */
.ink-load-drop {
  position: absolute;
  z-index: 1;
  width: 7px;
  height: 14px;
  border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%;
  background: radial-gradient(circle at 40% 30%, rgba(70, 84, 74, 0.95), rgba(26, 32, 28, 0.95));
  opacity: 0;
  filter: url(#inkBlot);
}
.drop-1 { left: 32%; animation: dropFall 5.2s ease-in 0.2s infinite; }
.drop-2 { left: 63%; animation: dropFall 6.4s ease-in 1.6s infinite; }
.drop-3 { left: 47%; animation: dropFall 7.1s ease-in 3.1s infinite; }
@keyframes dropFall {
  0% { transform: translateY(-38vh) scale(0.7); opacity: 0; }
  12% { opacity: 0.9; }
  62% { transform: translateY(6vh) scale(1); opacity: 0.85; }
  74% { transform: translateY(9vh) scale(3.4); opacity: 0; }
  100% { transform: translateY(9vh) scale(3.4); opacity: 0; }
}

/* 工序走马灯 + 墨线进度 */
.ink-load-meta {
  position: absolute;
  left: 50%;
  bottom: 13%;
  transform: translateX(-50%);
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  opacity: 0;
  animation: loadFadeIn 1.4s ease 0.5s forwards;
}
.ink-load-line {
  position: relative;
  width: 148px;
  height: 2px;
  background: rgba(58, 62, 54, 0.16);
  border-radius: 2px;
  overflow: hidden;
}
.ink-load-line i {
  position: absolute;
  left: 0;
  top: 0;
  height: 100%;
  display: block;
  background: linear-gradient(90deg, rgba(58, 62, 54, 0.34), rgba(30, 34, 28, 0.92));
  box-shadow: 0 0 8px rgba(30, 34, 28, 0.35);
  transition: width 0.42s ease;
}
.ink-load-pct {
  font-family: 'KaiTi', '楷体', serif;
  font-size: 12px;
  letter-spacing: 0.18em;
  color: rgba(58, 62, 54, 0.6);
}
@keyframes loadFadeIn {
  to { opacity: 1; }
}
</style>

<!-- 标注 DOM 由 SceneView 文本层动态创建，拿不到 scoped 属性，故单独放全局块 -->
<style>
.ink-anno-item {
  position: absolute;
  display: flex;
  flex-direction: row-reverse;
  align-items: center;
  gap: 8px;
  padding: 16px 12px;
  white-space: nowrap;
  opacity: 0.95;
  pointer-events: none;
}
/* 底色：直接铺一张毛笔竖涂素材，一笔到底 */
.ink-anno-paint {
  position: absolute;
  inset: -20px -26px;
  z-index: 0;
  background: url('/images/ink-orange/brush-red.png') center / 100% 100% no-repeat;
}
.ink-anno-label {
  position: relative;
  z-index: 1;
  writing-mode: vertical-rl;
  font-family: 'STXingkai', '华文行楷', 'KaiTi', '楷体', serif;
  font-size: 44px;
  font-weight: 600;
  letter-spacing: 0.14em;
  color: rgba(255, 250, 244, 0.98);
  text-shadow: 0 1px 2px rgba(96, 26, 18, 0.28);
}
@media (max-width: 1100px) {
  .ink-anno-label { font-size: 28px; }
}
/* 船头的「上船」小签：纸底墨字，一点朱红边，悬在船头上方 */
.ink-board {
  display: inline-block;
  padding: 9px 22px 11px;
  font-family: 'STXingkai', '华文行楷', 'KaiTi', '楷体', serif;
  font-size: 40px;
  line-height: 1.1;
  letter-spacing: 0.1em;
  text-indent: 0.1em;
  color: rgba(30, 33, 27, 0.94);
  background: linear-gradient(180deg, rgba(249, 244, 232, 0.96), rgba(231, 224, 205, 0.94));
  border: 2px solid rgba(126, 44, 36, 0.55);
  border-radius: 5px;
  box-shadow: 0 6px 20px rgba(48, 40, 32, 0.22), inset 0 0 0 1px rgba(255, 255, 255, 0.5);
  white-space: nowrap;
  pointer-events: auto;
  cursor: pointer;
  transition: color 0.25s ease, background 0.3s ease, border-color 0.25s ease;
}
.ink-board:hover {
  color: rgba(252, 246, 235, 0.98);
  background: linear-gradient(180deg, rgba(152, 50, 38, 0.96), rgba(114, 36, 28, 0.96));
  border-color: rgba(246, 238, 224, 0.7);
}
</style>




























































































