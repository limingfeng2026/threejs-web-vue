import * as THREE from 'three'
import { Tree, TreePreset } from '@dgreenheck/ez-tree'

// 行道树：几何由 EZ-Tree 生成，按 形态×LOD×象限 分进 InstancedMesh，draw call 可控且能视锥剔除
// 只保留 3 种大乔木；scale 按各自预设高度折算，落到 12~14m 的行道树
const VARIANTS = [
  { name: 'Ash Large', scale: 0.26, color: 0x9ec46b },
  { name: 'Oak Large', scale: 0.25, color: 0x8fbf5f },
  { name: 'Aspen Large', scale: 0.2, color: 0xa8cf72 }
]
// 抽稀：两棵间距不足 24m 时只留先到的那棵，374 棵压到约 160 棵
const TREE_MIN_SPACING = 24
// 三档细节：0 近景全量、1 中景减枝、2 远景只剩骨架和少量叶
const LOD_CFG = [
  { sections: 1, segments: 1, leaves: 1.8 },
  { sections: 0.6, segments: 0.6, leaves: 1.5 },
  { sections: 0.35, segments: 0.4, leaves: 1.2 }
]

function makeGeometry(name, lod, leafColor) {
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
    color: new THREE.Color(leafColor),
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

// 按最小间距抽稀：顺序遍历，离已保留的树太近就跳过，街道两侧仍各自成列
function thinLayout(list, minDist) {
  const grid = new Map()
  const out = []
  const d2 = minDist * minDist
  for (const t of list) {
    const cx = Math.floor(t.x / minDist)
    const cz = Math.floor(t.z / minDist)
    let tooClose = false
    for (let ix = cx - 1; ix <= cx + 1 && !tooClose; ix++) {
      for (let iz = cz - 1; iz <= cz + 1 && !tooClose; iz++) {
        const arr = grid.get(ix + '|' + iz)
        if (!arr) continue
        for (const p of arr) {
          const dx = p.x - t.x
          const dz = p.z - t.z
          if (dx * dx + dz * dz < d2) {
            tooClose = true
            break
          }
        }
      }
    }
    if (tooClose) continue
    out.push(t)
    const key = cx + '|' + cz
    if (!grid.has(key)) grid.set(key, [])
    grid.get(key).push(t)
  }
  return out
}

export function buildStreetTrees(scene, layout, groundY) {
  const t0 = performance.now()
  const plants = thinLayout(layout, TREE_MIN_SPACING)
  const geos = VARIANTS.map((v) => [0, 1, 2].map((lod) => makeGeometry(v.name, lod, v.color)))
  // 按 形态 / LOD / 象限 分桶，每桶一个 InstancedMesh，转镜头时能整批被剔除
  const buckets = new Map()
  const tmp = new THREE.Matrix4()
  plants.forEach((t) => {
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
      writeMatrix(tmp, t.x, t.z, groundY, t.r, t.s * VARIANTS[v].scale)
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
    '[trees] %d -> %d 棵 / %d 个实例网格 / %dk 三角形 / %dms',
    layout.length, plants.length, group.children.length, Math.round(tris / 1000), Math.round(performance.now() - t0)
  )
  return group
}
