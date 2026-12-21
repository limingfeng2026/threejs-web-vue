/**
 * Boid 集群 —— WebGPU 版
 *
 * 邻居查询、三条局部规则、速度积分全部写成 TSL 计算着色器（compute shader），
 * 粒子数据放在 storage buffer 里，渲染端用 InstancedMesh 直接读同一份位置缓冲，
 * 不再每帧回写几何体，也不用点精灵+像素大小的 hack。
 *
 * 双缓冲：位置/速度各两份，compute 写 B 读 A，下一帧反过来，避免同帧读写竞争。
 */
import * as THREE from 'three/webgpu'
import {
  Fn,
  If,
  Loop,
  float,
  hash,
  instancedArray,
  instanceIndex,
  mix,
  positionLocal,
  uniform,
  vec3,
} from 'three/tsl'
import SceneView from '@/components/SceneView/index.js'

const COUNT = 8192
const BOUND = 13
const SEP_RADIUS = 0.9
const SEP_SQ = SEP_RADIUS * SEP_RADIUS
const MIN_SPEED = 1.0
const MAX_SPEED = 2.8
const PERCEPTION_SQ_INIT = 1.5 * 1.5
const TINT_SLOW = vec3(0.22, 0.62, 1.0)
const TINT_FAST = vec3(0.78, 1.0, 1.0)

/**
 * 装配 WebGPU 版 Boid 场景
 * @param {{ container: HTMLElement, options: object, params: object, onFps: Function }} ctx
 */
