import * as THREE from 'three'
import { RULE_MAP } from '../labModel'
import { V } from './chemUtils'

const PORT_AXIS_Y = new THREE.Vector3(0, 1, 0)

const PORT_MATES = {
  socket: ['stem', 'probe', 'outlet', 'end'],
  arm: ['end'],
  end: ['socket', 'arm', 'inlet'],
  inlet: ['end'],
  outlet: ['socket'],
  stem: ['socket'],
  probe: ['socket'],
}

const FIXED_PRIORITY = {
  socket: 3,
  arm: 3,
  inlet: 2,
  outlet: 2,
  end: 1,
  stem: 0,
  probe: 0,
}

// 标准磨口插接后的经验轴向间距，负值表示插口重叠量。
const MATE_GAPS = {
  'socket>stem': -0.014,
  'socket>probe': 0.002,
  'socket>outlet': -0.018,
  'socket>end': -0.014,
  'arm>end': -0.016,
  'end>inlet': -0.014,
  'inlet>end': -0.014,
}

const TOP_PORT_IDS = new Set([
  'rbf', 'fbf', 'dist-flask', 'two-neck', 'three-neck', 'erlenmeyer',
  'vol-flask', 'filter-flask',
])

const CONDENSER_IDS = ['straight-cond', 'air-cond', 'bulb-cond', 'coil-cond']
const STEM_IDS = ['funnel', 'long-funnel', 'pear-sep', 'ball-sep', 'equal-funnel', 'buechner']

function addAnchor(root, partId, role, position, direction, extra = {}) {
  const anchor = new THREE.Object3D()
  anchor.name = `port-${role}`
  anchor.position.copy(position)
  anchor.quaternion.setFromUnitVectors(PORT_AXIS_Y, direction.clone().normalize())
  anchor.userData.port = {
    id: `${partId}:${role}`,
    partId,
    role,
    family: 'ground24',
    ...extra,
  }
  root.add(anchor)
}

function meshEndPort(root, partId, box, meshName, role, sign, fallbackY, fallbackDirY, axisHint = null) {
  const mesh = root.getObjectByName(meshName)
  let worldPosition = null
  let worldDirection = null

  if (mesh?.geometry?.attributes?.position) {
    mesh.updateWorldMatrix(true, false)
    const geometry = mesh.geometry
    geometry.computeBoundingBox()

    const bounds = geometry.boundingBox
    const center = bounds.getCenter(new THREE.Vector3())
    const axis = axisHint
      ? axisHint.clone().normalize()
      : bounds.getSize(new THREE.Vector3()).normalize()

    const positionAttr = geometry.attributes.position
    let extreme = sign > 0 ? -Infinity : Infinity

    for (let i = 0; i < positionAttr.count; i++) {
      const point = new THREE.Vector3().fromBufferAttribute(positionAttr, i).sub(center)
      const projection = point.dot(axis)
      extreme = sign > 0 ? Math.max(extreme, projection) : Math.min(extreme, projection)
    }

    const sum = new THREE.Vector3()
    let count = 0
    const epsilon = Math.max(0.002, bounds.getSize(new THREE.Vector3()).length() * 0.04)

    for (let i = 0; i < positionAttr.count; i++) {
      const point = new THREE.Vector3().fromBufferAttribute(positionAttr, i)
      const projection = point.clone().sub(center).dot(axis)
      if (Math.abs(projection - extreme) <= epsilon) {
        sum.add(point)
        count++
      }
    }

    if (count) {
      worldPosition = mesh.localToWorld(sum.multiplyScalar(1 / count))
      worldDirection = axis
        .clone()
        .applyQuaternion(mesh.getWorldQuaternion(new THREE.Quaternion()))
      if (sign < 0) worldDirection.negate()
    }
  }

  if (!worldPosition) {
    worldPosition = new THREE.Vector3(box.cx, fallbackY, box.cz)
    worldDirection = new THREE.Vector3(0, fallbackDirY, 0)
  }

  root.updateMatrixWorld(true)
  const localPosition = root.worldToLocal(worldPosition.clone())
  const inverseQuaternion = root.getWorldQuaternion(new THREE.Quaternion()).invert()
  const localDirection = worldDirection.applyQuaternion(inverseQuaternion)
  addAnchor(root, partId, role, localPosition, localDirection)
}

