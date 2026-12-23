/**
 * 蚂蚁建路 —— WebGPU 版
 *
 * 侦察蚁先在整块地板上自由探索，边走边把自己的路线记进路径缓冲；
 * 撞到食物就严格沿这条记录原路返回巢穴，回来才把路线交给群体；
 * 之后搬运蚁按固定相位差沿着这条路排队往返（去程/回程各走一条车道，不会叠在一起）。
 * 「路线」就是全场的骨架，所有蚂蚁都围着它做事。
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
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import SceneView from '@/components/SceneView/index.js'

const FIELD_SIZE = 26
const HALF = FIELD_SIZE / 2

const COUNT = 1000
const NEST_R = 1.6
const BASE_SPEED = 3.0

// 路径：每只侦察蚁有自己的一段，互不干扰
const SEG_LEN = 90
const MAX_SCOUT = 10
const PATH_LEN = SEG_LEN * MAX_SCOUT
const STEP = 0.34 // 走这么远记一个路点
const LANE = 0.34 // 去程/回程的车道偏移

const SCOUT_N = 6
const CARRIER_N = 14

// 障碍物：侦察蚁得绕着走，绕出来的路才不是一条直线
const MARGIN = 1.0
const OBSTACLES = [
  { x: -5.6, z: -3.8, hw: 2.0, hd: 1.0, ang: 0.36 },
  { x: 6.2, z: 3.6, hw: 1.3, hd: 1.8, ang: -0.52 },
].map((o) => ({ ...o, cs: Math.cos(o.ang), sn: Math.sin(o.ang) }))

/** 点是否落在障碍物（含膨胀边）里 */
const inObstacle = (x, z) =>
  OBSTACLES.some((ob) => {
    const dx = x - ob.x
    const dz = z - ob.z
    const lx = dx * ob.cs + dz * ob.sn
    const lz = dz * ob.cs - dx * ob.sn
    return Math.abs(lx) < ob.hw + 1.2 && Math.abs(lz) < ob.hd + 1.2
  })

// 全场只有一堆食物（再放就替换这一堆）
const MAX_FOOD = 1
const FOOD_HIT_R = 1.4
const FOOD_BITE = 0.05 // 一口的量：一堆食物正好 20 口

/** state = (x, z, 朝向角, 模式) */
const MODE_SCOUT = 0
const MODE_BACK = 1
const MODE_CARRY = 2
const MODE_REST = 3

/**
 * 装配蚂蚁建路场景
 * @param {{ container: HTMLElement, options: object, params: object, onFps: Function }} ctx
 */
