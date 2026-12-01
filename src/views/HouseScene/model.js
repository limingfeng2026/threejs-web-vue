/**
 * 广仁王庙大殿：按参考三视图（正视图 / 俯视图 / 侧视图）程序的唐代木构单檐建筑。
 *
 * 比例依据参考图的量测：
 *   台基 16 : 10，台基高 ≈ 面阔的 8%
 *   屋身（台基面 → 檐口）≈ 面阔的 27%
 *   出檐 ≈ 屋身进深的 22%（唐构出檐深远，这一点必须夸张到位，否则立刻变仿古小庙）
 *   举高（檐口 → 正脊）≈ 面阔的 21%，坡角约 32°
 *
 * 单张三视图的盲区：屋面瓦当的纹样、斗拱的真实层数、内部梁架都看不到，
 * 因此屋面只做瓦垄节奏、斗拱只做两层示意，不虚构看不到的构件。
 */
import * as THREE from 'three'

const C = {
  plinth: 0x8b7f6d,
  plinthTop: 0x9c8e79,
  brick: 0xb87a42,
  brickDark: 0x9a6234,
  pillar: 0x7c3222,
  beam: 0x8f3f2c,
  dougong: 0x96503a,
  door: 0x74341f,
  doorFrame: 0x5c2a19,
  windowLattice: 0x5a3f2b,
  windowDark: 0x1f1c18,
  tile: 0x3a4049,
  tileRidge: 0x474e58,
  ridgeCap: 0x2b3038,
  ornament: 0x2f343c,
  step: 0x8f8270,
}

const mat = (color, roughness = 0.78, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra })

const M = {
  plinth: mat(C.plinth, 0.9),
  plinthTop: mat(C.plinthTop, 0.86),
  brick: mat(C.brick, 0.92),
  brickDark: mat(C.brickDark, 0.94),
  pillar: mat(C.pillar, 0.72),
  beam: mat(C.beam, 0.7),
  dougong: mat(C.dougong, 0.66),
  door: mat(C.door, 0.62),
  doorFrame: mat(C.doorFrame, 0.66),
  lattice: mat(C.windowLattice, 0.7),
  windowDark: mat(C.windowDark, 0.9),
  tile: mat(C.tile, 0.76, { side: THREE.DoubleSide }),
  tileStripe: mat(C.tileRidge, 0.7),
  ridgeCap: mat(C.ridgeCap, 0.68),
  ornament: mat(C.ornament, 0.6),
  step: mat(C.step, 0.88),
}

const BOX = (w, h, d, m, x = 0, y = 0, z = 0, name = 'part') => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
  mesh.position.set(x, y, z)
  mesh.name = name
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

// ==================== 关键尺寸 ====================

const PLINTH_W = 18
const PLINTH_D = 12
const PLINTH_H = 1.35

const BODY_W = 13.6
const BODY_D = 8.2
const BODY_H = 4.35
const EAVE_Y = PLINTH_H + BODY_H

const EAVE_OVER = 1.9
const ROOF_HALF_W = BODY_W / 2 + EAVE_OVER
const ROOF_HALF_D = BODY_D / 2 + EAVE_OVER
const RISE = 3.35
const RIDGE_Y = EAVE_Y + RISE

// ==================== 台基 ====================

