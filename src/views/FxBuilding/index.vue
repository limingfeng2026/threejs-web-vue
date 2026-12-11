<template>
  <div class="fb-stage">
    <div ref="container" class="fb-canvas"></div>

    <!-- 左上：说明（可折叠，默认收起） -->
    <section class="fb-doc" :class="{ collapsed: !docOpen }">
      <div class="doc-head">
        <div class="doc-head-text">
          <div class="doc-eyebrow">SHADER &amp; PARTICLES / 02</div>
          <h1 class="doc-title">{{ t('fxBuilding.title') }}</h1>
        </div>
        <button type="button" class="doc-toggle" :title="docOpen ? t('common.collapse') : t('common.expand')" @click="docOpen = !docOpen">
          <el-icon><ArrowUpBold v-if="docOpen" /><ArrowDownBold v-else /></el-icon>
        </button>
      </div>

      <div v-show="docOpen" class="doc-body">
        <p class="doc-sub" v-html="t('fxBuilding.docSub')"></p>
        <ul class="doc-points">
          <li v-for="i in 4" :key="i" v-html="t(`fxBuilding.docPoint${i}`)"></li>
        </ul>
      </div>
    </section>

    <!-- 右侧：调试台 -->
    <section class="fb-debug">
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
        <!-- 渐变与形体 -->
        <div class="param-block">
          <button type="button" class="block-title" :class="{ open: uniOpen }" @click="uniOpen = !uniOpen">
            <span>{{ t('fxBuilding.gradTitle') }}</span>
            <el-icon><ArrowUpBold /></el-icon>
          </button>
          <div v-show="uniOpen" class="block-body">
            <div class="row">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.gradPow') }} <i>{{ gradPow.toFixed(2) }}</i></span>
                <code class="row-field">uGradPow</code>
              </div>
              <el-slider v-model="gradPow" :min="0.6" :max="3" :step="0.05" size="small" />
            </div>
            <div class="row">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.topEdge') }} <i>{{ topEdge.toFixed(2) }}</i></span>
                <code class="row-field">uTopEdge</code>
              </div>
              <el-slider v-model="topEdge" :min="0" :max="1" :step="0.02" size="small" />
            </div>
            <div class="row">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.heightScale') }} <i>{{ heightScale.toFixed(2) }}</i></span>
                <code class="row-field">mesh.scale.y</code>
              </div>
              <el-slider v-model="heightScale" :min="0.5" :max="1.6" :step="0.05" size="small" />
            </div>
            <div class="row row-color">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.bottomColor') }}</span>
                <code class="row-field">uBottom</code>
              </div>
              <el-color-picker v-model="bottomColor" size="small" :predefine="presets" />
            </div>
            <div class="row row-color">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.topColor') }}</span>
                <code class="row-field">uTop</code>
              </div>
              <el-color-picker v-model="topColor" size="small" :predefine="presets" />
            </div>
          </div>
        </div>

        <!-- 一次性波前揭示 -->
        <div class="param-block">
          <div class="block-title static">
            <button type="button" class="block-toggle" :class="{ open: waveOpen }" @click="waveOpen = !waveOpen">
              <span>{{ t('fxBuilding.waveTitle') }}</span>
              <el-icon><ArrowUpBold /></el-icon>
            </button>
            <button type="button" class="mini-btn" @click="replayReveal">{{ t('fxBuilding.replay') }}</button>
          </div>
          <div v-show="waveOpen" class="block-body">
            <p class="block-hint">{{ t('fxBuilding.waveHint') }}</p>
            <div class="row">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.revealDur') }} <i>{{ revealDur.toFixed(1) }}s</i></span>
                <code class="row-field">uReveal</code>
              </div>
              <el-slider v-model="revealDur" :min="1" :max="6" :step="0.1" size="small" />
            </div>
            <div class="row">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.waveBand') }} <i>{{ band.toFixed(0) }}</i></span>
                <code class="row-field">uWaveB</code>
              </div>
              <el-slider v-model="band" :min="2" :max="30" :step="1" size="small" />
            </div>
            <div class="row">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.waveGlow') }} <i>{{ glow.toFixed(2) }}</i></span>
                <code class="row-field">uWaveGlow</code>
              </div>
              <el-slider v-model="glow" :min="0" :max="2" :step="0.05" size="small" />
            </div>
            <div class="row row-color">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.waveColor') }}</span>
                <code class="row-field">uWaveColor</code>
              </div>
              <el-color-picker v-model="waveColor" size="small" :predefine="presets" />
            </div>
          </div>
        </div>

        <!-- 扫光 + 上升流光 -->
        <div class="param-block">
          <div class="block-title static">
            <button type="button" class="block-toggle" :class="{ open: sweepOpen }" @click="sweepOpen = !sweepOpen">
              <span>{{ t('fxBuilding.sweepTitle') }}</span>
              <el-icon><ArrowUpBold /></el-icon>
            </button>
            <el-switch v-model="motionOn" size="small" />
          </div>
          <div v-show="sweepOpen" class="block-body">
            <div class="row" :class="{ dim: !motionOn }">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.sweepSpeed') }} <i>{{ sweepSpeed.toFixed(2) }}</i></span>
                <code class="row-field">tick · sweep</code>
              </div>
              <el-slider v-model="sweepSpeed" :min="0.02" :max="0.4" :step="0.01" size="small" :disabled="!motionOn" />
            </div>
            <div class="row" :class="{ dim: !motionOn }">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.sweepWidth') }} <i>{{ sweepW.toFixed(0) }}</i></span>
                <code class="row-field">uSweepW</code>
              </div>
              <el-slider v-model="sweepW" :min="2" :max="30" :step="1" size="small" :disabled="!motionOn" />
            </div>
            <div class="row" :class="{ dim: !motionOn }">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.sweepIntensity') }} <i>{{ sweepInt.toFixed(2) }}</i></span>
                <code class="row-field">uSweepInt</code>
              </div>
              <el-slider v-model="sweepInt" :min="0" :max="2" :step="0.05" size="small" :disabled="!motionOn" />
            </div>
            <div class="row row-color" :class="{ dim: !motionOn }">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.sweepColor') }}</span>
                <code class="row-field">uSweepColor</code>
              </div>
              <el-color-picker v-model="sweepColor" size="small" :predefine="presets" />
            </div>
            <div class="row" :class="{ dim: !motionOn }">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.riseSpeed') }} <i>{{ riseSpeed.toFixed(2) }}</i></span>
                <code class="row-field">tick · rise</code>
              </div>
              <el-slider v-model="riseSpeed" :min="0.05" :max="1" :step="0.01" size="small" :disabled="!motionOn" />
            </div>
            <div class="row" :class="{ dim: !motionOn }">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.riseWidth') }} <i>{{ riseWidth.toFixed(0) }}</i></span>
                <code class="row-field">uRiseWidth</code>
              </div>
              <el-slider v-model="riseWidth" :min="5" :max="40" :step="1" size="small" :disabled="!motionOn" />
            </div>
            <div class="row" :class="{ dim: !motionOn }">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.riseIntensity') }} <i>{{ riseInt.toFixed(2) }}</i></span>
                <code class="row-field">uRiseInt</code>
              </div>
              <el-slider v-model="riseInt" :min="0" :max="2" :step="0.05" size="small" :disabled="!motionOn" />
            </div>
            <div class="row row-color" :class="{ dim: !motionOn }">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.riseColor') }}</span>
                <code class="row-field">uRiseColor</code>
              </div>
              <el-color-picker v-model="riseColor" size="small" :predefine="presets" />
            </div>
          </div>
        </div>

        <!-- 后期 -->
        <div class="param-block">
          <div class="block-title static">
            <button type="button" class="block-toggle" :class="{ open: bloomOpen }" @click="bloomOpen = !bloomOpen">
              <span>{{ t('fxBuilding.bloomTitle') }}</span>
              <el-icon><ArrowUpBold /></el-icon>
            </button>
            <el-switch v-model="bloomOn" size="small" />
          </div>
          <div v-show="bloomOpen" class="block-body">
            <p class="block-hint" v-html="t('fxBuilding.bloomHint')"></p>
            <div class="row" :class="{ dim: !bloomOn }">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.strength') }} <i>{{ bloomStrength.toFixed(2) }}</i></span>
                <code class="row-field">bloom.strength</code>
              </div>
              <el-slider v-model="bloomStrength" :min="0" :max="2" :step="0.02" size="small" :disabled="!bloomOn" />
            </div>
            <div class="row" :class="{ dim: !bloomOn }">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.radius') }} <i>{{ bloomRadius.toFixed(2) }}</i></span>
                <code class="row-field">bloom.radius</code>
              </div>
              <el-slider v-model="bloomRadius" :min="0" :max="1" :step="0.02" size="small" :disabled="!bloomOn" />
            </div>
            <div class="row" :class="{ dim: !bloomOn }">
              <div class="row-head">
                <span class="row-name">{{ t('fxBuilding.threshold') }} <i>{{ bloomThreshold.toFixed(2) }}</i></span>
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
          <span>{{ t('fxBuilding.codeHint') }}</span>
          <button type="button" class="copy-btn" @click="copyText(codeText)">{{ copied === 'code' ? t('common.copied') : t('common.copy') }}</button>
        </div>
        <pre class="code-text">{{ codeText }}</pre>
      </div>

      <!-- AI 提示词 -->
      <div v-show="tab === 'prompt'" class="tab-body code-wrap">
        <div class="code-head">
          <span>{{ t('fxBuilding.promptHint') }}</span>
          <button type="button" class="copy-btn" @click="copyText(promptText)">{{ copied === 'prompt' ? t('common.copied') : t('common.copy') }}</button>
        </div>
        <pre class="code-text">{{ promptText }}</pre>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import * as THREE from 'three'
