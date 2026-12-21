<template>
  <div class="boids-stage">
    <div ref="container" class="boids-canvas"></div>

    <header class="boids-head">
      <div class="eyebrow">EMERGENCE / BOID FLOCK · GPU</div>
      <h1>{{ t('boids.title') }}</h1>
      <p>{{ t('boids.desc') }}</p>
    </header>

    <section class="boids-panel">
      <div class="row">
        <div class="row-head">
          <span>{{ t('boids.alignment') }}</span>
          <i>{{ alignment.toFixed(2) }}</i>
        </div>
        <el-slider v-model="alignment" :min="0" :max="4" :step="0.05" size="small" />
      </div>
      <div class="row">
        <div class="row-head">
          <span>{{ t('boids.cohesion') }}</span>
          <i>{{ cohesion.toFixed(2) }}</i>
        </div>
        <el-slider v-model="cohesion" :min="0" :max="2" :step="0.05" size="small" />
      </div>
      <div class="row">
        <div class="row-head">
          <span>{{ t('boids.separation') }}</span>
          <i>{{ separation.toFixed(2) }}</i>
        </div>
        <el-slider v-model="separation" :min="0" :max="3" :step="0.05" size="small" />
      </div>
      <div class="row">
        <div class="row-head">
          <span>{{ t('boids.radius') }}</span>
          <i>{{ perception.toFixed(1) }}</i>
        </div>
        <el-slider v-model="perception" :min="1" :max="4" :step="0.1" size="small" />
      </div>
      <div class="stat">
        <span>{{ t('boids.count') }} {{ COUNT }}</span>
        <span>{{ fps }} FPS</span>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import * as THREE from 'three'
import { GPUComputationRenderer } from 'three/examples/jsm/misc/GPUComputationRenderer.js'
import SceneView from '@/components/SceneView/index.js'

const { t } = useI18n()

const container = ref(null)
const alignment = ref(2.6)
const cohesion = ref(0.18)
const separation = ref(1.0)
const perception = ref(2.2)
const fps = ref(0)

// 粒子数 = GRID²，全部跑在显卡上；想加量改这一个数就行
const GRID = 64
const COUNT = GRID * GRID
const BOUND = 13
const SEP_RADIUS = 0.9
const MAX_SPEED = 6.0
const MIN_SPEED = 2.2

let sceneView = null
let gpu = null
let posVar = null
let velVar = null
let points = null
let fpsTimer = 0
let fpsFrames = 0

// 速度着色器：一个片元 = 一个粒子，直接遍历全部邻居（GPU 上 4096² 完全不卡）
const VELOCITY_SHADER = /* glsl */ `
  uniform float uDelta;
  uniform float uPerception;
  uniform float uSeparation;
  uniform float uAlignment;
  uniform float uCohesion;
  uniform float uBound;
  uniform float uSepRadius;
  uniform float uMaxSpeed;
  uniform float uMinSpeed;

  const int GRID = ${GRID};

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec3 pos = texture2D(texturePosition, uv).xyz;
    vec3 vel = texture2D(textureVelocity, uv).xyz;

    vec3 sep = vec3(0.0);
    vec3 ali = vec3(0.0);
    vec3 coh = vec3(0.0);
    int n = 0;

    for (int y = 0; y < GRID; y++) {
      for (int x = 0; x < GRID; x++) {
        vec2 nuv = (vec2(float(x), float(y)) + 0.5) / resolution.xy;
        vec3 npos = texture2D(texturePosition, nuv).xyz;
        vec3 dp = npos - pos;
        float d2 = dot(dp, dp);
        if (d2 > 0.00001 && d2 < uPerception * uPerception) {
          ali += texture2D(textureVelocity, nuv).xyz;
          coh += npos;
          n++;
          if (d2 < uSepRadius * uSepRadius) sep -= dp / d2;
        }
      }
    }

    if (n > 0) {
      // 对齐：朝邻居平均速度；凝聚：朝邻居质心；分离：近邻按 1/d² 推开
      ali = ali / float(n) - vel;
      coh = coh / float(n) - pos;
      vel += ali * uAlignment * uDelta;
      vel += coh * uCohesion * uDelta * 0.9;
      vel += sep * uSeparation * uDelta * 6.0;
    }

    float dist = length(pos);
    if (dist > uBound) vel -= (pos / dist) * (dist - uBound) * 6.0 * uDelta;

    float sp = length(vel);
    if (sp > 0.0001) vel *= clamp(sp, uMinSpeed, uMaxSpeed) / sp;

    gl_FragColor = vec4(vel, 1.0);
  }
`

// 位置着色器：只做一步积分，速度已经算好
const POSITION_SHADER = /* glsl */ `
  uniform float uDelta;

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec3 pos = texture2D(texturePosition, uv).xyz;
    vec3 vel = texture2D(textureVelocity, uv).xyz;
    gl_FragColor = vec4(pos + vel * uDelta, 1.0);
  }
`

// 渲染用着色器：顶点从位置纹理取值，不用每帧回写几何体
const POINT_VERT = /* glsl */ `
  uniform sampler2D texturePosition;
  uniform sampler2D textureVelocity;
  uniform float uSize;
  attribute vec2 reference;
  varying float vSpeed;

  void main() {
    vec4 pos = texture2D(texturePosition, reference);
    vec3 vel = texture2D(textureVelocity, reference).xyz;
    vSpeed = length(vel);
    vec4 mv = modelViewMatrix * vec4(pos.xyz, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (320.0 / max(-mv.z, 0.001));
  }
`

