import * as THREE from 'three'

// 材质表：对应 labData.js 的 mat 键
const glass = new THREE.MeshStandardMaterial({
  color: 0xbfe4e6,
  transparent: true,
  opacity: 0.55,
  roughness: 0.28,
  metalness: 0.05,
  side: THREE.DoubleSide,
  depthWrite: false,
})
const porcelain = new THREE.MeshStandardMaterial({ color: 0xf3ead9, roughness: 0.55, metalness: 0.05 })
const iron = new THREE.MeshStandardMaterial({ color: 0x5b6470, roughness: 0.38, metalness: 0.75 })
const brass = new THREE.MeshStandardMaterial({ color: 0xb58a3e, roughness: 0.32, metalness: 0.8 })
const rubber = new THREE.MeshStandardMaterial({ color: 0x1c1f22, roughness: 0.92, metalness: 0 })
const wood = new THREE.MeshStandardMaterial({ color: 0x8a6238, roughness: 0.8, metalness: 0 })
const clay = new THREE.MeshStandardMaterial({ color: 0xc27b4a, roughness: 0.95, metalness: 0 })
const stopper = new THREE.MeshStandardMaterial({ color: 0x9aa5ad, roughness: 0.6, metalness: 0.1 })
const liquidRed = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.3 })
const dark = new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.7 })

const MATS = { glass, porcelain, iron, brass, rubber, wood, clay, stopper, liquidRed, dark }

const v2 = (x, y) => new THREE.Vector2(x, y)

function addMesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}

// 复用图元：直接挂到父级，返回 mesh
function C(parent, rTop, rBottom, h, mat, x = 0, y = 0, z = 0, seg = 18) {
  return addMesh(parent, new THREE.CylinderGeometry(rTop, rBottom, h, seg), mat, x, y + h / 2, z)
}
function S(parent, r, mat, x = 0, y = 0, z = 0, scale = [1, 1, 1]) {
  const m = addMesh(parent, new THREE.SphereGeometry(r, 18, 14), mat, x, y, z)
  m.scale.set(...scale)
  return m
}
function B(parent, w, h, d, mat, x = 0, y = 0, z = 0) {
  return addMesh(parent, new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z)
}
function T(parent, R, tube, mat, x = 0, y = 0, z = 0) {
  const m = addMesh(parent, new THREE.TorusGeometry(R, tube, 10, 24), mat, x, y, z)
  m.rotation.x = Math.PI / 2
  return m
}
function L(parent, pts, mat, x = 0, y = 0, z = 0) {
  const geo = new THREE.LatheGeometry(pts.map(([a, b]) => v2(a, b)), 22)
  return addMesh(parent, geo, mat, x, y, z)
}
function Tube(parent, points, radius, mat) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)))
  return addMesh(parent, new THREE.TubeGeometry(curve, 24, radius, 10, false), mat)
}

