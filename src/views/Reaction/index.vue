<template>
  <div class="em-stage">
    <div ref="container" class="em-canvas"></div>

    <header class="em-head">
      <div class="em-eyebrow">EMERGENCE / REACTION-DIFFUSION · {{ backend }}</div>
      <h1>{{ t('reaction.title') }}</h1>
      <p>{{ t('reaction.desc') }}</p>
    </header>

    <section class="em-panel">
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('reaction.feed') }}</span>
          <i>{{ params.feed.toFixed(4) }}</i>
        </div>
        <el-slider v-model="params.feed" :min="0.008" :max="0.06" :step="0.0005" size="small" />
      </div>
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('reaction.kill') }}</span>
          <i>{{ params.kill.toFixed(4) }}</i>
        </div>
        <el-slider v-model="params.kill" :min="0.038" :max="0.07" :step="0.0005" size="small" />
      </div>
      <div class="em-row">
        <div class="em-row-head">
          <span>{{ t('reaction.speed') }}</span>
          <i>{{ params.speed }}x</i>
        </div>
        <el-slider v-model="params.speed" :min="1" :max="20" :step="1" size="small" />
      </div>
      <div class="em-stat">
        <span>{{ t('reaction.cells') }} {{ count }}</span>
        <span>{{ t('reaction.steps') }} {{ steps }}</span>
        <span>{{ fps }} FPS</span>
      </div>
      <el-button class="em-drop" size="small" @click="drop">{{ t('reaction.drop') }}</el-button>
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
const steps = ref(0)
const backend = ref('BOOTING')

// F 是补给速度、k 是消耗速度，两个数一动就换一个物种
const params = reactive({ feed: 0.037, kill: 0.06, speed: 8 })

const options = {
  mode: '',
  bgColor: 0x04070d,
  environment: false,
  backgroundIntensity: 0.2,
  shadowMapEnabled: false,
  camera: { fov: 50, near: 0.1, far: 300 },
  floor: { enabled: false },
  floorReflection: { enabled: false },
  ambLight: { enabled: true, color: 0x9dc0ff, intensity: 0.5 },
  hemiLight: { enabled: true, skyColor: 0xaacfff, groundColor: 0x16233a, intensity: 0.8 },
  fog: { enabled: true, color: 0x04070d, near: 26, far: 62 },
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
    autoRotateSpeed: 0.2,
  },
}

let handle = null
let alive = true

const drop = () => handle?.drop?.()

onMounted(async () => {
  const mod = await import('./useReaction.js')
  if (!alive) return
  handle = mod.createReaction({
    container: container.value,
    options,
    params,
    onFps: (v) => (fps.value = v),
    onSteps: (v) => (steps.value = v),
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

<style>
.em-panel .em-drop {
  width: 100%;
  margin: 8px 0 2px;
  background: rgba(24, 72, 104, 0.7);
  border: 1px solid rgba(110, 206, 240, 0.4);
  color: #bfe7fb;
}
</style>