const POINT_FRAG = /* glsl */ `
  varying float vSpeed;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.05, d);
    vec3 col = mix(vec3(0.22, 0.62, 1.0), vec3(0.78, 1.0, 1.0), clamp(vSpeed / 6.5, 0.0, 1.0));
    gl_FragColor = vec4(col, a * 0.85);
  }
`

function initBoids() {
  const { renderer } = sceneView
  gpu = new GPUComputationRenderer(GRID, GRID, renderer)

  const posTex = gpu.createTexture()
  const velTex = gpu.createTexture()
  const pdata = posTex.image.data
  const vdata = velTex.image.data
  for (let i = 0; i < COUNT; i++) {
    const r = BOUND * 0.6 * Math.cbrt(Math.random())
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    pdata[i * 4] = r * Math.sin(phi) * Math.cos(theta)
    pdata[i * 4 + 1] = r * Math.cos(phi)
    pdata[i * 4 + 2] = r * Math.sin(phi) * Math.sin(theta)
    pdata[i * 4 + 3] = 1
    vdata[i * 4] = Math.random() - 0.5
    vdata[i * 4 + 1] = Math.random() - 0.5
    vdata[i * 4 + 2] = Math.random() - 0.5
    vdata[i * 4 + 3] = 1
  }

  posVar = gpu.addVariable('texturePosition', POSITION_SHADER, posTex)
  velVar = gpu.addVariable('textureVelocity', VELOCITY_SHADER, velTex)
  gpu.setVariableDependencies(posVar, [posVar, velVar])
  gpu.setVariableDependencies(velVar, [posVar, velVar])

  const vu = velVar.material.uniforms
  vu.uDelta = { value: 0 }
  vu.uPerception = { value: perception.value }
  vu.uSeparation = { value: separation.value }
  vu.uAlignment = { value: alignment.value }
  vu.uCohesion = { value: cohesion.value }
  vu.uBound = { value: BOUND }
  vu.uSepRadius = { value: SEP_RADIUS }
  vu.uMaxSpeed = { value: MAX_SPEED }
  vu.uMinSpeed = { value: MIN_SPEED }
  posVar.material.uniforms.uDelta = { value: 0 }

  const err = gpu.init()
  if (err) {
    console.error('[boids] GPGPU 初始化失败：', err)
    return
  }

  const geo = new THREE.BufferGeometry()
  const refs = []
  const dummy = []
  for (let i = 0; i < COUNT; i++) {
    refs.push((i % GRID) / GRID + 0.5 / GRID, Math.floor(i / GRID) / GRID + 0.5 / GRID)
    dummy.push(0, 0, 0)
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(dummy, 3))
  geo.setAttribute('reference', new THREE.Float32BufferAttribute(refs, 2))

  points = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms: {
        texturePosition: { value: null },
        textureVelocity: { value: null },
        uSize: { value: 0.62 },
      },
      vertexShader: POINT_VERT,
      fragmentShader: POINT_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  points.frustumCulled = false
  sceneView.scene.add(points)
}

onMounted(() => {
  sceneView = new SceneView(container.value, {
    mode: '',
    bgColor: 0x05080f,
    environment: false,
    backgroundIntensity: 0.2,
    shadowMapEnabled: false,
    camera: { fov: 55, near: 0.1, far: 400 },
    floor: { enabled: false },
    ambLight: { enabled: true, color: 0xa9d8ff, intensity: 1.1 },
    dirLight: { enabled: false },
    hemiLight: { enabled: false },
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
  })

  sceneView.camera.position.set(0, 8, 36)
  sceneView.controls?.update()
  sceneView.start()

  sceneView.animateCallback = (delta) => {
    if (!gpu || !points) return
    const dt = Math.min(delta || 0.016, 0.05)

    velVar.material.uniforms.uDelta.value = dt
    velVar.material.uniforms.uPerception.value = perception.value
    velVar.material.uniforms.uSeparation.value = separation.value
    velVar.material.uniforms.uAlignment.value = alignment.value
    velVar.material.uniforms.uCohesion.value = cohesion.value
    posVar.material.uniforms.uDelta.value = dt

    gpu.compute()
    points.material.uniforms.texturePosition.value = gpu.getCurrentRenderTarget(posVar).texture
    points.material.uniforms.textureVelocity.value = gpu.getCurrentRenderTarget(velVar).texture

    fpsFrames++
    fpsTimer += dt
    if (fpsTimer > 0.5) {
      fps.value = Math.round(fpsFrames / fpsTimer)
      fpsFrames = 0
      fpsTimer = 0
    }
  }

  sceneView.whenReady?.().then(() => {
    if (sceneView) initBoids()
  })
})

onBeforeUnmount(() => {
  if (points) {
    sceneView?.scene?.remove(points)
    points.geometry.dispose()
    points.material.dispose()
    points = null
  }
  gpu?.dispose?.()
  gpu = null
  sceneView?.dispose?.()
  sceneView = null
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
