/**
 * 神舟飞船 / 长征二号 F 运载火箭：程序化模型 + 可拆解分级 + 点火尾焰。
 *
 * 结构（自下而上，每段都是独立 Group，name 与 userData.part 供分离动画取用）：
 *   stage1（芯一级）→ stage2（芯二级）→ fairing（整流罩）→ escapeTower（逃逸塔）
 *   另有 4 台 boosters（助推器）挂在芯一级两侧。
 *
 * 比例参照参考照片：全箭高 / 芯级直径 ≈ 20，助推器高度 ≈ 一级的 0.85，
 * 逃逸塔细长（直径约芯级的 1/3），整流罩略粗于箭体。
 */
import * as THREE from 'three'

const C = {
  white: 0xe6e9ef,
  whiteShade: 0xd2d7de,
  red: 0xc1121f,
  blue: 0x1b3a6b,
  dark: 0x2a2e35,
  nozzle: 0x50555e,
  nozzleInner: 0x8d9098,
  pad: 0x4a4d54,
  padDark: 0x33363c,
}

const mat = (color, roughness = 0.5, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.05, ...extra })

const M = {
  white: mat(C.white, 0.55),
  whiteShade: mat(C.whiteShade, 0.62),
  red: mat(C.red, 0.45),
  blue: mat(C.blue, 0.5),
  dark: mat(C.dark, 0.55),
  nozzle: mat(C.nozzle, 0.6, { metalness: 0.35 }),
  nozzleInner: mat(C.nozzleInner, 0.4, { metalness: 0.6 }),
  pad: mat(C.pad, 0.85),
  padDark: mat(C.padDark, 0.9),
  grid: mat(0x6b7078, 0.4, { metalness: 0.5 }),
}

const mesh = (geo, m, name, part) => {
  const o = new THREE.Mesh(geo, m)
  o.name = name
  o.userData.part = part
  o.castShadow = true
  o.receiveShadow = true
  return o
}

const cyl = (rTop, rBottom, h, seg = 36) => new THREE.CylinderGeometry(rTop, rBottom, h, seg, 1, false)

/** 喷管：喇叭口，用 Lathe 做外翻曲线，比圆锥更像真的 */
function nozzleGeo(rThroat = 0.13, rExit = 0.26, h = 0.4) {
  const pts = []
  for (let i = 0; i <= 6; i++) {
    const t = i / 6
    const r = rThroat + (rExit - rThroat) * Math.pow(t, 0.62)
    pts.push(new THREE.Vector2(r, -t * h))
  }
  return new THREE.LatheGeometry(pts, 30)
}

// ==================== 各级 ====================

const R1 = 0.42 // 芯级半径
const STAGE1_BOTTOM = 1.0
const STAGE1_TOP = 4.95
const STAGE2_TOP = 7.5
const FAIRING_TOP = 10.0

/**
 * 箭体标识：竖向“中国航天”每字一块小平面，直接贴在箭体表面。
 * 弧形贴图在细圆柱上只有十几个像素、还容易被箭体深度遮住，改成平面后稳定可见。
 */
function buildBodyLabel() {
  const g = new THREE.Group()
  const chars = '中国航天'
  const R = R1 * 1.012
  const size = 0.19
  const stepY = 0.23
  const baseY = 3.05

  const charTex = (ch) => {
    const cv = document.createElement('canvas')
    cv.width = cv.height = 128
    const ctx = cv.getContext('2d')
    ctx.clearRect(0, 0, 128, 128)
    ctx.fillStyle = '#16325a'
    ctx.font = '600 96px "Microsoft YaHei", "PingFang SC", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(ch, 64, 68)
    const tex = new THREE.CanvasTexture(cv)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  }

  const geo = new THREE.PlaneGeometry(size, size)

  for (const theta of [Math.PI * 0.205, Math.PI * 1.205]) {
    chars.split('').forEach((ch, i) => {
      const m = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
          map: charTex(ch),
          transparent: true,
          roughness: 0.6,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      )
      m.name = 'bodyChar'
      m.userData.part = 'stage1'
      m.position.set(Math.sin(theta) * R, baseY - i * stepY, Math.cos(theta) * R)
      m.rotation.y = theta
      g.add(m)
    })
  }
  return g
}

function buildStage1() {
  const g = new THREE.Group()
  g.name = 'stage1'
  g.userData.part = 'stage1'

  const h = STAGE1_TOP - STAGE1_BOTTOM
  g.add(mesh(cyl(R1, R1, h, 40), M.white, 'stage1Body', 'stage1'))
  g.children[0].position.y = (STAGE1_BOTTOM + STAGE1_TOP) / 2

  // 尾段（深灰）+ 红色标识环：照片里箭体下部有一圈红
  const tail = mesh(cyl(R1 * 1.02, R1 * 1.02, 0.34, 40), M.whiteShade, 'stage1Tail', 'stage1')
  tail.position.y = STAGE1_BOTTOM + 0.2
  g.add(tail)

  const band = mesh(cyl(R1 * 1.035, R1 * 1.035, 0.11, 40), M.red, 'stage1Band', 'stage1')
  band.position.y = STAGE1_TOP - 0.55
  g.add(band)

  // 主发动机喷管
  const noz = mesh(nozzleGeo(0.12, 0.28, 0.42), M.nozzle, 'stage1Nozzle', 'stage1')
  noz.position.y = STAGE1_BOTTOM + 0.02
  g.add(noz)
  const nozInner = mesh(nozzleGeo(0.09, 0.24, 0.36), M.nozzleInner, 'stage1NozzleInner', 'stage1')
  nozInner.position.y = STAGE1_BOTTOM - 0.03
  g.add(nozInner)

  // 四片栅格翼：长征二号 F 一级尾部的识别特征
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i + Math.PI / 4
    const wing = mesh(new THREE.BoxGeometry(0.5, 0.42, 0.05), M.grid, `gridFin_${i}`, 'stage1')
    wing.position.set(Math.cos(a) * (R1 + 0.22), STAGE1_BOTTOM + 0.75, Math.sin(a) * (R1 + 0.22))
    wing.rotation.y = -a
    g.add(wing)
  }

  g.add(buildBodyLabel())

  return g
}