function buildPlinth() {
  const g = new THREE.Group()
  g.name = 'plinth'

  // 下碱 + 上枋：两层收进，读得出须弥座的层次
  g.add(BOX(PLINTH_W, PLINTH_H * 0.62, PLINTH_D, M.plinth, 0, PLINTH_H * 0.31, 0, 'plinthLower'))
  g.add(
    BOX(PLINTH_W - 0.4, PLINTH_H * 0.32, PLINTH_D - 0.4, M.plinthTop, 0, PLINTH_H * 0.75, 0, 'plinthUpper')
  )
  // 上沿压条：把台基与屋身之间那道硬边收掉
  g.add(
    BOX(PLINTH_W - 0.6, 0.09, PLINTH_D - 0.6, M.plinthTop, 0, PLINTH_H + 0.02, 0, 'plinthCap')
  )

  // 正面台阶：五级 + 两侧垂带
  const stepW = 4.2
  const stepCount = 5
  const stepH = PLINTH_H / stepCount
  const stepD = 0.34
  for (let i = 0; i < stepCount; i++) {
    g.add(
      BOX(
        stepW,
        stepH,
        stepD,
        M.step,
        0,
        stepH * (i + 0.5),
        PLINTH_D / 2 + stepD * (stepCount - i - 0.5),
        `step_${i}`
      )
    )
  }
  // 垂带石
  for (const side of [-1, 1]) {
    const slant = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, stepD * stepCount + 0.2), M.step)
    slant.position.set(side * (stepW / 2 + 0.24), PLINTH_H / 2 - 0.1, PLINTH_D / 2 + stepD * stepCount / 2)
    slant.rotation.x = -Math.atan(PLINTH_H / (stepD * stepCount)) * 0.9
    slant.castShadow = true
    slant.name = side < 0 ? 'cheek_L' : 'cheek_R'
    g.add(slant)
  }

  return g
}

// ==================== 屋身 ====================

function buildBody() {
  const g = new THREE.Group()
  g.name = 'body'
  const baseY = PLINTH_H
  const bodyCenterY = baseY + BODY_H / 2

  // 墙身
  g.add(BOX(BODY_W, BODY_H, BODY_D, M.brick, 0, bodyCenterY, 0, 'wall'))

  // 墙身下部的砖色压深条：避免了整面墙一个色号的假
  g.add(BOX(BODY_W + 0.04, 0.3, BODY_D + 0.04, M.brickDark, 0, baseY + 0.16, 0, 'wallSkirt'))

  // 四角与间柱：柱微凸出墙面 0.1
  const COLUMN_X = [-6.4, -2.25, 2.25, 6.4]
  for (const side of [-1, 1]) {
    for (const x of COLUMN_X) {
      const pil = BOX(0.5, BODY_H, 0.5, M.pillar, x, bodyCenterY, side * (BODY_D / 2 + 0.06), 'wallColumn')
      g.add(pil)
    }
  }
  // 山面立柱（侧视图中能读到的两根）
  for (const side of [-1, 1]) {
    for (const z of [-2.6, 0, 2.6]) {
      g.add(BOX(0.5, BODY_H, 0.5, M.pillar, side * (BODY_W / 2 + 0.06), bodyCenterY, z, 'sideColumn'))
    }
  }

  // 额枋：柱头连成一圈横梁
  g.add(BOX(BODY_W + 0.6, 0.34, 0.34, M.beam, 0, EAVE_Y - 0.2, BODY_D / 2 + 0.2, 'lintelFront'))
  g.add(BOX(BODY_W + 0.6, 0.34, 0.34, M.beam, 0, EAVE_Y - 0.2, -BODY_D / 2 - 0.2, 'lintelBack'))
  for (const side of [-1, 1]) {
    g.add(BOX(0.34, 0.34, BODY_D + 0.4, M.beam, side * (BODY_W / 2 + 0.2), EAVE_Y - 0.2, 0, 'lintelSide'))
  }

  // 斗拱：唐构铺作层，只做"斗 + 华拱 + 令拱"两层示意，正背两面各 4 组
  g.add(buildDougong(1))
  g.add(buildDougong(-1))

  // 门与窗
  g.add(buildDoorAndWindows(baseY))

  // 椽头：檐下一排密排的椽子头，是唐构檐口暗部的主要节奏
  g.add(buildRafters())

  return g
}