import SceneView from '@/components/SceneView/index.js'
import { buildingFragment, buildingVertex } from './shaders'
import { fxBuildingPrompt } from './prompt'

const { t } = useI18n()
const container = ref(null)
const tabs = computed(() => [
  { id: 'param', title: t('fxBuilding.tabs.param') },
  { id: 'glsl', title: t('fxBuilding.tabs.glsl') },
  { id: 'prompt', title: t('fxBuilding.tabs.prompt') },
])
const presets = ['#2fb8ff', '#7dffd8', '#9fe8ff', '#b58cff', '#ffd27d']

const tab = ref('param')
const docOpen = ref(false)
const uniOpen = ref(true)
const waveOpen = ref(true)
const sweepOpen = ref(true)
const bloomOpen = ref(true)
const copied = ref('')
const promptText = fxBuildingPrompt

// —— 渐变与形体
const gradPow = ref(1.8)
const topEdge = ref(0.25)
const heightScale = ref(1)
const bottomColor = ref('#06141f')
const topColor = ref('#025f8f')

// —— 一次性揭示
const revealDur = ref(2.8)
const band = ref(10)
const glow = ref(0.8)
const waveColor = ref('#7dffd8')

// —— 常驻动效
const motionOn = ref(true)
const sweepSpeed = ref(0.16)
const sweepW = ref(12)
const sweepInt = ref(0.85)
const sweepColor = ref('#9fe8ff')
const riseSpeed = ref(0.25)
const riseWidth = ref(16)
const riseInt = ref(0.9)
const riseColor = ref('#7dffd8')