function buildStage2() {
  const g = new THREE.Group()
  g.name = 'stage2'
  g.userData.part = 'stage2'

  const h = STAGE2_TOP - STAGE1_TOP
  const body = mesh(cyl(R1, R1, h, 40), M.white, 'stage2Body', 'stage2')
  body.position.y = (STAGE1_TOP + STAGE2_TOP) / 2
  g.add(body)

  // 级间段：蜂窝状深灰环
  const inter = mesh(cyl(R1 * 1.01, R1 * 1.01, 0.3, 40), M.dark, 'interstage', 'stage2')
  inter.position.y = STAGE1_TOP + 0.16
  g.add(inter)

  // 蓝色标识条
  const band = mesh(cyl(R1 * 1.03, R1 * 1.03, 0.12, 40), M.blue, 'stage2Band', 'stage2')
  band.position.y = STAGE2_TOP - 1.1
  g.add(band)

  return g
}

function buildFairing() {
  const g = new THREE.Group()
  g.name = 'fairing'
  g.userData.part = 'fairing'

  const r = R1 * 1.16
  // 圆柱段 + 圆头段：整流罩不是纯锥，顶端是饱满的钝头
  const barrel = mesh(cyl(r, r, 1.78, 40), M.white, 'fairingBarrel', 'fairing')
  barrel.position.y = STAGE2_TOP + 0.89
  g.add(barrel)

  // 头段收得慢一点，末端才收圆：照片里整流罩是钝头不是子弹头
  const pts = []
  for (let i = 0; i <= 12; i++) {
    const t = i / 12
    const rr = r * (1 - 0.94 * Math.pow(t, 1.85))
    pts.push(new THREE.Vector2(Math.max(0.035, rr), STAGE2_TOP + 1.78 + t * 0.72))
  }
  const nose = mesh(new THREE.LatheGeometry(pts, 40), M.white, 'fairingNose', 'fairing')
  g.add(nose)

  // 罩体上的红色标识（照片里整流罩中部有红色块）
  const mark = mesh(cyl(r * 1.005, r * 1.005, 0.28, 40), M.red, 'fairingMark', 'fairing')
  mark.position.y = STAGE2_TOP + 0.55
  g.add(mark)

  // 分半接缝：两条竖向细条，暗示整流罩是两瓣
  for (const side of [-1, 1]) {
    const seam = mesh(new THREE.BoxGeometry(0.02, 2.2, 0.03), M.whiteShade, 'fairingSeam', 'fairing')
    seam.position.set(side * 0.02, STAGE2_TOP + 1.1, side * r * 0.98)
    g.add(seam)
  }

  return g
}

function buildEscapeTower() {
  const g = new THREE.Group()
  g.name = 'escapeTower'
  g.userData.part = 'escapeTower'

  // 逃逸塔：细杆 + 锥头 + 四片栅格，锥头最尖
  const stem = mesh(cyl(0.11, 0.15, 0.9, 20), M.white, 'towerStem', 'escapeTower')
  stem.position.y = FAIRING_TOP + 0.45
  g.add(stem)

  const cone = mesh(cyl(0.035, 0.13, 0.65, 20), M.white, 'towerCone', 'escapeTower')
  cone.position.y = FAIRING_TOP + 1.25
  g.add(cone)

  const tip = mesh(new THREE.ConeGeometry(0.035, 0.34, 14), M.dark, 'towerTip', 'escapeTower')
  tip.position.y = FAIRING_TOP + 1.72
  g.add(tip)

  // 栅格小翼
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i
    const fin = mesh(new THREE.BoxGeometry(0.22, 0.26, 0.02), M.grid, `towerFin_${i}`, 'escapeTower')
    fin.position.set(Math.cos(a) * 0.19, FAIRING_TOP + 0.5, Math.sin(a) * 0.19)
    fin.rotation.y = -a
    g.add(fin)
  }

  // 红色逃逸塔标识
  const ring = mesh(cyl(0.16, 0.16, 0.06, 20), M.red, 'towerRing', 'escapeTower')
  ring.position.y = FAIRING_TOP + 0.18
  g.add(ring)

  return g
}

const boosterFlames = []