function buildDougong(side) {
  const g = new THREE.Group()
  g.name = side > 0 ? 'dougongFront' : 'dougongBack'
  const z = side * (BODY_D / 2 + 0.35)
  const y0 = EAVE_Y - 0.05

  // 柱头铺作：一根托木 + 上下两层斗与拱
  for (const x of [-6.4, -2.25, 2.25, 6.4]) {
    // 斗（大斗）
    g.add(BOX(0.62, 0.28, 0.62, M.dougong, x, y0 + 0.16, z, 'dougongBlock'))
    // 华拱：向外出挑
    g.add(BOX(0.5, 0.2, 0.92, M.beam, x, y0 + 0.38, z + side * 0.2, 'huaGong'))
    // 令拱：横向
    g.add(BOX(1.25, 0.2, 0.32, M.dougong, x, y0 + 0.56, z + side * 0.34, 'lingGong'))
    // 散斗两枚
    for (const dx of [-0.45, 0.45]) {
      g.add(BOX(0.24, 0.16, 0.24, M.dougong, x + dx, y0 + 0.66, z + side * 0.34, 'sanDou'))
    }
  }
  return g
}

function buildDoorAndWindows(baseY) {
  const g = new THREE.Group()
  g.name = 'openings'
  const zFront = BODY_D / 2 + 0.02

  // ---------- 中央板门 ----------
  const doorW = 1.95
  const doorH = 2.95
  const doorY = baseY + doorH / 2 + PLINTH_H * 0.03
  // 门框
  g.add(BOX(doorW + 0.24, doorH + 0.16, 0.12, M.doorFrame, 0, doorY, zFront + 0.03, 'doorFrame'))
  // 两扇门
  for (const side of [-1, 1]) {
    const leaf = BOX(doorW / 2 - 0.02, doorH, 0.08, M.door, side * doorW / 4, doorY, zFront + 0.1, 'doorLeaf')
    g.add(leaf)
  }
  // 门簪四枚（唐代板门的标志件）
  for (const dx of [-0.55, -0.2, 0.2, 0.55]) {
    const zhu = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.1, 12), M.doorFrame)
    zhu.rotation.x = Math.PI / 2
    zhu.position.set(dx, doorY + doorH / 2 - 0.12, zFront + 0.16)
    g.add(zhu)
  }
  // 门环铺首
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 8, 18), M.ornament)
    ring.position.set(side * 0.28, doorY - 0.1, zFront + 0.16)
    g.add(ring)
  }

  // ---------- 两侧直棂窗 ----------
  const winW = 2.45
  const winH = 1.5
  const winY = baseY + 1.95 + winH / 2
  for (const side of [-1, 1]) {
    const cx = side * 4.35
    // 窗洞暗底
    g.add(BOX(winW, winH, 0.06, M.windowDark, cx, winY, zFront + 0.02, 'windowVoid'))
    // 窗框
    g.add(BOX(winW + 0.16, 0.1, 0.14, M.doorFrame, cx, winY + winH / 2 + 0.05, zFront + 0.06, 'windowFrameTop'))
    g.add(BOX(winW + 0.16, 0.1, 0.14, M.doorFrame, cx, winY - winH / 2 - 0.05, zFront + 0.06, 'windowFrameBottom'))
    for (const ex of [-1, 1]) {
      g.add(BOX(0.1, winH, 0.14, M.doorFrame, cx + ex * (winW / 2 + 0.05), winY, zFront + 0.06, 'windowFrameSide'))
    }
    // 直棂：9 根竖棂
    for (let i = 0; i < 9; i++) {
      const t = (i + 0.5) / 9 - 0.5
      g.add(BOX(0.07, winH - 0.12, 0.1, M.lattice, cx + t * winW, winY, zFront + 0.1, 'lattice'))
    }
  }

  return g
}

function buildRafters() {
  const g = new THREE.Group()
  g.name = 'rafters'
  const y = EAVE_Y - 0.2
  const count = 34
  const span = BODY_W + 0.9

  // 正面与背面
  for (const side of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const x = -span / 2 + (i + 0.5) * (span / count)
      const rafter = BOX(0.13, 0.13, 0.9, M.dougong, x, y, side * (BODY_D / 2 + 0.42), 'rafter')
      rafter.rotation.x = side * -0.22
      g.add(rafter)
    }
  }
  // 山面
  for (const side of [-1, 1]) {
    for (let i = 0; i < 22; i++) {
      const z = -BODY_D / 2 - 0.4 + (i + 0.5) * ((BODY_D + 0.8) / 22)
      const rafter = BOX(0.9, 0.13, 0.13, M.dougong, side * (BODY_W / 2 + 0.42), y, z, 'rafterSide')
      rafter.rotation.z = side * 0.22
      g.add(rafter)
    }
  }
  return g
}

