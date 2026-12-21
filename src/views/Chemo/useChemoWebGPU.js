/**
 * 粒子趋化（Stigmergy）—— WebGPU 版
 *
 * 蚂蚁互相看不见，只跟地面残留的信息素打交道：空手的往外找食、顺着痕迹走，
 * 叼着食物的一路加重痕迹直奔巢。信息素存在 N×N 存储缓冲里，每帧扩散衰减，地面直接画成热力图。
 */
import * as THREE from 'three/webgpu'
import {
  Fn,
  If,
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

const COUNT = 1000
const NEST_R = 1.6
const DECAY = 0.995
const BASE_SPEED = 2.4
const PROBE = 1.1
const ANT_SCALE = 0.6
const SCOUT_N = 12 // 撒出去侦查的只有几只
const RECRUIT_N = 60 // 能去排队搬运的名额
const JOIN_SNIFF = 0.25 // 待命蚁闻到路面的门槛
const GIVE_UP = 0.0015 // 应征蚁每帧放弃的概率
const MAX_FOOD = 8 // 手动放置的食物槽位
const FOOD_HIT_R = 0.95 // 蚂蚁叼食判定半径
const FOOD_BITE = 0.05 // 一口的量：一堆食物正好 20 口
const SMELL_R = 5.5 // 食物挥发的可闻半径
const BITE_GAP = 1.2 // 同一堆两次取食的最小间隔（秒），让队伍一个一个来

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

  // 开局：几只侦查蚁撒到场上，其余全挤在巢口待命
  const computeInit = Fn(() => {
    const i = instanceIndex
    const scout = hash01(i.add(53)).lessThan(SCOUT_N / COUNT)
    const a = hash01(i.add(19)).mul(Math.PI * 2)
    const rOut = hash01(i.add(71)).mul(HALF * 0.9)
    const rNest = float(0.5).add(hash01(i.add(83)).mul(2.9))
    const r = select(scout, rOut, rNest)
    const mode = select(scout, float(0), float(3))
    stateA.element(i).assign(vec4(r.mul(cos(a)), r.mul(sin(a)), hash01(i.add(37)).mul(Math.PI * 2), mode))
  })().compute(COUNT)

  const computeClear = Fn(() => {
    fieldA.element(instanceIndex).assign(0)
    fieldB.element(instanceIndex).assign(0)
  })().compute(CELLS)

  // 蚂蚁四个状态：0 侦查漫游 / 1 叼食返巢 / 2 循迹应征 / 3 巢内待命
  const buildSim = (stRead, stWrite, fieldRead) =>
    Fn(() => {
      const i = instanceIndex
      const st = stRead.element(i).toVar()
      const pos = vec2(st.x, st.y).toVar()
      const mode = st.w.toVar()
      const dir = vec2(cos(st.z), sin(st.z)).toVar()

      const isCarry = mode.greaterThan(0.5).and(mode.lessThan(1.5))
      const isRecruit = mode.greaterThan(1.5).and(mode.lessThan(2.5))
      const isRest = mode.greaterThan(3.5)
      const isIdle = mode.greaterThan(2.5).and(mode.lessThan(3.5))

      // 正前、左前、右前三个探头
      const dirL = vec2(dir.x.mul(0.866).sub(dir.y.mul(0.5)), dir.x.mul(0.5).add(dir.y.mul(0.866)))
      const dirR = vec2(dir.x.mul(0.866).add(dir.y.mul(0.5)), dir.y.mul(0.866).sub(dir.x.mul(0.5)))
      const fC = fieldRead.element(cellOf(pos.x.add(dir.x.mul(PROBE)), pos.y.add(dir.y.mul(PROBE)))).toVar()
      const fL = fieldRead.element(cellOf(pos.x.add(dirL.x.mul(PROBE)), pos.y.add(dirL.y.mul(PROBE)))).toVar()
      const fR = fieldRead.element(cellOf(pos.x.add(dirR.x.mul(PROBE)), pos.y.add(dirR.y.mul(PROBE)))).toVar()

      const sniff = fC.max(fL).max(fR)
      // 只听侧前方比正前更浓的那一点：并上痕迹，而不是被引回巢
      const lateral = clamp(fL.max(fR).sub(fC).mul(5), 0, 1)
      const trail = select(fL.greaterThan(fR), dirL, dirR)

      const noise = vec2(hash01(i.add(23)), hash01(i.add(29))).sub(0.5).mul(uWander)
      const wall = clamp(pos.length().sub(HALF - 4).mul(0.5), 0, 1)
      const inward = normalize(pos.negate().add(vec2(hash01(i.add(41)), hash01(i.add(43))).sub(0.5).mul(0.4)))
      const home = normalize(pos.negate().add(vec2(hash01(i.add(7)), hash01(i.add(13))).sub(0.5).mul(0.5)))
      const radial = normalize(pos.add(vec2(0.0001, 0.0001)))

      // 食物的挥发味：走到近处就闻得到，越近越冲
      const toFood = vec2(0, 0).toVar()
      for (let k = 0; k < MAX_FOOD; k++) {
        const f = food.element(k).toVar()
        const df = vec2(f.x, f.y).sub(pos)
        const near = clamp(float(SMELL_R).sub(df.length()).div(SMELL_R), 0, 1)
        toFood.assign(toFood.add(normalize(df.add(vec2(0.0001, 0.0001))).mul(select(f.z.greaterThan(0.001), near, float(0)))))
      }
      const smellPull = clamp(toFood.length(), 0, 1)
      const smell = normalize(toFood.add(vec2(0.0001, 0.0001)))

      // 侦查：走直线扫过整块方形地板，撞边折返，闻到味就扑上去
      const nearEdge = pos.x.abs().greaterThan(HALF - 1.3).or(pos.y.abs().greaterThan(HALF - 1.3))
      const scoutDir = select(
        nearEdge,
        inward,
        normalize(dir.mul(0.95).add(smell.mul(smellPull.mul(1.6))).add(trail.mul(lateral.mul(0.5))).add(noise.mul(0.3)))
      )
      // 携带：顺着自己的味道回巢
      const carryDir = normalize(dir.mul(0.6).add(home.mul(0.75)).add(trail.mul(lateral.mul(0.35))).add(noise.mul(0.25)))
      // 应征：咬着这条干道往外排队，散场了也能靠气味收口
      const recruitDir = normalize(dir.mul(0.72).add(radial.mul(0.16)).add(smell.mul(smellPull.mul(1.1))).add(trail.mul(lateral.mul(0.8))).add(noise.mul(0.4)).add(inward.mul(wall.mul(3))))
      // 待命 / 休息：挤在巢口，只做轻微蠕动
      const spin = select(hash01(i.add(101)).greaterThan(0.5), float(1), float(-1))
      const tangent = normalize(vec2(pos.y.negate().mul(spin), pos.x.mul(spin)).add(vec2(0.0001, 0.0001)))
      const myR = float(1).add(hash01(i.add(97)).mul(2.2))
      const ringErr = pos.length().sub(myR)
      const nestDir = normalize(tangent.mul(0.6).add(radial.mul(ringErr.mul(-1.2))).add(noise.mul(0.5)))

      const walk = select(
        isRest,
        radial.mul(0.7),
        select(isIdle, nestDir, select(isRecruit, recruitDir, select(isCarry, carryDir, scoutDir)))
      )
      const pace = select(isRest, float(0.55), select(isIdle, float(0.3), float(1.45)))
      const moved = clamp(pos.add(walk.mul(uSpeed.mul(pace).mul(uDelta))), float(-HALF + 0.4), float(HALF - 0.4)).toVar()

      // 侦查和应征都会叼食；同一堆食物要隔一会儿才让下一只取，队伍就一个接一个
      const hungry = mode.lessThan(0.5).or(mode.greaterThan(1.5).and(mode.lessThan(2.5)))
      const nextMode = mode.toVar()
      const anyFood = float(0).toVar()
      for (let k = 0; k < MAX_FOOD; k++) {
        const f = food.element(k).toVar()
        anyFood.assign(anyFood.max(f.z))
        const distF = vec2(f.x.sub(moved.x), f.y.sub(moved.y)).length()
        const bite = hungry
          .and(f.z.greaterThan(0.001))
          .and(distF.lessThan(FOOD_HIT_R))
          .and(uTime.sub(f.w).greaterThan(BITE_GAP))
        // 只有真咬到的那一只写，避免同帧所有实例回写旧值互相覆盖
        If(bite, () => {
          nextMode.assign(float(1))
          food.element(k).assign(vec4(f.x, f.y, f.z.sub(FOOD_BITE).max(0), uTime))
        })
      }

      // 到家卸货，回到巢里等下一次被叫
      const arrive = isCarry.and(moved.length().lessThan(NEST_R))
      nextMode.assign(select(arrive, float(3), nextMode))

      // 有名额的待命蚁闻到巢外的搬运干道就出去排队
      const chosen = hash01(i.add(151)).lessThan(RECRUIT_N / COUNT)
      const join = isIdle.and(chosen).and(anyFood.greaterThan(0.001)).and(sniff.greaterThan(JOIN_SNIFF))
      nextMode.assign(select(join, float(2), nextMode))

      // 应征跑一趟没找到、或跑出场子，就回巢待命
      const stray = moved.length().greaterThan(HALF - 1.6)
      const giveUp = isRecruit.and(hash01(float(i).add(uTime.mul(60).floor())).lessThan(GIVE_UP).or(stray))
      nextMode.assign(select(giveUp, float(3), nextMode))

      // 侦查蚁走到巢边就进去歇一下，歇够了再朝外接着巡
      const turnIn = mode.lessThan(0.5).and(moved.length().lessThan(NEST_R * 0.7))
      nextMode.assign(select(turnIn, float(4), nextMode))
      const wake = isRest.and(hash01(float(i).add(uTime.mul(0.9).floor())).lessThan(0.5))
      nextMode.assign(select(wake, float(0), nextMode))

      const angle = select(
        join,
        atan(trail.y, trail.x),
        select(arrive, atan(home.y, home.x), select(wake, atan(radial.y, radial.x), atan(walk.y, walk.x)))
      )
      stWrite.element(i).assign(vec4(moved.x, moved.y, angle, nextMode))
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
      fieldWrite.element(idx).assign(fieldRead.element(idx).mul(0.8).add(sum.mul(0.05)).mul(DECAY))
    })().compute(CELLS)

  // 落信息素：叼食的重沉积，应征的补一层，侦查留一条能闻回来的弱线
  const buildDeposit = (stRead, fieldWrite) =>
    Fn(() => {
      const st = stRead.element(instanceIndex)
      const m = st.w
      const isCarryD = m.greaterThan(0.5).and(m.lessThan(1.5))
      const isRecruitD = m.greaterThan(1.5).and(m.lessThan(2.5))
      const isScoutD = m.lessThan(0.5)
      // 巢里待命的不留味，否则整场被巢盖住
      const amount = select(isCarryD, float(0.9), select(isRecruitD, float(0.2), select(isScoutD, float(0.06), float(0)))).mul(uDeposit)
      const cell = cellOf(st.x, st.y)
      fieldWrite.element(cell).assign(fieldWrite.element(cell).add(amount))
    })().compute(COUNT)

  // 食物自己往外散味，帮侦查蚁在近处收口
  const buildScent = (fieldWrite) =>
    Fn(() => {
      for (let k = 0; k < MAX_FOOD; k++) {
        const f = food.element(k).toVar()
        const cell = cellOf(f.x, f.y)
        If(f.z.greaterThan(0.001), () => {
          fieldWrite.element(cell).assign(fieldWrite.element(cell).add(0.09))
        })
      }
    })().compute(1)

  const nodes = {}
  for (const [suffix, sA, fA, sB, fB] of [
    ['AB', stateA, fieldA, stateB, fieldB],
    ['BA', stateB, fieldB, stateA, fieldA],
  ]) {
    nodes[suffix] = {
      sim: buildSim(sA, sB, fA),
      diffuse: buildDiffuse(fA, fB),
      deposit: buildDeposit(sB, fB),
      scent: buildScent(fB),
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
    const isCarryC = st.w.greaterThan(0.5).and(st.w.lessThan(1.5))
    const isRecruitC = st.w.greaterThan(1.5).and(st.w.lessThan(2.5))
    const isScoutC = st.w.lessThan(0.5)
    const base = mix(mix(vec3(0.26, 0.29, 0.36), vec3(0.95, 0.97, 1.0), isScoutC), vec3(0.52, 0.86, 0.94), isRecruitC)
    material.colorNode = select(isCarryC, vec3(1.0, 0.6, 0.2), base)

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
    material.colorNode = mix(vec3(0.95, 0.55, 0.12), vec3(1.0, 0.86, 0.42), clamp(f.z, 0, 1))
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
    const k = select(st.w.greaterThan(0.5).and(st.w.lessThan(1.5)), float(1), float(0))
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

  // 食物槽位写入（CPU 侧）：w 记上次被取食的时间，先给个远古值好让第一只立刻能搬
  const foodAttr = food.value
  const writeFood = (slot, x, z, amount) => {
    const arr = foodAttr.array
    arr[slot * 4] = x
    arr[slot * 4 + 1] = z
    arr[slot * 4 + 2] = amount
    arr[slot * 4 + 3] = -99
    foodAttr.needsUpdate = true
  }
  for (let k = 0; k < MAX_FOOD; k++) writeFood(k, 0, 0, 0)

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
      await renderer.compute(set.scent)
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
    async dump() {
      const a = new Float32Array(await renderer.getArrayBufferAsync(stateA.value))
      const st = Array.from({ length: 4 }, () => ({ n: 0, sr: 0, max: 0 }))
      for (let k = 0; k < a.length; k += 4) {
        const m = Math.round(a[k + 3])
        const r = Math.hypot(a[k], a[k + 1])
        if (!st[m]) continue
        st[m].n++
        st[m].sr += r
        st[m].max = Math.max(st[m].max, r)
      }
      return st.map((s) => ({ n: s.n, avgR: +(s.sr / Math.max(1, s.n)).toFixed(2), maxR: +s.max.toFixed(2) }))
    },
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
