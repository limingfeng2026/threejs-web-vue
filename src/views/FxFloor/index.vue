<template>
  <div class="fx-stage">
    <div ref="container" class="fx-canvas"></div>

    <!-- 左上：说明（可折叠，默认收起，不挡场景） -->
    <section class="fx-doc" :class="{ collapsed: !docOpen }">
      <div class="doc-head">
        <div class="doc-head-text">
          <div class="doc-eyebrow">SHADER &amp; PARTICLES / 01</div>
          <h1 class="doc-title">{{ t('fxFloor.title') }}</h1>
        </div>
        <button type="button" class="doc-toggle" :title="docOpen ? t('fxFloor.collapse') : t('fxFloor.expand')" @click="docOpen = !docOpen">
          <el-icon><ArrowUpBold v-if="docOpen" /><ArrowDownBold v-else /></el-icon>
        </button>
      </div>

      <div v-show="docOpen" class="doc-body">
        <p class="doc-sub" v-html="t('fxFloor.docSub')"></p>
        <ul class="doc-points">
          <li v-for="i in 4" :key="i" v-html="t(`fxFloor.docPoint${i}`)"></li>
        </ul>
      </div>
    </section>


    <!-- 右侧：调试台（参数 / GLSL / 提示词） -->
    <section class="fx-debug">
      <div class="tab-row">
        <button
          v-for="tabItem in tabs"
          :key="tabItem.id"
          type="button"
          class="tab-btn"
          :class="{ active: tab === tabItem.id }"
          @click="tab = tabItem.id"
        >{{ tabItem.title }}</button>
      </div>

      <!-- 参数 -->
      <div v-show="tab === 'param'" class="tab-body">
        <div class="param-block">
          <button type="button" class="block-title" :class="{ open: uniOpen }" @click="uniOpen = !uniOpen">
            <span>{{ t('fxFloor.uniformTitle') }}</span>
            <el-icon><ArrowUpBold /></el-icon>
          </button>
          <div v-show="uniOpen" class="block-body">

          <div class="row">
            <div class="row-head">
              <span class="row-name">{{ t('fxFloor.speed') }} <i>×{{ speed.toFixed(1) }}</i></span>
              <code class="row-field">speed</code>
            </div>
            <el-slider v-model="speed" :min="0.2" :max="2" :step="0.1" size="small" />
          </div>
          <div class="row">
            <div class="row-head">
              <span class="row-name">{{ t('fxFloor.hexSize') }} <i>{{ scale.toFixed(1) }}</i></span>
              <code class="row-field">uScale</code>
            </div>
            <el-slider v-model="scale" :min="2" :max="8" :step="0.2" size="small" />
          </div>
          <div class="row">
            <div class="row-head">
              <span class="row-name">{{ t('fxFloor.lineWidth') }} <i>{{ lineWidth.toFixed(2) }}</i></span>
              <code class="row-field">uLineWidth</code>
            </div>
            <el-slider v-model="lineWidth" :min="0.06" :max="0.6" :step="0.02" size="small" />
          </div>
          <div class="row">
            <div class="row-head">
              <span class="row-name">{{ t('fxFloor.honeyOpacity') }} <i>{{ opacity.toFixed(2) }}</i></span>
              <code class="row-field">uOpacity</code>
            </div>
            <el-slider v-model="opacity" :min="0" :max="1" :step="0.02" size="small" />
          </div>
          <div class="row">
            <div class="row-head">
              <span class="row-name">{{ t('fxFloor.bandWidth') }} <i>{{ bandWidth.toFixed(1) }}</i></span>
              <code class="row-field">uBandWidth</code>
            </div>
            <el-slider v-model="bandWidth" :min="0.5" :max="12" :step="0.5" size="small" />
          </div>
          <div class="row row-color">
            <div class="row-head">
              <span class="row-name">{{ t('fxFloor.gridColor') }}</span>
              <code class="row-field">uColor</code>
            </div>
            <el-color-picker v-model="gridColor" size="small" :predefine="presets" />
          </div>
          <div class="row row-color">
            <div class="row-head">
              <span class="row-name">{{ t('fxFloor.bandColor') }}</span>
              <code class="row-field">uAccent</code>
            </div>
            <el-color-picker v-model="accentColor" size="small" :predefine="presets" />
          </div>
          </div>
        </div>

        <div class="param-block">
          <div class="block-title static">
            <button type="button" class="block-toggle" :class="{ open: bloomOpen }" @click="bloomOpen = !bloomOpen">
              <span>{{ t('fxFloor.bloomTitle') }}</span>
              <el-icon><ArrowUpBold /></el-icon>
            </button>
            <el-switch v-model="bloomOn" size="small" />
          </div>
          <div v-show="bloomOpen" class="block-body">
          <p class="block-hint" v-html="t('fxFloor.bloomHint')"></p>
          <div class="row" :class="{ dim: !bloomOn }">
            <div class="row-head">
              <span class="row-name">{{ t('fxFloor.strength') }} <i>{{ bloomStrength.toFixed(2) }}</i></span>
              <code class="row-field">bloom.strength</code>
            </div>
            <el-slider v-model="bloomStrength" :min="0" :max="2" :step="0.02" size="small" :disabled="!bloomOn" />
          </div>
          <div class="row" :class="{ dim: !bloomOn }">
            <div class="row-head">
              <span class="row-name">{{ t('fxFloor.radius') }} <i>{{ bloomRadius.toFixed(2) }}</i></span>
              <code class="row-field">bloom.radius</code>
            </div>
            <el-slider v-model="bloomRadius" :min="0" :max="1" :step="0.02" size="small" :disabled="!bloomOn" />
          </div>
          <div class="row" :class="{ dim: !bloomOn }">
            <div class="row-head">
              <span class="row-name">{{ t('fxFloor.threshold') }} <i>{{ bloomThreshold.toFixed(2) }}</i></span>
              <code class="row-field">bloom.threshold</code>
            </div>
            <el-slider v-model="bloomThreshold" :min="0" :max="1" :step="0.02" size="small" :disabled="!bloomOn" />
          </div>
          </div>
        </div>
      </div>

      <!-- 着色器代码 -->
      <div v-show="tab === 'glsl'" class="tab-body code-wrap">
        <div class="code-head">
          <span>{{ t('fxFloor.codeHint') }}</span>
          <button type="button" class="copy-btn" @click="copyText(codeText)">{{ copied === 'code' ? t('common.copied') : t('common.copy') }}</button>
        </div>
        <pre class="code-text">{{ codeText }}</pre>
      </div>

      <!-- AI 提示词 -->
      <div v-show="tab === 'prompt'" class="tab-body code-wrap">
        <div class="code-head">
          <span>{{ t('fxFloor.promptHint') }}</span>
          <button type="button" class="copy-btn" @click="copyText(promptText)">{{ copied === 'prompt' ? t('common.copied') : t('common.copy') }}</button>
        </div>
        <pre class="code-text">{{ promptText }}</pre>
      </div>
    </section>

    <!-- 底部：模式切换 -->
    <section class="fx-controls">
      <div class="mode-row">
        <button
          v-for="m in modes"
          :key="m.id"
          type="button"
          class="mode-btn"
          :class="{ active: mode === m.id }"
          @click="setMode(m.id)"
        >
          <span class="mode-title">{{ m.title }}</span>
          <span class="mode-en">{{ m.en }}</span>
        </button>
      </div>
      <p class="mode-tip">{{ currentMode.tip }}</p>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import * as THREE from 'three'
