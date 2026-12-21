<template>
  <div class="em-stage">
    <div ref="container" class="em-canvas"></div>

    <header class="em-head">
      <div class="em-eyebrow">EMERGENCE / GRANULAR · {{ backend }}</div>
      <h1>{{ t('granular.title') }}</h1>
      <p>{{ t('granular.desc') }}</p>
    </header>

    <section class="em-panel">
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('granular.gravity') }}</span>
          <i>{{ params.gravity.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.gravity" :min="0" :max="2.4" :step="0.05" size="small" />
      </div>
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('granular.friction') }}</span>
          <i>{{ params.friction.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.friction" :min="0" :max="1.6" :step="0.05" size="small" />
      </div>
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('granular.shake') }}</span>
          <i>{{ params.shake.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.shake" :min="0" :max="1" :step="0.02" size="small" />
      </div>
      <div class="em-stat">
        <span>{{ t('granular.count') }} {{ count }}</span>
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

// 重力决定下落多急，摩擦决定堆角多陡，震动负责把沙堆摇塌
const params = reactive({ gravity: 1, friction: 0.5, shake: 0 })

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
  hemiLight: { enabled: true, skyColor: 0xaacfff, groundColor: 0x16233a, intensity: 1.0 },
  dirLight: { enabled: true, color: 0xffffff, intensity: 1.7, position: { x: 8, y: 16, z: 10 }, castShadow: false },
  fog: { enabled: true, color: 0x05080f, near: 22, far: 46 },
  control: {
    enabled: true,
    type: 'orbit',
    enableDamping: true,
    dampingFactor: 0.08,
    minDistance: 12,
    maxDistance: 44,
    minPolarAngle: 0.1,
    maxPolarAngle: Math.PI / 2.05,
    autoRotate: true,
    autoRotateSpeed: 0.3,
  },
}

let handle = null
let alive = true

onMounted(async () => {
  const mod = await import('./useGranular.js')
  if (!alive) return
  handle = mod.createGranular({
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
