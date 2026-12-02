import * as THREE from 'three'

/**
 * 地球全景用的"经纬网"图层：南北极轴线 + 经线 + 纬线 + 赤道 + 文字标签
 * 坐标系跟贴图完全一致（theta = 90 - 纬度、phi = 经度 + 180），所以网格能稳稳压在大陆上
 * 颜色分工：极轴 紫、赤道 金橙、纬线 青、经线 蓝
 */

const D2R = Math.PI / 180

const C_POLE = 0xc06bff
const C_EQ = 0xffa53c
const C_LAT = 0x4fd6e8
const C_LNG = 0x4986f0

const COLORS = {
  pole: '#c06bff',
  eq: '#ffa53c',
  lat: '#4fd6e8',
  lng: '#4986f0',
}

function toVec(lng, lat, r) {
  const theta = (90 - lat) * D2R
  const phi = (lng + 180) * D2R
  return new THREE.Vector3(
    -Math.cos(phi) * Math.sin(theta),
    Math.cos(theta),
    Math.sin(phi) * Math.sin(theta),
  ).multiplyScalar(r)
}

/** 文字贴图：canvas 画一行发光字，做成始终面向相机的 Sprite */
function makeTextSprite(text, color, worldH, opts = {}) {
  const fs = 96
  const padX = 52
  const padY = 40
  const weight = opts.weight || 700
  const font = `${weight} ${fs}px "Microsoft YaHei", "PingFang SC", "Helvetica Neue", sans-serif`
  const canvas = document.createElement('canvas')
  let ctx = canvas.getContext('2d')
  ctx.font = font
  const textW = Math.ceil(ctx.measureText(text).width)
  const w = textW + padX * 2
  const h = fs + padY * 2
  canvas.width = w
  canvas.height = h
  ctx = canvas.getContext('2d')
  ctx.font = font
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = color
  ctx.shadowBlur = 22
  ctx.fillStyle = color
  ctx.fillText(text, w / 2, h / 2)
  ctx.shadowBlur = 0

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  tex.minFilter = THREE.LinearFilter

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: opts.opacity == null ? 1 : opts.opacity,
    // 默认保留深度测试：转到地球背面的标签会被球体挡住，不会糊在前面
    depthTest: true,
  })
  const sp = new THREE.Sprite(mat)
  sp.scale.set(worldH * (w / h), worldH, 1)
  sp.renderOrder = 8
  return sp
}

/** 一条折线（LineBasicMaterial 在 WebGL 里只有 1px，全景距离够用，胜在便宜） */
function makeRing(points, color, opacity) {
  const geo = new THREE.BufferGeometry().setFromPoints(points)
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const line = new THREE.Line(geo, mat)
  line.renderOrder = 4
  return line
}

