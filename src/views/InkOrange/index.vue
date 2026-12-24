<template>
  <div class="ink-stage">
    <div ref="container" class="ink-canvas"></div>

    <!-- 纸纹与暗角：国画纸质感，纯 DOM 叠加 -->
    <div class="paper-grain"></div>
    <div class="paper-vignette"></div>
    <div class="mist-top"></div>

    <!-- 题款与朱印 -->
    <div class="ink-inscription">
      <div class="ink-title">{{ t('inkOrange.inscription') }}</div>
      <div class="ink-seal"><span>{{ t('inkOrange.seal') }}</span></div>
    </div>

    <header class="ink-head">
      <p class="eyebrow">INK LANDSCAPE · ORANGE ISLE</p>
      <h1>{{ t('inkOrange.title') }}</h1>
    </header>

    <p class="ink-tip">{{ t('inkOrange.hint') }}</p>

    <div class="ink-loading" :class="{ 'is-done': !loading }">
      <svg class="ink-filter" aria-hidden="true">
        <filter id="inkBlot">
          <feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves="4" seed="9" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="42" xChannelSelector="R" yChannelSelector="G" />
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
      </svg>
      <div class="ink-blot blot-a"></div>
      <div class="ink-blot blot-b"></div>
      <div class="ink-blot blot-c"></div>
      <div class="ink-ridge-shadow"></div>
      <em>{{ t('inkOrange.loading') }}</em>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import * as THREE from 'three'
import TWEEN from 'three/examples/jsm/libs/tween.module'
import { Water } from 'three/examples/jsm/objects/Water.js'
import SceneView from '@/components/SceneView/index.js'

const { t } = useI18n()

const container = ref(null)
const loading = ref(true)

const PAPER = 0xe7ddce
const MODEL_URL = `${import.meta.env.BASE_URL}models/ink-orange/orange-isle-v1.glb`
const WATER_NORMAL_URL = `${import.meta.env.BASE_URL}3d/textures/waternormals.png`

// Blender 导出转 Y-up：世界坐标 (x, z, -y)
const ANNO_LIST = [
  { pos: [-8, 7, 62], label: 'annoIsle', sub: 'annoIsleSub' },
  { pos: [64, 1.5, -46], label: 'annoRiver', sub: 'annoRiverSub' },
  { pos: [-116, 104, 78], label: 'annoMount', sub: 'annoMountSub' },
  { pos: [-8, 9, -138], label: 'annoBridge' },
]

const options = {
  bgColor: PAPER,
  environment: false,
  shadowMapEnabled: false,
  camera: { fov: 30, near: 0.1, far: 5000 },
  floor: { enabled: false },
  floorReflection: { enabled: false },
  ambLight: { enabled: false },
  hemiLight: { enabled: false },
  dirLight: { enabled: false },
  fog: { enabled: false },
  control: {
    enabled: true,
    enableDamping: true,
    dampingFactor: 0.08,
    enablePan: true,
    enableZoom: true,
    minDistance: 10,
    maxDistance: 3000,
    minAzimuthAngle: -0.08,
    maxAzimuthAngle: 0.08,
    minPolarAngle: Math.PI * 0.30,
    maxPolarAngle: Math.PI * 0.44,
  },
  postProcessing: {
    enabled: true,
    smaa: { enabled: true },
    gtao: { enabled: false },
    bloom: { enabled: false },
    vignette: { enabled: false },
    film: { enabled: false },
    bokeh: { enabled: false },
    outline: { enabled: false },
    output: { toneMapping: THREE.NoToneMapping, toneMappingExposure: 1.0 },
  },
}

let sceneView = null
let alive = true
let onResize = null

// 与 Blender 对齐：正交画幅宽 600、俯角 16°、机位 (0,270,780)
const ORTHO_W = 660
const HOME = new THREE.Vector3(0, 270, 740)
const TARGET = new THREE.Vector3(0, 0, -200)
let orthoCam = null

