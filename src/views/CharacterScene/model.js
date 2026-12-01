/**
 * 侦探男孩：按参考三视图（front / lateral / rear）重建的程序化 Three.js 模型。
 *
 * 比例：chibi 玩偶，约 2.6 头身（head 1.15 / total 3.35，含帽）
 * 朝向：+Z 正面，Y 向上，右手系；脚底 y = 0
 *
 * 单图盲区（不要假装有）：
 *   - 手指被袖口遮住 → 手做成连体手套体积
 *   - 鞋底纹路不可见 → 底面平整
 *   - 布料织纹分辨率不够 → 平滑布料，仅靠轮廓与倒角读质感
 */
import * as THREE from 'three'

const PALETTE = {
  felt: 0x141416,
  ribbon: 0x08080a,
  skin: 0xf6cba7,
  skinShade: 0xe8b48f,
  earInner: 0xe0a888,
  blush: 0xe07f6d,
  coat: 0xc3a475,
  coatDark: 0xa98a56,
  coatDeep: 0x7d6438,
  shirt: 0xf7f4ec,
  tie: 0x20242e,
  pants: 0x585f68,
  pantsDark: 0x424851,
  shoe: 0x2f4d93,
  shoeWhite: 0xf0ede6,
  hair: 0x121014,
  eyeWhite: 0xfdfdff,
  iris: 0x6f4122,
  pupil: 0x0f0a08,
  brow: 0x181410,
  lip: 0x8a5142,
}

const std = (color, roughness = 0.7, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra })

const M = {
  felt: std(PALETTE.felt, 0.94),
  ribbon: std(PALETTE.ribbon, 0.55),
  skin: std(PALETTE.skin, 0.52),
  skinShade: std(PALETTE.skinShade, 0.58),
  earInner: std(PALETTE.earInner, 0.6),
  blush: std(PALETTE.blush, 0.8, { transparent: true, opacity: 0.4, depthWrite: false }),
  coat: std(PALETTE.coat, 0.76, { side: THREE.DoubleSide }),
  coatDark: std(PALETTE.coatDark, 0.8),
  coatDeep: std(PALETTE.coatDeep, 0.86),
  shirt: std(PALETTE.shirt, 0.6),
  tie: std(PALETTE.tie, 0.62),
  pants: std(PALETTE.pants, 0.82),
  pantsDark: std(PALETTE.pantsDark, 0.86),
  shoe: std(PALETTE.shoe, 0.55),
  shoeWhite: std(PALETTE.shoeWhite, 0.45),
  hair: std(PALETTE.hair, 0.58),
  eyeWhite: std(PALETTE.eyeWhite, 0.16),
  iris: std(PALETTE.iris, 0.2),
  pupil: std(PALETTE.pupil, 0.14),
  brow: std(PALETTE.brow, 0.5),
  lip: std(PALETTE.lip, 0.55),
}

// 高光点：发光别太狠，否则像 LED 灯珠
const CATCHLIGHT_MAT = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0xffffff,
  emissiveIntensity: 0.45,
  roughness: 0.08,
})

// ==================== 工具 ====================

function ellipsoid(rx, ry, rz, seg = 36) {
  const g = new THREE.SphereGeometry(1, seg, Math.max(10, Math.round(seg * 0.65)))
  g.scale(rx, ry, rz)
  return g
}

function roundedBox(w, h, d, r = 0.03, bevel = 0.02) {
  const shape = new THREE.Shape()
  const hw = w / 2 - bevel
  const hh = h / 2 - bevel
  const rr = Math.max(0.002, Math.min(r, hw, hh))
  shape.moveTo(-hw + rr, -hh)
  shape.lineTo(hw - rr, -hh)
  shape.quadraticCurveTo(hw, -hh, hw, -hh + rr)
  shape.lineTo(hw, hh - rr)
  shape.quadraticCurveTo(hw, hh, hw - rr, hh)
  shape.lineTo(-hw + rr, hh)
  shape.quadraticCurveTo(-hw, hh, -hw, hh - rr)
  shape.lineTo(-hw, -hh + rr)
  shape.quadraticCurveTo(-hw, -hh, -hw + rr, -hh)
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, d - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 6,
  })
  geo.center()
  return geo
}

function tubeFromPoints(points, radius = 0.01, tubular = 22) {
  const curve = new THREE.CatmullRomCurve3(points)
  return new THREE.TubeGeometry(curve, tubular, radius, 8, false)
}