function buildBoosters() {
  const g = new THREE.Group()
  g.name = 'boosters'
  g.userData.part = 'boosters'
  boosterFlames.length = 0

  const r = R1 * 0.62
  const bottom = STAGE1_BOTTOM + 0.1
  const top = STAGE1_TOP - 0.55
  const dist = R1 + r * 0.95

  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i + Math.PI / 4
    const cx = Math.cos(a) * dist
    const cz = Math.sin(a) * dist

    const b = new THREE.Group()
    b.name = `booster_${i}`
    b.userData.part = 'booster'
    b.userData.index = i
    b.position.set(cx, 0, cz)

    const body = mesh(cyl(r, r, top - bottom, 28), M.white, `boosterBody_${i}`, 'booster')
    body.position.y = (bottom + top) / 2
    b.add(body)

    // 头锥
    const head = mesh(new THREE.ConeGeometry(r, 0.38, 28), M.whiteShade, `boosterHead_${i}`, 'booster')
    head.position.y = top + 0.19
    b.add(head)

    // 红色环
    const band = mesh(cyl(r * 1.02, r * 1.02, 0.09, 28), M.red, `boosterBand_${i}`, 'booster')
    band.position.y = top - 0.55
    b.add(band)

    // 尾部斜切收口 + 喷管
    const tail = mesh(nozzleGeo(r * 0.42, r * 0.62, 0.34), M.nozzle, `boosterNozzle_${i}`, 'booster')
    tail.position.y = bottom
    b.add(tail)

    // 与芯级的连接梁
    const strut = mesh(new THREE.BoxGeometry(0.34, 0.1, 0.1), M.dark, `boosterStrut_${i}`, 'booster')
    strut.position.set(-cx * 0.45, STAGE1_BOTTOM + 1.4, -cz * 0.45)
    strut.rotation.y = -a
    b.add(strut)

    // 每台助推器自己的尾焰：点火时必须四台一起喷，不能只有芯级中间一束
    const bFlame = createFlame(0.5)
    bFlame.name = `boosterFlame_${i}`
    bFlame.position.set(0, bottom - 0.06, 0)
    b.add(bFlame)
    boosterFlames.push(bFlame)

    g.add(b)
  }

  return g
}

// ==================== 发射台 ====================

function buildPad() {
  const g = new THREE.Group()
  g.name = 'launchPad'

  // 圆形混凝土台面：中间留导流孔，火焰才能从台面里露出来，不然被台板整块挡住
  const deck = new THREE.Mesh(new THREE.RingGeometry(1.15, 5.6, 48), M.pad)
  deck.name = 'padDeck'
  deck.userData.part = 'pad'
  deck.rotation.x = -Math.PI / 2
  deck.position.y = 0
  deck.receiveShadow = true
  g.add(deck)

  const outerWall = mesh(new THREE.CylinderGeometry(5.6, 5.6, 0.7, 48, 1, true), M.pad, 'padOuterWall', 'pad')
  outerWall.position.y = -0.35
  g.add(outerWall)

  const wellWall = mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.7, 32, 1, true), M.padDark, 'padWell', 'pad')
  wellWall.position.y = -0.35
  wellWall.material.side = THREE.DoubleSide
  g.add(wellWall)

  const wellFloor = mesh(new THREE.CircleGeometry(1.15, 32), M.padDark, 'padWellFloor', 'pad')
  wellFloor.rotation.x = -Math.PI / 2
  wellFloor.position.y = -0.66
  g.add(wellFloor)

  const rimRing = mesh(new THREE.TorusGeometry(5.6, 0.12, 8, 48), M.padDark, 'padRim', 'pad')
  rimRing.rotation.x = Math.PI / 2
  rimRing.position.y = 0.0
  g.add(rimRing)

  // 导流槽改由台面中央的导流孔承担，不再单独铺一条板

  // 四个小支腿，别做成水泥墩
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i + Math.PI / 4
    const leg = mesh(new THREE.BoxGeometry(0.26, 1.1, 0.26), M.dark, `padLeg_${i}`, 'pad')
    leg.position.set(Math.cos(a) * 3.4, 0.5, Math.sin(a) * 3.4)
    g.add(leg)
  }

  // 塔架：放在箭体后侧（相机在 +x+z，塔架走 -x-z），做成能看出结构的桁架
  const towerG = new THREE.Group()
  towerG.position.set(-7.2, 0.35, -6.2)
  towerG.rotation.y = Math.PI / 5
  for (const sx of [-0.75, 0.75]) {
    for (const sz of [-0.6, 0.6]) {
      const post = mesh(new THREE.BoxGeometry(0.13, 6.2, 0.13), M.grid, 'towerPost', 'pad')
      post.position.set(sx, 3.1, sz)
      towerG.add(post)
    }
  }
  for (let level = 0; level < 4; level++) {
    for (const sz of [-0.6, 0.6]) {
      const beam = mesh(new THREE.BoxGeometry(1.6, 0.09, 0.09), M.grid, 'towerBeam', 'pad')
      beam.position.set(0, 0.75 + level * 1.5, sz)
      towerG.add(beam)
    }
    const diag = mesh(new THREE.BoxGeometry(0.8, 1.5, 0.07), M.grid, 'towerBrace', 'pad')
    diag.position.set(0.75, 0.75 + level * 1.5, 0)
    diag.rotation.x = (level % 2 ? 1 : -1) * 0.55
    towerG.add(diag)
  }
  g.add(towerG)

  return g
}

// ==================== 尾焰（GPU 粒子，无任何网格几何）====================