onMounted(() => {
  sceneView = new SceneView(container.value, options)
  const { renderer, controls } = sceneView

  renderer.toneMapping = THREE.NoToneMapping
  renderer.outputColorSpace = THREE.SRGBColorSpace

  // 16:9 contain：短边定画幅，长边外扩多看到画幅外的纸色
  const frameSize = (w) => {
    const aspect = window.innerWidth / Math.max(window.innerHeight, 1)
    const target = 16 / 9
    if (aspect >= target) {
      const hh = w / 2 / target
      return { hw: hh * aspect, hh }
    }
    return { hw: w / 2, hh: w / 2 / aspect }
  }

  const applyOrtho = () => {
    const { hw, hh } = frameSize(ORTHO_W)
    if (!orthoCam) {
      orthoCam = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 1, 6000)
      orthoCam.position.copy(HOME)
      orthoCam.lookAt(TARGET)
      orthoCam.updateProjectionMatrix()
      sceneView.setCamera(orthoCam)
      if (controls) {
        controls.object = orthoCam
        controls.target.copy(TARGET)
        controls.minZoom = 0.6
        controls.maxZoom = 4.2
        // 平移限制在以初始 target 为心的球内，避免把主体拖出画面
        const MAX_PAN = 180
        const panOffset = new THREE.Vector3()
        const pullBack = new THREE.Vector3()
        controls.addEventListener('change', () => {
          panOffset.copy(controls.target).sub(TARGET)
          const len = panOffset.length()
          if (len <= MAX_PAN) return
          pullBack.copy(panOffset).multiplyScalar(MAX_PAN / len).add(TARGET).sub(controls.target)
          controls.target.add(pullBack)
          orthoCam.position.add(pullBack)
        })
        controls.update()
      }
    } else {
      orthoCam.left = -hw
      orthoCam.right = hw
      orthoCam.top = hh
      orthoCam.bottom = -hh
      orthoCam.zoom = THREE.MathUtils.clamp(orthoCam.zoom, 0.6, 4.2)
      orthoCam.updateProjectionMatrix()
    }
    setTimeout(() => { if (sceneView) sceneView.resizeView() }, 60)
  }

  applyOrtho()
  onResize = applyOrtho
  window.addEventListener('resize', onResize)

  // 落墨后由远及近推进：机位归位 + 画幅收束同步
  const FLY_MS = 3200
  const FLY_FROM = new THREE.Vector3(150, 520, 1160)
  const FLY_W = 1360
  const startFlyIn = () => {
    if (!orthoCam) return
    orthoCam.position.copy(FLY_FROM)
    const total = FLY_FROM.distanceTo(HOME)
    sceneView.flyTo(orthoCam.position, { x: HOME.x, y: HOME.y, z: HOME.z }, FLY_MS, (v) => {
      const e = 1 - v.distanceTo(HOME) / total
      const { hw, hh } = frameSize(FLY_W + (ORTHO_W - FLY_W) * e)
      orthoCam.left = -hw
      orthoCam.right = hw
      orthoCam.top = hh
      orthoCam.bottom = -hh
      orthoCam.zoom = 1
      orthoCam.updateProjectionMatrix()
    }, TWEEN.Easing.Cubic.InOut).then(() => setTimeout(applyOrtho, 0))
  }

  // 分区标注走 SceneView 文本层，投影由组件每帧结算
  const addAnnotations = () => {
    ANNO_LIST.forEach((item) => {
      const el = document.createElement('div')
      el.className = 'ink-anno-item'
      const label = document.createElement('span')
      label.className = 'ink-anno-label'
      label.textContent = t(`inkOrange.${item.label}`)
      el.appendChild(label)
      if (item.sub) {
        const sub = document.createElement('span')
        sub.className = 'ink-anno-sub'
        sub.textContent = t(`inkOrange.${item.sub}`)
        el.appendChild(sub)
      }
      const obj = sceneView.createText({
        element: el,
        type: '3ds',
        position: { x: item.pos[0], y: item.pos[1], z: item.pos[2] },
      })
      obj.scale.set(0.1, 0.1, 0.1)
      sceneView.scene.add(obj)
    })
  }

  // 水面：官方 Water 接管江面，四周边缘被陆地压住，只留水色与细波
  let water = null
  const addWater = () => {
    const tex = new THREE.TextureLoader().load(WATER_NORMAL_URL)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(6, 14)

    water = new Water(new THREE.PlaneGeometry(760, 1560, 1, 1), {
      textureWidth: 256,
      textureHeight: 256,
      waterNormals: tex,
      sunDirection: new THREE.Vector3(0.1, 0.94, 0.32).normalize(),
      sunColor: 0xa8b0aa,
      waterColor: 0xa9b4ae,
      distortionScale: 0.1,
      fog: false,
    })
    water.material.uniforms.size.value = 14.0

    water.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        'gl_FragColor = vec4( outgoingLight, alpha );',
        [
          '// 压掉反射带进来的灰绿，向纸上的水色靠拢',
          'outgoingLight = mix( vec3( 0.352, 0.392, 0.384 ), outgoingLight, 0.30 );',
          '// 远江渐隐入雾，收住画面上缘',
          'float mist = clamp( ( -vWorldPosition.z - 90.0 ) / 110.0, 0.0, 1.0 );',
          'outgoingLight = mix( outgoingLight, vec3( 0.923, 0.869, 0.784 ), mist * 0.86 );',
          'gl_FragColor = vec4( outgoingLight, alpha );',
        ].join('\n\t\t\t\t\t'),
      )
    }

    water.material.uniforms.alpha.value = 0.94
    water.material.transparent = true
    water.material.depthWrite = false
    water.rotation.x = -Math.PI / 2
    water.position.set(0, 0.25, -200)
    water.renderOrder = 2
    sceneView.scene.add(water)
  }

  // 江上白鹭：几群点状鸟在峡口上空盘旋，给静态水墨一点气韵
  const uTime = { value: 0 }
  const clock = new THREE.Clock()
  const dummy = new THREE.Object3D()
  const tmpEuler = new THREE.Euler()
  const FLOCKS = [
    { cx: -20, cy: 132, cz: -230, r: 56, squash: 0.42, speed: 0.075, n: 9 },
    { cx: 84, cy: 148, cz: -300, r: 40, squash: 0.5, speed: -0.095, n: 7 },
  ]
  const BIRD_COUNT = FLOCKS.reduce((s, f) => s + f.n, 0)
  let birds = null
  const birdsData = []

  const addBirds = () => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      0, 0, 1.1, -0.24, 0, -0.06, 0.24, 0, -0.06,
      -2.6, 0, -1.7, 2.6, 0, -1.7,
    ]), 3))
    geo.setIndex([0, 1, 3, 0, 4, 2])

    const phases = new Float32Array(BIRD_COUNT)
    for (let i = 0; i < BIRD_COUNT; i++) phases[i] = Math.random() * Math.PI * 2
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1))

    const mat = new THREE.MeshBasicMaterial({
      color: 0x3d4441, transparent: true, opacity: 0.7,
      side: THREE.DoubleSide, depthWrite: false,
    })
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uTime
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nattribute float aPhase;')
        .replace('#include <begin_vertex>',
          '#include <begin_vertex>\ntransformed.y += abs(position.x) * sin(uTime * 5.4 + aPhase) * 1.4;')
    }

    FLOCKS.forEach((f) => {
      for (let i = 0; i < f.n; i++) {
        const ratio = i / Math.max(f.n - 1, 1)
        birdsData.push({
          cx: f.cx, cy: f.cy + (Math.random() - 0.5) * 10, cz: f.cz,
          r: f.r * (0.66 + Math.random() * 0.5),
          squash: f.squash,
          speed: f.speed * (0.85 + Math.random() * 0.3),
          phase: ratio * Math.PI * 1.7 + Math.random() * 0.4,
          scale: 0.9 + Math.random() * 0.5,
          bob: Math.random() * Math.PI * 2,
        })
      }
    })

    birds = new THREE.InstancedMesh(geo, mat, BIRD_COUNT)
    birds.frustumCulled = false
    sceneView.scene.add(birds)
  }

  const updateBirds = (elapsed) => {
    if (!birds) return
    for (let i = 0; i < birdsData.length; i++) {
      const g = birdsData[i]
      const a = g.phase + elapsed * g.speed
      dummy.position.set(
        g.cx + Math.cos(a) * g.r,
        g.cy + Math.sin(elapsed * 0.5 + g.bob) * 2.2,
        g.cz + Math.sin(a) * g.r * g.squash,
      )
      const yaw = Math.atan2(-Math.sin(a) * g.speed, Math.cos(a) * g.squash * g.speed)
      dummy.quaternion.setFromEuler(tmpEuler.set(0, yaw, 0))
      dummy.rotateZ(-Math.sign(g.speed) * 1.1)
      dummy.scale.setScalar(g.scale)
      dummy.updateMatrix()
      birds.setMatrixAt(i, dummy.matrix)
    }
    birds.instanceMatrix.needsUpdate = true
  }

  const loadGuard = setTimeout(() => { if (alive) loading.value = false }, 12000)

  sceneView.loadGLB(
    MODEL_URL,
    (gltf) => {
      if (!alive) return
      const root = gltf.scene
      root.traverse((obj) => {
        if (!obj.isMesh) return
        obj.castShadow = false
        obj.receiveShadow = false
        obj.material = new THREE.MeshBasicMaterial({
          vertexColors: true,
          side: THREE.DoubleSide,
          depthWrite: true,
        })
      })
      sceneView.scene.add(root)
      addAnnotations()
      addWater()
      addBirds()
      loading.value = false
      clearTimeout(loadGuard)
      startFlyIn()
    },
    undefined,
    () => {
      if (alive) loading.value = false
      clearTimeout(loadGuard)
    },
  )

  sceneView.animateCallback = (delta) => {
    const elapsed = clock.getElapsedTime()
    uTime.value = elapsed
    updateBirds(elapsed)
    if (water) water.material.uniforms.time.value += delta * 0.22
  }

  sceneView.start()
})