import SceneView from '@/components/SceneView/index.js'
import { floorFragment, floorVertex, MODES } from './shaders'
import { fxFloorPrompt } from './prompt'

const { t } = useI18n()
const container = ref(null)
// 模式名 / 说明都从语言包取，切语言时按钮和底部解释一起变
const modes = computed(() =>
  MODES.map((m) => ({
    ...m,
    title: t(`fxFloor.modes.${m.key}.title`),
    en: t(`fxFloor.modes.${m.key}.en`),
    tip: t(`fxFloor.modes.${m.key}.tip`),
  })),
)
const tabs = computed(() => [
  { id: 'param', title: t('fxFloor.tabs.param') },
  { id: 'glsl', title: t('fxFloor.tabs.glsl') },
  { id: 'prompt', title: t('fxFloor.tabs.prompt') },
])
const presets = ['#2fb8ff', '#7dffd8', '#9fe8ff', '#b58cff', '#ffd27d']

const tab = ref('param')
const mode = ref(0)
// 折叠状态：说明默认收起，参数两组默认展开
const docOpen = ref(false)
const uniOpen = ref(true)
const bloomOpen = ref(true)
const copied = ref('')
const promptText = fxFloorPrompt

// —— 可调参数（全部会实时写进 uniform / pass）
const speed = ref(1)
const scale = ref(3.6)
const lineWidth = ref(0.24)
const opacity = ref(0.8)
const bandWidth = ref(8)
// 平面与光带作用范围（不再暴露成滑杆，固定 90）
const maxR = ref(90)
const gridColor = ref('#2b6f9c')
const accentColor = ref('#7dffd8')
const bloomOn = ref(true)
const bloomStrength = ref(0.62)
const bloomRadius = ref(0.55)
const bloomThreshold = ref(0.32)

