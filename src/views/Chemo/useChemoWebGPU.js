/**
 * 蚂蚁觅食 —— 信息素场版（经典蚁群算法）
 *
 * 地上只有一张会挥发的味道网格，没有任何路线表。
 * 出去的蚂蚁撒「归巢味」，叼着货回来的撒「食物味」，
 * 每只只做一件事：朝自己该闻的那股味更浓的方向走，顺便再撒一点。
 * 路不是设计出来的，是被走出来的。
 */
import * as THREE from 'three/webgpu'
import {
  Fn,
  attribute,
  cos,
  float,
  instanceIndex,
  positionLocal,
  select,
  sin,
  uniform,
  vec3,
} from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import SceneView from '@/components/SceneView/index.js'

const FIELD_SIZE = 26
const HALF = FIELD_SIZE / 2

const GRID = 128 // 信息素网格，每格约 20cm
const CELL = FIELD_SIZE / GRID
const CELLS = GRID * GRID

const ANT_N = 130
const NEST_R = 1.4
const BASE_SPEED = 3.0
const ANT_SCALE = 0.72

// 食物 20 口，每口至少隔这么久——不然一群蚂蚁一口闷，节奏全乱
const FOOD_BITES = 20
const BITE = 1 / FOOD_BITES
const BITE_INTERVAL = 0.55
const FOOD_HIT_R = 1.2

// 两块石头，蚂蚁得绕着走
const OBSTACLES = [
  { x: -5.6, z: -3.8, hw: 2.0, hd: 1.0, ang: 0.36 },
  { x: 6.2, z: 3.6, hw: 1.3, hd: 1.8, ang: -0.52 },
].map((o) => ({ ...o, cs: Math.cos(o.ang), sn: Math.sin(o.ang) }))

function inObstacle(x, z, pad = 0) {
  return OBSTACLES.some((ob) => {
    const dx = x - ob.x
    const dz = z - ob.z
    const lx = dx * ob.cs + dz * ob.sn
    const lz = dz * ob.cs - dx * ob.sn
    return Math.abs(lx) < ob.hw + pad && Math.abs(lz) < ob.hd + pad
  })
}

/**
 * 装配蚂蚁觅食场景
 * @param {{ container: HTMLElement, options: object, params: object, onFps: Function }} ctx
 */
