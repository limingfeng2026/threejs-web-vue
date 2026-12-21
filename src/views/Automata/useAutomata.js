/**
 * 猜想四：可激发介质里的相变 —— 每个格子只跟四个邻居和自身状态打交道
 * 激起一次就要歇一阵才能再被点燃，于是靶波、螺旋与互撞熄灭自己长出来
 */
import * as THREE from 'three'
import SceneView from '@/components/SceneView/index.js'

const N = 128
const SIZE = 17
const STEP = 0.08
const A = 0.1
const K = 8
const MU1 = 0.2
const MU2 = 0.3
const SPARK_R = 2.6

export function createAutomata({ container, options, params, onFps }) {
  const sceneView = new SceneView(container, options)
  sceneView.camera.position.set(0, 15, 13)
  sceneView.controls?.update()
  sceneView.start()

  const u = new Float32Array(N * N)
  const v = new Float32Array(N * N)
  const u2 = new Float32Array(N * N)
  const v2 = new Float32Array(N * N)
  for (let i = 0; i < N * N; i++) {
    u[i] = Math.random() * 0.02
    v[i] = Math.random() * 0.02
  }

  // 一块画布直接当纹理，比一万六千个实例轻得多
  const canvas = document.createElement('canvas')
  canvas.width = N
  canvas.height = N
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(N, N)
  const tex = new THREE.CanvasTexture(canvas)
  tex.minFilter = THREE.LinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.colorSpace = THREE.SRGBColorSpace

  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(SIZE, SIZE),
    new THREE.MeshBasicMaterial({ map: tex })
  )
  plane.rotation.x = -Math.PI / 2
  plane.position.y = 0.01
  sceneView.scene.add(plane)

  const paint = () => {
    const d = img.data
    for (let i = 0; i < N * N; i++) {
      const raw = Math.min(1, Math.max(0, u[i]))
      const t = raw * raw * (3 - 2 * raw) // smoothstep，让波前更锐
      d[i * 4] = 6 + t * t * 226
      d[i * 4 + 1] = 16 + t * 228
      d[i * 4 + 2] = 36 + t * 214
      d[i * 4 + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
    tex.needsUpdate = true
  }

  // 周期性点一片火，波才有源头；间隔由“随机点火”滑块换算
  let sinceSpark = 0
  const ignite = (cx, cy) => {
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        if (dx * dx + dy * dy > SPARK_R * SPARK_R) continue
        const x = (cx + dx + N) % N
        const y = (cy + dy + N) % N
        u[y * N + x] = 0.95
      }
    }
  }

  let fpsFrames = 0
  let fpsTime = 0
  let disposed = false

  const step = (dt) => {
    const eps0 = params.recover
    const D = params.diffusion

    for (let y = 0; y < N; y++) {
      const row = y * N
      const ym = ((y - 1 + N) % N) * N
      const yp = ((y + 1) % N) * N
      for (let x = 0; x < N; x++) {
        const i = row + x
        const xm = row + ((x - 1 + N) % N)
        const xp = row + ((x + 1) % N)
        const ui = u[i]
        const vi = v[i]
        // 周期边界，波绕一圈还能自己接着跑
        const lap = u[xm] + u[xp] + u[ym + x] + u[yp + x] - 4 * ui
        const eps = eps0 + (MU1 * vi) / (ui + MU2)
        u2[i] = ui + (K * ui * (ui - A) * (1 - ui) - ui * vi + D * lap) * STEP
        v2[i] = vi + eps * (-vi - K * ui * (ui - A - 1)) * STEP
      }
    }
    u.set(u2)
    v.set(v2)

    if (params.spark > 0) {
      sinceSpark += dt
      const period = 1 / params.spark // 单位是秒，滑块给的是每秒点火次数
      if (sinceSpark >= period) {
        sinceSpark = 0
        ignite((Math.random() * N) | 0, (Math.random() * N) | 0)
      }
    }

    paint()
    fpsFrames++
    fpsTime += dt
    if (fpsTime >= 0.5) {
      onFps?.(Math.round(fpsFrames / fpsTime))
      fpsFrames = 0
      fpsTime = 0
    }
  }

  // 开场先空跑一段，打开页面就有波纹
  for (let i = 0; i < 620; i++) step(1 / 60)

  sceneView.animateCallback = (delta) => {
    if (disposed) return
    step(Math.min(delta || 0.016, 0.04))
  }

  return {
    count: N * N,
    backend: 'CPU · 可激发介质',
    dispose() {
      disposed = true
      sceneView.animateCallback = null
      sceneView.clear()
      tex.dispose()
      plane.geometry.dispose()
      plane.material.dispose()
    },
  }
}