// —— 后期
const bloomOn = ref(true)
const bloomStrength = ref(0.2)
const bloomRadius = ref(0.45)
const bloomThreshold = ref(0.7)

// 揭示最大半径（城市半对角 ~113，留些余量）
const waveMax = 145

const num = (v, digits = 2) => Number(v).toFixed(digits)
const hexOf = (color) => String(color || '').replace('#', '').toUpperCase()

const codeText = computed(() => `// ============================================================
// 楼体渐变 · 一次性波前 → 扫光 + 上升流光 · 可直接运行的 three.js 代码
// 右侧面板调过的参数已经写进来了，复制到任意 three.js 项目即可用
// ============================================================
import * as THREE from 'three'

const vertexShader = /* glsl */ \`
${buildingVertex.trim()}
\`

const fragmentShader = /* glsl */ \`
${buildingFragment.trim()}
\`

/**
 * 生成楼群几何：横平竖直的街区，每栋楼是一个没有底面的盒子。
 * 合并成一个 BufferGeometry，额外写 aBuildH（自身高度）和 aTint（明暗随机）。
 */
export function createCityGeometry(seed = 20261203) {
  let s = seed >>> 0
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  const positions = []
  const heights = []
  const tints = []
  const normals = []
  const quad = (a, b, c, d, h, tint, n) => {
    positions.push(...a, ...b, ...c, ...a, ...c, ...d)
    for (let k = 0; k < 6; k++) {
      heights.push(h)
      tints.push(tint)
      normals.push(...n)
    }
  }

  const GRID = 11      // 11 × 11 个街区
  const SPACING = 16   // 街区中心间距
  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      if (rand() < 0.12) continue // 留几块空地当广场
      const cx = (i - (GRID - 1) / 2) * SPACING
      const cz = (j - (GRID - 1) / 2) * SPACING
      const w = SPACING * (0.55 + rand() * 0.16)
      const d = SPACING * (0.55 + rand() * 0.16)
      const core = Math.max(0, 1 - Math.hypot(cx, cz) / 78)
      let h = 8 + rand() * 20 + core * core * 46
      if (rand() > 0.93) h *= 1.55 // 偶尔冒几栋塔楼
      const tint = rand()
      const x0 = cx - w / 2, x1 = cx + w / 2
      const z0 = cz - d / 2, z1 = cz + d / 2
      // 顶面
      quad([x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1], h, tint, [0, 1, 0])
      // 四个侧面（不封底）
      quad([x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1], h, tint, [0, 0, 1])
      quad([x1, 0, z0], [x0, 0, z0], [x0, h, z0], [x1, h, z0], h, tint, [0, 0, -1])
      quad([x1, 0, z1], [x1, 0, z0], [x1, h, z0], [x1, h, z1], h, tint, [1, 0, 0])
      quad([x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0], h, tint, [-1, 0, 0])
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('aBuildH', new THREE.Float32BufferAttribute(heights, 1))
  geo.setAttribute('aTint', new THREE.Float32BufferAttribute(tints, 1))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  return geo
}

export function createBuildingMaterial() {
  const uniforms = {
    uBottom: { value: new THREE.Color(0x${hexOf(bottomColor.value)}) },
    uTop: { value: new THREE.Color(0x${hexOf(topColor.value)}) },
    uWaveColor: { value: new THREE.Color(0x${hexOf(waveColor.value)}) },
    uSweepColor: { value: new THREE.Color(0x${hexOf(sweepColor.value)}) },
    uRiseColor: { value: new THREE.Color(0x${hexOf(riseColor.value)}) },
    uGradPow: { value: ${num(gradPow.value, 2)} },
    uTopEdge: { value: ${num(topEdge.value, 2)} },
    uWaveOn: { value: 1 },
    uReveal: { value: 0 },
    uWaveMax: { value: ${waveMax} },
    uWaveB: { value: ${num(band.value, 0)} },
    uWaveGlow: { value: ${num(glow.value, 2)} },
    uWaveC: { value: new THREE.Vector2(0, 0) },
    uSweepOn: { value: 0 },
    uSweepR: { value: 0 },
    uSweepW: { value: ${num(sweepW.value, 0)} },
    uSweepInt: { value: ${num(sweepInt.value, 2)} },
    uRiseOn: { value: 0 },
    uRiseT: { value: 0 },
    uRiseWidth: { value: ${num(riseWidth.value, 0)} },
    uRiseInt: { value: ${num(riseInt.value, 2)} },
  }

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: true,
    fog: true,
  })

  // 进场：只播一次揭示，播完自动接常驻动效
  let reveal = 0
  let sweep = 0
  let rise = 0
  let done = false
  const DURATION = ${num(revealDur.value, 1)}

  material.userData.tick = (dt) => {
    if (!done) {
      reveal = Math.max(0, Math.min(1, reveal + dt / DURATION))
      uniforms.uReveal.value = reveal
      if (reveal >= 1) {
        done = true
        uniforms.uWaveOn.value = 0
        uniforms.uSweepOn.value = 1
        uniforms.uRiseOn.value = 1
      }
      return
    }
    // 扫光：半径从 0 推到 uWaveMax 后重来
    sweep = (sweep + dt * ${num(sweepSpeed.value, 2)}) % 1
    uniforms.uSweepR.value = sweep * ${waveMax}
    // 上升流光：相位 0→1 循环
    rise = (rise + dt * ${num(riseSpeed.value, 2)}) % 1
    uniforms.uRiseT.value = rise
  }

  // 想再看一次揭楼就调它
  material.userData.replay = () => {
    reveal = 0
    sweep = 0
    rise = 0
    done = false
    uniforms.uReveal.value = 0
    uniforms.uWaveOn.value = 1
    uniforms.uSweepOn.value = 0
    uniforms.uRiseOn.value = 0
  }
  return material
}

// ---------------- 用法 ----------------
const material = createBuildingMaterial()
const city = new THREE.Mesh(createCityGeometry(), material)
city.scale.y = ${num(heightScale.value, 2)} // 楼高倍率（渐变按自身高度算，不受影响）
scene.add(city)

// 渲染循环里（delta 用 THREE.Clock 取）
// material.userData.tick(delta)

// 地面随便给一块深色平面垫底，效果全靠楼体 shader：
// const ground = new THREE.Mesh(new THREE.PlaneGeometry(460, 460).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x060a12 }))

// ---------------- 后期辉光（SceneView 的 postProcessing） ----------------
// bloom: { enabled: ${bloomOn.value}, strength: ${num(bloomStrength.value, 2)}, radius: ${num(bloomRadius.value, 2)}, threshold: ${num(bloomThreshold.value, 2)} }
`)

