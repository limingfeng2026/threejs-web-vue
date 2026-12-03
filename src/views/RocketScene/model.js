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
  white: 0xf0ede6,
  whiteShade: 0xd8d4ca,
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
  // 箭体白漆：暖白本色（去掉原来的冷蓝偏色）+ 清漆层，白漆有"漆膜"而不是塑料皮
  white: new THREE.MeshPhysicalMaterial({
    color: C.white,
    roughness: 0.38,
    metalness: 0.02,
    clearcoat: 0.35,
    clearcoatRoughness: 0.28,
  }),
  whiteShade: mat(C.whiteShade, 0.55),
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
// 尺寸按长征二号 F 真实比例折算：全箭 62 m ≈ 11.8 单位，芯级直径 3.35 m、助推器 2.25 m。
const R1 = 0.32 // 芯级半径
const BASE_Y = 0.36 // 一级壳体底面（下面留发动机喷管的空间）
const STAGE1_TOP = 5.05
const INTER_TOP = 5.42 // 级间段顶 = 二级底
const STAGE2_TOP = 8.1
const FAIRING_TOP = 10.5
const TOWER_TOP = 11.8
const R_B = R1 * 0.67 // 助推器半径

// —— 贴花（文字 / 国旗 / 网格）全部走 CanvasTexture，不额外加载资源 ——
function makeTex(w, h, draw) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const ctx = cv.getContext('2d')
  draw(ctx, w, h)
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

const decalMat = (tex) =>
  new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    roughness: 0.55,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  })

// 竖排文字贴图缓存：同一个词、同一套字号只做一张 canvas
const colCache = new Map()
// canvas 每 1 个场景单位对应多少像素：字边缘够锐，又不至于几张图撑爆显存
const CHAR_PX = 2400

/** 整列竖排文字画进一张 canvas（透明底）。
 *  以前是一个字一块小平面，靠近看就是一堆悬在筒面上的方片；现在整列一张图，
 *  字距、字重、抗锯齿都是画上去的，再交给 wrapDecal 贴着筒体弯过去 */
