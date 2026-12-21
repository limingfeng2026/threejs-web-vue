/**
 * 猜想八：黏菌（Physarum）—— 每个粒子只看三个方向的信息素浓度
 * 却会自己铺出血管一样的主干道，还会把绕远的小路慢慢修掉
 */
import * as THREE from 'three'
import SceneView from '@/components/SceneView/index.js'

const FIELD = 200
const SIZE = 24
const COUNT = 9000
const SENSE_DIST = 3.4

export function createSlime({ container, options, params, onFps }) {
  const sceneView = new SceneView(container, options)
  sceneView.camera.position.set(0, 18, 17)
  sceneView.controls?.update()
  sceneView.start()

  const field = new Float32Array(FIELD * FIELD)
  const blur = new Float32Array(FIELD * FIELD)

  const canvas = document.createElement('canvas')
  canvas.width = FIELD
  canvas.height = FIELD
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(FIELD, FIELD)
  const tex = new THREE.CanvasTexture(canvas)
  tex.minFilter = THREE.LinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.colorSpace = THREE.SRGBColorSpace

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshBasicMaterial({ map: tex }))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = 0.005
  sceneView.scene.add(ground)

  const px = new Float32Array(COUNT)
  const py = new Float32Array(COUNT)
  const pa = new Float32Array(COUNT)
  const positions = new Float32Array(COUNT * 3)
  for (let i = 0; i < COUNT; i++) {
    px[i] = Math.random() * FIELD
    py[i] = Math.random() * FIELD
    pa[i] = Math.random() * Math.PI * 2
  }

  const ptsGeo = new THREE.BufferGeometry()
  ptsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const ptsMat = new THREE.PointsMaterial({
    color: 0xd6f6ff,
    size: 0.16,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const points = new THREE.Points(ptsGeo, ptsMat)
  // 位置每帧变，包围球不更新会被视锥剔除掉
  points.frustumCulled = false
  sceneView.scene.add(points)

  const idx = (x, y) => (y | 0) * FIELD + (x | 0)
  const smell = (x, y) => {
    let ix = x | 0
    let iy = y | 0
    if (ix < 0) ix += FIELD
    else if (ix >= FIELD) ix -= FIELD
    if (iy < 0) iy += FIELD
    else if (iy >= FIELD) iy -= FIELD
    return field[iy * FIELD + ix]
  }

  const paint = () => {
    const d = img.data
    for (let i = 0; i < FIELD * FIELD; i++) {
      const t = Math.min(1, field[i] * 0.62)
      const g = t * t
      d[i * 4] = 6 + g * 66
      d[i * 4 + 1] = 16 + g * 196
      d[i * 4 + 2] = 36 + g * 210
      d[i * 4 + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
    tex.needsUpdate = true
  }

  let tick = 0
  const step = () => {
    const turn = params.turn
    const speed = params.speed
    const deposit = params.deposit
    const half = FIELD / 2

    for (let i = 0; i < COUNT; i++) {
      const ang = pa[i]
      // 左中右三个探子，谁闻到的味道重就往哪边偏
      const f = smell(px[i] + Math.cos(ang) * SENSE_DIST, py[i] + Math.sin(ang) * SENSE_DIST)
      const l = smell(px[i] + Math.cos(ang - turn) * SENSE_DIST, py[i] + Math.sin(ang - turn) * SENSE_DIST)
      const r = smell(px[i] + Math.cos(ang + turn) * SENSE_DIST, py[i] + Math.sin(ang + turn) * SENSE_DIST)
      if (f > l && f > r) {
        // 正前方最好，别乱拐
      } else if (l > r) pa[i] = ang - turn * 0.6
      else if (r > l) pa[i] = ang + turn * 0.6
      else pa[i] = ang + (Math.random() - 0.5) * 0.9

      px[i] += Math.cos(pa[i]) * speed
      py[i] += Math.sin(pa[i]) * speed
      if (px[i] < 0) px[i] += FIELD
      else if (px[i] >= FIELD) px[i] -= FIELD
      if (py[i] < 0) py[i] += FIELD
      else if (py[i] >= FIELD) py[i] -= FIELD

      const k = idx(px[i], py[i])
      field[k] = Math.min(4, field[k] + deposit)

      positions[i * 3] = (px[i] / FIELD) * SIZE - half
      positions[i * 3 + 1] = 0.06
      positions[i * 3 + 2] = (py[i] / FIELD) * SIZE - half
    }
    ptsGeo.attributes.position.needsUpdate = true

    // 痕迹自己扩散、自己变淡，主干道靠反复踩踏才留得住
    const keep = params.keep
    if (tick % 2 === 0) {
      for (let y = 0; y < FIELD; y++) {
        const ym = ((y - 1 + FIELD) % FIELD) * FIELD
        const yp = ((y + 1) % FIELD) * FIELD
        const row = y * FIELD
        for (let x = 0; x < FIELD; x++) {
          const xm = row + ((x - 1 + FIELD) % FIELD)
          const xp = row + ((x + 1) % FIELD)
          const s = field[xm] + field[xp] + field[ym + x] + field[yp + x]
          blur[row + x] = (field[row + x] * 0.55 + s * 0.1125) * keep
        }
      }
      field.set(blur)
    } else {
      for (let i = 0; i < FIELD * FIELD; i++) field[i] *= keep
    }
    tick++
  }

  // 先演化一阵，打开就是成型的网络
  for (let i = 0; i < 520; i++) step()
  paint()

  let fpsFrames = 0
  let fpsTime = 0
  let disposed = false

  sceneView.animateCallback = (delta) => {
    if (disposed) return
    const dt = Math.min(delta || 0.016, 0.033)
    // 两步一帧，网络重组才看得出来
    step()
    step()
    paint()
    fpsFrames++
    fpsTime += dt
    if (fpsTime >= 0.5) {
      onFps?.(Math.round(fpsFrames / fpsTime))
      fpsFrames = 0
      fpsTime = 0
    }
  }

  return {
    count: COUNT,
    backend: 'CPU · 黏菌寻路',
    dispose() {
      disposed = true
      sceneView.animateCallback = null
      sceneView.clear()
      tex.dispose()
      ground.geometry.dispose()
      ground.material.dispose()
      ptsGeo.dispose()
      ptsMat.dispose()
    },
  }
}