function tag(mesh, name, part) {
  mesh.name = name
  mesh.userData.part = part
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

// ==================== 比例常量 ====================

const HEAD_Y = 2.28
const HEAD_RX = 0.6
const HEAD_RY = 0.575
const HEAD_RZ = 0.56
const BRIM_Y = 2.7
const SHOULDER_Y = 1.52
const WAIST_Y = 1.14
const HEM_Y = 0.78

// ==================== 头 ====================

function buildHead() {
  const head = new THREE.Group()
  head.name = 'head'
  head.userData.part = 'head'

  // 头颅：椭球 + 略宽的下半脸（婴儿肥），
  // 单靠一个球会显得像鸡蛋，脸颊必须比颅顶宽
  const skull = tag(new THREE.Mesh(ellipsoid(HEAD_RX, HEAD_RY, HEAD_RZ, 48), M.skin), 'skull', 'head')
  skull.position.y = HEAD_Y
  head.add(skull)

  const cheeks = tag(
    new THREE.Mesh(ellipsoid(HEAD_RX * 1.0, 0.33, HEAD_RZ * 0.96, 40), M.skin),
    'cheeks',
    'head'
  )
  cheeks.position.set(0, HEAD_Y - 0.3, 0.0)
  head.add(cheeks)

  // 耳朵：在头侧，纵向从眼线到鼻底
  for (const side of [-1, 1]) {
    const ear = tag(
      new THREE.Mesh(ellipsoid(0.06, 0.135, 0.095, 26), M.skin),
      side < 0 ? 'ear_L' : 'ear_R',
      'head'
    )
    ear.position.set(side * (HEAD_RX * 0.94), HEAD_Y - 0.05, 0.02)
    ear.rotation.z = side * 0.15
    head.add(ear)

    const inner = tag(
      new THREE.Mesh(ellipsoid(0.035, 0.085, 0.055, 20), M.earInner),
      side < 0 ? 'earInner_L' : 'earInner_R',
      'head'
    )
    inner.position.set(side * (HEAD_RX * 0.98), HEAD_Y - 0.05, 0.03)
    inner.rotation.z = side * 0.15
    head.add(inner)
  }

  head.add(buildFace())
  head.add(buildHair())
  head.add(buildHat())
  return head
}

function buildFace() {
  const face = new THREE.Group()
  face.name = 'face'
  face.userData.part = 'face'

  const eyeY = HEAD_Y - 0.015
  const eyeX = 0.25
  const eyeZ = 0.4

  for (const side of [-1, 1]) {
    const x = side * eyeX

    // 眼白：略扁，贴在面颊上；不追求"凸出来"
    const white = tag(
      new THREE.Mesh(ellipsoid(0.145, 0.15, 0.14, 30), M.eyeWhite),
      side < 0 ? 'eyeWhite_L' : 'eyeWhite_R',
      'eye'
    )
    white.position.set(x, eyeY, eyeZ)
    face.add(white)

    // 虹膜：棕，直径约为眼白的 2/3
    const iris = tag(
      new THREE.Mesh(ellipsoid(0.095, 0.095, 0.055, 26), M.iris),
      side < 0 ? 'iris_L' : 'iris_R',
      'eye'
    )
    iris.position.set(x, eyeY - 0.004, eyeZ + 0.095)
    face.add(iris)

    const pupil = tag(
      new THREE.Mesh(ellipsoid(0.048, 0.048, 0.03, 20), M.pupil),
      side < 0 ? 'pupil_L' : 'pupil_R',
      'eye'
    )
    pupil.position.set(x - 0.004, eyeY - 0.008, eyeZ + 0.122)
    face.add(pupil)

    // 高光：左上偏，参考图光源方向
    const glint = tag(
      new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 10), CATCHLIGHT_MAT),
      side < 0 ? 'catchlight_L' : 'catchlight_R',
      'eye'
    )
    glint.position.set(x - 0.032, eyeY + 0.042, eyeZ + 0.132)
    face.add(glint)

    // 上眼睑：一条很薄的深色弧，只压住眼球上缘，不能糊成黑眼眶
    const lid = tag(
      new THREE.Mesh(ellipsoid(0.142, 0.03, 0.02, 22), M.brow),
      side < 0 ? 'lid_L' : 'lid_R',
      'eye'
    )
    lid.position.set(x, eyeY + 0.135, eyeZ + 0.075)
    lid.rotation.z = side * -0.12
    face.add(lid)

    // 眉：短、上扬、细，别做成毛毛虫
    const browPts = [
      new THREE.Vector3(x - side * 0.085, eyeY + 0.205, eyeZ + 0.05),
      new THREE.Vector3(x + side * 0.005, eyeY + 0.245, eyeZ + 0.075),
      new THREE.Vector3(x + side * 0.09, eyeY + 0.2, eyeZ + 0.045),
    ]
    face.add(
      tag(new THREE.Mesh(tubeFromPoints(browPts, 0.017, 16), M.brow), side < 0 ? 'brow_L' : 'brow_R', 'face')
    )

    // 腮红：贴着颊部的薄片，低透明度
    const blush = tag(
      new THREE.Mesh(ellipsoid(0.085, 0.045, 0.015, 18), M.blush),
      side < 0 ? 'blush_L' : 'blush_R',
      'face'
    )
    blush.position.set(side * 0.32, HEAD_Y - 0.2, 0.485)
    blush.rotation.y = side * 0.35
    face.add(blush)
  }

  const nose = tag(new THREE.Mesh(new THREE.SphereGeometry(0.047, 20, 14), M.skinShade), 'nose', 'face')
  nose.position.set(0, HEAD_Y - 0.145, 0.55)
  nose.scale.set(1.1, 0.9, 0.85)
  face.add(nose)

  // 嘴：闭合微笑，弧度小一点才像小孩，不像咧嘴玩偶
  const mouthPts = [
    new THREE.Vector3(-0.085, HEAD_Y - 0.29, 0.495),
    new THREE.Vector3(-0.032, HEAD_Y - 0.31, 0.525),
    new THREE.Vector3(0.032, HEAD_Y - 0.31, 0.525),
    new THREE.Vector3(0.085, HEAD_Y - 0.29, 0.495),
  ]
  face.add(tag(new THREE.Mesh(tubeFromPoints(mouthPts, 0.012, 20), M.lip), 'mouth', 'face'))

  return face
}

