<template>
  <div class="chemo-stage">
    <div ref="container" class="chemo-canvas"></div>

    <header class="chemo-head">
      <div class="eyebrow">EMERGENCE / STIGMERGY · {{ backend }}</div>
      <h1>{{ t('chemo.title') }}</h1>
      <p>{{ t('chemo.desc') }}</p>
    </header>

    <section class="chemo-panel">
      <div class="row">
        <div class="row-head">
          <span>{{ t('chemo.speed') }}</span>
          <i>{{ params.speed.toFixed(2) }}×</i>
        </div>
        <el-slider v-model="params.speed" :min="0.2" :max="2" :step="0.05" size="small" />
      </div>
      <div class="row">
        <div class="row-head">
          <span>{{ t('chemo.pheromone') }}</span>
          <i>{{ params.pheromone.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.pheromone" :min="0" :max="3" :step="0.05" size="small" />
      </div>
      <div class="row">
        <div class="row-head">
          <span>{{ t('chemo.wander') }}</span>
          <i>{{ params.wander.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.wander" :min="0" :max="1.5" :step="0.05" size="small" />
      </div>
      <div class="row">
        <div class="row-head">
          <span>{{ t('chemo.gain') }}</span>
          <i>{{ params.gain.toFixed(1) }}</i>
        </div>
        <el-slider v-model="params.gain" :min="4" :max="18" :step="0.5" size="small" />
      </div>
      <button class="drop" :class="{ on: dropping }" @click="toggleDrop">
        {{ dropping ? t('chemo.dropping') : t('chemo.dropFood') }}
      </button>
      <p v-if="dropping" class="tip">{{ t('chemo.dropTip') }}</p>
      <div class="stat">
        <span>{{ t('chemo.scout') }} {{ squad.scout }} · {{ t('chemo.carrier') }} {{ squad.carrier }}</span>
        <span>{{ fps }} FPS</span>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const container = ref(null)
const fps = ref(0)
const backend = ref('BOOTING')
const dropping = ref(false)
const squad = reactive({ scout: 0, carrier: 0 })

const params = reactive({
  speed: 1,
  pheromone: 1,
  wander: 0.6,
  gain: 12,
})

const options = {
  mode: '',
  bgColor: 0x05080f,
  environment: false,
  shadowMapEnabled: false,
  camera: { fov: 50, near: 0.1, far: 400 },
  floor: { enabled: false },
  floorReflection: { enabled: false },
  ambLight: { enabled: true, color: 0x9dc0ff, intensity: 0.45 },
  hemiLight: { enabled: true, skyColor: 0xaacfff, groundColor: 0x101c30, intensity: 1.0 },
  dirLight: {
    enabled: true,
    color: 0xffffff,
    intensity: 2.6,
    position: { x: 18, y: 30, z: 14 },
    castShadow: false,
  },
  fog: { enabled: true, color: 0x05080f, near: 30, far: 70 },
  control: {
    enabled: true,
    type: 'orbit',
    enableDamping: true,
    dampingFactor: 0.08,
    minDistance: 8,
    maxDistance: 60,
    autoRotate: true,
    autoRotateSpeed: 0.12,
    maxPolarAngle: Math.PI * 0.46,
  },
}

let handle = null
let alive = true

onMounted(async () => {
  if (!navigator.gpu) {
    backend.value = 'WEBGPU REQUIRED'
    return
  }
  const mod = await import('./useChemoWebGPU.js')
  if (!alive) return

  handle = await mod.createChemoWebGPU({
    container: container.value,
    options,
    params,
    onFps: (v) => (fps.value = v),
  })
  if (import.meta.env.DEV) window.__chemo = handle
  if (!alive) {
    handle.dispose?.()
    return
  }
  squad.scout = handle.squad?.scout ?? 0
  squad.carrier = handle.squad?.carrier ?? 0
  backend.value = handle.backend
})

const toggleDrop = () => {
  dropping.value = !dropping.value
  handle?.beginPlacing?.(dropping.value)
}

onBeforeUnmount(() => {
  alive = false
  handle?.dispose?.()
  handle = null
})
</script>

<style scoped>
.chemo-stage {
  position: relative;
  width: 100%;
  height: 100vh;
  overflow: hidden;
  background: #05080f;
}
.chemo-canvas {
  position: absolute;
  inset: 0;
}
.chemo-head {
  position: absolute;
  top: 22px;
  left: 26px;
  max-width: 390px;
  color: #dbeaf7;
  pointer-events: none;
}
.chemo-head .eyebrow {
  font-size: 10.5px;
  letter-spacing: 2px;
  color: rgba(120, 214, 255, 0.7);
  margin-bottom: 8px;
}
.chemo-head h1 {
  margin: 0 0 8px;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: 0.5px;
}
.chemo-head p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.7;
  color: rgba(207, 226, 242, 0.72);
}
.chemo-panel {
  position: absolute;
  left: 26px;
  bottom: 26px;
  width: 268px;
  padding: 14px 16px 10px;
  border-radius: 14px;
  background: rgba(9, 18, 30, 0.72);
  border: 1px solid rgba(96, 172, 224, 0.24);
  backdrop-filter: blur(12px);
  color: #cfe6f7;
}
.chemo-panel .row + .row {
  margin-top: 6px;
}
.chemo-panel .drop {
  width: 100%;
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(255, 176, 74, 0.45);
  background: rgba(255, 156, 40, 0.16);
  color: #ffc978;
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.18s ease;
}
.chemo-panel .drop:hover {
  background: rgba(255, 156, 40, 0.28);
}
.chemo-panel .drop.on {
  background: rgba(255, 156, 40, 0.5);
  color: #1a1206;
  border-color: rgba(255, 200, 120, 0.9);
}
.chemo-panel .tip {
  margin: 6px 0 0;
  font-size: 11px;
  line-height: 1.5;
  color: rgba(255, 200, 120, 0.8);
}
.chemo-panel .row-head {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: rgba(206, 228, 245, 0.82);
}
.chemo-panel .row-head i {
  font-style: normal;
  color: #6fd3ff;
}
.chemo-panel .stat {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(96, 172, 224, 0.18);
  font-size: 11.5px;
  color: rgba(163, 197, 222, 0.66);
}
@media (max-width: 720px) {
  .chemo-head {
    max-width: 62vw;
    left: 16px;
    top: 16px;
  }
  .chemo-panel {
    left: 12px;
    right: 12px;
    bottom: 14px;
    width: auto;
  }
}
</style>