function columnMat(chars, opt) {
  const { size = 0.3, gap = 0.135, color = '#16325a', weight = 800 } = opt
  const key = `${chars.join('')}|${size}|${gap}|${color}|${weight}`
  let m = colCache.get(key)
  if (m) return m
  const colW = size
  const colH = gap * chars.length
  const cw = Math.max(64, Math.round(colW * CHAR_PX))
  const ch = Math.max(64, Math.round(colH * CHAR_PX))
  const cell = ch / chars.length
  m = decalMat(
    makeTex(cw, ch, (ctx) => {
      ctx.clearRect(0, 0, cw, ch)
      ctx.fillStyle = color
      // 字宽取格子宽、格高里较小的那个，gap 比 size 窄时也不会把字压变形
      const fs = Math.round(Math.min(cw, cell) * 0.88)
      ctx.font = `${weight} ${fs}px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      chars.forEach((ch, i) => ctx.fillText(ch, cw / 2, cell * (i + 0.5)))
    }),
  )
  m.userData = { w: colW, h: colH }
  colCache.set(key, m)
  return m
}

/** 把一张贴花贴到筒体上：用一小段圆柱面而不是平面切过去，
 *  半径只多让 4 mm —— 既不穿模，也不是一片浮在半空的贴纸 */
function wrapDecal(g, mat, opt) {
  const { r, yTop, theta, w, h, part, seg = 24 } = opt
  const rr = r + 0.004
  const thetaLen = Math.min(Math.PI * 1.4, w / rr)
  const geo = new THREE.CylinderGeometry(rr, rr, h, seg, 1, true, theta - thetaLen / 2, thetaLen)
  const m = new THREE.Mesh(geo, mat)
  m.position.y = yTop - h / 2
  m.userData.part = part
  g.add(m)
  return m
}

/** 竖排文字：沿箭体贴一圈（默认两面） */
function stackChars(g, text, opt) {
  const { r, yTop, size = 0.3, gap = 0.135, color = '#16325a', part = 'stage1' } = opt
  const thetas = opt.thetas || [Math.PI * 0.2, Math.PI * 1.2]
  const chars = [...text]
  const mat = columnMat(chars, { size, gap, color })
  const h = gap * chars.length
  thetas.forEach((theta) => wrapDecal(g, mat, { r, yTop, theta, w: size, h, part }))
}

/** 国旗：红底 + 五颗黄星，画在 canvas 上（同一张材质全箭共用） */
let flagMatCache = null
function flagMat() {
  if (flagMatCache) return flagMatCache
  flagMatCache = decalMat(
    makeTex(384, 256, (ctx, w, h) => {
      ctx.fillStyle = '#c1121f'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#ffd400'
      const star = (cx, cy, rr, rot = 0) => {
        ctx.beginPath()
        for (let k = 0; k < 10; k++) {
          const ang = rot + (Math.PI / 5) * k
          const rad = k % 2 === 0 ? rr : rr * 0.42
          const x = cx + Math.sin(ang) * rad
          const y = cy - Math.cos(ang) * rad
          k === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
        }
        ctx.closePath()
        ctx.fill()
      }
      // 按真实五星红旗的比例排：大星居中偏左上，四颗小星围着它成弧形
      const s = w / 30
      star(5 * s, 5 * s, 3 * s)
      ;[[10, 2], [14, 5], [14, 9], [10, 12]].forEach(([x, y]) => star(x * s, y * s, 1 * s, -0.35))
    }),
  )
  return flagMatCache
}

/** 国旗贴片：同样走 wrapDecal，贴在筒体/舱体侧面不会浮起来 */
function placeFlag(g, opt) {
  const { r, y, theta, w = 0.2, h = 0.13, part } = opt
  return wrapDecal(g, flagMat(), { r, yTop: y + h / 2, theta, w, h, part })
}

/** 级间段的竖条栅格：一张循环纹理贴着圆柱走，比堆几十根细条省事 */
function hatchMat() {
  const tex = makeTex(64, 64, (ctx) => {
    ctx.fillStyle = '#8d939c'
    ctx.fillRect(0, 0, 64, 64)
    ctx.fillStyle = '#5b6169'
    for (let i = 0; i < 8; i++) ctx.fillRect(i * 8 + 2, 0, 4, 64)
  })
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(40, 1)
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.35 })
}

function buildStage1() {
  const g = new THREE.Group()
  g.name = 'stage1'
  g.userData.part = 'stage1'

  const h = STAGE1_TOP - BASE_Y
  const body = mesh(cyl(R1, R1, h, 48), M.white, 'stage1Body', 'stage1')
  body.position.y = (BASE_Y + STAGE1_TOP) / 2
  g.add(body)

  // 尾段裙：比箭体略粗一圈的深色带
  const tail = mesh(cyl(R1 * 1.03, R1 * 1.03, 0.32, 48), M.dark, 'stage1Tail', 'stage1')
  tail.position.y = BASE_Y + 0.16
  g.add(tail)

  // 一级上部的红色细环（参考图里这一段有明显的红色标识）
  for (const y of [STAGE1_TOP - 0.36, STAGE1_TOP - 0.12]) {
    const band = mesh(cyl(R1 * 1.015, R1 * 1.015, 0.045, 48), M.red, 'stage1Band', 'stage1')
    band.position.y = y
    g.add(band)
  }

  // 四台 YF-20B：每台一束喇叭喷管，绕轴 45° 错开 + 中心一台
  const nozGeo = nozzleGeo(0.058, 0.125, 0.30)
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i
    const nz = mesh(nozGeo, M.nozzle, `stage1Nozzle_${i}`, 'stage1')
    nz.position.set(Math.cos(a) * R1 * 0.56, BASE_Y, Math.sin(a) * R1 * 0.56)
    g.add(nz)
    const inner = mesh(nozzleGeo(0.042, 0.095, 0.26), M.nozzleInner, `stage1NozzleIn_${i}`, 'stage1')
    inner.position.set(Math.cos(a) * R1 * 0.56, BASE_Y - 0.02, Math.sin(a) * R1 * 0.56)
    g.add(inner)
  }
  const center = mesh(nozzleGeo(0.055, 0.12, 0.28), M.nozzle, 'stage1NozzleC', 'stage1')
  center.position.y = BASE_Y
  g.add(center)

  // 原先这里有四片“栅格翼”薄板插在箭体上，真实长二F 芯级没有这个结构，
  // 而且做成平板后看着像四块贴片，已按用户要求整组移除


  // “CZ-2F” 与一枚小国旗
  stackChars(g, 'CZ|24F', { r: R1 * 1.012, yTop: 4.3, size: 0.2, gap: 0.2, color: '#16325a', part: 'stage1' })
  placeFlag(g, { r: R1 * 1.012, y: 8.15, theta: Math.PI * 0.7, w: 0.2, h: 0.13, part: 'stage1' })

  return g
}

function buildStage2() {
  const g = new THREE.Group()
  g.name = 'stage2'
  g.userData.part = 'stage2'

  // 级间段：栅格纹理的短筒
  const inter = mesh(cyl(R1 * 1.01, R1 * 1.01, INTER_TOP - STAGE1_TOP, 48), hatchMat(), 'interstage', 'stage2')
  inter.position.y = (STAGE1_TOP + INTER_TOP) / 2
  g.add(inter)

  const h = STAGE2_TOP - INTER_TOP
  const body = mesh(cyl(R1, R1, h, 48), M.white, 'stage2Body', 'stage2')
  body.position.y = (INTER_TOP + STAGE2_TOP) / 2
  g.add(body)

  // 顶部红环
  for (const y of [STAGE2_TOP - 0.42, STAGE2_TOP - 0.16]) {
    const band = mesh(cyl(R1 * 1.015, R1 * 1.015, 0.05, 48), M.red, 'stage2Band', 'stage2')
    band.position.y = y
    g.add(band)
  }

  // 二级游机：四台小喷管，分离后才露出来
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i + Math.PI / 4
    const v = mesh(nozzleGeo(0.038, 0.075, 0.16), M.nozzle, `vernier_${i}`, 'stage2')
    v.position.set(Math.cos(a) * R1 * 0.42, INTER_TOP, Math.sin(a) * R1 * 0.42)
    g.add(v)
  }

  // 蓝字“中国航天”：按用户要求字号整体放大一倍（size 0.5→1.0、gap 0.145→0.29），
  // 列高翻倍后以原中心点为基准重算 yTop，避免向下压到级间段接缝
  stackChars(g, '中国航天', { r: R1, yTop: 7.15, size: 1.0, gap: 0.29, color: '#16325a', part: 'stage2' })

  return g
}

/** 神舟飞船三舱（自下而上）：服务舱 / 返回舱 / 轨道舱。
 *  它们藏在整流罩里，等罩体两瓣甩开后才露出来 —— 分离的只是外面那层壳，船本身不动 */
function buildSpacecraft() {
  const g = new THREE.Group()
  g.name = 'spacecraft'
  g.userData.part = 'spacecraft'

  const solarMat = mat(0x16385f, 0.34, { metalness: 0.45 })
  // 三舱按真实配色拉开层次：服务舱银灰、返回舱白、轨道舱浅蓝灰 —— 罩壳一甩开，三段一眼数得出来
  const svcMat = mat(0xb7bfcb, 0.5, { metalness: 0.35 })
  const capsuleMat = mat(0xeef1f6, 0.55, { metalness: 0.1 })
  const orbMat = mat(0x9aa5b3, 0.45, { metalness: 0.4 })
  const seamMat = mat(0x2a3038, 0.6, { metalness: 0.3 })

  // —— 服务舱（推进舱）：直筒 + 底端推力环 + 侧壁收拢的两片太阳翼 ——
  const svcH = 0.56
  const svcY0 = STAGE2_TOP + 0.02
  const service = mesh(cyl(0.245, 0.245, svcH, 32), svcMat, 'svcModule', 'spacecraft')
  service.position.y = svcY0 + svcH / 2
  g.add(service)
  const ring = mesh(cyl(0.25, 0.215, 0.06, 32), M.nozzle, 'svcRing', 'spacecraft')
  ring.position.y = svcY0 + 0.03
  g.add(ring)
  for (const s of [-1, 1]) {
    const wing = mesh(new THREE.BoxGeometry(0.028, 0.5, 0.11), solarMat, 'svcWing', 'spacecraft')
    wing.position.set(s * (0.245 + 0.018), svcY0 + svcH * 0.5, 0)
    g.add(wing)
  }

  // —— 返回舱：上窄下宽的锥台，真实神舟返回舱就是这个钟形，表面压一层深灰 ——
  const capH = 0.44
  const capY0 = svcY0 + svcH + 0.02
  const capsule = mesh(cyl(0.16, 0.245, capH, 32), capsuleMat, 'returnCapsule', 'spacecraft')
  capsule.position.y = capY0 + capH / 2
  g.add(capsule)
  // 服务舱↔返回舱之间的深色接缝环：把两段切开，别糊成一根白管子
  const seam1 = mesh(cyl(0.249, 0.249, 0.024, 32), seamMat, 'seamSvcCap', 'spacecraft')
  seam1.position.y = capY0 + 0.012
  g.add(seam1)
  // 返回舱顶部的密封环
  const capLid = mesh(cyl(0.16, 0.135, 0.05, 28), M.whiteShade, 'capsuleLid', 'spacecraft')
  capLid.position.y = capY0 + capH + 0.02
  g.add(capLid)
  // 舱体侧面贴国旗（参考图里就在返回舱这一段）
  const fTheta = Math.PI * 0.35
  placeFlag(g, { r: 0.222, y: capY0 + capH * 0.42, theta: fTheta, w: 0.11, h: 0.074, part: 'spacecraft' })

  // —— 轨道舱：圆柱 + 顶端对接机构 + 两侧收拢的太阳翼 ——
  const orbH = 0.46
  const orbY0 = capY0 + capH + 0.09
  const orbital = mesh(cyl(0.165, 0.165, orbH, 32), orbMat, 'orbitalModule', 'spacecraft')
  orbital.position.y = orbY0 + orbH / 2
  g.add(orbital)
  // 返回舱↔轨道舱接缝
  const seam2 = mesh(cyl(0.168, 0.168, 0.022, 28), seamMat, 'seamCapOrb', 'spacecraft')
  seam2.position.y = orbY0 - 0.037
  g.add(seam2)
  for (const s of [-1, 1]) {
    const wing = mesh(new THREE.BoxGeometry(0.026, 0.4, 0.1), solarMat, 'orbWing', 'spacecraft')
    wing.position.set(s * (0.165 + 0.016), orbY0 + orbH * 0.5, 0)
    g.add(wing)
  }
  // 对接口：一圈短筒 + 一个环
  const dock = mesh(cyl(0.085, 0.075, 0.11, 24), M.whiteShade, 'dockPort', 'spacecraft')
  dock.position.y = orbY0 + orbH + 0.05
  g.add(dock)
  const dockRing = mesh(new THREE.TorusGeometry(0.072, 0.012, 10, 28), M.nozzle, 'dockRing', 'spacecraft')
  dockRing.position.y = orbY0 + orbH + 0.09
  dockRing.rotation.x = Math.PI / 2
  g.add(dockRing)

  return g
}

function buildFairing() {
  const g = new THREE.Group()
  g.name = 'fairing'
  g.userData.part = 'fairing'

  const r = R1 * 1.14
  const barrelH = 1.35
  const noseH = FAIRING_TOP - STAGE2_TOP - barrelH

  // 半片壳要看得见内壁（甩开那一下镜头能钻进罩里），所以给她双面材质
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: C.white,
    roughness: 0.42,
    metalness: 0.02,
    clearcoat: 0.25,
    clearcoatRoughness: 0.35,
    side: THREE.DoubleSide,
  })

  // 收口曲线：一段直筒 + 很长的收口，顶端接近尖头
  const pts = []
  for (let i = 0; i <= 18; i++) {
    const t = i / 18
    const rr = r * Math.pow(Math.cos(t * Math.PI * 0.5), 0.85)
    pts.push(new THREE.Vector2(Math.max(0.02, rr), STAGE2_TOP + barrelH + t * noseH))
  }

  // 两瓣罩：phiStart = 0 是前半（+z 那面），π 是后半。分离时各往前后甩
  const halves = [
    { name: 'fairingHalfA', phi0: 0 },
    { name: 'fairingHalfB', phi0: Math.PI },
  ]
  halves.forEach(({ name, phi0 }, i) => {
    const h = new THREE.Group()
    h.name = name
    h.userData.part = 'fairing'

    const barrel = mesh(
      new THREE.CylinderGeometry(r, r, barrelH, 24, 1, true, phi0, Math.PI),
      shellMat,
      `fairingBarrel_${i}`,
      'fairing',
    )
    barrel.position.y = STAGE2_TOP + barrelH / 2
    h.add(barrel)

    const nose = mesh(
      new THREE.LatheGeometry(pts, 24, phi0, Math.PI),
      shellMat,
      `fairingNose_${i}`,
      'fairing',
    )
    h.add(nose)

    // 罩体红条 + “神舟”红字：压在半片中央，两瓣各一份
    const a = phi0 + Math.PI / 2
    const stripe = mesh(new THREE.BoxGeometry(0.05, barrelH * 0.92, 0.02), M.red, 'fairingStripe', 'fairing')
    stripe.position.set(Math.sin(a) * (r + 0.012), STAGE2_TOP + barrelH / 2, Math.cos(a) * (r + 0.012))
    stripe.rotation.y = a
    h.add(stripe)
    // 贴花方位：红条留在半片中央，字和国旗绕箭体转 90° 到正面（镜头方向 0.2π），
    // 与“中国航天”同一可见带；半片 B 自动镜像到背面
    const aMark = phi0 + Math.PI * 0.2
    stackChars(h, '神箭', {
      r: r * 0.995,
      yTop: STAGE2_TOP + barrelH * 0.82,
      size: 0.35,
      gap: 0.4,
      color: '#e28b09',
      part: 'fairing',
      thetas: [aMark],
    })
    // 国旗同贴罩体外壳，放在“神舟”下方，同一方位，上下叠布
    placeFlag(h, {
      r: r * 0.995,
      y: STAGE2_TOP + barrelH * 0.13,
      theta: aMark,
      w: 0.26,
      h: 0.173,
      part: 'fairing',
    })

    g.add(h)
  })

  return g
}

function buildEscapeTower() {
  const g = new THREE.Group()
  g.name = 'escapeTower'
  g.userData.part = 'escapeTower'

  // 参考图：细杆 + 四片栅格翼 + 顶端整流锥 + 底部一圈喷管
  const skirt = mesh(cyl(0.1, 0.15, 0.22, 20), M.white, 'towerSkirt', 'escapeTower')
  skirt.position.y = FAIRING_TOP + 0.11
  g.add(skirt)

  const stem = mesh(cyl(0.045, 0.06, 0.62, 16), M.white, 'towerStem', 'escapeTower')
  stem.position.y = FAIRING_TOP + 0.56
  g.add(stem)

  const cone = mesh(cyl(0.018, 0.11, 0.4, 18), M.white, 'towerCone', 'escapeTower')
  cone.position.y = FAIRING_TOP + 1.07
  g.add(cone)

  const tip = mesh(new THREE.ConeGeometry(0.038, 0.18, 12), M.dark, 'towerTip', 'escapeTower')
  tip.position.y = TOWER_TOP + 0.03
  g.add(tip)

  // 四片栅格小翼
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i + Math.PI / 4
    const fin = mesh(new THREE.BoxGeometry(0.24, 0.3, 0.015), M.grid, `towerFin_${i}`, 'escapeTower')
    fin.position.set(Math.cos(a) * 0.06, FAIRING_TOP + 0.42, Math.sin(a) * 0.06)
    fin.rotation.y = -a
    g.add(fin)
  }

  // 底部四台逃逸发动机喷管（斜向外下方）
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i + Math.PI / 4
    const nz = mesh(nozzleGeo(0.026, 0.055, 0.13), M.nozzle, `towerNoz_${i}`, 'escapeTower')
    nz.position.set(Math.cos(a) * 0.1, FAIRING_TOP + 0.02, Math.sin(a) * 0.1)
    nz.rotation.z = Math.cos(a) * 0.35
    nz.rotation.x = -Math.sin(a) * 0.35
    g.add(nz)
  }

  // 塔身上的红环
  const ring = mesh(cyl(0.075, 0.075, 0.05, 16), M.red, 'towerRing', 'escapeTower')
  ring.position.y = FAIRING_TOP + 0.86
  g.add(ring)

  return g
}

const boosterFlames = []

function buildBoosters() {
  const g = new THREE.Group()
  g.name = 'boosters'
  g.userData.part = 'boosters'
  boosterFlames.length = 0

  const bottom = BASE_Y
  const top = bottom + 2.62
  const dist = R1 + R_B * 0.92

  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i + Math.PI / 4
    const cx = Math.cos(a) * dist
    const cz = Math.sin(a) * dist

    const b = new THREE.Group()
    b.name = `booster_${i}`
    b.userData.part = 'booster'
    b.userData.index = i
    b.position.set(cx, 0, cz)

    const body = mesh(cyl(R_B, R_B, top - bottom, 32), M.white, `boosterBody_${i}`, 'booster')
    body.position.y = (bottom + top) / 2
    b.add(body)

    // 头锥：略微收圆，别做成一个尖三角
    const hp = []
    for (let k = 0; k <= 10; k++) {
      const t = k / 10
      hp.push(new THREE.Vector2(Math.max(0.012, R_B * Math.cos(t * Math.PI * 0.5)), top + t * 0.34))
    }
    b.add(mesh(new THREE.LatheGeometry(hp, 32), M.white, `boosterHead_${i}`, 'booster'))

    // 参考图里助推器上是红白相间的竖条，用两道细红条示意
    for (const th of [a + 0.5, a - 0.5]) {
      const st = mesh(new THREE.BoxGeometry(0.035, 1.9, 0.018), M.red, `boosterStripe_${i}`, 'booster')
      const lx = Math.sin(th - a) * (R_B + 0.011)
      const lz = Math.cos(th - a) * (R_B + 0.011)
      st.position.set(lx, bottom + 1.35, lz)
      st.rotation.y = th - a
      b.add(st)
    }

    // 尾喷管
    const tail = mesh(nozzleGeo(R_B * 0.34, R_B * 0.56, 0.28), M.nozzle, `boosterNozzle_${i}`, 'booster')
    tail.position.y = bottom
    b.add(tail)

    // 与芯级的连接梁
    const strut = mesh(new THREE.BoxGeometry(0.3, 0.06, 0.06), M.dark, `boosterStrut_${i}`, 'booster')
    strut.position.set(-cx * 0.42, bottom + 1.05, -cz * 0.42)
    strut.rotation.y = -a
    b.add(strut)

    const bFlame = createFlame(0.5, true)
    bFlame.name = `boosterFlame_${i}`
    bFlame.position.set(0, bottom - 0.04, 0)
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
  const deck = new THREE.Mesh(new THREE.RingGeometry(2.2, 5.6, 48), M.pad)
  deck.name = 'padDeck'
  deck.userData.part = 'pad'
  deck.rotation.x = -Math.PI / 2
  deck.position.y = 0
  deck.receiveShadow = true
  g.add(deck)

  const outerWall = mesh(new THREE.CylinderGeometry(5.6, 5.6, 2.2, 48, 1, true), M.pad, 'padOuterWall', 'pad')
  outerWall.position.y = -1.1
  g.add(outerWall)

  // 导流孔挖深一点：太浅的话点火瞬间整根尾焰都埋在孔下面，俯视角只能看到一点点亮
  const wellWall = mesh(new THREE.CylinderGeometry(2.2, 2.2, 2.2, 32, 1, true), M.padDark, 'padWell', 'pad')
  wellWall.position.y = -1.1
  wellWall.material.side = THREE.DoubleSide
  g.add(wellWall)

  const wellFloor = mesh(new THREE.CircleGeometry(2.2, 32), M.padDark, 'padWellFloor', 'pad')
  wellFloor.rotation.x = -Math.PI / 2
  wellFloor.position.y = -2.18
  g.add(wellFloor)

  const rimRing = mesh(new THREE.TorusGeometry(5.6, 0.12, 8, 48), M.padDark, 'padRim', 'pad')
  rimRing.rotation.x = Math.PI / 2
  rimRing.position.y = 0.0
  g.add(rimRing)

  // 导流槽改由台面中央的导流孔承担，不再单独铺一条板

  // 活动发射平台：火箭是"坐"在这块平台上的（参考实拍里那圈蓝色的发射平台 + 黄色托架），
  // 平台中间留孔给喷管，四角用斜撑腿撑到台面上，看上去落地而不是悬空
  const lpMat = new THREE.MeshStandardMaterial({ color: 0x2b4a86, roughness: 0.52, metalness: 0.35 })
  const lpRim = new THREE.MeshStandardMaterial({ color: 0x39507e, roughness: 0.7, metalness: 0.25 })
  const yrMat = new THREE.MeshStandardMaterial({ color: 0xd0a521, roughness: 0.45, metalness: 0.45 })
  const LP_H = 0.55
  const LP_R = 1.72
  const LP_HOLE = 1.0 // 孔开大一点，尾焰才能从平台里露出来一截
  const deckRing = mesh(new THREE.CylinderGeometry(LP_R, LP_R, LP_H, 28, 1, true), lpMat, 'platformWall', 'pad')
  deckRing.position.y = LP_H / 2
  g.add(deckRing)
  const topRing = mesh(new THREE.RingGeometry(LP_HOLE, LP_R, 28), lpMat, 'platformTop', 'pad')
  topRing.rotation.x = -Math.PI / 2
  topRing.position.y = LP_H
  g.add(topRing)
  const holeWall = mesh(new THREE.CylinderGeometry(LP_HOLE, LP_HOLE, LP_H, 20, 1, true), lpRim, 'platformHole', 'pad')
  holeWall.position.y = LP_H / 2
  holeWall.material.side = THREE.DoubleSide
  g.add(holeWall)
  const topRim = mesh(new THREE.TorusGeometry(LP_R, 0.05, 6, 28), yrMat, 'platformRim', 'pad')
  topRim.rotation.x = Math.PI / 2
  topRim.position.y = LP_H
  g.add(topRim)
  // 四角斜撑腿：从平台外侧斜下来落到台面上
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i + Math.PI / 4
    const leg = mesh(new THREE.BoxGeometry(0.24, 0.55, 0.24), lpRim, `platformLeg_${i}`, 'pad')
    leg.position.set(Math.cos(a) * 1.85, LP_H * 0.5, Math.sin(a) * 1.85)
    leg.rotation.z = Math.cos(a) * 0.42
    leg.rotation.x = -Math.sin(a) * 0.42
    g.add(leg)
  }
  // 四个黄色托架：四个助推器就坐在这些块上（实拍里最显眼的黄家伙）
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i + Math.PI / 4
    const block = mesh(new THREE.BoxGeometry(0.55, LP_H, 0.55), yrMat, `platformSaddle_${i}`, 'pad')
    block.position.set(Math.cos(a) * 0.96, LP_H / 2, Math.sin(a) * 0.96)
    g.add(block)
  }

  // 四个小支腿，别做成水泥墩
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i + Math.PI / 4
    const leg = mesh(new THREE.BoxGeometry(0.26, 1.1, 0.26), M.dark, `padLeg_${i}`, 'pad')
    leg.position.set(Math.cos(a) * 3.4, 0.5, Math.sin(a) * 3.4)
    g.add(leg)
  }

  // 活动发射塔：长征 2F 的塔比箭还高（实物 75 m 塔对 58 m 箭），所以这里塔高取箭高的 1.3 倍。
  // 桁架方塔：4 根主立柱 + 逐层横梁/斜撑/平台，另配 3 层摆杆和顶部避雷针。
  const towerG = new THREE.Group()
  towerG.position.set(-3.62, 0, -1.52)
  // 让塔的本地 +x 正对箭体，摆杆才是指着箭的
  towerG.rotation.y = -0.398
  const TW = 1.0 // 塔身半宽
  const TH = 13.4 // 塔高（箭高 11.8 的 1.24 倍，和实物 75m 塔 / 58m 箭对得上）
  for (const sx of [-TW, TW]) {
    for (const sz of [-TW, TW]) {
      const post = mesh(new THREE.BoxGeometry(0.11, TH, 0.11), M.grid, 'towerPost', 'pad')
      post.position.set(sx, TH / 2, sz)
      towerG.add(post)
    }
  }
  const LV = 1.28
  for (let i = 0, y = 0.55; y <= TH + 0.01; i++, y += LV) {
    for (const sz of [-TW, TW]) {
      const beam = mesh(new THREE.BoxGeometry(TW * 2, 0.06, 0.06), i % 4 === 0 ? M.red : M.grid, 'towerBeam', 'pad')
      beam.position.set(0, y, sz)
      towerG.add(beam)
    }
    for (const sx of [-TW, TW]) {
      const beam = mesh(new THREE.BoxGeometry(0.06, 0.06, TW * 2), M.grid, 'towerBeam', 'pad')
      beam.position.set(sx, y, 0)
      towerG.add(beam)
    }
    // 每隔两层铺一块检修平台
    if (i % 2 === 1) {
      const deck = mesh(new THREE.BoxGeometry(TW * 2 + 0.14, 0.045, TW * 2 + 0.14), M.dark, 'towerDeck', 'pad')
      deck.position.set(0, y, 0)
      towerG.add(deck)
    }
    // 斜撑：交替方向，桁架味儿就靠它
    for (const sz of [-TW, TW]) {
      const diag = mesh(new THREE.BoxGeometry(0.05, LV * 1.25, 0.05), M.grid, 'towerBrace', 'pad')
      diag.position.set(0, y + LV / 2, sz)
      diag.rotation.z = i % 2 ? 0.78 : -0.78
      towerG.add(diag)
    }
    for (const sx of [-TW, TW]) {
      const diag = mesh(new THREE.BoxGeometry(0.05, LV * 1.25, 0.05), M.grid, 'towerBrace', 'pad')
      diag.position.set(sx, y + LV / 2, 0)
      diag.rotation.x = i % 2 ? 0.78 : -0.78
      towerG.add(diag)
    }
  }
  // 三层摆杆：平时搭在箭体上给箭供气/送电，发射前摆开
  for (const [yy, len] of [
    [4.0, 2.6],
    [8.2, 2.6],
    [11.2, 2.4],
  ]) {
    const arm = mesh(new THREE.BoxGeometry(len, 0.09, 0.09), M.grid, 'towerArm', 'pad')
    arm.position.set(TW + len / 2 - 0.05, yy, 0)
    towerG.add(arm)
    const clamp1 = mesh(new THREE.BoxGeometry(0.12, 0.44, 0.44), M.dark, 'towerClamp', 'pad')
    clamp1.position.set(TW + len - 0.05, yy, 0)
    towerG.add(clamp1)
    const hinge = mesh(new THREE.BoxGeometry(0.16, 0.24, 0.24), M.dark, 'towerHinge', 'pad')
    hinge.position.set(TW - 0.04, yy, 0)
    towerG.add(hinge)
  }
  // 塔顶平台 + 避雷针
  const cap = mesh(new THREE.BoxGeometry(TW * 2 + 0.3, 0.08, TW * 2 + 0.3), M.dark, 'towerCap', 'pad')
  cap.position.set(0, TH + 0.04, 0)
  towerG.add(cap)
  const mast = mesh(new THREE.CylinderGeometry(0.045, 0.05, 2.3, 8), M.grid, 'towerMast', 'pad')
  mast.position.set(0, TH + 1.2, 0)
  towerG.add(mast)
  const tip = mesh(new THREE.ConeGeometry(0.055, 0.36, 8), M.dark, 'towerTip', 'pad')
  tip.position.set(0, TH + 2.5, 0)
  towerG.add(tip)
  g.add(towerG)

  // 贴地火环：孔里冲出来的火焰把台面烫成一片环状亮光，换什么机位都看得见
  // （试过"朝某个方向的一长条火舌"，朝 +x 被底部面板压住、朝 +z 被透视压成一条线，都不稳）
  const jetTex = makeTex(160, 160, (ctx, w, h) => {
    const rg = ctx.createRadialGradient(w / 2, h / 2, w * 0.05, w / 2, h / 2, w * 0.5)
    rg.addColorStop(0, 'rgba(255,255,252,0.95)')
    rg.addColorStop(0.22, 'rgba(255,241,216,0.9)')
    rg.addColorStop(0.46, 'rgba(255,208,152,0.5)')
    rg.addColorStop(0.72, 'rgba(255,172,98,0.2)')
    rg.addColorStop(1, 'rgba(255,150,70,0)')
    ctx.fillStyle = rg
    ctx.fillRect(0, 0, w, h)
  })
  const jetMat = new THREE.MeshBasicMaterial({
    map: jetTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    opacity: 0,
  })
  const groundJet = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 5.2), jetMat)
  groundJet.name = 'groundJet'
  groundJet.rotateX(-Math.PI / 2)
  groundJet.position.set(0, 0.585, 0.4) // 铺在发射平台上表面：孔里喷出来的火把台面烤亮
  groundJet.visible = false
  g.add(groundJet)
  g.userData.groundJet = groundJet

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
    // 寿命循环：每颗粒子按自己的速度从喷口跑到焰尾再重生（流速又提快一档）
    float life = fract(uTime * 0.98 * aSpeed + aPhase);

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
    vec3 fireGold  = vec3(0.94, 0.72, 0.26);  // 外圈金黄（不透明段的主色）
    vec3 violetGold = vec3(0.78, 0.66, 0.44); // 边缘淡紫金偏金
    vec3 ember     = vec3(0.82, 0.56, 0.16);  // 尾部余烬：金黄偏暗

    // 径向四段过渡：轴心白炽 → 钢蓝 → 火金 → 边缘淡紫金
    float rNorm = clamp(vRad, 0.0, 1.0);

    // 轴向：喷口附近最热
    float heat = 1.0 - smoothstep(0.0, 0.72, vLife);

    vec3 col = mix(fireGold, violetGold, smoothstep(0.70, 1.0, rNorm));
    col = mix(steel, col, smoothstep(0.30, 0.70, rNorm));
    col = mix(whiteHot, col, smoothstep(0.10, 0.34, rNorm));
    // 喷口段再往里压白一点，但别压满，否则加色叠起来整根焰都变死白
    col = mix(col, whiteHot, (1.0 - smoothstep(0.06, 0.40, rNorm)) * heat * 0.62);
    // 焰尾转暖：从喷口白炽一路压到金黄，尾端再压暗成"金黄偏暗黑"
    col = mix(col, ember, smoothstep(0.50, 0.92, vLife));
    col *= mix(1.0, 0.55, smoothstep(0.88, 1.0, vLife));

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

    // 首尾淡出：喷口不硬切，焰尾拉得更长再收
    float fade = smoothstep(0.0, 0.10, vLife) * (1.0 - smoothstep(0.88, 1.0, vLife));
    // 单粒子透明度：11.8 单位 = 11.8 km 的标尺下相机离箭 20~30 单位，粒子点径只有十几像素，
    // 原来 0.02 的系数叠不满一片亮，火焰几乎看不见 —— 这里按"看得见"重定到 0.07 量级
    float a = soft * fade * (0.070 + 0.050 * vSeed) * uPower;
    // 激波节点更实、腰更透，整体保持高通透
    a *= 1.0 + shock * 2.0;

    if (uCore > 0.5) {
      // 焰芯层要"不透明"：alpha 拉高，叠成实心白炽芯
      a *= 0.85;
    } else {
      // 边缘也保持金黄不透明，不再往透明掉
      a *= 0.55 + 0.45 * smoothstep(0.10, 0.52, vRad);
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
    const hh = (H / BANDS) * 0.44
    const hw = W * 0.145   // 菱形别太细长，压短加宽，接近紧凑的竖向菱形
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
 * light=true 是给四台助推器用的轻量版：粒子砍到三分之一、不挂火星层和马赫环薄片。
 * 五套满配尾焰一起点火时是一万五千多个加色粒子 + 十片马赫环，喷口附近叠得最狠，
 * 集显/商务本会直接掉到十几帧；轻量版把总粒子降到六千以内。
 */
export function createFlame(scale = 1, light = false) {
  const g = new THREE.Group()
  g.name = 'flame'
  g.scale.setScalar(scale)

  // 主焰：暖色羽流，出喷口后往外散，越往下越蓬
  const warm = buildPlumeLayer({
    count: light ? 520 : 1200,
    length: 5.8,
    radius: 0.42,
    pointScale: 1.35,
    turb: 1.0,
    core: 0,
  })

  // 蓝焰芯：细一圈、稍短，压在焰流正中
  const core = buildPlumeLayer({
    count: light ? 380 : 900,
    length: 4.6,
    radius: 0.20,
    pointScale: 1.1,
    turb: 0.5,
    core: 1,
  })

  g.add(warm.points)
  g.add(core.points)

  const mats = [warm.mat, core.mat]

  if (!light) {
    // 火星渣子：数量稀疏、跑得快、颗颗往下掉
    const sparks = buildPlumeLayer({
      count: 200,
      length: 5.2,
      radius: 0.30,
      turb: 1.0,
      spark: true,
    })
    g.add(sparks.points)
    mats.push(sparks.mat)

    const shock = createShockCore(3.4)
    g.add(shock.group)
    mats.push(shock.mat)
  }
  g.userData.materials = mats
  g.userData.setPower = (p) => {
    mats.forEach((m) => {
      if (m.uniforms && m.uniforms.uPower) m.uniforms.uPower.value = p
      else m.opacity = p * 0.88
    })
    g.visible = p > 0.01
  }
  // 喷口"射出来"用：k 是焰长系数（0 = 只冒一点点，1 = 满长）。
  // 点火瞬间从 0 拉到 1，焰流就有一个从喷口往下长的过程，而不是整根一下子点亮。
  const lenBase = []
  if (warm.mat.uniforms.uLength) lenBase.push([warm.mat.uniforms.uLength, 5.8])
  if (core.mat.uniforms.uLength) lenBase.push([core.mat.uniforms.uLength, 4.6])
  if (!light) {
    const sparksMat = mats[2]
    if (sparksMat && sparksMat.uniforms && sparksMat.uniforms.uLength) lenBase.push([sparksMat.uniforms.uLength, 5.2])
  }
  const shockGroup = g.children.find((c) => c.name === 'shockCore')
  g.userData.setLen = (k) => {
    const t = Math.max(0.02, Math.min(1.6, k))
    lenBase.forEach(([u, base]) => (u.value = base * t))
    if (shockGroup) shockGroup.scale.set(1, t, 1)
  }
  // 点火那一下火焰会横向铺开包住箭尾（真实点火时火球是往四周翻的），w 就是横向倍率
  g.userData.setWide = (w) => {
    const s = Math.max(0.6, Math.min(2.2, w))
    g.scale.set(s, 1, s)
  }
  g.userData.tick = (t) => {
    mats.forEach((m) => {
      if (m.uniforms && m.uniforms.uTime) m.uniforms.uTime.value = t
    })
  }
  g.userData.setPower(0)
  g.userData.setLen(1)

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

/**
 * 入轨后的载具：就是神舟飞船那三舱（太阳翼从收拢展开的版本）。
 * 不再是一个方盒子卫星 —— 罩壳里露出来的和轨道上飞的是同一艘船。
 * userData.deploy(k) 用 0~1 驱动太阳翼从贴壁收拢到水平展开。
 */
export function createSatellite() {
  const g = new THREE.Group()
  g.name = 'satellite'

  // 三舱材质跟箭体上的 spacecraft 保持同一套配色（银灰 / 白 / 浅蓝灰）
  const svcMat = new THREE.MeshStandardMaterial({ color: 0xb7bfcb, roughness: 0.5, metalness: 0.35 })
  const capMat = new THREE.MeshStandardMaterial({ color: 0xeef1f6, roughness: 0.55, metalness: 0.1 })
  const orbMat = new THREE.MeshStandardMaterial({ color: 0x9aa5b3, roughness: 0.45, metalness: 0.4 })
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.6, metalness: 0.3 })
  const solarMat = new THREE.MeshStandardMaterial({ color: 0x18355c, roughness: 0.3, metalness: 0.7 })
  const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x2b323c, roughness: 0.65, metalness: 0.55 })

  const svcH = 0.56
  const svcR = 0.245
  const capH = 0.44
  const capY0 = svcH + 0.02
  const orbH = 0.46
  const orbR = 0.165
  const orbY0 = capY0 + capH + 0.09

  // —— 服务舱（底段）：银灰直筒 + 底端推力环 ——
  const svc = new THREE.Mesh(new THREE.CylinderGeometry(svcR, svcR, svcH, 32), svcMat)
  svc.position.y = svcH / 2
  g.add(svc)
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(svcR * 1.02, svcR * 0.88, 0.07, 28), nozzleMat)
  ring.position.y = 0.02
  g.add(ring)

  // —— 返回舱（中段）：上窄下宽的钟形锥台，白色 + 顶部密封环 ——
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, svcR, capH, 32), capMat)
  cap.position.y = capY0 + capH / 2
  g.add(cap)
  const seam1 = new THREE.Mesh(new THREE.CylinderGeometry(svcR * 1.015, svcR * 1.015, 0.024, 32), seamMat)
  seam1.position.y = capY0 + 0.012
  g.add(seam1)
  const capLid = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.135, 0.05, 28), capMat)
  capLid.position.y = capY0 + capH + 0.02
  g.add(capLid)

  // —— 轨道舱（上段）：浅蓝灰圆柱 + 顶端对接口 + 对接环 ——
  const orb = new THREE.Mesh(new THREE.CylinderGeometry(orbR, orbR, orbH, 32), orbMat)
  orb.position.y = orbY0 + orbH / 2
  g.add(orb)
  const seam2 = new THREE.Mesh(new THREE.CylinderGeometry(orbR * 1.02, orbR * 1.02, 0.022, 28), seamMat)
  seam2.position.y = orbY0 - 0.037
  g.add(seam2)
  const dock = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.11, 24), svcMat)
  dock.position.y = orbY0 + orbH + 0.05
  g.add(dock)
  const dockRing = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.012, 10, 28), nozzleMat)
  dockRing.position.y = orbY0 + orbH + 0.09
  dockRing.rotation.x = Math.PI / 2
  g.add(dockRing)

  // —— 太阳翼：服务舱、轨道舱各一对。收拢时贴着舱壁竖着，展开时转到水平 ——
  const panels = []
  const addPanel = (s, y, r, len) => {
    const hinge = new THREE.Group()
    hinge.position.set(s * r, y, 0)
    const p = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 0.26), solarMat)
    p.position.x = s * (len / 2 + 0.015)
    hinge.add(p)
    hinge.rotation.z = s * Math.PI / 2 // 贴着舱体竖立收起
    g.add(hinge)
    panels.push({ hinge, s })
  }
  const svcMid = svcH * 0.5
  const orbMid = orbY0 + orbH * 0.5
  ;[-1, 1].forEach((s) => {
    addPanel(s, svcMid, svcR + 0.012, 0.5)
    addPanel(s, orbMid, orbR + 0.012, 0.62)
  })

  g.userData.deploy = (k) => {
    const e = 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3)
    panels.forEach(({ hinge, s }) => {
      hinge.rotation.z = s * (Math.PI / 2) * (1 - e)
    })
  }
  g.userData.deploy(0)

  return g
}



export function createRocketModel() {
  const root = new THREE.Group()
  root.name = 'ShenzhouRocket'
  root.userData.totalHeight = 11.8

  root.add(buildStage1())
  root.add(buildStage2())
  root.add(buildSpacecraft())
  root.add(buildFairing())
  root.add(buildEscapeTower())
  root.add(buildBoosters())

  const flame = createFlame()
  flame.position.y = 0.09 // 一级喷管口下方一点，火焰从箭底喷出去
  root.add(flame)

  root.userData.flame = flame
  root.userData.boosterFlames = boosterFlames.slice()
  root.userData.parts = {
    stage1: root.getObjectByName('stage1'),
    stage2: root.getObjectByName('stage2'),
    fairing: root.getObjectByName('fairing'),
    fairingHalfA: root.getObjectByName('fairingHalfA'),
    fairingHalfB: root.getObjectByName('fairingHalfB'),
    spacecraft: root.getObjectByName('spacecraft'),
    escapeTower: root.getObjectByName('escapeTower'),
    boosters: root.getObjectByName('boosters'),
  }
  root.userData.nozzleY = {
    stage1: 0.04,
    stage2: INTER_TOP,
  }

  // 薄片类（文字牌 / 国旗 / 红条 / 接缝 / 栅格翼）不进阴影：它们贴面而立，
  // 投出来的是一条条细影，2048 阴影图上容易自遮挡自闪，还白搭一次 shadow pass
  root.traverse((o) => {
    if (!o.isMesh) return
    if (o.material && (o.material.transparent || o.material === M.grid)) o.castShadow = false
    if (/Stripe|Seam|Band|gridFin|towerFin/.test(o.name)) o.castShadow = false
  })

  return root
}

export { buildPad }
export default createRocketModel
