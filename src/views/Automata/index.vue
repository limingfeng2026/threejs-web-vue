<template>
  <div class="em-stage">
    <div ref="container" class="em-canvas"></div>

    <header class="em-head">
      <div class="em-eyebrow">EMERGENCE / EXCITABLE MEDIUM · {{ backend }}</div>
      <h1>{{ t('automata.title') }}</h1>
      <p>{{ t('automata.desc') }}</p>
    </header>

    <section class="em-panel">
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('automata.recover') }}</span>
          <i>{{ params.recover.toFixed(3) }}</i>
        </div>
        <el-slider v-model="params.recover" :min="0.005" :max="0.12" :step="0.005" size="small" />
      </div>
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('automata.diffusion') }}</span>
          <i>{{ params.diffusion.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.diffusion" :min="0.5" :max="4.5" :step="0.1" size="small" />
      </div>
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('automata.spark') }}</span>
          <i>{{ params.spark.toFixed(1) }}</i>
        </div>
        <el-slider v-model="params.spark" :min="0" :max="3" :step="0.1" size="small" />
      </div>
      <div class="em-stat">
        <span>{{ t('automata.cells') }} {{ count }}</span>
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

// 恢复速率越慢波越宽，扩散决定波速，点火频率决定场上热闹程度
const params = reactive({ recover: 0.03, diffusion: 2, spark: 1.6 })

const options = {
  mode: '',
  bgColor: 0x05080f,
  environment: false,
  backgroundIntensity: 0.2,
  shadowMapEnabled: false,
  camera: { fov: 50, near: 0.1, far: 300 },
  floor: { enabled: false },
  floorReflection: { enabled: false },
  ambLight: { enabled: true, color: 0x9dc0ff, intensity: 0.5 },
  hemiLight: { enabled: true, skyColor: 0xaacfff, groundColor: 0x16233a, intensity: 0.8 },
  fog: { enabled: true, color: 0x05080f, near: 26, far: 60 },
  control: {
    enabled: true,
    type: 'orbit',
    enableDamping: true,
    dampingFactor: 0.08,
    minDistance: 10,
    maxDistance: 50,
    minPolarAngle: 0.05,
    maxPolarAngle: Math.PI / 2.1,
    autoRotate: true,
    autoRotateSpeed: 0.22,
  },
}

let handle = null
let alive = true

onMounted(async () => {
  const mod = await import('./useAutomata.js')
  if (!alive) return
  handle = mod.createAutomata({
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
