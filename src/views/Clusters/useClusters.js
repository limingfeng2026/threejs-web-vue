/**
 * 猜想三：距离阈值分化 —— 太近就推、稍远就吸、再远就当没看见
 * 一条只跟距离有关的规则，粒子自己排成六边形点阵、条纹或多块团簇
 */
import * as THREE from 'three'
import SceneView from '@/components/SceneView/index.js'

const COUNT = 900
const HALF = 7.2
const CELL = 2.4
const GRID = Math.ceil((HALF * 2) / CELL)
const MAX_V = 5
const DAMP = 0.94

export function createClusters({ container, options, params, onFps }) {
  const sceneView = new SceneView(container, options)
  sceneView.camera.position.set(0, 12.5, 12.5)
  sceneView.controls?.update()
  sceneView.start()

  const geo = new THREE.IcosahedronGeometry(0.115, 0)
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.1, flatShading: true })
  const mesh = new THREE.InstancedMesh(geo, mat, COUNT)
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  sceneView.scene.add(mesh)

  const px = new Float32Array(COUNT)
  const pz = new Float32Array(COUNT)
  const vx = new Float32Array(COUNT)
  const vz = new Float32Array(COUNT)
  const color = new THREE.Color()
  for (let i = 0; i < COUNT; i++) {
    px[i] = (Math.random() - 0.5) * HALF * 1.9
    pz[i] = (Math.random() - 0.5) * HALF * 1.9
    color.setHSL(0.46 + Math.random() * 0.12, 0.85, 0.42 + Math.random() * 0.16)
    mesh.setColorAt(i, color)
  }
  mesh.instanceColor.needsUpdate = true

  // 每帧重建的格子链表，用来找邻居
  const head = new Int32Array(GRID * GRID)
  const next = new Int32Array(COUNT)
  const cellOf = (v) => Math.min(GRID - 1, Math.max(0, Math.floor((v + HALF) / CELL)))

  const dummy = new THREE.Object3D()
  let fpsFrames = 0
  let fpsTime = 0
  let disposed = false

  const step = (dt) => {
    const core = params.core
    const reach = Math.min(CELL, core * 2.6)
    const attr = params.attract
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
      const cx = cellOf(xi)
      const cz = cellOf(zi)
      let fx = 0
      let fz = 0
      for (let oz = -1; oz <= 1; oz++) {
        const rz = cz + oz
        if (rz < 0 || rz >= GRID) continue
        for (let ox = -1; ox <= 1; ox++) {
          const rx = cx + ox
          if (rx < 0 || rx >= GRID) continue
          let j = head[rz * GRID + rx]
          while (j !== -1) {
            if (j > i) {
              const dx = px[j] - xi
              const dz = pz[j] - zi
              const d2 = dx * dx + dz * dz
              if (d2 < reach * reach && d2 > 1e-8) {
                const d = Math.sqrt(d2)
                const ux = dx / d
                const uz = dz / d
                if (d < core) {
                  // 太挤了，用力往外推
                  const k = (1 - d / core) * 9
                  fx -= ux * k
                  fz -= uz * k
                } else {
                  // 稍远一点，轻轻往回拉
                  const k = (1 - (d - core) / (reach - core)) * attr * 3.2
                  fx += ux * k
                  fz += uz * k
                }
              }
            }
            j = next[j]
          }
        }
      }
      vx[i] = (vx[i] + fx * dt) * DAMP
      vz[i] = (vz[i] + fz * dt) * DAMP
      if (noise > 0) {
        vx[i] += (Math.random() - 0.5) * noise * 2
        vz[i] += (Math.random() - 0.5) * noise * 2
      }
      const sp = Math.hypot(vx[i], vz[i])
      if (sp > MAX_V) {
        vx[i] = (vx[i] / sp) * MAX_V
        vz[i] = (vz[i] / sp) * MAX_V
      }
      px[i] += vx[i] * dt
      pz[i] += vz[i] * dt
      if (px[i] < -HALF) {
        px[i] = -HALF
        vx[i] = Math.abs(vx[i]) * 0.5
      } else if (px[i] > HALF) {
        px[i] = HALF
        vx[i] = -Math.abs(vx[i]) * 0.5
      }
      if (pz[i] < -HALF) {
        pz[i] = -HALF
        vz[i] = Math.abs(vz[i]) * 0.5
      } else if (pz[i] > HALF) {
        pz[i] = HALF
        vz[i] = -Math.abs(vz[i]) * 0.5
      }
      dummy.position.set(px[i], 0.12, pz[i])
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
  for (let i = 0; i < 320; i++) step(1 / 60)

  sceneView.animateCallback = (delta) => {
    if (disposed) return
    step(Math.min(delta || 0.016, 0.033))
  }

  return {
    count: COUNT,
    backend: 'WebGL · 阈值分化',
    dispose() {
      disposed = true
      sceneView.animateCallback = null
      sceneView.clear()
      geo.dispose()
      mat.dispose()
    },
  }
}
