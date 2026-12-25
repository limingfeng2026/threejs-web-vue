import * as THREE from 'three'

// 四季共用的 uniform：春季进度（后续夏/秋/冬各加一项）
export const seasonU = {
  uSpring: { value: 0 },
}

// 季节着色：只对树叶生效（uLeaf=1 的网格），其余保持水墨原样
export const SEASON_GLSL = [
  'uniform float uSpring;',
  'uniform float uLeaf;',
  'vec3 seasonDye( vec3 col, vec3 dye, vec3 hue, float l, float lr ) {',
  '  float leafness = smoothstep( 0.022, 0.030, lr );', // 顶点色是线性值：枝干更暗，不进绿
  '  float k = clamp( uSpring, 0.0, 1.0 ) * uLeaf * leafness;',
  '  if ( k <= 0.001 ) return col;',
  '  vec3 base = mix( col, dye, k * 0.62 );',
  '  vec3 sp = normalize( vec3( 0.55, 0.84, 0.44 ) );',
  '  float g = smoothstep( 0.55, 0.99, dot( normalize( hue ), sp ) );',
  '  float warm = smoothstep( 0.12, 0.45, hue.r - max( hue.g, hue.b ) );', // 秋叶赭红在春天要转绿
  '  vec3 green = clamp( vec3( inkLift( l ) ) * sp * 1.02, 0.0, 1.0 );',
  '  green = mix( green, vec3( l ), smoothstep( 0.86, 0.99, l ) * 0.92 );',
  '  return mix( base, green, clamp( k * ( 0.20 + 0.55 * g + 0.85 * warm ), 0.0, 1.0 ) );',
  '}',
].join('\n')

// 细雨：细线雨丝（线段，不随距离放大）
const RAIN_N = 1400
const RAIN_LEN = 7
const RAIN_TILT = 0.9
const RAIN_BOX = { x0: -400, x1: 120, y0: 0, y1: 200, z0: -420, z1: 400 }

export function createSeason({ scene }) {
  const pos = new Float32Array(RAIN_N * 6)
  const spd = new Float32Array(RAIN_N)
  const seed = (i) => {
    pos[i * 6] = RAIN_BOX.x0 + Math.random() * (RAIN_BOX.x1 - RAIN_BOX.x0)
    pos[i * 6 + 1] = RAIN_BOX.y0 + Math.random() * (RAIN_BOX.y1 - RAIN_BOX.y0)
    pos[i * 6 + 2] = RAIN_BOX.z0 + Math.random() * (RAIN_BOX.z1 - RAIN_BOX.z0)
    spd[i] = 60 + Math.random() * 55
  }
  for (let i = 0; i < RAIN_N; i++) seed(i)

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))

  const mat = new THREE.LineBasicMaterial({
    color: 0x515b57,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  })
  const rain = new THREE.LineSegments(geo, mat)
  rain.frustumCulled = false
  rain.visible = false
  scene.add(rain)

  let on = false
  let v = 0

  const setSpring = (next) => {
    on = next
    return on
  }

  const update = (dt) => {
    v = on ? Math.min(1, v + dt / 0.9) : Math.max(0, v - dt / 0.7)
    seasonU.uSpring.value = v
    mat.opacity = 0.26 * v
    rain.visible = v > 0.01
    if (!rain.visible) return

    const arr = geo.attributes.position.array
    const dy = RAIN_LEN * dt * 9
    for (let i = 0; i < RAIN_N; i++) {
      const o = i * 6
      arr[o + 1] -= dy * (spd[i] / 90)
      if (arr[o + 1] < RAIN_BOX.y0) {
        seed(i)
        arr[o + 1] = RAIN_BOX.y1
      }
      // 每帧重算两根端点，保证雨丝略斜、长度固定
      arr[o + 3] = arr[o] + RAIN_TILT
      arr[o + 4] = arr[o + 1] + RAIN_LEN
      arr[o + 5] = arr[o + 2]
    }
    geo.attributes.position.needsUpdate = true
  }

  const dispose = () => {
    scene.remove(rain)
    geo.dispose()
    mat.dispose()
  }

  return { setSpring, update, dispose, get on() { return on } }
}


