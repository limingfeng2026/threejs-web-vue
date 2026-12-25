import * as THREE from 'three'

// 四季共用的 uniform：每季 0→1 的进度
export const seasonU = {
  uSpring: { value: 0 },
  uSummer: { value: 0 },
  uAutumn: { value: 0 },
  uWinter: { value: 0 },
}

// 四季宣纸底色：纸、雾、清屏一起换
export const SEASON_PAPER = {
  spring: 0xdfe7cf,
  summer: 0xf6e6c6,
  autumn: 0xf0e1bd,
  winter: 0xf2f6fa,
}

// 雾的远近也跟着季节走：夏冬放宽，免得整幅糊成一片灰
export const SEASON_FOG = {
  spring: { near: 760, far: 2050 },
  summer: { near: 900, far: 2600 },
  autumn: { near: 780, far: 2100 },
  winter: { near: 960, far: 2800 },
}

// 季节着色：叶色只落在叶片上（uLeaf 网格 + 顶点色亮度/偏绿度判叶），夏冬作用于全场景
export const SEASON_GLSL = [
  'uniform float uSpring;',
  'uniform float uSummer;',
  'uniform float uAutumn;',
  'uniform float uWinter;',
  'uniform float uLeaf;',
  'vec3 seasonTint( vec3 col, vec3 dye, vec3 hue, float l, float lr ) {',
  '  float gr = ( hue.g - hue.r ) / max( hue.g, 0.001 );', // 叶片偏绿、枝干偏中性
  '  float leaf = uLeaf * clamp( smoothstep( 0.024, 0.030, lr ) + smoothstep( 0.02, 0.08, gr ), 0.0, 1.0 );',
  '  vec3 sp = normalize( vec3( 0.55, 0.84, 0.44 ) );',
  '  float warmHue = smoothstep( 0.12, 0.45, hue.r - max( hue.g, hue.b ) );',
  // 春：叶片转绿
  '  if ( uSpring > 0.001 && leaf > 0.001 ) {',
  '    float k = clamp( uSpring, 0.0, 1.0 ) * leaf;',
  '    vec3 base = mix( col, dye, k * 0.62 );',
  '    vec3 green = clamp( vec3( inkLift( l ) ) * sp * 1.02, 0.0, 1.0 );',
  '    green = mix( green, vec3( l ), smoothstep( 0.86, 0.99, l ) * 0.92 );',
  '    float g = smoothstep( 0.55, 0.99, dot( normalize( hue ), sp ) );',
  '    col = mix( base, green, clamp( k * ( 0.20 + 0.55 * g + 0.85 * warmHue ), 0.0, 1.0 ) );',
  '  }',
  // 夏：烈阳把整幅压向橙黄
  '  if ( uSummer > 0.001 ) {',
  '    float k = clamp( uSummer, 0.0, 1.0 );',
  // 只在原色上偏暖，别把整幅洗成一层灰雾
  '    vec3 warm = col * vec3( 1.07, 1.00, 0.78 );',
  '    float wl = dot( warm, vec3( 0.299, 0.587, 0.114 ) );',
  '    warm = mix( vec3( wl ), warm, 1.18 );',
  '    warm = mix( warm, warm * warm * ( 3.0 - 2.0 * warm ), 0.32 );',
  '    col = mix( col, warm, k * 0.62 );',
  '  }',
  // 秋：叶片转黄，且黄得透亮
  '  if ( uAutumn > 0.001 && leaf > 0.001 ) {',
  '    float k = clamp( uAutumn, 0.0, 1.0 ) * leaf;',
  '    vec3 base = mix( col, dye, k * 0.55 );',
  '    vec3 gold = mix( vec3( 0.66, 0.24, 0.07 ), vec3( 0.96, 0.55, 0.15 ), smoothstep( 0.05, 0.30, l ) );',
  '    gold = mix( gold, vec3( l ), smoothstep( 0.88, 0.99, l ) * 0.90 );',
  '    col = mix( base, gold, clamp( k * 0.95, 0.0, 1.0 ) );',
  '  }',
  // 秋：山丘与地面跟着压向土黄；叶子已单独上色，这里少染一点免得发糊
  '  if ( uAutumn > 0.001 ) {',
  '    float k = clamp( uAutumn, 0.0, 1.0 ) * ( 1.0 - leaf * 0.82 );',
  '    vec3 warm = col * vec3( 1.30, 0.96, 0.36 );',
  // 再往黄褐方向压一点，但不抽灰度，保住山体的浓淡层次
  '    float wl = dot( warm, vec3( 0.299, 0.587, 0.114 ) );',
  '    warm = mix( warm, mix( vec3( wl ), warm, 1.24 ), 0.64 );',
  '    warm = mix( warm, vec3( wl ) * vec3( 1.18, 1.00, 0.44 ), 0.34 );',
  '    col = mix( col, clamp( warm, 0.0, 1.0 ), k * 0.95 );',
  '  }',
  // 冬：铺一层雪，暗处留一点墨
  '  if ( uWinter > 0.001 ) {',
  '    float k = clamp( uWinter, 0.0, 1.0 );',
  // 先去色再铺雪，不然树冠会是一片粉；雪别铺太厚，留墨线
  '    col = mix( col, vec3( dot( col, vec3( 0.299, 0.587, 0.114 ) ) ), k * 0.88 );',
  '    float cover = k * ( 0.42 + 0.28 * smoothstep( 0.10, 0.64, l ) );',
  '    col = mix( col, vec3( 0.97, 0.975, 0.985 ), clamp( cover, 0.0, 0.72 ) );',
  '    col = mix( col, vec3( 0.17 ), k * 0.26 * ( 1.0 - smoothstep( 0.04, 0.30, l ) ) );',
  '    col = mix( col, col * col * ( 3.0 - 2.0 * col ), k * 0.22 );',
  '  }',
  '  return col;',
  '}',
].join('\n')