export async function createChemoWebGPU({ container, options, params, onFps }) {
  const sceneView = new SceneView(container, { ...options, renderer: { type: 'webgpu' } })
  sceneView.camera.position.set(0, 11, 13)
  sceneView.start()

  await sceneView.ready
  const renderer = sceneView.renderer
  sceneView.controls?.update()

  const stateA = instancedArray(COUNT, 'vec4')
  const stateB = instancedArray(COUNT, 'vec4')
  // extra = (进度, 最后写入的 x, 最后写入的 z, 目标食物槽)
  const extraA = instancedArray(COUNT, 'vec4')
  const extraB = instancedArray(COUNT, 'vec4')
  // 路径点
  const pathBuf = instancedArray(PATH_LEN, 'vec2')
  // meta = (路线起点段号, 路点数, 是否已建路, 目标食物槽)
  const meta = instancedArray(1, 'vec4')
  // food = (x, z, 剩余存量, 上次取食时间)
  const food = instancedArray(MAX_FOOD, 'vec4')

  const uDelta = uniform(0.016)
  const uTime = uniform(0)
  const uSpeed = uniform(BASE_SPEED * params.speed)
  const uPace = uniform(BASE_SPEED * 0.6 * params.speed)
  const uWander = uniform(params.wander)
  const uSmell = uniform(params.gain)

  /* ---------------- 初始化 ---------------- */
  const computeInit = Fn(() => {
    const i = instanceIndex
    const fi = float(i)
    const isScout = fi.lessThan(SCOUT_N)
    const isCarrier = fi.greaterThan(SCOUT_N - 0.5).and(fi.lessThan(SCOUT_N + CARRIER_N - 0.5))
    // 全部从巢里出发：侦察蚁出巢后才开始记路，回来才认得家
    const a = hash01(fi.add(19)).mul(Math.PI * 2)
    const r = float(0.2).add(hash01(fi.add(83)).mul(1.1))
    const mode = select(isScout, float(MODE_SCOUT), select(isCarrier, float(MODE_CARRY), float(MODE_REST)))
    stateA.element(i).assign(vec4(r.mul(cos(a)), r.mul(sin(a)), hash01(fi.add(37)).mul(Math.PI * 2), mode))
    extraA.element(i).assign(vec4(0, r.mul(cos(a)), r.mul(sin(a)), 0))
  })().compute(COUNT)

  const computeMetaInit = Fn(() => {
    meta.element(instanceIndex).assign(vec4(0, 0, 0, 0))
  })().compute(1)

  const computePathInit = Fn(() => {
    pathBuf.element(instanceIndex).assign(vec2(0, 0))
  })().compute(PATH_LEN)

  /* ---------------- 主模拟 ---------------- */
  // 取路线上的点：prog 是沿路线的弧长，按路点间距线性插值
  const pathAt = (startF, prog) => {
    const t = clamp(prog.mul(1 / STEP), float(0), float(SEG_LEN - 1.001))
    const i0 = int(t.floor())
    const fr = t.sub(i0.toFloat())
    const i1 = clamp(i0.add(1), int(0), int(SEG_LEN - 1))
    const base = int(startF)
    const p0 = pathBuf.element(base.add(i0)).toVar()
    const p1 = pathBuf.element(base.add(i1)).toVar()
    return { pos: mix(p0, p1, fr), tan: normalize(p1.sub(p0).add(vec2(0.0001, 0.0001))) }
  }

  // 撞进障碍物的膨胀边就沿最近的边推出去，蚂蚁会贴着墙面滑着绕
  const resolveObstacle = (px, pz) => {
    let dx = float(0)
    let dz = float(0)
    for (const ob of OBSTACLES) {
      const rx = px.sub(ob.x)
      const rz = pz.sub(ob.z)
      const lx = rx.mul(ob.cs).add(rz.mul(ob.sn))
      const lz = rz.mul(ob.cs).sub(rx.mul(ob.sn))
      const bx = float(ob.hw + MARGIN).sub(lx.abs())
      const bz = float(ob.hd + MARGIN).sub(lz.abs())
      const inZone = bx.greaterThan(0).and(bz.greaterThan(0))
      const useX = bx.lessThan(bz)
      const sx = select(lx.greaterThan(0), float(1), float(-1))
      const sz = select(lz.greaterThan(0), float(1), float(-1))
      const fx = select(inZone.and(useX), bx.mul(sx), float(0))
      const fz = select(inZone.and(useX.not()), bz.mul(sz), float(0))
      dx = dx.add(fx.mul(ob.cs).sub(fz.mul(ob.sn)))
      dz = dz.add(fx.mul(ob.sn).add(fz.mul(ob.cs)))
    }
    return vec2(dx, dz)
  }

  const buildSim = (stRead, stWrite, exRead, exWrite) =>
    Fn(() => {
      const i = instanceIndex
      const fi = float(i)
      const st = stRead.element(i).toVar()
      const ex = exRead.element(i).toVar()
      const pos = vec2(st.x, st.y).toVar()
      const mode = st.w.toVar()
      const m = meta.element(0).toVar()
      const routeOn = m.z.greaterThan(0.5)

      // 侦察蚁的私有路段：第 i 只占第 i 段
      const segStart = fi.mul(SEG_LEN)
      // 这一帧要写回的状态
      const nx = pos.x.toVar()
      const ny = pos.y.toVar()
      const heading = st.z.toVar()
      const nMode = mode.toVar()
      const nA = ex.x.toVar()
      const nB = ex.y.toVar()
      const nC = ex.z.toVar()
      const nW = ex.w.toVar() // 找到食物那一刻的路线总长，交给群体时要用原始值

      // 全场唯一那堆食物
      const pile = food.element(0).toVar()
      const dpile = vec2(pile.x, pile.y).sub(pos)
      const pileDist = dpile.length()
      const pileOn = pile.z.greaterThan(0.001)

      /* ---- 侦查：自由探索，闻到味就扑上去，边走边记自己的路 ---- */
      If(mode.lessThan(0.5), () => {
        // 平滑游走：朝向慢慢摆，离巢远了会有向内的推力
        const wob = sin(uTime.mul(2.1).add(fi.mul(3.7))).mul(0.9).add(sin(uTime.mul(0.73).add(fi.mul(1.9))).mul(0.6))
        const head = st.z.add(wob.mul(uWander).mul(uDelta).mul(0.9))
        const base = vec2(cos(head), sin(head))
        const innerW = clamp(pos.length().sub(float(8.5)).mul(0.55), 0, 3.2)
        const inner = normalize(pos.negate().add(vec2(0.0001, 0.0001))).mul(innerW)
        const near = clamp(uSmell.sub(pileDist).div(uSmell.max(0.5)), 0, 1)
        const smell = select(
          pileOn.and(pileDist.greaterThan(0.05)),
          normalize(dpile.add(vec2(0.0001, 0.0001))).mul(near.mul(2.6)),
          vec2(0, 0)
        )
        const d = normalize(base.add(inner).add(smell))
        const step = d.mul(uSpeed.mul(uDelta))
        const raw = vec2(pos.x, pos.y).add(step)
        const push = resolveObstacle(raw.x, raw.y)
        nx.assign(clamp(raw.x.add(push.x), float(-HALF + 0.4), float(HALF - 0.4)))
        ny.assign(clamp(raw.y.add(push.y), float(-HALF + 0.4), float(HALF - 0.4)))
        heading.assign(atan(d.y, d.x))
        // 每走够一个路点间距就记一笔，这是回来时要走的路
        const jumped = vec2(nx.sub(ex.y), ny.sub(ex.z)).length()
        If(jumped.greaterThan(STEP).and(nA.lessThan(SEG_LEN - 1)), () => {
          pathBuf.element(int(segStart.add(nA))).assign(vec2(nx, ny))
          nA.assign(nA.add(1))
          nB.assign(nx)
          nC.assign(ny)
        })
        // 咬到食物：掉头沿来路回家报信
        If(pileOn.and(pileDist.lessThan(FOOD_HIT_R)), () => {
          nMode.assign(float(MODE_BACK))
          const arc = nA.max(1).sub(1).mul(STEP)
          nA.assign(arc)
          nW.assign(arc)
        })
        // 探满一整段还没收获：先回家歇着，别把记录撑爆
        If(nA.greaterThan(SEG_LEN - 2).and(nMode.lessThan(0.5)), () => {
          nMode.assign(float(MODE_REST))
          nA.assign(0)
        })
      })

      /* ---- 返程：严格沿自己记下来的路往回走 ---- */
      If(mode.greaterThan(0.5).and(mode.lessThan(1.5)), () => {
        const at = pathAt(segStart, nA)
        nx.assign(at.pos.x)
        ny.assign(at.pos.y)
        heading.assign(atan(at.tan.y.negate(), at.tan.x.negate()))
        nA.assign(nA.sub(uSpeed.mul(uDelta)).max(0))
        // 路点走完还没到家：直接朝巢走完最后一段
        If(nA.lessThan(0.02), () => {
          const back = normalize(pos.negate().add(vec2(0.0001, 0.0001)))
          const mv = pos.add(back.mul(uSpeed.mul(uDelta)))
          nx.assign(mv.x)
          ny.assign(mv.y)
          heading.assign(atan(back.y, back.x))
        })
        // 到家了：把这条路线交给群体（路点数 = 弧长 / 步长），自己回巢待命
        const home0 = nx.mul(nx).add(ny.mul(ny)).lessThan(NEST_R * NEST_R)
        If(home0, () => {
          nMode.assign(float(MODE_REST))
          // 找到的路明显更近就顶掉旧路线，这就是"踩出近道"
          const better = nW.lessThan(m.y.mul(STEP).mul(0.8))
          // 弧长不可能比巢到食物的直线更短，太短的说明不是从巢走出来的
          const straight = vec2(pile.x, pile.y).length()
          If(
            nW.greaterThan(2.0).and(nW.greaterThan(straight.mul(0.9))).and(routeOn.not().or(better)),
            () => {
              meta.element(0).assign(vec4(segStart, nW.div(STEP), 1.0, 0))
            }
          )
          nA.assign(0)
        })
      })

      /* ---- 搬运：按相位差排在路线上，去/回各一条车道 ---- */
      If(mode.greaterThan(1.5).and(mode.lessThan(2.5)), () => {
        const len = m.y.sub(1).mul(STEP).max(0.4)
        // s 在 0..1 之间循环：前半出去、后半回来
        const raw = uTime.mul(uPace).div(len).add(fi.sub(SCOUT_N).div(CARRIER_N))
        const s = raw.sub(raw.floor())
        const outbound = s.lessThan(0.5)
        const prog = select(outbound, s.mul(2).mul(len), float(1).sub(s).mul(2).mul(len))
        const lane = select(outbound, float(LANE), float(-LANE))
        const p = pathAt(m.x, prog)
        const target = p.pos.add(vec2(p.tan.y.negate(), p.tan.x).mul(lane))
        nx.assign(select(routeOn, target.x, pos.x))
        ny.assign(select(routeOn, target.y, pos.y))
        heading.assign(
          atan(select(outbound, p.tan.y, p.tan.y.negate()), select(outbound, p.tan.x, p.tan.x.negate()))
        )
        // 跨过食物那一端就取一口
        If(ex.x.lessThan(0.5).and(s.greaterThan(0.5)).and(routeOn).and(pileOn), () => {
          food.element(0).assign(vec4(pile.x, pile.y, pile.z.sub(FOOD_BITE).max(0), uTime))
        })
        nA.assign(s)
      })

      /* ---- 待命：在巢里蠕动；没路线时前几只被派出去找 ---- */
      If(mode.greaterThan(2.5), () => {
        const spin = select(hash01(fi.add(101)).greaterThan(0.5), float(1), float(-1))
        const tangent = normalize(vec2(pos.y.negate().mul(spin), pos.x.mul(spin)).add(vec2(0.0001, 0.0001)))
        const radial = normalize(pos.add(vec2(0.0001, 0.0001)))
        const ringErr = pos.length().sub(float(0.9))
        const noise = vec2(hash01(fi.add(23)), hash01(fi.add(29))).sub(0.5).mul(uWander)
        const nestDir = normalize(tangent.mul(0.7).add(radial.mul(ringErr.mul(-1.1))).add(noise.mul(0.4)))
        const mv = pos.add(nestDir.mul(uSpeed.mul(0.3).mul(uDelta)))
        nx.assign(clamp(mv.x, float(-HALF + 0.4), float(HALF - 0.4)))
        ny.assign(clamp(mv.y, float(-HALF + 0.4), float(HALF - 0.4)))
        heading.assign(atan(nestDir.y, nestDir.x))
        // 只有前 SCOUT_N 只做侦察；路线失效时它们重新出发
        const roll = hash01(fi.add(uTime.mul(60).floor()))
        // 路线已建好也留 2 只继续探，想找更近的绕法
        const explore = routeOn.and(pileOn).and(fi.lessThan(1.5))
        const rate = select(explore, float(0.02), select(routeOn.not(), float(0.08), float(0)))
        // 必须在巢里才出发，否则记下来的路不从巢开始
        const atNest = pos.length().lessThan(NEST_R * 1.5)
        const go = fi.lessThan(SCOUT_N).and(roll.lessThan(rate)).and(atNest)
        If(go, () => {
          nMode.assign(float(MODE_SCOUT))
          nA.assign(0)
          nB.assign(nx)
          nC.assign(ny)
        })
        // 搬运蚁没路线就继续待在巢里等
        If(fi.greaterThan(SCOUT_N - 0.5).and(fi.lessThan(SCOUT_N + CARRIER_N - 0.5)).and(routeOn.not()), () => {
          nMode.assign(float(MODE_CARRY))
        })
      })

      // 食物搬空：路线作废，全员回巢重新派人
      If(routeOn.and(pile.z.lessThan(0.001)).and(fi.lessThan(0.5)), () => {
        meta.element(0).assign(vec4(0, 0, 0, 0))
      })

      stWrite.element(i).assign(vec4(nx, ny, heading, nMode))
      exWrite.element(i).assign(vec4(nA, nB, nC, nW))
    })().compute(COUNT)
  const nodes = {
    AB: { sim: buildSim(stateA, stateB, extraA, extraB) },
    BA: { sim: buildSim(stateB, stateA, extraB, extraA) },
  }

  await renderer.computeAsync(computeInit)
  await renderer.computeAsync(computeMetaInit)
  await renderer.computeAsync(computePathInit)

  /* ---------------- 地面 ---------------- */
  const planeGeo = new THREE.PlaneGeometry(FIELD_SIZE, FIELD_SIZE)
  planeGeo.rotateX(-Math.PI / 2)
  const groundMat = new THREE.MeshBasicNodeMaterial()
  groundMat.colorNode = mix(vec3(0.012, 0.028, 0.05), vec3(0.03, 0.07, 0.11), 0.5)
  const ground = new THREE.Mesh(planeGeo, groundMat)
  ground.position.y = -0.02
  sceneView.scene.add(ground)

  /* ---------------- 蚂蚁 ---------------- */
  const antGeo = buildAntGeometry()
  const ANT_SCALE = 0.5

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

    const swing = sin(uTime.mul(14).add(phase)).mul(amp)
    const co = cos(swing)
    const si = sin(swing)
    const o = positionLocal.sub(pivot)
    // 待命蚁在巢里不露面；还在外面往家赶的要看得见
    const inside = st.x.mul(st.x).add(st.y.mul(st.y)).lessThan(NEST_R * NEST_R)
    const vis = select(st.w.greaterThan(2.5).and(inside), float(0), float(1))
    const swung = vec3(o.x.mul(co).sub(o.z.mul(si)), o.y, o.x.mul(si).add(o.z.mul(co))).add(pivot)
    const lp = swung.mul(ANT_SCALE).mul(vis)

    const c = cos(st.z)
    const s = sin(st.z)
    material.positionNode = vec3(
      st.x.add(c.mul(lp.x).sub(s.mul(lp.z))),
      lp.y.add(sin(uTime.mul(28).add(phase)).mul(amp).mul(0.35).mul(vis)),
      st.y.add(s.mul(lp.x).add(c.mul(lp.z)))
    )
    const isBackC = st.w.greaterThan(0.5).and(st.w.lessThan(1.5))
    const isCarrierC = st.w.greaterThan(1.5).and(st.w.lessThan(2.5))
    const isScoutC = st.w.lessThan(0.5)
    // 侦察蚁亮白、返程橙、搬运蓝、待命暗灰
    const base = mix(vec3(0.24, 0.27, 0.33), vec3(0.46, 0.78, 0.92), isCarrierC)
    const body = select(isScoutC, vec3(0.95, 0.98, 1.0), base)
    material.colorNode = select(isBackC, vec3(1.0, 0.62, 0.22), body)

    const mesh = new THREE.InstancedMesh(antGeo, material, COUNT)
    mesh.frustumCulled = false
    sceneView.scene.add(mesh)
    return mesh
  }

  /* ---------------- 食物 ---------------- */
  const foodGeo = buildFoodGeometry()
  const foodMesh = (() => {
    const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.65, metalness: 0.05 })
    const f = food.toAttribute()
    const grow = clamp(f.z, 0, 1).sqrt()
    material.positionNode = vec3(
      f.x.add(positionLocal.x.mul(grow)),
      positionLocal.y.mul(grow).mul(0.7).add(0.01),
      f.y.add(positionLocal.z.mul(grow)).mul(1).add(0)
    )
    material.colorNode = mix(vec3(0.95, 0.55, 0.12), vec3(1.0, 0.86, 0.42), clamp(f.z, 0, 1))
    const mesh = new THREE.InstancedMesh(foodGeo, material, MAX_FOOD)
    mesh.frustumCulled = false
    sceneView.scene.add(mesh)
    return mesh
  })()

  /* ---------------- 嘴上的那一口 ---------------- */
  const carriedGeo = new THREE.BoxGeometry(0.13, 0.1, 0.13)
  const carriedMeshes = [stateA, stateB].map((buf) => {
    const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, metalness: 0.05 })
    const st = buf.toAttribute()
    const c = cos(st.z)
    const s = sin(st.z)
    const k = select(st.w.greaterThan(1.5).and(st.w.lessThan(2.5)), float(1), float(0))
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

  /* ---------------- 巢 ---------------- */
  const nestRingGeo = new THREE.TorusGeometry(1.5, 0.06, 6, 44)
  nestRingGeo.rotateX(-Math.PI / 2)
  const nestRing = new THREE.Mesh(
    nestRingGeo,
    new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0.35, 0.95, 1.0) })
  )
  nestRing.position.y = 0.02
  sceneView.scene.add(nestRing)

  const nestMoundGeo = new THREE.SphereGeometry(1.05, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2)
  nestMoundGeo.scale(1, 0.4, 1)
  const nestMoundMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0.02 })
  nestMoundMat.colorNode = vec3(0.3, 0.22, 0.15)
  const nestMound = new THREE.Mesh(nestMoundGeo, nestMoundMat)
  nestMound.position.y = 0.01
  sceneView.scene.add(nestMound)

  // 丘顶的洞口
  const holeGeo = new THREE.CircleGeometry(0.24, 16)
  holeGeo.rotateX(-Math.PI / 2)
  const holeMat = new THREE.MeshBasicNodeMaterial()
  holeMat.colorNode = vec3(0.02, 0.02, 0.03)
  const nestHole = new THREE.Mesh(holeGeo, holeMat)
  nestHole.position.y = 0.4
  sceneView.scene.add(nestHole)

  /* ---------------- 障碍物 ---------------- */
  const obstacleMeshes = OBSTACLES.map((ob) => {
    const group = new THREE.Group()
    const geo = new THREE.BoxGeometry(ob.hw * 2, 0.7, ob.hd * 2)
    const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0.05, flatShading: true })
    mat.colorNode = vec3(0.055, 0.07, 0.095)
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.y = 0.35
    group.add(mesh)
    // 青色描边，跟场景的 accent 统一
    const edgeGeo = new THREE.EdgesGeometry(geo)
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x4cb7e0, transparent: true, opacity: 0.55 })
    const edge = new THREE.LineSegments(edgeGeo, edgeMat)
    edge.position.y = 0.35
    group.add(edge)
    group.position.set(ob.x, 0, ob.z)
    group.rotation.y = -ob.ang
    sceneView.scene.add(group)
    return { group, geo, mat, edgeGeo, edgeMat }
  })

  /* ---------------- 放食物 ---------------- */
  // GPU 写入才可靠：CPU 改 storage buffer 不会上传，这里用一次性 compute 写
  const foodPos = uniform(new THREE.Vector2(0, 0))
  const computePutFood = Fn(() => {
    food.element(0).assign(vec4(foodPos.x, foodPos.y, 1.0, -99))
  })().compute(1)

  const placeFood = (x, z) => {
    foodPos.value.set(x, z)
    renderer.compute(computePutFood)
    renderer.compute(computeMetaInit) // 新食物要重新侦察，旧路线作废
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
    // 石头里放不了食物
    if (inObstacle(x, z)) return (lastTry = 'blocked')
    lastTry = `ok ${x.toFixed(2)},${z.toFixed(2)}`
    placeFood(x, z)
    params.foodPlaced?.(x, z)
  }
  container.addEventListener('pointerdown', onDown)
  container.addEventListener('pointerup', onUp)

  const antsA = makeAnts(stateA)
  const antsB = makeAnts(stateB)
  antsB.visible = false

  // 路线：GPU 里的路点同步到 CPU，用一条线画出来
  const routePos = new Float32Array(PATH_LEN * 3)
  const routeLineGeo = new THREE.BufferGeometry()
  routeLineGeo.setAttribute('position', new THREE.BufferAttribute(routePos, 3))
  routeLineGeo.setDrawRange(0, 0)
  const routeLineMat = new THREE.LineBasicMaterial({ color: 0x5cf0ff, transparent: true })
  const routeLine = new THREE.Line(routeLineGeo, routeLineMat)
  routeLine.frustumCulled = false
  sceneView.scene.add(routeLine)

  let routeKey = ''
  let routeBusy = false
  let trailMix = 0.55 // 信息素浓度：取食补充、随时间挥发
  let routeAge = 0 // 这条路线活了多久，刚建好的不许蒸发
  let lastFoodLeft = 0
  let evaporateCool = 0
  const syncRoute = async () => {
    const mv = new Float32Array(await renderer.getArrayBufferAsync(meta.value))
    const fv = new Float32Array(await renderer.getArrayBufferAsync(food.value))
    // 搬运蚁又取走一口：这条路上的味道更浓了
    if (fv[2] < lastFoodLeft - 0.001) trailMix = Math.min(1, trailMix + 0.2)
    lastFoodLeft = fv[2]
    if (mv[2] < 0.5) {
      if (routeKey) {
        routeKey = ''
        routeAge = 0
        routeLineGeo.setDrawRange(0, 0)
      }
      return
    }
    const start = Math.round(mv[0])
    const count = Math.min(Math.round(mv[1]), SEG_LEN)
    const key = `${start}:${count}`
    if (key !== routeKey) {
      // 新建或者换了条更近的路：重新点亮
      trailMix = Math.min(1, trailMix + 0.45)
      routeAge = 0
    }
    // 味道挥发干净：路线作废，侦察蚁重新出发（这就是"蒸发"）
    if (trailMix < 0.05 && routeAge > 8 && fv[2] > 0.001 && evaporateCool <= 0) {
      renderer.compute(computeMetaInit)
      trailMix = 0
      routeAge = 0
      evaporateCool = 3
      routeKey = ''
      routeLineGeo.setDrawRange(0, 0)
      return
    }
    if (key === routeKey) return
    const pv = new Float32Array(await renderer.getArrayBufferAsync(pathBuf.value))
    for (let k = 0; k < count; k++) {
      routePos[k * 3] = pv[(start + k) * 2]
      routePos[k * 3 + 1] = 0.05
      routePos[k * 3 + 2] = pv[(start + k) * 2 + 1]
    }
    routeLineGeo.setDrawRange(0, count)
    routeLineGeo.attributes.position.needsUpdate = true
    routeLineGeo.computeBoundingSphere()
    routeKey = key
  }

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
    uPace.value = BASE_SPEED * 0.6 * params.speed
    uWander.value = params.wander
    uSmell.value = params.gain
    // 信息素蒸发：浓度高→挥发慢；滑杆调小就眼看着路散掉
    trailMix = Math.max(0, trailMix - dt * (0.05 / Math.max(0.25, params.pheromone)))
    routeAge += dt
    if (evaporateCool > 0) evaporateCool -= dt
    routeLineMat.opacity = Math.min(1, 0.06 + trailMix * 0.95)

    const set = flip ? nodes.BA : nodes.AB
    try {
      await renderer.compute(set.sim)
      flip = !flip
      antsA.visible = flip
      antsB.visible = !flip
      carriedMeshes[0].visible = flip
      carriedMeshes[1].visible = !flip
    } finally {
      busy = false
    }

    fpsFrames++
    fpsTimer += dt
    if (fpsTimer > 0.5) {
      onFps?.(Math.round(fpsFrames / fpsTimer))
      fpsFrames = 0
      fpsTimer = 0
      if (!routeBusy) {
        routeBusy = true
        syncRoute().finally(() => (routeBusy = false))
      }
    }
  }

  return {
    count: COUNT,
    squad: { scout: SCOUT_N, carrier: CARRIER_N },
    backend: 'WebGPU · Scout → Trail → Queue',
    async dump() {
      const a = new Float32Array(await renderer.getArrayBufferAsync(stateA.value))
      const st = Array.from({ length: 4 }, () => ({ n: 0, sr: 0, max: 0 }))
      for (let k = 0; k < a.length; k += 4) {
        const md = Math.round(a[k + 3])
        const r = Math.hypot(a[k], a[k + 1])
        if (!st[md]) continue
        st[md].n++
        st[md].sr += r
        st[md].max = Math.max(st[md].max, r)
      }
      const mv = new Float32Array(await renderer.getArrayBufferAsync(meta.value))
      const fv = new Float32Array(await renderer.getArrayBufferAsync(food.value))
      const ev2 = new Float32Array(await renderer.getArrayBufferAsync(extraA.value))
      const scouts = []
      for (let k = 0; k < SCOUT_N; k++) {
        scouts.push({
          m: Math.round(a[k * 4 + 3]),
          x: +a[k * 4].toFixed(1),
          z: +a[k * 4 + 1].toFixed(1),
          n: +ev2[k * 4].toFixed(2),
        })
      }
      const piles = []
      for (let k = 0; k < MAX_FOOD; k++) {
        if (fv[k * 4 + 2] > 0.001) piles.push({ x: +fv[k * 4].toFixed(2), z: +fv[k * 4 + 1].toFixed(2), left: +fv[k * 4 + 2].toFixed(2) })
      }
      return {
        modes: st.map((s) => ({ n: s.n, avgR: +(s.sr / Math.max(1, s.n)).toFixed(2), maxR: +s.max.toFixed(2) })),
        route: { start: mv[0], points: mv[1], on: mv[2], slot: mv[3] },
        trail: +trailMix.toFixed(2),
        obstacles: OBSTACLES.map((o) => ({ x: o.x, z: o.z, hw: o.hw, hd: o.hd })),
        scouts,
        piles,
      }
    },
    /** 直接丢一堆食物（也可给外部脚本调用） */
    dropFood(x, z) {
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
        antsA,
        antsB,
        routeLine,
        foodMesh,
        nestRing,
        nestMound,
        nestHole,
        ...carriedMeshes,
        ...obstacleMeshes.map((o) => o.group)
      )
      obstacleMeshes.forEach((o) => {
        o.geo.dispose()
        o.mat.dispose()
        o.edgeGeo.dispose()
        o.edgeMat.dispose()
      })
      groundMat.dispose()
      routeLineGeo.dispose()
      routeLineMat.dispose()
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
      nestMoundMat.dispose()
      holeGeo.dispose()
      holeMat.dispose()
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
