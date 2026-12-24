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

const PAPER = 0xdfe0d3
const MODEL_URL = `${import.meta.env.BASE_URL}models/ink-orange/orange-isle-v1.glb`
const WATER_NORMAL_URL = `${import.meta.env.BASE_URL}3d/textures/waternormals.png`

// Blender 导出转 Y-up：世界坐标 (x, z, -y)
const ANNO_LIST = [
  { pos: [-82, 10, -30], label: 'annoIsle', sub: 'annoIsleSub' },
  { pos: [-150, 1.5, 250], label: 'annoRiver', sub: 'annoRiverSub' },
  { pos: [-250, 52, -40], label: 'annoMount', sub: 'annoMountSub' },
]

const options = {
  bgColor: PAPER,
  environment: false,
  shadowMapEnabled: false,
  camera: { fov: 45, near: 0.1, far: 1000 },
  floor: { enabled: false },
  floorReflection: { enabled: false },
  ambLight: { enabled: false },
  hemiLight: { enabled: false },
  dirLight: { enabled: false },
  // 用 SceneView 自带雾：颜色与宣纸底同色，近处无雾、远处融进纸里
  fog: { enabled: true, type: 'Fog', color: 0xdfe0d3, near: 680, far: 1780 },
  control: {
    enabled: true,
    enableDamping: true,
    dampingFactor: 0.1,
    enablePan: true,
    enableZoom: true,
    minDistance: 10,
    maxDistance: 50,
    minPolarAngle: 0.06,
    maxPolarAngle: Math.PI * 0.45,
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

// 透视相机：站在江上高处俯看两岸，机位与 Blender 正交图同角度
const FOV = 38
const HOME = new THREE.Vector3(-60, 250, 760)
const TARGET = new THREE.Vector3(-60, 52, 20)
let orthoCam = null

// 宣纸底：暖白纤维噪点 + 折痕晕染，作场景背景
const makePaper = () => {
  const S = 1024
  const cv = document.createElement('canvas')
  cv.width = S
  cv.height = S
  const g = cv.getContext('2d')
  g.fillStyle = '#dfe0d3'
  g.fillRect(0, 0, S, S)
  // 大块晕染
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * S
    const y = Math.random() * S
    const r = 40 + Math.random() * 180
    const grd = g.createRadialGradient(x, y, 0, x, y, r)
    const dark = Math.random() > 0.5
    grd.addColorStop(0, dark ? 'rgba(158,166,148,0.06)' : 'rgba(247,248,238,0.075)')
    grd.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grd
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  // 纸纤维
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * S
    const y = Math.random() * S
    const len = 4 + Math.random() * 34
    const ang = Math.random() * Math.PI * 2
    g.strokeStyle = Math.random() > 0.4
      ? `rgba(150,158,140,${0.03 + Math.random() * 0.05})`
      : `rgba(248,249,240,${0.05 + Math.random() * 0.08})`
    g.lineWidth = 0.5 + Math.random() * 0.9
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo(
      x + Math.cos(ang + 0.5) * len * 0.5, y + Math.sin(ang + 0.5) * len * 0.5,
      x + Math.cos(ang) * len, y + Math.sin(ang) * len,
    )
    g.stroke()
  }
  // 四边压暗一点，像纸的卷边
  const vg = g.createRadialGradient(S / 2, S / 2, S * 0.28, S / 2, S / 2, S * 0.78)
  vg.addColorStop(0, 'rgba(0,0,0,0)')
  vg.addColorStop(1, 'rgba(120,128,112,0.16)')
  g.fillStyle = vg
  g.fillRect(0, 0, S, S)
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.ClampToEdgeWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  return tex
}

onMounted(() => {
  sceneView = new SceneView(container.value, options)
  const { renderer, controls } = sceneView

  sceneView.scene.background = makePaper()
  sceneView.scene.backgroundIntensity = 1

  renderer.toneMapping = THREE.NoToneMapping
  renderer.outputColorSpace = THREE.SRGBColorSpace

  // 透视机位：只对齐视线，画幅交给相机自身
  const applyOrtho = () => {
    if (!orthoCam) {
      orthoCam = sceneView.camera
      orthoCam.fov = FOV
      orthoCam.near = 0.5
      orthoCam.far = 6000
      orthoCam.position.copy(HOME)
      sceneView.setCamera(orthoCam)
      if (controls) {
        controls.object = orthoCam
        controls.target.copy(TARGET)
        controls.minDistance = 80
        controls.maxDistance = 3400
        controls.update()
      }
    }
    orthoCam.aspect = window.innerWidth / Math.max(window.innerHeight, 1)
    orthoCam.updateProjectionMatrix()
    setTimeout(() => { if (sceneView) sceneView.resizeView() }, 60)
  }

  applyOrtho()
  onResize = applyOrtho
  window.addEventListener('resize', onResize)

  // 进场：从俯瞰江面的高空缓缓落到平视长卷
  const FLY_MS = 4200
  const FLY_FROM = new THREE.Vector3(-60, 1180, 150)
  const startFlyIn = () => {
    if (!orthoCam) return
    orthoCam.position.copy(FLY_FROM)
    sceneView.flyTo(orthoCam.position, { x: HOME.x, y: HOME.y, z: HOME.z }, FLY_MS, null,
      TWEEN.Easing.Cubic.InOut).then(() => setTimeout(applyOrtho, 0))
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

    water = new Water(new THREE.PlaneGeometry(300, 1040, 1, 1), {
      textureWidth: 256,
      textureHeight: 256,
      waterNormals: tex,
      sunDirection: new THREE.Vector3(0.1, 0.94, 0.32).normalize(),
      sunColor: 0xa8b0aa,
      waterColor: 0xa9b4ae,
      distortionScale: 0.1,
      fog: true,
    })
    water.material.uniforms.size.value = 14.0

    water.material.onBeforeCompile = (shader) => {
      // Water 自带顶点着色器已输出 worldPosition，直接复用，不再自造 varying
      shader.fragmentShader = shader.fragmentShader.replace(
        'gl_FragColor = vec4( outgoingLight, alpha );',
        [
          '// 压掉反射带进来的灰绿，向纸上的水色靠拢',
          'outgoingLight = mix( vec3( 0.404, 0.435, 0.435 ), outgoingLight, 0.24 );',
          '{',
          '\tfloat wl = dot( outgoingLight, vec3( 0.299, 0.587, 0.114 ) );',
          '\toutgoingLight = mix( vec3( wl ), outgoingLight, 0.45 );',
          '}',
          '// 江面四边一起化开：首尾方向 + 两岸方向，都不留矩形硬边',
          'float wFar = 1.0 - smoothstep( -505.0, -400.0, worldPosition.z );', // 远端
          'float wNear = smoothstep( 400.0, 505.0, worldPosition.z );',        // 近端
          'float wz = max( wFar, wNear );',
          'float ax = abs( worldPosition.x + 96.0 );',
          'float wx = smoothstep( 132.0, 149.0, ax );',
          'float wEdge = clamp( max( wz, wx ), 0.0, 1.0 );',
          'wEdge = wEdge * wEdge * ( 3.0 - 2.0 * wEdge );',
          'gl_FragColor = vec4( outgoingLight, alpha * ( 1.0 - wEdge ) );',
        ].join('\n\t\t\t\t\t'),
      )
    }

    water.material.uniforms.alpha.value = 0.94
    water.material.transparent = true
    water.material.depthWrite = false
    water.rotation.x = -Math.PI / 2
    water.position.set(-96, -2.6, 20)
    water.renderOrder = 2
    sceneView.scene.add(water)
  }

  // 江上小舟：乌篷船数只，缓缓漂移、轻晃
  const BOATS = [
    { x: -104, z: 232, a: 0.10, s: 1.45, sp: 3.2 },
    { x: -120, z: 96, a: -0.22, s: 1.15, sp: -2.4 },
    { x: -76, z: -54, a: 0.06, s: 1.30, sp: 2.8 },
    { x: -110, z: -176, a: 0.26, s: 1.05, sp: -3.0 },
    { x: -88, z: 316, a: -0.08, s: 1.20, sp: 2.2 },
  ]
  let boats = null

  const makeBoat = (s) => {
    // 真实比例：一单位≈12m，乌篷船二三十米长
    const L = 2.6 * s
    const W = 0.74 * s
    const H = 0.30 * s
    const g = new THREE.Group()
    const hullGeo = new THREE.BoxGeometry(L, H, W, 10, 1, 1)
    const p = hullGeo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const t = Math.abs(x) / (L * 0.5)
      // 船首船尾收窄翘起，中段吃水深
      p.setZ(i, p.getZ(i) * (1 - Math.pow(t, 1.8) * 0.82))
      if (p.getY(i) > 0) p.setY(i, p.getY(i) + t * t * H * 1.5)
      else p.setY(i, p.getY(i) + t * t * H * 0.7)
    }
    hullGeo.computeVertexNormals()
    const hull = new THREE.Mesh(hullGeo, new THREE.MeshBasicMaterial({ color: 0x3b423b }))
    g.add(hull)
    // 乌篷：半圆筒
    const canopyGeo = new THREE.CylinderGeometry(W * 0.42, W * 0.42, L * 0.42, 10, 1, true, 0, Math.PI)
    canopyGeo.rotateZ(Math.PI / 2)
    const canopy = new THREE.Mesh(canopyGeo, new THREE.MeshBasicMaterial({
      color: 0x1f2321, side: THREE.DoubleSide,
    }))
    canopy.position.set(-L * 0.04, H * 0.95, 0)
    g.add(canopy)
    // 竹篙
    const pole = new THREE.Mesh(
      new THREE.BoxGeometry(L * 0.62, 0.28 * s, 0.28 * s),
      new THREE.MeshBasicMaterial({ color: 0x3a3630 }),
    )
    pole.position.set(L * 0.34, H * 1.15, W * 0.24)
    pole.rotation.z = -0.22
    g.add(pole)
    return g
  }

  const addBoats = () => {
    boats = BOATS.map((b) => {
      const g = makeBoat(b.s)
      g.position.set(b.x, -2.1, b.z)
      // 船身长轴沿江（z 向），船头指向行进方向
      g.rotation.y = b.sp > 0 ? -Math.PI / 2 : Math.PI / 2
      sceneView.scene.add(g)
      return { g, b, t: Math.random() * Math.PI * 2 }
    })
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
      // 地形外轮廓：四周一圈渐隐，避免看见模型硬边
      root.updateWorldMatrix(true, true)
      const box = new THREE.Box3().setFromObject(root)
      const edgeU = {
        uBMin: { value: new THREE.Vector2(box.min.x, box.min.z) },
        uBMax: { value: new THREE.Vector2(box.max.x, box.max.z) },
        uEdge: { value: 130 },
      }
      root.traverse((obj) => {
        if (!obj.isMesh) return
        obj.castShadow = false
        obj.receiveShadow = false
        // 顶点色直读偏暗，做一次提蒙（近似 Blender 色调映射）后交回着色
        const mat = new THREE.MeshBasicMaterial({
          vertexColors: true,
          side: THREE.DoubleSide,
          depthWrite: true,
          transparent: true,
          color: 0xffffff,
        })
        mat.onBeforeCompile = (shader) => {
          Object.assign(shader.uniforms, edgeU)
          shader.vertexShader = 'varying vec3 vWP;\n' + shader.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\n\tvWP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;',
          )
          shader.fragmentShader = 'varying vec3 vWP;\n'
            + 'uniform vec2 uBMin;\nuniform vec2 uBMax;\nuniform float uEdge;\n'
            + shader.fragmentShader.replace(
              '#include <color_fragment>',
              [
                '#include <color_fragment>',
                '{',
                '\tvec3 c = diffuseColor.rgb;',
                '\tfloat l = dot( c, vec3( 0.299, 0.587, 0.114 ) );',
                '\tc = pow( c, vec3( 0.55 ) );',            // 提亮，抵掉顶点色偏暗
                '\tc = mix( vec3( l ), c, 0.66 );',         // 降饱和，向墨色靠
                '\tc = mix( c, vec3( 0.855, 0.867, 0.807 ), 0.08 );', // 纸上留白感
                '\tc = pow( c, vec3( 1.16 ) );',            // 收对比，压住灰
                '\tdiffuseColor.rgb = c;',
                '}',
              ].join('\n'),
            ).replace(
              '#include <colorspace_fragment>',
              [
                '// 地块边界化开：四边按距离长渐变，再叠一层由中心向外的椭圆晕开',
                'float fx = smoothstep( 0.0, uEdge, vWP.x - uBMin.x )',
                '         * smoothstep( 0.0, uEdge, uBMax.x - vWP.x );',
                'float fz = smoothstep( 0.0, uEdge, vWP.z - uBMin.y )',
                '         * smoothstep( 0.0, uEdge, uBMax.y - vWP.z );',
                'vec2 ctr = ( uBMin + uBMax ) * 0.5;',
                'vec2 halfSize = ( uBMax - uBMin ) * 0.5;',
                'float rr = length( ( vWP.xz - ctr ) / halfSize );',
                'float radial = 1.0 - smoothstep( 0.86, 1.02, rr );',
                'float fEdge = clamp( fx * fz, 0.0, 1.0 ) * radial;',
                'gl_FragColor.a *= fEdge * fEdge * ( 3.0 - 2.0 * fEdge );',
                '#include <colorspace_fragment>',
              ].join('\n'),
            )
        }
        obj.material = mat
      })
      sceneView.scene.add(root)
      addAnnotations()
      addWater()
      addBoats()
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
    if (boats) {
      boats.forEach((o) => {
        o.t += delta
        o.g.position.z += o.b.sp * delta
        if (o.g.position.z > 460) o.g.position.z = -460
        if (o.g.position.z < -460) o.g.position.z = 460
        // 顺着江心缓弯横移，不贴岸
        o.g.position.x = o.b.x + Math.sin(o.g.position.z * 0.012 + o.t * 0.2) * 3.2
        o.g.position.y = -2.1 + Math.sin(o.t * 1.3) * 0.32
        // 船艏随流向微摆
        o.g.rotation.y = (o.b.sp > 0 ? -Math.PI / 2 : Math.PI / 2) + Math.sin(o.t * 0.7) * 0.03
        o.g.rotation.z = Math.sin(o.t * 0.9) * 0.035
      })
    }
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
  background: #dfe0d3;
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
    radial-gradient(120% 96% at 50% 46%, rgba(223, 224, 211, 0) 52%, rgba(110, 118, 102, 0.16) 100%),
    linear-gradient(180deg, rgba(176, 182, 164, 0.14), rgba(223, 224, 211, 0) 22%);
}
/* 上缘雾：远处江天化入纸白 */
.mist-top {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(180deg,
    rgba(223, 224, 211, 0.94) 0%,
    rgba(223, 224, 211, 0.74) 8%,
    rgba(223, 224, 211, 0.40) 16%,
    rgba(223, 224, 211, 0.16) 26%,
    rgba(223, 224, 211, 0) 38%);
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
  background: #dfe0d3;
  color: rgba(78, 86, 72, 0.72);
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
























