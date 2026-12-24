<template>
  <div class="ink-stage">
    <div ref="container" class="ink-canvas"></div>

    <!-- 纸纹与暗角：国画纸质感，纯 DOM 叠加 -->
    <div class="paper-grain"></div>
    <div class="paper-vignette"></div>

    <!-- 题款与朱印：文字不建模，全部用 DOM 叠在画面右上 -->
    <div class="ink-inscription">
      <div class="ink-title">{{ t('inkLandscape.inscription') }}</div>
      <div class="ink-seal">
        <span>{{ t('inkLandscape.seal') }}</span>
      </div>
    </div>

    <header class="ink-head">
      <p class="eyebrow">INK LANDSCAPE · AUTUMN RIVER</p>
      <h1>{{ t('inkLandscape.title') }}</h1>
    </header>

    <p class="ink-tip">{{ t('inkLandscape.hint') }}</p>

    <div class="ink-loading" :class="{ 'is-done': !loading }">
      <!-- 墨晕滤镜：turbulence 位移让圆形墨点炸成不规则的宣纸渗染 -->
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
      <em>{{ t('inkLandscape.loading') }}</em>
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

// 分区标注锚点（Three 世界坐标），文案来自 i18n
const ANNO_LIST = [
  { key: 'mountain', pos: [-27.8, 4.5, -220], label: 'annoMountain', sub: 'annoMountainSub' },
  { key: 'village', pos: [-67.4, 17.1, -56], label: 'annoVillage' },
  { key: 'water', pos: [10, -9.4, -84], label: 'annoWater', sub: 'annoWaterSub' },
  { key: 'boat', pos: [-6, 10, -44], label: 'annoBoat' },
  { key: 'shoal', pos: [74.8, -5.2, -126], label: 'annoShoal' },
]

let sceneView = null
let alive = true
let onResize = null

const MODEL_URL = `${import.meta.env.BASE_URL}models/ink-landscape/autumn-river-v2.glb`
const WATER_NORMAL_URL = `${import.meta.env.BASE_URL}3d/textures/waternormals.png`

// 三群大雁：圆心 / 高度 / 半径 / 椭圆压扁 / 角速度（负号反向盘旋）
// 高度按 14° 俯角的正交画幅反推，太高会飞出画面上沿
const FLOCKS = [
  { cx: -22, cy: 40, cz: -148, r: 32, squash: 0.52, speed: 0.085, n: 17 },
  { cx: 36, cy: 45, cz: -134, r: 24, squash: 0.58, speed: -0.11, n: 13 },
  { cx: -56, cy: 34, cz: -166, r: 27, squash: 0.46, speed: 0.068, n: 12 },
]
const GEESE_COUNT = FLOCKS.reduce((s, f) => s + f.n, 0)