onBeforeUnmount(() => {
  alive = false
  if (onResize) {
    window.removeEventListener('resize', onResize)
    onResize = null
  }
  if (sceneView) {
    sceneView.clear()
    sceneView = null
  }
})
</script>

<style scoped>
.ink-stage {
  position: relative;
  width: 100%;
  height: 100vh;
  overflow: hidden;
  background: #e7ddce;
}
.ink-canvas {
  position: absolute;
  inset: 0;
}

/* 宣纸纤维颗粒 */
.paper-grain {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.42;
  mix-blend-mode: multiply;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='260' height='260'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='260' height='260' filter='url(%23g)' opacity='0.5'/></svg>");
}
.paper-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(120% 96% at 50% 46%, rgba(255, 250, 240, 0) 52%, rgba(150, 130, 100, 0.16) 100%),
    linear-gradient(180deg, rgba(206, 196, 176, 0.14), rgba(255, 252, 245, 0) 22%);
}
/* 上缘雾：远处江天化入纸白 */
.mist-top {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(180deg,
    rgba(246, 240, 229, 0.94) 0%,
    rgba(246, 240, 229, 0.74) 8%,
    rgba(246, 240, 229, 0.40) 16%,
    rgba(246, 240, 229, 0.16) 26%,
    rgba(246, 240, 229, 0) 38%);
}