export async function createChemoWebGPU({ container, options, params, onFps }) {
  const sceneView = new SceneView(container, { ...options, renderer: { type: 'webgpu' } })
  sceneView.camera.position.set(0, 15, 15)
  sceneView.start()

  await sceneView.ready
  sceneView.controls?.update()

  /* ---------------- 场 ---------------- */
  // 只留一股味：扛着食物往回走的蚂蚁撒的「食物味」。返程不用闻味，它认得家
  const fieldR = new Float32Array(CELLS)
  const nextR = new Float32Array(CELLS)
  const solid = new Uint8Array(CELLS)
  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      const wx = (gx + 0.5) * CELL - HALF
      const wz = (gy + 0.5) * CELL - HALF
      if (inObstacle(wx, wz)) solid[gy * GRID + gx] = 1
    }
  }

  const texData = new Uint8Array(CELLS * 4)
  const fieldTex = new THREE.DataTexture(texData, GRID, GRID, THREE.RGBAFormat)
  fieldTex.minFilter = THREE.LinearFilter
  fieldTex.magFilter = THREE.LinearFilter
  fieldTex.needsUpdate = true

  /* ---------------- 地面 ---------------- */
  const planeGeo = new THREE.PlaneGeometry(FIELD_SIZE, FIELD_SIZE)
  planeGeo.rotateX(-Math.PI / 2)
  const groundMat = new THREE.MeshBasicMaterial({ map: fieldTex })
  const ground = new THREE.Mesh(planeGeo, groundMat)
  ground.position.y = -0.02
  sceneView.scene.add(ground)

  /* ---------------- 蚁群 ---------------- */
  // 每只：x, z, 朝向, 是否返程；另一组：带货, 出巢时长
  const ants = new Float32Array(ANT_N * 4)
  const antAux = new Float32Array(ANT_N * 2)
  const antSeed = new Float32Array(ANT_N)
  for (let i = 0; i < ANT_N; i++) {
    const a = Math.random() * Math.PI * 2
    const r = Math.sqrt(Math.random()) * NEST_R * 0.9
    ants[i * 4] = Math.cos(a) * r
    ants[i * 4 + 1] = Math.sin(a) * r
    ants[i * 4 + 2] = a
    antSeed[i] = Math.random() * 100
  }

  const antGeo = buildAntGeometry()
  const antStateAttr = new THREE.InstancedBufferAttribute(ants, 4)
  const antCarryAttr = new THREE.InstancedBufferAttribute(antAux, 2)
  antGeo.setAttribute('aAnt', antStateAttr)
  antGeo.setAttribute('aAux', antCarryAttr)

  const uTime = uniform(0)
  const antMat = new THREE.MeshStandardNodeMaterial({ flatShading: true, roughness: 0.88, metalness: 0 })
  {
    const st = attribute('aAnt', 'vec4')
    const pivot = attribute('aLegPivot', 'vec3')
    const phase = attribute('aLegPhase', 'float')
    const amp = attribute('aLegAmp', 'float')
    const swing = sin(uTime.mul(16).add(phase).add(instanceIndex.toFloat().mul(1.7))).mul(amp)
    const co = cos(swing)
    const si = sin(swing)
    const o = positionLocal.sub(pivot)
    const swung = vec3(o.x.mul(co).sub(o.z.mul(si)), o.y, o.x.mul(si).add(o.z.mul(co))).add(pivot)
    const lp = swung.mul(ANT_SCALE)
    const c = cos(st.z)
    const s = sin(st.z)
    antMat.positionNode = vec3(
      st.x.add(c.mul(lp.x).sub(s.mul(lp.z))),
      lp.y,
      st.y.add(s.mul(lp.x).add(c.mul(lp.z)))
    )
    // 出去的白，扛着货回来的橙
    antMat.colorNode = select(st.w.greaterThan(0.5), vec3(1.0, 0.52, 0.16), vec3(0.3, 0.26, 0.22))
  }
  const antMesh = new THREE.InstancedMesh(antGeo, antMat, ANT_N)
  antMesh.frustumCulled = false
  sceneView.scene.add(antMesh)

  // 嘴上的那一口（跟蚂蚁共用同一份实例数据）
  const carriedGeo = new THREE.BoxGeometry(0.15, 0.12, 0.15)
  carriedGeo.setAttribute('aAnt', antStateAttr)
  carriedGeo.setAttribute('aAux', antCarryAttr)
  const carriedMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, metalness: 0.05 })
  {
    const st = attribute('aAnt', 'vec4')
    const ax = attribute('aAux', 'vec2')
    const c = cos(st.z)
    const s = sin(st.z)
    const k = select(ax.x.greaterThan(0.5), float(1), float(0))
    carriedMat.positionNode = vec3(
      st.x.add(c.mul(k.mul(0.46))).add(positionLocal.x.mul(k)),
      k.mul(0.34).add(positionLocal.y.mul(k)),
      st.y.add(s.mul(k.mul(0.46))).add(positionLocal.z.mul(k))
    )
    carriedMat.colorNode = vec3(1.0, 0.84, 0.42)
  }
  const carriedMesh = new THREE.InstancedMesh(carriedGeo, carriedMat, ANT_N)
  carriedMesh.frustumCulled = false
  sceneView.scene.add(carriedMesh)

  /* ---------------- 食物 ---------------- */
  const foodGeo = buildFoodGeometry()
  const foodMat = new THREE.MeshStandardMaterial({ color: 0xf0a63c, roughness: 0.65, metalness: 0.05 })
  const foodMesh = new THREE.Mesh(foodGeo, foodMat)
  foodMesh.visible = false
  sceneView.scene.add(foodMesh)

  const pile = { x: 0, z: 0, left: 0, lastBite: -99 }
  // 同时抢食物的只数上限，不然全队一波涌上来，节奏全崩
  const MAX_LOADERS = 8
  let loaders = 0

  /* ---------------- 巢 ---------------- */
  const nestRingGeo = new THREE.TorusGeometry(1.4, 0.055, 6, 44)
  nestRingGeo.rotateX(-Math.PI / 2)
  const nestRingMat = new THREE.MeshBasicMaterial({ color: 0x59f2ff })
  const nestRing = new THREE.Mesh(nestRingGeo, nestRingMat)
  nestRing.position.y = 0.02
  sceneView.scene.add(nestRing)

  const moundGeo = new THREE.SphereGeometry(1.0, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2)
  moundGeo.scale(1, 0.4, 1)
  const moundMat = new THREE.MeshStandardMaterial({ color: 0x4d3826, roughness: 0.95 })
  const mound = new THREE.Mesh(moundGeo, moundMat)
  mound.position.y = 0.01
  sceneView.scene.add(mound)

  const holeGeo = new THREE.CircleGeometry(0.22, 16)
  holeGeo.rotateX(-Math.PI / 2)
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x05050a })
  const hole = new THREE.Mesh(holeGeo, holeMat)
  hole.position.y = 0.39
  sceneView.scene.add(hole)

  /* ---------------- 石头 ---------------- */
  const rocks = OBSTACLES.map((ob) => {
    const group = new THREE.Group()
    const geo = new THREE.BoxGeometry(ob.hw * 2, 0.7, ob.hd * 2)
    const mat = new THREE.MeshStandardMaterial({ color: 0x1b2430, roughness: 0.9, metalness: 0.05, flatShading: true })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.y = 0.35
    const edgeGeo = new THREE.EdgesGeometry(geo)
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x4cb7e0, transparent: true, opacity: 0.55 })
    const edge = new THREE.LineSegments(edgeGeo, edgeMat)
    edge.position.y = 0.35
    group.add(mesh, edge)
    group.position.set(ob.x, 0, ob.z)
    group.rotation.y = -ob.ang
    sceneView.scene.add(group)
    return { group, geo, mat, edgeGeo, edgeMat }
  })

  /* ---------------- 模拟 ---------------- */
  const evapRate = () => 0.18 / (params.pheromone * 0.8 + 0.2)
  const depositAmt = () => 0.02 + params.pheromone * 0.05

  function stepField(dt) {
    const keep = Math.exp(-evapRate() * dt)
    const diffuse = 0.045
    for (let gy = 0; gy < GRID; gy++) {
      const row = gy * GRID
      for (let gx = 0; gx < GRID; gx++) {
        const i = row + gx
        if (solid[i]) {
          nextR[i] = 0
          continue
        }
        const l = gx > 0 ? i - 1 : i
        const r = gx < GRID - 1 ? i + 1 : i
        const d = gy > 0 ? i - GRID : i
        const u = gy < GRID - 1 ? i + GRID : i
        const vr = fieldR[i]
        const ar = (fieldR[l] + fieldR[r] + fieldR[d] + fieldR[u]) * 0.25
        nextR[i] = (vr + (ar - vr) * diffuse) * keep
      }
    }
    fieldR.set(nextR)
  }

  const sampleAt = (arr, x, z) => {
    const gx = (x + HALF) / CELL - 0.5
    const gy = (z + HALF) / CELL - 0.5
    const x0 = Math.floor(gx)
    const y0 = Math.floor(gy)
    const tx = gx - x0
    const ty = gy - y0
    const at = (ix, iy) => {
      const cx = ix < 0 ? 0 : ix >= GRID ? GRID - 1 : ix
      const cy = iy < 0 ? 0 : iy >= GRID ? GRID - 1 : iy
      return arr[cy * GRID + cx]
    }
    const c00 = at(x0, y0)
    const c10 = at(x0 + 1, y0)
    const c01 = at(x0, y0 + 1)
    const c11 = at(x0 + 1, y0 + 1)
    return (c00 * (1 - tx) + c10 * tx) * (1 - ty) + (c01 * (1 - tx) + c11 * tx) * ty
  }

  function resolveObstacle(x, z) {
    let ox = 0
    let oz = 0
    for (const ob of OBSTACLES) {
      const rx = x - ob.x
      const rz = z - ob.z
      const lx = rx * ob.cs + rz * ob.sn
      const lz = rz * ob.cs - rx * ob.sn
      const bx = ob.hw + 0.4 - Math.abs(lx)
      const bz = ob.hd + 0.4 - Math.abs(lz)
      if (bx > 0 && bz > 0) {
        const useX = bx < bz
        const fx = useX ? bx * Math.sign(lx || 1) : 0
        const fz = useX ? 0 : bz * Math.sign(lz || 1)
        ox += fx * ob.cs - fz * ob.sn
        oz += fx * ob.sn + fz * ob.cs
      }
    }
    return [ox, oz]
  }

  // 空间哈希：用于邻蚁分离，避免一窝叠成一坨
  const NB = 20
  const NBW = FIELD_SIZE / NB
  const cellHead = new Int32Array(NB * NB)
  const cellNext = new Int32Array(ANT_N)
  const bucketOf = (x, z) => {
    const cx = Math.min(NB - 1, Math.max(0, Math.floor((x + HALF) / NBW)))
    const cz = Math.min(NB - 1, Math.max(0, Math.floor((z + HALF) / NBW)))
    return cz * NB + cx
  }

  function stepAnts(dt) {
    const speed = BASE_SPEED * params.speed
    const deposit = depositAmt()
    const smell = params.gain
    const follow = 40 * params.pheromone
    const wander = params.wander * 0.9
    const hasFood = pile.left > 0.001
    const now = uTime.value

    cellHead.fill(-1)
    for (let i = 0; i < ANT_N; i++) {
      const k = bucketOf(ants[i * 4], ants[i * 4 + 1])
      cellNext[i] = cellHead[k]
      cellHead[k] = i
    }

    for (let i = 0; i < ANT_N; i++) {
      const b = i * 4
      let x = ants[b]
      let z = ants[b + 1]
      let head = ants[b + 2]
      const back = ants[b + 3] > 0.5
      let carry = antAux[i * 2]
      let age = antAux[i * 2 + 1]
      const seed = antSeed[i]

      // 出去找吃的就追这股食物味，回来时认家
      const own = fieldR
      const gx = sampleAt(own, x + CELL, z) - sampleAt(own, x - CELL, z)
      const gz = sampleAt(own, x, z + CELL) - sampleAt(own, x, z - CELL)

      // 头慢慢摆，看着才不像抽搐
      const wob =
        Math.sin(now * 1.7 + seed * 4.3) * 0.7 +
        Math.sin(now * 0.61 + seed * 2.1) * 0.5 +
        Math.sin(now * 3.9 + seed * 7.7) * 0.55
      head += wob * wander * dt

      let dx = Math.cos(head) + gx * follow
      let dz = Math.sin(head) + gz * follow

      // 快到边界就往回拐，别贴着墙蹭
      const edge = HALF - 1.5
      if (x > edge) dx -= (x - edge) * 2.2
      if (x < -edge) dx += (-edge - x) * 2.2
      if (z > edge) dz -= (z - edge) * 2.2
      if (z < -edge) dz += (-edge - z) * 2.2

      // 谁都不想跟谁叠一块儿，排着走才像话
      const sep = 0.46
      const cb = bucketOf(x, z)
      const c0x = cb % NB
      const c0z = (cb - c0x) / NB
      for (let oz2 = -1; oz2 <= 1; oz2++) {
        const cz2 = c0z + oz2
        if (cz2 < 0 || cz2 >= NB) continue
        for (let ox2 = -1; ox2 <= 1; ox2++) {
          const cx2 = c0x + ox2
          if (cx2 < 0 || cx2 >= NB) continue
          for (let j = cellHead[cz2 * NB + cx2]; j !== -1; j = cellNext[j]) {
            if (j === i) continue
            const px = x - ants[j * 4]
            const pz = z - ants[j * 4 + 1]
            const d2 = px * px + pz * pz
            if (d2 < sep * sep && d2 > 1e-6) {
              const d = Math.sqrt(d2)
              const push = (1 - d / sep) * 1.6
              dx += (px / d) * push
              dz += (pz / d) * push
            }
          }
        }
      }

      // 闻到吃的就朝那边拐（嗅觉有半径，远了闻不到）
      if (!back && hasFood) {
        const fx = pile.x - x
        const fz = pile.z - z
        const dist = Math.hypot(fx, fz)
        const near = Math.min(1, Math.max(0, (smell - dist) / Math.max(0.5, smell)))
        if (near > 0 && dist > 0.05) {
          dx += (fx / dist) * near * 1.8
          dz += (fz / dist) * near * 1.8
        }
        if (dist < FOOD_HIT_R && loaders < MAX_LOADERS) {
          ants[b + 3] = 1
          carry = 1
          age = 0
          loaders++
        }
      }

      // 返程认家：巢的位置是知道的，别跟气味较劲——否则会被自己人撒的那团味困住
      if (back) {
        const r = Math.hypot(x, z) || 1
        dx = -x / r
        dz = -z / r
      }

      const len = Math.hypot(dx, dz) || 1
      dx /= len
      dz /= len
      head = Math.atan2(dz, dx)

      let nx = x + dx * speed * dt
      let nz = z + dz * speed * dt
      const [ox, oz] = resolveObstacle(nx, nz)
      if (ox || oz) {
        // 先退到墙外，再顺着墙蹭一小步，不然会顶着墙原地抖
        nx += ox
        nz += oz
        const nl = Math.hypot(ox, oz) || 1
        const tx = -oz / nl
        const tz = ox / nl
        const dir = dx * tx + dz * tz >= 0 ? 1 : -1
        nx += tx * dir * speed * dt
        nz += tz * dir * speed * dt
        dx = tx * dir
        dz = tz * dir
      }
      if (nx > HALF - 0.3) {
        nx = HALF - 0.3
        dx = -Math.abs(dx)
      } else if (nx < -HALF + 0.3) {
        nx = -HALF + 0.3
        dx = Math.abs(dx)
      }
      if (nz > HALF - 0.3) {
        nz = HALF - 0.3
        dz = -Math.abs(dz)
      } else if (nz < -HALF + 0.3) {
        nz = -HALF + 0.3
        dz = Math.abs(dz)
      }
      head = Math.atan2(dz, dx)

      // 出去太久还没找到，就当它自己放弃回巢了
      if (!back && age > 28) {
        const a = Math.random() * Math.PI * 2
        const rr = Math.sqrt(Math.random()) * NEST_R * 0.8
        nx = Math.cos(a) * rr
        nz = Math.sin(a) * rr
        age = 0
        head = a
      }

      // 边爬边撒：出程撒归巢味，回程撒食物味
      const cx = Math.min(GRID - 1, Math.max(0, Math.floor((nx + HALF) / CELL)))
      const cz = Math.min(GRID - 1, Math.max(0, Math.floor((nz + HALF) / CELL)))
      const ci = cz * GRID + cx
      if (!solid[ci] && back) {
        // 扛着货的才撒，但快到家就别撒了，不然巢边一团浓雾把出巢的又拽回来
        if (nx * nx + nz * nz > 6.25) fieldR[ci] += deposit
      }

      // 到家：放下货（咬掉一口），转身再出去
      if (back && nx * nx + nz * nz < NEST_R * NEST_R) {
        if (carry > 0.5) {
          if (pile.left > 0.001 && now - pile.lastBite > BITE_INTERVAL) {
            pile.left = Math.max(0, pile.left - BITE)
            pile.lastBite = now
          }
          loaders = Math.max(0, loaders - 1)
        }
        ants[b + 3] = 0
        carry = 0
        age = 0
        head = Math.random() * Math.PI * 2
      }

      ants[b] = nx
      ants[b + 1] = nz
      ants[b + 2] = head
      antAux[i * 2] = carry
      antAux[i * 2 + 1] = age + dt
    }

    antStateAttr.needsUpdate = true
    antCarryAttr.needsUpdate = true
  }

  function paintField() {
    // 纹理的 v 轴跟世界 z 是反的，写的时候翻一行
    for (let gy = 0; gy < GRID; gy++) {
      const src = gy * GRID
      const dst = (GRID - 1 - gy) * GRID * 4
      for (let gx = 0; gx < GRID; gx++) {
        const i = src + gx
        const r = Math.min(1, fieldR[i] * 0.5)
        const k = dst + gx * 4
        // 深蓝底上一条暖橙的味路
        texData[k] = Math.min(255, 4 + r * 250)
        texData[k + 1] = Math.min(255, 8 + r * 92)
        texData[k + 2] = Math.min(255, 16 + r * 34)
        texData[k + 3] = 255
      }
    }
    fieldTex.needsUpdate = true
  }

  function syncFood() {
    const on = pile.left > 0.001
    foodMesh.visible = on
    if (!on) return
    foodMesh.position.set(pile.x, 0, pile.z)
    const s = 0.55 + 0.45 * Math.sqrt(pile.left)
    foodMesh.scale.setScalar(s)
  }

  /* ---------------- 放食物 ---------------- */
  const placeFood = (x, z) => {
    pile.x = x
    pile.z = z
    pile.left = 1
    pile.lastBite = uTime.value - 9
    syncFood()
    return 0
  }

  const raycaster = new THREE.Raycaster()
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const hitPoint = new THREE.Vector3()
  let placing = false
  let lastTry = ''
  let downX = 0
  let downY = 0
  const onDown = (e) => {
    downX = e.clientX
    downY = e.clientY
  }
  const onUp = (e) => {
    if (!placing) return (lastTry = 'not-placing')
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return (lastTry = 'drag')
    const rect = container.getBoundingClientRect()
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    )
    raycaster.setFromCamera(ndc, sceneView.camera)
    if (!raycaster.ray.intersectPlane(groundPlane, hitPoint)) return (lastTry = 'no-hit')
    const x = THREE.MathUtils.clamp(hitPoint.x, -HALF + 0.6, HALF - 0.6)
    const z = THREE.MathUtils.clamp(hitPoint.z, -HALF + 0.6, HALF - 0.6)
    if (inObstacle(x, z, 0.9)) return (lastTry = 'blocked')
    lastTry = `ok ${x.toFixed(2)},${z.toFixed(2)}`
    placeFood(x, z)
    params.foodPlaced?.(x, z)
  }
  container.addEventListener('pointerdown', onDown)
  container.addEventListener('pointerup', onUp)

  /* ---------------- 主循环 ---------------- */
  let disposed = false
  let fpsTimer = 0
  let fpsFrames = 0
  let paintAcc = 0

  sceneView.animateCallback = (delta) => {
    if (disposed) return
    const dt = Math.min(delta || 0.016, 0.05)
    uTime.value += dt

    stepField(dt)
    stepAnts(dt)
    syncFood()

    paintAcc += dt
    if (paintAcc > 0.05) {
      paintAcc = 0
      paintField()
    }

    fpsFrames++
    fpsTimer += dt
    if (fpsTimer > 0.5) {
      onFps?.(Math.round(fpsFrames / fpsTimer))
      fpsFrames = 0
      fpsTimer = 0
    }
  }

  paintField()

  return {
    count: ANT_N,
    squad: { total: ANT_N },
    backend: 'WebGPU · Pheromone Field',
    dump() {
      let out = 0
      let back = 0
      let carrying = 0
      for (let i = 0; i < ANT_N; i++) {
        if (ants[i * 4 + 3] > 0.5) back++
        else out++
        if (antAux[i * 2] > 0.5) carrying++
      }
      return {
        out,
        back,
        carrying,
        head: Array.from({ length: 5 }, (_, k) => [+ants[k * 4].toFixed(2), +ants[k * 4 + 1].toFixed(2)]),
        food: pile.left > 0.001 ? { x: +pile.x.toFixed(2), z: +pile.z.toFixed(2), left: +pile.left.toFixed(2) } : null,
        rocks: OBSTACLES.map((o) => ({ x: o.x, z: o.z })),
      }
    },
    dropFood(x, z) {
      if (inObstacle(x, z, 0.9)) return -1
      return placeFood(x, z)
    },
    lastTry() {
      return lastTry
    },
    beginPlacing(on) {
      placing = on
    },
    dispose() {
      disposed = true
      container.removeEventListener('pointerdown', onDown)
      container.removeEventListener('pointerup', onUp)
      sceneView.scene?.remove(
        ground,
        antMesh,
        carriedMesh,
        foodMesh,
        nestRing,
        mound,
        hole,
        ...rocks.map((r) => r.group)
      )
      groundMat.dispose()
      planeGeo.dispose()
      fieldTex.dispose()
      antMat.dispose()
      antGeo.dispose()
      carriedMat.dispose()
      carriedGeo.dispose()
      foodMat.dispose()
      foodGeo.dispose()
      nestRingGeo.dispose()
      nestRingMat.dispose()
      moundGeo.dispose()
      moundMat.dispose()
      holeGeo.dispose()
      holeMat.dispose()
      rocks.forEach((r) => {
        r.geo.dispose()
        r.mat.dispose()
        r.edgeGeo.dispose()
        r.edgeMat.dispose()
      })
      sceneView.dispose?.()
    },
  }
}