const currentMode = computed(() => modes.value.find((m) => m.id === mode.value) || modes.value[0])

let sceneView = null
let floorMat = null
let plane = null
let clockTime = 0
let copyTimer = null
let accentLocked = false

const num = (v, digits = 2) => Number(v).toFixed(digits)
const hexOf = (color) => String(color || '').replace('#', '').toUpperCase()

// 代码面板：uniform 与后期参数拼成实时代码，滑杆一动这里就变
const codeText = computed(() => {
  const u = floorMat ? floorMat.uniforms : null
  const uModeNow = u ? u.uMode.value : mode.value
  const planeSize = num(maxR.value * 2.6, 0)
  return `// ============================================================
// 地板 Shader 三连 · 可直接运行的 three.js 代码
// 右侧面板调过的参数已经写进来了，复制到任意 three.js 项目即可用
// ============================================================
import * as THREE from 'three'

const vertexShader = /* glsl */ \`
${floorVertex.trim()}
\`

const fragmentShader = /* glsl */ \`
${floorFragment.trim()}
\`

/**
 * 生成地面材质
 * 模式：0 蜂窝扫光 / 1 雷达波纹 / 2 扫描光带
 */
export function createFloorMaterial() {
  const uniforms = {
    uTime: { value: 0 },
    uMode: { value: ${num(uModeNow, 1)} },
    uColor: { value: new THREE.Color(0x${hexOf(gridColor.value)}) }, // 网格线色
    uAccent: { value: new THREE.Color(0x${hexOf(accentColor.value)}) }, // 光带高光色
    uScale: { value: ${num(scale.value, 2)} },
    uLineWidth: { value: ${num(lineWidth.value, 2)} },
    uOpacity: { value: ${num(opacity.value, 2)} }, // 蜂窝网格线透明度，不影响扫光
    uCenter: { value: new THREE.Vector2(0, 0) },
    uMaxR: { value: ${num(maxR.value, 0)} },
    uBandWidth: { value: ${num(bandWidth.value, 1)} }, // 扫光带宽度（世界单位）
  }

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
  })

  // 每帧调用：dt 是秒，speed 是动画倍率
  material.userData.tick = (dt, speed = ${num(speed.value, 2)}) => {
    uniforms.uTime.value += dt * speed
  }
  // 切模式
  material.userData.setMode = (m) => {
    uniforms.uMode.value = m
  }
  return material
}

// ---------------- 用法 ----------------
const material = createFloorMaterial()
const geometry = new THREE.PlaneGeometry(${planeSize}, ${planeSize})
geometry.rotateX(-Math.PI / 2) // 平面躺平
const floor = new THREE.Mesh(geometry, material)
floor.position.y = 0
scene.add(floor)

// 渲染循环里（delta 用 THREE.Clock 取）
// material.userData.tick(delta)

// 改 uMaxR 后记得同步重建平面，避免地面边缘不够大：
// const size = uMaxR * 2.6
// geometry.dispose(); floor.geometry = new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2)

// ---------------- 后期辉光（SceneView 的 postProcessing） ----------------
// bloom: {
//   enabled: ${bloomOn.value},
//   strength: ${num(bloomStrength.value, 2)},
//   radius: ${num(bloomRadius.value, 2)},
//   threshold: ${num(bloomThreshold.value, 2)},
// }
`
})

function applyUniforms() {
  if (!floorMat) return
  floorMat.uniforms.uScale.value = scale.value
  floorMat.uniforms.uLineWidth.value = lineWidth.value
  floorMat.uniforms.uOpacity.value = opacity.value
  floorMat.uniforms.uBandWidth.value = bandWidth.value
  floorMat.uniforms.uMaxR.value = maxR.value
  floorMat.uniforms.uColor.value.set(gridColor.value)
  floorMat.uniforms.uAccent.value.set(accentColor.value)
}

function applyBloom() {
  const pass = sceneView?.bloomPass
  if (!pass) return
  pass.enabled = bloomOn.value
  pass.strength = bloomStrength.value
  pass.radius = bloomRadius.value
  pass.threshold = bloomThreshold.value
}

