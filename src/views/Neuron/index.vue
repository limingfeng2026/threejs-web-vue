<template>
  <div class="em-stage">
    <div ref="container" class="em-canvas"></div>

    <header class="em-head">
      <div class="em-eyebrow">EMERGENCE / CRITICAL BRAIN · {{ backend }}</div>
      <h1>{{ t('neuron.title') }}</h1>
      <p>{{ t('neuron.desc') }}</p>
    </header>

    <section class="em-panel">
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('neuron.noise') }}</span>
          <i>{{ params.noise.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.noise" :min="0.08" :max="0.4" :step="0.01" size="small" />
      </div>
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('neuron.weight') }}</span>
          <i>{{ params.weight.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.weight" :min="0.04" :max="0.32" :step="0.01" size="small" />
      </div>
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('neuron.deplete') }}</span>
          <i>{{ params.deplete.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.deplete" :min="0.05" :max="0.7" :step="0.01" size="small" />
      </div>
      <div class="em-stat">
        <span>{{ t('neuron.nodes') }} {{ count }} / {{ edges }}</span>
        <span>{{ t('neuron.rate') }} {{ rate }}/s</span>
      </div>
      <div class="em-stat" style="border-top: none; margin-top: 2px; padding-top: 0">
        <span>{{ t('neuron.inhibitory') }}</span>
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
const edges = ref(0)
const fps = ref(0)
const rate = ref(0)
const backend = ref('BOOTING')

// 噪声是发动机，权重是油门，耗竭是唯一的刹车
const params = reactive({ noise: 0.2, weight: 0.14, deplete: 0.35 })

const options = {
  mode: '',
  bgColor: 0x03060c,
  environment: false,
  backgroundIntensity: 0.2,
  shadowMapEnabled: false,
  camera: { fov: 50, near: 0.1, far: 300 },
  floor: { enabled: false },
  floorReflection: { enabled: false },
  ambLight: { enabled: true, color: 0x8fb8ff, intensity: 0.5 },
  hemiLight: { enabled: true, skyColor: 0x9fc4ff, groundColor: 0x101a2c, intensity: 0.9 },
  dirLight: { enabled: true, color: 0xffffff, intensity: 1.4, position: { x: 10, y: 20, z: 12 }, castShadow: false },
  fog: { enabled: true, color: 0x03060c, near: 26, far: 60 },
  control: {
    enabled: true,
    type: 'orbit',
    enableDamping: true,
    dampingFactor: 0.08,
    minDistance: 12,
    maxDistance: 50,
    minPolarAngle: 0.1,
    maxPolarAngle: Math.PI / 2.05,
    autoRotate: true,
    autoRotateSpeed: 0.16,
  },
}

let handle = null
let alive = true

onMounted(async () => {
  const mod = await import('./useNeuron.js')
  if (!alive) return
  handle = mod.createNeuron({
    container: container.value,
    options,
    params,
    onFps: (v) => (fps.value = v),
    onAvalanche: () => {},
    onRate: (n) => (rate.value = n),
  })
  if (!alive) return handle.dispose?.()
  count.value = handle.count
  edges.value = handle.edges
  backend.value = handle.backend
})

onBeforeUnmount(() => {
  alive = false
  handle?.dispose?.()
  handle = null
})
</script>
