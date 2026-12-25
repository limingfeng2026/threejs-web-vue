import * as THREE from 'three'

const MAX_DROPS = 8

// 彩墨滴本身的颜色（只是天上落下的那几滴，落地显色由模型原色决定）
const PALETTE = [0x5c8663, 0x4d7a94, 0xa8754e, 0xc9a955, 0xa8483b, 0x4a5f8a, 0x6f9a6a]

// 地形、水面共用：每滴墨的落点 xz、扩散半径、强度；uAll 是全场景化开的进度
export const inkColorU = {
  uDrops: { value: Array.from({ length: MAX_DROPS }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uAll: { value: 0 },
}

// 落点扩散：墨的明暗不动，色相回到模型原有颜色，纸上留白处不吃色
export const INK_COLOR_GLSL = [
  `uniform vec4 uDrops[${MAX_DROPS}];`,
  'uniform float uAll;',
  'vec3 inkReveal( vec3 ink, vec3 orig, vec2 p ) {',
  '  float l = ink.r;',
  '  // 原色归一化成纯色相，避免整块发黑',
  '  vec3 hue = orig / max( dot( orig, vec3( 0.299, 0.587, 0.114 ) ), 0.06 );',
  '  hue = mix( vec3( 1.0 ), hue, 0.88 );',
  '  vec3 paper = vec3( l );',
  '  // 只抬深层墨色（山体），中高调保持，别把整幅洗淡',
  '  float dl = l + 0.24 * ( 1.0 - smoothstep( 0.0, 0.55, l ) );',
  '  vec3 dye = clamp( vec3( dl ) * hue, 0.0, 1.0 );',
  '  dye = mix( dye, paper, smoothstep( 0.86, 0.99, l ) * 0.92 );',
  '  // 墨沿水脉漫开，最后化到全场景',
  '  vec3 outCol = mix( paper, dye, clamp( uAll, 0.0, 1.0 ) );',
  `  for ( int i = 0; i < ${MAX_DROPS}; i++ ) {`,
  '    vec4 d = uDrops[ i ];',
  '    if ( d.z <= 0.01 || d.w <= 0.001 ) continue;',
  '    float dist = distance( p, d.xy );',
  '    float m = 1.0 - smoothstep( d.z * 0.55, d.z, dist );',
  '    m *= 0.84 + 0.16 * sin( dist * 0.42 + d.x * 0.7 );',
  '    outCol = mix( outCol, dye, clamp( m, 0.0, 1.0 ) * d.w );',
  '  }',
  '  return outCol;',
  '}',
].join('\n')

const easeOut = (t) => 1 - Math.pow(1 - t, 3)

export function createColorize({ scene, terrain }) {
  const root = new THREE.Group()
  scene.add(root)

  const ray = new THREE.Raycaster()
  const down = new THREE.Vector3(0, -1, 0)
  const drops = []
  let on = false
  let fade = 0
  let flow = 0
  let started = false

  const clear = () => {
    drops.length = 0
    while (root.children.length) {
      const o = root.children.pop()
      o.geometry?.dispose()
      o.material?.dispose()
    }
    inkColorU.uDrops.value.forEach((v) => v.set(0, 0, 0, 0))
  }

  const groundAt = (x, z) => {
    if (!terrain) return 6
    ray.set(new THREE.Vector3(x, 400, z), down)
    const hit = ray.intersectObject(terrain, false)[0]
    return hit ? hit.point.y : 6
  }

  // 七滴彩墨：铺满整幅，落点错开，扩散到最后漫遍全场景
  const spawn = () => {
    clear()
    flow = 0
    inkColorU.uAll.value = 0
    for (let i = 0; i < 7; i++) {
      const x = -400 + Math.random() * 440
      const z = -430 + Math.random() * 830
      const gz = groundAt(x, z)
      const color = PALETTE[i % PALETTE.length]
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.5, 12, 12),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 }),
      )
      mesh.scale.set(1, 2.3, 1)
      mesh.position.set(x, 320 + Math.random() * 120, z)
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
        mesh, ring, x, z, gz,
        vy: 0, delay: i * 0.34, t: 0, landed: false, spread: 0,
        radius: 480 + Math.random() * 160,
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

      const sp = Math.min(1, d.t0 / 2.6)
      d.spread = d.radius * easeOut(sp)
      inkColorU.uDrops.value[i].set(d.x, d.z, d.spread, 0.95 * fade)
    })

    // 头几滴落地后，整幅慢慢化开，最后不留墨块
    if (drops.length && drops.every((d) => d.landed)) flow = Math.min(1, flow + dt / 3.2)
    inkColorU.uAll.value = flow * fade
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