function rebuildPlane() {
  if (!plane) return
  const g = new THREE.PlaneGeometry(maxR.value * 2.6, maxR.value * 2.6, 1, 1)
  g.rotateX(-Math.PI / 2)
  plane.geometry.dispose()
  plane.geometry = g
}

function setMode(id) {
  mode.value = id
  const spec = modes.value.find((m) => m.id === id) || modes.value[0]
  if (floorMat) floorMat.uniforms.uMode.value = id
  // 用户手动挑过光带色就不再被模式默认色覆盖
  if (!accentLocked) accentColor.value = `#${spec.accent.toString(16).padStart(6, '0')}`
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    copied.value = tab.value === 'glsl' ? 'code' : 'prompt'
    clearTimeout(copyTimer)
    copyTimer = setTimeout(() => (copied.value = ''), 1600)
  } catch {
    copied.value = ''
  }
}


watch([scale, lineWidth, opacity, bandWidth], applyUniforms)
watch(maxR, () => {
  applyUniforms()
  rebuildPlane()
})

watch([gridColor], applyUniforms)
watch([accentColor], () => {
  accentLocked = true
  applyUniforms()
})
watch([bloomOn, bloomStrength, bloomRadius, bloomThreshold], applyBloom)

onMounted(() => {
  sceneView = new SceneView(container.value, {
    bgColor: 0x04070e,
    environment: false,
    shadowMapEnabled: false,
    floor: { enabled: false },
    fog: { enabled: false },
    control: {
      enabled: true,
      enableDamping: true,
      dampingFactor: 0.35,
      maxDistance: 260,
      minDistance: 24,
      maxPolarAngle: Math.PI / 2 - 0.12,
      panLimit: { enabled: true, min: { x: -70, z: -70 }, max: { x: 70, z: 70 } },
    },
    postProcessing: {
      enabled: true,
      smaa: { enabled: true },
      bloom: { enabled: bloomOn.value, strength: bloomStrength.value, radius: bloomRadius.value, threshold: bloomThreshold.value },
      vignette: { enabled: true, offset: 0.9, darkness: 0.75 },
    },
  })

  const scene = sceneView.scene
  const camera = sceneView.camera
  camera.position.set(0, 72, 96)
  sceneView.controls.target.set(0, 0, 0)

  // 地板：一块透明大平面，效果全在 shader 里
  const geo = new THREE.PlaneGeometry(maxR.value * 2.6, maxR.value * 2.6, 1, 1)
  geo.rotateX(-Math.PI / 2)

  floorMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    blending: THREE.AdditiveBlending,
    uniforms: {
      ...THREE.UniformsLib.fog,
      uTime: { value: 0 },
      uMode: { value: 0 },
      uColor: { value: new THREE.Color(gridColor.value) },
      uAccent: { value: new THREE.Color(MODES[0].accent) },
      uScale: { value: scale.value },
      uLineWidth: { value: lineWidth.value },
      uOpacity: { value: opacity.value },
      uCenter: { value: new THREE.Vector2(0, 0) },
      uMaxR: { value: maxR.value },
    uBandWidth: { value: bandWidth.value },
    },
    vertexShader: floorVertex,
    fragmentShader: floorFragment,
  })

  plane = new THREE.Mesh(geo, floorMat)
  plane.name = 'fx-floor'
  plane.frustumCulled = false
  scene.add(plane)

  setMode(0)

  sceneView.animateCallback = (delta) => {
    clockTime += delta * speed.value
    floorMat.uniforms.uTime.value = clockTime
  }

  sceneView.start()
})

onUnmounted(() => {
  clearTimeout(copyTimer)
  if (sceneView) {
    sceneView.clear()
    sceneView = null
  }
  floorMat = null
  plane = null
})
</script>

<style lang="scss" scoped>
.fx-stage {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #04070e;
  color: #dcecff;
  font-family: inherit;
}

.fx-canvas {
  position: absolute;
  inset: 0;
}

/* 说明面板（可折叠） */
.fx-doc {
  position: absolute;
  top: 28px;
  left: 32px;
  width: 360px;
  max-width: calc(100% - 64px);
  padding: 14px 16px 0;
  border-radius: 14px;
  background: linear-gradient(160deg, rgba(11, 22, 40, 0.86), rgba(6, 12, 22, 0.72));
  border: 1px solid rgba(47, 184, 255, 0.24);
  box-shadow: 0 18px 48px rgba(0, 4, 12, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.02) inset;
  backdrop-filter: blur(10px);

  &.collapsed {
    padding-bottom: 14px;
  }
}