// —— 楼群几何：合并成一个 mesh，只带 aBuildH / aTint
function createCityGeometry(seed = 20261203) {
  let s = seed >>> 0
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  const positions = []
  const heights = []
  const tints = []
  const normals = []
  const quad = (a, b, c, d, h, tint, n) => {
    positions.push(...a, ...b, ...c, ...a, ...c, ...d)
    for (let k = 0; k < 6; k++) {
      heights.push(h)
      tints.push(tint)
      normals.push(...n)
    }
  }

  const GRID = 11
  const SPACING = 16
  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      if (rand() < 0.12) continue
      const cx = (i - (GRID - 1) / 2) * SPACING
      const cz = (j - (GRID - 1) / 2) * SPACING
      const w = SPACING * (0.55 + rand() * 0.16)
      const d = SPACING * (0.55 + rand() * 0.16)
      const core = Math.max(0, 1 - Math.hypot(cx, cz) / 78)
      let h = 8 + rand() * 20 + core * core * 46
      if (rand() > 0.93) h *= 1.55
      const tint = rand()
      const x0 = cx - w / 2, x1 = cx + w / 2
      const z0 = cz - d / 2, z1 = cz + d / 2
      quad([x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1], h, tint, [0, 1, 0])
      quad([x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1], h, tint, [0, 0, 1])
      quad([x1, 0, z0], [x0, 0, z0], [x0, h, z0], [x1, h, z0], h, tint, [0, 0, -1])
      quad([x1, 0, z1], [x1, 0, z0], [x1, h, z0], [x1, h, z1], h, tint, [1, 0, 0])
      quad([x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0], h, tint, [-1, 0, 0])
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('aBuildH', new THREE.Float32BufferAttribute(heights, 1))
  geo.setAttribute('aTint', new THREE.Float32BufferAttribute(tints, 1))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  return geo
}

