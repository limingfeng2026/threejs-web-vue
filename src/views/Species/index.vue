<template>
  <div class="em-stage">
    <div ref="container" class="em-canvas"></div>

    <header class="em-head">
      <div class="em-eyebrow">EMERGENCE / TWO SPECIES · {{ backend }}</div>
      <h1>{{ t('species.title') }}</h1>
      <p>{{ t('species.desc') }}</p>
    </header>

    <section class="em-panel">
      <div class="em-legend">
        <span><b style="background: #ffb457"></b>{{ t('species.hunter') }}</span>
        <span><b style="background: #4fdcff"></b>{{ t('species.prey') }}</span>
      </div>
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('species.chase') }}</span>
          <i>{{ params.chase.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.chase" :min="0" :max="1.4" :step="0.02" size="small" />
      </div>
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('species.repel') }}</span>
          <i>{{ params.repel.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.repel" :min="0" :max="1.2" :step="0.02" size="small" />
      </div>
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('species.noise') }}</span>
          <i>{{ params.noise.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.noise" :min="0" :max="0.8" :step="0.02" size="small" />
      </div>
      <div class="em-stat">
        <span>{{ t('species.count') }} {{ count }}</span>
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

// 追逐越强、噪声越小，两色分得越干净
const params = reactive({ chase: 0.55, repel: 0.5, noise: 0.18 })

const options = {
  mode: '',
  bgColor: 0x05080f,
  environment: false,
  backgroundIntensity: 0.2,
  shadowMapEnabled: false,
  camera: { fov: 50, near: 0.1, far: 300 },
  floor: { enabled: false },
  floorReflection: { enabled: false },
  ambLight: { enabled: true, color: 0x9dc0ff, intensity: 0.45 },
  hemiLight: { enabled: true, skyColor: 0xaacfff, groundColor: 0x16233a, intensity: 1.0 },
  dirLight: { enabled: true, color: 0xffffff, intensity: 2.6, position: { x: 12, y: 20, z: 10 }, castShadow: false },
  fog: { enabled: true, color: 0x05080f, near: 24, far: 54 },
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
    autoRotateSpeed: 0.28,
  },
}

let handle = null
let alive = true

onMounted(async () => {
  const mod = await import('./useSpecies.js')
  if (!alive) return
  handle = mod.createSpecies({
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