export function addInstrumentPorts(root, id, box) {
  if (TOP_PORT_IDS.has(id)) {
    addAnchor(root, id, 'socket', V(box.cx, box.maxY, box.cz), V(0, 1, 0), { gender: 'female' })
  }

  if (id === 'dist-flask') {
    meshEndPort(root, id, box, 'side_arm_lip', 'arm', 1, box.minY + box.h * 0.78, 1)
  }

  if (CONDENSER_IDS.includes(id)) {
    meshEndPort(root, id, box, 'inner_tube', 'end', -1, box.minY, -1)
    meshEndPort(root, id, box, 'inner_tube', 'end', 1, box.maxY, 1)
  }

  if (id === 'adapter') {
    meshEndPort(root, id, box, 'SM_adapter', 'inlet', 1, box.maxY, 1, V(0, 1, 0))
    meshEndPort(
      root, id, box, 'SM_adapter', 'outlet', 1,
      box.minY + box.h * 0.08, -0.28, V(0.96, -0.28, 0),
    )
  }

  if (STEM_IDS.includes(id)) {
    if (root.getObjectByName('stem')) {
      meshEndPort(root, id, box, 'stem', 'stem', 1, box.minY + box.h * 0.2, -1)
    } else {
      addAnchor(
        root, id, 'stem',
        V(box.cx, box.minY + box.h * 0.2, box.cz),
        V(0, -1, 0),
        { gender: 'male' },
      )
    }
  }

  if (id === 'thermometer') {
    addAnchor(
      root, id, 'probe',
      V(box.cx, box.minY + box.h * 0.72, box.cz),
      V(0, -1, 0),
      { gender: 'male' },
    )
  }
}

export function collectPorts(item) {
  if (!item) return []
  const roots = item.isAssembly ? item.members : [item]
  const ports = []

  roots.forEach((member) => {
    member.obj.traverse((object) => {
      if (!object.userData?.port || object.userData.occupied) return
      ports.push({
        ...object.userData.port,
        object,
        member,
        root: item,
      })
    })
  })

  return ports
}

function portWorld(port) {
  const position = new THREE.Vector3()
  const quaternion = new THREE.Quaternion()
  port.object.getWorldPosition(position)
  port.object.getWorldQuaternion(quaternion)
  const axis = PORT_AXIS_Y.clone().applyQuaternion(quaternion).normalize()
  return { position, axis, quaternion }
}

function canMateRoles(a, b) {
  return PORT_MATES[a.role]?.includes(b.role) || PORT_MATES[b.role]?.includes(a.role)
}

function mateGap(fixedPort, movingPort) {
  return MATE_GAPS[`${fixedPort.role}>${movingPort.role}`] ?? -0.01
}

export function findConnection(a, b) {
  if (!a || !b || a.uid === b.uid) return null

  let best = null
  collectPorts(a).forEach((portA) => {
    collectPorts(b).forEach((portB) => {
      if (!canMateRoles(portA, portB)) return

      const worldA = portWorld(portA)
      const worldB = portWorld(portB)
      const distance = worldA.position.distanceTo(worldB.position)
      const ruleKey = [portA.partId, portB.partId].sort().join('|')
      const ruled = Boolean(RULE_MAP[ruleKey])
      const score = distance + (ruled ? 0 : 0.12)

      if (!best || score < best.score) {
        best = { a, b, portA, portB, distance, score, ruled }
      }
    })
  })

  if (!best) return null

  let fixedRoot = best.a
  let movingRoot = best.b
  let fixedPort = best.portA
  let movingPort = best.portB

  if (movingRoot.isAssembly && !fixedRoot.isAssembly) {
    [fixedRoot, movingRoot] = [movingRoot, fixedRoot]
    [fixedPort, movingPort] = [movingPort, fixedPort]
  } else if (!fixedRoot.isAssembly && !movingRoot.isAssembly) {
    const fixedPriority = FIXED_PRIORITY[fixedPort.role] ?? 0
    const movingPriority = FIXED_PRIORITY[movingPort.role] ?? 0
    if (movingPriority > fixedPriority) {
      [fixedRoot, movingRoot] = [movingRoot, fixedRoot]
      [fixedPort, movingPort] = [movingPort, fixedPort]
    }
  }

  return {
    fixedRoot,
    movingRoot,
    fixedPort,
    movingPort,
    gap: mateGap(fixedPort, movingPort),
  }
}

export function alignMovingToPort(plan) {
  const { fixedPort, movingPort, movingRoot, gap } = plan
  const fixedWorld = portWorld(fixedPort)
  const movingWorld = portWorld(movingPort)
  const targetAxis = fixedWorld.axis.clone().negate()
  const deltaQuaternion = new THREE.Quaternion().setFromUnitVectors(movingWorld.axis, targetAxis)
  const root = movingRoot.obj

  const localPortPosition = movingWorld.position
    .clone()
    .applyMatrix4(root.matrixWorld.clone().invert())

  root.quaternion.premultiply(deltaQuaternion)
  root.updateMatrixWorld(true)

  const rotatedOffset = localPortPosition.clone().applyQuaternion(root.quaternion)
  const targetPortPosition = fixedWorld.position.clone().addScaledVector(fixedWorld.axis, gap)
  root.position.copy(targetPortPosition).sub(rotatedOffset)
  root.updateMatrixWorld(true)
}

export function setPortsOccupied(item, occupied) {
  if (!item) return
  const roots = item.isAssembly ? item.members : [item]
  roots.forEach((member) => {
    member.obj.traverse((object) => {
      if (object.userData?.port) object.userData.port.occupied = occupied
    })
  })
}
