/**
 * 粒子趋化（Stigmergy）—— WebGPU 版
 *
 * 蚂蚁互相看不见，只跟地面残留的信息素打交道：空手的往外找食、顺着痕迹走，
 * 叼着食物的一路加重痕迹直奔巢。信息素存在 N×N 存储缓冲里，每帧扩散衰减，地面直接画成热力图。
 */
import * as THREE from 'three/webgpu'
import {
  Fn,
  atan,
  attribute,
  clamp,
  cos,
  float,
  instancedArray,
  instanceIndex,
  int,
  mix,
  normalize,
  positionLocal,
  select,
  sin,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import SceneView from '@/components/SceneView/index.js'

const FIELD_N = 192
const FIELD_SIZE = 26
const HALF = FIELD_SIZE / 2
const CELL = FIELD_SIZE / FIELD_N
const CELLS = FIELD_N * FIELD_N

const COUNT = 4096
const NEST_R = 1.6
const DECAY = 0.99
const BASE_SPEED = 2.4
const PROBE = 1.1
const ANT_SCALE = 0.6
const MAX_FOOD = 8 // 手动放置的食物槽位
const FOOD_HIT_R = 0.95 // 蚂蚁叼食判定半径
const FOOD_BITE = 0.006 // 每帧啃掉的存量（同帧并发的读数相同，宁慢勿快）

/**
 * 装配趋化场景
 * @param {{ container: HTMLElement, options: object, params: object, onFps: Function }} ctx
 */
export async function createChemoWebGPU({ container, options, params, onFps }) {
  const sceneView = new SceneView(container, { ...options, renderer: { type: 'webgpu' } })
  sceneView.camera.position.set(0, 16, 19)
  sceneView.start()

  await sceneView.ready
  const renderer = sceneView.renderer
  sceneView.controls?.update()

  // 世界坐标 → 信息素格子下标
  const cellOf = (x, z) => {
    const cx = int(clamp(x.mul(1 / CELL).add(FIELD_N * 0.5), float(0), float(FIELD_N - 1)))
    const cz = int(clamp(z.mul(1 / CELL).add(FIELD_N * 0.5), float(0), float(FIELD_N - 1)))
    return cz.mul(FIELD_N).add(cx)
  }

  // state = (x, z, 朝向角, 是否叼着食物)
  const stateA = instancedArray(COUNT, 'vec4')
  const stateB = instancedArray(COUNT, 'vec4')
  const fieldA = instancedArray(CELLS, 'float')
  const fieldB = instancedArray(CELLS, 'float')
  // food = (x, z, 剩余存量, 序号)
  const food = instancedArray(MAX_FOOD, 'vec4')

  const uDelta = uniform(0.016)
  const uTime = uniform(0)
  const uSpeed = uniform(BASE_SPEED * params.speed)
  const uDeposit = uniform(params.pheromone)
  const uWander = uniform(params.wander)
  const uGain = uniform(params.gain)

  const computeInit = Fn(() => {
    const i = instanceIndex
    const r = hash01(i).mul(1.2)
    const a = hash01(i.add(19)).mul(Math.PI * 2)
    stateA.element(i).assign(vec4(r.mul(cos(a)), r.mul(sin(a)), hash01(i.add(37)).mul(Math.PI * 2), 0))
  })().compute(COUNT)

  const computeClear = Fn(() => {
    fieldA.element(instanceIndex).assign(0)
    fieldB.element(instanceIndex).assign(0)
  })().compute(CELLS)

  // 蚂蚁：三个探头嗅浓度 → 平滑转向 → 走一步 → 叼食/回巢
  const buildSim = (stRead, stWrite, fieldRead) =>
    Fn(() => {
      const i = instanceIndex
      const st = stRead.element(i).toVar()
      const pos = vec2(st.x, st.y).toVar()
      const carry = st.w.toVar()
      const dir = vec2(cos(st.z), sin(st.z)).toVar()

      // 正前、左前、右前三个探头
      const dirL = vec2(dir.x.mul(0.866).sub(dir.y.mul(0.5)), dir.x.mul(0.5).add(dir.y.mul(0.866)))
      const dirR = vec2(dir.x.mul(0.866).add(dir.y.mul(0.5)), dir.y.mul(0.866).sub(dir.x.mul(0.5)))
      const fC = fieldRead.element(cellOf(pos.x.add(dir.x.mul(PROBE)), pos.y.add(dir.y.mul(PROBE)))).toVar()
      const fL = fieldRead.element(cellOf(pos.x.add(dirL.x.mul(PROBE)), pos.y.add(dirL.y.mul(PROBE)))).toVar()
      const fR = fieldRead.element(cellOf(pos.x.add(dirR.x.mul(PROBE)), pos.y.add(dirR.y.mul(PROBE)))).toVar()

      // 只听侧前方比正前更浓的那一点：并上痕迹，而不是被引回巢
      const lateral = clamp(fL.max(fR).sub(fC).mul(5), 0, 1)
      const trail = select(fL.greaterThan(fR), dirL, dirR)

      // 干活的一趟：叼着食物直奔巢，空手向外探索 + 顺痕迹
      const outward = normalize(vec2(pos.x, pos.y).add(vec2(hash01(i.add(5)), hash01(i.add(11))).sub(0.5).mul(0.06)))
      const home = normalize(vec2(pos.x, pos.y).negate().add(vec2(hash01(i.add(7)), hash01(i.add(13))).sub(0.5).mul(0.5)))
      const noise = vec2(hash01(i.add(23)), hash01(i.add(29))).sub(0.5).mul(uWander)
      const wall = clamp(pos.length().sub(HALF - 3.5).mul(0.5), 0, 1)
      const inward = normalize(pos.negate().add(vec2(hash01(i.add(41)), hash01(i.add(43))).sub(0.5).mul(0.4)))
      const seek = dir.mul(0.92).add(outward.mul(0.05)).add(trail.mul(lateral.mul(0.5))).add(noise).add(inward.mul(wall.mul(1.6)))
      const returnHome = dir.mul(0.7).add(home.mul(0.65)).add(noise.mul(0.4))
      const next = normalize(mix(seek, returnHome, carry)).toVar()

      const moved = clamp(pos.add(next.mul(uSpeed.mul(uDelta))), float(-HALF + 0.4), float(HALF - 0.4)).toVar()

      // 碰到食物就叼一口，并把那一块啃小一点
      const nextCarry = carry.toVar()
      for (let k = 0; k < MAX_FOOD; k++) {
        const f = food.element(k).toVar()
        const distF = vec2(f.x.sub(moved.x), f.y.sub(moved.y)).length()
        const bite = nextCarry.lessThan(0.5).and(f.z.greaterThan(0.015)).and(distF.lessThan(FOOD_HIT_R)).toVar()
        nextCarry.assign(select(bite, float(1), nextCarry))
        food.element(k).assign(vec4(f.x, f.y, select(bite, f.z.sub(FOOD_BITE).max(0), f.z), f.w))
      }
      // 到家放下，再空手出门
      nextCarry.assign(select(nextCarry.greaterThan(0.5).and(moved.length().lessThan(NEST_R)), float(0), nextCarry))

      stWrite.element(i).assign(vec4(moved.x, moved.y, atan(next.y, next.x), nextCarry))
    })().compute(COUNT)

  // 信息素：扩散 + 衰减
  const buildDiffuse = (fieldRead, fieldWrite) =>
    Fn(() => {
      const idx = int(instanceIndex)
      const cx = idx.mod(FIELD_N)
      const cz = idx.div(FIELD_N)
      const xl = clamp(cx.sub(1), int(0), int(FIELD_N - 1))
      const xr = clamp(cx.add(1), int(0), int(FIELD_N - 1))
      const zl = clamp(cz.sub(1), int(0), int(FIELD_N - 1))
      const zr = clamp(cz.add(1), int(0), int(FIELD_N - 1))
      const row = cz.mul(FIELD_N)
      const sum = fieldRead
        .element(row.add(xl))
        .add(fieldRead.element(row.add(xr)))
        .add(fieldRead.element(zl.mul(FIELD_N).add(cx)))
        .add(fieldRead.element(zr.mul(FIELD_N).add(cx)))
      fieldWrite.element(idx).assign(fieldRead.element(idx).mul(0.7).add(sum.mul(0.075)).mul(DECAY))
    })().compute(CELLS)

  // 落信息素：叼食的一路重沉积，空手的只留一点点
  const buildDeposit = (stRead, fieldWrite) =>
    Fn(() => {
      const st = stRead.element(instanceIndex)
      const amount = mix(float(0.01), float(0.6), st.w).mul(uDeposit)
      const cell = cellOf(st.x, st.y)
      fieldWrite.element(cell).assign(fieldWrite.element(cell).add(amount))
    })().compute(COUNT)

  const nodes = {}
  for (const [suffix, sA, fA, sB, fB] of [
    ['AB', stateA, fieldA, stateB, fieldB],
    ['BA', stateB, fieldB, stateA, fieldA],
  ]) {
    nodes[suffix] = {
      sim: buildSim(sA, sB, fA),
      diffuse: buildDiffuse(fA, fB),
      deposit: buildDeposit(sB, fB),
    }
  }

  await renderer.computeAsync(computeInit)
  await renderer.computeAsync(computeClear)

  // ---- 地面：直接把信息素场画成热力图 ----
  const planeGeo = new THREE.PlaneGeometry(FIELD_SIZE, FIELD_SIZE)
  planeGeo.rotateX(-Math.PI / 2)

  const makeGround = (field) => {
    const material = new THREE.MeshBasicNodeMaterial()
    const cx = int(clamp(uv().x.mul(float(FIELD_N)), 0.0, float(FIELD_N - 1)))
    const cz = int(clamp(uv().y.mul(float(FIELD_N)), 0.0, float(FIELD_N - 1)))
    const t = clamp(field.element(cz.mul(FIELD_N).add(cx)).mul(uGain), 0, 1).sqrt()
    material.colorNode = mix(
      vec3(0.012, 0.03, 0.055),
      mix(vec3(0.05, 0.26, 0.42), vec3(0.62, 0.96, 1.0), t),
      t
    )
    const mesh = new THREE.Mesh(planeGeo, material)
    mesh.position.y = -0.02
    sceneView.scene.add(mesh)
    return mesh
  }

  // ---- 蚂蚁：程序化低模 + 顶点着色器里摆腿 ----
  const antGeo = buildAntGeometry()

  const makeAnts = (stateBuf) => {
    const material = new THREE.MeshStandardNodeMaterial({
      flatShading: true,
      roughness: 0.45,
      metalness: 0.12,
    })
    const st = stateBuf.toAttribute()
    const pivot = attribute('aLegPivot', 'vec3')
    const phase = attribute('aLegPhase', 'float')
    const amp = attribute('aLegAmp', 'float')

    // 腿绕髋部摆动
    const swing = sin(uTime.mul(14).add(phase)).mul(amp)
    const co = cos(swing)
    const si = sin(swing)
    const o = positionLocal.sub(pivot)
    const swung = vec3(o.x.mul(co).sub(o.z.mul(si)), o.y, o.x.mul(si).add(o.z.mul(co))).add(pivot)
    const lp = swung.mul(ANT_SCALE)

    const c = cos(st.z)
    const s = sin(st.z)
    material.positionNode = vec3(
      st.x.add(c.mul(lp.x).sub(s.mul(lp.z))),
      lp.y.add(sin(uTime.mul(28).add(phase)).mul(amp).mul(0.35)),
      st.y.add(s.mul(lp.x).add(c.mul(lp.z)))
    )
    material.colorNode = mix(vec3(0.34, 0.38, 0.45), vec3(1.0, 0.6, 0.2), st.w)

    const mesh = new THREE.InstancedMesh(antGeo, material, COUNT)
    mesh.frustumCulled = false
    sceneView.scene.add(mesh)
    return mesh
  }

  // ---- 食物：地面上一小堆碎屑，剩余存量决定堆的大小 ----
  const foodGeo = buildFoodGeometry()
  const foodMesh = (() => {
    const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.65, metalness: 0.05 })
    const f = food.toAttribute()
    const grow = clamp(f.z, 0, 1).sqrt()
    material.positionNode = vec3(
      f.x.add(positionLocal.x.mul(grow)),
      positionLocal.y.mul(grow).mul(0.7).add(0.01),
      f.y.add(positionLocal.z.mul(grow).mul(0.45))
    )
    material.colorNode = mix(vec3(0.95, 0.55, 0.12), vec3(1.0, 0.86, 0.42), f.z)
    const mesh = new THREE.InstancedMesh(foodGeo, material, MAX_FOOD)
    mesh.frustumCulled = false
    sceneView.scene.add(mesh)
    return mesh
  })()

  // ---- 叼在嘴上的那一口：跟随蚂蚁朝向 ----
  const carriedGeo = new THREE.BoxGeometry(0.2, 0.16, 0.2)
  const carriedMeshes = [stateA, stateB].map((buf) => {
    const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, metalness: 0.05 })
    const st = buf.toAttribute()
    const c = cos(st.z)
    const s = sin(st.z)
    const k = clamp(st.w, 0, 1)
    material.positionNode = vec3(
      st.x.add(c.mul(k.mul(0.42))),
      k.mul(0.36).add(positionLocal.y.mul(k)),
      st.y.add(s.mul(k.mul(0.42)))
    ).add(vec3(positionLocal.x.mul(k), 0, positionLocal.z.mul(k)))
    material.colorNode = vec3(1.0, 0.82, 0.4)
    const mesh = new THREE.InstancedMesh(carriedGeo, material, COUNT)
    mesh.frustumCulled = false
    sceneView.scene.add(mesh)
    return mesh
  })

  // ---- 巢：中心一圈发光环 + 小丘，作为全场的参照点 ----
  const nestRingGeo = new THREE.TorusGeometry(1.5, 0.06, 6, 44)
  nestRingGeo.rotateX(-Math.PI / 2)
  const nestRing = new THREE.Mesh(
    nestRingGeo,
    new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0.35, 0.95, 1.0) })
  )
  nestRing.position.y = 0.02
  sceneView.scene.add(nestRing)

  const nestMoundGeo = new THREE.CylinderGeometry(0.62, 0.78, 0.22, 14)
  const nestMound = new THREE.Mesh(
    nestMoundGeo,
    new THREE.MeshStandardNodeMaterial({ roughness: 0.75, metalness: 0.1 })
  )
  nestMound.position.y = 0.11
  sceneView.scene.add(nestMound)

  // 食物槽位写入（CPU 侧）
  const foodAttr = food.value
  const writeFood = (slot, x, z, amount) => {
    const arr = foodAttr.array
    arr[slot * 4] = x
    arr[slot * 4 + 1] = z
    arr[slot * 4 + 2] = amount
    arr[slot * 4 + 3] = slot
    foodAttr.needsUpdate = true
  }
  for (let k = 0; k < MAX_FOOD; k++) writeFood(k, 0, 0, 0)
  ;[
    [5.4, 2.6],
    [-4.8, 5.6],
    [2.2, -6.8],
  ].forEach(([x, z], k) => writeFood(k, x, z, 1))

  const placeFood = (x, z) => {
    const arr = foodAttr.array
    let slot = -1
    let min = Infinity
    for (let k = 0; k < MAX_FOOD; k++) {
      const v = arr[k * 4 + 2]
      if (v <= 0.02 && slot < 0) slot = k
      if (v < min) min = v
    }
    if (slot < 0) {
      // 槽位都还有货，就补给最少的那个
      slot = arr.reduce((best, _, idx) => (idx % 4 === 2 && arr[idx] < arr[best * 4 + 2] ? (idx - 2) / 4 : best), 0)
    }
    writeFood(slot, x, z, 1)
    return slot
  }

  // 点击地面放食物
  const raycaster = new THREE.Raycaster()
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const hitPoint = new THREE.Vector3()
  let placing = false
  let downX = 0
  let downY = 0
  const onDown = (e) => {
    downX = e.clientX
    downY = e.clientY
  }
  const onUp = (e) => {
    if (!placing) return
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return
    const rect = container.getBoundingClientRect()
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    )
    raycaster.setFromCamera(ndc, sceneView.camera)
    if (!raycaster.ray.intersectPlane(groundPlane, hitPoint)) return
    const x = THREE.MathUtils.clamp(hitPoint.x, -HALF + 0.6, HALF - 0.6)
    const z = THREE.MathUtils.clamp(hitPoint.z, -HALF + 0.6, HALF - 0.6)
    placeFood(x, z)
    params.foodPlaced?.(x, z)
  }
  container.addEventListener('pointerdown', onDown)
  container.addEventListener('pointerup', onUp)

  const groundA = makeGround(fieldA)
  const groundB = makeGround(fieldB)
  groundB.visible = false
  const antsA = makeAnts(stateA)
  const antsB = makeAnts(stateB)
  antsB.visible = false
  let flip = false
  let busy = false
  let disposed = false
  let fpsTimer = 0
  let fpsFrames = 0

  sceneView.animateCallback = async (delta) => {
    if (busy || disposed) return
    busy = true
    const dt = Math.min(delta || 0.016, 0.05)

    uDelta.value = dt
    uTime.value += dt
    uSpeed.value = BASE_SPEED * params.speed
    uDeposit.value = params.pheromone
    uWander.value = params.wander

    const set = flip ? nodes.BA : nodes.AB
    try {
      await renderer.compute(set.sim)
      await renderer.compute(set.diffuse)
      await renderer.compute(set.deposit)
      flip = !flip
      antsA.visible = flip
      antsB.visible = !flip
      carriedMeshes[0].visible = flip
      carriedMeshes[1].visible = !flip
      groundA.visible = flip
      groundB.visible = !flip
    } finally {
      busy = false
    }

    fpsFrames++
    fpsTimer += dt
    if (fpsTimer > 0.5) {
      onFps?.(Math.round(fpsFrames / fpsTimer))
      fpsFrames = 0
      fpsTimer = 0
    }
  }

  return {
    count: COUNT,
    backend: 'WebGPU · Stigmergy',
    setGain(v) {
      uGain.value = v
    },
    beginPlacing(on) {
      placing = on
    },
    dispose() {
      disposed = true
      container.removeEventListener('pointerdown', onDown)
      container.removeEventListener('pointerup', onUp)
      sceneView.scene?.remove(groundA, groundB, antsA, antsB, foodMesh, nestRing, nestMound, ...carriedMeshes)
      groundA.material.dispose()
      groundB.material.dispose()
      antsA.material.dispose()
      antsB.material.dispose()
      foodMesh.material.dispose()
      carriedMeshes.forEach((m) => m.material.dispose())
      planeGeo.dispose()
      antGeo.dispose()
      foodGeo.dispose()
      carriedGeo.dispose()
      nestRingGeo.dispose()
      nestMoundGeo.dispose()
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

// 0..1 伪随机
function hash01(node) {
  const x = sin(node.mul(12.9898)).mul(43758.5453)
  return x.sub(x.floor())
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

  // 腹、胸、头
  const abdomen = box(0.42, 0.22, 0.3)
  abdomen.translate(-0.32, 0.16, 0)
  addPart(abdomen, [0, 0, 0], 0, 0)
  const thorax = box(0.3, 0.19, 0.22)
  thorax.translate(0, 0.15, 0)
  addPart(thorax, [0, 0, 0], 0, 0)
  const head = box(0.24, 0.19, 0.2)
  head.translate(0.28, 0.16, 0)
  addPart(head, [0, 0, 0], 0, 0)

  // 六足：从胸侧伸出并向下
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

  // 双触角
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