// ==================== 屋顶 ====================

/**
 * 单坡屋面：手搓顶点网格，把檐口两端抬起来做"飞檐"。
 * 这不是装饰细节，是唐构轮廓的第一识别特征——没有起翘就像工棚。
 */
function buildRoofPanel(side) {
  const NX = 56
  const NY = 14
  const halfW = ROOF_HALF_W
  const run = ROOF_HALF_D
  const baseY = EAVE_Y

  const geo = new THREE.BufferGeometry()
  const positions = []
  const uvs = []
  const indices = []

  for (let j = 0; j <= NY; j++) {
    const t = j / NY // 0 = 檐口, 1 = 正脊
    for (let i = 0; i <= NX; i++) {
      const u = i / NX * 2 - 1 // -1..1 横向
      const x = u * halfW
      const z = side * (run - t * run)
      // 坡面高度：从檐口向脊抬升
      let y = baseY + t * RISE
      // 飞檐：越靠两端、越靠檐口，抬得越多
      const edge = Math.max(0, Math.abs(u) - 0.66) / 0.34
      const lift = 0.3 * edge * edge * Math.pow(1 - t, 3)
      y += lift
      // 檐口本身一点点反宇（唐构屋面凹曲的暗示）
      y += 0.12 * Math.pow(1 - t, 4)
      positions.push(x, y, z)
      uvs.push((u + 1) / 2, t)
    }
  }
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i
      const b = a + 1
      const c = a + NX + 1
      const d = c + 1
      if (side > 0) indices.push(a, c, b, b, c, d)
      else indices.push(a, b, c, b, d, c)
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()

  const mesh = new THREE.Mesh(geo, M.tile)
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.name = side > 0 ? 'roofFront' : 'roofBack'
  return mesh
}

/** 瓦垄：沿坡向铺一排细条，是屋顶"不空"的关键 */
function buildTileStripes(side) {
  const group = new THREE.Group()
  group.name = side > 0 ? 'tilesFront' : 'tilesBack'

  const count = 68
  const slopeLen = Math.sqrt(ROOF_HALF_D * ROOF_HALF_D + RISE * RISE)
  const angle = Math.atan2(RISE, ROOF_HALF_D)

  const geo = new THREE.BoxGeometry(0.072, 0.062, slopeLen * 0.98)
  const mesh = new THREE.InstancedMesh(geo, M.tileStripe, count)
  mesh.castShadow = true
  mesh.receiveShadow = true

  const dummy = new THREE.Object3D()
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count * 2 - 1
    const x = u * (ROOF_HALF_W - 0.12)
    const t = 0.5
    const z = side * (ROOF_HALF_D - t * ROOF_HALF_D)
    // 两端抬升，瓦垄跟着屋面上翘 → 稍微提一点点，别算太细
    const edge = Math.max(0, Math.abs(u) - 0.66) / 0.34
    const y = EAVE_Y + t * RISE + 0.04 + 0.16 * edge * edge

    dummy.position.set(x, y, z)
    dummy.rotation.set(side * angle, 0, 0)
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
  }
  mesh.instanceMatrix.needsUpdate = true
  group.add(mesh)
  return group
}