/**
 * 尾焰：用一层 Points 粒子云来喷，每颗粒子自己沿轴向往下跑、寿命循环，
 * 形状、湍流、色温、马赫环、明暗全部在着色器里算，没有任何锥体/长方体网格。
 * uv 不参与，粒子用 gl_PointCoord 画成软圆。
 * setPower(0~1) 控强弱，tick(t) 推时间。
 */
const plumeVertexShader = /* glsl */ `
  attribute float aSeed;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aRad;     // 0~1，落点在半径上的位置（已开方，面积均匀）
  attribute float aAng;     // 起始相位角
  attribute float aSize;

  uniform float uTime;
  uniform float uLength;
  uniform float uRadius;
  uniform float uPower;
  uniform float uPointScale;  // 蓝芯层用更细的粒子
  uniform float uTurb;        // 抖动幅度系数

  varying float vLife;      // 0 = 刚出喷口，1 = 烧完
  varying float vSeed;
  varying float vRad;       // 落点在半径上的位置，0 = 正中心

  void main() {
    // 寿命循环：每颗粒子按自己的速度从喷口跑到焰尾再重生（流速比之前快一档）
    float life = fract(uTime * 0.70 * aSpeed + aPhase);

    // 焰流长度缓慢伸缩：两路不同周期叠加，看起来就是尾巴在长长短短地切换
    float pulse = 1.0 + 0.055 * sin(uTime * 2.15 + 0.4) + 0.035 * sin(uTime * 4.30 + 1.7);
    float len = uLength * pulse;

    // 包络：喷口收着，中段鼓开，往下不再收成一根针，而是慢慢散成喇叭口
    float env = mix(0.42, 1.0, smoothstep(0.0, 0.26, life));
    env *= mix(1.0, 0.30, smoothstep(0.38, 1.0, life));
    env *= mix(1.0, 1.70, smoothstep(0.22, 1.0, life));

    // 激波菱形：节点处焰流鼓一圈，腰部收窄，轮廓本身就是一串菱形
    float seg = life * 6.0;
    float nodeK = pow(1.0 - abs(fract(seg) * 2.0 - 1.0), 3.0);
    nodeK *= smoothstep(0.02, 0.10, life) * (1.0 - smoothstep(0.45, 0.80, life));
    env *= 1.0 + 0.18 * nodeK;

    // 螺旋漂移，让焰流带一点卷
    float ang = aAng + life * 1.15 + sin(uTime * 1.6 + aSeed * 12.0) * 0.20;
    float r = aRad * uRadius * env;

    vec3 p;
    p.x = cos(ang) * r + sin(uTime * 7.0 + aSeed * 21.0) * (0.020 + 0.075 * life) * uTurb;
    p.z = sin(ang) * r + cos(uTime * 6.0 + aSeed * 17.0) * (0.020 + 0.075 * life) * uTurb;
    p.y = -life * len + sin(uTime * 13.0 + aSeed * 31.0) * 0.015 * (1.0 - life) * uTurb;

    vLife = life;
    vSeed = aSeed;
    vRad = aRad;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    // 粒子越到尾部越蓬，喷口处密而小
    float grow = 0.62 + 1.15 * life;
    gl_PointSize = (0.42 * aSize * grow) * uPointScale * (900.0 / -mv.z) * (0.35 + 0.65 * uPower);
    gl_Position = projectionMatrix * mv;
  }
`

const plumeFragmentShader = /* glsl */ `
  uniform float uPower;
  uniform float uCore;      // 1 = 蓝焰芯层，0 = 主焰
  varying float vLife;
  varying float vSeed;
  varying float vRad;

  void main() {
    // 高斯软圆：从中心到边缘连续衰减，不会出现硬边小圆片
    vec2 q = gl_PointCoord - 0.5;
    float d = length(q) * 2.0;
    float soft = exp(-d * d * 2.4) - 0.0907;
    if (soft <= 0.001) discard;

    // 焰芯白炽 → 钢蓝 → 火金 → 边缘淡紫金：整体不艳不脏，亮度靠加色叠
    vec3 whiteHot  = vec3(0.68, 0.83, 0.94);  // 焰芯近白炽（冷白，靠 bloom 提亮，不死白）
    vec3 steel     = vec3(0.26, 0.44, 0.68);  // 中段钢蓝
    vec3 fireGold  = vec3(0.96, 0.70, 0.34);  // 外圈火金
    vec3 violetGold = vec3(0.70, 0.62, 0.82); // 边缘淡紫金
    vec3 ember     = vec3(1.00, 0.74, 0.36);  // 尾部余烬的暖金

    // 径向四段过渡：轴心白炽 → 钢蓝 → 火金 → 边缘淡紫金
    float rNorm = clamp(vRad, 0.0, 1.0);

    // 轴向：喷口附近最热
    float heat = 1.0 - smoothstep(0.0, 0.72, vLife);

    vec3 col = mix(fireGold, violetGold, smoothstep(0.70, 1.0, rNorm));
    col = mix(steel, col, smoothstep(0.30, 0.70, rNorm));
    col = mix(whiteHot, col, smoothstep(0.10, 0.34, rNorm));
    // 喷口段再往里压白一点，但别压满，否则加色叠起来整根焰都变死白
    col = mix(col, whiteHot, (1.0 - smoothstep(0.06, 0.40, rNorm)) * heat * 0.62);
    // 焰尾转暖：尾部拉更长的一段金色
    col = mix(col, ember, smoothstep(0.55, 0.95, vLife) * 1.00);

    if (uCore > 0.5) {
      // 蓝芯层：整层冷青白，中心最实
      col = mix(vec3(0.42, 0.76, 0.98), whiteHot, pow(heat, 1.5));
      col = mix(col, ember, smoothstep(0.62, 0.96, vLife) * 0.85);
    }

    // 马赫环 / 激波菱形串：粒子层只做一点微弱呼应，真菱形由 shockCore 那层画
    float seg = vLife * 6.0;
    float nodeK = pow(1.0 - abs(fract(seg) * 2.0 - 1.0), 5.0);
    float diamondR = 1.0 - smoothstep(0.08, 0.30, rNorm);
    float shock = nodeK * diamondR * (1.0 - smoothstep(0.45, 0.78, vLife));
    shock *= smoothstep(0.02, 0.08, vLife);
    col += vec3(0.72, 0.96, 1.00) * shock * 0.10;

    // 首尾淡出：喷口不硬切、焰尾不突然断
    float fade = smoothstep(0.0, 0.10, vLife) * (1.0 - smoothstep(0.75, 1.0, vLife));
    float a = soft * fade * (0.0138 + 0.0118 * vSeed) * uPower;
    // 激波节点更实、腰更透，整体保持高通透
    a *= 1.0 + shock * 2.0;

    if (uCore > 0.5) {
      // 蓝芯层粒子密，alpha 压得很低，否则叠成一根死白灯管
      a *= 0.70;
    } else {
      a *= 0.30 + 0.70 * smoothstep(0.10, 0.52, vRad);
    }

    gl_FragColor = vec4(col, a);
  }
`

