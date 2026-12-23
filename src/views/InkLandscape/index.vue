<template>
  <div class="ink-stage">
    <div ref="container" class="ink-canvas"></div>

    <!-- 纸纹与暗角：国画纸质感，纯 DOM 叠加 -->
    <div class="paper-grain"></div>
    <div class="paper-vignette"></div>

    <!-- 题款与朱印：文字不建模，全部用 DOM 叠在画面右上 -->
    <div class="ink-inscription">
      <div class="ink-title">{{ t('inkLandscape.inscription') }}</div>
      <div class="ink-seal">
        <span>{{ t('inkLandscape.seal') }}</span>
      </div>
    </div>

    <header class="ink-head">
      <p class="eyebrow">INK LANDSCAPE · AUTUMN RIVER</p>
      <h1>{{ t('inkLandscape.title') }}</h1>
    </header>

    <p class="ink-tip">{{ t('inkLandscape.hint') }}</p>

    <div class="ink-loading" :class="{ 'is-done': !loading }">
      <!-- 墨晕滤镜：turbulence 位移让圆形墨点炸成不规则的宣纸渗染 -->
      <svg class="ink-filter" aria-hidden="true">
        <filter id="inkBlot">
          <feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves="4" seed="9" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="42" xChannelSelector="R" yChannelSelector="G" />
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
      </svg>
      <div class="ink-blot blot-a"></div>
      <div class="ink-blot blot-b"></div>
      <div class="ink-blot blot-c"></div>
      <div class="ink-ridge-shadow"></div>
      <em>{{ t('inkLandscape.loading') }}</em>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import * as THREE from 'three'
import TWEEN from 'three/examples/jsm/libs/tween.module'
import SceneView from '@/components/SceneView/index.js'

const { t } = useI18n()

const container = ref(null)
const loading = ref(true)

// 分区标注锚点（Three 世界坐标），文案来自 i18n
const ANNO_LIST = [
  { key: 'mountain', pos: [-27.8, 4.5, -220], label: 'annoMountain', sub: 'annoMountainSub' },
  { key: 'village', pos: [-67.4, 17.1, -56], label: 'annoVillage' },
  { key: 'water', pos: [10, -9.4, -84], label: 'annoWater', sub: 'annoWaterSub' },
  { key: 'boat', pos: [-6, 10, -44], label: 'annoBoat' },
  { key: 'shoal', pos: [74.8, -5.2, -126], label: 'annoShoal' },
]

let sceneView = null
let alive = true
let onResize = null

const MODEL_URL = `${import.meta.env.BASE_URL}models/ink-landscape/autumn-river-v2.glb`