function buildHair() {
  const hair = new THREE.Group()
  hair.name = 'hair'
  hair.userData.part = 'hair'

  // 发际线：帽檐下沿露出的一圈，做成比头略大的扁环，
  // 别用整只球壳——那样会把额头和眼睛全糊成黑色头盔
  const hairline = tag(
    new THREE.Mesh(new THREE.CylinderGeometry(0.575, 0.6, 0.14, 48, 1, true), M.hair),
    'hairline',
    'hair'
  )
  hairline.position.y = BRIM_Y - 0.055
  hair.add(hairline)

  // 后脑：后视图中头发在帽下是一整片圆弧
  const back = tag(new THREE.Mesh(ellipsoid(0.5, 0.2, 0.22, 28), M.hair), 'hairBack', 'hair')
  back.position.set(0, HEAD_Y - 0.15, -0.34)
  hair.add(back)

  // 鬓角
  for (const side of [-1, 1]) {
    const sideburn = tag(
      new THREE.Mesh(ellipsoid(0.055, 0.17, 0.1, 22), M.hair),
      side < 0 ? 'sideburn_L' : 'sideburn_R',
      'hair'
    )
    sideburn.position.set(side * 0.5, HEAD_Y - 0.02, 0.2)
    sideburn.rotation.z = side * 0.22
    hair.add(sideburn)
  }

  // 刘海：三片向右扫的碎发，只在额头露一小截
  const fringeData = [
    { x: -0.26, y: 0.2, z: 0.45, rx: 0.13, ry: 0.055, rz: 0.07, rz2: 0.34 },
    { x: -0.06, y: 0.235, z: 0.46, rx: 0.16, ry: 0.05, rz: 0.07, rz2: 0.16 },
    { x: 0.16, y: 0.215, z: 0.43, rx: 0.15, ry: 0.05, rz: 0.07, rz2: -0.14 },
  ]
  fringeData.forEach((f, i) => {
    const tuft = tag(new THREE.Mesh(ellipsoid(f.rx, f.ry, f.rz, 22), M.hair), `fringe_${i}`, 'hair')
    tuft.position.set(f.x, HEAD_Y + f.y, f.z)
    tuft.rotation.z = f.rz2
    hair.add(tuft)
  })

  return hair
}

