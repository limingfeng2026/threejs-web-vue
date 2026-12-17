<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import * as THREE from 'three'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import SceneView from '@/components/SceneView/index.js'
import { LAB_APPARATUS, GRID } from './labData'
import { buildApparatus } from './builders'

const { t } = useI18n()
const route = useRoute()
const container = ref(null)
const linkSvg = ref(null)
const linkPath = ref(null)
const linkStar = ref(null)
const labelEl = ref(null)

let sceneView = null
const groups = []
const hoverGroup = ref(null)
const labelStyle = ref({})
const anchorScreen = ref({ x: 0, y: 0 })

const raycaster = new THREE.Raycaster()
const mouse = new THREE.Vector2()
const tmpV = new THREE.Vector3()
const accent = '#5ef2ff'

// 网格排布：10 列 × 5 行
const layout = LAB_APPARATUS.map((entry, i) => {
  const col = i % GRID.cols
  const row = Math.floor(i / GRID.cols)
  return {
    entry,
    x: (col - (GRID.cols - 1) / 2) * GRID.gapX,
    z: (row - (GRID.rows - 1) / 2) * GRID.gapZ,
  }
})

const findGroup = (obj) => {
  let cur = obj
  while (cur && !cur.userData?.entry) cur = cur.parent
  return cur || null
}

const applyHighlight = (group, on) => {
  group.traverse((m) => {
    if (!m.isMesh || !m.material) return
    m.material.emissive.set(on ? accent : '#000000')
    m.material.emissiveIntensity = on ? 0.32 : 0
  })
}

const pick = (e) => {
  const rect = container.value.getBoundingClientRect()
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(mouse, sceneView.camera)
  const hits = raycaster.intersectObjects(groups, true)
  const group = hits.length ? findGroup(hits[0].object) : null

  if (group === hoverGroup.value) return
  if (hoverGroup.value) applyHighlight(hoverGroup.value, false)
  hoverGroup.value = group
  if (group) applyHighlight(group, true)
}

// 瞄点世界坐标 → 屏幕坐标，更新 SVG 连线与卡片位置
const projectLabel = () => {
  const g = hoverGroup.value
  const svg = linkSvg.value
  if (!g || !svg) return
  const w = svg.clientWidth
  const h = svg.clientHeight
  g.localToWorld(tmpV.set(0, g.userData.anchorY, 0))
  tmpV.project(sceneView.camera)
  const x = (tmpV.x * 0.5 + 0.5) * w
  const y = (-tmpV.y * 0.5 + 0.5) * h
  anchorScreen.value = { x, y }

  const side = x < w / 2 ? 1 : -1
  const cardW = labelEl.value?.offsetWidth || 190
  const cardH = labelEl.value?.offsetHeight || 86
  const cardX = side > 0 ? x + 26 : x - 26 - cardW
  const cardY = Math.max(8, Math.min(h - cardH - 8, y - cardH / 2))
  labelStyle.value = { left: `${cardX}px`, top: `${cardY}px` }

  const midX = side > 0 ? x + 12 : x - 12
  const edgeX = side > 0 ? cardX : cardX + cardW
  const edgeY = cardY + cardH / 2
  linkPath.value.setAttribute('d', `M ${x} ${y} L ${midX} ${y} L ${edgeX} ${edgeY}`)
  linkStar.value.setAttribute('transform', `translate(${x},${y})`)
}

const onMove = (e) => {
  pick(e)
}

const onLeave = () => {
  if (hoverGroup.value) applyHighlight(hoverGroup.value, false)
  hoverGroup.value = null
}