.doc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.doc-head-text {
  min-width: 0;
}

.doc-toggle {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  border: 1px solid rgba(47, 184, 255, 0.26);
  background: rgba(47, 184, 255, 0.08);
  color: #9fe0ff;
  cursor: pointer;
  transition: 0.2s ease;

  &:hover {
    border-color: rgba(47, 184, 255, 0.62);
    background: rgba(47, 184, 255, 0.18);
    color: #fff;
  }
}

.doc-body {
  max-height: calc(100vh - 210px);
  overflow: auto;
  padding-bottom: 16px;
}

.doc-eyebrow {
  font-size: 11px;
  letter-spacing: 2px;
  color: rgba(143, 220, 255, 0.72);
}

.doc-title {
  margin: 6px 0 0;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.5px;
  background: linear-gradient(100deg, #a9f0ff, #4fb8ff 55%, #b58cff);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.doc-sub {
  margin: 12px 0 0;
  font-size: 13px;
  line-height: 1.75;
  color: rgba(196, 216, 240, 0.82);
}

.doc-points {
  margin: 14px 0 0;
  padding: 0;
  list-style: none;

  li {
    position: relative;
    margin-top: 8px;
    padding-left: 14px;
    font-size: 12.5px;
    line-height: 1.7;
    color: rgba(178, 200, 228, 0.78);

    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 9px;
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: #2fb8ff;
      box-shadow: 0 0 8px rgba(47, 184, 255, 0.7);
    }
  }

  b {
    color: #d6ecff;
    font-weight: 600;
  }

  code {
    padding: 1px 5px;
    border-radius: 4px;
    background: rgba(47, 184, 255, 0.12);
    color: #96e2ff;
    font-size: 11.5px;
  }
}


/* 右侧调试台 */
.fx-debug {
  position: absolute;
  top: 28px;
  right: 32px;
  bottom: 26px;
  width: 400px;
  max-width: calc(100% - 64px);
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  border: 1px solid rgba(47, 184, 255, 0.22);
  background: linear-gradient(180deg, rgba(10, 20, 36, 0.92), rgba(6, 12, 22, 0.82));
  box-shadow: 0 18px 48px rgba(0, 4, 12, 0.55);
  backdrop-filter: blur(10px);
  overflow: hidden;
}

.tab-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  border-bottom: 1px solid rgba(47, 184, 255, 0.16);
}

.tab-btn {
  padding: 11px 6px;
  border: 0;
  background: transparent;
  color: rgba(190, 212, 240, 0.66);
  font-size: 12.5px;
  cursor: pointer;
  transition: 0.18s ease;

  &:hover {
    color: #cfe9ff;
    background: rgba(47, 184, 255, 0.08);
  }

  &.active {
    color: #fff;
    background: rgba(47, 184, 255, 0.14);
    box-shadow: inset 0 -2px 0 #2fb8ff;
  }
}

.tab-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 14px 16px 18px;
}

.param-block {
  padding-bottom: 14px;
  margin-bottom: 12px;
  border-bottom: 1px dashed rgba(47, 184, 255, 0.16);

  &:last-child {
    border-bottom: 0;
    margin-bottom: 0;
  }
}

.block-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  margin-bottom: 10px;
  padding: 0;
  border: 0;
  background: transparent;
  font-size: 12.5px;
  font-weight: 600;
  color: #d6ecff;
  letter-spacing: 0.4px;
  text-align: left;
  cursor: pointer;

  &.static {
    cursor: default;
  }

  .el-icon {
    flex: 0 0 auto;
    color: rgba(150, 226, 255, 0.7);
    transition: transform 0.22s ease;
    transform: rotate(180deg);
  }

  &.open .el-icon {
    transform: rotate(0deg);
  }
}

.block-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  cursor: pointer;

  .el-icon {
    color: rgba(150, 226, 255, 0.7);
    transition: transform 0.22s ease;
    transform: rotate(180deg);
  }

  &.open .el-icon {
    transform: rotate(0deg);
  }
}

.block-body {
  padding-top: 2px;
}

.block-hint {
  margin: 0 0 10px;
  font-size: 11.5px;
  line-height: 1.6;
  color: rgba(160, 184, 214, 0.72);

  code {
    color: #96e2ff;
  }
}