function buildHat() {
  // 帽子整体挂在局部组里，帽檐前倾时冠和带子一起走，不会脱开
  const hat = new THREE.Group()
  hat.name = 'hat'
  hat.userData.part = 'hat'
  hat.position.y = BRIM_Y
  hat.rotation.x = 0.04

  // 帽檐：直径约 1.7 倍头宽（fedora 该有的比例），厚度收薄
  const brim = tag(new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.89, 0.028, 64, 1), M.felt), 'hatBrim', 'hat')
  brim.position.y = 0
  hat.add(brim)

  const brimEdge = tag(
    new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.02, 8, 64), M.felt),
    'hatBrimEdge',
    'hat'
  )
  brimEdge.rotation.x = Math.PI / 2
  brimEdge.position.y = 0.006
  hat.add(brimEdge)

  // 帽冠：圆角直筒 + 顶部收圆，冠高约 0.32；不再是半球锅盖
  const crownProfile = [
    [0.535, 0.0],
    [0.55, 0.025],
    [0.555, 0.06],
    [0.545, 0.14],
    [0.52, 0.22],
    [0.48, 0.27],
    [0.4, 0.305],
    [0.26, 0.322],
    [0.0, 0.33],
  ]
  const crown = tag(
    new THREE.Mesh(new THREE.LatheGeometry(crownProfile.map(([r, h]) => new THREE.Vector2(r, h)), 64), M.felt),
    'hatCrown',
    'hat'
  )
  hat.add(crown)

  // 帽带：一圈更深的缎带，压在冠底
  const band = tag(
    new THREE.Mesh(new THREE.CylinderGeometry(0.558, 0.558, 0.055, 64, 1, true), M.ribbon),
    'hatBand',
    'hat'
  )
  band.position.y = 0.062
  hat.add(band)

  // 冠顶中脊：一片贴合曲面的浅压痕，不做凸起的小球
  const ridge = tag(
    new THREE.Mesh(ellipsoid(0.055, 0.028, 0.24, 18), M.ribbon),
    'hatRidge',
    'hat'
  )
  ridge.position.set(0, 0.318, -0.02)
  hat.add(ridge)

  return hat
}

// ==================== 身体 ====================

function buildCoat() {
  const coat = new THREE.Group()
  coat.name = 'coat'
  coat.userData.part = 'coat'

  // 轮廓必须单调平滑：任何半径突变都会在 Lathe 上拉出一道裂口
  const profile = [
    [0.27, 1.63],
    [0.315, 1.565],
    [0.345, 1.5],
    [0.352, 1.42],
    [0.345, 1.33],
    [0.33, 1.24],
    [0.325, 1.16],
    [0.335, 1.08],
    [0.355, 0.98],
    [0.4, 0.88],
    [0.44, HEM_Y + 0.02],
    [0.445, HEM_Y],
    [0.4, HEM_Y - 0.005],
    [0.35, HEM_Y + 0.03],
  ]
  const body = tag(
    new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 56), M.coat),
    'coatBody',
    'coat'
  )
  coat.add(body)

  // 下摆封底：一个很薄的环，让下摆有"里子"
  const hemRing = tag(
    new THREE.Mesh(new THREE.RingGeometry(0.35, 0.45, 56), M.coatDeep),
    'coatHemRing',
    'coat'
  )
  hemRing.rotation.x = Math.PI / 2
  hemRing.position.y = HEM_Y + 0.001
  coat.add(hemRing)

  // 腰带
  const belt = tag(
    new THREE.Mesh(new THREE.CylinderGeometry(0.337, 0.337, 0.085, 56, 1, true), M.coatDark),
    'coatBelt',
    'coat'
  )
  belt.position.y = WAIST_Y
  coat.add(belt)

  const buckle = tag(new THREE.Mesh(roundedBox(0.095, 0.062, 0.028, 0.01, 0.006), M.coatDeep), 'beltBuckle', 'coat')
  buckle.position.set(0, WAIST_Y, 0.332)
  coat.add(buckle)

  // 双排扣：两列三颗
  let idx = 0
  for (const bx of [-0.125, 0.125]) {
    for (const by of [1.4, 1.28, 1.19]) {
      const r = 0.328
      const btn = tag(
        new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.018, 16), M.coatDeep),
        `coatButton_${idx++}`,
        'coat'
      )
      btn.position.set(bx, by, Math.sqrt(Math.max(0.01, r * r - bx * bx)) + 0.006)
      btn.rotation.x = Math.PI / 2
      coat.add(btn)
    }
  }

  // 肩章
  for (const side of [-1, 1]) {
    const strap = tag(
      new THREE.Mesh(roundedBox(0.185, 0.024, 0.09, 0.012, 0.006), M.coatDark),
      side < 0 ? 'epaulette_L' : 'epaulette_R',
      'coat'
    )
    strap.position.set(side * 0.255, SHOULDER_Y + 0.04, 0.0)
    strap.rotation.z = side * 0.2
    coat.add(strap)
  }

  // 口袋
  for (const side of [-1, 1]) {
    const pocket = tag(
      new THREE.Mesh(roundedBox(0.155, 0.12, 0.016, 0.012, 0.006), M.coatDark),
      side < 0 ? 'pocket_L' : 'pocket_R',
      'coat'
    )
    pocket.position.set(side * 0.235, 0.95, 0.33)
    pocket.rotation.z = side * 0.1
    pocket.rotation.x = -0.1
    coat.add(pocket)
  }

  // 立领 + 脖子
  const collar = tag(
    new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.295, 0.085, 40, 1, true), M.coatDark),
    'coatCollar',
    'coat'
  )
  collar.position.y = 1.6
  coat.add(collar)

  const neck = tag(new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.175, 0.13, 24), M.skin), 'neck', 'body')
  neck.position.y = 1.645
  coat.add(neck)

  coat.add(buildChest())
  return coat
}