onMounted(() => {
  sceneView = new SceneView(container.value, {
    bgColor: 0x070d16,
    environment: false,
    shadowMapEnabled: false,
    floor: { enabled: false },
    fog: { enabled: false },
    camera: { fov: 50, near: 0.5, far: 800 },
    ambLight: { enabled: true, intensity: 0.35 },
    hemiLight: { enabled: true, intensity: 0.45 },
    dirLight: { enabled: true, intensity: 2.2, position: { x: 60, y: 80, z: 40 } },
    control: {
      enabled: true,
      enableDamping: true,
      dampingFactor: 0.12,
      minDistance: 30,
      maxDistance: 160,
      maxPolarAngle: Math.PI / 2 - 0.1,
      panLimit: { enabled: true, min: { x: -80, z: -80 }, max: { x: 80, z: 80 } },
    },
    postProcessing: { enabled: true, smaa: { enabled: true }, vignette: { enabled: true, offset: 0.9, darkness: 0.7 } },
  })

  const scene = sceneView.scene
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(260, 200),
    new THREE.MeshBasicMaterial({ color: 0x081019 }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.05
  scene.add(ground)

  layout.forEach(({ entry, x, z }) => {
    const g = buildApparatus(entry)
    g.position.set(x, 0, z)
    // 材质按组克隆，避免高亮互相串色
    g.traverse((m) => { if (m.isMesh) m.material = m.material.clone() })
    scene.add(g)
    groups.push(g)
  })

  sceneView.camera.position.set(0, 55, 88)
  sceneView.controls.target.set(0, 0, 0)

  // 预览参数 ?demo 时强制悬停首件，方便验收标签连线
  if (route.query.demo && groups.length) {
    hoverGroup.value = groups[0]
    applyHighlight(hoverGroup.value, true)
  }

  sceneView.animateCallback = () => {
    if (hoverGroup.value) projectLabel()
  }

  container.value.addEventListener('mousemove', onMove)
  container.value.addEventListener('mouseleave', onLeave)
  sceneView.start()
})

onBeforeUnmount(() => {
  if (container.value) {
    container.value.removeEventListener('mousemove', onMove)
    container.value.removeEventListener('mouseleave', onLeave)
  }
  if (sceneView) {
    sceneView.clear()
    sceneView = null
  }
})
</script>

<template>
  <div class="lab-view">
    <div ref="container" class="lab-canvas"></div>

    <!-- 瞄点 + 连线：屏幕空间叠层 -->
    <svg ref="linkSvg" class="lab-link-layer" :class="{ hidden: !hoverGroup }">
      <path ref="linkPath" class="link-line" />
      <g ref="linkStar" class="link-star">
        <circle class="link-ring" r="13" />
        <circle class="link-pulse" r="13" />
        <line x1="-20" y1="0" x2="-8" y2="0" />
        <line x1="8" y1="0" x2="20" y2="0" />
        <line x1="0" y1="-20" x2="0" y2="-8" />
        <line x1="0" y1="8" x2="0" y2="20" />
        <circle r="2.6" class="link-dot" />
      </g>
    </svg>

    <!-- 悬浮标签卡片 -->
    <div v-if="hoverGroup" ref="labelEl" class="lab-label" :style="labelStyle">
      <div class="lab-label-zh">{{ hoverGroup.userData.entry.zh }}</div>
      <div class="lab-label-en">{{ hoverGroup.userData.entry.en }}</div>
      <div class="lab-label-note">{{ hoverGroup.userData.entry.note }}</div>
    </div>

    <!-- 顶部标题 -->
    <header class="lab-head">
      <div class="lab-eyebrow">{{ t('labApparatus.eyebrow') }}</div>
      <h1 class="lab-title">{{ t('labApparatus.title') }}</h1>
      <p class="lab-sub">{{ t('labApparatus.subtitle') }}</p>
    </header>
  </div>
</template>

<style scoped>
.lab-view {
  position: relative;
  width: 100%;
  height: 100vh;
  overflow: hidden;
  background: #070d16;
}

.lab-canvas {
  position: absolute;
  inset: 0;
}

.lab-head {
  position: absolute;
  top: 18px;
  left: 22px;
  z-index: 6;
  pointer-events: none;
}

.lab-eyebrow {
  font-size: 11px;
  letter-spacing: 0.24em;
  color: #5ef2ff;
  opacity: 0.85;
}

.lab-title {
  margin: 4px 0 0;
  font-size: 24px;
  letter-spacing: 0.18em;
  color: #eafcff;
  text-shadow: 0 0 14px rgba(94, 242, 255, 0.4);
}

.lab-sub {
  margin: 4px 0 0;
  font-size: 12px;
  color: #8fb6c9;
}

.lab-link-layer {
  position: absolute;
  inset: 0;
  z-index: 5;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.lab-link-layer.hidden {
  display: none;
}

.link-line {
  fill: none;
  stroke: rgba(94, 242, 255, 0.75);
  stroke-width: 1.2;
  stroke-dasharray: 5 4;
  filter: drop-shadow(0 0 3px rgba(94, 242, 255, 0.6));
}

.link-star line,
.link-star circle {
  fill: none;
  stroke: #5ef2ff;
}

.link-star .link-dot {
  fill: #eafcff;
  stroke: none;
}

.link-ring {
  opacity: 0.55;
}

.link-pulse {
  animation: lab-pulse 1.6s ease-in-out infinite;
}

.lab-label {
  position: absolute;
  z-index: 7;
  min-width: 170px;
  padding: 10px 12px;
  background: linear-gradient(180deg, rgba(11, 26, 42, 0.92), rgba(6, 14, 24, 0.86));
  border: 1px solid rgba(94, 242, 255, 0.28);
  border-radius: 5px;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.4);
  pointer-events: none;
}

.lab-label-zh {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: #eafcff;
}

.lab-label-en {
  margin-top: 2px;
  font-size: 11px;
  letter-spacing: 0.06em;
  color: #7fb6c9;
}

.lab-label-note {
  margin-top: 6px;
  font-size: 11px;
  line-height: 1.5;
  color: #9ec9db;
}

@keyframes lab-pulse {
  50% { opacity: 0.15; }
}

@media (max-width: 820px) {
  .lab-title { font-size: 18px; }
  .lab-label { min-width: 140px; }
}
</style>
