<template>
  <div ref="stage" class="ink-stage">
    <div ref="container" class="ink-canvas"></div>

    <!-- 范围标注：按相机投影贴到模型上，随拖拽缩放跟随 -->
    <div ref="annoLayer" class="ink-anno">
      <div
        v-for="a in annoList"
        :key="a.key"
        class="anno-item"
        :class="'anno-' + a.key"
        :data-anno="a.key"
      >
        <span class="anno-label">{{ a.label }}</span>
        <span v-if="a.sub" class="anno-sub">{{ a.sub }}</span>
      </div>
    </div>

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
      <span class="brush"></span>
      <em>{{ t('inkLandscape.loading') }}</em>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import * as THREE from 'three'
import SceneView from '@/components/SceneView/index.js'

const { t } = useI18n()

const stage = ref(null)
const container = ref(null)
const annoLayer = ref(null)
const loading = ref(true)

// 标注锚点（Three 世界坐标）+ 屏幕像素微调，对应参考图上的分区文字
const ANNO_POS = {
  mountain: [-24, 16, -220],
  village: [-59, 17, -56],
  water: [10, 0.6, -84],
  boat: [-6, 6.2, -44],
  shoal: [80, 7, -126],
}
const ANNO_OFFSET = {
  mountain: [-42, 128],
  village: [-94, -1],
  water: [0, 112],
  boat: [0, -42],
  shoal: [-58, 136],
}

const annoList = computed(() => [
  { key: 'mountain', label: t('inkLandscape.annoMountain'), sub: t('inkLandscape.annoMountainSub') },
  { key: 'village', label: t('inkLandscape.annoVillage'), sub: '' },
  { key: 'water', label: t('inkLandscape.annoWater'), sub: t('inkLandscape.annoWaterSub') },
  { key: 'boat', label: t('inkLandscape.annoBoat'), sub: '' },
  { key: 'shoal', label: t('inkLandscape.annoShoal'), sub: '' },
])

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
    minZoom: 0.8,
    maxZoom: 2.6,
    // 机位俯角约 76°，允许小幅环绕以免破坏散点构图
    minAzimuthAngle: -0.10,
    maxAzimuthAngle: 0.10,
    minPolarAngle: Math.PI * 0.40,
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
  const projVec = new THREE.Vector3()

  // 标注层对齐画布实际区域（窄屏时画布会居中裁成 16:9）
  const syncAnnoBox = () => {
    const layer = annoLayer.value
    const cv = renderer.domElement
    if (!layer || !cv || !stage.value) return
    const sr = stage.value.getBoundingClientRect()
    const cr = cv.getBoundingClientRect()
    layer.style.left = `${cr.left - sr.left}px`
    layer.style.top = `${cr.top - sr.top}px`
    layer.style.width = `${cr.width}px`
    layer.style.height = `${cr.height}px`
  }

  // 世界坐标 → 画布百分比，让标注跟着机位走
  const updateAnnotations = () => {
    if (!orthoCam || !annoLayer.value) return
    const nodes = annoLayer.value.querySelectorAll('[data-anno]')
    nodes.forEach((n) => {
      const key = n.dataset.anno
      const p = ANNO_POS[key]
      if (!p) return
      const off = ANNO_OFFSET[key] || [0, 0]
      projVec.set(p[0], p[1], p[2]).project(orthoCam)
      const px = ((projVec.x * 0.5 + 0.5) * 100).toFixed(2)
      const py = ((-projVec.y * 0.5 + 0.5) * 100).toFixed(2)
      n.style.left = `calc(${px}% + ${off[0]}px)`
      n.style.top = `calc(${py}% + ${off[1]}px)`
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
      orthoCam.updateProjectionMatrix()
    }
    // 容器尺寸刚改完，等一帧让 SceneView 把渲染尺寸对上
    setTimeout(() => {
      if (!sceneView) return
      sceneView.resizeView()
      syncAnnoBox()
      updateAnnotations()
    }, 60)
  }

  applyOrtho()
  onResize = applyOrtho
  window.addEventListener('resize', onResize)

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
      loading.value = false
      clearTimeout(loadGuard)
      syncAnnoBox()
      updateAnnotations()
    },
    undefined,
    () => {
      if (alive) loading.value = false
      clearTimeout(loadGuard)
    }
  )

  // 拖动/缩放后标注要跟着机位重算
  if (controls) controls.addEventListener('change', updateAnnotations)

  sceneView.start()
})

onBeforeUnmount(() => {
  alive = false
  if (onResize) {
    window.removeEventListener('resize', onResize)
    onResize = null
  }
  if (sceneView) {
    if (sceneView.controls) sceneView.controls.removeEventListener('change', updateAnnotations)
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

/* 范围标注：随相机投影定位，压一层纸色光晕像印在纸上 */
.ink-anno {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.anno-item {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  transform: translate(-50%, -50%);
  white-space: nowrap;
  opacity: 0.92;
}
.anno-label {
  font-family: 'STSong', 'SimSun', 'Songti SC', serif;
  font-size: clamp(15px, 1.62vw, 30px);
  font-weight: 600;
  letter-spacing: 0.3em;
  margin-right: -0.3em;
  color: rgba(34, 30, 26, 0.88);
  text-shadow: 0 0 3px rgba(246, 240, 228, 0.9), 0 0 10px rgba(246, 240, 228, 0.7);
}
.anno-sub {
  font-family: 'STSong', 'SimSun', 'Songti SC', serif;
  font-size: clamp(9px, 0.72vw, 13px);
  letter-spacing: 0.22em;
  margin-right: -0.22em;
  color: rgba(62, 55, 45, 0.66);
  text-shadow: 0 0 5px rgba(246, 240, 228, 0.85);
}
@keyframes annoIn {
  to { opacity: 1; }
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
  font-size: clamp(11px, 1.05vw, 17px);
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
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  background: #e7ddce;
  color: rgba(120, 105, 84, 0.75);
  transition: opacity 0.5s ease, visibility 0.5s;
}
.ink-loading.is-done {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
}
.ink-loading em {
  font-style: normal;
  font-size: 12px;
  letter-spacing: 3px;
}
.brush {
  width: 46px;
  height: 2px;
  border-radius: 2px;
  background: linear-gradient(90deg, transparent, #6b6355, transparent);
  animation: sweep 1.4s ease-in-out infinite;
}
@keyframes sweep {
  0%, 100% { transform: scaleX(0.35); opacity: 0.35; }
  50% { transform: scaleX(1); opacity: 1; }
}
.fade-leave-active {
  transition: opacity 0.5s ease;
}
.fade-leave-to {
  opacity: 0;
}
</style>
