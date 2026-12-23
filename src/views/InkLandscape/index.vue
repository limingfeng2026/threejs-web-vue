<template>
  <div class="ink-stage">
    <div ref="container" class="ink-canvas"></div>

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

const MODEL_URL = `${import.meta.env.BASE_URL}models/ink-landscape/autumn-river.glb`

const options = {
  bgColor: 0xf7eede,
  environment: false,
  shadowMapEnabled: false,
  camera: { fov: 30, near: 1, far: 2000 },
  floor: { enabled: false },
  floorReflection: { enabled: false },
  ambLight: { enabled: false },
  hemiLight: { enabled: false },
  dirLight: { enabled: false },
  fog: { enabled: false },
  control: {
    enabled: true,
    enableDamping: true,
    dampingFactor: 0.08,
    minDistance: 120,
    maxDistance: 420,
    maxPolarAngle: Math.PI * 0.56,
    minPolarAngle: Math.PI * 0.32,
  },
  postProcessing: { enabled: false },
}

onMounted(() => {
  sceneView = new SceneView(container.value, options)
  const { camera, renderer, controls } = sceneView

  renderer.toneMapping = THREE.NoToneMapping
  renderer.outputColorSpace = THREE.SRGBColorSpace

  // 与 Blender 完全对齐：正交相机、画幅宽 172、俯角 14°
  const ORTHO_W = 172
  const TARGET = new THREE.Vector3(0, 25, -30)
  let orthoCam = null

  const applyOrtho = () => {
    const el = container.value
    if (!el) return
    const vw = window.innerWidth
    const vh = window.innerHeight
    let ch = vh
    // 屏幕比画更窄时把画布压成 16:9 居中，避免上下大片空白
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
      orthoCam = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, 1, 900)
      orthoCam.position.set(0, 69.9, 150)
      orthoCam.lookAt(TARGET)
      orthoCam.updateProjectionMatrix()
      sceneView.camera = orthoCam
      controls.enabled = false
    } else {
      orthoCam.left = -halfW
      orthoCam.right = halfW
      orthoCam.top = halfH
      orthoCam.bottom = -halfH
      orthoCam.updateProjectionMatrix()
    }
    // 容器尺寸刚改完，等一帧再让 SceneView 把渲染尺寸对上
    setTimeout(() => { if (sceneView) sceneView.resizeView() }, 40)
    document.body.dataset.dbg = 'ortho ' + Math.round(halfW) + 'x' + Math.round(halfH) + ' asp=' + aspect.toFixed(2)
  }

  applyOrtho()
  onResize = applyOrtho
  window.addEventListener('resize', onResize)

  sceneView.loadGLB(
    MODEL_URL,
    (gltf) => {
      if (!alive) return
      const root = gltf.scene
      // 水墨平涂：去掉光照依赖，直接用顶点色
      root.traverse((obj) => {
        if (!obj.isMesh) return
        obj.castShadow = false
        obj.receiveShadow = false
        obj.frustumCulled = false
        obj.material = new THREE.MeshBasicMaterial({
          vertexColors: true,
          side: THREE.DoubleSide,
          depthWrite: true,
        })
      })
      sceneView.scene.add(root)
      loading.value = false
    },
    undefined,
    () => {
      if (alive) loading.value = false
    }
  )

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
  background: #f7eede;
}
.ink-canvas {
  position: absolute;
  inset: 0;
}
.ink-head {
  position: absolute;
  top: 26px;
  left: 30px;
  pointer-events: none;
  color: #3a352c;
}
.ink-head .eyebrow {
  margin: 0 0 6px;
  font-size: 10px;
  letter-spacing: 2.4px;
  color: rgba(120, 105, 84, 0.7);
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
  bottom: 22px;
  margin: 0;
  font-size: 11.5px;
  letter-spacing: 1.6px;
  color: rgba(120, 105, 84, 0.62);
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
  background: #f7eede;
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
