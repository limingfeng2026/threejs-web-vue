<template>
  <div class="em-stage">
    <div ref="container" class="em-canvas"></div>

    <header class="em-head">
      <div class="em-eyebrow">EMERGENCE / THRESHOLD · {{ backend }}</div>
      <h1>{{ t('clusters.title') }}</h1>
      <p>{{ t('clusters.desc') }}</p>
    </header>

    <section class="em-panel">
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('clusters.core') }}</span>
          <i>{{ params.core.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.core" :min="0.28" :max="0.95" :step="0.01" size="small" />
      </div>
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('clusters.attract') }}</span>
          <i>{{ params.attract.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.attract" :min="0" :max="1.2" :step="0.02" size="small" />
      </div>
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('clusters.noise') }}</span>
          <i>{{ params.noise.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.noise" :min="0" :max="0.9" :step="0.02" size="small" />
      </div>
      <div class="em-stat">
        <span>{{ t('clusters.count') }} {{ count }}</span>
        <span>{{ fps }} FPS</span>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import '@/views/Emerge/shared.css'

const { t } = useI18n()
const container = ref(null)
const count = ref(0)
const fps = ref(0)
const backend = ref('BOOTING')

// 排斥半径 / 吸引强度 / 随机噪声，三个旋钮就能换掉整张图
const params = reactive({ core: 0.55, attract: 0.45, noise: 0.12 })

const options = {
  mode: '',
  bgColor: 0x05080f,
  environment: false,
  backgroundIntensity: 0.2,
  shadowMapEnabled: false,
  camera: { fov: 50, near: 0.1, far: 300 },
  floor: { enabled: false },
  floorReflection: { enabled: false },
  ambLight: { enabled: true, color: 0x9dc0ff, intensity: 0.42 },
  hemiLight: { enabled: true, skyColor: 0xaacfff, groundColor: 0x16233a, intensity: 1.0 },
  dirLight: { enabled: true, color: 0xffffff, intensity: 1.5, position: { x: 14, y: 22, z: 12 }, castShadow: false },
  fog: { enabled: true, color: 0x05080f, near: 22, far: 52 },
  control: {
    enabled: true,
    type: 'orbit',
    enableDamping: true,
    dampingFactor: 0.08,
    minDistance: 10,
    maxDistance: 46,
    minPolarAngle: 0.15,
    maxPolarAngle: Math.PI / 2.05,
    autoRotate: true,
    autoRotateSpeed: 0.3,
  },
}

let handle = null
let alive = true

onMounted(async () => {
  const mod = await import('./useClusters.js')
  if (!alive) return
  handle = mod.createClusters({
    container: container.value,
    options,
    params,
    onFps: (v) => (fps.value = v),
  })
  if (!alive) return handle.dispose?.()
  count.value = handle.count
  backend.value = handle.backend
})

onBeforeUnmount(() => {
  alive = false
  handle?.dispose?.()
  handle = null
})
</script>
