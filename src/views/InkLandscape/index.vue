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

    <transition name="fade">
      <div v-if="loading" class="ink-loading">
        <span class="brush"></span>
        <em>{{ t('inkLandscape.loading') }}</em>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import * as THREE from 'three'
import SceneView from '@/components/SceneView/index.js'

const { t } = useI18n()

const container = ref(null)
const loading = ref(true)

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
      const cv = renderer.domElement
      document.body.dataset.inkDbg = [
        'asp' + aspect.toFixed(3), 'cv' + cv.width + 'x' + cv.height,
        'tb' + orthoCam.top.toFixed(1), 'zoom' + orthoCam.zoom.toFixed(2),
      ].join(' ')
    }, 60)
  }

  applyOrtho()
  onResize = applyOrtho
  window.addEventListener('resize', onResize)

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
    },
    undefined,
    () => {
      if (alive) loading.value = false
      clearTimeout(loadGuard)
    }
  )

  // 兜底：重模型在弱设备上加载慢，超时也先揭开画面
  const loadGuard = setTimeout(() => { if (alive) loading.value = false }, 9000)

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