// 火星/渣子：比焰流跑得快、甩得开，一颗颗往下掉，用来做"亮亮的渣子"感
const sparkVertexShader = /* glsl */ `
  attribute float aSeed;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aRad;
  attribute float aAng;
  attribute float aSize;

  uniform float uTime;
  uniform float uLength;
  uniform float uRadius;
  uniform float uPower;

  varying float vLife;
  varying float vSeed;

  void main() {
    // 渣子掉得比焰流快得多，冲到尾部就烧没了
    float life = fract(uTime * 1.55 * aSpeed + aPhase);

    // 和主焰同步的伸长脉动，尾巴长短切换时渣子也跟着甩远甩近
    float pulse = 1.0 + 0.055 * sin(uTime * 2.15 + 0.4) + 0.035 * sin(uTime * 4.30 + 1.7);
    float len = uLength * pulse;

    // 越往下甩得越开，像被气流吹散的碎渣
    float ang = aAng + life * 2.2;
    float r = aRad * uRadius * (0.5 + 1.9 * life);
    vec3 p;
    p.x = cos(ang) * r + sin(uTime * 9.0 + aSeed * 33.0) * 0.09 * life;
    p.z = sin(ang) * r + cos(uTime * 8.0 + aSeed * 27.0) * 0.09 * life;
    p.y = -life * len * 1.15 + sin(uTime * 11.0 + aSeed * 19.0) * 0.05 * life;

    vLife = life;
    vSeed = aSeed;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float grow = 1.0 - 0.55 * life;
    gl_PointSize = (0.085 * aSize * grow) * (900.0 / -mv.z) * (0.35 + 0.65 * uPower);
    gl_Position = projectionMatrix * mv;
  }
`

const sparkFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uPower;
  varying float vLife;
  varying float vSeed;

  void main() {
    vec2 q = gl_PointCoord - 0.5;
    float d = length(q) * 2.0;
    if (d > 1.0) discard;
    float soft = 1.0 - smoothstep(0.25, 1.0, d);

    // 渣子只在焰尾出现：前段不冒渣，落到尾部才一颗颗炸出来
    vec3 c = mix(vec3(0.94, 0.86, 0.62), vec3(0.98, 0.66, 0.30), smoothstep(0.65, 1.0, vLife));
    // 随机闪烁，避免每颗都稳定发光像贴图
    float flick = 0.72 + 0.28 * sin(uTime * 26.0 + vSeed * 61.0);

    float fade = smoothstep(0.52, 0.72, vLife) * (1.0 - smoothstep(0.90, 0.98, vLife));
    float a = soft * fade * flick * 0.62 * uPower;

    gl_FragColor = vec4(c, a);
  }
`

// 焰尾白烟：只在最尾部飘一小股，压得很淡，用来给尾焰一个"落点"，不是烟柱
const tailSmokeVertexShader = /* glsl */ `
  attribute float aSeed;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aRad;
  attribute float aAng;
  attribute float aSize;

  uniform float uTime;
  uniform float uLength;
  uniform float uRadius;
  uniform float uPower;

  varying float vLife;
  varying float vSeed;

  void main() {
    float life = fract(uTime * 0.42 * aSpeed + aPhase);

    // 只在焰尾下方飘：从 0.90 倍焰长往下，慢慢被甩长一点
    float r = aRad * uRadius * (0.16 + 0.70 * life);
    float ang = aAng + life * 0.5;
    vec3 p;
    p.x = cos(ang) * r + sin(uTime * 1.6 + aSeed * 21.0) * 0.05 * life;
    p.z = sin(ang) * r + cos(uTime * 1.4 + aSeed * 17.0) * 0.05 * life;
    p.y = -uLength * (0.96 + 0.28 * life);

    vLife = life;
    vSeed = aSeed;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float grow = 0.75 + 1.05 * life;
    gl_PointSize = (0.50 * aSize * grow) * (900.0 / -mv.z) * (0.35 + 0.65 * uPower);
    gl_Position = projectionMatrix * mv;
  }
