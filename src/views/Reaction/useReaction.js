/**
 * 猜想七：两种化学物质的反应扩散 —— 你只喂进去两瓶药水
 * 屏幕自己长出珊瑚、细胞分裂、蠕虫和迷宫，挪一下 F/k 就换一个物种
 */
import * as THREE from 'three'
import SceneView from '@/components/SceneView/index.js'

const N = 192
const SIZE = 17
const DU = 0.16
const DV = 0.08
const DT = 1

export function createReaction({ container, options, params, onFps }) {
  const sceneView = new SceneView(container, options)
  sceneView.camera.position.set(0, 19, 15.5)
  sceneView.controls?.update()
  sceneView.start()

  const u = new Float32Array(N * N).fill(1)
  const v = new Float32Array(N * N)
  const u2 = new Float32Array(N * N)
  const v2 = new Float32Array(N * N)

  const canvas = document.createElement('canvas')
  canvas.width = N
  canvas.height = N
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(N, N)
  const tex = new THREE.CanvasTexture(canvas)
  tex.minFilter = THREE.LinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.colorSpace = THREE.SRGBColorSpace

  const plane = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshBasicMaterial({ map: tex }))
  plane.rotation.x = -Math.PI / 2
  plane.position.y = 0.01
  sceneView.scene.add(plane)

  // 开局撒几个小斑块当“种子”，不然是一片死水
  const seed = (cx, cy, r) => {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r) continue
        const x = (cx + dx + N) % N
        const y = (cy + dy + N) % N
        const i = y * N + x
        v[i] = 0.55
        u[i] = 0.25
      }
    }
  }
  for (let s = 0; s < 22; s++) seed((Math.random() * N) | 0, (Math.random() * N) | 0, 3 + ((Math.random() * 4) | 0))

  const paint = () => {
    const d = img.data
    for (let i = 0; i < N * N; i++) {
      const t = Math.min(1, Math.max(0, v[i] * 2.8))
      const g = t * t
      d[i * 4] = 8 + g * 78
      d[i * 4 + 1] = 14 + g * 210
      d[i * 4 + 2] = 34 + g * 200
      d[i * 4 + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
    tex.needsUpdate = true
  }

  const step = () => {
    const F = params.feed
    const k = params.kill
    for (let y = 0; y < N; y++) {
      const ym = ((y - 1 + N) % N) * N
      const yp = ((y + 1) % N) * N
      const row = y * N
      for (let x = 0; x < N; x++) {
        const i = row + x
        const xm = row + ((x - 1 + N) % N)
        const xp = row + ((x + 1) % N)
        const ui = u[i]
        const vi = v[i]
        // 九点拉普拉斯：正交 0.2，对角 0.05
        const lapU =
          (u[xm] + u[xp] + u[ym + x] + u[yp + x]) * 0.2 +
          (u[ym + ((x - 1 + N) % N)] + u[ym + ((x + 1) % N)] + u[yp + ((x - 1 + N) % N)] + u[yp + ((x + 1) % N)]) * 0.05
        const lapV =
          (v[xm] + v[xp] + v[ym + x] + v[yp + x]) * 0.2 +
          (v[ym + ((x - 1 + N) % N)] + v[ym + ((x + 1) % N)] + v[yp + ((x - 1 + N) % N)] + v[yp + ((x + 1) % N)]) * 0.05
        const uvv = ui * vi * vi
        let nu = ui + (DU * (lapU - ui) - uvv + F * (1 - ui)) * DT
        let nv = vi + (DV * (lapV - vi) + uvv - (F + k) * vi) * DT
        u2[i] = nu < 0 ? 0 : nu > 1 ? 1 : nu
        v2[i] = nv < 0 ? 0 : nv > 1 ? 1 : nv
      }
    }
    u.set(u2)
    v.set(v2)
  }

  // 先养一会儿，打开页面就是长好的花纹
  for (let i = 0; i < 2600; i++) step()
  paint()

  let fpsFrames = 0
  let fpsTime = 0
  let disposed = false

  sceneView.animateCallback = (delta) => {
    if (disposed) return
    const dt = Math.min(delta || 0.016, 0.04)
    // 反应扩散的真实时间尺度很慢，靠每帧多推进几步才看得出在长
    const steps = Math.max(1, Math.min(24, Math.round(params.speed || 8)))
    for (let s = 0; s < steps; s++) step()
    totalSteps += steps
    paint()
    fpsFrames++
    fpsTime += dt
    if (fpsTime >= 0.5) {
      onFps?.(Math.round(fpsFrames / fpsTime))
      onSteps?.(totalSteps)
      fpsFrames = 0
      fpsTime = 0
    }
  }

  return {
    count: N * N,
    backend: 'CPU · 反应扩散',
    drop() {
      seed((Math.random() * N) | 0, (Math.random() * N) | 0, 4)
    },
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