// 一小堆食物碎屑
function buildFoodGeometry() {
  const parts = []
  const spots = [
    [0, 0, 0, 0.5, 0.4, 0.5, 0.3],
    [0.34, 0, 0.18, 0.34, 0.5, 0.3, -0.5],
    [-0.3, 0, 0.22, 0.3, 0.32, 0.34, 0.8],
    [0.1, 0, -0.32, 0.32, 0.28, 0.3, 1.4],
    [-0.26, 0, -0.26, 0.26, 0.36, 0.24, 0.1],
  ]
  for (const [x, , z, w, h, d, r] of spots) {
    const g = new THREE.BoxGeometry(w, h, d)
    g.rotateY(r)
    g.translate(x, h * 0.5, z)
    parts.push(g)
  }
  return mergeGeometries(parts)
}

// 一只低模蚂蚁：局部 +X 为前进方向、脚落在 y=0，每条腿带髋部枢轴供着色器摆动
function buildAntGeometry() {
  const parts = []
  const addPart = (geo, pivot, phase, amp) => {
    const n = geo.attributes.position.count
    const p = new Float32Array(n * 3)
    const ph = new Float32Array(n)
    const am = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      p[i * 3] = pivot[0]
      p[i * 3 + 1] = pivot[1]
      p[i * 3 + 2] = pivot[2]
      ph[i] = phase
      am[i] = amp
    }
    geo.setAttribute('aLegPivot', new THREE.BufferAttribute(p, 3))
    geo.setAttribute('aLegPhase', new THREE.BufferAttribute(ph, 1))
    geo.setAttribute('aLegAmp', new THREE.BufferAttribute(am, 1))
    parts.push(geo)
  }
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d)

  const abdomen = box(0.42, 0.22, 0.3)
  abdomen.translate(-0.32, 0.16, 0)
  addPart(abdomen, [0, 0, 0], 0, 0)
  const thorax = box(0.3, 0.19, 0.22)
  thorax.translate(0, 0.15, 0)
  addPart(thorax, [0, 0, 0], 0, 0)
  const head = box(0.24, 0.19, 0.2)
  head.translate(0.28, 0.16, 0)
  addPart(head, [0, 0, 0], 0, 0)

  const legs = [
    [-0.12, 1, 0],
    [0.0, 1, Math.PI],
    [0.12, 1, 0],
    [-0.12, -1, Math.PI],
    [0.0, -1, 0],
    [0.12, -1, Math.PI],
  ]
  for (const [xo, side, phase] of legs) {
    const g = box(0.045, 0.045, 0.46)
    g.rotateX(side * 0.42)
    g.translate(0, 0, side * 0.2)
    const hipZ = side * 0.06
    g.translate(xo, 0.15, hipZ)
    addPart(g, [xo, 0.15, hipZ], phase, 0.32)
  }

  const antL = box(0.3, 0.028, 0.028)
  antL.rotateY(0.5)
  antL.rotateZ(0.45)
  antL.translate(0.46, 0.24, 0.08)
  addPart(antL, [0.32, 0.18, 0.06], 0.6, 0.14)
  const antR = box(0.3, 0.028, 0.028)
  antR.rotateY(-0.5)
  antR.rotateZ(0.45)
  antR.translate(0.46, 0.24, -0.08)
  addPart(antR, [0.32, 0.18, -0.06], 3.7, 0.14)

  return mergeGeometries(parts)
}
