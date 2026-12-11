<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import * as THREE from 'three'
import TWEEN from '@tweenjs/tween.js'
import SceneView from '@/components/SceneView/index.js'
import chinaGeo from './china.json'
import worldGeo from './world.json'
import {
  baseVertexShader,
  effect35Frag,
  boundaryFrag,
  moonVertexShader,
  moonFrag,
  flyLineVertexShader,
  flyLineSweepFrag,
  glowVertexShader,
  glowFrag,
  rimFrag,
  sweepShellVertexShader,
  sweepShellFrag,
  staticLineFrag,
  landSolidVertexShader,
  landSolidFrag,
} from './shaders.js'

const { t } = useI18n()

const container = ref(null)

let sceneView = null
let scene = null
let camera = null
let map = null
let earthGlow = null
let clouds = null

// ==================== 场景科技色调主题 ====================
// 每套主题派生：primary 主色（边线/光柱/rim/卫星次点）、secondary 卫星次色、
// hi 亮核高亮色、glow 大气壳色；inLine 进站（海外→深圳货站）冷色、outLine 出站（深圳货站→国内）色
const THEMES = [
  { key: 'cyan-green', name: '冰青绿', primary: 0x00ffc8, secondary: 0x2effa8, hi: 0xaaffee, glow: 0x00a884, line: 0x35ffb0, inLine: 0x3fd8ff, outLine: 0x35ffb0 },
  { key: 'cyan-blue', name: '冰青蓝', primary: 0x3fd8ff, secondary: 0x2ba7ff, hi: 0xb3ecff, glow: 0x12779e, line: 0x57c8ff, inLine: 0x9db8ff, outLine: 0x57c8ff },
  { key: 'purple', name: '科技紫', primary: 0xb06bff, secondary: 0x7a5cff, hi: 0xe6d2ff, glow: 0x5a2d8f, line: 0xc78bff, inLine: 0x7a5cff, outLine: 0xc78bff },
  { key: 'amber', name: '琥珀橙', primary: 0xffb02e, secondary: 0xff7a3c, hi: 0xffe9b3, glow: 0x8f5a12, line: 0xffc45e, inLine: 0x57c8ff, outLine: 0xffc45e },
]
const themeIndex = ref(0)

// 待换色的材质引用集合
let boundaryMats = []
let landMats = []
let inboundMats = []
let outboundMats = []
let beamMats = []
let spreadMats = []
let cityNodes = []
let moonMat = null
let rimMat = null
let glowMat = null
let sweepMat = null
// 主题切换补间状态：{ from, to, t }，t 从 0 走到 1
let themeTween = null

// 按主题批量刷新场景配色
const applyTheme = (theme) => {
  const toColor = (v) => new THREE.Color(v)
  boundaryMats.forEach((m) => {
    m.uniforms.lineColor.value = toColor(theme.primary)
    m.uniforms.hiColor.value = toColor(theme.hi)
  })
  inboundMats.forEach((m) => {
    m.uniforms.lineColor.value = toColor(theme.inLine)
    m.uniforms.hiColor.value = toColor(0xffffff)
  })
  outboundMats.forEach((m) => {
    m.uniforms.lineColor.value = toColor(theme.outLine)
    m.uniforms.hiColor.value = toColor(0xffffff)
  })
  // 陆地板块跟着主题走：蜂窝线用主色，侧壁用主题辉光色
  landMats.forEach((m) => {
    m.uniforms.hexColor.value = toColor(theme.primary)
    m.uniforms.sideColor.value = toColor(theme.glow)
  })
  beamMats.forEach((m) => m.color.set(theme.primary))
  spreadMats.forEach((m) => m.uniforms.color.value = toColor(theme.primary))
  if (moonMat) {
    moonMat.uniforms.color.value = toColor(theme.secondary)
    moonMat.uniforms.color1.value = toColor(theme.primary)
  }
  if (rimMat) rimMat.uniforms.rimColor.value = toColor(theme.primary)
  if (glowMat) glowMat.uniforms.glowColor.value = toColor(theme.glow)
  if (sweepMat) sweepMat.uniforms.sweepColor.value = toColor(theme.primary)
}

const switchTheme = (index) => {
  if (index === themeIndex.value) return
  const from = THEMES[themeIndex.value]
  themeIndex.value = index
  // 不直接刷色，交给帧循环补间，避免整屏瞬间跳色
  themeTween = { from, to: THEMES[index], t: 0 }
}

// 主题色补间：按 smoothstep 在两套配色之间插值，输出仍是 { primary, hi, ... } 这套字段
const THEME_COLOR_KEYS = ['primary', 'secondary', 'hi', 'glow', 'line', 'inLine', 'outLine']
const mixTheme = (from, to, t) => {
  const e = t * t * (3 - 2 * t)
  const out = { key: to.key, name: to.name }
  THEME_COLOR_KEYS.forEach((k) => {
    const c = new THREE.Color(from[k])
    out[k] = c.lerp(new THREE.Color(to[k]), e)
  })
  return out
}