let sceneView = null
let buildingMat = null
let city = null
let copyTimer = null

// 揭示进度：只往前走一次
const reveal = ref(0)
const revealDone = ref(false)
let sweepPhase = 0
let riseT = 0

function applyUniforms() {
  if (!buildingMat) return
  const u = buildingMat.uniforms
  u.uGradPow.value = gradPow.value
  u.uTopEdge.value = topEdge.value
  u.uWaveB.value = band.value
  u.uWaveGlow.value = glow.value
  u.uSweepW.value = sweepW.value
  u.uSweepInt.value = sweepInt.value
  u.uRiseWidth.value = riseWidth.value
  u.uRiseInt.value = riseInt.value
  u.uBottom.value.set(bottomColor.value)
  u.uTop.value.set(topColor.value)
  u.uWaveColor.value.set(waveColor.value)
  u.uSweepColor.value.set(sweepColor.value)
  u.uRiseColor.value.set(riseColor.value)
  if (city) city.scale.y = heightScale.value
  // 动效总开关：揭示播完之后才允许打开
  if (revealDone.value) {
    u.uSweepOn.value = motionOn.value ? 1 : 0
    u.uRiseOn.value = motionOn.value ? 1 : 0
  }
}

function applyBloom() {
  const pass = sceneView?.bloomPass
  if (!pass) return
  pass.enabled = bloomOn.value
  pass.strength = bloomStrength.value
  pass.radius = bloomRadius.value
  pass.threshold = bloomThreshold.value
}

