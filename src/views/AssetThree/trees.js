import * as THREE from 'three'
import { Tree, TreePreset } from '@dgreenheck/ez-tree'

// 行道树：几何由 EZ-Tree 生成，按 形态×LOD×象限 分进 InstancedMesh，draw call 可控且能视锥剔除
const TREE_SCALE = 0.3 // 预设树高约 40m，缩到 11~13m 的行道树
const VARIANTS = ['Ash Medium', 'Aspen Medium', 'Pine Small']
// 三档细节：0 近景全量、1 中景减枝、2 远景只剩骨架和少量叶
const LOD_CFG = [
  { sections: 1, segments: 1, leaves: 1.8 },
  { sections: 0.6, segments: 0.6, leaves: 1.5 },
  { sections: 0.35, segments: 0.4, leaves: 1.2 }
]

function makeGeometry(name, lod) {
  const cfg = LOD_CFG[lod]
  const json = JSON.parse(JSON.stringify(TreePreset[name]))
  for (const k in json.branch.sections) {
    json.branch.sections[k] = Math.max(2, Math.round(json.branch.sections[k] * cfg.sections))
    json.branch.segments[k] = Math.max(3, Math.round(json.branch.segments[k] * cfg.segments))
  }
  json.leaves.count = Math.max(1, Math.round(json.leaves.count * cfg.leaves))
  const tree = new Tree()
  tree.loadFromJson(json)
  // EZ-Tree 自带树叶材质重写了 project_vertex、不吃 instanceMatrix，实例化会全部塌到原点；换成不吃光照的普通材质
  const src = tree.leavesMesh.material
  const leafMat = new THREE.MeshBasicMaterial({
    map: src.map,
    color: new THREE.Color(0x9ec46b),
    transparent: true,
    depthWrite: false,
    alphaTest: 0.02,
    side: THREE.DoubleSide
  })
  const out = {
    branch: tree.branchesMesh.geometry,
    leaf: tree.leavesMesh.geometry,
    branchMat: tree.branchesMesh.material,
    leafMat,
    tris: tree.triangleCount
  }
  return out
}

// 单棵实例矩阵：绕 Y 随机转 + 随机缩放，树干底部压在地面上
function writeMatrix(m, x, z, y, rot, s) {
  m.makeRotationY(rot)
  m.scale(new THREE.Vector3(s, s, s))
  m.setPosition(x, y, z)
}

export function buildStreetTrees(scene, layout, groundY) {
  const t0 = performance.now()
  const geos = VARIANTS.map((name) => [0, 1, 2].map((lod) => makeGeometry(name, lod)))
  // 按 形态 / LOD / 象限 分桶，每桶一个 InstancedMesh，转镜头时能整批被剔除
  const buckets = new Map()
  const tmp = new THREE.Matrix4()
  layout.forEach((t) => {
    const qx = t.x >= 0 ? 1 : 0
    const qz = t.z >= 0 ? 1 : 0
    const key = t.v + '|' + t.lod + '|' + (qx * 2 + qz)
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key).push(t)
  })

  const group = new THREE.Group()
  group.name = 'street-trees'
  let tris = 0
  buckets.forEach((list, key) => {
    const [v, lod] = key.split('|').map(Number)
    const g = geos[v][lod]
    const mb = new THREE.InstancedMesh(g.branch, g.branchMat, list.length)
    const ml = new THREE.InstancedMesh(g.leaf, g.leafMat, list.length)
    list.forEach((t, i) => {
      writeMatrix(tmp, t.x, t.z, groundY, t.r, t.s * TREE_SCALE)
      mb.setMatrixAt(i, tmp)
      ml.setMatrixAt(i, tmp)
    })
    mb.instanceMatrix.needsUpdate = true
    ml.instanceMatrix.needsUpdate = true
    // 树不投影：阴影 pass 会把这些面再算一遍，核显扛不住
    mb.castShadow = false
    ml.castShadow = false
    mb.receiveShadow = false
    ml.receiveShadow = false
    mb.computeBoundingSphere()
    ml.computeBoundingSphere()
    group.add(mb, ml)
    tris += g.tris * list.length
  })
  scene.add(group)
  console.info(
    '[trees] %d 棵 / %d 个实例网格 / %dk 三角形 / %dms',
    layout.length, group.children.length, Math.round(tris / 1000), Math.round(performance.now() - t0)
  )
  return group
}