// ==================== 城市点位数据 ====================
// type: hub 枢纽货站 / in 进站货源地（海外→深圳货站） / out 出站目的地（深圳货站→国内）
const cities = [
  { name: '深圳货站', type: 'hub', note: '跨境物流国内中转枢纽：承接海外入境货物，分拣清关后分拨发往国内各中心城市。', lon: 114.06, lat: 22.55, rotate: -Math.PI, size: 2.4, color: 0xffee00 },
  { name: '北京', type: 'out', note: '北京（Beijing），简称“京”，古称燕京、北平，是中华人民共和国的首都、直辖市、国家中心城市、超大城市，国务院批复确定的中国政治中心、文化中心、国际交往中心、科技创新中心。', lon: 116.3, lat: 39.9, rotate: -Math.PI },
  { name: '长沙', type: 'out', note: '长沙，别称星城，湖南省辖地级市、省会、特大城市，国务院批复确定的长江中游地区重要的中心城市、长株潭城市群中心城市。', lon: 112.58, lat: 28.12, rotate: -Math.PI },
  { name: '上海', type: 'out', note: '上海，简称“沪”或“申”，是中华人民共和国省级行政区、直辖市、国家中心城市、超大城市、上海大都市圈核心城市，国务院批复确定的中国国际经济、金融、贸易、航运、科技创新中心。', lon: 120.52, lat: 30.4, rotate: -Math.PI },
  { name: '重庆', type: 'out', note: '重庆，简称“渝”，别称山城，是中华人民共和国省级行政区、直辖市、国家中心城市、超大城市，国务院批复确定的国家重要的中心城市之一、长江上游地区经济中心、国家重要先进制造业中心、西部金融中心、西部国际综合交通枢纽和国际门户枢纽。', lon: 106.55, lat: 29.57, rotate: -Math.PI },
  { name: '武汉', type: 'out', note: '武汉，简称“汉”，别称江城，是湖北省省会，中部六省唯一的副省级市，特大城市，中国中部地区的中心城市，全国重要的工业基地、科教基地和综合交通枢纽，联勤保障部队机关驻地。', lon: 114.17, lat: 30.35, rotate: -Math.PI },
  { name: '莫斯科', type: 'in', note: '莫斯科（俄语：Москва；英语：Moscow），是俄罗斯联邦首都、莫斯科州首府。莫斯科是俄罗斯的政治、经济、文化、金融、交通中心以及最大的综合性城市，是一座国际化大都市。', lon: 37.35, lat: 55.45, rotate: -Math.PI },
  { name: '纽约', type: 'in', note: '纽约市（New York City，简称：NYC），位于美国纽约州东南部大西洋沿岸，是美国第一大城市及第一大港口，纽约都市圈为世界上最大的都市圈之一，与英国伦敦、中国香港并称为“纽伦港”（Nylonkong）。', lon: -73.86, lat: 40.85, rotate: Math.PI },
  { name: '东京', type: 'in', note: '东京（日文：東京；英语：Tokyo），日本首都，位于日本关东平原中部，是面向东京湾的国际大都市，日本三大都市圈之一东京都市圈的中心城市。', lon: 139.69, lat: 35.69, rotate: -Math.PI },
  { name: '伦敦', type: 'in', note: '伦敦，是大不列颠及北爱尔兰联合王国首都，世界金融中心，伦敦占全球外汇交易额的比重超过40%，与纽约和香港并称为“纽伦港”。', lon: 0.15, lat: 51.3, rotate: -Math.PI },
  { name: '巴基斯坦', type: 'in', note: '巴基斯坦伊斯兰共和国（乌尔都语：اسلامی جمہوریہ پاکستان，英语：Islamic Republic of Pakistan），简称“巴基斯坦”，意为“圣洁的土地”、“清真之国”，95%以上的居民信奉伊斯兰教，是一个多民族伊斯兰国家。国语为乌尔都语。', lon: 73.09, lat: 31.25, rotate: -Math.PI },
  { name: '新加坡', type: 'in', note: '新加坡共和国（英语：Republic of Singapore），简称新加坡，旧称新嘉坡、星洲或星岛，别称为狮城，是东南亚的一个岛国，政治体制实行议会共和制，首都为新加坡市。', lon: 103.49, lat: 1.21, rotate: -Math.PI },
  { name: '埃及', type: 'in', note: '阿拉伯埃及共和国（阿拉伯语：جمهوريّة مصرالعربيّة），简称“埃及”。位于非洲东北部，地处欧亚非三大洲的交通要冲，是大西洋与印度洋之间海上航线的捷径。', lon: 29.66, lat: 26.8, rotate: -Math.PI },
  { name: '意大利', type: 'in', note: '意大利共和国（意大利语：Repubblica Italiana；英语：The Republic of Italy），简称意大利（意大利语：Italia；英语：Italy），是一个欧洲国家，主要由南欧的亚平宁半岛及两个位于地中海中的岛屿西西里岛与撒丁岛所组成。国土面积为301333平方公里，人口6024万。', lon: 12.44, lat: 43.93, rotate: -Math.PI },
  { name: '澳大利亚', type: 'in', note: '澳大利亚联邦（英语：Commonwealth of Australia），简称“澳大利亚”，其领土面积769.2万平方公里，位于南太平洋和印度洋之间，四面环海，是世界上唯一国土覆盖一整个大陆的国家，因此也称“澳洲”。', lon: 133.28, lat: -25.16, rotate: -Math.PI },
  { name: '加拿大', type: 'in', note: '加拿大（英语/法语：Canada），位于北美洲北部。东临大西洋，西濒太平洋，西北部邻美国阿拉斯加州，南接美国本土，北靠北冰洋。', lon: -106.22, lat: 56.12, rotate: -Math.PI },
]

// ==================== 贴图地址 ====================
const TEX = {
  day: '/3d/earth/earth-day.jpg',
  clouds: '/3d/earth/clouds.jpg',
  lightray: '/3d/earth/lightray.jpg',
}

// ==================== 球面经纬度换算 ====================
const lgltToxyz = (lng, lat, radius) => {
  const theta = (90 + lng) * (Math.PI / 180)
  const phi = (90 - lat) * (Math.PI / 180)
  return new THREE.Vector3(100, 220, 20).setFromSpherical(new THREE.Spherical(radius, phi, theta))
}

// 城市飞线贝塞尔辅助
const getVCenter = (v1, v2) => v1.add(v2).divideScalar(2)
const getLenVcetor = (v1, v2, len) => {
  const length = v1.distanceTo(v2)
  return v1.lerp(v2, len / length)
}

// ==================== 边界轮廓管 ====================
// 从 GeoJSON 面几何（Polygon / MultiPolygon）提取外环折线，跳过内环孔洞
const extractBoundaryRings = (features) => {
  const rings = []
  features.forEach((f) => {
    const g = f.geometry
    if (!g) return
    if (g.type === 'MultiPolygon') {
      g.coordinates.forEach((poly) => rings.push(poly[0]))
    } else if (g.type === 'Polygon') {
      rings.push(g.coordinates[0])
    }
  })
  return rings
}

