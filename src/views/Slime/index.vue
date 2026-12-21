<template>
  <div class="em-stage">
    <div ref="container" class="em-canvas"></div>

    <header class="em-head">
      <div class="em-eyebrow">EMERGENCE / PHYSARUM · {{ backend }}</div>
      <h1>{{ t('slime.title') }}</h1>
      <p>{{ t('slime.desc') }}</p>
    </header>

    <section class="em-panel">
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('slime.turn') }}</span>
          <i>{{ params.turn.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.turn" :min="0.15" :max="1.2" :step="0.05" size="small" />
      </div>
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('slime.speed') }}</span>
          <i>{{ params.speed.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.speed" :min="0.5" :max="3" :step="0.05" size="small" />
      </div>
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('slime.keep') }}</span>
          <i>{{ params.keep.toFixed(3) }}</i>
        </div>
        <el-slider v-model="params.keep" :min="0.88" :max="0.995" :step="0.005" size="small" />
      </div>
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('slime.deposit') }}</span>
          <i>{{ params.deposit.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.deposit" :min="0.2" :max="2" :step="0.05" size="small" />
      </div>
      <div class="em-stat">
        <span>{{ t('slime.count') }} {{ count }}</span>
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

// 转弯角度决定网络的“织法”，痕迹保留率决定路网有多粗
const params = reactive({ turn: 0.55, speed: 1.6, keep: 0.94, deposit: 0.85 })

const options = {
  mode: '',
  bgColor: 0x03060c,
  environment: false,
  backgroundIntensity: 0.2,
  shadowMapEnabled: false,
  camera: { fov: 50, near: 0.1, far: 300 },
  floor: { enabled: false },
  floorReflection: { enabled: false },
  ambLight: { enabled: true, color: 0x9dc0ff, intensity: 0.5 },
  hemiLight: { enabled: true, skyColor: 0xaacfff, groundColor: 0x16233a, intensity: 0.8 },
  fog: { enabled: true, color: 0x03060c, near: 28, far: 66 },
  control: {
    enabled: true,
    type: 'orbit',
    enableDamping: true,
    dampingFactor: 0.08,
    minDistance: 12,
    maxDistance: 52,
    minPolarAngle: 0.05,
    maxPolarAngle: Math.PI / 2.1,
    autoRotate: true,
    autoRotateSpeed: 0.18,
  },
}

let handle = null
let alive = true

onMounted(async () => {
  const mod = await import('./useSlime.js')
  if (!alive) return
  handle = mod.createSlime({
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
