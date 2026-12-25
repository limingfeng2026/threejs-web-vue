import * as THREE from 'three'

const MAX_DROPS = 8

// 彩墨滴本身的颜色（只是天上落下的那几滴，落地显色由模型原色决定）
const PALETTE = [0x5c8663, 0x4d7a94, 0xa8754e, 0xc9a955, 0xa8483b, 0x4a5f8a, 0x6f9a6a]

// 地形、水面共用：每滴墨的落点 xz、扩散半径、强度；uAll 是全场景化开的进度
export const inkColorU = {
  uDrops: { value: Array.from({ length: MAX_DROPS }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uAll: { value: 0 },
}

// 墨的色相、提亮、显色：地形、水面、四季共用同一套换算
export const INK_COLOR_GLSL = [
  `uniform vec4 uDrops[${MAX_DROPS}];`,
  'uniform float uAll;',
  'vec3 inkHue( vec3 orig ) {',
  '  vec3 h = orig / max( dot( orig, vec3( 0.299, 0.587, 0.114 ) ), 0.06 );',
  '  return mix( vec3( 1.0 ), h, 0.88 );',
  '}',
  // 只抬深层墨色（山体），中高调保持，别把整幅洗淡
  'float inkLift( float l ) {',
  '  return l + 0.24 * ( 1.0 - smoothstep( 0.0, 0.55, l ) );',
  '}',
  'vec3 inkDye( vec3 hue, float l ) {',
  '  vec3 d = clamp( vec3( inkLift( l ) ) * hue, 0.0, 1.0 );',
  '  return mix( d, vec3( l ), smoothstep( 0.86, 0.99, l ) * 0.92 );',
  '}',
  // 二维值噪声：给墨边做出不规则的洇痕，避免同心圆"水波"感
  'float inkHash( vec2 p ) {',
  '  return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );',
  '}',
  'float inkNoise( vec2 p ) {',
  '  vec2 i = floor( p );',
  '  vec2 f = fract( p );',
  '  f = f * f * ( 3.0 - 2.0 * f );',
  '  return mix( mix( inkHash( i ), inkHash( i + vec2( 1.0, 0.0 ) ), f.x ),',
  '              mix( inkHash( i + vec2( 0.0, 1.0 ) ), inkHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );',
  '}',
  'vec3 inkReveal( vec3 paper, vec3 dye, vec2 p ) {',
  '  vec3 outCol = mix( paper, dye, clamp( uAll, 0.0, 1.0 ) );',
  `  for ( int i = 0; i < ${MAX_DROPS}; i++ ) {`,
  '    vec4 d = uDrops[ i ];',
  '    if ( d.z <= 0.01 || d.w <= 0.001 ) continue;',
  '    vec2 q = p - d.xy;',
  '    float dist = length( q );',
  '    float ang = atan( q.y, q.x );',
  '    float r = d.z;',
  // 轮廓按角度起伏 + 细碎洇点，像宣纸上化开的墨
  '    float wob = 0.80 + 0.34 * inkNoise( vec2( ang * 1.9 + d.x * 0.03, r * 0.012 + d.y * 0.03 ) )',
  '               + 0.12 * inkNoise( q * 0.035 + d.xy * 0.01 );',
  '    float rad = r * wob;',
  '    float soft = r * 0.42;',
  '    float m = 1.0 - smoothstep( rad - soft, rad, dist );',
  // 外圈淡墨晕，慢慢化进纸里
  '    m += 0.22 * ( 1.0 - smoothstep( rad, rad * 1.32, dist ) ) * inkNoise( q * 0.02 );',
  // 内部深浅不匀，避免一片死色
  '    m *= 0.80 + 0.20 * inkNoise( p * 0.055 + d.xy * 0.004 );',
  '    outCol = mix( outCol, dye, clamp( m, 0.0, 1.0 ) * d.w );',
  '  }',
  '  return outCol;',
  '}',
].join('\n')

const easeOut = (t) => 1 - Math.pow(1 - t, 3)

export function createColorize({ scene, terrain, onDone }) {
  const root = new THREE.Group()
  scene.add(root)

  const ray = new THREE.Raycaster()
  const down = new THREE.Vector3(0, -1, 0)
  const drops = []
  let on = false
  let fade = 0
  let flow = 0
  let started = false
  let done = false
  let hm = null

  const clear = () => {
    drops.length = 0
    while (root.children.length) {
      const o = root.children.pop()
      o.geometry?.dispose()
      o.material?.dispose()
    }
    inkColorU.uDrops.value.forEach((v) => v.set(0, 0, 0, 0))
  }

  // 地形高程栅格：射线打不到（分块、透明材质）时会落到半空，用顶点自己算最大高程
  const buildHeight = (N = 128) => {
    const box = new THREE.Box3().setFromObject(terrain)
    const pad = 20
    const x0 = box.min.x - pad
    const z0 = box.min.z - pad
    const cell = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / N
    const cols = Math.ceil((box.max.x - box.min.x + pad * 2) / cell) + 1
    const rows = Math.ceil((box.max.z - box.min.z + pad * 2) / cell) + 1
    const data = new Float32Array(cols * rows).fill(NaN)
    const v = new THREE.Vector3()
    terrain.updateMatrixWorld(true)
    terrain.traverse((o) => {
      const pos = o.geometry?.attributes?.position
      if (!pos) return
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)
        const cx = Math.round((v.x - x0) / cell)
        const cz = Math.round((v.z - z0) / cell)
        if (cx < 0 || cz < 0 || cx >= cols || cz >= rows) continue
        const k = cz * cols + cx
        if (!Number.isFinite(data[k]) || v.y > data[k]) data[k] = v.y
      }
    })
    hm = { x0, z0, cell, cols, rows, data }
  }

  const groundAt = (x, z) => {
    if (!hm && terrain) buildHeight()
    if (hm) {
      // 双线性插值，别用邻域最大值，否则斜坡上的墨滴会停在半空
      const fx = (x - hm.x0) / hm.cell
      const fz = (z - hm.z0) / hm.cell
      const ix = Math.floor(fx)
      const iz = Math.floor(fz)
      const tx = fx - ix
      const tz = fz - iz
      let sum = 0
      let wsum = 0
      for (let dz = 0; dz <= 1; dz++) {
        for (let dx = 0; dx <= 1; dx++) {
          const nx = ix + dx
          const nz = iz + dz
          if (nx < 0 || nz < 0 || nx >= hm.cols || nz >= hm.rows) continue
          const y = hm.data[nz * hm.cols + nx]
          if (!Number.isFinite(y)) continue
          const w = (dx ? tx : 1 - tx) * (dz ? tz : 1 - tz)
          sum += y * w
          wsum += w
        }
      }
      if (wsum > 0.0001) return sum / wsum
    }
    if (!terrain) return 6
    ray.set(new THREE.Vector3(x, 400, z), down)
    const hit = ray.intersectObject(terrain, true)[0]
    return hit ? hit.point.y : 2
  }

  // 17 处落点：中心起笔，其余网格错开，每滴只化开一小片
  const buildSpots = () => {
    const list = []
    const xs = [-420, -200, 20, 190]
    const zs = [-430, -190, 50, 300]
    zs.forEach((z) => xs.forEach((x) => list.push({ x, z, r: 165 })))
    list.sort((a, b) => Math.hypot(a.x + 96, a.z + 120) - Math.hypot(b.x + 96, b.z + 120))
    list.unshift({ x: -96, z: -120, r: 160 })
    return list
  }

  const spawn = () => {
    clear()
    flow = 0
    inkColorU.uAll.value = 0
    const SPOTS = buildSpots()
    const DROPS_N = SPOTS.length
    for (let i = 0; i < DROPS_N; i++) {
      const last = i === DROPS_N - 1
      const spot = SPOTS[i]
      const x = spot.x + (Math.random() - 0.5) * 24
      const z = spot.z + (Math.random() - 0.5) * 24
      const gz = groundAt(x, z)
      const color = PALETTE[i % PALETTE.length]
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.5, 12, 12),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 }),
      )
      mesh.scale.set(1, 2.3, 1)
      mesh.position.set(x, 320 + Math.random() * 120, z)
      // 还没轮到它的时辰就先藏着，别悬在天上像颗钉住的墨点
      mesh.visible = false
      root.add(mesh)

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.62, 1, 56),
        new THREE.MeshBasicMaterial({
          color, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
        }),
      )
      ring.rotation.x = -Math.PI / 2
      ring.position.set(x, Math.max(gz, 1.0) + 0.12, z)
      root.add(ring)

      drops.push({
        mesh, ring, x, z, gz, last,
        vy: 0, delay: i * 0.26, t: 0, landed: false, spread: 0,
        // 每滴只化开自己那一小片，多滴错开刚好铺满整幅
        radius: spot.r,
        dur: 4.4,
      })
    }
    started = true
  }

  const update = (dt) => {
    if (!started) return
    // 整体强度：开 0.6s 升满，关 0.7s 退净
    fade = on ? Math.min(1, fade + dt / 0.6) : Math.max(0, fade - dt / 0.7)

    drops.forEach((d, i) => {
      d.t += dt
      if (d.t < d.delay) return
      if (!d.landed) {
        if (!d.mesh.visible) d.mesh.visible = true
        // 自由落体，落到地面就开墨
        d.vy -= 300 * dt
        d.mesh.position.y += d.vy * dt
        d.mesh.rotation.y += dt * 1.4
        if (d.mesh.position.y <= d.gz + 1.2) {
          d.landed = true
          d.mesh.visible = false
          d.t0 = 0
        }
        return
      }
      // 落地：墨圈荡开 + 颜色按半径扩散
      d.t0 += dt
      const k = Math.min(1, d.t0 / 1.15)
      d.ring.material.opacity = 0.5 * (1 - k)
      const s = 3 + 26 * easeOut(k)
      d.ring.scale.set(s, s, s)

      const sp = Math.min(1, d.t0 / d.dur)
      // 最后一滴用 S 曲线，先慢后快再收，不会一落地就铺满
      const e = sp * sp * ( 3 - 2 * sp )
      d.spread = d.radius * e
      inkColorU.uDrops.value[i].set(d.x, d.z, d.spread, 0.95 * fade)
    })

    // 全部墨滴化开后补齐整幅，不留空白
    const allSpread = drops.every((d) => d.landed && d.t0 > d.dur * 0.65)
    if (allSpread) flow = Math.min(1, flow + dt / 1.4)
    inkColorU.uAll.value = flow * fade
    if (!done && flow >= 0.999) {
      done = true
      if (typeof onDone === 'function') onDone()
    }
  }

  const toggle = (next) => {
    on = next === undefined ? !on : next
    if (on) spawn()
    return on
  }

  const dispose = () => {
    clear()
    scene.remove(root)
  }

  return { toggle, update, dispose, get on() { return on } }
}