const buildBoundary = (features, options = {}) => {
  const {
    radius = 30.8,
    width = 0.12,
    phaseOffset = 0,
    opacity = 1,
    lineColor = 0x00ffc8,
    hiColor = 0xaaffee,
    speed = 0.18,
    count = 2,
    tail = 0.52,
    baseAlpha = 0.1,
    staticOnly = false,
  } = options
  const rings = extractBoundaryRings(features)
  rings.forEach((ring, index) => {
    if (!sceneView || ring.length < 3) return
    // 边界走 SceneView 的球面扁带：有真实宽度，不再是 1px 的 Line
    const geometry = sceneView.sphereRibbonGeometry(ring, radius, width, true)
    if (!geometry) return
    const material = new THREE.ShaderMaterial({
      uniforms: {
        lineColor: { value: new THREE.Color(lineColor) },
        hiColor: { value: new THREE.Color(hiColor) },
        iTime: { value: 0 },
        uSpeed: { value: speed },
        // phaseOffset 让不同图层（全球国界 / 中国省界）的流光错开节奏，不整块同步闪
        uPhase: { value: phaseOffset + index / Math.max(1, rings.length) },
        uCount: { value: count },
        uTail: { value: tail },
        uBase: { value: baseAlpha },
        uOpacity: { value: opacity },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      // 扁带是双向面片，绕序跟球面法线未必一致，必须双面渲染才不会被剔除掉
      side: THREE.DoubleSide,
      // 基础版图走静态线：不跑流光，避免整球密密麻麻地闪
      blending: staticOnly ? THREE.NormalBlending : THREE.AdditiveBlending,
      vertexShader: baseVertexShader,
      fragmentShader: staticOnly ? staticLineFrag : boundaryFrag,
    })
    boundaryMats.push(material)
    map.add(new THREE.Mesh(geometry, material))
  })
  return rings.length
}

// ==================== 陆地挤出块：真实厚度 + 蜂窝顶面 ====================
// 把陆地轮廓沿球面法线挤出成板块：顶面在外球面、侧壁连接内外两层。
// 顶面三角化在经纬度平面做（数据本身按 ±180 切开，可以安全平面化）；
// 三角形边长超过阈值时递归切分，否则跨几十度的大三角会以弦直接穿进球心，陆地整体"塌陷"
const buildLandSolid = (features, options = {}) => {
  const {
    outer = 30.2,
    baseColor = 0x04201d,
    hexColor = 0x00ffc8,
    sideColor = 0x0a4a44,
    // 经度方向 360°、Mercator 纵轴 550°，所以 y 方向格数取 x 的 550/360 = 1.53 倍，
    // 两个方向的格子边长才一样，六边形不会被压扁
    hexCount = [140, 214],
    hexWidth = 0.022,
    wallScale = 0.9,
    opacity = 0.72,
    maxEdge = 1.3,
    maxDepth = 5,
  } = options

  const positions = []
  const lonlats = []
  const sides = []
  const walls = []
  const indices = []

  const pushVertex = (lng, lat, radius, side, wallX = 0, wallY = 0) => {
    const p = lgltToxyz(lng, lat, radius)
    positions.push(p.x, p.y, p.z)
    lonlats.push(lng, lat)
    sides.push(side)
    walls.push(wallX, wallY)
    return positions.length / 3 - 1
  }

  const vecAt = (i) => new THREE.Vector3(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2])

  // 两顶点之间的经纬度中点（跨 ±180 时按最短路径插值），再投到外球面
  const pushMid = (ia, ib) => {
    const lng1 = lonlats[ia * 2]
    const lat1 = lonlats[ia * 2 + 1]
    const lng2 = lonlats[ib * 2]
    const lat2 = lonlats[ib * 2 + 1]
    let dlng = lng2 - lng1
    if (dlng > 180) dlng -= 360
    if (dlng < -180) dlng += 360
    // 中点不做 ±180 回绕：顶点可能已经落在 0~360 的连续坐标空间里，
    // 一回绕就会和邻接顶点分居两侧，三角形直接横穿地球
    const lng = lng1 + dlng / 2
    return pushVertex(lng, (lat1 + lat2) / 2, outer, 0)
  }

  const emitTriangle = (ia, ib, ic, depth) => {
    const a = vecAt(ia)
    const b = vecAt(ib)
    const c = vecAt(ic)
    const longest = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a))
    if (depth >= maxDepth || longest <= maxEdge) {
      indices.push(ia, ib, ic)
      return
    }
    const ab = pushMid(ia, ib)
    const bc = pushMid(ib, ic)
    const ca = pushMid(ic, ia)
    emitTriangle(ia, ab, ca, depth + 1)
    emitTriangle(ab, ib, bc, depth + 1)
    emitTriangle(ca, bc, ic, depth + 1)
    emitTriangle(ab, bc, ca, depth + 1)
  }

  // GeoJSON 环首尾同点，earcut 会当退化边处理，先去掉闭合点
  const openRing = (ring) => {
    if (!ring || ring.length < 4) return null
    const r = ring.slice()
    const first = r[0]
    const last = r[r.length - 1]
    if (first[0] === last[0] && first[1] === last[1]) r.pop()
    return r.length >= 3 ? r : null
  }

  // 逐点连续化：把环的经度展开成不回绕的数列。
  // 跨 ±180 的环只有在连续坐标里拓扑才是对的，earcut 才可能填对
  const unwrapChain = (ring) => {
    const out = []
    let prev = ring[0][0]
    ring.forEach(([lng, lat]) => {
      let d = lng - prev
      while (d > 180) d -= 360
      while (d < -180) d += 360
      prev += d
      out.push([prev, lat])
    })
    return out
  }

  features.forEach((f) => {
    const g = f && f.geometry
    if (!g) return
    const polys = g.type === 'MultiPolygon' ? g.coordinates : g.type === 'Polygon' ? [g.coordinates] : []
    polys.forEach((poly) => {
      const rawRing = openRing(poly[0])
      if (!rawRing) return
      const ring = unwrapChain(rawRing)

      let mn = Infinity
      let mx = -Infinity
      let latMn = Infinity
      let latMx = -Infinity
      ring.forEach(([lng, lat]) => {
        if (lng < mn) mn = lng
        if (lng > mx) mx = lng
        if (lat < latMn) latMn = lat
        if (lat > latMx) latMx = lat
      })

      // 环绕极点的环（南极整条陆地这种）：earcut 在平面上会填出一条横跨 360° 的长带，
      // 贴回球面就在极点附近折叠成一团。改成以极点为顶点的三角扇，逐段往极点扇
      // 绕极整带（南极）：数据本身就是"海岸线 + 贴着 -90 的底边"这种双线结构，
      // 平面三角化会折成横跨 360° 的假面，极点扇形又会因为底边和极点重合而空心。
      // 这里不给它生成面，南极只保留轮廓线（boundary 层单独画），不会出现错面
      if (mx - mn > 180 && (latMn < -80 || latMx > 80)) return

      // 其余多边形：孔洞整体平移，保证落在外环的经度范围内（否则 earcut 会拉穿海洋）
      const holes = poly
        .slice(1)
        .map((h) => {
          const hr = openRing(h)
          if (!hr) return null
          const hw = unwrapChain(hr)
          let hc = 0
          hw.forEach((p) => { hc += p[0] })
          hc /= hw.length
          let shift = 0
          if (hc < mn) shift = Math.ceil((mn - hc) / 360) * 360
          else if (hc > mx) shift = -Math.ceil((hc - mx) / 360) * 360
          return hw.map(([lng, lat]) => [lng + shift, lat])
        })
        .filter(Boolean)

      const contour = ring.map(([lng, lat]) => new THREE.Vector2(lng, lat))
      const holeContours = holes.map((h) => h.map(([lng, lat]) => new THREE.Vector2(lng, lat)))
      const faces = THREE.ShapeUtils.triangulateShape(contour, holeContours)
      if (!faces.length) return

      const topIdx = []
      ring.forEach(([lng, lat]) => topIdx.push(pushVertex(lng, lat, outer, 0)))
      holes.forEach((h) => h.forEach(([lng, lat]) => topIdx.push(pushVertex(lng, lat, outer, 0))))

      faces.forEach(([a, b, c]) => emitTriangle(topIdx[a], topIdx[b], topIdx[c], 0))
    })
  })

  if (!indices.length) return

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('aLonLat', new THREE.Float32BufferAttribute(lonlats, 2))
  geometry.setAttribute('aWall', new THREE.Float32BufferAttribute(walls, 2))
  geometry.setAttribute('aSide', new THREE.Float32BufferAttribute(sides, 1))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()

  const material = new THREE.ShaderMaterial({
    uniforms: {
      baseColor: { value: new THREE.Color(baseColor) },
      hexColor: { value: new THREE.Color(hexColor) },
      sideColor: { value: new THREE.Color(sideColor) },
      uHexCount: { value: new THREE.Vector2(hexCount[0], hexCount[1]) },
      uHexWidth: { value: hexWidth },
      // 侧壁每世界长度铺多少格，0.9 ≈ 和顶面一格的尺寸相当（顶面格约 1.1 个世界单位宽）
      uWallScale: { value: wallScale },
      uOpacity: { value: opacity },
    },
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    vertexShader: landSolidVertexShader,
    fragmentShader: landSolidFrag,
  })
  landMats.push(material)
  map.add(new THREE.Mesh(geometry, material))
}