const options = {
  bgColor: 0xe7ddce,
  environment: false,
  shadowMapEnabled: false,
  camera: { fov: 30, near: 0.1, far: 3000 },
  floor: { enabled: false },
  floorReflection: { enabled: false },
  ambLight: { enabled: false },
  hemiLight: { enabled: false },
  dirLight: { enabled: false },
  fog: { enabled: true, type: 'Fog', color: 0xe7ddce, near: 300, far: 640 },
  control: {
    enabled: true,
    enableDamping: true,
    dampingFactor: 0.08,
    enablePan: true,
    enableZoom: true,
    minDistance: 10,
    maxDistance: 1000,
    // 机位俯角约 76°，允许小幅环绕以免破坏散点构图
    minAzimuthAngle: -0.10,
    maxAzimuthAngle: 0.10,
    minPolarAngle: Math.PI * 0.30,
    maxPolarAngle: Math.PI * 0.45,
  },
  // 后期只留 SMAA 抗锯齿，其余通道关掉以保水墨纯净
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

onMounted(() => {
  sceneView = new SceneView(container.value, options)
  const { renderer, controls } = sceneView

  renderer.toneMapping = THREE.NoToneMapping
  renderer.outputColorSpace = THREE.SRGBColorSpace

  // 与 Blender 完全对齐：正交画幅宽 172、俯角 14°、机位同参数
  const ORTHO_W = 172
  const TARGET = new THREE.Vector3(0, 8, -120)
  let orthoCam = null

  // 标注交给 SceneView 文本层（CSS2DObject），锚点即世界坐标，投影由组件每帧结算
  const addAnnotations = () => {
    ANNO_LIST.forEach((item) => {
      const el = document.createElement('div')
      el.className = 'ink-anno-item'
      const label = document.createElement('span')
      label.className = 'ink-anno-label'
      label.textContent = t(`inkLandscape.${item.label}`)
      el.appendChild(label)
      if (item.sub) {
        const sub = document.createElement('span')
        sub.className = 'ink-anno-sub'
        sub.textContent = t(`inkLandscape.${item.sub}`)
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

  const applyOrtho = () => {
    const el = container.value
    if (!el) return
    // 画布始终铺满视口，不再按比例压扁
    el.style.height = ''
    el.style.top = ''
    el.style.bottom = ''
    el.style.transform = ''

    const aspect = window.innerWidth / Math.max(window.innerHeight, 1)
    const targetAspect = 16 / 9
    // 画幅按 16:9 构图 contain：短边定尺寸，长边外扩多看到画幅外的纸色
    let halfW
    let halfH
    if (aspect >= targetAspect) {
      halfH = ORTHO_W / 2 / targetAspect
      halfW = halfH * aspect
    } else {
      halfW = ORTHO_W / 2
      halfH = halfW / aspect
    }
    if (!orthoCam) {
      orthoCam = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, 1, 1200)
      orthoCam.position.set(0, 68.5, 122.5)
      orthoCam.lookAt(TARGET)
      orthoCam.updateProjectionMatrix()
      // 用 setCamera 同步 renderPass，否则后期管线还停在旧透视机位
      sceneView.setCamera(orthoCam)
      if (controls) {
        controls.object = orthoCam
        controls.target.copy(TARGET)
        // 正交相机的 min/maxDistance 不生效，缩放只认 zoom
        controls.minZoom = 0.62
        controls.maxZoom = 5.0
        // 平移限制在以初始 target 为心的球内，避免拖出画面主体
        const MAX_PAN = 92
        const panOffset = new THREE.Vector3()
        const pullBack = new THREE.Vector3()
        controls.addEventListener('change', () => {
          panOffset.copy(controls.target).sub(TARGET)
          const len = panOffset.length()
          if (len <= MAX_PAN) return
          // 超出就沿原方向拉回到球面，相机与 target 同步位移以保持视角不变
          pullBack.copy(panOffset).multiplyScalar(MAX_PAN / len).add(TARGET).sub(controls.target)
          controls.target.add(pullBack)
          orthoCam.position.add(pullBack)
        })
        controls.update()
      }
    } else {
      orthoCam.left = -halfW
      orthoCam.right = halfW
      orthoCam.top = halfH
      orthoCam.bottom = -halfH
      // 画幅以 left/right 为准重算，zoom 只保留用户的缩放并夹在允许范围内
      orthoCam.zoom = THREE.MathUtils.clamp(orthoCam.zoom, 0.62, 5.0)
      orthoCam.updateProjectionMatrix()
    }
    // 容器尺寸刚改完，等一帧让 SceneView 把渲染尺寸对上
    setTimeout(() => {
      if (sceneView) sceneView.resizeView()
    }, 60)
  }

  applyOrtho()
  onResize = applyOrtho
  window.addEventListener('resize', onResize)

  // 加载完成后的飞入：正交机位靠画幅收束 + 机位归位做出由远及近的推进感
  const FLY_MS = 3000
  const FLY_FROM = new THREE.Vector3(96, 252, 392)
  const FLY_W = 660
  const HOME = new THREE.Vector3(0, 68.5, 122.5)

  const startFlyIn = () => {
    if (!orthoCam) return
    orthoCam.position.copy(FLY_FROM)
    const total = FLY_FROM.distanceTo(HOME)
    sceneView.flyTo(
      orthoCam.position,
      { x: HOME.x, y: HOME.y, z: HOME.z },
      FLY_MS,
      (v) => {
        // 位移进度即画幅进度，两者同步收束才不会出现"先冲后缩"的错位
        const e = 1 - v.distanceTo(HOME) / total
        const w = FLY_W + (ORTHO_W - FLY_W) * e
        const aspect = window.innerWidth / Math.max(window.innerHeight, 1)
        // 与 applyOrtho 同口径的 16:9 contain
        let hw
        let hh
        if (aspect >= 16 / 9) {
          hh = w / 2 / (16 / 9)
          hw = hh * aspect
        } else {
          hw = w / 2
          hh = hw / aspect
        }
        orthoCam.top = hh
        orthoCam.bottom = -hh
        orthoCam.left = -hw
        orthoCam.right = hw
        orthoCam.zoom = 1
        orthoCam.updateProjectionMatrix()
      },
      TWEEN.Easing.Cubic.InOut
    ).then(() => setTimeout(applyOrtho, 0))
  }

  // ===== 大雁群 / 水面：每帧更新用到的句柄与共享时钟 =====
  const uTime = { value: 0 }
  const clock = new THREE.Clock()
  const dummy = new THREE.Object3D()
  const tmpEuler = new THREE.Euler()
  let geese = null
  let geeseData = []
  let water = null

  // 头朝 +z，两翼向后张开成"人"字，翼尖靠相位上下摆
  const addGeese = () => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      0, 0, 0.42,
      -0.09, 0, -0.02, 0.09, 0, -0.02,
      -1.02, 0, -0.64, 1.02, 0, -0.64,
    ]), 3))
    geo.setIndex([0, 1, 3, 0, 4, 2])

    const phases = new Float32Array(GEESE_COUNT)
    for (let i = 0; i < GEESE_COUNT; i++) phases[i] = Math.random() * Math.PI * 2
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1))

    const mat = new THREE.MeshBasicMaterial({
      color: 0x3d4441,
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uTime
      sh.vertexShader = sh.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float uTime;\nattribute float aPhase;',
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\ntransformed.y += abs(position.x) * sin(uTime * 5.6 + aPhase) * 0.55;',
        )
    }

    geeseData = []
    FLOCKS.forEach((f) => {
      for (let i = 0; i < f.n; i++) {
        const ratio = i / Math.max(f.n - 1, 1)
        geeseData.push({
          cx: f.cx,
          cz: f.cz,
          cy: f.cy + (Math.random() - 0.5) * 4.5,
          r: f.r * (0.68 + Math.random() * 0.46),
          squash: f.squash,
          speed: f.speed * (0.85 + Math.random() * 0.3),
          phase: ratio * Math.PI * 1.7 + Math.random() * 0.4,
          scale: 0.85 + Math.random() * 0.5,
          bob: Math.random() * Math.PI * 2,
        })
      }
    })

    geese = new THREE.InstancedMesh(geo, mat, GEESE_COUNT)
    geese.frustumCulled = false
    sceneView.scene.add(geese)
  }

  const updateGeese = (elapsed) => {
    if (!geese) return
    for (let i = 0; i < geeseData.length; i++) {
      const g = geeseData[i]
      const a = g.phase + elapsed * g.speed
      dummy.position.set(
        g.cx + Math.cos(a) * g.r,
        g.cy + Math.sin(elapsed * 0.55 + g.bob) * 0.9,
        g.cz + Math.sin(a) * g.r * g.squash,
      )
      // 头朝切线，再向圆心侧倾，否则近乎平视会把翼展看扁成一条线
      const yaw = Math.atan2(-Math.sin(a) * g.speed, Math.cos(a) * g.squash * g.speed)
      dummy.quaternion.setFromEuler(tmpEuler.set(0, yaw, 0))
      dummy.rotateZ(-Math.sign(g.speed) * 1.15)
      dummy.scale.setScalar(g.scale)
      dummy.updateMatrix()
      geese.setMatrixAt(i, dummy.matrix)
    }
    geese.instanceMatrix.needsUpdate = true
  }

  // 官方 Water 完全接管模型水面：范围同 SM_water，四周边缘淡出成纸色留白
  const addWater = () => {
    const tex = new THREE.TextureLoader().load(WATER_NORMAL_URL)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(9, 5)

    // 平面 z 从 260 铺到 -300（近端越过画幅下沿），保证画面底部满水，淡出全落在画布外
    water = new Water(new THREE.PlaneGeometry(748, 560, 1, 1), {
      // 低分辨率反射图自带模糊，避免掠射角下把山影采成硬横带
      textureWidth: 256,
      textureHeight: 256,
      waterNormals: tex,
      sunDirection: new THREE.Vector3(0.2, 0.92, 0.34).normalize(),
      sunColor: 0xe9e8e3,
      // 取 SM_water 顶点色 C_WATER(0.892,0.884,0.868) 的 sRGB 值，冷灰白
      waterColor: 0xe3e2dd,
      distortionScale: 0.12,
      fog: false,
    })
    water.material.uniforms.size.value = 12.0

    // 反射会把山体青绿带进水面、四周边缘还要淡出成纸色，都要改 shader 输出
    water.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        'gl_FragColor = vec4( outgoingLight, alpha );',
        [
          '// 向纸上的水色靠拢，压掉反射带来的灰绿与偏暗',
          'outgoingLight = mix( vec3( 0.631, 0.636, 0.651 ), outgoingLight, 0.35 );',
          '// 平面范围 x ±374 / z 260..-300，中心 (0,-20)；按到四边的归一化距离淡出，消掉矩形硬边',
          'float nz = ( worldPosition.z + 20.0 ) / 280.0;',
          'float fadeFar = smoothstep( 0.55, 1.0, -nz );',
          'float fadeNear = smoothstep( 0.90, 1.0, nz );',
          'float fadeSide = smoothstep( 0.88, 1.0, abs( worldPosition.x ) / 374.0 );',
          'float edgeFade = max( max( fadeFar, fadeSide ), fadeNear );',
          'gl_FragColor = vec4( outgoingLight, alpha * ( 1.0 - edgeFade ) );',
        ].join('\n\t\t\t\t\t'),
      )
    }

    water.material.uniforms.alpha.value = 0.92
    water.material.transparent = true
    water.material.depthWrite = false
    water.rotation.x = -Math.PI / 2
    water.position.set(0, 0.15, -20)
    water.renderOrder = 2
    sceneView.scene.add(water)
  }

  // ===== 烟囱与炊烟：囱体按房屋包围盒自动定位，烟用屏幕对齐粒子 =====
  const CHIMNEY_POS = []
  const SMOKING = new Set(['L1', 'L3', 'R1'])
  let smoke = null

  const makePuffTexture = () => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d')
    const grad = g.createRadialGradient(32, 32, 1, 32, 32, 31)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.45, 'rgba(255,255,255,0.88)')
    grad.addColorStop(0.78, 'rgba(252,250,245,0.28)')
    grad.addColorStop(1, 'rgba(250,248,242,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c)
  }

  const addChimneys = (root) => {
    root.updateMatrixWorld(true)
    const boxes = {}
    root.traverse((o) => {
      const m = /^SM_house_(\w+)_(body|roof)$/.exec(o.name)
      if (!m) return
      boxes[m[1]] = boxes[m[1]] || {}
      boxes[m[1]][m[2]] = new THREE.Box3().setFromObject(o)
    })

    const shaftMat = new THREE.MeshBasicMaterial({ color: 0x4d524d })
    const capMat = new THREE.MeshBasicMaterial({ color: 0x33382f })
    const group = new THREE.Group()
    CHIMNEY_POS.length = 0

    Object.keys(boxes).forEach((key, i) => {
      const { body, roof } = boxes[key]
      if (!body || !roof) return
      const side = i % 2 ? 1 : -1
      const cx = (body.min.x + body.max.x) / 2
      const cz = (body.min.z + body.max.z) / 2
      const x = cx + side * ((roof.max.x - roof.min.x) / 2) * 0.44
      const z = cz + side * 0.6
      const base = body.max.y - 1
      const top = roof.max.y + 1.7

      const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.5, top - base, 1.5), shaftMat)
      shaft.position.set(x, (base + top) / 2, z)
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 2.1), capMat)
      cap.position.set(x, top + 0.1, z)
      group.add(shaft, cap)

      // 只留三处炊烟：左村两栋 + 右村一栋，其余烟囱静默
      if (SMOKING.has(key)) {
        CHIMNEY_POS.push(new THREE.Vector3(x, top + 0.4, z))
      }
    })

    sceneView.scene.add(group)
  }

  const addSmoke = () => {
    const count = CHIMNEY_POS.length
    if (!count) return
    const per = 26
    const total = count * per
    const origins = new Float32Array(total * 3)
    const seeds = new Float32Array(total)
    for (let i = 0; i < total; i++) {
      const p = CHIMNEY_POS[i % count]
      origins[i * 3] = p.x
      origins[i * 3 + 1] = p.y
      origins[i * 3 + 2] = p.z
      seeds[i] = Math.random()
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(origins.slice(), 3))
    geo.setAttribute('aOrigin', new THREE.BufferAttribute(origins, 3))
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))

    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: uTime, uPx: { value: 1 }, uTex: { value: makePuffTexture() } },
      // 粒子在着色器里自己算上升与扩散，正交相机下按像素/世界单位换算尺寸
      vertexShader: [
        'uniform float uTime;',
        'uniform float uPx;',
        'attribute vec3 aOrigin;',
        'attribute float aSeed;',
        'varying float vLife;',
        'void main() {',
        '\tfloat life = fract( uTime * 0.13 + aSeed );',
        '\tvLife = life;',
        '\tvec3 p = aOrigin;',
        '\tp.x += life * 9.5 + sin( aSeed * 6.28 + life * 3.4 ) * 2.6 * life;',
        '\tp.z += life * 3.2 + cos( aSeed * 4.7 + life * 2.6 ) * 1.8 * life;',
        '\tp.y += life * 10.5 + life * life * 4.0;',
        '\tgl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 );',
        '\tgl_PointSize = mix( 2.2, 14.5, life ) * uPx;',
        '}',
      ].join('\n'),
      fragmentShader: [
        'uniform sampler2D uTex;',
        'varying float vLife;',
        'void main() {',
        '\tvec4 tex = texture2D( uTex, gl_PointCoord );',
        '\tfloat fade = smoothstep( 0.0, 0.10, vLife ) * ( 1.0 - smoothstep( 0.45, 1.0, vLife ) );',
        '\tvec3 col = mix( vec3( 0.80, 0.80, 0.78 ), vec3( 0.99, 0.98, 0.95 ), pow( tex.a, 0.55 ) );',
        '\tgl_FragColor = vec4( col, tex.a * fade * 0.72 );',
        '}',
      ].join('\n'),
      transparent: true,
      depthWrite: false,
    })

    smoke = new THREE.Points(geo, mat)
    smoke.frustumCulled = false
    smoke.renderOrder = 3
    sceneView.scene.add(smoke)
  }

  // 兜底：重模型在弱设备上加载慢，超时也先揭开画面（须先声明，回调里会引用）
  const loadGuard = setTimeout(() => { if (alive) loading.value = false }, 9000)

  sceneView.loadGLB(
    MODEL_URL,
    (gltf) => {
      if (!alive) return
      const root = gltf.scene
      // 水墨平涂：墨色浓淡直接取顶点色；_ol 为勾边壳，只留轮廓
      root.traverse((obj) => {
        if (!obj.isMesh) return
        // 模型水面连同 170 条墨笔水纹一起交给 Water，避免两套波纹打架
        if (obj.name.startsWith('SM_water')) {
          obj.visible = false
          return
        }
        obj.castShadow = false
        obj.receiveShadow = false
        obj.frustumCulled = false
        if (obj.name.endsWith('_ol')) {
          obj.material = new THREE.MeshBasicMaterial({
            color: 0x3a3f3c,
            side: THREE.FrontSide,
          })
          obj.renderOrder = 1
        } else {
          obj.material = new THREE.MeshBasicMaterial({
            vertexColors: true,
            side: THREE.DoubleSide,
            depthWrite: true,
          })
        }
      })
      sceneView.scene.add(root)
      addAnnotations()
      addGeese()
      addWater()
      addChimneys(root)
      addSmoke()
      loading.value = false
      clearTimeout(loadGuard)
      startFlyIn()
    },
    undefined,
    () => {
      if (alive) loading.value = false
      clearTimeout(loadGuard)
    }
  )

  // 大雁盘旋 + 水面流动：走组件的每帧回调，不自建渲染循环
  sceneView.animateCallback = (delta) => {
    const elapsed = clock.getElapsedTime()
    uTime.value = elapsed
    updateGeese(elapsed)
    if (water) water.material.uniforms.time.value += delta * 0.28
    // 正交相机：把世界单位换算成绘制缓冲像素，缩放时烟团尺寸才跟着镜头走
    if (smoke) {
      const px = sceneView.renderer.domElement.height / 2
      smoke.material.uniforms.uPx.value = px * sceneView.camera.projectionMatrix.elements[5]
    }
  }

  // 拖动/缩放后标注要跟着机位重算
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
/* 纸边微暗，模拟画心 */
.paper-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(120% 96% at 50% 46%, rgba(255, 250, 240, 0) 52%, rgba(150, 130, 100, 0.16) 100%),
    linear-gradient(180deg, rgba(206, 196, 176, 0.14), rgba(255, 252, 245, 0) 22%);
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
/* 宣纸纤维压在墨迹上，让晕染有纸感 */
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
/* 三滴墨错落砸下，各自晕开成团 */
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
  /* 正片叠底让墨真正吃进纸里，而不是浮在上面的灰雾 */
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
/* 墨气散去时，纸上浮出一层远山剪影 */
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
