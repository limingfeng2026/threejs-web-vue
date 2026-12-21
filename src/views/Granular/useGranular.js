/**
 * 猜想五：颗粒沉降 —— 重力 + 挤压 + 局部摩擦
 * 一粒沙只会下落、被挤开、被磨住，堆起来却自己分层、塌方、成丘
 */
import * as THREE from 'three'
import SceneView from '@/components/SceneView/index.js'

const N = 800
const R = 0.24
const DIA = R * 2
const BOX = 2.7 // 半宽
const TOP = 4.6
const CELL = 0.62
const GX = Math.ceil((BOX * 2) / CELL)
const GY = Math.ceil(TOP / CELL)
const GZ = GX

export function createGranular({ container, options, params, onFps }) {
  const sceneView = new SceneView(container, options)
  sceneView.camera.position.set(7, 6.4, 9.2)
  sceneView.controls?.target?.set(0, 1.5, 0)
  sceneView.controls?.update()
  sceneView.start()

  const geo = new THREE.IcosahedronGeometry(R, 1)
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.06, flatShading: true })
  const mesh = new THREE.InstancedMesh(geo, mat, N)
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.castShadow = false
  sceneView.scene.add(mesh)

  const px = new Float32Array(N)
  const py = new Float32Array(N)
  const pz = new Float32Array(N)
  const vx = new Float32Array(N)
  const vy = new Float32Array(N)
  const vz = new Float32Array(N)
  const color = new THREE.Color()
  for (let i = 0; i < N; i++) {
    // 一开始集中撒在中心柱里，落下就自然堆成锥丘
    const ang = Math.random() * Math.PI * 2
    const rad = 1.1 * Math.sqrt(Math.random())
    px[i] = Math.cos(ang) * rad
    py[i] = 1.6 + Math.random() * (TOP - 2)
    pz[i] = Math.sin(ang) * rad
    color.setHSL(0.5 + (Math.random() - 0.5) * 0.16, 0.55, 0.42 + Math.random() * 0.2)
    mesh.setColorAt(i, color)
  }
  mesh.instanceColor.needsUpdate = true

  // 透明玻璃盒，看清堆到哪儿了
  const boxGeo = new THREE.BoxGeometry(BOX * 2, TOP, BOX * 2)
  const boxEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(boxGeo),
    new THREE.LineBasicMaterial({ color: 0x2c6f96, transparent: true, opacity: 0.5 })
  )
  boxEdges.position.y = TOP / 2
  sceneView.scene.add(boxEdges)

  const head = new Int32Array(GX * GY * GZ)
  const next = new Int32Array(N)
  const cellIdx = (x, y, z) => (y * GZ + z) * GX + x
  const clampCell = (v, n) => Math.min(n - 1, Math.max(0, Math.floor(v)))

  const dummy = new THREE.Object3D()
  let fpsFrames = 0
  let fpsTime = 0
  let disposed = false

  const step = (dt) => {
    const g = params.gravity * 9.8
    const fric = params.friction
    const shake = params.shake

    // 重建三维格子链表
    head.fill(-1)
    for (let i = 0; i < N; i++) {
      const c = cellIdx(
        clampCell((px[i] + BOX) / CELL, GX),
        clampCell(py[i] / CELL, GY),
        clampCell((pz[i] + BOX) / CELL, GZ)
      )
      next[i] = head[c]
      head[c] = i
    }

    for (let i = 0; i < N; i++) {
      vy[i] -= g * dt
      if (shake > 0) {
        vx[i] += (Math.random() - 0.5) * shake * 6 * dt * 10
        vz[i] += (Math.random() - 0.5) * shake * 6 * dt * 10
      }

      const cx = clampCell((px[i] + BOX) / CELL, GX)
      const cy = clampCell(py[i] / CELL, GY)
      const cz = clampCell((pz[i] + BOX) / CELL, GZ)
      let touches = 0
      for (let oy = -1; oy <= 1; oy++) {
        const ry = cy + oy
        if (ry < 0 || ry >= GY) continue
        for (let oz = -1; oz <= 1; oz++) {
          const rz = cz + oz
          if (rz < 0 || rz >= GZ) continue
          for (let ox = -1; ox <= 1; ox++) {
            const rx = cx + ox
            if (rx < 0 || rx >= GX) continue
            let j = head[cellIdx(rx, ry, rz)]
            while (j !== -1) {
              if (j > i) {
                const dx = px[j] - px[i]
                const dy = py[j] - py[i]
                const dz = pz[j] - pz[i]
                const d2 = dx * dx + dy * dy + dz * dz
                if (d2 < DIA * DIA && d2 > 1e-7) {
                  const d = Math.sqrt(d2)
                  const overlap = (DIA - d) * 0.5
                  const nx = dx / d
                  const ny = dy / d
                  const nz = dz / d
                  // 直接分离位置，比纯弹力稳得多
                  px[i] -= nx * overlap * 0.55
                  py[i] -= ny * overlap * 0.55
                  pz[i] -= nz * overlap * 0.55
                  px[j] += nx * overlap * 0.55
                  py[j] += ny * overlap * 0.55
                  pz[j] += nz * overlap * 0.55
                  // 顺带把相对速度抹平一部分
                  const rel = (vx[j] - vx[i]) * nx + (vy[j] - vy[i]) * ny + (vz[j] - vz[i]) * nz
                  if (rel < 0) {
                    const imp = rel * 0.35
                    vx[i] += nx * imp
                    vy[i] += ny * imp
                    vz[i] += nz * imp
                    vx[j] -= nx * imp
                    vy[j] -= ny * imp
                    vz[j] -= nz * imp
                  }
                  touches++
                }
              }
              j = next[j]
            }
          }
        }
      }

      // 接触越多越磨得住
      const damp = Math.max(0, 1 - fric * (dt * 60) * (0.05 + touches * 0.02))
      vx[i] *= damp
      vy[i] *= damp
      vz[i] *= damp

      px[i] += vx[i] * dt
      py[i] += vy[i] * dt
      pz[i] += vz[i] * dt

      if (py[i] < R) {
        py[i] = R
        vy[i] = Math.abs(vy[i]) * 0.22
        vx[i] *= 0.72
        vz[i] *= 0.72
      }
      if (px[i] < -BOX + R) {
        px[i] = -BOX + R
        vx[i] = Math.abs(vx[i]) * 0.3
      } else if (px[i] > BOX - R) {
        px[i] = BOX - R
        vx[i] = -Math.abs(vx[i]) * 0.3
      }
      if (pz[i] < -BOX + R) {
        pz[i] = -BOX + R
        vz[i] = Math.abs(vz[i]) * 0.3
      } else if (pz[i] > BOX - R) {
        pz[i] = BOX - R
        vz[i] = -Math.abs(vz[i]) * 0.3
      }

      dummy.position.set(px[i], py[i], pz[i])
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
  for (let i = 0; i < 420; i++) step(1 / 60)

  sceneView.animateCallback = (delta) => {
    if (disposed) return
    step(Math.min(delta || 0.016, 0.033))
  }

  return {
    count: N,
    backend: 'WebGL · 颗粒沉降',
    dispose() {
      disposed = true
      sceneView.animateCallback = null
      sceneView.clear()
      geo.dispose()
      mat.dispose()
      boxGeo.dispose()
    },
  }
}