// ==================== 地球双球 + 大气辉光 ====================
const buildEarth = () => {
  // 云层球
  const cloudsGeo = new THREE.SphereGeometry(30.2, 64, 64)
  const cloudsMat = new THREE.MeshPhongMaterial({
    color: 0xdfffee,
    transparent: true,
    depthWrite: true,
    alphaMap: new THREE.TextureLoader().load(TEX.clouds),
  })
  clouds = new THREE.Mesh(cloudsGeo, cloudsMat)
  map.add(clouds)

  // 地表球
  const dayGeo = new THREE.SphereGeometry(30, 64, 64)
  const dayMat = new THREE.MeshPhongMaterial({
    map: new THREE.TextureLoader().load(TEX.day),
    color: 0xb8e6d2,
    emissive: new THREE.Color(0x06281f),
  })
  const earth2 = new THREE.Mesh(dayGeo, dayMat)
  map.add(earth2)
  map.rotation.set(0.3, Math.PI / 1.15, 0.1)

  // 球体正面菲涅尔 rim 边缘光（中心透明、轮廓提亮，跟随地球自转）
  const rimMaterial = new THREE.ShaderMaterial({
    uniforms: {
      rimColor: { value: new THREE.Color(0x00ffc8) },
      uPower: { value: 2.6 },
      uOpacity: { value: 0.28 },
    },
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    vertexShader: glowVertexShader,
    fragmentShader: rimFrag,
  })
  const rimMesh = new THREE.Mesh(new THREE.SphereGeometry(30.35, 64, 64), rimMaterial)
  rimMesh.renderOrder = 10
  map.add(rimMesh)
  rimMat = rimMaterial

  // 外层光波罩：一道光带沿纬度从下往上循环扫过，带余辉拖尾
  const sweepMaterial = new THREE.ShaderMaterial({
    uniforms: {
      sweepColor: { value: new THREE.Color(0x00ffc8) },
      iTime: { value: 0 },
      uSpeed: { value: 0.16 },
      uBandWidth: { value: 0.045 },
      uTrailDecay: { value: 7.0 },
      uOpacity: { value: 0.55 },
    },
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    vertexShader: sweepShellVertexShader,
    fragmentShader: sweepShellFrag,
  })
  const sweepMesh = new THREE.Mesh(new THREE.SphereGeometry(32.0, 64, 64), sweepMaterial)
  sweepMesh.renderOrder = 11
  map.add(sweepMesh)
  sweepMat = sweepMaterial

  // 大气辉光壳（世界空间 Fresnel 边缘发光）
  const glowMaterial = new THREE.ShaderMaterial({
    uniforms: {
      c: { type: 'f', value: 0.5 },
      p: { type: 'f', value: 8 },
      glowColor: { type: 'c', value: new THREE.Color(0x00a884) },
      uIntensity: { type: 'f', value: 2.0 },
      uOpacity: { type: 'f', value: 1 },
    },
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    vertexShader: glowVertexShader,
    fragmentShader: glowFrag,
  })
  glowMat = glowMaterial
  earthGlow = new THREE.Mesh(dayGeo.clone(), glowMaterial)
  earthGlow.position.set(map.position.x, map.position.y, map.position.z)
  earthGlow.scale.multiplyScalar(1.1)
  scene.add(earthGlow)
}

