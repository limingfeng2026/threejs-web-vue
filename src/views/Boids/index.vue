<template>
  <div class="boids-stage">
    <div ref="container" class="boids-canvas"></div>

    <header class="boids-head">
      <div class="eyebrow">EMERGENCE / BOID FLOCK · {{ backend }}</div>
      <h1>{{ t('boids.title') }}</h1>
      <p>{{ t('boids.desc') }}</p>
    </header>

    <section class="boids-panel">
      <div class="row">
        <div class="row-head">
          <span>{{ t('boids.alignment') }}</span>
          <i>{{ params.alignment.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.alignment" :min="0" :max="4" :step="0.05" size="small" />
      </div>
      <div class="row">
        <div class="row-head">
          <span>{{ t('boids.cohesion') }}</span>
          <i>{{ params.cohesion.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.cohesion" :min="0" :max="2" :step="0.05" size="small" />
      </div>
      <div class="row">
        <div class="row-head">
          <span>{{ t('boids.separation') }}</span>
          <i>{{ params.separation.toFixed(2) }}</i>
        </div>
        <el-slider v-model="params.separation" :min="0" :max="3" :step="0.05" size="small" />
      </div>
      <div class="row">
        <div class="row-head">
          <span>{{ t('boids.radius') }}</span>
          <i>{{ params.perception.toFixed(1) }}</i>
        </div>
        <el-slider v-model="params.perception" :min="0.6" :max="3" :step="0.1" size="small" />
      </div>
      <div class="row">
        <div class="row-head">
          <span>{{ t('boids.speed') }}</span>
          <i>{{ speed.toFixed(2) }}×</i>
        </div>
        <el-slider v-model="speed" :min="0.2" :max="2" :step="0.05" size="small" />
      </div>
      <div class="row">
        <div class="row-head">
          <span>{{ t('boids.size') }}</span>
          <i>{{ size.toFixed(3) }}</i>
        </div>
        <el-slider v-model="size" :min="0.04" :max="0.2" :step="0.005" size="small" />
      </div>
      <div class="stat">
        <span>{{ t('boids.count') }} {{ count }}</span>
        <span>{{ fps }} FPS</span>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

// 有 WebGPU 走 TSL 计算着色器版，否则回落到 GPUComputationRenderer 版
const { t } = useI18n()

const container = ref(null)
const count = ref(0)
const fps = ref(0)
const backend = ref('BOOTING')

const speed = ref(1)
const size = ref(0.085)
const params = reactive({
  alignment: 2.6,
  cohesion: 0.18,
  separation: 1.0,
  perception: 1.5,
})

// 两条渲染后端共用的场景配置（renderer 由实现模块自己声明）
const options = {
  mode: '',
  bgColor: 0x05080f,
  environment: false,
  backgroundIntensity: 0.2,
  shadowMapEnabled: false,
  camera: { fov: 55, near: 0.1, far: 400 },
  floor: { enabled: false },
  floorReflection: { enabled: false },
  ambLight: { enabled: true, color: 0x9dc0ff, intensity: 0.32 },
  hemiLight: { enabled: true, skyColor: 0xaacfff, groundColor: 0x1a2b47, intensity: 1.1 },
  // 实体球需要方向光才有明暗过渡，纯环境光会糊成一片剪影
  dirLight: {
    enabled: true,
    color: 0xffffff,
    intensity: 3.2,
    position: { x: 22, y: 34, z: 18 },
    castShadow: false,
  },
  fog: { enabled: true, color: 0x05080f, near: 26, far: 60 },
  control: {
    enabled: true,
    type: 'orbit',
    enableDamping: true,
    dampingFactor: 0.08,
    minDistance: 12,
    maxDistance: 70,
    autoRotate: true,
    autoRotateSpeed: 0.35,
  },
}

let handle = null
let alive = true

onMounted(async () => {
  const useWebGPU = !!navigator.gpu
  const mod = useWebGPU
    ? await import('./useBoidsWebGPU.js')
    : await import('./useBoidsWebGL.js')
  if (!alive) return

  const create = useWebGPU ? mod.createBoidsWebGPU : mod.createBoidsGL
  handle = await create({
    container: container.value,
    options,
    params,
    onFps: (v) => (fps.value = v),
  })
  if (!alive) {
    handle.dispose?.()
    return
  }
  count.value = handle.count
  backend.value = handle.backend
  handle.setSpeed?.(speed.value)
  handle.setSize?.(size.value)
})

watch(speed, (v) => handle?.setSpeed?.(v))
watch(size, (v) => handle?.setSize?.(v))

onBeforeUnmount(() => {
  alive = false
  handle?.dispose?.()
  handle = null
})
</script>

<style scoped>
.boids-stage {
  position: relative;
  width: 100%;
  height: 100vh;
  overflow: hidden;
  background: #05080f;
}
.boids-canvas {
  position: absolute;
  inset: 0;
}
.boids-head {
  position: absolute;
  top: 22px;
  left: 26px;
  max-width: 380px;
  color: #dbeaf7;
  pointer-events: none;
}
.boids-head .eyebrow {
  font-size: 10.5px;
  letter-spacing: 2px;
  color: rgba(120, 214, 255, 0.7);
  margin-bottom: 8px;
}
.boids-head h1 {
  margin: 0 0 8px;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: 0.5px;
}
.boids-head p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.7;
  color: rgba(207, 226, 242, 0.72);
}
.boids-panel {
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
.boids-panel .row + .row {
  margin-top: 6px;
}
.boids-panel .row-head {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: rgba(206, 228, 245, 0.82);
}
.boids-panel .row-head i {
  font-style: normal;
  color: #6fd3ff;
}
.boids-panel .stat {
  display: flex;
  justify-content: space-between;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(96, 172, 224, 0.18);
  font-size: 11.5px;
  color: rgba(163, 197, 222, 0.66);
}
@media (max-width: 720px) {
  .boids-head {
    max-width: 62vw;
    left: 16px;
    top: 16px;
  }
  .boids-panel {
    left: 12px;
    right: 12px;
    bottom: 14px;
    width: auto;
  }
}
</style>