`

const tailSmokeFragmentShader = /* glsl */ `
  uniform float uPower;
  varying float vLife;
  varying float vSeed;

  void main() {
    vec2 q = gl_PointCoord - 0.5;
    float d = length(q) * 2.0;
    float soft = 1.0 - smoothstep(0.10, 1.0, d);
    if (soft <= 0.002) discard;

    // 极淡的冷白烟，低饱和，不抢主焰
    vec3 c = vec3(0.86, 0.90, 0.95);
    float fade = smoothstep(0.0, 0.22, vLife) * (1.0 - smoothstep(0.70, 1.0, vLife));
    float a = soft * fade * 0.055 * uPower;

    gl_FragColor = vec4(c, a);
  }
`

/**
 * 尾焰白光层：只在最尾部的一小股淡白烟，数量少、透明度低。
 */
function buildTailSmoke({ count = 70, length = 4.6, radius = 0.50 } = {}) {
  const pos = new Float32Array(count * 3)
  const seed = new Float32Array(count)
  const phase = new Float32Array(count)
  const speed = new Float32Array(count)
  const rad = new Float32Array(count)
  const ang = new Float32Array(count)
  const size = new Float32Array(count)

  for (let i = 0; i < count; i++) {
    seed[i] = Math.random()
    phase[i] = Math.random()
    speed[i] = 0.7 + Math.random() * 0.6
    rad[i] = Math.pow(Math.random(), 0.8)
    ang[i] = Math.random() * Math.PI * 2
    size[i] = 0.8 + Math.random() * 0.7
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1))
  geo.setAttribute('aRad', new THREE.BufferAttribute(rad, 1))
  geo.setAttribute('aAng', new THREE.BufferAttribute(ang, 1))
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPower: { value: 0 },
      uLength: { value: length },
      uRadius: { value: radius },
    },
    vertexShader: tailSmokeVertexShader,
    fragmentShader: tailSmokeFragmentShader,
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    depthTest: true,
  })

  const points = new THREE.Points(geo, mat)
  points.name = 'exhaustTailSmoke'
  points.frustumCulled = false
  points.renderOrder = 9

  return { points, mat }
}

/**
 * 单层粒子羽流。主焰和蓝焰芯各建一层，参数不同，共用同一套着色器。
 */function buildPlumeLayer({ count, length, radius, pointScale = 1, turb = 1, core = 0, spark = false }) {
  const pos = new Float32Array(count * 3) // 真正位置在顶点着色器里算，这里只占位
  const seed = new Float32Array(count)
  const phase = new Float32Array(count)
  const speed = new Float32Array(count)
  const rad = new Float32Array(count)
  const ang = new Float32Array(count)
  const size = new Float32Array(count)

  for (let i = 0; i < count; i++) {
    seed[i] = Math.random()
    phase[i] = Math.random()
    speed[i] = 0.7 + Math.random() * 0.6
    rad[i] = Math.pow(Math.random(), 0.72)
    ang[i] = Math.random() * Math.PI * 2
    size[i] = 0.75 + Math.random() * 0.6
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1))
  geo.setAttribute('aRad', new THREE.BufferAttribute(rad, 1))
  geo.setAttribute('aAng', new THREE.BufferAttribute(ang, 1))
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPower: { value: 0 },
      uLength: { value: length },
      uRadius: { value: radius },
      uPointScale: { value: pointScale },
      uTurb: { value: turb },
      uCore: { value: core },
    },
    vertexShader: spark ? sparkVertexShader : plumeVertexShader,
    fragmentShader: spark ? sparkFragmentShader : plumeFragmentShader,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
  })

  const points = new THREE.Points(geo, mat)
  points.name = spark ? 'exhaustSparks' : core > 0.5 ? 'exhaustPlumeCore' : 'exhaustPlume'
  points.frustumCulled = false
  points.renderOrder = spark ? 12 : core > 0.5 ? 11 : 10

  return { points, mat }
}

/**
 * 激波菱形环：两片正交的加色薄片，沿着喷口轴线画一串"激波菱形"。
 * 粒子云做不出硬边菱形，这一层专门负责"看得见的马赫环"。
 */
function createShockCore(len = 3.6) {
  // 一张竖菱形贴图：6 节菱形竖着串在轴线上，节点白炽、外缘紫蓝、外侧透
  const W = 256
  const H = 1024
  const BANDS = 6
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')
  ctx.clearRect(0, 0, W, H)

  for (let i = 0; i < BANDS; i++) {
    const cy = (i + 0.5) * (H / BANDS)
    const hh = (H / BANDS) * 0.50
    const hw = W * 0.10   // 细长的"线菱形"，不是正菱形
    // 越往下越淡，最后几节自然收掉，不要单独挂一颗在焰尾外
    const k = 1 - 0.58 * (i / (BANDS - 1))

    // 横向渐变：中心白炽最实，往外先压紫蓝再透掉，边界带一点模糊
    const g = ctx.createLinearGradient(W / 2 - hw, 0, W / 2 + hw, 0)
    g.addColorStop(0.0, 'rgba(66,72,190,0)')
    g.addColorStop(0.20, `rgba(78,86,205,${0.30 * k})`)
    g.addColorStop(0.40, `rgba(150,190,240,${0.55 * k})`)
    g.addColorStop(0.5, `rgba(244,252,255,${0.95 * k})`)
    g.addColorStop(0.60, `rgba(150,190,240,${0.55 * k})`)
    g.addColorStop(0.80, `rgba(78,86,205,${0.30 * k})`)
    g.addColorStop(1.0, 'rgba(66,72,190,0)')

    ctx.save()
    if (ctx.filter !== undefined) ctx.filter = 'blur(2px)'
    ctx.beginPath()
    ctx.moveTo(W / 2, cy - hh)
    ctx.lineTo(W / 2 + hw, cy)
    ctx.lineTo(W / 2, cy + hh)
    ctx.lineTo(W / 2 - hw, cy)
    ctx.closePath()
    ctx.fillStyle = g
    ctx.fill()
    if (ctx.filter !== undefined) ctx.filter = 'none'
    // 芯里再点一小块柔光，撑出科幻的高亮感
    const glow = ctx.createRadialGradient(W / 2, cy, 0, W / 2, cy, hw * 2.2)
    glow.addColorStop(0, `rgba(248,253,255,${0.42 * k})`)
    glow.addColorStop(1, 'rgba(248,253,255,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, W, H)
    ctx.restore()
  }

  const tex = new THREE.CanvasTexture(cv)
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true

  const geo = new THREE.PlaneGeometry(1.05, len, 1, 1)
  geo.translate(0, -len / 2, 0)

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    toneMapped: false,
  })

  const g = new THREE.Group()
  g.name = 'shockCore'

  const p1 = new THREE.Mesh(geo, mat)
  p1.renderOrder = 13
  p1.frustumCulled = false
  const p2 = p1.clone()
  p2.rotation.y = Math.PI / 2
  g.add(p1)
  g.add(p2)

  return { group: g, mat }
}

/**
 * 尾焰。scale 用来给助推器做小号版本。
 */
export function createFlame(scale = 1) {
  const g = new THREE.Group()
  g.name = 'flame'
  g.scale.setScalar(scale)

  // 主焰：暖色羽流，出喷口后往外散，越往下越蓬
  const warm = buildPlumeLayer({
    count: 1600,
    length: 4.6,
    radius: 0.42,
    pointScale: 1.1,
    turb: 1.0,
    core: 0,
  })

  // 蓝焰芯：细一圈、稍短，压在焰流正中
  const core = buildPlumeLayer({
    count: 1300,
    length: 3.9,
    radius: 0.20,
    pointScale: 0.9,
    turb: 0.5,
    core: 1,
  })

  // 火星渣子：数量稀疏、跑得快、颗颗往下掉
  const sparks = buildPlumeLayer({
    count: 200,
    length: 4.3,
    radius: 0.30,
    turb: 1.0,
    spark: true,
  })

  // 焰尾最下方一小股淡白烟
  const tailSmoke = buildTailSmoke({ count: 90, length: 4.6, radius: 0.42 })

  g.add(warm.points)
  g.add(core.points)
  g.add(sparks.points)
  g.add(tailSmoke.points)

  const shock = createShockCore(3.2)
  g.add(shock.group)

  const mats = [warm.mat, core.mat, sparks.mat, tailSmoke.mat, shock.mat]
  g.userData.materials = mats
  g.userData.setPower = (p) => {
    mats.forEach((m) => {
      if (m.uniforms && m.uniforms.uPower) m.uniforms.uPower.value = p
      else m.opacity = p * 0.78
    })
    g.visible = p > 0.01
  }
  g.userData.tick = (t) => {
    mats.forEach((m) => {
      if (m.uniforms && m.uniforms.uTime) m.uniforms.uTime.value = t
    })
  }
  g.userData.setPower(0)

  return g
}


// ==================== 烟：起飞浓烟（台面积烟 + 拖尾烟柱） ====================

/**
 * 拖尾烟柱：粒子在世界空间里留下，火箭爬升后形成一条长烟柱。
 * 每帧从箭尾位置发射若干粒子，粒子自己老化、膨胀、缓慢上浮。
 */
export function createSmokeTrail() {
  const COUNT = 900
  const MAX_LIFE = 3.4
  const pos = new Float32Array(COUNT * 3)
  const vel = new Float32Array(COUNT * 3)
  const life = new Float32Array(COUNT) // 剩余寿命（秒），<=0 表示未激活
  const ageAttr = new Float32Array(COUNT)
  for (let i = 0; i < COUNT; i++) {
    pos[i * 3 + 1] = -999
    ageAttr[i] = 2
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aAge', new THREE.BufferAttribute(ageAttr, 1))

  const mat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aAge;
      varying float vA;
      varying float vAge;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float grow = 0.4 + aAge * 0.9;
        gl_PointSize = (13.0 * grow) * (260.0 / -mv.z);
        vAge = aAge;
        vA = (1.0 - smoothstep(0.0, 1.0, aAge)) * 0.2;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vA;
      varying float vAge;
      uniform float uOpacity;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float soft = smoothstep(0.5, 0.12, d);
        // 新烟偏白，老烟偏灰
        vec3 c = mix(vec3(0.98, 0.96, 0.93), vec3(0.72, 0.74, 0.78), vAge);
        gl_FragColor = vec4(c, soft * vA * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  })

  const points = new THREE.Points(geo, mat)
  points.frustumCulled = false
  points.name = 'smokeTrail'

  let cursor = 0
  const api = {
    object: points,
    /** 在箭尾位置喷一撮烟 */
    emit(origin, count = 8, spread = 0.42) {
      for (let k = 0; k < count; k++) {
        const i = cursor % COUNT
        cursor++
        const a = Math.random() * Math.PI * 2
        const r = Math.random() * spread
        pos[i * 3] = origin.x + Math.cos(a) * r
        pos[i * 3 + 1] = origin.y + (Math.random() - 0.3) * 0.5
        pos[i * 3 + 2] = origin.z + Math.sin(a) * r
        vel[i * 3] = Math.cos(a) * (0.3 + Math.random() * 0.8)
        vel[i * 3 + 1] = 0.2 + Math.random() * 0.5
        vel[i * 3 + 2] = Math.sin(a) * (0.3 + Math.random() * 0.8)
        life[i] = MAX_LIFE * (0.6 + Math.random() * 0.5)
        ageAttr[i] = 0
      }
      geo.getAttribute('aAge').needsUpdate = true
    },
    update(dt) {
      const damp = Math.exp(-dt * 0.9)
      for (let i = 0; i < COUNT; i++) {
        if (life[i] <= 0) continue
        life[i] -= dt
        if (life[i] <= 0) {
          ageAttr[i] = 2
          pos[i * 3 + 1] = -999
          continue
        }
        pos[i * 3] += vel[i * 3] * dt
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt
        pos[i * 3 + 2] += vel[i * 3 + 2] * dt
        vel[i * 3] *= damp
        vel[i * 3 + 2] *= damp
        vel[i * 3 + 1] += 0.25 * dt
        ageAttr[i] = 1 - life[i] / MAX_LIFE
      }
      geo.getAttribute('position').needsUpdate = true
      geo.getAttribute('aAge').needsUpdate = true
    },
    reset() {
      for (let i = 0; i < COUNT; i++) {
        life[i] = 0
        ageAttr[i] = 2
        pos[i * 3 + 1] = -999
      }
      geo.getAttribute('position').needsUpdate = true
      geo.getAttribute('aAge').needsUpdate = true
    },
  }
  return api
}

/**
 * 台面积烟：发射台周围贴地滚开的一层浓烟，点火后慢慢膨胀变淡。
 */
export function createGroundSmoke() {
  const COUNT = 320
  const pos = new Float32Array(COUNT * 3)
  const seed = new Float32Array(COUNT)
  for (let i = 0; i < COUNT; i++) {
    const a = Math.random() * Math.PI * 2
    const r = 1.6 + Math.random() * 6.4
    pos[i * 3] = Math.cos(a) * r
    pos[i * 3 + 1] = 0.1 + Math.random() * 0.7
    pos[i * 3 + 2] = Math.sin(a) * r
    seed[i] = Math.random()
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))

  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSpread: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uSpread;
      varying float vA;
      void main() {
        vec3 p = position;
        p.xz *= 1.0 + uSpread * 0.9;
        p.y += sin(uTime * 0.7 + aSeed * 6.28) * 0.22 + uSpread * 0.5;
        vA = uAlpha;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (24.0 + 32.0 * aSeed) * (280.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vA;
      uniform float uAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float soft = smoothstep(0.5, 0.1, d);
        gl_FragColor = vec4(0.93, 0.92, 0.90, soft * vA);
      }
    `,
    transparent: true,
    depthWrite: false,
  })

  const points = new THREE.Points(geo, mat)
  points.frustumCulled = false
  points.name = 'groundSmoke'

  const api = {
    object: points,
    set({ alpha, spread, time }) {
      if (alpha !== undefined) mat.uniforms.uAlpha.value = alpha
      if (spread !== undefined) mat.uniforms.uSpread.value = spread
      if (time !== undefined) mat.uniforms.uTime.value = time
    },
  }
  return api
}

// ==================== 出口 ====================

export function createRocketModel() {
  const root = new THREE.Group()
  root.name = 'ShenzhouRocket'
  root.userData.totalHeight = 11.8

  root.add(buildStage1())
  root.add(buildStage2())
  root.add(buildFairing())
  root.add(buildEscapeTower())
  root.add(buildBoosters())

  const flame = createFlame()
  flame.position.y = STAGE1_BOTTOM + 0.05
  root.add(flame)

  root.userData.flame = flame
  root.userData.boosterFlames = boosterFlames.slice()
  root.userData.parts = {
    stage1: root.getObjectByName('stage1'),
    stage2: root.getObjectByName('stage2'),
    fairing: root.getObjectByName('fairing'),
    escapeTower: root.getObjectByName('escapeTower'),
    boosters: root.getObjectByName('boosters'),
  }
  root.userData.nozzleY = {
    stage1: STAGE1_BOTTOM,
    stage2: STAGE1_TOP,
  }

  return root
}

export { buildPad }
export default createRocketModel