// 春：雨滴贴图（细长渐变雨丝，近大远小交给点尺寸）
const makeRainAtlas = () => {
  const S = 64
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const g = c.getContext('2d')
  // 方形贴图里画一根极细的雨丝：点精灵是方的，丝只占中间窄窄一条
  const grd = g.createLinearGradient(0, 0, 0, S)
  grd.addColorStop(0, 'rgba(255,255,255,0)')
  grd.addColorStop(0.2, 'rgba(255,255,255,0.5)')
  grd.addColorStop(0.55, 'rgba(255,255,255,0.95)')
  grd.addColorStop(0.95, 'rgba(255,255,255,0.55)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.beginPath()
  g.ellipse(S / 2, S / 2, 1.15, S / 2 - 1, 0, 0, Math.PI * 2)
  g.fill()
  const tex = new THREE.CanvasTexture(c)
  tex.needsUpdate = true
  return tex
}

// 春雨落江：一圈散开的涟漪
const makeRingAtlas = () => {
  const S = 64
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const g = c.getContext('2d')
  g.strokeStyle = 'rgba(255,255,255,0.9)'
  g.lineWidth = 2.6
  g.beginPath()
  g.arc(S / 2, S / 2, S / 2 - 4, 0, Math.PI * 2)
  g.stroke()
  g.strokeStyle = 'rgba(255,255,255,0.35)'
  g.lineWidth = 1.4
  g.beginPath()
  g.arc(S / 2, S / 2, S / 2 - 11, 0, Math.PI * 2)
  g.stroke()
  const tex = new THREE.CanvasTexture(c)
  tex.needsUpdate = true
  return tex
}

// 夏日旭日：暖橙日轮 + 外晕
const makeSunAtlas = () => {
  const S = 256
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const g = c.getContext('2d')
  const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
  grd.addColorStop(0, 'rgba(255,252,238,1)')
  grd.addColorStop(0.18, 'rgba(255,240,205,0.95)')
  grd.addColorStop(0.34, 'rgba(244,186,110,0.55)')
  grd.addColorStop(0.62, 'rgba(232,150,80,0.20)')
  grd.addColorStop(1, 'rgba(230,140,70,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, S, S)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

// 秋叶贴图：枫叶轮廓 + 叶脉，白色填充交给顶点色上色
const makeLeafAtlas = () => {
  const S = 96
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const g = c.getContext('2d')
  const cx = S / 2
  const cy = S / 2
  // 五裂叶轮廓：围绕中心按半径表勾一圈
  const pts = []
  const lobes = 5
  const R = 40
  for (let i = 0; i <= 360; i += 3) {
    const a = (i * Math.PI) / 180
    const wob = 1 - 0.42 * Math.abs(Math.cos((a * lobes) / 2))
    const r = R * (0.42 + 0.58 * (1 - wob)) * (0.94 + 0.06 * Math.sin(a * 7))
    pts.push([cx + Math.cos(a - Math.PI / 2) * r, cy + Math.sin(a - Math.PI / 2) * r])
  }
  g.beginPath()
  pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
  g.fillStyle = '#ffffff'
  g.fill()
  // 叶柄
  g.strokeStyle = '#ffffff'
  g.lineWidth = 2.4
  g.beginPath()
  g.moveTo(cx, cy + 6)
  g.lineTo(cx, S - 4)
  g.stroke()
  // 叶脉：深一点，让叶片有层次
  g.strokeStyle = 'rgba(40,26,10,0.28)'
  g.lineWidth = 1.1
  for (let i = 0; i < lobes; i++) {
    const a = -Math.PI / 2 + (i - (lobes - 1) / 2) * 0.62
    g.beginPath()
    g.moveTo(cx, cy + 4)
    g.quadraticCurveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14, cx + Math.cos(a) * 30, cy + Math.sin(a) * 30)
    g.stroke()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

// 雪花贴图：六出冰晶 + 侧枝
const makeSnowAtlas = () => {
  const S = 128
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const g = c.getContext('2d')
  const cx = S / 2
  g.translate(cx, cx)
  g.strokeStyle = '#ffffff'
  g.lineCap = 'round'
  g.shadowColor = 'rgba(255,255,255,0.85)'
  g.shadowBlur = 6
  for (let i = 0; i < 6; i++) {
    g.save()
    g.rotate((i * Math.PI) / 3)
    g.lineWidth = 3.2
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(0, -52)
    g.stroke()
    // 侧枝
    g.lineWidth = 2.2
    for (const [dy, dx] of [[-24, 13], [-38, 9]]) {
      g.beginPath(); g.moveTo(0, dy); g.lineTo(dx, dy - dx * 0.85); g.stroke()
      g.beginPath(); g.moveTo(0, dy); g.lineTo(-dx, dy - dx * 0.85); g.stroke()
    }
    g.restore()
  }
  g.shadowBlur = 0
  g.fillStyle = 'rgba(255,255,255,0.95)'
  g.beginPath()
  g.arc(0, 0, 4.2, 0, Math.PI * 2)
  g.fill()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

// 粒子材质：自带旋转、逐粒尺寸与颜色，纹理用 alpha 通道
const pointsMaterial = (map) => new THREE.ShaderMaterial({
  uniforms: {
    uMap: { value: map },
    uOpacity: { value: 0 },
    uSpread: { value: 420 },
  },
  vertexShader: [
    'attribute float aSize;',
    'attribute float aRot;',
    'attribute vec3 aColor;',
    'attribute float aAlpha;',
    'uniform float uSpread;',
    'varying float vRot;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'varying float vFade;',
    'void main() {',
    '  vRot = aRot;',
    '  vColor = aColor;',
    '  vAlpha = aAlpha;',
    '  vFade = 1.0;',
    '  vec4 mv = modelViewMatrix * vec4( position, 1.0 );',
    '  vFade = smoothstep( 22.0, 110.0, -mv.z );',
    '  gl_PointSize = clamp( aSize * ( uSpread / max( 40.0, -mv.z ) ), 1.4, 58.0 );',
    '  gl_Position = projectionMatrix * mv;',
    '}',
  ].join('\n'),
  fragmentShader: [
    'uniform sampler2D uMap;',
    'uniform float uOpacity;',
    'varying float vRot;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'varying float vFade;',
    'void main() {',
    '  vec2 p = gl_PointCoord - 0.5;',
    '  float c = cos( vRot ), s = sin( vRot );',
    '  p = mat2( c, -s, s, c ) * p + 0.5;',
    '  float a = texture2D( uMap, p ).a;',
    '  if ( a < 0.04 ) discard;',
    '  gl_FragColor = vec4( vColor, a * uOpacity * vAlpha * vFade );',
    '}',
  ].join('\n'),
  transparent: true,
  depthWrite: false
})

const LEAF_COLORS = [
  [0.88, 0.33, 0.09],
  [0.72, 0.17, 0.06],
  [0.95, 0.50, 0.13],
  [0.56, 0.13, 0.05],
]

// 地形高度查询：把地形顶点落成一张粗高程图，粒子才好"落在地上"而不是穿进山里
const buildGround = (terrain) => {
  if (!terrain || !terrain.geometry) return () => 0
  const pos = terrain.geometry.attributes.position
  if (!pos) return () => 0
  terrain.updateWorldMatrix(true, false)
  const N = 96
  const minX = -520
  const maxX = 200
  const minZ = -520
  const maxZ = 460
  const cell = new Float32Array(N * N)
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(terrain.matrixWorld)
    const ix = Math.floor(((v.x - minX) / (maxX - minX)) * N)
    const iz = Math.floor(((v.z - minZ) / (maxZ - minZ)) * N)
    if (ix < 0 || ix >= N || iz < 0 || iz >= N) continue
    const k = iz * N + ix
    cell[k] = Math.max(cell[k], v.y)
  }
  return (x, z) => {
    const ix = Math.min(N - 1, Math.max(0, Math.floor(((x - minX) / (maxX - minX)) * N)))
    const iz = Math.min(N - 1, Math.max(0, Math.floor(((z - minZ) / (maxZ - minZ)) * N)))
    return cell[iz * N + ix]
  }
}

export function createSeason({ scene, terrain, getCamera }) {
  const rainDir = new THREE.Vector3()
  const groundAt = buildGround(terrain)
  // ---- 春：雨滴（点粒子，带近大远小） ----
  const RAIN_N = 6000
  const rainPos = new Float32Array(RAIN_N * 3)
  const rainCol = new Float32Array(RAIN_N * 3)
  const rainSize = new Float32Array(RAIN_N)
  const rainRot = new Float32Array(RAIN_N)
  const rainAlpha = new Float32Array(RAIN_N)
  const rainSpd = new Float32Array(RAIN_N)
  const rainHold = new Float32Array(RAIN_N)
  // 细雨：整片雨幕跟着相机走，只在眼前这一小方天里落，才看得清
  const RX = 110
  const RZ = 110
  const RH = 120
  const rainC = new THREE.Vector3()
  const rainSeed = (i, top) => {
    rainPos[i * 3] = rainC.x - RX + Math.random() * RX * 2
    rainPos[i * 3 + 1] = top ? rainC.y + RH * 0.35 : rainC.y - RH * 0.25 + Math.random() * RH * 0.6
    rainPos[i * 3 + 2] = rainC.z - RZ + Math.random() * RZ * 2
    rainCol[i * 3] = 0.30
    rainCol[i * 3 + 1] = 0.34
    rainCol[i * 3 + 2] = 0.37
    rainSize[i] = 2.2 + Math.random() * 1.6
    rainRot[i] = -0.16 + (Math.random() - 0.5) * 0.06 // 统一风偏，像斜雨
    rainAlpha[i] = 0.55 + Math.random() * 0.3
    rainSpd[i] = 86 + Math.random() * 46
    rainHold[i] = 0
  }
  for (let i = 0; i < RAIN_N; i++) rainSeed(i, false)
  const rainGeo = new THREE.BufferGeometry()
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3))
  rainGeo.setAttribute('aColor', new THREE.BufferAttribute(rainCol, 3))
  rainGeo.setAttribute('aSize', new THREE.BufferAttribute(rainSize, 1))
  rainGeo.setAttribute('aRot', new THREE.BufferAttribute(rainRot, 1))
  rainGeo.setAttribute('aAlpha', new THREE.BufferAttribute(rainAlpha, 1))
  const rainTx = makeRainAtlas()
  const rainMat = pointsMaterial(rainTx)
  rainMat.uniforms.uSpread.value = 1150
  const rain = new THREE.Points(rainGeo, rainMat)
  rain.frustumCulled = false
  rain.renderOrder = 30   // 粒子不写深度，必须最后画，否则会被透明山体盖住
  rain.visible = false
  scene.add(rain)

  // ---- 春：江面雨打涟漪 ----
  const RIP_N = 60
  const ripPos = new Float32Array(RIP_N * 3)
  const ripCol = new Float32Array(RIP_N * 3)
  const ripSize = new Float32Array(RIP_N)
  const ripRot = new Float32Array(RIP_N)
  const ripAlpha = new Float32Array(RIP_N)
  const ripT = new Float32Array(RIP_N)
  const ripSeed = (i) => {
    ripPos[i * 3] = -380 + Math.random() * 480
    ripPos[i * 3 + 1] = -2.4
    ripPos[i * 3 + 2] = -420 + Math.random() * 800
    ripCol[i * 3] = 0.55
    ripCol[i * 3 + 1] = 0.60
    ripCol[i * 3 + 2] = 0.62
    ripSize[i] = 3
    ripRot[i] = 0
    ripAlpha[i] = 0
    ripT[i] = Math.random()
  }
  for (let i = 0; i < RIP_N; i++) ripSeed(i)
  const ripGeo = new THREE.BufferGeometry()
  ripGeo.setAttribute('position', new THREE.BufferAttribute(ripPos, 3))
  ripGeo.setAttribute('aColor', new THREE.BufferAttribute(ripCol, 3))
  ripGeo.setAttribute('aSize', new THREE.BufferAttribute(ripSize, 1))
  ripGeo.setAttribute('aRot', new THREE.BufferAttribute(ripRot, 1))
  ripGeo.setAttribute('aAlpha', new THREE.BufferAttribute(ripAlpha, 1))
  const ripTx = makeRingAtlas()
  const ripMat = pointsMaterial(ripTx)
  ripMat.uniforms.uSpread.value = 420
  const ripples = new THREE.Points(ripGeo, ripMat)
  ripples.frustumCulled = false
  ripples.renderOrder = 25
  ripples.visible = false
  scene.add(ripples)

  // ---- 夏：旭日（一轮日头从远山后升起） ----
  const sunTx = makeSunAtlas()
  const sunMat = new THREE.SpriteMaterial({
    map: sunTx,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    opacity: 0,
  })
  const sun = new THREE.Sprite(sunMat)
  sun.scale.set(120, 120, 1)
  sun.position.set(-150, 0, -1450)
  sun.renderOrder = 10
  sun.visible = false
  scene.add(sun)

  // ---- 秋：落叶（每片有尺寸、旋转、颜色） ----
  const LEAF_N = 620
  const leafPos = new Float32Array(LEAF_N * 3)
  const leafCol = new Float32Array(LEAF_N * 3)
  const leafSize = new Float32Array(LEAF_N)
  const leafRot = new Float32Array(LEAF_N)
  const leafSpin = new Float32Array(LEAF_N)
  const leafSpd = new Float32Array(LEAF_N)
  const leafPhase = new Float32Array(LEAF_N)
  const leafHold = new Float32Array(LEAF_N)
  const leafSeed = (i, top) => {
    leafPos[i * 3] = -380 + Math.random() * 480
    leafPos[i * 3 + 1] = top ? 140 + Math.random() * 40 : 2 + Math.random() * 170
    leafPos[i * 3 + 2] = -400 + Math.random() * 780
    const col = LEAF_COLORS[(Math.random() * LEAF_COLORS.length) | 0]
    leafCol[i * 3] = col[0]
    leafCol[i * 3 + 1] = col[1]
    leafCol[i * 3 + 2] = col[2]
    leafSize[i] = 9 + Math.random() * 8
    leafRot[i] = Math.random() * Math.PI * 2
    leafSpin[i] = (Math.random() - 0.5) * 2.4
    leafSpd[i] = 5 + Math.random() * 8
    leafPhase[i] = Math.random() * Math.PI * 2
    leafHold[i] = 0
  }
  const leafAlphaBuf = new Float32Array(LEAF_N).fill(1)
  for (let i = 0; i < LEAF_N; i++) leafSeed(i, false)
  const leafGeo = new THREE.BufferGeometry()
  leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3))
  leafGeo.setAttribute('aColor', new THREE.BufferAttribute(leafCol, 3))
  leafGeo.setAttribute('aSize', new THREE.BufferAttribute(leafSize, 1))
  leafGeo.setAttribute('aRot', new THREE.BufferAttribute(leafRot, 1))
  leafGeo.setAttribute('aAlpha', new THREE.BufferAttribute(leafAlphaBuf, 1))
  const leafTx = makeLeafAtlas()
  const leafMat = pointsMaterial(leafTx)
  const leaves = new THREE.Points(leafGeo, leafMat)
  leaves.frustumCulled = false
  leaves.renderOrder = 30
  leaves.visible = false
  scene.add(leaves)

  // ---- 冬：雪（六出冰晶，逐粒旋转） ----
  const SNOW_N = 1500
  const snowPos = new Float32Array(SNOW_N * 3)
  const snowCol = new Float32Array(SNOW_N * 3)
  const snowSize = new Float32Array(SNOW_N)
  const snowRot = new Float32Array(SNOW_N)
  const snowSpin = new Float32Array(SNOW_N)
  const snowSpd = new Float32Array(SNOW_N)
  const snowPhase = new Float32Array(SNOW_N)
  const snowHold = new Float32Array(SNOW_N)
  const snowSeed = (i, top) => {
    snowPos[i * 3] = -400 + Math.random() * 520
    snowPos[i * 3 + 1] = top ? 185 + Math.random() * 15 : Math.random() * 200
    snowPos[i * 3 + 2] = -420 + Math.random() * 820
    const t = 0.86 + Math.random() * 0.14
    snowCol[i * 3] = t
    snowCol[i * 3 + 1] = t
    snowCol[i * 3 + 2] = Math.min(1, t + 0.03)
    snowSize[i] = 3.2 + Math.random() * 4.6
    snowRot[i] = Math.random() * Math.PI * 2
    snowSpin[i] = (Math.random() - 0.5) * 1.4
    snowSpd[i] = 8 + Math.random() * 16
    snowPhase[i] = Math.random() * Math.PI * 2
    snowHold[i] = 0
  }
  const snowAlphaBuf = new Float32Array(SNOW_N).fill(1)
  for (let i = 0; i < SNOW_N; i++) snowSeed(i, false)
  const snowGeo = new THREE.BufferGeometry()
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3))
  snowGeo.setAttribute('aColor', new THREE.BufferAttribute(snowCol, 3))
  snowGeo.setAttribute('aSize', new THREE.BufferAttribute(snowSize, 1))
  snowGeo.setAttribute('aRot', new THREE.BufferAttribute(snowRot, 1))
  snowGeo.setAttribute('aAlpha', new THREE.BufferAttribute(snowAlphaBuf, 1))
  const snowTx = makeSnowAtlas()
  const snowMat = pointsMaterial(snowTx)
  snowMat.uniforms.uSpread.value = 240
  const snow = new THREE.Points(snowGeo, snowMat)
  snow.frustumCulled = false
  snow.renderOrder = 30
  snow.visible = false
  scene.add(snow)

  const state = { spring: false, summer: false, autumn: false, winter: false }
  const prog = { spring: 0, summer: 0, autumn: 0, winter: 0 }

  const setSpring = (on) => { state.spring = on; return on }
  const setSummer = (on) => { state.summer = on; return on }
  const setAutumn = (on) => { state.autumn = on; return on }
  const setWinter = (on) => { state.winter = on; return on }

  const step = (key, dt, up, down) => {
    prog[key] = state[key]
      ? Math.min(1, prog[key] + dt / up)
      : Math.max(0, prog[key] - dt / down)
    return prog[key]
  }

  const update = (dt) => {
    const d = Math.min(0.05, dt)
    const ps = step('spring', d, 0.9, 0.7)
    const pm = step('summer', d, 0.9, 0.7)
    const pa = step('autumn', d, 0.9, 0.7)
    const pw = step('winter', d, 1.1, 0.8)
    seasonU.uSpring.value = ps
    seasonU.uSummer.value = pm
    seasonU.uAutumn.value = pa
    seasonU.uWinter.value = pw

    // 雨：落到地面/江面先溅一下，再回顶部
    rainMat.uniforms.uOpacity.value = 0.85 * ps
    rain.visible = ps > 0.01
    if (rain.visible) {
      const cam = typeof getCamera === 'function' ? getCamera() : null
      if (cam) {
        rainC.set(cam.position.x, cam.position.y, cam.position.z)
        cam.getWorldDirection(rainDir)
        rainC.x += rainDir.x * 70
        rainC.z += rainDir.z * 70
      }
      const arr = rainGeo.attributes.position.array
      const sz = rainGeo.attributes.aSize.array
      const al = rainGeo.attributes.aAlpha.array
      for (let i = 0; i < RAIN_N; i++) {
        const o = i * 3
        if (rainHold[i] > 0) {
          rainHold[i] -= d
          const k = Math.max(0, rainHold[i] / 0.5)
          al[i] = 1.1 * k * k
          sz[i] = 1.6 + (1 - k) * 3.2
          if (rainHold[i] <= 0) rainSeed(i, false)
          continue
        }
        arr[o + 1] -= rainSpd[i] * d
        arr[o] += rainSpd[i] * 0.18 * d
        const g = Math.max(-2.2, groundAt(arr[o], arr[o + 2]))
        if (arr[o + 1] <= g + 0.35) {
          arr[o + 1] = g + 0.35
          rainHold[i] = 0.42
          sz[i] = 1.6
          al[i] = 1.1
        } else if (
          arr[o] < rainC.x - RX || arr[o] > rainC.x + RX
          || arr[o + 2] < rainC.z - RZ || arr[o + 2] > rainC.z + RZ
          || arr[o + 1] < rainC.y - RH * 0.3
        ) {
          rainSeed(i, true)
        }
      }
      rainGeo.attributes.position.needsUpdate = true
      rainGeo.attributes.aSize.needsUpdate = true
      rainGeo.attributes.aAlpha.needsUpdate = true
    }
    // 涟漪：一圈圈撑开再消失
    ripMat.uniforms.uOpacity.value = ps
    ripples.visible = ps > 0.01
    if (ripples.visible) {
      const sz = ripGeo.attributes.aSize.array
      const al = ripGeo.attributes.aAlpha.array
      const pp = ripGeo.attributes.position.array
      for (let i = 0; i < RIP_N; i++) {
        ripT[i] += d / 1.1
        if (ripT[i] > 1) {
          ripSeed(i)
          ripT[i] = 0
        }
        const t = ripT[i]
        sz[i] = 6 + 46 * t
        al[i] = 0.55 * (1 - t) * (1 - t)
        pp[i * 3 + 1] = -2.4
      }
      ripGeo.attributes.aSize.needsUpdate = true
      ripGeo.attributes.aAlpha.needsUpdate = true
    }

    // 落叶：落到地上躺着慢慢淡去，再重新从树上飘下
    leafMat.uniforms.uOpacity.value = pa
    leaves.visible = pa > 0.01
    if (leaves.visible) {
      const p = leafGeo.attributes.position.array
      const r = leafGeo.attributes.aRot.array
      const al = leafGeo.attributes.aAlpha.array
      for (let i = 0; i < LEAF_N; i++) {
        const o = i * 3
        if (leafHold[i] > 0) {
          leafHold[i] -= d
          al[i] = Math.max(0, leafHold[i] / 3.0)
          r[i] += leafSpin[i] * 0.15 * d
          if (leafHold[i] <= 0) {
            leafSeed(i, true)
            al[i] = 1
          }
          continue
        }
        p[o + 1] -= leafSpd[i] * d
        p[o] += Math.sin(leafPhase[i] + p[o + 1] * 0.06) * 5.0 * d
        p[o + 2] += Math.cos(leafPhase[i] * 0.7 + p[o + 1] * 0.04) * 2.4 * d
        r[i] += leafSpin[i] * d
        const g = Math.max(-2.2, groundAt(p[o], p[o + 2]))
        if (p[o + 1] <= g + 0.45) {
          p[o + 1] = g + 0.45
          leafHold[i] = 3.0
        }
      }
      leafGeo.attributes.position.needsUpdate = true
      leafGeo.attributes.aRot.needsUpdate = true
      leafGeo.attributes.aAlpha.needsUpdate = true
    }

    // 雪：落地后停一会儿慢慢化掉
    snowMat.uniforms.uOpacity.value = pw * 0.95
    snow.visible = pw > 0.01
    if (snow.visible) {
      const p = snowGeo.attributes.position.array
      const r = snowGeo.attributes.aRot.array
      const al = snowGeo.attributes.aAlpha.array
      for (let i = 0; i < SNOW_N; i++) {
        const o = i * 3
        if (snowHold[i] > 0) {
          snowHold[i] -= d
          al[i] = Math.max(0, snowHold[i] / 2.2)
          r[i] += snowSpin[i] * 0.4 * d
          if (snowHold[i] <= 0) {
            snowSeed(i, true)
            al[i] = 1
          }
          continue
        }
        p[o + 1] -= snowSpd[i] * d
        p[o] += Math.sin(snowPhase[i] + p[o + 1] * 0.035) * 4.4 * d
        p[o + 2] += Math.cos(snowPhase[i] * 0.6 + p[o + 1] * 0.03) * 1.8 * d
        r[i] += snowSpin[i] * d
        const g = Math.max(-2.2, groundAt(p[o], p[o + 2]))
        if (p[o + 1] <= g + 0.4) {
          p[o + 1] = g + 0.4
          snowHold[i] = 2.2
        }
      }
      snowGeo.attributes.position.needsUpdate = true
      snowGeo.attributes.aRot.needsUpdate = true
      snowGeo.attributes.aAlpha.needsUpdate = true
    }
    // 夏：日头从远山后慢慢升起，升到约 3/4 高度停住
    sun.visible = pm > 0.01
    if (sun.visible) {
      const rise = Math.min(1, pm / 0.85)
      sun.position.y = 2 + 150 * rise * rise * (3 - 2 * rise)
      sunMat.opacity = 0.8 * rise
      const s = 130 + 55 * rise
      sun.scale.set(s, s, 1)
    }
  }

  const dispose = () => {
    scene.remove(rain, ripples, leaves, snow, sun)
    rainGeo.dispose(); rainMat.dispose(); rainTx.dispose()
    ripGeo.dispose(); ripMat.dispose(); ripTx.dispose()
    leafGeo.dispose(); leafMat.dispose(); leafTx.dispose()
    snowGeo.dispose(); snowMat.dispose(); snowTx.dispose()
    sunMat.dispose(); sunTx.dispose()
  }

  return {
    setSpring, setSummer, setAutumn, setWinter, update, dispose,
    get on() { return state },
  }
}