// ==================== 星空粒子 ====================
// 一圈球壳上的静态星点：半径 380~660（相机距球心 ~75，不会穿到球里，也不至于被远裁剪切掉）。
// 点用 gl_PointSize 定像素大小，不做距离衰减，远处也不会糊成一片；每颗星带自己的相位，慢慢呼吸
const createStars = () => {
  const COUNT = 2600
  const INNER = 240
  const OUTER = 460
  const positions = new Float32Array(COUNT * 3)
  const colors = new Float32Array(COUNT * 3)
  const sizes = new Float32Array(COUNT)
  const phases = new Float32Array(COUNT)
  const c = new THREE.Color()
  for (let i = 0; i < COUNT; i++) {
    // 球壳内均匀取点：先随机半径，再在球面上等面积取方向
    const r = INNER + Math.random() * (OUTER - INNER)
    const y = Math.random() * 2 - 1
    const theta = Math.random() * Math.PI * 2
    const s = Math.sqrt(1 - y * y)
    positions[i * 3] = r * s * Math.cos(theta)
    positions[i * 3 + 1] = r * y
    positions[i * 3 + 2] = r * s * Math.sin(theta)
    // 大部分是冷白，少数偏青/偏暖，避免一片死白
    const roll = Math.random()
    if (roll < 0.72) c.setRGB(0.86, 0.95, 1.0)
    else if (roll < 0.9) c.setRGB(0.62, 1.0, 0.92)
    else c.setRGB(1.0, 0.9, 0.7)
    c.multiplyScalar(0.7 + Math.random() * 0.3)
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
    sizes[i] = 1.6 + Math.random() * 2.4
    phases[i] = Math.random() * Math.PI * 2
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1))
  geometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1))
  const material = new THREE.ShaderMaterial({
    uniforms: { iTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      uniform float iTime;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vColor = aColor;
        // 每颗星按自己的相位呼吸，幅度不大，避免整片一起闪
        vTwinkle = 0.72 + 0.28 * sin(iTime * 1.6 + aPhase);
        gl_PointSize = aSize * vTwinkle;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        // 点精灵画成圆形，边缘软化，别出现方块
        float d = length(gl_PointCoord - vec2(0.5));
        float a = smoothstep(0.5, 0.12, d);
        gl_FragColor = vec4(vColor, a * 0.85 * vTwinkle);
      }
    `,
  })
  const stars = new THREE.Points(geometry, material)
  stars.frustumCulled = false
  scene.add(stars)
}

// ==================== 卫星轨迹流光环 ====================
// 地球半径 30；MEO 中轨高度取 21528 km（北斗 MEO），轨道半径约为地球半径的 4.375 倍，轨道环半径 ≈ 131.3
const EARTH_RADIUS = 30
const MEO_ALTITUDE_KM = 21528
const MEO_RATIO = (6378 + MEO_ALTITUDE_KM) / 6378
const createMoon = () => {
  const orbitRadius = EARTH_RADIUS * MEO_RATIO
  const curve = new THREE.EllipseCurve(0, 0, orbitRadius, orbitRadius, 0, 2 * Math.PI)
  const points = curve.getPoints(2000)
  const geometry = new THREE.BufferGeometry().setFromPoints(points)
  const index = []
  for (let i = 0; i < points.length; i++) index.push(i)
  geometry.setAttribute('index', new THREE.Float32BufferAttribute(index, 1))
  const material = new THREE.ShaderMaterial({
    uniforms: {
      iTime: { value: 0 },
      color: { value: new THREE.Color(0x2effa8) },
      color1: { value: new THREE.Color(0x00ffc8) },
    },
    side: 2,
    transparent: false,
    vertexShader: moonVertexShader,
    fragmentShader: moonFrag,
  })
  moonMat = material
  const mesh = new THREE.Points(geometry, material)
  mesh.rotateX(Math.PI / 2)
  map.add(mesh)
}

// ==================== 光柱扩散片 ====================
const createPlane = (size = 1.2, color = 0x00ffc8) => {
  const geometry = new THREE.CircleGeometry(size, 16)
  const material = new THREE.ShaderMaterial({
    uniforms: {
      iTime: { value: 0 },
      color: { value: new THREE.Color(color) },
    },
    side: 2,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: baseVertexShader,
    fragmentShader: effect35Frag,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.y = 2.8
  mesh.rotateX(Math.PI / 2)
  return mesh
}

// ==================== 航班信息面板 ====================
// dir: in 进站（海外→深圳货站）/ out 出站（深圳货站→国内）
const FLIGHTS = [
  { no: 'RU-2041', from: '莫斯科', to: '深圳货站', depart: '08:20', arrive: '22:15', dir: 'in' },
  { no: 'UA-867', from: '纽约', to: '深圳货站', depart: '09:05', arrive: '11:40(+1)', dir: 'in' },
  { no: 'NH-913', from: '东京', to: '深圳货站', depart: '10:40', arrive: '14:05', dir: 'in' },
  { no: 'BA-356', from: '伦敦', to: '深圳货站', depart: '11:15', arrive: '06:20(+1)', dir: 'in' },
  { no: 'PK-788', from: '巴基斯坦', to: '深圳货站', depart: '12:30', arrive: '18:50', dir: 'in' },
  { no: 'SQ-845', from: '新加坡', to: '深圳货站', depart: '13:20', arrive: '17:10', dir: 'in' },
  { no: 'MS-921', from: '埃及', to: '深圳货站', depart: '14:05', arrive: '23:30', dir: 'in' },
  { no: 'AZ-684', from: '意大利', to: '深圳货站', depart: '15:40', arrive: '09:10(+1)', dir: 'in' },
  { no: 'QF-79', from: '澳大利亚', to: '深圳货站', depart: '16:10', arrive: '00:35(+1)', dir: 'in' },
  { no: 'AC-562', from: '加拿大', to: '深圳货站', depart: '17:25', arrive: '13:50(+1)', dir: 'in' },
  { no: 'CZ-301', from: '深圳货站', to: '北京', depart: '09:10', arrive: '11:25', dir: 'out' },
  { no: 'CZ-308', from: '深圳货站', to: '长沙', depart: '10:30', arrive: '12:05', dir: 'out' },
  { no: 'MU-512', from: '深圳货站', to: '上海', depart: '11:40', arrive: '13:50', dir: 'out' },
  { no: 'CZ-315', from: '深圳货站', to: '重庆', depart: '13:15', arrive: '15:00', dir: 'out' },
  { no: 'MU-520', from: '深圳货站', to: '武汉', depart: '14:50', arrive: '16:35', dir: 'out' },
]

const panelVisible = ref(false)
const panelCity = ref(null)
const panelMode = ref('in')

const panelFlights = computed(() => {
  const c = panelCity.value
  if (!c) return []
  if (c.type === 'hub') return FLIGHTS.filter((f) => f.dir === panelMode.value)
  if (c.type === 'in') return FLIGHTS.filter((f) => f.dir === 'in' && f.from === c.name)
  return FLIGHTS.filter((f) => f.dir === 'out' && f.to === c.name)
})

const openPanel = (item) => {
  panelCity.value = item
  panelMode.value = item.type === 'out' ? 'out' : 'in'
  panelVisible.value = true
}

const switchPanelMode = (m) => { panelMode.value = m }

// ==================== 城市光柱 + 标签 + 飞线 ====================
const buildCities = () => {
  const hub = cities.find((c) => c.type === 'hub')
  const hubPos = lgltToxyz(hub.lon, hub.lat, 30.1)

  cities.forEach((item, index) => {
    // 城市标签（CSS3DObject）
    const el = document.createElement('div')
    el.className = 'city'
    el.innerText = item.name
    const css3Text = sceneView.createText({ element: el, type: '3d' })
    const labelPos = lgltToxyz(item.lon, item.lat, 30.1)
    css3Text.scale.set(0.03, 0.03, 0.03)
    css3Text.visible = false
    css3Text.position.set(labelPos.x, labelPos.y, labelPos.z)
    const coordVec3 = new THREE.Vector3(labelPos.x, labelPos.y, labelPos.z).normalize()
    const meshNormal = new THREE.Vector3(0, 0, 1)
    css3Text.quaternion.setFromUnitVectors(meshNormal, coordVec3)
    css3Text.lookAt(0, 0, 0)
    css3Text.rotateY(item.rotate)
    map.add(css3Text)

    // 光柱分组
    const group = new THREE.Group()
    // 光柱：高度 9（原来 6）。把几何整体下移半个高度，使底边正好落在球面点上，
    // 这样加高之后是往上长，不会有一半扎进球体里
    const beamGeo = new THREE.PlaneGeometry(1, 9, 32, 32)
    beamGeo.translate(0, -4.5, 0)
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x00ffc8,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      alphaMap: new THREE.TextureLoader().load(TEX.lightray),
    })
    beamMats.push(beamMat)
    const mesh = new THREE.Mesh(beamGeo, beamMat)
    const mesh1 = mesh.clone()
    mesh1.rotateY(Math.PI / 2)
    // 入场前先压扁隐藏，待飞入结束后错峰升起
    mesh.visible = false
    mesh.scale.set(1, 0, 1)
    mesh1.visible = false
    mesh1.scale.set(1, 0, 1)
    const mesh2 = createPlane(item.size, item.color)
    // createPlane 默认把盘往下压 2.8（group 的 +Y 朝球心），那是按锚点半径 33 摆的；
    // 锚点改到 30.05 之后这块会直接沉到球体里，得抬回到球面外侧
    mesh2.position.y = -0.15
    mesh2.visible = false
    if (!item.color) spreadMats.push(mesh2.material)
    group.add(mesh, mesh1, mesh2)
    cityNodes.push({ beam: [mesh, mesh1], plane: mesh2, label: css3Text })
    // 透明命中代理：光柱本体较细，放大可拾取范围，不参与渲染
    const hitProxy = new THREE.Mesh(
      new THREE.SphereGeometry(4.5, 8, 8),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, depthTest: false })
    )
    group.add(hitProxy)

    // 柱体已经整体下移到"底边在原点"，所以锚点直接落在球面上（半径 30.05），不能再放 33，
    // 否则整根柱子会悬在半空中
    const pos = lgltToxyz(item.lon, item.lat, 30.05)
    group.position.set(pos.x, pos.y, pos.z)
    const normal = new THREE.Vector3(pos.x, pos.y, pos.z).normalize()
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), normal)
    map.add(group)

    // hover 变色
    group.on('hover', () => {
      group.children.forEach((child) => {
        if (child.material.uniforms) child.material.uniforms.color.value = new THREE.Color(THEMES[themeIndex.value].hi)
        else child.material.color.set(THEMES[themeIndex.value].hi)
      })
    }, () => {
      group.children.forEach((child) => {
        if (child.material.uniforms) child.material.uniforms.color.value = new THREE.Color(THEMES[themeIndex.value].primary)
        else child.material.color.set(THEMES[themeIndex.value].primary)
      })
    })

    // click 弹出航班信息面板
    group.on('click', () => {
      openPanel(item)
    })

    // 物流链飞线：in 海外货源地 → 深圳货站（进站）；out 深圳货站 → 国内目的地（出站）
    if (item.type === 'in') {
      const { curve } = addLines(labelPos.clone(), hubPos.clone())
      flyLine(curve, 'in')
    } else if (item.type === 'out') {
      const { curve } = addLines(hubPos.clone(), labelPos.clone())
      flyLine(curve, 'out')
    }
  })
}

// 入场飞入结束后：光柱逐根错峰从地面升起，升起完成再亮出扩散片与标签
const RISE_DURATION = 600
const revealCities = () => {
  cityNodes.forEach((node, i) => {
    const delay = i * 90
    node.beam.forEach((b) => { b.visible = true; b.scale.set(1, 0, 1) })
    // 两根交叉光柱同步沿高度方向长起
    node.beam.forEach((b) => {
      new TWEEN.Tween(b.scale, true)
        .to({ y: 1 }, RISE_DURATION)
        .easing(TWEEN.Easing.Quintic.Out)
        .delay(delay)
        .start()
    })
    // 升起结束后亮出底部扩散片，标签由小放大渐显
    new TWEEN.Tween({ v: 0 }, true)
      .to({ v: 1 }, RISE_DURATION)
      .easing(TWEEN.Easing.Quintic.Out)
      .delay(delay)
      .onComplete(() => {
        node.plane.visible = true
        node.label.visible = true
        node.label.scale.set(0.015, 0.015, 0.015)
        new TWEEN.Tween(node.label.scale, true)
          .to({ x: 0.03, y: 0.03, z: 0.03 }, 300)
          .easing(TWEEN.Easing.Quintic.Out)
          .start()
      })
      .start()
  })

  // 物流飞线在点位升起后整体淡入
  const lineState = { o: 0 }
  new TWEEN.Tween(lineState, true)
    .to({ o: 1 }, 800)
    .easing(TWEEN.Easing.Quintic.Out)
    .delay(200)
    .onUpdate(() => {
      ;[...inboundMats, ...outboundMats].forEach((m) => {
        m.uniforms.uOpacity.value = lineState.o
      })
    })
    .start()
}

// 贝塞尔曲线
const addLines = (v0, v3) => {
  const angle = (v0.angleTo(v3) * 1.8) / Math.PI / 0.1
  const aLen = angle * 3.0
  const hLen = angle * angle * 100
  const p0 = new THREE.Vector3(0, 0, 0)
  const rayLine = new THREE.Ray(p0, getVCenter(v0.clone(), v3.clone()))
  const target = new THREE.Vector3(0, 0, 0)
  rayLine.at(1, target)
  rayLine.at(hLen / target.distanceTo(p0), target)

  const v1 = getLenVcetor(v0.clone(), target, aLen)
  const v2 = getLenVcetor(v3.clone(), target, aLen)

  const curve = new THREE.CubicBezierCurve3(v0, v1, v2, v3)
  return { curve }
}

// 路径飞线：type 为 'in' 进站（海外→深圳货站）/ 'out' 出站（深圳货站→国内）
const flyLine = (curve, type = 'out') => {
  const currentTheme = THEMES[themeIndex.value]
  const baseColor = type === 'in' ? currentTheme.inLine : currentTheme.outLine
  const bezierPoints = curve.getPoints(120)
  // 用 ShapePath 描述飞行轨迹（点列本身就是等分采样，取点传 1 不再二次细分）
  const sp = new THREE.ShapePath()
  sp.moveTo(bezierPoints[0].x, bezierPoints[0].y)
  for (let i = 1; i < bezierPoints.length; i++) sp.lineTo(bezierPoints[i].x, bezierPoints[i].y)
  const sampled = []
  sp.subPaths.forEach((sub) => sampled.push(...sub.getPoints(1)))
  // ShapePath 只保留 x/y，z 按序从原曲线采样点补回，保持球面 3D 轨迹
  const points = sampled.map((p, i) => new THREE.Vector3(p.x, p.y, bezierPoints[Math.min(i, bezierPoints.length - 1)].z))
  // Line 在 WebGL 里宽度锁死 1px，想要明显的粗光带就得生成带半径的管
  // TubeGeometry 自带的 uv.x 就是沿路径进度，流光片元不用改
  const geometry = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points),
    Math.max(16, points.length),
    0.08, // 飞线粗细（世界单位）
    6,
    false,
  )
  const material = new THREE.ShaderMaterial({
    uniforms: {
      iTime: { value: 0 },
      lineColor: { value: new THREE.Color(baseColor) },
      hiColor: { value: new THREE.Color(0xffffff) },
      uSpeed: { value: 0.25 },
      uOpacity: { value: 0 },
      uTail: { value: 0.55 },
      // 0 = 不翻转：光核沿曲线 uv 正向飞（起点→终点），拖尾自然甩在身后。
      // 之前给 1 会把整条光带反向跑，拖尾就跑到核的前面去了
      uReverse: { value: 0.0 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    vertexShader: flyLineVertexShader,
    fragmentShader: flyLineSweepFrag,
  })
  if (type === 'in') inboundMats.push(material)
  else outboundMats.push(material)
  map.add(new THREE.Mesh(geometry, material))
}

// ==================== 帧循环 ====================
let elapsed = 0
// 地球自转：目标角速度 0.012 rad/s ≈ 一圈 9 分钟，够慢才有"行星"的体量感
const SPIN_SPEED = 0.012
let spinCur = SPIN_SPEED
let spinHeld = false
const onFrame = (delta) => {
  if (!sceneView) return
  const dt = delta || 0.016
  elapsed += dt
  // 自转带惯性：手按住时地球"太沉"，转速慢慢刹停；松手后再慢慢回到巡航速度。
  // 时间常数 8（刹停）/ 2.2（回升）—— 刹得比起得慢，才像推一坨几万吨的石头
  const spinTarget = spinHeld ? 0 : SPIN_SPEED
  const k = 1 - Math.exp(-dt * (spinHeld ? 8 : 2.2))
  spinCur += (spinTarget - spinCur) * k
  if (map) map.rotation.y += spinCur * dt
  // 主题切换：0.7s 内把整套配色平滑插值过去
  if (themeTween) {
    themeTween.t = Math.min(1, themeTween.t + dt / 0.7)
    applyTheme(mixTheme(themeTween.from, themeTween.to, themeTween.t))
    if (themeTween.t >= 1) themeTween = null
  }
  scene.traverse((child) => {
    if (child.material && child.material.uniforms) {
      try { child.material.uniforms.iTime.value = elapsed } catch (e) { /* 忽略无 iTime 材质 */ }
    }
  })
}

onMounted(async () => {
  sceneView = new SceneView(container.value, {
    mode: '',
    bgColor: 0x020807,
    environment: false,
    shadowMapEnabled: false,
    floor: { enabled: false },
    floorReflection: { enabled: false },
    fog: { enabled: false },
    hemiLight: { enabled: false },
    ambLight: { enabled: true, color: 0x484848, intensity: 0.5 },
    dirLight: { enabled: true, color: 0xffffff, intensity: 0.5, position: { x: 0, y: 60, z: 100 }, castShadow: false },
    control: {
      enabled: true,
      // 地球是"物件浏览"，用 OrbitControls（左键旋转、右键平移）；
      // 其它页面不传则仍是 MapControls
      type: 'orbit',
      enableDamping: true,
      dampingFactor: 0.3,
      enableRotate: true,
      enableZoom: true,
      enablePan: true,
      autoRotate: false,
      autoRotateSpeed: -0.2,
      minPolarAngle: 0,
      minDistance: 32,
      maxDistance: 180,
      maxPolarAngle: Math.PI,
      // 右键平移限制在球心周围的 ±8 立方体内：
      // 地球半径 30、相机在 75，允许小幅偏摆取景，但不会把球推出画面
      panLimit: {
        enabled: true,
        min: { x: -12, y: -12, z: -12 },
        max: { x: 12, y: 12, z: 12 },
      },
    },
    postProcessing: {
      enabled: true,
      bloom: { enabled: true, strength: 0.25, radius: 0.2, threshold: 0.5 },
      gtao: { enabled: false },
      vignette: { enabled: true },
    },
  })

  scene = sceneView.scene
  camera = sceneView.camera

  // OrbitControls 默认就是左键旋转、右键平移；这里显式写一遍免得后续换控制器类型时键位错乱
  if (sceneView.controls) {
    sceneView.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    }
    // 笨重感三件套：
    // rotateSpeed 压到 0.32 —— 鼠标划过同样距离，地球只挪一点点，像推带阻尼的重物
    // dampingFactor 0.07 —— 松手后还会顺着惯性磨几秒才停，不会"啪"一下钉住
    // zoomSpeed 0.5 —— 拉近拉远也慢半拍
    sceneView.controls.rotateSpeed = 0.32
    sceneView.controls.dampingFactor = 0.07
    sceneView.controls.zoomSpeed = 0.5
    // 按住时自转刹停，松手后缓慢回升（惯性交给 onFrame 里的指数插值）
    sceneView.controls.addEventListener('start', () => { spinHeld = true })
    sceneView.controls.addEventListener('end', () => { spinHeld = false })
  }

  map = new THREE.Group()
  scene.add(map)

  buildEarth()
  // 全球陆地：挤出成有厚度的板块，顶面铺蜂窝网格
  buildLandSolid(worldGeo.features)
  // 全球陆地轮廓：静态扁带，同蜂窝高度；颜色跟蜂窝线取同一个压暗色值 0x008c6e
  buildBoundary(worldGeo.features, {
    radius: 30.5,
    width: 0.05,
    opacity: 0.45,
    lineColor: 0x008c6e,
    hiColor: 0x008c6e,
    staticOnly: true,
  })
  // 省级 / 国内边界：粗一档、抬高，压在蜂窝和海岸线上面
  buildBoundary(chinaGeo.features, { radius: 30.5, width: 0.1, baseAlpha: 0.25 })
  createStars()
  createMoon()
  buildCities()
  applyTheme(THEMES[themeIndex.value])

  // 开场飞入：相机对准深圳货站所在球面方向，注视球心
  const hub = cities.find((c) => c.type === 'hub')
  const szLocal = lgltToxyz(hub.lon, hub.lat, 30.1)
  map.updateMatrixWorld(true)
  const szDir = map.localToWorld(szLocal.clone()).normalize()
  const camEnd = { x: szDir.x * 75, y: szDir.y * 75, z: szDir.z * 75 }
  camera.position.set(0, 320, 300)

  sceneView.animateCallback = onFrame
  sceneView.start()

  // 入场飞入结束后，点位光柱错峰升起、标签渐显
  await sceneView.flyTo(camera.position, camEnd, 2500)
  revealCities()
})

onUnmounted(() => {
  if (sceneView) {
    sceneView.clear()
    sceneView = null
  }
  scene = null
  camera = null
  map = null
  earthGlow = null
  clouds = null
  boundaryMats = []
  landMats = []
  inboundMats = []
  outboundMats = []
  beamMats = []
  spreadMats = []
  cityNodes = []
  moonMat = null
  rimMat = null
  glowMat = null
  sweepMat = null
})
</script>

<template>
  <div class="earth-home">
    <div ref="container" class="earth-view"></div>

    <div v-if="panelVisible && panelCity" class="flight-panel">
      <div class="fp-header">
        <span class="fp-title">{{ panelCity.name }}</span>
        <button class="fp-close" @click="panelVisible = false">×</button>
      </div>

      <div v-if="panelCity.type === 'hub'" class="fp-tabs">
        <button
          class="fp-tab"
          :class="{ active: panelMode === 'in' }"
          @click="switchPanelMode('in')"
        >{{ t('earthScene.tabIn') }}</button>
        <button
          class="fp-tab"
          :class="{ active: panelMode === 'out' }"
          @click="switchPanelMode('out')"
        >{{ t('earthScene.tabOut') }}</button>
      </div>

      <table class="fp-table">
        <thead>
          <tr>
            <th>{{ t('earthScene.colNo') }}</th>
            <th>{{ t('earthScene.colFrom') }}</th>
            <th>{{ t('earthScene.colTo') }}</th>
            <th>{{ t('earthScene.colDepart') }}</th>
            <th>{{ t('earthScene.colArrive') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="f in panelFlights" :key="f.no">
            <td>{{ f.no }}</td>
            <td>{{ f.from }}</td>
            <td>{{ f.to }}</td>
            <td>{{ f.depart }}</td>
            <td>{{ f.arrive }}</td>
          </tr>
          <tr v-if="panelFlights.length === 0">
            <td colspan="5" class="fp-empty">{{ t('earthScene.empty') }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="theme-panel">
      <button
        v-for="(theme, i) in THEMES"
        :key="theme.key"
        class="theme-dot"
        :class="{ active: i === themeIndex }"
        :style="{ backgroundColor: '#' + theme.primary.toString(16).padStart(6, '0') }"
        :title="t(`earthScene.themes.${theme.key}`)"
        @click="switchTheme(i)"
      ></button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.earth-home {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;

  .earth-view {
    width: 100%;
    height: 100%;
  }

  .flight-panel {
    position: absolute;
    top: 16px;
    left: 16px;
    z-index: 20;
    width: 300px;
    background: rgba(2, 16, 13, 0.72);
    border: 1px solid rgba(0, 255, 200, 0.28);
    border-radius: 12px;
    backdrop-filter: blur(8px);
    color: #fff;
    overflow: hidden;

    .fp-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 14px;
      border-bottom: 1px solid rgba(0, 255, 200, 0.18);
    }

    .fp-title { font-size: 15px; font-weight: 600; }

    .fp-close {
      background: none;
      border: none;
      color: #fff;
      font-size: 18px;
      cursor: pointer;
      opacity: 0.7;
      line-height: 1;
    }
    .fp-close:hover { opacity: 1; }

    .fp-tabs {
      display: flex;
      gap: 8px;
      padding: 10px 14px 0;
    }

    .fp-tab {
      padding: 4px 14px;
      border-radius: 8px;
      cursor: pointer;
      border: 1px solid rgba(0, 255, 200, 0.3);
      background: transparent;
      color: #aaffee;
      font-size: 12px;
    }
    .fp-tab.active {
      background: rgba(0, 255, 200, 0.18);
      color: #fff;
      border-color: #00ffc8;
    }

    .fp-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
      margin-top: 10px;
    }
    .fp-table th,
    .fp-table td {
      padding: 7px 10px;
      text-align: left;
    }
    .fp-table th {
      color: #aaffee;
      opacity: 0.8;
      font-weight: 500;
    }
    .fp-table tbody tr {
      border-top: 1px solid rgba(0, 255, 200, 0.12);
    }
    .fp-empty {
      text-align: center;
      opacity: 0.6;
    }
  }

  .theme-panel {
    position: absolute;
    top: 16px;
    right: 16px;
    z-index: 20;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 12px;
    background: rgba(2, 16, 13, 0.55);
    border: 1px solid rgba(0, 255, 200, 0.25);
    border-radius: 10px;
    backdrop-filter: blur(6px);
  }

  .theme-dot {
    width: 16px;
    height: 16px;
    padding: 0;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.35);
    cursor: pointer;
    transition: transform 0.2s ease, box-shadow 0.2s ease;

    &:hover {
      transform: scale(1.15);
    }

    &.active {
      transform: scale(1.2);
      box-shadow: 0 0 10px currentColor;
    }
  }
}
</style>

<style lang="scss">
.city {
  padding: 0 5px;
  line-height: 16px;
  font-size: 12px;
  color: #fff;
}
</style>
