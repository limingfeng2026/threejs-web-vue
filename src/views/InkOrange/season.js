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
  summer: 0xf3e8cd,
  autumn: 0xf0e1bd,
  winter: 0xe9eef1,
}

// 季节着色：叶色只落在叶片上（uLeaf 网格 + 顶点色亮度判叶），夏冬作用于全场景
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
  '    vec3 lum = vec3( dot( col, vec3( 0.299, 0.587, 0.114 ) ) );',
  '    col = mix( col, lum * vec3( 1.10, 1.00, 0.76 ) + vec3( 0.06, 0.035, 0.0 ), k * 0.62 );',
  '  }',
  // 秋：叶片转黄，且黄得透亮
  '  if ( uAutumn > 0.001 && leaf > 0.001 ) {',
  '    float k = clamp( uAutumn, 0.0, 1.0 ) * leaf;',
  '    vec3 base = mix( col, dye, k * 0.55 );',
  '    vec3 gold = mix( vec3( 0.74, 0.52, 0.12 ), vec3( 1.00, 0.86, 0.30 ), smoothstep( 0.05, 0.30, l ) );',
  '    gold = mix( gold, vec3( l ), smoothstep( 0.88, 0.99, l ) * 0.90 );',
  '    col = mix( base, gold, clamp( k * 0.95, 0.0, 1.0 ) );',
  '  }',
  // 冬：铺一层雪，暗处留一点墨
  '  if ( uWinter > 0.001 ) {',
  '    float k = clamp( uWinter, 0.0, 1.0 );',
  '    float cover = k * ( 0.56 + 0.28 * smoothstep( 0.05, 0.60, l ) );',
  '    col = mix( col, vec3( 0.94, 0.95, 0.965 ), clamp( cover, 0.0, 0.90 ) );',
  '    col = mix( col, vec3( 0.26 ), k * 0.20 * ( 1.0 - smoothstep( 0.05, 0.30, l ) ) );',
  '  }',
  '  return col;',
  '}',
].join('\n')

// 春：细斜雨丝（线段，不随距离放大）
const RAIN_N = 1400
const RAIN_LEN = 7
const RAIN_TILT = 0.9

const softDot = (hex, alpha = 1) => {
  const c = document.createElement('canvas')
  c.width = 32
  c.height = 32
  const g = c.getContext('2d')
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16)
  grd.addColorStop(0, hex)
  grd.addColorStop(0.55, hex)
  grd.addColorStop(1, 'rgba(0,0,0,0)')
  g.globalAlpha = alpha
  g.fillStyle = grd
  g.fillRect(0, 0, 32, 32)
  const tex = new THREE.CanvasTexture(c)
  tex.needsUpdate = true
  return tex
}

const leafSprite = (hex) => {
  const c = document.createElement('canvas')
  c.width = 24
  c.height = 24
  const g = c.getContext('2d')
  g.fillStyle = hex
  g.beginPath()
  g.ellipse(12, 12, 4.5, 9, Math.PI * 0.22, 0, Math.PI * 2)
  g.fill()
  const tex = new THREE.CanvasTexture(c)
  tex.needsUpdate = true
  return tex
}