/* 题款 */
.ink-inscription {
  position: absolute;
  top: 5.2%;
  right: 4.6%;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  pointer-events: none;
  user-select: none;
}
.ink-title {
  writing-mode: vertical-rl;
  font-family: 'KaiTi', 'STKaiti', 'STSong', serif;
  font-size: clamp(24px, 3.1vw, 50px);
  line-height: 1.06;
  letter-spacing: 0.10em;
  color: #2a2622;
  text-shadow: 0 0 1px rgba(42, 38, 34, 0.5);
}
.ink-seal {
  width: clamp(30px, 3.1vw, 50px);
  aspect-ratio: 1;
  margin: 12px 0 0 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #b0392c;
  border-radius: 2px;
  box-shadow: inset 0 0 0 1.5px rgba(255, 244, 230, 0.55);
  opacity: 0.92;
}
.ink-seal span {
  writing-mode: vertical-rl;
  font-family: 'KaiTi', 'STKaiti', serif;
  font-size: clamp(16px, 1.05vw, 22px);
  letter-spacing: 0.04em;
  color: rgba(255, 245, 232, 0.94);
}

.ink-head {
  position: absolute;
  top: 24px;
  left: 28px;
  pointer-events: none;
  color: #3a352c;
}
.ink-head .eyebrow {
  margin: 0 0 6px;
  font-size: 10px;
  letter-spacing: 2.4px;
  color: rgba(120, 105, 84, 0.68);
}
.ink-head h1 {
  margin: 0;
  font-size: 19px;
  font-weight: 500;
  letter-spacing: 3px;
  font-family: 'KaiTi', 'STKaiti', serif;
}
.ink-tip {
  position: absolute;
  right: 28px;
  bottom: 20px;
  margin: 0;
  font-size: 11.5px;
  letter-spacing: 1.6px;
  color: rgba(120, 105, 84, 0.6);
  pointer-events: none;
}