export function createGlobeGrid(radius = 6371) {
  const g = new THREE.Group()
  g.name = 'globeGrid'
  // 网格整体抬到球外 190 km：离地表太近会跟贴图抢深度，全景下拉近时整片抖（叠面闪烁）
  const rInk = radius * 1.012
  // 细分层再抬一丁点：和主线几乎同高，但不同面，避免两组线交叠处互相啃像素
  const rFine = radius * 1.0132
  // 标签再外一层，避免 Sprite 这个"面向相机的大平面"四角插进球体
  const rLabel = radius * 1.062

  // ---------- 细分经线：每 15° 一条，跳过已经画好的 30° 主线 ----------
  for (let lng = -180; lng < 180; lng += 15) {
    if (lng % 30 === 0) continue // 30° 主网格已经画过，0°/180° 还有加亮版
    const pts = []
    for (let lat = -87; lat <= 87; lat += 3) pts.push(toVec(lng, lat, rFine))
    g.add(makeRing(pts, C_LNG, 0.1))
  }

  // ---------- 细分纬线：每 15° 一条，跳过赤道 / 30° 主线 / 极圈 ----------
  for (let lat = -75; lat <= 75; lat += 15) {
    if (lat % 30 === 0) continue
    const pts = []
    for (let lng = -180; lng <= 180; lng += 3) pts.push(toVec(lng, lat, rFine))
    g.add(makeRing(pts, C_LAT, 0.12))
  }

  // ---------- 经线：每 30° 一条 ----------
  for (let lng = -180; lng < 180; lng += 30) {
    if (lng === 0) continue // 0° 经线单独加粗
    const pts = []
    // 采样止于 ±87°：所有经线都汇到极点一个点上，加色混合会在两极堆成亮斑
    for (let lat = -87; lat <= 87; lat += 3) pts.push(toVec(lng, lat, rInk))
    g.add(makeRing(pts, C_LNG, lng % 90 === 0 ? 0.5 : 0.26))
  }
  // 0° / 180° 经线（本初子午线 + 国际日期变更线）给亮一点
  ;[0, 180].forEach((lng) => {
    const pts = []
    for (let lat = -87; lat <= 87; lat += 3) pts.push(toVec(lng, lat, rInk))
    g.add(makeRing(pts, C_LNG, 0.62))
  })

  // ---------- 纬线：每 30° 一条，赤道单独处理 ----------
  for (let lat = -60; lat <= 60; lat += 30) {
    if (lat === 0) continue
    const pts = []
    for (let lng = -180; lng <= 180; lng += 3) pts.push(toVec(lng, lat, rInk))
    g.add(makeRing(pts, C_LAT, 0.34))
  }
  // 南北极圈（±66.5°）用虚线感的细线补一下，视觉上把极区圈出来
  ;[-66.5, 66.5].forEach((lat) => {
    const pts = []
    for (let lng = -180; lng <= 180; lng += 4) pts.push(toVec(lng, lat, rInk))
    g.add(makeRing(pts, C_LAT, 0.16))
  })

  // ---------- 赤道：金橙色，管状加粗，一眼能认 ----------
  {
    const pts = []
    for (let lng = -180; lng <= 180; lng += 2) pts.push(toVec(lng, 0, rInk))
    const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.0)
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 360, radius * 0.0034, 6, true),
      new THREE.MeshBasicMaterial({
        color: C_EQ,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    tube.renderOrder = 4
    g.add(tube)
  }

  // ---------- 南北极轴：一根细柱穿地球，上下各多露一截 ----------
  {
    const H = radius * 2.55
    const axis = new THREE.Group()
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.0034, radius * 0.0034, H, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: C_POLE,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    rod.renderOrder = 3
    axis.add(rod)
    // 北极、南极两个小光点，方便一眼定位
    const dot = new THREE.SphereGeometry(radius * 0.012, 12, 10)
    const dotMat = new THREE.MeshBasicMaterial({ color: C_POLE, transparent: true, opacity: 0.9 })
    const nDot = new THREE.Mesh(dot, dotMat)
    nDot.position.y = H / 2
    const sDot = new THREE.Mesh(dot, dotMat)
    sDot.position.y = -H / 2
    axis.add(nDot, sDot)
    g.add(axis)
  }

  // ---------- 文字标签 ----------
  const labelH = radius * 0.072
  const at = (lng, lat) => toVec(lng, lat, rLabel)
  const LABELS = [
    // 南北极：柱子的两端
    { text: '北极 N', color: COLORS.pole, pos: toVec(0, 90, radius * 1.30) },
    { text: '南极 S', color: COLORS.pole, pos: toVec(0, -90, radius * 1.30) },
    // 赤道：压在赤道线北侧一点，免得被底部时间轴挡住
    { text: '赤道 0°', color: COLORS.eq, pos: at(0, 6) },
    { text: '赤道 90°E', color: COLORS.eq, pos: at(90, 6) },
    { text: '赤道 90°W', color: COLORS.eq, pos: at(-90, 6) },
    // 纬线标签
    { text: '北纬 30°', color: COLORS.lat, pos: at(0, 30) },
    { text: '北纬 60°', color: COLORS.lat, pos: at(0, 60) },
    { text: '南纬 30°', color: COLORS.lat, pos: at(0, -30) },
    { text: '南纬 60°', color: COLORS.lat, pos: at(0, -60) },
    // 经线标签
    { text: '东经 90°', color: COLORS.lng, pos: at(90, 18) },
    { text: '西经 90°', color: COLORS.lng, pos: at(-90, 18) },
    { text: '180°', color: COLORS.lng, pos: at(180, 18) },
  ]
  LABELS.forEach(({ text, color, pos }) => {
    const sp = makeTextSprite(text, color, labelH)
    sp.position.copy(pos)
    g.add(sp)
  })

  // ---------- 细分层的数字：按标准地球仪的习惯，只标细线上的刻度，字号压到主标签的 0.6 ----------
  const labelHFine = labelH * 0.6
  const atFine = (lng, lat) => toVec(lng, lat, rLabel)
  const FINE = []
  // 纬线刻度标在 0° 经线旁边（跟地球仪一致：数字压在本初子午线一侧）
  ;[-75, -45, -15, 15, 45, 75].forEach((lat) => {
    FINE.push({ text: `${Math.abs(lat)}°`, color: COLORS.lat, pos: atFine(6, lat) })
  })
  // 经线刻度标在赤道北侧一点点，和 30° 主线错开
  ;[-165, -135, -105, -75, -45, -15, 15, 45, 75, 105, 135, 165].forEach((lng) => {
    const txt = lng === 180 || lng === -180 ? '180°' : `${Math.abs(lng)}°${lng > 0 ? 'E' : 'W'}`
    FINE.push({ text: txt, color: COLORS.lng, pos: atFine(lng, 4) })
  })
  FINE.forEach(({ text, color, pos }) => {
    const sp = makeTextSprite(text, color, labelHFine, { weight: 400, opacity: 0.78 })
    sp.position.copy(pos)
    g.add(sp)
  })

  g.userData = { labels: LABELS.length + FINE.length }
  return g
}