/** 正脊 + 两端鸱吻 */
function buildRidge() {
  const g = new THREE.Group()
  g.name = 'ridge'

  const len = ROOF_HALF_W * 2 + 0.3
  g.add(BOX(len, 0.5, 0.62, M.ridgeCap, 0, RIDGE_Y + 0.18, 0, 'ridgeBody'))
  // 脊顶压顶
  g.add(BOX(len + 0.1, 0.14, 0.72, M.ornament, 0, RIDGE_Y + 0.5, 0, 'ridgeTop'))
  // 脊上的小脊饰（唐代常用的小兽/宝珠，只做节奏）
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue
    const orn = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), M.ornament)
    orn.position.set(i * 1.6, RIDGE_Y + 0.62, 0)
    g.add(orn)
  }

  // 鸱吻：尾向内卷，头部朝外
  for (const side of [-1, 1]) {
    const kw = new THREE.Group()
    kw.name = side < 0 ? 'chiwen_L' : 'chiwen_R'
    kw.position.set(side * (ROOF_HALF_W + 0.05), RIDGE_Y + 0.3, 0)

    // 身：竖向的方墩
    kw.add(BOX(0.34, 0.9, 0.5, M.ornament, 0, 0.3, 0, 'kwBody'))
    // 头：向外探出的方兽头
    kw.add(BOX(0.42, 0.34, 0.44, M.ornament, side * 0.16, 0.86, 0, 'kwHead'))
    // 尾：向内上卷的弧管
    const pts = [
      new THREE.Vector3(0, 0.8, 0),
      new THREE.Vector3(-side * 0.1, 1.12, 0),
      new THREE.Vector3(-side * 0.34, 1.28, 0),
      new THREE.Vector3(-side * 0.5, 1.18, 0),
    ]
    const tail = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.09, 8, false),
      M.ornament
    )
    kw.add(tail)
    kw.rotation.y = 0
    g.add(kw)
  }

  return g
}

/** 山面：悬山出际处的博风板 + 山花 */
function buildGablePanels() {
  const g = new THREE.Group()
  g.name = 'gables'

  for (const side of [-1, 1]) {
    // 山花三角墙
    const shape = new THREE.Shape()
    shape.moveTo(-ROOF_HALF_D, 0)
    shape.lineTo(ROOF_HALF_D, 0)
    shape.lineTo(0, RISE)
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.16,
      bevelEnabled: false,
    })
    const panel = new THREE.Mesh(geo, mat(0x6a5a46, 0.88))
    panel.rotation.y = side * Math.PI / 2
    panel.position.set(side * (ROOF_HALF_W - 0.1), EAVE_Y, 0)
    panel.castShadow = true
    panel.name = 'gablePanel'
    g.add(panel)

    // 博风板：沿两坡压在山花外侧的一条斜板
    const angle = Math.atan2(RISE, ROOF_HALF_D)
    for (const dir of [-1, 1]) {
      const board = BOX(0.12, 0.3, Math.sqrt(ROOF_HALF_D ** 2 + RISE ** 2) + 0.1, M.ridgeCap, 0, 0, 0, 'bargeBoard')
      board.position.set(side * (ROOF_HALF_W + 0.02), EAVE_Y + RISE / 2, dir * ROOF_HALF_D / 2)
      board.rotation.x = dir * angle
      g.add(board)
    }
  }

  return g
}

/** 檐口线：一条细板压住瓦口，让屋檐有厚度 */
function buildEaveEdges() {
  const g = new THREE.Group()
  g.name = 'eaveEdges'
  const y = EAVE_Y - 0.02
  for (const side of [-1, 1]) {
    g.add(BOX(ROOF_HALF_W * 2, 0.1, 0.16, M.ridgeCap, 0, y, side * ROOF_HALF_D, 'eaveEdgeFront'))
  }
  for (const side of [-1, 1]) {
    g.add(BOX(0.16, 0.1, ROOF_HALF_D * 2, M.ridgeCap, side * ROOF_HALF_W, y, 0, 'eaveEdgeSide'))
  }
  return g
}

// ==================== 出口 ====================

export function createTempleModel() {
  const root = new THREE.Group()
  root.name = 'GuangrenwangHall'
  root.userData.spec = {
    type: 'Tang dynasty timber hall',
    width: PLINTH_W,
    totalHeight: RIDGE_Y + 1.6,
    forward: '+Z',
  }

  root.add(buildPlinth())
  root.add(buildBody())
  root.add(buildRoofPanel(1))
  root.add(buildRoofPanel(-1))
  root.add(buildTileStripes(1))
  root.add(buildTileStripes(-1))
  root.add(buildGablePanels())
  root.add(buildEaveEdges())
  root.add(buildRidge())

  return root
}

export default createTempleModel