.ink-loading {
  position: absolute;
  inset: 0;
  z-index: 400;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: #e7ddce;
  color: rgba(96, 86, 70, 0.72);
  transition: opacity 0.75s ease, visibility 0.75s;
}
.ink-loading::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.5;
  mix-blend-mode: multiply;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='260' height='260'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='260' height='260' filter='url(%23g)' opacity='0.45'/></svg>");
}
.ink-loading.is-done {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
}
.ink-filter {
  position: absolute;
  width: 0;
  height: 0;
}
.ink-blot {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 44vmin;
  height: 44vmin;
  margin: -22vmin 0 0 -22vmin;
  border-radius: 50%;
  background: radial-gradient(
    circle at 46% 42%,
    rgba(24, 30, 26, 0.95) 0%,
    rgba(31, 38, 33, 0.86) 9%,
    rgba(45, 54, 47, 0.62) 21%,
    rgba(62, 72, 64, 0.35) 37%,
    rgba(88, 97, 88, 0.15) 55%,
    rgba(120, 128, 118, 0) 72%
  );
  mix-blend-mode: multiply;
  filter: url(#inkBlot);
  opacity: 0;
  will-change: transform, opacity;
  animation: blotSpread 3.6s cubic-bezier(0.2, 0.62, 0.26, 1) infinite;
}
.blot-b {
  width: 38vmin;
  height: 38vmin;
  margin: -20vmin 0 0 -34vmin;
  animation-delay: 0.85s;
  animation-duration: 3.9s;
}
.blot-c {
  width: 30vmin;
  height: 30vmin;
  margin: -14vmin 0 0 -14vmin;
  animation-delay: 1.75s;
  animation-duration: 4.2s;
}
@keyframes blotSpread {
  0% { transform: scale(0.05) rotate(0deg); opacity: 0; }
  10% { opacity: 0.92; }
  55% { opacity: 0.5; }
  100% { transform: scale(2.1) rotate(14deg); opacity: 0; }
}
.ink-ridge-shadow {
  position: absolute;
  left: 50%;
  bottom: 34%;
  width: 90vmin;
  height: 26vmin;
  transform: translateX(-50%);
  background:
    radial-gradient(58% 100% at 24% 100%, rgba(74, 92, 84, 0.4) 0%, rgba(74, 92, 84, 0) 70%),
    radial-gradient(64% 100% at 62% 100%, rgba(52, 68, 60, 0.34) 0%, rgba(52, 68, 60, 0) 72%),
    radial-gradient(48% 96% at 88% 100%, rgba(86, 102, 94, 0.26) 0%, rgba(86, 102, 94, 0) 74%);
  filter: blur(14px);
  opacity: 0;
  animation: ridgeRise 5.4s ease-in-out infinite;
}
@keyframes ridgeRise {
  0%, 22% { opacity: 0; transform: translateX(-50%) translateY(16px) scale(0.94); }
  62% { opacity: 0.9; transform: translateX(-50%) translateY(0) scale(1); }
  100% { opacity: 0; transform: translateX(-50%) translateY(-10px) scale(1.03); }
}
.ink-loading em {
  position: relative;
  z-index: 1;
  font-style: normal;
  font-family: 'KaiTi', 'STKaiti', serif;
  font-size: 28px;
  letter-spacing: 12px;
  margin-right: -12px;
  color: rgba(250, 247, 239, 0.94);
  text-shadow: 0 0 22px rgba(16, 22, 18, 0.6);
  animation: inkBreath 2.6s ease-in-out infinite;
}
@keyframes inkBreath {
  0%, 100% { opacity: 0.5; }
  50% { opacity: 1; }
}
</style>

<!-- 标注 DOM 由 SceneView 文本层动态创建，拿不到 scoped 属性，故单独放全局块 -->
<style>
.ink-anno-item {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  white-space: nowrap;
  opacity: 0.92;
  pointer-events: none;
}
.ink-anno-label {
  font-family: 'STSong', 'SimSun', 'Songti SC', serif;
  font-size: 28px;
  font-weight: 600;
  letter-spacing: 0.3em;
  margin-right: -0.3em;
  color: rgba(34, 30, 26, 0.88);
  text-shadow: 0 0 3px rgba(246, 240, 228, 0.9), 0 0 10px rgba(246, 240, 228, 0.7);
}
.ink-anno-sub {
  font-family: 'STSong', 'SimSun', 'Songti SC', serif;
  font-size: 12px;
  letter-spacing: 0.22em;
  margin-right: -0.22em;
  color: rgba(62, 55, 45, 0.66);
  text-shadow: 0 0 5px rgba(246, 240, 228, 0.85);
}
@media (max-width: 1100px) {
  .ink-anno-label { font-size: 18px; }
  .ink-anno-sub { font-size: 9px; }
}
</style>