// 各类型构建器：入参 g(Group)、mat 材质键对应的材质
const builders = {
  lamp(g, m) {
    L(g, [[0, 0], [0.9, 0], [0.95, 0.45], [0.7, 0.9], [0.3, 1.05], [0.3, 1.3]], m)
    C(g, 0.22, 0.24, 0.3, stopper, 0, 1.25)
    C(g, 0.07, 0.07, 0.4, rubber, 0, 1.45)
  },
  blowtorch(g, m) {
    C(g, 0.7, 0.75, 0.35, m, 0, 0)
    C(g, 0.42, 0.5, 0.9, m, 0, 0.35)
    C(g, 0.16, 0.2, 0.85, m, 0, 1.25)
    const arm = C(g, 0.08, 0.08, 0.7, m, 0, 0.8)
    arm.rotation.z = Math.PI / 2
    arm.position.x = 0.35
    C(g, 0.1, 0.05, 0.25, dark, 0, 2.1)
  },
  tube(g, m) {
    C(g, 0.28, 0.28, 2.3, m, 0, 0.28)
    S(g, 0.28, m, 0, 0.28, 0, [1, 0.9, 1])
  },
  sideTube(g, m) {
    this.tube(g, m)
    const arm = C(g, 0.09, 0.09, 0.7, m, 0, 1.7)
    arm.rotation.z = Math.PI / 2
    arm.position.x = 0.35
  },
  beaker(g, m) {
    C(g, 0.75, 0.7, 1.7, m, 0, 0)
    T(g, 0.75, 0.03, m, 0, 1.7)
    B(g, 0.18, 0.12, 0.3, m, 0.72, 1.55)
  },
  erlenmeyer(g, m) {
    C(g, 0.3, 0.8, 1.1, m, 0, 0)
    C(g, 0.28, 0.3, 0.7, m, 0, 1.1)
  },
  filterFlask(g, m) {
    S(g, 0.8, m, 0, 0.8, 0, [1, 0.9, 1])
    C(g, 0.26, 0.28, 0.7, m, 0, 1.35)
    const arm = C(g, 0.08, 0.08, 0.7, m, 0, 1.55)
    arm.rotation.z = Math.PI / 2
    arm.position.x = 0.35
  },
  rbf(g, m) {
    S(g, 0.85, m, 0, 0.85, 0)
    C(g, 0.26, 0.28, 0.7, m, 0, 1.5)
  },
  fbf(g, m) {
    C(g, 0.8, 0.8, 1.05, m, 0, 0)
    C(g, 0.26, 0.28, 0.7, m, 0, 1.05)
  },
  distFlask(g, m) {
    this.rbf(g, m)
    const arm = C(g, 0.09, 0.09, 0.8, m, 0, 1.7)
    arm.rotation.z = Math.PI / 2.4
    arm.position.set(0.3, 0.1, 0)
  },
  twoNeck(g, m) {
    S(g, 0.85, m, 0, 0.85, 0)
    const n1 = C(g, 0.24, 0.24, 0.8, m, -0.3, 1.3)
    n1.rotation.z = 0.25
    const n2 = C(g, 0.24, 0.24, 0.8, m, 0.3, 1.3)
    n2.rotation.z = -0.25
  },
  threeNeck(g, m) {
    S(g, 0.85, m, 0, 0.85, 0)
    C(g, 0.24, 0.24, 0.8, m, 0, 1.3)
    const n1 = C(g, 0.22, 0.22, 0.7, m, -0.45, 1.3)
    n1.rotation.z = 0.35
    const n2 = C(g, 0.22, 0.22, 0.7, m, 0.45, 1.3)
    n2.rotation.z = -0.35
  },
  evapDish(g, m) {
    L(g, [[0, 0.05], [0.85, 0.05], [0.88, 0.35], [0.6, 0.45], [0.2, 0.42]], m)
  },
  watchGlass(g, m) {
    L(g, [[0, 0.05], [0.85, 0.05], [0.8, 0.22], [0.4, 0.3], [0.05, 0.28]], m)
  },
  crucible(g, m) {
    C(g, 0.55, 0.38, 0.7, m, 0, 0)
    C(g, 0.5, 0.42, 0.16, m, 0, 0.7)
  },
  mortar(g, m) {
    L(g, [[0, 0.05], [0.7, 0.05], [0.72, 0.35], [0.55, 0.42], [0.3, 0.38]], m)
    const p = C(g, 0.13, 0.1, 1.1, m, 0.55, 0.2)
    p.rotation.z = -0.5
    S(g, 0.14, m, 0.8, 0.7, 0, [1, 1.2, 1])
  },
  cylinder(g, m) {
    C(g, 0.55, 0.55, 0.12, m, 0, 0)
    C(g, 0.35, 0.35, 2.5, m, 0, 0.12)
    T(g, 0.35, 0.03, m, 0, 2.62)
    for (let i = 1; i <= 5; i++) C(g, 0.355, 0.355, 0.02, dark, 0, 0.4 + i * 0.38)
  },
  volFlask(g, m) {
    L(g, [[0, 0.05], [0.7, 0.05], [0.78, 0.6], [0.4, 1.0], [0.15, 1.15], [0.15, 1.9]], m)
    T(g, 0.15, 0.02, dark, 0, 1.55)
  },
  wideBottle(g, m) {
    C(g, 0.7, 0.7, 1.3, m, 0, 0)
    C(g, 0.45, 0.5, 0.3, m, 0, 1.3)
    C(g, 0.42, 0.42, 0.25, stopper, 0, 1.55)
  },
  narrowBottle(g, m) {
    C(g, 0.6, 0.62, 1.6, m, 0, 0)
    C(g, 0.18, 0.22, 0.4, m, 0, 1.6)
    C(g, 0.18, 0.18, 0.25, stopper, 0, 2.0)
  },
  dropper(g, m) {
    C(g, 0.08, 0.05, 1.5, m, 0, 0.2)
    S(g, 0.22, rubber, 0, 1.85, 0, [1, 1.25, 1])
  },
  dropBottle(g, m) {
    C(g, 0.45, 0.45, 1.0, m, 0, 0)
    C(g, 0.3, 0.32, 0.25, stopper, 0, 1.0)
    C(g, 0.07, 0.07, 0.7, m, 0, 1.1)
    S(g, 0.18, rubber, 0, 1.9, 0, [1, 1.2, 1])
  },
  thermometer(g, m) {
    C(g, 0.07, 0.07, 2.2, m, 0, 0.2)
    S(g, 0.18, m, 0, 0.18, 0)
    C(g, 0.04, 0.04, 1.8, liquidRed, 0, 0.3)
  },
  dryTube(g, m) {
    C(g, 0.09, 0.09, 0.6, m, -0.85, 0.6)
    C(g, 0.09, 0.09, 0.6, m, 0.85, 0.6)
    S(g, 0.34, m, 0, 0.6, 0)
    g.userData.anchorY = 1.1
  },
  uTube(g, m) {
    Tube(g, [[-0.4, 1.6, 0], [-0.4, 0.25, 0], [0, 0.05, 0], [0.4, 0.25, 0], [0.4, 1.6, 0]], 0.1, m)
  },
  bulbBubble(g, m) {
    const arm = C(g, 0.08, 0.08, 0.7, m, 0, 0.6)
    arm.rotation.z = Math.PI / 2
    arm.position.x = 0.35
    S(g, 0.3, m, 0.75, 0.6, 0)
    for (let i = 0; i < 5; i++) S(g, 0.04, dark, 0.75 + Math.cos(i * 1.26) * 0.26, 0.6 + Math.sin(i * 1.26) * 0.22, 0.08)
  },
  pipette(g, m) {
    C(g, 0.09, 0.09, 1.0, m, 0, 0)
    S(g, 0.26, m, 0, 1.1, 0)
    C(g, 0.09, 0.09, 1.0, m, 0, 1.1)
  },
  acidBurette(g, m) {
    C(g, 0.16, 0.16, 2.6, m, 0, 0.3)
    B(g, 0.4, 0.14, 0.2, m, 0, 0.25)
    C(g, 0.1, 0.05, 0.35, m, 0, 0)
  },
  baseBurette(g, m) {
    C(g, 0.16, 0.16, 2.2, m, 0, 0.55)
    C(g, 0.11, 0.11, 0.4, rubber, 0, 0.15)
    S(g, 0.1, rubber, 0, 0.35, 0)
    C(g, 0.09, 0.04, 0.3, m, 0, 0)
  },
  kipp(g, m) {
    S(g, 0.7, m, 0, 0.7, 0)
    S(g, 0.85, m, 0, 1.7, 0)
    S(g, 0.5, m, 0, 2.5, 0)
    C(g, 0.12, 0.12, 0.9, m, 0, 2.5)
    const out = C(g, 0.09, 0.09, 0.7, m, 0, 1.6)
    out.rotation.z = Math.PI / 2
    out.position.x = 0.5
  },
  desiccator(g, m) {
    C(g, 0.85, 0.85, 0.8, m, 0, 0)
    S(g, 0.85, m, 0, 0.8, 0, [1, 0.7, 1])
    S(g, 0.12, m, 0, 1.45, 0)
  },
  funnel(g, m) {
    C(g, 0.75, 0.15, 0.8, m, 0, 0.7)
    C(g, 0.15, 0.15, 0.7, m, 0, 0)
  },
  longFunnel(g, m) {
    C(g, 0.75, 0.15, 0.8, m, 0, 1.4)
    C(g, 0.15, 0.15, 1.4, m, 0, 0)
  },
  pearSep(g, m) {
    L(g, [[0, 0.05], [0.5, 0.05], [0.6, 0.6], [0.35, 1.0], [0.16, 1.15]], m)
    C(g, 0.16, 0.16, 0.35, stopper, 0, 1.15)
    B(g, 0.34, 0.12, 0.18, m, 0, 0.05)
    C(g, 0.12, 0.08, 0.45, m, 0, -0.4)
  },
  ballSep(g, m) {
    S(g, 0.6, m, 0, 0.7, 0)
    C(g, 0.16, 0.18, 0.3, stopper, 0, 1.2)
    B(g, 0.34, 0.12, 0.18, m, 0, 0.05)
    C(g, 0.12, 0.08, 0.5, m, 0, -0.45)
  },
  equalFunnel(g, m) {
    C(g, 0.5, 0.5, 1.5, m, 0, 0.4)
    C(g, 0.16, 0.18, 0.3, stopper, 0, 1.9)
    C(g, 0.06, 0.06, 1.5, m, 0.55, 0.4)
    B(g, 0.34, 0.12, 0.18, m, 0, 0.1)
    C(g, 0.12, 0.08, 0.4, m, 0, -0.3)
  },
  buechner(g, m) {
    C(g, 0.7, 0.7, 0.55, m, 0, 0.35)
    C(g, 0.18, 0.18, 0.5, m, 0, 0)
    for (let i = 0; i < 6; i++) S(g, 0.04, dark, Math.cos(i * 1.05) * 0.4, 0.9, Math.sin(i * 1.05) * 0.4)
  },
  jacketFunnel(g, m) {
    C(g, 0.85, 0.18, 0.9, m, 0, 0.6)
    C(g, 0.55, 0.12, 0.9, m, 0, 0.6)
    C(g, 0.15, 0.15, 0.6, m, 0, 0)
  },
  airCond(g, m) {
    C(g, 0.22, 0.22, 2.6, m, 0, 0)
    g.userData.anchorY = 2.6
  },
  straightCond(g, m) {
    C(g, 0.3, 0.3, 2.4, m, 0, 0.2)
    C(g, 0.13, 0.13, 2.8, m, 0, 0)
    const p1 = C(g, 0.09, 0.09, 0.5, m, 0, 0.6)
    p1.rotation.z = Math.PI / 2
    p1.position.x = 0.3
    const p2 = C(g, 0.09, 0.09, 0.5, m, 0, 1.7)
    p2.rotation.z = Math.PI / 2
    p2.position.x = 0.3
    g.userData.anchorY = 2.8
  },
  bulbCond(g, m) {
    C(g, 0.32, 0.32, 2.4, m, 0, 0.2)
    for (let i = 0; i < 4; i++) S(g, 0.2, m, 0, 0.55 + i * 0.55, 0)
    g.userData.anchorY = 2.6
  },
  coilCond(g, m) {
    C(g, 0.32, 0.32, 2.4, m, 0, 0.2)
    const pts = []
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 4
      pts.push([Math.cos(a) * 0.16, 0.3 + (i / 24) * 2.0, Math.sin(a) * 0.16])
    }
    Tube(g, pts, 0.05, m)
    g.userData.anchorY = 2.6
  },
  adapter(g, m) {
    Tube(g, [[0, 0.9, 0], [0.5, 0.7, 0], [0.85, 0.3, 0], [1.0, 0.1, 0]], 0.1, m)
    C(g, 0.16, 0.1, 0.25, m, 0, 0.78)
    g.userData.anchorY = 1.0
  },
  tubeClamp(g, m) {
    const a1 = B(g, 0.12, 1.1, 0.18, m, -0.15, 0.1)
    a1.rotation.z = 0.35
    const a2 = B(g, 0.12, 1.1, 0.18, m, 0.15, 0.1)
    a2.rotation.z = -0.35
    B(g, 0.4, 0.14, 0.2, m, 0, 0.5)
  },
  tubeRack(g, m) {
    B(g, 2.4, 0.18, 0.9, m, 0, 0)
    B(g, 2.4, 0.16, 0.9, m, 0, 1.1)
    C(g, 0.07, 0.07, 1.1, m, -1.05, 0.18)
    C(g, 0.07, 0.07, 1.1, m, 1.05, 0.18)
    for (let i = -2; i <= 2; i++) C(g, 0.1, 0.1, 0.04, dark, i * 0.4, 1.24)
  },
  ironStand(g, m) {
    B(g, 1.8, 0.18, 1.0, m, 0, 0)
    C(g, 0.07, 0.07, 2.6, m, -0.7, 0.18)
    B(g, 0.8, 0.1, 0.12, m, -0.3, 1.6)
  },
  hardTube(g, m) {
    C(g, 0.22, 0.22, 2.8, m, 0, 0.4)
    g.userData.anchorY = 0.8
  },
  clayTriangle(g, m) {
    const seg = (x, z, ry) => {
      const s = B(g, 0.18, 0.16, 0.9, clay, x, 0.1)
      s.rotation.y = ry
    }
    seg(0, -0.5, 0)
    seg(0.43, 0.25, Math.PI / 3)
    seg(-0.43, 0.25, -Math.PI / 3)
  },
  tripod(g, m) {
    T(g, 0.7, 0.06, m, 0, 0.9)
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2
      const leg = C(g, 0.06, 0.05, 0.9, m, Math.cos(a) * 0.6, 0)
      leg.rotation.z = Math.cos(a) * 0.35
      leg.position.x = Math.cos(a) * 0.6
      leg.position.z = Math.sin(a) * 0.6
    }
  },
  crucibleTongs(g, m) {
    const a1 = B(g, 0.1, 1.3, 0.14, m, -0.12, 0.1)
    a1.rotation.z = 0.28
    const a2 = B(g, 0.1, 1.3, 0.14, m, 0.12, 0.1)
    a2.rotation.z = -0.28
    S(g, 0.12, m, 0, 0.8, 0)
  },
}

export function buildApparatus(entry) {
  const g = new THREE.Group()
  const mat = MATS[entry.mat] || MATS.glass
  builders[entry.type]?.(g, mat)
  g.scale.setScalar(1.5)
  g.userData.entry = entry
  g.userData.anchorY = g.userData.anchorY ?? 2.2
  return g
}

export { MATS }