function buildChest() {
  const chest = new THREE.Group()
  chest.name = 'chest'
  chest.userData.part = 'chest'

  // 白衬衫：小三角楔形，露在翻领之间
  const shirtShape = new THREE.Shape()
  shirtShape.moveTo(-0.105, 0.07)
  shirtShape.lineTo(0.105, 0.07)
  shirtShape.lineTo(0.06, -0.2)
  shirtShape.lineTo(-0.06, -0.2)
  const shirt = tag(
    new THREE.Mesh(
      new THREE.ExtrudeGeometry(shirtShape, {
        depth: 0.018,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.006,
        bevelSegments: 2,
      }),
      M.shirt
    ),
    'shirtV',
    'chest'
  )
  shirt.position.set(0, 1.46, 0.295)
  shirt.rotation.x = -0.05
  chest.add(shirt)

  // 翻领：两片向外张的角
  for (const side of [-1, 1]) {
    const lapel = tag(
      new THREE.Mesh(roundedBox(0.14, 0.245, 0.02, 0.016, 0.008), M.coatDark),
      side < 0 ? 'lapel_L' : 'lapel_R',
      'chest'
    )
    lapel.position.set(side * 0.135, 1.435, 0.3)
    lapel.rotation.z = side * -0.36
    lapel.rotation.y = side * 0.24
    chest.add(lapel)
  }

  // 领带：结 + 身
  const knot = tag(new THREE.Mesh(roundedBox(0.07, 0.055, 0.04, 0.014, 0.006), M.tie), 'tieKnot', 'chest')
  knot.position.set(0, 1.5, 0.31)
  chest.add(knot)

  const tieShape = new THREE.Shape()
  tieShape.moveTo(-0.032, 0.02)
  tieShape.lineTo(0.032, 0.02)
  tieShape.lineTo(0.045, -0.22)
  tieShape.lineTo(0, -0.29)
  tieShape.lineTo(-0.045, -0.22)
  const tie = tag(
    new THREE.Mesh(
      new THREE.ExtrudeGeometry(tieShape, {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.006,
        bevelSegments: 2,
      }),
      M.tie
    ),
    'tie',
    'chest'
  )
  tie.position.set(0, 1.44, 0.3)
  tie.rotation.x = -0.08
  chest.add(tie)

  return chest
}

function buildArms() {
  const arms = new THREE.Group()
  arms.name = 'arms'
  arms.userData.part = 'arms'

  for (const side of [-1, 1]) {
    const arm = new THREE.Group()
    arm.name = side < 0 ? 'arm_L' : 'arm_R'
    arm.position.set(side * 0.335, SHOULDER_Y - 0.03, 0.0)
    arm.rotation.z = side * 0.1

    const sleeve = tag(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.113, 0.34, 8, 20), M.coat),
      'sleeve',
      'arm'
    )
    sleeve.position.y = -0.24
    arm.add(sleeve)

    const cuff = tag(
      new THREE.Mesh(new THREE.CylinderGeometry(0.121, 0.121, 0.06, 24, 1, true), M.coatDark),
      'cuff',
      'arm'
    )
    cuff.position.y = -0.43
    arm.add(cuff)

    const hand = tag(new THREE.Mesh(ellipsoid(0.098, 0.115, 0.095, 24), M.skin), 'hand', 'hand')
    hand.position.y = -0.505
    arm.add(hand)

    arms.add(arm)
  }

  return arms
}