const options = {
  bgColor: 0xe7ddce,
  environment: false,
  shadowMapEnabled: false,
  camera: { fov: 30, near: 1, far: 2000 },
  floor: { enabled: false },
  floorReflection: { enabled: false },
  ambLight: { enabled: false },
  hemiLight: { enabled: false },
  dirLight: { enabled: false },
  fog: { enabled: true, type: 'Fog', color: 0xe7ddce, near: 300, far: 640 },
  control: {
    enabled: true,
    enableDamping: true,
    dampingFactor: 0.08,
    enablePan: true,
    enableZoom: true,
    minDistance: 10,
    maxDistance: 1000,
    // 机位俯角约 76°，允许小幅环绕以免破坏散点构图
    minAzimuthAngle: -0.10,
    maxAzimuthAngle: 0.10,
    minPolarAngle: Math.PI * 0.30,
    maxPolarAngle: Math.PI * 0.45,
  },
  // 后期只留 SMAA 抗锯齿，其余通道关掉以保水墨纯净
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

onMounted(() => {
  sceneView = new SceneView(container.value, options)
  const { renderer, controls } = sceneView

  renderer.toneMapping = THREE.NoToneMapping
  renderer.outputColorSpace = THREE.SRGBColorSpace

  // 与 Blender 完全对齐：正交画幅宽 172、俯角 14°、机位同参数
  const ORTHO_W = 172
  const TARGET = new THREE.Vector3(0, 8, -120)
  let orthoCam = null

  // 标注交给 SceneView 文本层（CSS2DObject），锚点即世界坐标，投影由组件每帧结算
  const addAnnotations = () => {
    ANNO_LIST.forEach((item) => {
      const el = document.createElement('div')
      el.className = 'ink-anno-item'
      const label = document.createElement('span')
      label.className = 'ink-anno-label'
      label.textContent = t(`inkLandscape.${item.label}`)
      el.appendChild(label)
      if (item.sub) {
        const sub = document.createElement('span')
        sub.className = 'ink-anno-sub'
        sub.textContent = t(`inkLandscape.${item.sub}`)
        el.appendChild(sub)
      }
      const obj = sceneView.createText({
        element: el,
        type: '3ds',
        position: { x: item.pos[0], y: item.pos[1], z: item.pos[2] },
      })
      obj.scale.set(0.1, 0.1, 0.1)
      sceneView.scene.add(obj)
    })
  }

  const applyOrtho = () => {
    const el = container.value
    if (!el) return
    const vw = window.innerWidth
    const vh = window.innerHeight
    let ch = vh
    // 视口比画更窄时把画布压成 16:9 居中，避免上下大片空白
    if (vw / vh < 16 / 9) {
      ch = Math.floor((vw * 9) / 16)
      el.style.height = `${ch}px`
      el.style.top = '50%'
      el.style.bottom = 'auto'
      el.style.transform = 'translateY(-50%)'
    } else {
      el.style.height = ''
      el.style.top = ''
      el.style.bottom = ''
      el.style.transform = ''
    }
    const aspect = vw / Math.max(ch, 1)
    const halfW = ORTHO_W / 2
    const halfH = halfW / aspect
    if (!orthoCam) {
      orthoCam = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, 1, 1200)
      orthoCam.position.set(0, 68.5, 122.5)
      orthoCam.lookAt(TARGET)
      orthoCam.updateProjectionMatrix()
      // 用 setCamera 同步 renderPass，否则后期管线还停在旧透视机位
      sceneView.setCamera(orthoCam)
      if (controls) {
        controls.object = orthoCam
        controls.target.copy(TARGET)
        controls.update()
      }
    } else {
      orthoCam.left = -halfW
      orthoCam.right = halfW
      orthoCam.top = halfH
      orthoCam.bottom = -halfH
      // 控制器缩放会改 zoom，画幅以 left/right 为准，这里归位避免叠加放大
      orthoCam.zoom = 1
      orthoCam.updateProjectionMatrix()
    }
    // 容器尺寸刚改完，等一帧让 SceneView 把渲染尺寸对上
    setTimeout(() => {
      if (sceneView) sceneView.resizeView()
    }, 60)
  }

  applyOrtho()
  onResize = applyOrtho
  window.addEventListener('resize', onResize)

  // 加载完成后的飞入：正交机位靠画幅收束 + 机位归位做出由远及近的推进感
  const FLY_MS = 3000
  const FLY_FROM = new THREE.Vector3(96, 252, 392)
  const FLY_W = 660
  const HOME = new THREE.Vector3(0, 68.5, 122.5)

  const startFlyIn = () => {
    if (!orthoCam) return
    orthoCam.position.copy(FLY_FROM)
    const total = FLY_FROM.distanceTo(HOME)
    sceneView.flyTo(
      orthoCam.position,
      { x: HOME.x, y: HOME.y, z: HOME.z },
      FLY_MS,
      (v) => {
        // 位移进度即画幅进度，两者同步收束才不会出现"先冲后缩"的错位
        const e = 1 - v.distanceTo(HOME) / total
        const w = FLY_W + (ORTHO_W - FLY_W) * e
        const aspect = window.innerWidth / Math.max(window.innerHeight, 1)
        orthoCam.left = -w / 2
        orthoCam.right = w / 2
        orthoCam.top = w / 2 / aspect
        orthoCam.bottom = -w / 2 / aspect
        orthoCam.zoom = 1
        orthoCam.updateProjectionMatrix()
      },
      TWEEN.Easing.Cubic.InOut
    ).then(() => setTimeout(applyOrtho, 0))
  }

  // 兜底：重模型在弱设备上加载慢，超时也先揭开画面（须先声明，回调里会引用）
  const loadGuard = setTimeout(() => { if (alive) loading.value = false }, 9000)

  sceneView.loadGLB(
    MODEL_URL,
    (gltf) => {
      if (!alive) return
      const root = gltf.scene
      // 水墨平涂：墨色浓淡直接取顶点色；_ol 为勾边壳，只留轮廓
      root.traverse((obj) => {
        if (!obj.isMesh) return
        obj.castShadow = false
        obj.receiveShadow = false
        obj.frustumCulled = false
        if (obj.name.endsWith('_ol')) {
          obj.material = new THREE.MeshBasicMaterial({
            color: 0x3a3f3c,
            side: THREE.FrontSide,
          })
          obj.renderOrder = 1
        } else {
          obj.material = new THREE.MeshBasicMaterial({
            vertexColors: true,
            side: THREE.DoubleSide,
            depthWrite: true,
          })
        }
      })
      sceneView.scene.add(root)
      addAnnotations()
      loading.value = false
      clearTimeout(loadGuard)
      startFlyIn()
    },
    undefined,
    () => {
      if (alive) loading.value = false
      clearTimeout(loadGuard)
    }
  )

  // 拖动/缩放后标注要跟着机位重算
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
  background: #e7ddce;
}
.ink-canvas {
  position: absolute;
  inset: 0;
}

/* 宣纸纤维颗粒 */
.paper-grain {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.42;
  mix-blend-mode: multiply;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='260' height='260'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='260' height='260' filter='url(%23g)' opacity='0.5'/></svg>");
}
/* 纸边微暗，模拟画心 */
.paper-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(120% 96% at 50% 46%, rgba(255, 250, 240, 0) 52%, rgba(150, 130, 100, 0.16) 100%),
    linear-gradient(180deg, rgba(206, 196, 176, 0.14), rgba(255, 252, 245, 0) 22%);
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
  font-family: 'KaiTi', 'STKaiti', 'STSong', serif;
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
  font-family: 'KaiTi', 'STKaiti', serif;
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
  font-family: 'KaiTi', 'STKaiti', serif;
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
.ink-loading {
  position: absolute;
  inset: 0;
  z-index: 400;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: #e7ddce;
  color: rgba(96, 86, 70, 0.72);
  transition: opacity 0.75s ease, visibility 0.75s;
}
/* 宣纸纤维压在墨迹上，让晕染有纸感 */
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
/* 三滴墨错落砸下，各自晕开成团 */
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
  /* 正片叠底让墨真正吃进纸里，而不是浮在上面的灰雾 */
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
/* 墨气散去时，纸上浮出一层远山剪影 */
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
  font-family: 'KaiTi', 'STKaiti', serif;
  font-size: 28px;
  letter-spacing: 12px;
  margin-right: -12px;
  color: rgba(250, 247, 239, 0.94);
  text-shadow: 0 0 22px rgba(16, 22, 18, 0.6);
  animation: inkBreath 2.6s ease-in-out infinite;
}
@keyframes inkBreath {
  0%, 100% { opacity: 0.5; }
  50% { opacity: 1; }
}
</style>

<!-- 标注 DOM 由 SceneView 文本层动态创建，拿不到 scoped 属性，故单独放全局块 -->
<style>
.ink-anno-item {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  white-space: nowrap;
  opacity: 0.92;
  pointer-events: none;
}
.ink-anno-label {
  font-family: 'STSong', 'SimSun', 'Songti SC', serif;
  font-size: 28px;
  font-weight: 600;
  letter-spacing: 0.3em;
  margin-right: -0.3em;
  color: rgba(34, 30, 26, 0.88);
  text-shadow: 0 0 3px rgba(246, 240, 228, 0.9), 0 0 10px rgba(246, 240, 228, 0.7);
}
.ink-anno-sub {
  font-family: 'STSong', 'SimSun', 'Songti SC', serif;
  font-size: 12px;
  letter-spacing: 0.22em;
  margin-right: -0.22em;
  color: rgba(62, 55, 45, 0.66);
  text-shadow: 0 0 5px rgba(246, 240, 228, 0.85);
}
@media (max-width: 1100px) {
  .ink-anno-label { font-size: 18px; }
  .ink-anno-sub { font-size: 9px; }
}
</style>
