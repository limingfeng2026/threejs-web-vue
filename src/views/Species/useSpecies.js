/**
 * 猜想六：两种粒子互相不对等 —— A 追 B、B 躲 A，同类之间只保持距离
 * 规则里没有任何“分层”“条纹”的字眼，界面却自己裂出乳状液滴和膜
 */
import * as THREE from 'three'
import SceneView from '@/components/SceneView/index.js'

const PER = 450
const COUNT = PER * 2
const HALF = 8.5
const CELL = 1.7
const GRID = Math.ceil((HALF * 2) / CELL)
const SENSE = 2.2 * CELL
const MAX_V = 3.4

export function createSpecies({ container, options, params, onFps }) {
  const sceneView = new SceneView(container, options)
  sceneView.camera.position.set(0, 17, 17)
  sceneView.controls?.update()
  sceneView.start()

  const geo = new THREE.IcosahedronGeometry(0.14, 0)
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.1, flatShading: true })
  const mesh = new THREE.InstancedMesh(geo, mat, COUNT)
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  sceneView.scene.add(mesh)

  const px = new Float32Array(COUNT)
  const pz = new Float32Array(COUNT)
  const vx = new Float32Array(COUNT)
  const vz = new Float32Array(COUNT)
  const kind = new Uint8Array(COUNT)
  const color = new THREE.Color()
  for (let i = 0; i < COUNT; i++) {
    const a = i < PER
    kind[i] = a ? 0 : 1
    px[i] = (Math.random() - 0.5) * HALF * 1.9
    pz[i] = (Math.random() - 0.5) * HALF * 1.9
    // A 组琥珀，B 组青蓝，一眼看出谁在追谁
    color.set(a ? 0xffb457 : 0x4fdcff)
    color.offsetHSL(0, 0, (Math.random() - 0.5) * 0.12)
    mesh.setColorAt(i, color)
  }
  mesh.instanceColor.needsUpdate = true

  const head = new Int32Array(GRID * GRID)
  const next = new Int32Array(COUNT)
  const cellOf = (v) => Math.min(GRID - 1, Math.max(0, Math.floor((v + HALF) / CELL)))

  const dummy = new THREE.Object3D()
  let fpsFrames = 0
  let fpsTime = 0
  let disposed = false

  const step = (dt) => {
    const chase = params.chase
    const repel = params.repel
    const noise = params.noise

    head.fill(-1)
    for (let i = 0; i < COUNT; i++) {
      const c = cellOf(pz[i]) * GRID + cellOf(px[i])
      next[i] = head[c]
      head[c] = i
    }

    for (let i = 0; i < COUNT; i++) {
      const xi = px[i]
      const zi = pz[i]
      const self = kind[i]
      const cx = cellOf(xi)
      const cz = cellOf(zi)
      let fx = 0
      let fz = 0
      for (let oz = -2; oz <= 2; oz++) {
        const rz = (cz + oz + GRID) % GRID
        for (let ox = -2; ox <= 2; ox++) {
          const rx = (cx + ox + GRID) % GRID
          let j = head[rz * GRID + rx]
          while (j !== -1) {
            if (j !== i) {
              // 环形距离：这个平面上没有墙
              let dx = px[j] - xi
              let dz = pz[j] - zi
              if (dx > HALF) dx -= HALF * 2
              else if (dx < -HALF) dx += HALF * 2
              if (dz > HALF) dz -= HALF * 2
              else if (dz < -HALF) dz += HALF * 2
              const d2 = dx * dx + dz * dz
              if (d2 < SENSE * SENSE && d2 > 1e-8) {
                const d = Math.sqrt(d2)
                const ux = dx / d
                const uz = dz / d
                if (kind[j] === self) {
                  // 同类靠太近就互相挤开，队伍才不会被压成一个点
                  if (d < 0.85) {
                    const k = (1 - d / 0.85) * repel * 12
                    fx -= ux * k
                    fz -= uz * k
                  } else if (d < 2.6 && self === 1) {
                    // 只有被追的一方才抱团，追的一方自然被挤成包裹在外的一层膜
                    const k = (1 - d / 2.6) * repel * 1.6
                    fx += ux * k
                    fz += uz * k
                  }
                } else {
                  const k = (1 - d / SENSE) * chase * 5
                  if (self === 0) {
                    fx += ux * k
                    fz += uz * k
                  } else {
                    fx -= ux * k
                    fz -= uz * k
                  }
                }
              }
            }
            j = next[j]
          }
        }
      }
      vx[i] = (vx[i] + fx * dt) * 0.955
      vz[i] = (vz[i] + fz * dt) * 0.955
      if (noise > 0) {
        vx[i] += (Math.random() - 0.5) * noise * 3
        vz[i] += (Math.random() - 0.5) * noise * 3
      }
      const sp = Math.hypot(vx[i], vz[i])
      if (sp > MAX_V) {
        vx[i] = (vx[i] / sp) * MAX_V
        vz[i] = (vz[i] / sp) * MAX_V
      }
      px[i] += vx[i] * dt
      pz[i] += vz[i] * dt
      // 周期边界，谁也别在墙角堆成一条线
      if (px[i] < -HALF) px[i] += HALF * 2
      else if (px[i] > HALF) px[i] -= HALF * 2
      if (pz[i] < -HALF) pz[i] += HALF * 2
      else if (pz[i] > HALF) pz[i] -= HALF * 2
      dummy.position.set(px[i], 0.14, pz[i])
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true

    fpsFrames++
    fpsTime += dt
    if (fpsTime >= 0.5) {
      onFps?.(Math.round(fpsFrames / fpsTime))
      fpsFrames = 0
      fpsTime = 0
    }
  }

  // 开场先空跑一阵，页面一打开就是演化后的样子
  for (let i = 0; i < 300; i++) step(1 / 60)

  sceneView.animateCallback = (delta) => {
    if (disposed) return
    step(Math.min(delta || 0.016, 0.033))
  }

  return {
    count: COUNT,
    backend: 'WebGL · 多物种分离',
    dispose() {
      disposed = true
      sceneView.animateCallback = null
      sceneView.clear()
      geo.dispose()
      mat.dispose()
    },
  }
}
