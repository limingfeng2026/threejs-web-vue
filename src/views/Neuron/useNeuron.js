/**
 * 神经元网络的自组织临界 —— 每个神经元只会“攒够电位就放电”
 * 突触刚用过要歇一会儿，抑制细胞负责踩刹车，网络就自己滑到临界点
 */
import * as THREE from 'three'
import SceneView from '@/components/SceneView/index.js'

const N = 1600
const SIDE = 19
const REFR = 4
const MAX_OUT = 3
const INH_RATIO = 0.16
const DECAY = 0.94
const TH = 0.6

export function createNeuron({ container, options, params, onFps, onAvalanche, onRate }) {
  const sceneView = new SceneView(container, options)
  sceneView.camera.position.set(0, 22, 14)
  sceneView.controls?.update()
  sceneView.start()

  // ---- 撒点 ----
  const px = new Float32Array(N)
  const py = new Float32Array(N)
  const v = new Float32Array(N)
  const refr = new Uint8Array(N)
  const inh = new Uint8Array(N)
  // 抖动网格排布，一眼看得出这是一片神经元阵列而不是一坨随机点
  const GX = 48
  const GY = Math.ceil(N / GX)
  for (let i = 0; i < N; i++) {
    const gx = i % GX
    const gy = (i / GX) | 0
    px[i] = (gx / (GX - 1) - 0.5) * SIDE + (Math.random() - 0.5) * ((SIDE / GX) * 0.45)
    py[i] = (gy / (GY - 1) - 0.5) * SIDE + (Math.random() - 0.5) * ((SIDE / GY) * 0.45)
    inh[i] = Math.random() < INH_RATIO ? 1 : 0
  }

  // ---- 连接：近邻为主 + 少量长程，存成 CSR ----
  const outStart = new Int32Array(N + 1)
  const outTo = new Int32Array(N * MAX_OUT)
  let edgeCount = 0
  const pick = new Int32Array(24)
  for (let i = 0; i < N; i++) {
    outStart[i] = edgeCount
    const k = 2 + ((Math.random() * (MAX_OUT - 2)) | 0)
    for (let c = 0; c < 24; c++) pick[c] = (Math.random() * N) | 0
    // 先按距离把候选排一遍，取前几个当近邻
    for (let a = 1; a < 24; a++) {
      const key = pick[a]
      const dk = (px[key] - px[i]) ** 2 + (py[key] - py[i]) ** 2
      let b = a - 1
      while (b >= 0) {
        const db = (px[pick[b]] - px[i]) ** 2 + (py[pick[b]] - py[i]) ** 2
        if (db <= dk) break
        pick[b + 1] = pick[b]
        b--
      }
      pick[b + 1] = key
    }
    for (let m = 0; m < k; m++) {
      // 绝大多数只连身边的邻居，长程连线只留一点点当“高速公路”
      const j = Math.random() < 0.05 ? (Math.random() * N) | 0 : pick[1 + ((Math.random() * 6) | 0)]
      if (j !== i && edgeCount < outTo.length) outTo[edgeCount++] = j
    }
  }
  outStart[N] = edgeCount
  const E = edgeCount
  const avail = new Float32Array(E).fill(1)
  const glowCap = new Float32Array(E)
  const glow = new Float32Array(E)

  // ---- 节点 ----
  const nodeGeo = new THREE.IcosahedronGeometry(0.11, 0)
  const nodeMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.05, flatShading: true })
  const nodes = new THREE.InstancedMesh(nodeGeo, nodeMat, N)
  nodes.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  sceneView.scene.add(nodes)

  const dummy = new THREE.Object3D()
  const cBase = new THREE.Color(0x1f4f6b)
  const cInh = new THREE.Color(0x5a3a72)
  const cHot = new THREE.Color(0xddfbff)
  const tmpColor = new THREE.Color()
  for (let i = 0; i < N; i++) {
    dummy.position.set(px[i], 0, py[i])
    dummy.updateMatrix()
    nodes.setMatrixAt(i, dummy.matrix)
    nodes.setColorAt(i, inh[i] ? cInh : cBase)
  }
  nodes.instanceColor.needsUpdate = true

  // ---- 突触：一根线一条边，颜色随脉冲亮起 ----
  const linePos = new Float32Array(E * 6)
  const lineCol = new Float32Array(E * 6)
  for (let i = 0; i < N; i++) {
    for (let e = outStart[i]; e < outStart[i + 1]; e++) {
      const j = outTo[e]
      linePos[e * 6] = px[i]
      linePos[e * 6 + 1] = 0
      linePos[e * 6 + 2] = py[i]
      linePos[e * 6 + 3] = px[j]
      linePos[e * 6 + 4] = 0
      linePos[e * 6 + 5] = py[j]
    }
  }
  // 长程连线亮起来太抢戏，按长度压低亮度
  for (let e = 0; e < E; e++) {
    const dx = linePos[e * 6 + 3] - linePos[e * 6]
    const dz = linePos[e * 6 + 5] - linePos[e * 6 + 2]
    glowCap[e] = Math.min(1, 3.2 / (Math.hypot(dx, dz) + 0.001))
  }

  const lineGeo = new THREE.BufferGeometry()
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3))
  lineGeo.setAttribute('color', new THREE.BufferAttribute(lineCol, 3))
  const lines = new THREE.LineSegments(
    lineGeo,
    new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
  )
  sceneView.scene.add(lines)

  let firedThisStep = 0
  let rateAcc = 0
  let rateTime = 0
  let avalanche = 0
  let quiet = 0
  let bursting = false

  const fire = (i) => {
    v[i] = 0
    refr[i] = REFR
    firedThisStep++
    const sign = inh[i] ? -1 : 1
    const w = params.weight
    for (let e = outStart[i]; e < outStart[i + 1]; e++) {
      // 突触刚传过信号，暂时变弱，这就是网络不会一把烧穿的原因
      v[outTo[e]] += sign * w * avail[e]
      avail[e] *= 1 - params.deplete
      glow[e] = glowCap[e]
    }
  }

  const step = (dt) => {
    firedThisStep = 0
    rateAcc += 0
    for (let i = 0; i < N; i++) {
      if (refr[i] > 0) {
        refr[i]--
        continue
      }
      v[i] = v[i] * DECAY + (Math.random() - 0.45) * params.noise
      if (v[i] >= TH) fire(i)
    }
    for (let e = 0; e < E; e++) {
      if (avail[e] < 1) {
        avail[e] = Math.min(1, avail[e] + 0.02)
      }
      if (glow[e] > 0) glow[e] *= 0.86
    }

    rateAcc += firedThisStep
    rateTime += 1 / 60
    if (rateTime >= 1) {
      onRate?.(Math.round(rateAcc))
      rateAcc = 0
      rateTime = 0
    }

    // 雪崩：连续放电的一整串算一次，安静下来就结算
    if (bursting) {
      avalanche += firedThisStep
      if (firedThisStep === 0) {
        if (++quiet > 8) {
          onAvalanche?.(avalanche)
          bursting = false
          avalanche = 0
          quiet = 0
        }
      } else {
        quiet = 0
      }
    } else if (firedThisStep > 4) {
      bursting = true
      avalanche = firedThisStep
      quiet = 0
    }
    // 节点亮度跟随电位
    for (let i = 0; i < N; i++) {
      const t = Math.min(1, Math.max(0, v[i]))
      if (t > 0.05) {
        tmpColor.copy(inh[i] ? cInh : cBase).lerp(cHot, t * t)
      } else {
        tmpColor.copy(inh[i] ? cInh : cBase)
      }
      nodes.setColorAt(i, tmpColor)
    }
    nodes.instanceColor.needsUpdate = true

    // 突触颜色：平时几乎不可见，有过脉冲就亮一下再淡下去
    for (let e = 0; e < E; e++) {
      const g = glow[e]
      const o = e * 6
      const c = 0.003 + g
      lineCol[o] = 0.05 * c
      lineCol[o + 1] = 0.55 * c
      lineCol[o + 2] = 0.75 * c
      lineCol[o + 3] = 0.05 * c
      lineCol[o + 4] = 0.55 * c
      lineCol[o + 5] = 0.75 * c
    }
    lineGeo.attributes.color.needsUpdate = true
  }

  // 开场先跑一段，打开页面就能看到零星放电和偶发雪崩
  for (let i = 0; i < 420; i++) step(1 / 60)

  let fpsFrames = 0
  let fpsTime = 0
  let disposed = false

  sceneView.animateCallback = (delta) => {
    if (disposed) return
    const dt = Math.min(delta || 0.016, 0.033)
    step(dt)
    fpsFrames++
    fpsTime += dt
    if (fpsTime >= 0.5) {
      onFps?.(Math.round(fpsFrames / fpsTime))
      fpsFrames = 0
      fpsTime = 0
    }
  }

  return {
    count: N,
    edges: E,
    backend: 'CPU · 自组织临界',
    dispose() {
      disposed = true
      sceneView.animateCallback = null
      sceneView.clear()
      nodeGeo.dispose()
      nodeMat.dispose()
      lineGeo.dispose()
      lines.material.dispose()
    },
  }
}