export function createSeason({ scene }) {
  // ---- 春：雨丝 ----
  const rainPos = new Float32Array(RAIN_N * 6)
  const rainSpd = new Float32Array(RAIN_N)
  const rainSeed = (i) => {
    rainPos[i * 6] = -400 + Math.random() * 520
    rainPos[i * 6 + 1] = Math.random() * 200
    rainPos[i * 6 + 2] = -420 + Math.random() * 820
    rainSpd[i] = 60 + Math.random() * 55
  }
  for (let i = 0; i < RAIN_N; i++) rainSeed(i)
  const rainGeo = new THREE.BufferGeometry()
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3))
  const rainMat = new THREE.LineBasicMaterial({ color: 0x515b57, transparent: true, opacity: 0, depthWrite: false })
  const rain = new THREE.LineSegments(rainGeo, rainMat)
  rain.frustumCulled = false
  rain.visible = false
  scene.add(rain)

  // ---- 秋：落叶 ----
  const LEAF_N = 700
  const leafPos = new Float32Array(LEAF_N * 3)
  const leafSpd = new Float32Array(LEAF_N)
  const leafPhase = new Float32Array(LEAF_N)
  const leafSeed = (i) => {
    leafPos[i * 3] = -380 + Math.random() * 480
    leafPos[i * 3 + 1] = 2 + Math.random() * 170
    leafPos[i * 3 + 2] = -400 + Math.random() * 780
    leafSpd[i] = 5 + Math.random() * 9
    leafPhase[i] = Math.random() * Math.PI * 2
  }
  for (let i = 0; i < LEAF_N; i++) leafSeed(i)
  const leafGeo = new THREE.BufferGeometry()
  leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3))
  const leafTx = leafSprite('#d1902f')
  const leafMat = new THREE.PointsMaterial({
    map: leafTx,
    size: 5,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    color: 0xc98a34,
  })
  const leaves = new THREE.Points(leafGeo, leafMat)
  leaves.frustumCulled = false
  leaves.visible = false
  scene.add(leaves)

  // ---- 冬：雪 ----
  const SNOW_N = 1600
  const snowPos = new Float32Array(SNOW_N * 3)
  const snowSpd = new Float32Array(SNOW_N)
  const snowPhase = new Float32Array(SNOW_N)
  const snowSeed = (i) => {
    snowPos[i * 3] = -400 + Math.random() * 520
    snowPos[i * 3 + 1] = Math.random() * 200
    snowPos[i * 3 + 2] = -420 + Math.random() * 820
    snowSpd[i] = 8 + Math.random() * 16
    snowPhase[i] = Math.random() * Math.PI * 2
  }
  for (let i = 0; i < SNOW_N; i++) snowSeed(i)
  const snowGeo = new THREE.BufferGeometry()
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3))
  const snowTx = softDot('rgba(255,255,255,0.95)')
  const snowMat = new THREE.PointsMaterial({
    map: snowTx,
    size: 3.0,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    color: 0xc6d2de,
  })
  const snow = new THREE.Points(snowGeo, snowMat)
  snow.frustumCulled = false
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

    // 雨
    rainMat.opacity = 0.26 * ps
    rain.visible = ps > 0.01
    if (rain.visible) {
      const arr = rainGeo.attributes.position.array
      const dy = RAIN_LEN * d * 9
      for (let i = 0; i < RAIN_N; i++) {
        const o = i * 6
        arr[o + 1] -= dy * (rainSpd[i] / 90)
        if (arr[o + 1] < 0) {
          rainSeed(i)
          arr[o + 1] = 200
        }
        arr[o + 3] = arr[o] + RAIN_TILT
        arr[o + 4] = arr[o + 1] + RAIN_LEN
        arr[o + 5] = arr[o + 2]
      }
      rainGeo.attributes.position.needsUpdate = true
    }

    // 落叶
    leafMat.opacity = 0.85 * pa
    leaves.visible = pa > 0.01
    if (leaves.visible) {
      const arr = leafGeo.attributes.position.array
      for (let i = 0; i < LEAF_N; i++) {
        const o = i * 3
        arr[o + 1] -= leafSpd[i] * d
        arr[o] += Math.sin(leafPhase[i] + arr[o + 1] * 0.05) * 3.2 * d
        if (arr[o + 1] < 1) {
          leafSeed(i)
          arr[o + 1] = 150 + Math.random() * 40
        }
      }
      leafGeo.attributes.position.needsUpdate = true
    }

    // 雪
    snowMat.opacity = 0.9 * pw
    snow.visible = pw > 0.01
    if (snow.visible) {
      const arr = snowGeo.attributes.position.array
      for (let i = 0; i < SNOW_N; i++) {
        const o = i * 3
        arr[o + 1] -= snowSpd[i] * d
        arr[o] += Math.sin(snowPhase[i] + arr[o + 1] * 0.03) * 4.0 * d
        if (arr[o + 1] < 0) {
          snowSeed(i)
          arr[o + 1] = 195
        }
      }
      snowGeo.attributes.position.needsUpdate = true
    }
  }

  const dispose = () => {
    scene.remove(rain, leaves, snow)
    rainGeo.dispose(); rainMat.dispose()
    leafGeo.dispose(); leafMat.dispose(); leafTx.dispose()
    snowGeo.dispose(); snowMat.dispose(); snowTx.dispose()
  }

  return {
    setSpring, setSummer, setAutumn, setWinter, update, dispose,
    get on() { return state },
  }
}