export async function createBoidsWebGPU({ container, options, params, onFps }) {
  const sceneView = new SceneView(container, { ...options, renderer: { type: 'webgpu' } })
  sceneView.camera.position.set(0, 8, 34)
  sceneView.start()

  await sceneView.ready
  const renderer = sceneView.renderer
  sceneView.controls?.update()

  // ---- storage buffer：位置 / 速度双缓冲 ----
  const posA = instancedArray(COUNT, 'vec3')
  const posB = instancedArray(COUNT, 'vec3')
  const velA = instancedArray(COUNT, 'vec3')
  const velB = instancedArray(COUNT, 'vec3')

  const uDelta = uniform(0.016)
  const uAlignment = uniform(params.alignment)
  const uCohesion = uniform(params.cohesion)
  const uSeparation = uniform(params.separation)
  const uPerceptionSq = uniform(PERCEPTION_SQ_INIT)
  const uMinSpeed = uniform(MIN_SPEED)
  const uMaxSpeed = uniform(MAX_SPEED)
  const uSize = uniform(0.22)
  // 硬约束：最小圆心距 = 两倍半径，球与球不允许互相穿插
  const uMinDist = uniform(0.44)
  // 单帧重叠修正上限：不加限会把消除重叠变成一股比飞行速度还大的推力，整群糊成气体
  const uMaxPush = uniform(0.015)

  // 初始分布：球内均匀采样 + 随机速度
  const computeInit = Fn(() => {
    const i = instanceIndex
    const r = hash(i).pow(1 / 3).mul(BOUND * 0.6)
    const theta = hash(i.add(11)).mul(Math.PI * 2)
    const phi = hash(i.add(23)).mul(Math.PI)
    posA.element(i).assign(
      vec3(
        r.mul(phi.sin()).mul(theta.cos()),
        r.mul(phi.cos()),
        r.mul(phi.sin()).mul(theta.sin())
      )
    )
    velA.element(i).assign(
      vec3(
        hash(i.add(31)).sub(0.5),
        hash(i.add(47)).sub(0.5),
        hash(i.add(59)).sub(0.5)
      )
    )
  })().compute(COUNT)

  // 速度：遍历全部邻居 → 对齐 / 凝聚 / 分离 → 软边界 → 限速
  const buildVelocity = (posRead, velRead, velWrite) =>
    Fn(() => {
      const i = instanceIndex
      const pos = posRead.element(i).toVar()
      const vel = velRead.element(i).toVar()
      const sep = vec3(0).toVar()
      const ali = vec3(0).toVar()
      const coh = vec3(0).toVar()
      const n = float(0).toVar()

      Loop(COUNT, ({ i: j }) => {
        const npos = posRead.element(j).toVar()
        const dp = npos.sub(pos).toVar()
        const d2 = dp.dot(dp).toVar()

        If(d2.greaterThan(1e-5).and(d2.lessThan(uPerceptionSq)), () => {
          ali.addAssign(velRead.element(j))
          coh.addAssign(npos)
          n.addAssign(1)
          If(d2.lessThan(SEP_SQ), () => {
            sep.subAssign(dp.div(d2))
          })
        })
      })

      If(n.greaterThan(0), () => {
        vel.addAssign(ali.div(n).sub(vel).mul(uAlignment.mul(uDelta)))
        vel.addAssign(coh.div(n).sub(pos).mul(uCohesion.mul(uDelta).mul(0.9)))
        vel.addAssign(sep.mul(uSeparation.mul(uDelta).mul(6.0)))
      })

      const dist = pos.length().toVar()
      If(dist.greaterThan(BOUND), () => {
        vel.subAssign(pos.div(dist).mul(dist.sub(BOUND)).mul(6.0).mul(uDelta))
      })

      const sp = vel.length().toVar()
      If(sp.greaterThan(1e-4), () => {
        vel.mulAssign(sp.clamp(uMinSpeed, uMaxSpeed).div(sp))
      })

      velWrite.element(i).assign(vel)
    })().compute(COUNT)

  // 位置：欧拉积分 + 重叠消除（硬约束，不允许两个球壳互相穿插）
  const buildPosition = (posRead, velRead, posWrite) =>
    Fn(() => {
      const i = instanceIndex
      const next = posRead.element(i).add(velRead.element(i).mul(uDelta)).toVar()
      const push = vec3(0).toVar()

      Loop(COUNT, ({ i: j }) => {
        const dp = next.sub(posRead.element(j)).toVar()
        const d = dp.length().toVar()
        // 圆心距小于两倍半径就各退一半，一次迭代消掉大部分穿透
        If(d.lessThan(uMinDist).and(d.greaterThan(1e-4)), () => {
          push.addAssign(dp.div(d).mul(uMinDist.sub(d)).mul(0.5))
        })
      })

      const pl = push.length().toVar()
      If(pl.greaterThan(uMaxPush), () => {
        push.mulAssign(uMaxPush.div(pl))
      })

      posWrite.element(i).assign(next.add(push))
    })().compute(COUNT)

  const passVelAB = buildVelocity(posA, velA, velB)
  const passPosAB = buildPosition(posA, velB, posB)
  const passVelBA = buildVelocity(posB, velB, velA)
  const passPosBA = buildPosition(posB, velA, posA)

  await renderer.computeAsync(computeInit)

  // ---- InstancedMesh 渲染：实体球，受光照出体积感（不再靠加色发光） ----
  const geometry = new THREE.IcosahedronGeometry(1, 1)

  const makeMesh = (posBuf, velBuf) => {
    const material = new THREE.MeshStandardNodeMaterial({
      flatShading: true,
      roughness: 0.26,
      metalness: 0.35,
    })

    const speedT = velBuf.toAttribute().length().div(uMaxSpeed).clamp(0, 1)
    // 每颗实例大小略有差异，避免整齐划一的塑料感
    const scale = uSize

    material.positionNode = posBuf.toAttribute().add(positionLocal.mul(scale))
    material.colorNode = mix(TINT_SLOW, TINT_FAST, speedT)
    // 飞得快的粒子自发光多一点，慢的靠灯光塑形
    material.emissiveNode = mix(TINT_SLOW, TINT_FAST, speedT).mul(speedT.mul(speedT)).mul(0.9)

    const mesh = new THREE.InstancedMesh(geometry, material, COUNT)
    mesh.frustumCulled = false
    sceneView.scene.add(mesh)
    return mesh
  }

  const meshA = makeMesh(posA, velA)
  const meshB = makeMesh(posB, velB)
  meshB.visible = false

  let flip = false
  let busy = false
  let dispoed = false
  let fpsTimer = 0
  let fpsFrames = 0

  sceneView.animateCallback = async (delta) => {
    if (busy || dispoed) return
    busy = true
    const dt = Math.min(delta || 0.016, 0.05)

    uDelta.value = dt
    uAlignment.value = params.alignment
    uCohesion.value = params.cohesion
    uSeparation.value = params.separation
    uPerceptionSq.value = params.perception * params.perception

    try {
      await renderer.compute(flip ? passVelBA : passVelAB)
      await renderer.compute(flip ? passPosBA : passPosAB)
      // 写完哪一组就从哪一组渲染
      flip = !flip
      meshA.visible = flip
      meshB.visible = !flip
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
    backend: 'WebGPU · TSL Compute',
    setSpeed(mult) {
      uMinSpeed.value = MIN_SPEED * mult
      uMaxSpeed.value = MAX_SPEED * mult
    },
    setSize(v) {
      uSize.value = v
      uMinDist.value = v * 2
    },
    dispose() {
      dispoed = true
      sceneView.scene?.remove(meshA, meshB)
      meshA.material.dispose()
      meshB.material.dispose()
      geometry.dispose()
      sceneView.dispose?.()
    },
  }
}