.row {
  margin-bottom: 10px;

  &.dim {
    opacity: 0.45;
  }

  :deep(.el-slider) {
    margin-top: 4px;
  }

  :deep(.el-slider__runway) {
    background: rgba(47, 184, 255, 0.16);
  }
}

.row-color {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.row label {
  display: block;
  font-size: 12px;
  color: rgba(178, 200, 228, 0.85);
  font-variant-numeric: tabular-nums;
}

/* 每个参数行：中文名 + 数值 + uniform 字段名 */
.row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.row-name {
  font-size: 12px;
  color: rgba(178, 200, 228, 0.88);

  i {
    margin-left: 2px;
    font-style: normal;
    color: #96e2ff;
    font-variant-numeric: tabular-nums;
  }
}

.row-field {
  flex: 0 0 auto;
  padding: 1px 6px;
  border-radius: 5px;
  border: 1px solid rgba(47, 184, 255, 0.18);
  background: rgba(47, 184, 255, 0.1);
  color: rgba(150, 226, 255, 0.9);
  font-size: 10.5px;
  font-family: 'JetBrains Mono', 'Cascadia Code', Consolas, monospace;
}

.code-wrap {
  display: flex;
  flex-direction: column;
  padding: 0;
}

.code-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  border-bottom: 1px solid rgba(47, 184, 255, 0.14);
  font-size: 11.5px;
  color: rgba(150, 226, 255, 0.78);
  flex: 0 0 auto;
}

.copy-btn {
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px solid rgba(47, 184, 255, 0.35);
  background: rgba(47, 184, 255, 0.12);
  color: #cfe9ff;
  font-size: 12px;
  cursor: pointer;

  &:hover {
    background: rgba(47, 184, 255, 0.22);
  }
}

.code-text {
  flex: 1;
  min-height: 0;
  margin: 0;
  padding: 12px 14px 16px;
  overflow: auto;
  font-size: 11.5px;
  line-height: 1.72;
  color: rgba(190, 212, 240, 0.86);
  white-space: pre-wrap;
  word-break: break-word;
  font-family: 'JetBrains Mono', 'Cascadia Code', Consolas, monospace;
}

/* 模式 + 提示 */
.fx-controls {
  position: absolute;
  left: 50%;
  bottom: 26px;
  transform: translateX(-50%);
  width: 560px;
  max-width: calc(100% - 520px);
  padding: 14px 16px 12px;
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(10, 20, 36, 0.9), rgba(6, 12, 22, 0.78));
  border: 1px solid rgba(47, 184, 255, 0.22);
  box-shadow: 0 16px 40px rgba(0, 4, 12, 0.5);
  backdrop-filter: blur(10px);
}

.mode-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.mode-btn {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(47, 184, 255, 0.18);
  background: rgba(47, 184, 255, 0.05);
  color: rgba(206, 226, 248, 0.8);
  cursor: pointer;
  transition: 0.2s ease;

  &:hover {
    border-color: rgba(47, 184, 255, 0.42);
    color: #eaf6ff;
  }

  &.active {
    border-color: rgba(47, 184, 255, 0.7);
    background: rgba(47, 184, 255, 0.16);
    color: #fff;
    box-shadow: 0 0 18px rgba(47, 184, 255, 0.22) inset;
  }
}

.mode-title {
  font-size: 13.5px;
  font-weight: 600;
}

.mode-en {
  font-size: 10.5px;
  letter-spacing: 1.2px;
  opacity: 0.6;
}

.mode-tip {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: rgba(160, 184, 214, 0.72);
}

@media (max-width: 1500px) {
  .fx-controls {
    left: 32px;
    transform: none;
    max-width: calc(100% - 460px);
  }
}

@media (max-width: 1100px) {
  .fx-doc {
    width: 340px;
  }

  .fx-debug {
    width: 330px;
  }
}

@media (max-width: 900px) {
  .fx-doc {
    top: 16px;
    left: 16px;
    width: calc(100% - 96px);
    padding: 16px 16px 14px;
  }

  .doc-title {
    font-size: 22px;
  }


  .fx-controls {
    left: 16px;
    right: 16px;
    bottom: 14px;
    width: auto;
    max-width: none;
    transform: none;
  }

  .fx-debug {
    top: auto;
    left: 16px;
    right: 16px;
    bottom: 190px;
    width: auto;
    max-width: none;
    max-height: 46vh;
  }
}
</style>