// 重播一次揭楼（只把进度推回 0，不动参数）
function replayReveal() {
  reveal.value = 0
  revealDone.value = false
  sweepPhase = 0
  riseT = 0
  if (!buildingMat) return
  const u = buildingMat.uniforms
  u.uReveal.value = 0
  u.uWaveOn.value = 1
  u.uSweepOn.value = 0
  u.uRiseOn.value = 0
  u.uSweepR.value = 0
  u.uRiseT.value = 0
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

watch([gradPow, topEdge, band, glow, sweepW, sweepInt, riseWidth, riseInt], applyUniforms)
watch(heightScale, applyUniforms)
watch([bottomColor, topColor, waveColor, sweepColor, riseColor], applyUniforms)
watch(motionOn, applyUniforms)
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
      dampingFactor: 0.12,
      maxDistance: 260,
      minDistance: 26,
      maxPolarAngle: Math.PI / 2 - 0.12,
      panLimit: { enabled: true, min: { x: -60, z: -60 }, max: { x: 60, z: 60 } },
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
  camera.position.set(96, 74, 132)
  sceneView.controls.target.set(0, 8, 0)

  // 垫底地面（不参与 shader，深色即可）
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(460, 460),
    new THREE.MeshBasicMaterial({ color: 0x060a12 }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.05
  scene.add(ground)

  buildingMat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: true,
    fog: true,
    uniforms: {
      ...THREE.UniformsLib.fog,
      uBottom: { value: new THREE.Color(bottomColor.value) },
      uTop: { value: new THREE.Color(topColor.value) },
      uWaveColor: { value: new THREE.Color(waveColor.value) },
      uSweepColor: { value: new THREE.Color(sweepColor.value) },
      uRiseColor: { value: new THREE.Color(riseColor.value) },
      uGradPow: { value: gradPow.value },
      uTopEdge: { value: topEdge.value },
      uWaveOn: { value: 1 },
      uReveal: { value: 0 },
      uWaveMax: { value: waveMax },
      uWaveB: { value: band.value },
      uWaveGlow: { value: glow.value },
      uWaveC: { value: new THREE.Vector2(0, 0) },
      uSweepOn: { value: 0 },
      uSweepR: { value: 0 },
      uSweepW: { value: sweepW.value },
      uSweepInt: { value: sweepInt.value },
      uRiseOn: { value: 0 },
      uRiseT: { value: 0 },
      uRiseWidth: { value: riseWidth.value },
      uRiseInt: { value: riseInt.value },
    },
    vertexShader: buildingVertex,
    fragmentShader: buildingFragment,
  })

  city = new THREE.Mesh(createCityGeometry(), buildingMat)
  city.name = 'fx-city'
  city.scale.y = heightScale.value
  scene.add(city)

  replayReveal()

  sceneView.animateCallback = (delta) => {
    if (!buildingMat) return
    const u = buildingMat.uniforms
    if (!revealDone.value) {
      reveal.value = Math.max(0, Math.min(1, reveal.value + delta / Math.max(revealDur.value, 0.2)))
      u.uReveal.value = reveal.value
      if (reveal.value >= 1) {
        revealDone.value = true
        // 播完停在全显，打开扫光与上升流光，不再回到 0
        u.uWaveOn.value = 0
        u.uSweepOn.value = motionOn.value ? 1 : 0
        u.uRiseOn.value = motionOn.value ? 1 : 0
      }
      return
    }
    if (!motionOn.value) return
    // 扫光：半径 0 → uWaveMax 循环外扩
    sweepPhase = (sweepPhase + delta * sweepSpeed.value) % 1
    u.uSweepR.value = sweepPhase * waveMax
    // 上升流光：相位 0→1 循环，沿每栋楼自身高度爬升
    riseT = (riseT + delta * riseSpeed.value) % 1
    u.uRiseT.value = riseT
  }

  sceneView.start()
})

onUnmounted(() => {
  clearTimeout(copyTimer)
  if (sceneView) {
    sceneView.clear()
    sceneView = null
  }
  buildingMat = null
  city = null
})
</script>

<style lang="scss" scoped>
.fb-stage {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #04070e;
  color: #dcecff;
  font-family: inherit;
}

.fb-canvas {
  position: absolute;
  inset: 0;
}

/* 说明面板 */
.fb-doc {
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

/* 调试台 */
.fb-debug {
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

.mini-btn {
  padding: 2px 9px;
  border-radius: 7px;
  border: 1px solid rgba(47, 184, 255, 0.3);
  background: rgba(47, 184, 255, 0.1);
  color: #9fe0ff;
  font-size: 11px;
  cursor: pointer;
  transition: 0.18s ease;

  &:hover {
    background: rgba(47, 184, 255, 0.22);
    color: #fff;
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

/* 每个参数行：中文名 + 数值 + 字段名 */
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

@media (max-width: 1100px) {
  .fb-doc {
    width: 340px;
  }

  .fb-debug {
    width: 330px;
  }
}

@media (max-width: 900px) {
  .fb-doc {
    top: 16px;
    left: 16px;
    width: calc(100% - 96px);
    padding: 16px 16px 14px;
  }

  .fb-debug {
    top: auto;
    left: 16px;
    right: 16px;
    bottom: 16px;
    width: auto;
    max-width: none;
    max-height: 52vh;
  }
}
</style>