function buildLegs() {
  const legs = new THREE.Group()
  legs.name = 'legs'
  legs.userData.part = 'legs'

  for (const side of [-1, 1]) {
    const x = side * 0.15
    const leg = tag(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.132, 0.27, 8, 20), M.pants),
      side < 0 ? 'leg_L' : 'leg_R',
      'leg'
    )
    leg.position.set(x, 0.6, 0)
    legs.add(leg)

    const cuff = tag(
      new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.142, 0.062, 24, 1, true), M.pantsDark),
      side < 0 ? 'trouserCuff_L' : 'trouserCuff_R',
      'leg'
    )
    cuff.position.set(x, 0.435, 0)
    legs.add(cuff)
  }

  return legs
}

function buildShoes() {
  const shoes = new THREE.Group()
  shoes.name = 'shoes'
  shoes.userData.part = 'shoes'

  for (const side of [-1, 1]) {
    const shoe = new THREE.Group()
    shoe.name = side < 0 ? 'shoe_L' : 'shoe_R'
    shoe.position.set(side * 0.15, 0, 0.02)

    // 鞋底：薄，不要做成一坨白棉花糖
    const sole = tag(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.14, 6, 18), M.shoeWhite),
      'sole',
      'shoe'
    )
    sole.rotation.x = Math.PI / 2
    sole.scale.set(0.98, 0.3, 0.52)
    sole.position.set(0, 0.05, 0.045)
    shoe.add(sole)

    // 鞋帮：蓝帆布主体
    const upper = tag(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.118, 0.14, 6, 18), M.shoe),
      'upper',
      'shoe'
    )
    upper.rotation.x = Math.PI / 2
    upper.scale.set(0.94, 0.42, 0.56)
    upper.position.set(0, 0.115, 0.04)
    shoe.add(upper)

    // 白鞋头：只包前端一小块
    const toeCap = tag(new THREE.Mesh(ellipsoid(0.105, 0.058, 0.07, 22), M.shoeWhite), 'toeCap', 'shoe')
    toeCap.position.set(0, 0.1, 0.15)
    shoe.add(toeCap)

    // 鞋带
    for (let i = 0; i < 2; i++) {
      const lace = tag(
        new THREE.Mesh(roundedBox(0.115, 0.012, 0.022, 0.006, 0.003), M.shoeWhite),
        `lace_${i}`,
        'shoe'
      )
      lace.position.set(0, 0.175, 0.03 + i * 0.055)
      lace.rotation.x = -0.4
      shoe.add(lace)
    }

    // 鞋口
    const collar = tag(
      new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.118, 0.06, 24, 1, true), M.shoe),
      'shoeCollar',
      'shoe'
    )
    collar.position.set(0, 0.225, -0.005)
    shoe.add(collar)

    shoes.add(shoe)
  }

  return shoes
}

// ==================== 出口 ====================

/**
 * @param {{castShadow?: boolean}} [options]
 * @returns {THREE.Group}
 */
export function createDetectiveKidModel(options = {}) {
  const root = new THREE.Group()
  root.name = 'DetectiveKidModel'
  root.userData.spec = {
    style: 'chibi figurine',
    headUnits: 2.6,
    totalHeight: 3.35,
    forward: '+Z',
  }

  const body = new THREE.Group()
  body.name = 'body'

  body.add(buildCoat())
  body.add(buildArms())
  body.add(buildLegs())
  body.add(buildShoes())

  // 头挂 pivot 上，方便后续点头/转头
  const headPivot = new THREE.Group()
  headPivot.name = 'headPivot'
  headPivot.position.set(0, 1.72, 0)
  const head = buildHead()
  head.position.y = -1.72
  headPivot.add(head)
  body.add(headPivot)

  root.add(body)

  if (options.castShadow === false) {
    root.traverse((o) => {
      if (o.isMesh) o.castShadow = false
    })
  }

  root.userData.parts = {
    head: headPivot,
    face: head.getObjectByName('face'),
    hat: head.getObjectByName('hat'),
    coat: body.getObjectByName('coat'),
  }

  return root
}

export default createDetectiveKidModel
