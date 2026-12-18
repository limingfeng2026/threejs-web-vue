<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'
import * as THREE from 'three'
import { useI18n } from 'vue-i18n'
import * as CANNON from 'cannon-es'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import SceneView from '@/components/SceneView/index.js'
import {
  INSTS, INST_MAP, CAT_LABEL, VESSEL_IDS, FLAME_IDS, REAL_SIZE,
  STICKER_IDS, STICKER_CFG, MODEL_URL,
  RULE_MAP, BLOCK_MAP, REAGENTS, RG_MAP, REACTION_MAP,
} from './labModel'

const { t } = useI18n()
const container = ref(null)
const toast = reactive({ text: '', kind: '', on: false })
const selected = ref([])
const query = ref('')
const searchEl = ref(null)

let sceneView = null
let scene = null
let camera = null
let controls = null
let renderer = null
// SwiftShader/llvmpipe 等软件 GL 下物理透射会发白，需要降级
let softwareGL = false
let itemsGroup = null
let debrisGroup = null
let reagentCabGroup = null
const debris = []
const breakQueue = []
let cabinetItems = []
let drag = null
let ray = new THREE.Raycaster()
let ndc = new THREE.Vector2()

const items = []
let uidN = 0
const objectOf = new WeakMap()
const HD_GLASS_IDS = new Set(INSTS.filter((i) => i.mat === 'glass').map((i) => i.id))

/** 旧 GLB 多为低分段非索引几何，焊接后重算法线可减轻玻璃折面感 */
function smoothGlassGeometry(o) {
  const g = o.geometry
  if (!g || g.userData.smoothGlass) return
  try {
    const merged = mergeVertices(g, 1e-5)
    merged.computeVertexNormals()
    merged.userData.smoothGlass = true
    o.geometry = merged
  } catch {
    g.userData.smoothGlass = true
  }
}

const COLS = 10
const ROWS = 5
const CELL = { w: 0.3, h: 0.245, d: 0.22 }
const SHELF_T = 0.024
const CAB = { w: COLS * CELL.w + 0.12, h: ROWS * CELL.h + 0.12 }
const CAB_Y = 1.95
const CAB_Z = -0.72
const BENCH = { w: 3.4, d: 0.78, h: 0.88, z: -0.55 }
const BENCH_TOP_T = 0.04
const RG_CAB = { w: 0.92, h: 1.12, d: 0.26, x: 3.455, y: 1.62, z: -0.43, rows: 5, cols: 6 }
const BENCH_Y = BENCH.h + BENCH_TOP_T
/** 房间内壁边界：相机与观察目标都不能越界 */
const ROOM = { minX: -3.6, maxX: 3.6, minZ: -1.1, maxZ: 4.1, h: 3.6 }

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const grp = () => new THREE.Group()

/** 程序化 PBR 底纹：木纹 / 墙面颗粒 / 台面防火板，避免大块纯色的塑料感 */
function canvasTex(size, draw, repeatX = 1, repeatY = 1) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = size
  const ctx = cv.getContext('2d')
  draw(ctx, size)
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 8
  return tex
}

function noiseDots(ctx, s, n, alpha, light = true) {
  for (let i = 0; i < n; i++) {
    const v = light ? 255 : 0
    ctx.fillStyle = `rgba(${v},${v},${v},${Math.random() * alpha})`
    ctx.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 2, 1 + Math.random() * 2)
  }
}

const woodTex = canvasTex(512, (ctx, s) => {
  const grad = ctx.createLinearGradient(0, 0, s, 0)
  grad.addColorStop(0, '#6e452b')
  grad.addColorStop(0.5, '#83573a')
  grad.addColorStop(1, '#6b4228')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, s, s)
  // 纵向木纹：深浅波浪线
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * s
    ctx.strokeStyle = `rgba(${40 + Math.random() * 40},${24 + Math.random() * 22},${12 + Math.random() * 14},${0.12 + Math.random() * 0.22})`
    ctx.lineWidth = 0.6 + Math.random() * 2.4
    ctx.beginPath()
    ctx.moveTo(x, 0)
    for (let y = 0; y <= s; y += 32) {
      ctx.lineTo(x + Math.sin(y * 0.02 + i) * (4 + Math.random() * 5), y)
    }
    ctx.stroke()
  }
  // 少量木节
  for (let k = 0; k < 5; k++) {
    const x = Math.random() * s
    const y = Math.random() * s
    for (let r = 14; r > 2; r -= 3) {
      ctx.strokeStyle = `rgba(46,26,14,${0.1 + (14 - r) * 0.012})`
      ctx.beginPath()
      ctx.ellipse(x, y, r * 0.7, r * 1.5, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
  }
  noiseDots(ctx, s, 2600, 0.05, false)
}, 1.6, 1.6)

const wallTex = canvasTex(512, (ctx, s) => {
  ctx.fillStyle = '#d4dde3'
  ctx.fillRect(0, 0, s, s)
  noiseDots(ctx, s, 9000, 0.045, true)
  noiseDots(ctx, s, 7000, 0.05, false)
  // 轻微竖向墙板分缝
  ctx.strokeStyle = 'rgba(120,138,150,0.10)'
  ctx.lineWidth = 2
  for (let x = 0; x <= s; x += 128) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, s); ctx.stroke()
  }
}, 6, 2.4)

const floorTex = canvasTex(512, (ctx, s) => {
  ctx.fillStyle = '#8b98a1'
  ctx.fillRect(0, 0, s, s)
  noiseDots(ctx, s, 14000, 0.05, true)
  noiseDots(ctx, s, 10000, 0.06, false)
  // PVC 地胶板缝
  ctx.strokeStyle = 'rgba(60,72,80,0.18)'
  ctx.lineWidth = 3
  ctx.strokeRect(1.5, 1.5, s - 3, s - 3)
}, 7, 10)

const benchTex = canvasTex(512, (ctx, s) => {
  ctx.fillStyle = '#2c3a45'
  ctx.fillRect(0, 0, s, s)
  // 防火板细密颗粒与横向拉丝
  noiseDots(ctx, s, 12000, 0.06, true)
  for (let i = 0; i < 220; i++) {
    ctx.strokeStyle = `rgba(180,205,220,${Math.random() * 0.05})`
    ctx.lineWidth = 1
    const y = Math.random() * s
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(s, y + (Math.random() - 0.5) * 4)
    ctx.stroke()
  }
}, 3, 1)

const MAT = {
  wood: new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.62, metalness: 0.05 }),
  benchTop: new THREE.MeshStandardMaterial({ map: benchTex, roughness: 0.24, metalness: 0.34 }),
  wall: new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.94, metalness: 0.02 }),
  floor: new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.32, metalness: 0.14 }),
  ceiling: new THREE.MeshStandardMaterial({ color: 0xe8eef2, roughness: 0.9, metalness: 0.02 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x9aa7b2, roughness: 0.3, metalness: 0.82 }),
}

/** 器材模型原型：id -> 已加载的 GLB 场景 */
const proto = new Map()
const loading = reactive({ done: false, n: 0, total: INSTS.length })

const REACTIONS_MAP = REACTION_MAP

/* ---------- 提示 ---------- */
let toastTimer = 0
function showToast(text, kind = '') {
  toast.text = text
  toast.kind = kind
  toast.on = true
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.on = false), 3200)
}

/* ---------- 房间（四面墙） / 器材柜 / 实验台 ---------- */
function windowViewTexture() {
  const cv = document.createElement('canvas')
  cv.width = 512
  cv.height = 320
  const ctx = cv.getContext('2d')
  const sky = ctx.createLinearGradient(0, 0, 0, 320)
  sky.addColorStop(0, '#9fc9e8')
  sky.addColorStop(0.62, '#dcecf6')
  sky.addColorStop(1, '#b9cfbd')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 512, 320)
  ctx.fillStyle = 'rgba(255,255,255,.72)'
  for (const [x, y, rx] of [[92, 72, 46], [260, 54, 58], [402, 96, 42]]) {
    ctx.beginPath()
    ctx.ellipse(x, y, rx, 18, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#8fa6ad'
  for (let x = 18; x < 512; x += 58) ctx.fillRect(x, 178 + (x % 3) * 12, 38, 92)
  ctx.fillStyle = '#78957c'
  ctx.fillRect(0, 260, 512, 60)
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function buildRoom() {
  const w = ROOM.maxX - ROOM.minX
  const d = ROOM.maxZ - ROOM.minZ
  const cx = (ROOM.minX + ROOM.maxX) / 2
  const cz = (ROOM.minZ + ROOM.maxZ) / 2

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), MAT.floor)
  floor.rotation.x = -Math.PI / 2
  floor.position.set(cx, 0, cz)
  floor.receiveShadow = true
  floor.name = 'chem-floor'
  scene.add(floor)

  const addPlane = (sw, sh, mat, x, y, z, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), mat)
    m.position.set(x, y, z)
    m.rotation.y = ry
    m.receiveShadow = true
    scene.add(m)
    return m
  }
  addPlane(w, ROOM.h, MAT.wall, cx, ROOM.h / 2, ROOM.minZ, 0)
  addPlane(w, ROOM.h, MAT.wall, cx, ROOM.h / 2, ROOM.maxZ, Math.PI)
  addPlane(d, ROOM.h, MAT.wall, ROOM.maxX, ROOM.h / 2, cz, -Math.PI / 2)

  // 左墙按门、窗洞口拆成墙片，避免整面墙把洞口堵死
  const leftX = ROOM.minX
  const leftPiece = (z1, z2, y1, y2) => addPlane(
    z2 - z1, y2 - y1, MAT.wall,
    leftX, (y1 + y2) / 2, (z1 + z2) / 2, Math.PI / 2,
  )
  const door = { z1: 2.25, z2: 3.2, y2: 2.18 }
  const win = { z1: -0.9, z2: 0.72, y1: 1.18, y2: 2.32 }
  leftPiece(ROOM.minZ, win.z1, 0, ROOM.h)
  leftPiece(win.z2, door.z1, 0, ROOM.h)
  leftPiece(door.z2, ROOM.maxZ, 0, ROOM.h)
  leftPiece(win.z1, win.z2, 0, win.y1)
  leftPiece(win.z1, win.z2, win.y2, ROOM.h)
  leftPiece(door.z1, door.z2, door.y2, ROOM.h)

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(w, d), MAT.ceiling)
  ceiling.rotation.x = Math.PI / 2
  ceiling.position.set(cx, ROOM.h, cz)
  ceiling.receiveShadow = true
  scene.add(ceiling)

  const box = (bw, bh, bd, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat)
    m.position.set(x, y, z)
    m.castShadow = true
    m.receiveShadow = true
    scene.add(m)
    return m
  }

  const frameMat = new THREE.MeshStandardMaterial({ color: 0xe8eef2, roughness: 0.42, metalness: 0.12 })
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x31546d, roughness: 0.48, metalness: 0.08 })
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xb9dcf2, roughness: 0.08, metalness: 0,
    transparent: true, opacity: 0.34, depthWrite: false,
  })

  // 门和门框
  const doorZ = (door.z1 + door.z2) / 2
  box(0.05, 2.08, door.z2 - door.z1 - 0.08, doorMat, leftX + 0.035, 1.04, doorZ)
  box(0.1, 2.22, 0.08, frameMat, leftX + 0.045, 1.11, door.z1)
  box(0.1, 2.22, 0.08, frameMat, leftX + 0.045, 1.11, door.z2)
  box(0.1, 0.1, door.z2 - door.z1 + 0.14, frameMat, leftX + 0.045, door.y2 + 0.03, doorZ)
  box(0.014, 0.48, 0.32, glassMat, leftX + 0.066, 1.58, doorZ)
  box(0.04, 0.035, 0.15, MAT.metal, leftX + 0.085, 1.04, door.z1 + 0.18)

  // 窗：外景、玻璃、窗框和中梃
  const winZ = (win.z1 + win.z2) / 2
  const winY = (win.y1 + win.y2) / 2
  const outside = new THREE.Mesh(
    new THREE.PlaneGeometry(win.z2 - win.z1 - 0.04, win.y2 - win.y1 - 0.04),
    new THREE.MeshBasicMaterial({ map: windowViewTexture() }),
  )
  outside.rotation.y = Math.PI / 2
  outside.position.set(leftX - 0.02, winY, winZ)
  scene.add(outside)
  box(0.014, win.y2 - win.y1 - 0.06, win.z2 - win.z1 - 0.06, glassMat, leftX + 0.03, winY, winZ)
  box(0.09, 0.08, win.z2 - win.z1 + 0.14, frameMat, leftX + 0.05, win.y1, winZ)
  box(0.09, 0.08, win.z2 - win.z1 + 0.14, frameMat, leftX + 0.05, win.y2, winZ)
  box(0.09, win.y2 - win.y1 + 0.08, 0.08, frameMat, leftX + 0.05, winY, win.z1)
  box(0.09, win.y2 - win.y1 + 0.08, 0.08, frameMat, leftX + 0.05, winY, win.z2)
  box(0.075, win.y2 - win.y1 - 0.06, 0.045, frameMat, leftX + 0.055, winY, winZ)
  box(0.075, 0.045, win.z2 - win.z1 - 0.06, frameMat, leftX + 0.055, winY, winZ)
  box(0.18, 0.05, win.z2 - win.z1 + 0.2, frameMat, leftX + 0.08, win.y1 - 0.055, winZ)

  // 腰线和踢脚线避开门洞
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0x6f8aa0, transparent: true, opacity: 0.42 })
  const stripe = (sw, x, z, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, 0.018), stripeMat)
    m.position.set(x, 0.92, z)
    m.rotation.y = ry
    scene.add(m)
  }
  stripe(w, cx, ROOM.minZ + 0.002, 0)
  stripe(w, cx, ROOM.maxZ - 0.002, Math.PI)
  stripe(d, ROOM.maxX - 0.002, cz, -Math.PI / 2)
  stripe(door.z1 - ROOM.minZ, leftX + 0.002, (ROOM.minZ + door.z1) / 2, Math.PI / 2)
  stripe(ROOM.maxZ - door.z2, leftX + 0.002, (door.z2 + ROOM.maxZ) / 2, Math.PI / 2)

  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x5d6d78, roughness: 0.62, metalness: 0.1 })
  const skirt = (sw, x, z, ry) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.12, 0.02), skirtMat)
    m.position.set(x, 0.06, z)
    m.rotation.y = ry
    scene.add(m)
  }
  skirt(w, cx, ROOM.minZ + 0.01, 0)
  skirt(w, cx, ROOM.maxZ - 0.01, 0)
  skirt(d, ROOM.maxX - 0.01, cz, -Math.PI / 2)
  skirt(door.z1 - ROOM.minZ, leftX + 0.01, (ROOM.minZ + door.z1) / 2, Math.PI / 2)
  skirt(ROOM.maxZ - door.z2, leftX + 0.01, (door.z2 + ROOM.maxZ) / 2, Math.PI / 2)

  // 顶灯灯片，屋顶放大后保留空间层次
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xf4fbff })
  box(1.15, 0.025, 0.3, lampMat, cx, ROOM.h - 0.025, 0.55)
  box(1.15, 0.025, 0.3, lampMat, cx, ROOM.h - 0.025, 2.35)

  return floor
}

function cellPos(col, row) {
  return V(
    -CAB.w / 2 + CELL.w * (col + 0.5) + 0.012,
    CAB_Y + CAB.h / 2 - CELL.h * (row + 1),
    CAB_Z + 0.01,
  )
}

/* ---------- 器材模型（Blender 导出的 GLB） ---------- */
/** 名称贴纸纹理缓存：同一种器材共用一张 CanvasTexture */
const stickerTexCache = new Map()
const cabLabelTexCache = new Map()
const reagentLabelTexCache = new Map()
const reagentCapMatCache = new Map()
const reagentContentMatCache = new Map()
const RG_CAP_COLORS = {
  酸: 0xb8403a, 碱: 0x2f6ea8, 盐: 0xd8d2c2, 指示剂: 0x7a42a8,
  '单质/氧化物': 0x59636e, 有机: 0xc78a2d, 其他: 0x6b8e9e,
}

function stickerTexture(name) {
  if (stickerTexCache.has(name)) return stickerTexCache.get(name)
  const W = 330
  const H = 230
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')
  // 33×23mm 红框标签：白底 + 外层切角红框 + 内层圆角框
  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = '#fbfaf4'
  roundRect(ctx, 10, 10, W - 20, H - 20, 26)
  ctx.fill()
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#e0453c'
  ctx.lineWidth = 12
  roundRect(ctx, 16, 16, W - 32, H - 32, 22)
  ctx.stroke()
  ctx.lineWidth = 5
  roundRect(ctx, 34, 34, W - 68, H - 68, 14)
  ctx.stroke()
  // 名称居中，字多就缩
  ctx.fillStyle = '#c5362e'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  let fs = 78
  do {
    ctx.font = `700 ${fs}px "Microsoft YaHei", "PingFang SC", sans-serif`
    fs -= 4
  } while (ctx.measureText(name).width > W - 110 && fs > 34)
  ctx.fillText(name, W / 2, H / 2 + 4)
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  stickerTexCache.set(name, tex)
  return tex
}

function cabinetLabelTexture(name) {
  if (cabLabelTexCache.has(name)) return cabLabelTexCache.get(name)
  const W = 640
  const H = 160
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')
  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = '#f8fcff'
  roundRect(ctx, 8, 10, W - 16, H - 20, 28)
  ctx.fill()
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#08a999'
  ctx.lineWidth = 12
  roundRect(ctx, 16, 18, W - 32, H - 36, 24)
  ctx.stroke()
  ctx.fillStyle = '#0d2433'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  let fs = 98
  do {
    ctx.font = `800 ${fs}px "Microsoft YaHei", "PingFang SC", sans-serif`
    fs -= 4
  } while (ctx.measureText(name).width > W - 70 && fs > 52)
  ctx.fillText(name, W / 2, H / 2 + 5)
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  cabLabelTexCache.set(name, tex)
  return tex
}

function reagentLabelTexture(r) {
  if (reagentLabelTexCache.has(r.id)) return reagentLabelTexCache.get(r.id)
  const W = 256
  const H = 160
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')
  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = '#fbfaf2'
  roundRect(ctx, 8, 8, W - 16, H - 16, 18)
  ctx.fill()
  ctx.fillStyle = '#2378b8'
  roundRect(ctx, 8, 8, W - 16, 34, 18)
  ctx.fill()
  ctx.fillRect(8, 26, W - 16, 16)
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '700 24px "Microsoft YaHei", sans-serif'
  ctx.fillText(r.cat, W / 2, 26)
  ctx.fillStyle = '#172635'
  let fs = r.f.length > 7 ? 34 : 44
  do {
    ctx.font = `800 ${fs}px "Microsoft YaHei", sans-serif`
    fs -= 3
  } while (ctx.measureText(r.f).width > W - 34 && fs > 22)
  ctx.fillText(r.f, W / 2, 88)
  ctx.fillStyle = '#536777'
  ctx.font = '600 22px "Microsoft YaHei", sans-serif'
  ctx.fillText(r.name.length > 6 ? r.name.slice(0, 6) : r.name, W / 2, 128)
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  reagentLabelTexCache.set(r.id, tex)
  return tex
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** 贴纸沿真实网格投影，只留极小抬升避免 z-fighting */
const DECAL_OFFSET = 0.00055
const decalRay = new THREE.Raycaster()

function isDecalHitObject(object) {
  if (!object?.isMesh || object.name === 'pick-proxy' || object.name.includes('sticker')) return false
  let node = object
  while (node) {
    if (!node.visible) return false
    node = node.parent
  }
  return true
}

function conformingStickerGeo(g, box, labelW, labelH, yCenter, zRatio) {
  const NX = 20
  const NY = 12
  const positions = []
  const uvs = []
  const indices = []
  const originZ = box.cz + box.d / 2 + 0.4
  let hits = 0
  const fallbackZ = box.cz + box.d * 0.5 * zRatio + DECAL_OFFSET

  for (let iy = 0; iy <= NY; iy++) {
    const vy = iy / NY
    const y = yCenter + labelH / 2 - vy * labelH
    for (let ix = 0; ix <= NX; ix++) {
      const ux = ix / NX
      const x = box.cx - labelW / 2 + ux * labelW
      decalRay.set(new THREE.Vector3(x, y, originZ), new THREE.Vector3(0, 0, -1))
      decalRay.far = box.d + 0.8
      const hs = decalRay.intersectObjects(g.children, true).filter((hit) => isDecalHitObject(hit.object))
      let px = x
      let py = y
      let pz = fallbackZ
      if (hs.length) {
        const hit = hs[0]
        const n = hit.face
          ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
          : new THREE.Vector3(0, 0, 1)
        if (n.z < 0) n.negate()
        const p = hit.point.clone().addScaledVector(n, DECAL_OFFSET)
        g.worldToLocal(p)
        px = p.x; py = p.y; pz = p.z
        hits++
      }
      positions.push(px, py, pz)
      uvs.push(ux, 1 - vy)
    }
  }
  const total = (NX + 1) * (NY + 1)
  if (hits / total < 0.8) return null

  for (let iy = 0; iy < NY; iy++) {
    for (let ix = 0; ix < NX; ix++) {
      const a = iy * (NX + 1) + ix
      const b = a + 1
      const c = a + NX + 1
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function stickerMaterial(texture) {
  return new THREE.MeshBasicMaterial({
    map: texture,
    side: THREE.DoubleSide,
    alphaTest: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  })
}

function attachSurfaceLabel(g, box, texture, opts) {
  const {
    width, height, y, zr = 0.8, name = 'surface-sticker', renderOrder = 12,
  } = opts
  g.updateMatrixWorld(true)
  let geo = conformingStickerGeo(g, box, width, height, y, zr)
  let curvedFallback = false
  let fallbackZ = box.cz
  if (!geo) {
    curvedFallback = true
    const surfaceZ = box.cz + box.d * 0.5 * zr
    const radius = Math.max(box.d * 0.5 * zr, width * 0.42)
    const arc = Math.min(1.2, width / radius)
    geo = new THREE.CylinderGeometry(radius, radius, height, 24, 1, true, -arc / 2, arc)
    fallbackZ = surfaceZ - radius + DECAL_OFFSET
  }
  const label = new THREE.Mesh(geo, stickerMaterial(texture))
  label.name = name
  if (curvedFallback) label.position.set(box.cx, y, fallbackZ)
  label.renderOrder = renderOrder
  label.raycast = () => {}
  g.add(label)
  return label
}

function attachNameSticker(g, id, box) {
  if (!STICKER_IDS.has(id)) return
  const cfg = STICKER_CFG[id] || {}
  const yRatio = cfg.y ?? 0.45
  const zRatio = cfg.zr ?? 0.8
  const wRatio = cfg.w ?? 0.6
  const maxW = cfg.mw ?? 0.05
  const labelW = Math.min(box.w * wRatio, maxW)
  const labelH = labelW * 23 / 33
  const yCenter = box.minY + box.h * yRatio
  attachSurfaceLabel(g, box, stickerTexture(INST_MAP[id].name), {
    width: labelW,
    height: labelH,
    y: yCenter,
    zr: zRatio,
    name: 'name-sticker',
  })
}

/* ---------- 磨口/管口装配锚点 ---------- */
const PORT_Y = new THREE.Vector3(0, 1, 0)
const PORT_MATES = {
  socket: ['stem', 'probe', 'outlet', 'end'],
  arm: ['end'],
  end: ['socket', 'arm', 'inlet'],
  inlet: ['end'],
  outlet: ['socket'],
  stem: ['socket'],
  probe: ['socket'],
}
const PORT_FIXED_PRIORITY = { socket: 3, arm: 3, inlet: 2, outlet: 2, end: 1, stem: 0, probe: 0 }

function addPortAnchor(g, id, role, position, direction, extra = {}) {
  const anchor = new THREE.Object3D()
  anchor.name = `port-${role}`
  anchor.position.copy(position)
  anchor.quaternion.setFromUnitVectors(PORT_Y, direction.clone().normalize())
  anchor.userData.port = { id: `${id}:${role}`, partId: id, role, family: 'ground24', ...extra }
  g.add(anchor)
}

function meshEndPort(g, id, b, meshName, role, sign, fallbackY, fallbackDirY, axisHint = null) {
  const mesh = g.getObjectByName(meshName)
  let worldPos = null
  let worldDir = null
  if (mesh?.geometry?.attributes?.position) {
    mesh.updateWorldMatrix(true, false)
    const geo = mesh.geometry
    geo.computeBoundingBox()
    const bb = geo.boundingBox
    const center = bb.getCenter(new THREE.Vector3())
    const axis = axisHint ? axisHint.clone().normalize() : bb.getSize(new THREE.Vector3()).normalize()
    const attr = geo.attributes.position
    let target = sign > 0 ? -Infinity : Infinity
    for (let i = 0; i < attr.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(attr, i).sub(center)
      const d = p.dot(axis)
      target = sign > 0 ? Math.max(target, d) : Math.min(target, d)
    }
    const sum = new THREE.Vector3()
    let n = 0
    const epsilon = Math.max(0.002, bb.getSize(new THREE.Vector3()).length() * 0.04)
    for (let i = 0; i < attr.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(attr, i)
      const d = p.clone().sub(center).dot(axis)
      if (Math.abs(d - target) <= epsilon) {
        sum.add(p)
        n++
      }
    }
    if (n) {
      worldPos = mesh.localToWorld(sum.multiplyScalar(1 / n))
      worldDir = axis.clone().applyQuaternion(mesh.getWorldQuaternion(new THREE.Quaternion()))
      if (sign < 0) worldDir.negate()
    }
  }
  if (!worldPos) {
    worldPos = new THREE.Vector3(b.cx, fallbackY, b.cz)
    worldDir = new THREE.Vector3(0, fallbackDirY, 0)
  }
  g.updateMatrixWorld(true)
  const localPos = g.worldToLocal(worldPos.clone())
  const localDir = worldDir.applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion()).invert())
  addPortAnchor(g, id, role, localPos, localDir)
}

function addInstrumentPorts(g, id, b) {
  const topIds = new Set([
    'rbf', 'fbf', 'dist-flask', 'two-neck', 'three-neck', 'erlenmeyer',
    'vol-flask', 'filter-flask',
  ])
  if (topIds.has(id)) {
    addPortAnchor(g, id, 'socket', V(b.cx, b.maxY, b.cz), V(0, 1, 0), { gender: 'female' })
  }

  if (id === 'dist-flask') {
    meshEndPort(g, id, b, 'side_arm_lip', 'arm', 1, b.minY + b.h * 0.78, 1)
  }

  if (['straight-cond', 'air-cond', 'bulb-cond', 'coil-cond'].includes(id)) {
    meshEndPort(g, id, b, 'inner_tube', 'end', -1, b.minY, -1)
    meshEndPort(g, id, b, 'inner_tube', 'end', 1, b.maxY, 1)
  }

  if (id === 'adapter') {
    meshEndPort(g, id, b, 'SM_adapter', 'inlet', 1, b.maxY, 1, V(0, 1, 0))
    meshEndPort(
      g, id, b, 'SM_adapter', 'outlet', 1,
      b.minY + b.h * 0.08, -0.28, V(0.96, -0.28, 0),
    )
  }

  const stemIds = ['funnel', 'long-funnel', 'pear-sep', 'ball-sep', 'equal-funnel', 'buechner']
  if (stemIds.includes(id)) {
    if (g.getObjectByName('stem')) {
      meshEndPort(g, id, b, 'stem', 'stem', 1, b.minY + b.h * 0.2, -1)
    } else {
      addPortAnchor(
        g, id, 'stem',
        V(b.cx, b.minY + b.h * 0.2, b.cz),
        V(0, -1, 0),
        { gender: 'male' },
      )
    }
  }

  if (id === 'thermometer') {
    addPortAnchor(
      g, id, 'probe',
      V(b.cx, b.minY + b.h * 0.72, b.cz),
      V(0, -1, 0),
      { gender: 'male' },
    )
  }
}

function collectPorts(item) {
  if (!item) return []
  const roots = item.isAssembly ? item.members : [item]
  const out = []
  roots.forEach((member) => {
    member.obj.traverse((o) => {
      if (!o.userData?.port || o.userData.occupied) return
      out.push({
        ...o.userData.port,
        object: o,
        member,
        root: item,
      })
    })
  })
  return out
}

function portWorld(port) {
  const pos = new THREE.Vector3()
  const quat = new THREE.Quaternion()
  port.object.getWorldPosition(pos)
  port.object.getWorldQuaternion(quat)
  const axis = PORT_Y.clone().applyQuaternion(quat).normalize()
  return { pos, axis, quat }
}

function canMatePortRoles(a, b) {
  return PORT_MATES[a.role]?.includes(b.role) || PORT_MATES[b.role]?.includes(a.role)
}

function mateGap(fixedPort, movingPort) {
  const key = `${fixedPort.role}>${movingPort.role}`
  const gaps = {
    'socket>stem': -0.014,
    'socket>probe': 0.002,
    'socket>outlet': -0.018,
    'socket>end': -0.014,
    'arm>end': -0.016,
    'end>inlet': -0.014,
    'inlet>end': -0.014,
  }
  return gaps[key] ?? -0.01
}

function findConnection(a, b) {
  if (!a || !b || a.uid === b.uid) return null
  const pa = collectPorts(a)
  const pb = collectPorts(b)
  let best = null
  pa.forEach((ap) => {
    pb.forEach((bp) => {
      if (!canMatePortRoles(ap, bp)) return
      const aw = portWorld(ap)
      const bw = portWorld(bp)
      const distance = aw.pos.distanceTo(bw.pos)
      const ruleKey = [ap.partId, bp.partId].sort().join('|')
      const ruled = !!RULE_MAP[ruleKey]
      const score = distance + (ruled ? 0 : 0.12)
      if (!best || score < best.score) {
        best = { a, b, ap, bp, distance, score, ruled }
      }
    })
  })
  if (!best) return null

  let fixedRoot = best.a
  let movingRoot = best.b
  let fp = best.ap
  let mp = best.bp

  if (movingRoot.isAssembly && !fixedRoot.isAssembly) {
    [fixedRoot, movingRoot] = [movingRoot, fixedRoot]
    [fp, mp] = [mp, fp]
  } else if (!fixedRoot.isAssembly && !movingRoot.isAssembly) {
    const fpPriority = PORT_FIXED_PRIORITY[fp.role] ?? 0
    const mpPriority = PORT_FIXED_PRIORITY[mp.role] ?? 0
    if (mpPriority > fpPriority) {
      [fixedRoot, movingRoot] = [movingRoot, fixedRoot]
      [fp, mp] = [mp, fp]
    }
  }

  return {
    fixedRoot,
    movingRoot,
    fixedPort: fp,
    movingPort: mp,
    gap: mateGap(fp, mp),
  }
}

function alignMovingToPort(plan) {
  const { fixedPort, movingPort, movingRoot, gap } = plan
  const fw = portWorld(fixedPort)
  const mw = portWorld(movingPort)
  const targetAxis = fw.axis.clone().negate()
  const deltaQ = new THREE.Quaternion().setFromUnitVectors(mw.axis, targetAxis)
  const root = movingRoot.obj

  const localPortPos = mw.pos.clone()
    .applyMatrix4(root.matrixWorld.clone().invert())

  root.quaternion.premultiply(deltaQ)
  root.updateMatrixWorld(true)

  const rotatedOffset = localPortPos.clone().applyQuaternion(root.quaternion)
  const targetPortPos = fw.pos.clone().addScaledVector(fw.axis, gap)
  root.position.copy(targetPortPos).sub(rotatedOffset)
  root.updateMatrixWorld(true)
}

function setPortsOccupied(item, occupied) {
  if (!item) return
  const roots = item.isAssembly ? item.members : [item]
  roots.forEach((m) => {
    m.obj.traverse((o) => {
      if (o.userData?.port) o.userData.port.occupied = occupied
    })
  })
}

function disposeItemBody(item) {
  if (!item?.body || !world) return
  if (item.onCollide) item.body.removeEventListener('collide', item.onCollide)
  world.removeBody(item.body)
  item.body = null
}

function makeAssemblyHost(fixed) {
  if (fixed.isAssembly) return fixed
  const root = grp()
  root.name = 'chem-assembly'
  itemsGroup.add(root)
  root.attach(fixed.obj)
  disposeItemBody(fixed)

  const asm = {
    uid: 'g' + ++uidN,
    name: '',
    parts: fixed.parts.slice(),
    contents: [],
    obj: root,
    members: [fixed],
    children: [fixed.uid],
    connections: [],
    isAssembly: true,
    body: null,
    pivot: null,
    flames: null,
    breakable: false,
    broken: false,
    breakQueued: false,
  }
  const idx = items.indexOf(fixed)
  if (idx >= 0) items[idx] = asm
  else items.push(asm)
  objectOf.set(root, asm)
  objectOf.set(fixed.obj, asm)
  return asm
}

function mergeAssembly(plan, label) {
  const { fixedRoot, movingRoot, fixedPort, movingPort } = plan
  alignMovingToPort(plan)

  const asm = makeAssemblyHost(fixedRoot)
  disposeItemBody(movingRoot)
  asm.obj.attach(movingRoot.obj)

  if (movingRoot.isAssembly) {
    asm.members.push(...movingRoot.members)
  } else {
    asm.members.push(movingRoot)
  }
  const mi = items.indexOf(movingRoot)
  if (mi >= 0) items.splice(mi, 1)

  asm.members.forEach((m) => {
    objectOf.set(m.obj, asm)
    m.body = null
  })
  asm.parts = [...new Set(asm.members.flatMap((m) => m.parts))]
  asm.children = asm.members.map((m) => m.uid)
  asm.name = asm.members.map((m) => m.name).join(' + ')
  asm.connections.push({
    a: fixedPort.id,
    b: movingPort.id,
    label,
  })

  disposeItemBody(asm)
  fixedPort.object.userData.port.occupied = true
  movingPort.object.userData.port.occupied = true

  attachBody(asm)
  selected.value = [asm.uid]
  syncOutline()
  return asm
}

function splitAssembly(asm) {
  if (!asm?.isAssembly) return false
  disposeItemBody(asm)
  itemsGroup.updateMatrixWorld(true)
  const members = asm.members.slice()

  members.forEach((m) => {
    setPortsOccupied(m, false)
    itemsGroup.attach(m.obj)
    objectOf.set(m.obj, m)
    m.body = null
    if (!items.includes(m)) items.push(m)
    attachBody(m)
  })

  const idx = items.indexOf(asm)
  if (idx >= 0) items.splice(idx, 1)
  objectOf.delete(asm.obj)
  asm.obj.removeFromParent()
  selected.value = []
  syncOutline()
  return true
}

function reagentVesselOwner(item, hitObject = null) {
  if (!item?.isAssembly) return vesselPartOf(item) ? item : null
  let member = null
  if (hitObject) {
    member = item.members.find((m) => m.obj === hitObject || m.obj.contains(hitObject))
  }
  if (member && vesselPartOf(member)) return member
  return item.members.find((m) => vesselPartOf(m)) || null
}

function makeInstrument(id, withSticker = true, openCap = false) {
  const src = proto.get(id)
  const g = src ? src.clone(true) : new THREE.Group()
  g.name = id
  g.updateMatrixWorld(true)
  // 玻璃器材拖出上台时去盖，包围盒与液位按去盖后的器身计算
  if (openCap) {
    const caps = []
    g.traverse((o) => {
      if (o.name === 'cap' || o.name.startsWith('cap_')) caps.push(o)
    })
    caps.forEach((o) => o.parent && o.parent.remove(o))
  }
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
  // 模型自身包围盒（局部坐标，未缩放），液位、选中框、火焰位置都用它
  const b = new THREE.Box3().setFromObject(g)
  const minY = b.min.y
  const maxY = b.max.y
  g.userData.box = {
    minY,
    maxY,
    h: Math.max(maxY - minY, 0.001),
    w: Math.max(b.max.x - b.min.x, 0.001),
    d: Math.max(b.max.z - b.min.z, 0.001),
    cx: (b.min.x + b.max.x) / 2,
    cz: (b.min.z + b.max.z) / 2,
  }
  g.userData.bbox = b
  addInstrumentPorts(g, id, g.userData.box)

  const pickProxy = new THREE.Mesh(
    new THREE.BoxGeometry(
      Math.max(g.userData.box.w * 1.12, 0.025),
      g.userData.box.h * 1.02,
      Math.max(g.userData.box.d * 1.12, 0.025),
    ),
    new THREE.MeshBasicMaterial(),
  )
  pickProxy.name = 'pick-proxy'
  pickProxy.visible = false
  pickProxy.position.set(
    g.userData.box.cx,
    g.userData.box.minY + g.userData.box.h / 2,
    g.userData.box.cz,
  )
  g.add(pickProxy)

  if (withSticker) attachNameSticker(g, id, g.userData.box)
  return g
}

function loadModels() {
  let n = 0
  const tick = (id, source) => {
    // 归一化做在内层，外包 Group 缩放恒为 1：柜格适配、贴纸、液位都按真实米制坐标算
    if (!source.userData.realSized) {
      const target = REAL_SIZE[id]
      if (target) {
        source.updateMatrixWorld(true)
        const b0 = new THREE.Box3().setFromObject(source)
        const maxDim = Math.max(b0.max.x - b0.min.x, b0.max.y - b0.min.y, b0.max.z - b0.min.z)
        if (maxDim > 1e-5) source.scale.setScalar(target / maxDim)
      }
      source.userData.realSized = true
    }
    const obj = new THREE.Group()
    obj.add(source)
    // 按器材类型做 PBR 收尾；玻璃保留透射，木/瓷补清漆，金属提高反射
    const kind = INST_MAP[id]?.mat
    const physicalCache = new Map()
    const toPhysical = (old) => {
      if (old.isMeshPhysicalMaterial) return old
      if (physicalCache.has(old)) return physicalCache.get(old)
      // 不能整体 copy：Standard 缺少 Physical 的部分向量属性会在 r187 抛错
      const p = new THREE.MeshPhysicalMaterial({
        name: old.name,
        color: old.color,
        map: old.map,
        normalMap: old.normalMap,
        roughnessMap: old.roughnessMap,
        metalnessMap: old.metalnessMap,
        aoMap: old.aoMap,
        alphaMap: old.alphaMap,
        emissive: old.emissive,
        emissiveMap: old.emissiveMap,
        roughness: old.roughness,
        metalness: old.metalness,
        transparent: old.transparent,
        opacity: old.opacity,
        side: old.side,
        alphaTest: old.alphaTest,
        depthWrite: old.depthWrite,
        envMapIntensity: old.envMapIntensity,
      })
      if (old.normalScale) p.normalScale.copy(old.normalScale)
      p.aoMapIntensity = old.aoMapIntensity
      physicalCache.set(old, p)
      return p
    }
    source.traverse((o) => {
      if (!o.isMesh) return
      let m = o.material
      if (!m) return
      const matName = (m.name || '').toLowerCase()
      const brassLike = /brass|gold|copper|bronze|铜|金/.test(matName)
      if (m.transmission > 0.4 && !HD_GLASS_IDS.has(id)) smoothGlassGeometry(o)
      if (m.transmission > 0.4 && softwareGL) {
        // 软件渲染（无头/远程桌面）透射会死白，退回低透明 + 清漆模拟
        m.transmission = 0
        m.transparent = true
        m.opacity = 0.3
        m.depthWrite = false
        m.side = THREE.DoubleSide
        m.roughness = Math.min(m.roughness, 0.025)
        m.color.setHex(0xe4f0ec)
        m.envMapIntensity = 1.55
        if ('clearcoat' in m) {
          m.clearcoat = 1.0
          m.clearcoatRoughness = 0.025
        }
        o.renderOrder = 10
      } else if (m.transmission > 0.4) {
        // 真实 GPU：保留物理透射；内部液体用不透明材质，才会进入透射缓冲
        m.ior = 1.46
        m.thickness = Math.max(m.thickness || 0, 0.004)
        m.roughness = Math.min(m.roughness, 0.018)
        m.color.setHex(0xf3faf7)
        m.envMapIntensity = 1.7
        if ('attenuationColor' in m) m.attenuationColor.setHex(0xd8eee6)
        if ('attenuationDistance' in m) m.attenuationDistance = 0.35
        if ('clearcoat' in m) {
          m.clearcoat = 1.0
          m.clearcoatRoughness = 0.018
        }
      } else if (kind === 'wood' || /wood|木/.test(matName)) {
        m = toPhysical(m)
        o.material = m
        m.roughness = 0.42
        m.metalness = 0
        m.envMapIntensity = 0.95
        m.clearcoat = 0.32
        m.clearcoatRoughness = 0.34
      } else if (kind === 'porcelain' || /porcelain|ceramic|瓷/.test(matName)) {
        m = toPhysical(m)
        o.material = m
        m.roughness = 0.24
        m.envMapIntensity = 1.15
        m.clearcoat = 0.58
        m.clearcoatRoughness = 0.18
      } else if (kind === 'iron' || brassLike || /iron|steel|metal|铝|铁|钢/.test(matName)) {
        m.metalness = brassLike ? 0.96 : 0.84
        m.roughness = brassLike ? 0.24 : 0.34
        m.envMapIntensity = 1.35
        if (brassLike && !m.map && m.color) m.color.setHex(0xd2a24c)
      } else if (kind === 'clay' || /clay|泥/.test(matName)) {
        m.roughness = 0.92
        m.envMapIntensity = 0.55
      } else if (kind === 'rubber' || /rubber|塑料|胶/.test(matName)) {
        m.roughness = 0.82
        m.envMapIntensity = 0.65
      } else {
        m.envMapIntensity = 1.15
      }
    })
    proto.set(id, obj)
    n++
    loading.n = n
    if (n < INSTS.length) return
    loading.done = true
    buildCabinet()
  }
  INSTS.forEach((ins) => {
    sceneView.loadGLB(
      MODEL_URL(ins.id),
      (gltf) => tick(ins.id, gltf.scene),
      undefined,
      () => tick(ins.id, new THREE.Group()),
    )
  })
}

function buildCabinet() {
  const g = grp()
  const t2 = SHELF_T
  const back = new THREE.Mesh(
    new THREE.BoxGeometry(CAB.w, CAB.h, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x241a15, roughness: 0.9 }),
  )
  back.position.set(0, CAB_Y, CAB_Z - CELL.d / 2)
  g.add(back)

  for (let c = 0; c <= COLS; c++) {
    const x = -CAB.w / 2 + t2 / 2 + c * CELL.w
    const p = new THREE.Mesh(new THREE.BoxGeometry(t2, CAB.h, CELL.d), MAT.wood)
    p.position.set(x, CAB_Y, CAB_Z)
    g.add(p)
  }
  for (let r = 0; r <= ROWS; r++) {
    const y = CAB_Y + CAB.h / 2 - t2 / 2 - r * CELL.h
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(CAB.w, t2, CELL.d), MAT.wood)
    shelf.position.set(0, y, CAB_Z)
    g.add(shelf)
  }
  const cap = new THREE.Mesh(new THREE.BoxGeometry(CAB.w + 0.06, 0.03, CELL.d + 0.08), MAT.wood)
  cap.position.set(0, CAB_Y + CAB.h / 2 + 0.02, CAB_Z)
  g.add(cap)

  // 两侧立板，让柜体看起来是贴墙的家具而不是悬空的架子
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.03, CAB.h + 0.04, CELL.d + 0.02), MAT.wood)
    side.position.set(sx * (CAB.w / 2 + 0.015), CAB_Y, CAB_Z)
    g.add(side)
  }
  scene.add(g)

  INSTS.forEach((ins, i) => {
    const col = i % COLS
    const row = Math.floor(i / COLS)
    const p = cellPos(col, row)
    const obj = makeInstrument(ins.id)
    const b = obj.userData.bbox
    const h = Math.max(b.max.y - b.min.y, 0.001)
    const w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z, 0.001)
    // 小件（温度计、橡皮塞）别被放大成巨物
    const s = Math.min(2.1, Math.min((CELL.h * 0.64) / h, (CELL.w * 0.72) / w))
    obj.scale.setScalar(s)
    obj.updateMatrixWorld(true)
    const bb = new THREE.Box3().setFromObject(obj)
    const cellBottom = CAB_Y + CAB.h / 2 - CELL.h * (row + 1)
    obj.position.set(p.x - (bb.min.x + bb.max.x) / 2, cellBottom + 0.012 - bb.min.y, p.z)
    obj.userData.cell = { col, row }
    obj.userData.cabId = ins.id
    scene.add(obj)

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(CELL.w * 0.92, CELL.h * 0.82, CELL.d * 0.9),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
    )
    hit.position.set(p.x, cellBottom + CELL.h * 0.48, CAB_Z + 0.01)
    hit.userData.cabId = ins.id
    hit.name = 'cabinet-hit'
    scene.add(hit)
    // 3D 名牌贴在本格下方层板前沿，不随器材缩放
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.272, 0.068),
      new THREE.MeshBasicMaterial({
        map: cabinetLabelTexture(ins.name),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    )
    label.position.set(p.x, cellBottom - t2 * 0.5, CAB_Z + CELL.d / 2 + 0.018)
    label.renderOrder = 20
    label.raycast = () => {}
    scene.add(label)
    cabinetItems.push({ id: ins.id, name: ins.name, obj, label, hit, out: 0, match: true })
  })
}

function isSolidReagent(r) {
  return r.cat === '单质/氧化物' || ['nacl', 'caco3', 'zeolite'].includes(r.id)
}

function createReagentBottle(r) {
  const bottle = grp()
  const solid = isSolidReagent(r)
  if (!reagentCapMatCache.has(r.cat)) {
    reagentCapMatCache.set(r.cat, new THREE.MeshStandardMaterial({
      color: RG_CAP_COLORS[r.cat] || 0x60717d, roughness: 0.42, metalness: 0.08,
    }))
  }
  if (!reagentContentMatCache.has(r.id)) {
    reagentContentMatCache.set(r.id, new THREE.MeshStandardMaterial({
      color: r.c, roughness: solid ? 0.92 : 0.24, metalness: 0,
    }))
  }
  const glass = new THREE.MeshStandardMaterial({
    color: 0xdceff7, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.34,
    depthWrite: false, envMapIntensity: 1.1,
  })
  const content = reagentContentMatCache.get(r.id)
  const cap = reagentCapMatCache.get(r.cat)
  const addPart = (geo, mat, y) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.y = y
    m.castShadow = true
    bottle.add(m)
    return m
  }

  if (solid) {
    addPart(new THREE.CylinderGeometry(0.031, 0.034, 0.074, 20), glass, 0.037)
    addPart(new THREE.CylinderGeometry(0.027, 0.03, 0.038, 20), content, 0.024)
    addPart(new THREE.CylinderGeometry(0.036, 0.036, 0.018, 20), cap, 0.083).name = 'cap'
  } else {
    addPart(new THREE.CylinderGeometry(0.03, 0.033, 0.084, 20), glass, 0.042)
    addPart(new THREE.CylinderGeometry(0.026, 0.029, 0.052, 20), content, 0.031)
    addPart(new THREE.CylinderGeometry(0.013, 0.03, 0.022, 20), glass, 0.095)
    addPart(new THREE.CylinderGeometry(0.012, 0.013, 0.022, 18), glass, 0.117)
    addPart(new THREE.CylinderGeometry(0.016, 0.016, 0.018, 18), cap, 0.137).name = 'cap'
  }

  bottle.updateMatrixWorld(true)
  const rb = new THREE.Box3().setFromObject(bottle)
  const box = {
    minY: rb.min.y,
    maxY: rb.max.y,
    h: Math.max(rb.max.y - rb.min.y, 0.001),
    w: Math.max(rb.max.x - rb.min.x, 0.001),
    d: Math.max(rb.max.z - rb.min.z, 0.001),
    cx: (rb.min.x + rb.max.x) / 2,
    cz: (rb.min.z + rb.max.z) / 2,
  }
  const labelW = solid ? 0.044 : 0.05
  attachSurfaceLabel(bottle, box, reagentLabelTexture(r), {
    width: labelW,
    height: labelW * 160 / 256,
    y: solid ? 0.041 : 0.047,
    zr: 0.94,
    name: 'reagent-sticker',
    renderOrder: 6,
  })
  bottle.userData.reagentId = r.id
  return bottle
}

function buildReagentCabinet() {
  const g = grp()
  reagentCabGroup = g
  const { w: W, h: H, d: D, rows, cols } = RG_CAB
  const t = SHELF_T
  const innerMat = new THREE.MeshStandardMaterial({ color: 0x2b211b, roughness: 0.82 })

  const board = (bw, bh, bd, x, y, z, mat = MAT.wood) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat)
    m.position.set(x, y, z)
    m.castShadow = true
    m.receiveShadow = true
    g.add(m)
  }

  board(W, H, 0.02, 0, 0, -D / 2, innerMat)
  board(W, t, D, 0, -H / 2 + t / 2, 0)
  board(W, t, D, 0, H / 2 - t / 2, 0)
  board(t, H, D, -W / 2 + t / 2, 0, 0)
  board(t, H, D, W / 2 - t / 2, 0, 0)

  const cellH = (H - t * 2) / rows
  for (let r = 1; r < rows; r++) {
    board(W, t, D, 0, -H / 2 + t / 2 + r * cellH, 0)
  }

  const cellW = (W - t * 2) / cols
  REAGENTS.slice(0, rows * cols).forEach((r, i) => {
    const row = Math.floor(i / cols)
    const col = i % cols
    const x = -W / 2 + t + cellW * (col + 0.5)
    const surfaceY = -H / 2 + t + row * cellH
    const bottle = createReagentBottle(r)
    bottle.position.set(x, surfaceY + 0.002, D / 2 - 0.052)
    g.add(bottle)
  })

  const title = new THREE.Mesh(
    new THREE.PlaneGeometry(0.38, 0.095),
    new THREE.MeshBasicMaterial({ map: cabinetLabelTexture('药品试剂柜'), transparent: true, toneMapped: false }),
  )
  title.position.set(0, H / 2 + 0.058, D / 2 + 0.014)
  title.renderOrder = 6
  g.add(title)

  g.position.set(RG_CAB.x, RG_CAB.y, RG_CAB.z)
  g.rotation.y = -Math.PI / 2
  scene.add(g)
  return g
}

/** out 计数：从柜里取走一件就隐藏该格，放回去（拆除/丢弃）再显示 */
function setCabinetOut(id, delta) {
  const c = cabinetItems.find((x) => x.id === id)
  if (!c) return
  c.out = Math.max(0, c.out + delta)
  const visible = c.out === 0 && c.match
  c.obj.visible = visible
  if (c.label) c.label.visible = visible
  if (c.hit) c.hit.visible = visible
  if (c.out > 0 && cabSelObj === c.obj) setCabOutline(null)
}

function buildBench() {
  const g = grp()
  const slab = new THREE.Mesh(new THREE.BoxGeometry(BENCH.w, 0.06, BENCH.d), MAT.benchTop)
  slab.position.set(0, BENCH.h - 0.03, BENCH.z)
  slab.castShadow = true
  slab.receiveShadow = true
  g.add(slab)

  const top = new THREE.Mesh(
    new THREE.BoxGeometry(BENCH.w + 0.04, BENCH_TOP_T, BENCH.d + 0.04),
    MAT.benchTop,
  )
  top.position.set(0, BENCH.h + BENCH_TOP_T / 2, BENCH.z)
  top.castShadow = true
  top.receiveShadow = true
  top.name = 'chem-bench-top'
  g.add(top)

  const trimMat = new THREE.MeshStandardMaterial({ color: 0x18242d, roughness: 0.28, metalness: 0.55 })
  const trimY = BENCH.h + BENCH_TOP_T * 0.55
  const trimH = BENCH_TOP_T * 0.72
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(BENCH.w + 0.08, trimH, 0.026), trimMat)
  frontTrim.position.set(0, trimY, BENCH.z + BENCH.d / 2 + 0.032)
  g.add(frontTrim)
  const backTrim = frontTrim.clone()
  backTrim.position.z = BENCH.z - BENCH.d / 2 - 0.032
  g.add(backTrim)
  for (const sx of [-1, 1]) {
    const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.026, trimH, BENCH.d + 0.08), trimMat)
    sideTrim.position.set(sx * (BENCH.w / 2 + 0.032), trimY, BENCH.z)
    g.add(sideTrim)
  }

  const legGeo = new THREE.BoxGeometry(0.045, BENCH.h - 0.06, 0.045)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new THREE.Mesh(legGeo, MAT.metal)
    leg.position.set(
      sx * (BENCH.w / 2 - 0.14),
      (BENCH.h - 0.06) / 2,
      BENCH.z + sz * (BENCH.d / 2 - 0.1),
    )
    leg.castShadow = true
    g.add(leg)
  }

  const lip = new THREE.Mesh(
    new THREE.BoxGeometry(BENCH.w, 0.07, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x33454f, roughness: 0.52, metalness: 0.18 }),
  )
  lip.position.set(0, BENCH_Y + 0.035, BENCH.z - BENCH.d / 2 + 0.012)
  g.add(lip)
  scene.add(g)
  return top
}

/* ---------- 物理：cannon-es 重力与碰撞 ---------- */
let world = null
let physMat = null

function initPhysics() {
  world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) })
  world.broadphase = new CANNON.SAPBroadphase(world)
  world.allowSleep = true
  world.solver.iterations = 12
  physMat = new CANNON.Material('lab')
  world.addContactMaterial(new CANNON.ContactMaterial(physMat, physMat, { friction: 0.45, restitution: 0.04 }))
  world.defaultContactMaterial.friction = 0.45
  world.defaultContactMaterial.restitution = 0.04

  const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Plane(), material: physMat })
  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0)
  world.addBody(ground)

  const bench = new CANNON.Body({ mass: 0, material: physMat })
  bench.addShape(new CANNON.Box(new CANNON.Vec3(BENCH.w / 2, BENCH_TOP_T, BENCH.d / 2)))
  bench.position.set(0, BENCH_Y - BENCH_TOP_T, BENCH.z)
  world.addBody(bench)

  // 柜格层板、立板和背板都给静态碰撞，器材才能落在格子里
  const cabBody = new CANNON.Body({ mass: 0, material: physMat })
  const addCabBox = (hx, hy, hz, x, y, z) => {
    cabBody.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz)), new CANNON.Vec3(x, y, z))
  }
  for (let r = 0; r <= ROWS; r++) {
    const y = CAB_Y + CAB.h / 2 - SHELF_T / 2 - r * CELL.h
    addCabBox(CAB.w / 2, SHELF_T / 2, CELL.d / 2, 0, y, CAB_Z)
  }
  for (let c = 0; c <= COLS; c++) {
    const x = -CAB.w / 2 + SHELF_T / 2 + c * CELL.w
    addCabBox(SHELF_T / 2, CAB.h / 2, CELL.d / 2, x, CAB_Y, CAB_Z)
  }
  addCabBox(CAB.w / 2, CAB.h / 2, 0.01, 0, CAB_Y, CAB_Z - CELL.d / 2)
  world.addBody(cabBody)

  // 右墙试剂柜同样给层板和背板碰撞
  const rgBody = new CANNON.Body({ mass: 0, material: physMat })
  const rgCellH = (RG_CAB.h - SHELF_T * 2) / RG_CAB.rows
  const addRgBox = (hx, hy, hz, x, y, z) => {
    rgBody.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz)), new CANNON.Vec3(x, y, z))
  }
  for (let r = 0; r <= RG_CAB.rows; r++) {
    addRgBox(
      RG_CAB.w / 2, SHELF_T / 2, RG_CAB.d / 2,
      0, -RG_CAB.h / 2 + SHELF_T / 2 + r * rgCellH, 0,
    )
  }
  addRgBox(RG_CAB.w / 2, RG_CAB.h / 2, 0.01, 0, 0, -RG_CAB.d / 2)
  addRgBox(SHELF_T / 2, RG_CAB.h / 2, RG_CAB.d / 2, -RG_CAB.w / 2 + SHELF_T / 2, 0, 0)
  addRgBox(SHELF_T / 2, RG_CAB.h / 2, RG_CAB.d / 2, RG_CAB.w / 2 - SHELF_T / 2, 0, 0)
  rgBody.position.set(RG_CAB.x, RG_CAB.y, RG_CAB.z)
  rgBody.quaternion.setFromEuler(0, -Math.PI / 2, 0)
  world.addBody(rgBody)

  // 四面墙挡住器材，免得掉出房间
  const cx = (ROOM.minX + ROOM.maxX) / 2
  const cz = (ROOM.minZ + ROOM.maxZ) / 2
  const walls = [
    [cx, ROOM.minZ - 0.05, (ROOM.maxX - ROOM.minX) / 2, 0.05],
    [cx, ROOM.maxZ + 0.05, (ROOM.maxX - ROOM.minX) / 2, 0.05],
    [ROOM.minX - 0.05, cz, 0.05, (ROOM.maxZ - ROOM.minZ) / 2],
    [ROOM.maxX + 0.05, cz, 0.05, (ROOM.maxZ - ROOM.minZ) / 2],
  ]
  walls.forEach(([x, z, hx, hz]) => {
    const b = new CANNON.Body({ mass: 0, material: physMat })
    b.addShape(new CANNON.Box(new CANNON.Vec3(hx, ROOM.h / 2, hz)))
    b.position.set(x, ROOM.h / 2, z)
    world.addBody(b)
  })
}

/** 按包围盒给器材挂一个盒子刚体 */
function attachBody(item) {
  if (!world) return
  item.obj.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(item.obj)
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  const half = new CANNON.Vec3(
    Math.max(size.x, 0.03) / 2, Math.max(size.y, 0.03) / 2, Math.max(size.z, 0.03) / 2,
  )
  const body = new CANNON.Body({
    mass: Math.min(3, Math.max(0.2, size.x * size.y * size.z * 460)),
    material: physMat,
  })
  body.addShape(new CANNON.Box(half))
  body.position.set(center.x, center.y, center.z)
  body.linearDamping = 0.05
  body.angularDamping = 0.2
  body.sleepSpeedLimit = 0.16
  body.sleepTimeLimit = 0.3
  body.allowSleep = true
  world.addBody(body)
  item.body = body
  item.breakable = item.parts?.length === 1 && INST_MAP[item.parts[0]]?.mat === 'glass'
  if (item.breakable) {
    item.onCollide = (e) => {
      if (item.broken || item.breakQueued) return
      let impact = 0
      try {
        impact = Math.abs(e.contact.getImpactVelocityAlongNormal())
      } catch {
        impact = 0
      }
      if (impact >= BREAK_IMPACT) queueBreak(item)
    }
    body.addEventListener('collide', item.onCollide)
  }
  item.pivot = new THREE.Vector3(
    center.x - item.obj.position.x, center.y - item.obj.position.y, center.z - item.obj.position.z,
  )
  item.sizeX = size.x
  item.sizeZ = size.z
}

const tmpPivot = new THREE.Vector3()

function syncPhysics(delta) {
  if (!world) return
  world.step(1 / 60, Math.min(delta || 0.016, 0.12), 8)
  for (const it of items) {
    const b = it.body
    if (!b || (drag && drag.item === it)) continue
    // 新物件插进已有物体里时会被弹飞，先给速度封顶
    const v = b.velocity
    const sp = Math.hypot(v.x, v.y, v.z)
    if (sp > 3.5) {
      const k = 3.5 / sp
      v.x *= k
      v.y *= k
      v.z *= k
    }
    const av = b.angularVelocity
    const asp = Math.hypot(av.x, av.y, av.z)
    if (asp > 8) {
      const k = 8 / asp
      av.x *= k
      av.y *= k
      av.z *= k
    }
    it.obj.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w)
    tmpPivot.copy(it.pivot).applyQuaternion(it.obj.quaternion)
    it.obj.position.set(b.position.x - tmpPivot.x, b.position.y - tmpPivot.y, b.position.z - tmpPivot.z)
  }
  for (const d of debris) {
    if (!d.body) continue
    d.obj.quaternion.set(d.body.quaternion.x, d.body.quaternion.y, d.body.quaternion.z, d.body.quaternion.w)
    d.obj.position.set(d.body.position.x, d.body.position.y, d.body.position.z)
  }
  processBreakQueue()
}

/** 拖动时刚体变运动学，松手再切回动力学，落点由物理决定 */
function setCarried(item, on) {
  if (!item || !item.body) return
  if (on) {
    item.body.type = CANNON.Body.KINEMATIC
    item.body.updateMassProperties()
    item.body.velocity.setZero()
    item.body.angularVelocity.setZero()
    item.body.quaternion.set(item.obj.quaternion.x, item.obj.quaternion.y, item.obj.quaternion.z, item.obj.quaternion.w)
    item.body.wakeUp()
  } else {
    item.body.type = CANNON.Body.DYNAMIC
    item.body.updateMassProperties()
    item.body.velocity.setZero()
    item.body.angularVelocity.setZero()
    item.body.wakeUp()
  }
}

/* ---------- 玻璃破碎：撞击阈值 + 程序音效 + 碎片 ---------- */
const BREAK_IMPACT = 3.35
const shardGeo = new THREE.TetrahedronGeometry(1, 0)
let shardMat = null
let audioCtx = null

function ensureAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (AC) audioCtx = new AC()
  }
  if (audioCtx?.state === 'suspended') audioCtx.resume()
  return audioCtx
}

function playCrashSound() {
  const ctx = ensureAudio()
  if (!ctx) return
  const t0 = ctx.currentTime
  const master = ctx.createGain()
  master.gain.value = 0.55
  master.connect(ctx.destination)

  const len = Math.floor(ctx.sampleRate * 0.42)
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2)
  const noise = ctx.createBufferSource()
  noise.buffer = buf
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(2400, t0)
  filter.frequency.exponentialRampToValueAtTime(900, t0 + 0.32)
  filter.Q.value = 0.7
  const ng = ctx.createGain()
  ng.gain.setValueAtTime(0.72, t0)
  ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36)
  noise.connect(filter).connect(ng).connect(master)
  noise.start(t0)

  for (let i = 0; i < 13; i++) {
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    const start = t0 + Math.random() * 0.11
    const dur = 0.12 + Math.random() * 0.28
    osc.type = i % 3 === 0 ? 'triangle' : 'sine'
    osc.frequency.value = 1500 + Math.random() * 3900
    g.gain.setValueAtTime(0.0001, start)
    g.gain.exponentialRampToValueAtTime(0.11 + Math.random() * 0.08, start + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
    osc.connect(g).connect(master)
    osc.start(start)
    osc.stop(start + dur + 0.03)
  }
}

function spawnShards(item) {
  if (!debrisGroup || !world) return
  if (!shardMat) {
    shardMat = new THREE.MeshPhysicalMaterial({
      color: 0xd8f2ff,
      roughness: 0.06,
      metalness: 0,
      transmission: 0.45,
      thickness: 0.008,
      transparent: true,
      opacity: 0.72,
      ior: 1.46,
      side: THREE.DoubleSide,
    })
  }
  const box = new THREE.Box3().setFromObject(item.obj)
  const center = box.getCenter(new THREE.Vector3())
  const size = box.getSize(new THREE.Vector3())
  const count = 22
  for (let i = 0; i < count; i++) {
    const sx = Math.max(0.012, Math.min(size.x, size.z) * (0.12 + Math.random() * 0.22))
    const sy = 0.004 + Math.random() * 0.008
    const sz = Math.max(0.012, Math.min(size.x, size.z) * (0.1 + Math.random() * 0.2))
    const mesh = new THREE.Mesh(shardGeo, shardMat)
    mesh.scale.set(sx, sy, sz)
    mesh.position.set(
      center.x + (Math.random() - 0.5) * size.x * 0.7,
      center.y + (Math.random() - 0.5) * size.y * 0.5,
      center.z + (Math.random() - 0.5) * size.z * 0.7,
    )
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI)
    mesh.castShadow = true
    debrisGroup.add(mesh)

    const body = new CANNON.Body({ mass: 0.025 + Math.random() * 0.05, material: physMat })
    body.addShape(new CANNON.Box(new CANNON.Vec3(sx, sy, sz)))
    body.position.set(mesh.position.x, mesh.position.y, mesh.position.z)
    body.quaternion.set(mesh.quaternion.x, mesh.quaternion.y, mesh.quaternion.z, mesh.quaternion.w)
    body.velocity.set(
      item.body.velocity.x + (Math.random() - 0.5) * 2.2,
      Math.max(0.4, item.body.velocity.y * 0.35) + Math.random() * 1.1,
      item.body.velocity.z + (Math.random() - 0.5) * 2.2,
    )
    body.angularVelocity.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9)
    body.linearDamping = 0.08
    body.angularDamping = 0.22
    world.addBody(body)
    debris.push({ obj: mesh, body, pivot: new THREE.Vector3() })
  }
}

function queueBreak(item) {
  if (item.broken || item.breakQueued) return
  item.breakQueued = true
  breakQueue.push(item)
}

function processBreakQueue() {
  while (breakQueue.length) {
    const item = breakQueue.shift()
    if (!item || item.broken) continue
    item.broken = true
    playCrashSound()
    spawnShards(item)
    showToast(t('chemLab3d.broken', { name: item.name }), 'warn')
    removeItem(item, true)
  }
}

/* ---------- 火焰：three.js 粒子 ---------- */
const flames = []
const FLAME_VERT = `
uniform float uTime; uniform float uH; uniform float uR; uniform float uScale;
attribute float aSeed; attribute float aSpeed; attribute float aAngle;
varying float vT; varying float vFlicker;
void main() {
  float t = fract(uTime * aSpeed + aSeed);
  vT = t;
  // 细长火焰轮廓：根部收、下三分之一略鼓、向上持续收尖
  float taper = pow(1.0 - t, 0.72);
  float bulge = 0.35 + 0.95 * sin(3.14159 * min(t * 1.12, 1.0));
  float r = uR * taper * bulge * (0.55 + 0.45 * fract(aSeed * 7.31));
  float wob = sin(uTime * 6.0 + aSeed * 31.0) * uR * 0.22 * (0.3 + t);
  vec3 p = vec3(cos(aAngle) * r + wob, t * uH, sin(aAngle) * r + wob * 0.6);
  vFlicker = 0.82 + 0.18 * sin(uTime * 15.0 + aSeed * 47.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uScale * (0.62 + 0.5 * (1.0 - t)) * vFlicker / max(-mv.z, 0.05);
  gl_Position = projectionMatrix * mv;
}`
const FLAME_FRAG = `
uniform float uIntensity; varying float vT; varying float vFlicker;
void main() {
  float d = length(gl_PointCoord - vec2(0.5));
  float edge = smoothstep(0.5, 0.04, d);
  float rootIn = mix(0.58, 1.0, smoothstep(0.0, 0.12, vT));
  float tipFade = 1.0 - smoothstep(0.88, 1.0, vT);
  float a = edge * rootIn * tipFade * vFlicker * uIntensity;
  // 蓝根 → 白橙内焰 → 橙色外焰 → 顶部深橙
  vec3 blue = vec3(0.20, 0.40, 1.0);
  vec3 whiteOrange = vec3(1.0, 0.78, 0.46);
  vec3 orange = vec3(1.0, 0.50, 0.16);
  vec3 deepOrange = vec3(0.78, 0.16, 0.025);
  vec3 col = mix(blue, whiteOrange, smoothstep(0.05, 0.24, vT));
  col = mix(col, orange, smoothstep(0.28, 0.60, vT));
  col = mix(col, deepOrange, smoothstep(0.62, 0.96, vT));
  gl_FragColor = vec4(col, a);
}`

function createFlame(parent, x, y, z, h, r) {
  const N = 170
  const geo = new THREE.BufferGeometry()
  const seed = new Float32Array(N)
  const speed = new Float32Array(N)
  const angle = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    seed[i] = Math.random()
    speed[i] = 0.6 + Math.random() * 0.5
    angle[i] = Math.random() * Math.PI * 2
  }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3))
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1))
  geo.setAttribute('aAngle', new THREE.BufferAttribute(angle, 1))
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uH: { value: h },
      uR: { value: r },
      uScale: { value: 30 * Math.max(h, 0.04) / 0.09 },
      uIntensity: { value: 0.95 },
    },
    vertexShader: FLAME_VERT,
    fragmentShader: FLAME_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const pts = new THREE.Points(geo, mat)
  pts.position.set(x, y, z)
  pts.frustumCulled = false
  pts.raycast = () => {} // 火焰粒子不参与拾取，否则一点就选中灯
  parent.add(pts)
  flames.push({ mat })
  return pts
}

/** 加热器顶上挂一团粒子火焰（在 GLB 局部坐标里，跟着器材走） */
function attachFlame(item) {
  const lit = item.parts.find((p) => FLAME_IDS.has(p))
  if (!lit) return
  const node = item.obj.getObjectByName(lit)
  if (!node || !node.userData.box) return
  const bx = node.userData.box
  createFlame(node, bx.cx, bx.maxY - bx.h * 0.02, bx.cz, bx.h * 0.62, bx.w * 0.075)
}

function clearFlames(obj) {
  obj.traverse((o) => {
    if (o.isPoints) {
      const i = flames.findIndex((f) => f.mat === o.material)
      if (i >= 0) flames.splice(i, 1)
      o.geometry.dispose()
      o.material.dispose()
    }
  })
}

function updateFlames(t) {
  for (const f of flames) f.mat.uniforms.uTime.value = t
}

/* ---------- 器材组合摆放 ---------- */
const ORDER = { support: 0, heat: 1, vessel: 2, sep: 3, connect: 3, measure: 4, tool: 4 }

/** 组装：支撑/热源打底，其余按顺序坐在当前顶面上，整体再归一化到台面尺度 */
function buildDevice(parts) {
  const inner = new THREE.Group()
  const list = parts
    .map((id, i) => ({ id, i, cat: INST_MAP[id].cat }))
    .sort((a, b) => ORDER[a.cat] - ORDER[b.cat] || a.i - b.i)
  let surf = 0
  let placed = 0

  list.forEach(({ id, cat }) => {
    const o = makeInstrument(id, true, true)
    const bx = o.userData.box
    let x = 0
    let y = surf - bx.minY
    if (cat === 'support' || cat === 'heat') {
      if (placed === 0) {
        y = -bx.minY
        surf = bx.h
      } else {
        x = 0.12 * placed
        y = -bx.minY
      }
    } else {
      x = 0.05 * placed
    }
    o.position.set(x, y, 0)
    inner.add(o)
    placed++
  })

  // 原型已按真实尺寸归一化，组装只居中/落底，不再整体缩放
  inner.updateMatrixWorld(true)

  const b2 = new THREE.Box3().setFromObject(inner)
  inner.position.x -= (b2.min.x + b2.max.x) / 2
  inner.position.y -= b2.min.y
  inner.position.z -= (b2.min.z + b2.max.z) / 2

  const holder = new THREE.Group()
  holder.add(inner)
  return holder
}

function refreshLiquid(item) {
  const old = item.obj.getObjectByName('liquid')
  if (old) old.parent.remove(old)
  if (!item.contents.length) return
  const vid = item.parts.find((p) => VESSEL_IDS.has(p))
  if (!vid) return
  let node = null
  item.obj.traverse((o) => {
    if (!node && o.name === vid) node = o
  })
  if (!node || !node.userData.box) return
  const v = node.userData.box
  const cols = item.contents.map((c) => new THREE.Color(RG_MAP[c].c))
  const avg = cols.reduce((acc, c) => acc.add(c), new THREE.Color(0, 0, 0)).multiplyScalar(1 / cols.length)
  // 强光下溶液容易发白，略微压深以保证液面可辨
  avg.multiplyScalar(0.82)
  const hh = v.h * Math.min(0.5, 0.2 + item.contents.length * 0.08)
  // 半径贴近内壁；锥形瓶/抽滤瓶液面越高越窄，用圆台而不是直圆柱
  const baseR = Math.max(Math.min(v.w, v.d) * 0.4, 0.006)
  const narrow = ['erlenmeyer', 'filter-flask', 'pear-sep'].includes(vid)
  const topR = narrow ? baseR * 0.62 : baseR
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(topR, baseR * 0.96, hh, 28),
    // 必须不透明：物理透射通道不收录透明物体，否则液体会被玻璃“吃掉”
    new THREE.MeshPhysicalMaterial({
      color: avg,
      roughness: 0.22,
      metalness: 0,
      transparent: false,
      transmission: 0,
      envMapIntensity: 0.35,
      clearcoat: 0.15,
      clearcoatRoughness: 0.25,
    }),
  )
  mesh.name = 'liquid'
  mesh.position.set(v.cx, v.minY + hh / 2 + v.h * 0.04, v.cz)
  node.add(mesh)
}

function addItem(partIds, name, x, z) {
  const obj = buildDevice(partIds)
  obj.position.set(x, BENCH_Y, z)
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
  itemsGroup.add(obj)
  const item = {
    uid: 'i' + ++uidN, name, parts: partIds.slice(), obj, contents: [], children: null, hl: null,
    body: null, pivot: null, flames: null, breakable: false, broken: false, breakQueued: false,
  }
  items.push(item)
  objectOf.set(obj, item)
  refreshLiquid(item)
  attachBody(item)
  attachFlame(item)
  return item
}

function addReagentItem(rid, centerPoint) {
  const rg = RG_MAP[rid]
  if (!rg) return null
  const obj = createReagentBottle(rg)
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
  itemsGroup.add(obj)
  obj.updateMatrixWorld(true)
  const center = new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3())
  obj.position.add(centerPoint.clone().sub(center))

  const item = {
    uid: 'r' + ++uidN, name: rg.name, parts: [], obj, contents: [], children: null, hl: null,
    body: null, pivot: null, flames: null, reagentId: rid,
    breakable: false, broken: false, breakQueued: false,
  }
  items.push(item)
  objectOf.set(obj, item)
  attachBody(item)
  return item
}

function removeItem(item, keepCabinet = false) {
  clearFlames(item.obj)
  if (item.body && world) {
    if (item.onCollide) item.body.removeEventListener('collide', item.onCollide)
    world.removeBody(item.body)
  }
  item.body = null
  highlight(item, false)
  itemsGroup.remove(item.obj)
  const i = items.indexOf(item)
  if (i >= 0) items.splice(i, 1)
  selected.value = selected.value.filter((u) => u !== item.uid)
  syncOutline()
  // 拆掉的器材放回柜子；组装成新装置时零件仍被占用，不放回
  if (!keepCabinet) item.parts.forEach((p) => setCabinetOut(p, -1))
}

/* ---------- 选中 ---------- */
/** 柜格选中物（与台面选中共用 OutlinePass） */
let cabSelObj = null

/** 选中效果一律走 SceneView 的 OutlinePass，不再额外建描边/光圈对象 */
function syncOutline() {
  if (!sceneView) return
  const objs = selected.value
    .map((u) => items.find((i) => i.uid === u))
    .filter(Boolean)
    .map((i) => i.obj)
  if (cabSelObj) objs.push(cabSelObj)
  if (objs.length) sceneView.setOutlineObjects(objs)
  else sceneView.clearOutline()
  // 没选中时关掉描边 pass，省一趟渲染
  if (sceneView.outlinePass) sceneView.outlinePass.enabled = objs.length > 0
}

function setCabOutline(id) {
  cabSelObj = id ? (cabinetItems.find((c) => c.id === id)?.obj || null) : null
  syncOutline()
}

function highlight(item, on) {
  const i = selected.value.indexOf(item.uid)
  if (on && i < 0) selected.value.push(item.uid)
  if (!on && i >= 0) selected.value.splice(i, 1)
  syncOutline()
}

function toggleSelect(item) {
  const i = selected.value.indexOf(item.uid)
  if (i >= 0) {
    selected.value.splice(i, 1)
    syncOutline()
    return
  }
  if (selected.value.length >= 2) selected.value.shift()
  selected.value.push(item.uid)
  syncOutline()
}

const selectedItems = computed(() => selected.value.map((u) => items.find((i) => i.uid === u)).filter(Boolean))
const selText = computed(() => {
  const n = selectedItems.value
  if (!n.length) return ''
  if (n.length === 2) {
    return t('chemLab3d.selectedTwo', { a: n[0].name, b: n[1].name })
  }
  if (n[0].isAssembly) {
    return t('chemLab3d.selectedGroup', { n: n[0].members?.length || 0 })
  }
  return t('chemLab3d.selectedOne', { a: n[0].name })
})

/* ---------- 组装 / 拆除 ---------- */
function findRule(a, b) {
  for (const p of a.parts) for (const q of b.parts) {
    const r = RULE_MAP[[p, q].sort().join('|')]
    if (r) return r
  }
  return null
}

function findBlock(a, b) {
  for (const p of a.parts) for (const q of b.parts) {
    const m = BLOCK_MAP[[p, q].sort().join('|')]
    if (m) return m
  }
  return null
}

function doAssemble() {
  if (selected.value.length !== 2) return
  const a = selectedItems.value[0]
  const b = selectedItems.value[1]
  if (!a || !b) return

  const block = findBlock(a, b)
  if (block) {
    showToast(t('chemLab3d.blockTip', { msg: block }), 'warn')
    return
  }

  const plan = findConnection(a, b)
  if (!plan) {
    showToast(t('chemLab3d.noPort', { a: a.name, b: b.name }), 'warn')
    return
  }

  const rule = findRule(a, b)
  const label = rule?.[2] || t('chemLab3d.jointGround')
  mergeAssembly(plan, label)
  showToast(rule?.[3] ? `${label} —— ${rule[3]}` : t('chemLab3d.assembledOk', { label }), 'ok')
}

function doSplit() {
  if (selected.value.length !== 1) return
  const item = selectedItems.value[0]
  if (!item?.isAssembly) return
  splitAssembly(item)
  showToast(t('chemLab3d.splitDone'), 'ok')
}

function doDrop() {
  const item = selectedItems.value[0]
  if (!item) return
  removeItem(item)
  selected.value = []
}

/* ---------- 拾取与自由拖拽 ---------- */
const pickPoint = new THREE.Vector3()
let pickObject = null
const dragDir = new THREE.Vector3()
let downEmpty = false
let downXY = [0, 0]

function toNDC(e) {
  const r = renderer.domElement.getBoundingClientRect()
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
}

function pickItem(exclude = null) {
  pickObject = null
  ray.setFromCamera(ndc, camera)
  const hits = ray.intersectObjects(itemsGroup.children, true)
  for (const hit of hits) {
    let o = hit.object
    while (o && !objectOf.has(o)) o = o.parent
    const item = o ? objectOf.get(o) : null
    if (!item || item === exclude) continue
    pickPoint.copy(hit.point)
    pickObject = hit.object
    return item
  }
  return null
}

function pickReagentCabinet() {
  if (!reagentCabGroup) return null
  ray.setFromCamera(ndc, camera)
  const hits = ray.intersectObjects(reagentCabGroup.children, true)
  if (!hits.length) return null
  let o = hits[0].object
  while (o && !o.userData.reagentId) o = o.parent
  return o ? { id: o.userData.reagentId, obj: o } : null
}

function pickCabinet() {
  ray.setFromCamera(ndc, camera)
  const visible = cabinetItems.filter((c) => c.obj.visible)
  const roots = visible.flatMap((c) => (c.hit ? [c.obj, c.hit] : [c.obj]))
  const hits = ray.intersectObjects(roots, true)
  if (!hits.length) return null
  let o = hits[0].object
  let cabId = o.userData?.cabId
  while (o && !o.userData?.cabId) o = o.parent
  if (!cabId) cabId = o?.userData?.cabId
  return visible.find((c) => c.id === cabId) || null
}

function planePoint(plane) {
  ray.setFromCamera(ndc, camera)
  const p = new THREE.Vector3()
  return ray.ray.intersectPlane(plane, p) ? p : null
}

function syncBodyFromObject(item) {
  if (!item.body || !item.pivot) return
  tmpPivot.copy(item.pivot).applyQuaternion(item.obj.quaternion)
  item.body.position.set(
    item.obj.position.x + tmpPivot.x,
    item.obj.position.y + tmpPivot.y,
    item.obj.position.z + tmpPivot.z,
  )
  item.body.quaternion.set(
    item.obj.quaternion.x, item.obj.quaternion.y, item.obj.quaternion.z, item.obj.quaternion.w,
  )
  item.body.wakeUp()
}

function startItemDrag(item, point, e, wasSelected = selected.value.includes(item.uid)) {
  setCarried(item, true)
  camera.getWorldDirection(dragDir)
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(dragDir, point)
  drag = {
    kind: 'item',
    item,
    plane,
    offset: item.obj.position.clone().sub(point),
    moved: false,
    wasSel: wasSelected,
    startX: e.clientX,
    startY: e.clientY,
  }
}

function spawnCabinetItem(cab) {
  const from = new THREE.Box3().setFromObject(cab.obj).getCenter(new THREE.Vector3())
  const item = addItem([cab.id], cab.name, from.x, from.z)
  item.obj.position.copy(from)
  item.obj.updateMatrixWorld(true)

  // addItem 先按台面尺寸挂过刚体；切到柜格世界坐标后按当前包围盒重挂
  const center = new THREE.Box3().setFromObject(item.obj).getCenter(new THREE.Vector3())
  item.obj.position.add(from.clone().sub(center))
  item.obj.updateMatrixWorld(true)
  if (item.body) {
    if (item.onCollide) item.body.removeEventListener('collide', item.onCollide)
    world.removeBody(item.body)
    item.body = null
  }
  attachBody(item)

  setCabinetOut(cab.id, 1)
  setCabOutline(null)
  selected.value = []
  toggleSelect(item)
  return item
}

function onPointerDown(e) {
  if (e.button !== 0) return
  ensureAudio()
  toNDC(e)
  downEmpty = false
  downXY = [e.clientX, e.clientY]

  const hit = pickItem()
  if (hit) {
    controls.enabled = false
    setCabOutline(null)
    const wasSelected = selected.value.includes(hit.uid)
    if (!wasSelected) toggleSelect(hit)
    startItemDrag(hit, pickPoint, e, wasSelected)
    return
  }

  const cab = pickCabinet()
  if (cab) {
    controls.enabled = false
    selected.value = []
    syncOutline()
    setCabOutline(cab.id)
    drag = { kind: 'cabinet-pending', cab, startX: e.clientX, startY: e.clientY }
    return
  }

  const reagent = pickReagentCabinet()
  if (reagent) {
    controls.enabled = false
    selected.value = []
    syncOutline()
    cabSelObj = reagent.obj
    syncOutline()
    drag = { kind: 'rg-pending', rgId: reagent.id, source: reagent.obj, startX: e.clientX, startY: e.clientY }
    return
  }

  downEmpty = true
}

function onPointerMove(e) {
  if (!drag) return
  toNDC(e)

  if (drag.kind === 'cabinet-pending') {
    if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 5) return
    const item = spawnCabinetItem(drag.cab)
    if (!item) {
      drag = null
      controls.enabled = true
      return
    }
    const center = new THREE.Box3().setFromObject(item.obj).getCenter(new THREE.Vector3())
    startItemDrag(item, center, e)
    drag.moved = true
  }

  if (drag.kind === 'rg-pending') {
    if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 5) return
    const center = new THREE.Box3().setFromObject(drag.source).getCenter(new THREE.Vector3())
    const item = addReagentItem(drag.rgId, center)
    if (!item) {
      drag = null
      controls.enabled = true
      return
    }
    setCabOutline(null)
    selected.value = []
    toggleSelect(item)
    startItemDrag(item, center, e)
    drag.moved = true
  }

  if (drag.kind !== 'item') return
  if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 5) return
  drag.moved = true

  const p = planePoint(drag.plane)
  if (!p) return
  const it = drag.item
  p.add(drag.offset)
  it.obj.position.set(
    THREE.MathUtils.clamp(p.x, ROOM.minX + 0.08, ROOM.maxX - 0.08),
    THREE.MathUtils.clamp(p.y, 0.08, ROOM.h - 0.12),
    THREE.MathUtils.clamp(p.z, ROOM.minZ + 0.08, ROOM.maxZ - 0.08),
  )
  syncBodyFromObject(it)
}

function finishPointer(e) {
  if (!drag) {
    controls.enabled = true
    if (downEmpty && e && Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]) < 5) {
      if (selected.value.length) {
        selected.value = []
        syncOutline()
      }
      setCabOutline(null)
    }
    downEmpty = false
    return
  }

  const d = drag
  drag = null
  downEmpty = false
  controls.enabled = true

  if (d.kind === 'cabinet-pending' || d.kind === 'rg-pending') return
  if (d.kind !== 'item') return

  let consumed = false
  try {
    if (!d.moved && d.wasSel) toggleSelect(d.item)
    if (d.moved && d.item.reagentId && e) {
      toNDC(e)
      const target = pickItem(d.item)
      const vesselTarget = reagentVesselOwner(target, pickObject)
      if (vesselTarget && addReagent(vesselTarget, d.item.reagentId)) {
        removeItem(d.item)
        selected.value = []
        syncOutline()
        consumed = true
      }
    }
  } finally {
    if (!consumed && d.item?.body) {
      syncBodyFromObject(d.item)
      setCarried(d.item, false)
    }
  }
}

function onPointerUp(e) {
  finishPointer(e)
}

function onPointerCancel() {
  finishPointer(null)
}

/* ---------- 搜索 ---------- */
function applySearch() {
  const q = query.value.trim().toLowerCase()
  cabinetItems.forEach((c) => {
    const ins = INST_MAP[c.id]
    c.match = !q || ins.name.includes(q) || CAT_LABEL[ins.cat].includes(q)
    const visible = c.match && c.out === 0
    c.obj.visible = visible
    if (c.label) c.label.visible = visible
    if (c.hit) c.hit.visible = visible
  })
}

/* ---------- 试剂投料 ---------- */
function vesselPartOf(item) {
  return item.parts.find((p) => INST_MAP[p].cat === 'vessel')
}

function addReagent(item, rid) {
  const rg = RG_MAP[rid]
  const vesselPart = vesselPartOf(item)
  if (!vesselPart) {
    showToast(t('chemLab3d.notVessel', { name: item.name }), 'warn')
    return false
  }
  if (item.contents.length >= 6) {
    showToast(t('chemLab3d.full'), 'warn')
    return false
  }
  const before = item.contents.slice()
  item.contents.push(rid)
  refreshLiquid(item)
  let phenomenon = ''
  before.forEach((old) => {
    const m = REACTIONS_MAP[[old, rid].sort().join('|')]
    if (m && !phenomenon) phenomenon = m
  })
  if (phenomenon) showToast(`${rg.name} → ${INST_MAP[vesselPart].name}：${phenomenon}`, 'ok')
  else showToast(t('chemLab3d.added', { rg: rg.name, name: INST_MAP[vesselPart].name }), 'ok')
  return true
}

/* ---------- 初始化 ---------- */
function resetView() {
  camera.position.set(-0.38, 1.86, 3.32)
  controls.target.set(0.05, 1.36, -0.24)
  controls.update()
}

/** 相机活动范围交给 controls 的 panLimit 管，逐帧夹紧会白白吃掉性能 */
onMounted(() => {
  sceneView = new SceneView(container.value, {
    bgColor: 0x0a1016,
    environment: true,
    environmentIntensity: 0.68,
    shadowMapEnabled: true,
    floor: { enabled: false },
    camera: { fov: 58, near: 0.01, far: 30 },
    fog: { enabled: true, color: 0x0a1016, near: 7.2, far: 22 },
    ambLight: { enabled: true, color: 0xdfeaf2, intensity: 0.66 },
    dirLight: { enabled: true, color: 0xffffff, intensity: 1.55, position: { x: 1.8, y: 3.4, z: 2.8 } },
    control: {
      enabled: true,
      type: 'orbit',
      enableDamping: false,
      maxDistance: 4.05,
      minDistance: 0.05,
      minPolarAngle: THREE.MathUtils.degToRad(18),
      maxPolarAngle: THREE.MathUtils.degToRad(86),
      panLimit: {
        enabled: true,
        min: { x: -2.35, y: 0.2, z: -0.78 },
        max: { x: 2.35, y: 3.25, z: 3.15 },
      },
    },
    postProcessing: {
      enabled: true,
      smaa: { enabled: true },
      bloom: { enabled: false },
      outline: {
        enabled: true,
        edgeStrength: 6,
        edgeGlow: 0,
        edgeThickness: 1.4,
        pulsePeriod: 0,
        visibleEdgeColor: new THREE.Color(0x2ee6c8),
        hiddenEdgeColor: new THREE.Color(0x2ee6c8),
      },
    },
  })

  scene = sceneView.scene
  camera = sceneView.camera
  controls = sceneView.controls
  renderer = sceneView.renderer
  try {
    const gl = renderer.getContext()
    const dbg = gl.getExtension('WEBGL_debug_renderer_info')
    const name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : ''
    softwareGL = /swiftshader|llvmpipe|software|microsoft basic render/i.test(name)
  } catch {
    softwareGL = false
  }
  camera.fov = 62
  camera.updateProjectionMatrix()
  // 只在正面 ±75° 内环绕，避免绕到柜子背面或被墙挡
  controls.minAzimuthAngle = -Math.PI * 0.42
  controls.maxAzimuthAngle = Math.PI * 0.42

  const spot = new THREE.SpotLight(0xffffff, 24, 7.2, 0.66, 0.58, 1.6)
  spot.position.set(0, 3.15, 1.05)
  spot.target.position.set(0, BENCH_Y, BENCH.z)
  scene.add(spot)
  scene.add(spot.target)

  // HDR 异步加载完成后再兜底一次 IBL 强度
  sceneView.whenReady?.().then(() => {
    if (scene) scene.environmentIntensity = 0.68
    if (renderer) renderer.toneMappingExposure = 0.9
  })

  itemsGroup = new THREE.Group()
  scene.add(itemsGroup)
  debrisGroup = new THREE.Group()
  scene.add(debrisGroup)

  const floorMesh = buildRoom()
  const benchTopMesh = buildBench()
  buildReagentCabinet()
  initPhysics()
  resetView()

  sceneView.addFloorReflection(floorMesh, {
    name: 'FloorReflection',
    color: 0xd6e8f4,
    reflectStrength: 0.32,
    fresnelPower: 2.35,
    blur: 2.4,
    edgeFade: 0.24,
    textureSize: 1024,
    reflectGap: 0.002,
  })
  sceneView.addFloorReflection(benchTopMesh, {
    name: 'BenchTopReflection',
    color: 0xdcebf5,
    reflectStrength: 0.2,
    fresnelPower: 2.8,
    blur: 1.7,
    edgeFade: 0.1,
    textureSize: 512,
    reflectGap: 0.0015,
    receiveShadow: true,
  })

  loadModels()

  const dom = renderer.domElement
  dom.addEventListener('pointerdown', onPointerDown, true)
  window.addEventListener('pointermove', onPointerMove, true)
  window.addEventListener('pointerup', onPointerUp, true)
  window.addEventListener('pointercancel', onPointerCancel, true)
  window.addEventListener('blur', onPointerCancel)

  let elapsed = 0
  sceneView.animateCallback = (delta) => {
    const dt = delta || 0.016
    elapsed += dt
    syncPhysics(dt)
    updateFlames(elapsed)
  }
  sceneView.start()
})

onBeforeUnmount(() => {
  const dom = renderer?.domElement
  if (dom) dom.removeEventListener('pointerdown', onPointerDown, true)
  window.removeEventListener('pointermove', onPointerMove, true)
  window.removeEventListener('pointerup', onPointerUp, true)
  window.removeEventListener('pointercancel', onPointerCancel, true)
  window.removeEventListener('blur', onPointerCancel)
  flames.length = 0
  items.length = 0
  debris.length = 0
  breakQueue.length = 0
  world = null
  if (sceneView) {
    sceneView.clear()
    sceneView = null
  }
})

const showBar = computed(() => selected.value.length > 0)
const selOneAssembled = computed(() => {
  const one = selectedItems.value[0]
  return selected.value.length === 1 && !!one?.isAssembly
})
</script>

<template>
  <div class="cl">
    <div ref="container" class="cl__stage">
      <div class="cl__top">
        <div class="cl__brand">
          {{ t('chemLab3d.title') }}
          <small>{{ t('chemLab3d.subtitle') }}</small>
        </div>
        <el-input
          ref="searchEl"
          v-model="query"
          class="cl__search"
          size="small"
          :placeholder="t('chemLab3d.searchApparatus')"
          clearable
          @input="applySearch"
        />
        <div class="cl__top-btns">
          <el-button size="small" @click="resetView">{{ t('chemLab3d.resetView') }}</el-button>
        </div>
      </div>

      <transition name="fade">
        <div v-if="toast.on" class="cl__toast" :class="toast.kind">{{ toast.text }}</div>
      </transition>

      <div v-if="!loading.done" class="cl__loading">
        <i class="cl__spin" />
        {{ t('chemLab3d.loadingModel', { n: loading.n, total: loading.total }) }}
      </div>

      <div v-if="showBar" class="cl__bar">
        <span class="cl__selinfo">{{ selText }}</span>
        <el-button v-if="selected.length === 2" type="primary" size="small" @click="doAssemble">
          {{ t('chemLab3d.assemble') }}
        </el-button>
        <el-button v-if="selOneAssembled" type="warning" size="small" @click="doSplit">
          {{ t('chemLab3d.split') }}
        </el-button>
        <el-button v-if="selected.length === 1 && !selOneAssembled" size="small" @click="doDrop">
          {{ t('chemLab3d.remove') }}
        </el-button>
        <el-button size="small" text @click="selected = []">{{ t('chemLab3d.cancel') }}</el-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cl {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 0;
  background: #0a1016;
  color: #e6edf5;
  user-select: none;
}
.cl__stage {
  position: relative;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}
.cl__stage :deep(canvas) {
  display: block;
  touch-action: none;
}
.cl__top {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  z-index: 6;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  pointer-events: none;
}
.cl__top > * {
  pointer-events: auto;
}
.cl__brand {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  padding: 7px 12px;
  border-radius: 10px;
  background: rgba(10, 16, 22, 0.72);
  border: 1px solid #1b2531;
  backdrop-filter: blur(8px);
}
.cl__brand small {
  font-size: 11px;
  font-weight: 400;
  color: #7e8fa1;
}
.cl__search {
  max-width: 280px;
}
.cl__top-btns {
  margin-left: auto;
}
.cl__toast {
  position: absolute;
  left: 50%;
  top: 62px;
  transform: translateX(-50%);
  z-index: 9;
  padding: 8px 14px;
  border-radius: 9px;
  font-size: 12.5px;
  background: rgba(22, 34, 46, 0.95);
  border: 1px solid #2c3d4d;
  max-width: 78%;
}
.cl__toast.warn {
  background: rgba(42, 31, 18, 0.95);
  border-color: #a1662a;
  color: #ffd9a8;
}
.cl__loading {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 9;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 10px 16px;
  border-radius: 10px;
  font-size: 12.5px;
  color: #b6c8d8;
  background: rgba(10, 18, 25, 0.92);
  border: 1px solid #24333f;
}
.cl__spin {
  width: 13px;
  height: 13px;
  border-radius: 50%;
  border: 2px solid #2b3d4c;
  border-top-color: #2ee6c8;
  animation: cl-spin 0.8s linear infinite;
}
@keyframes cl-spin {
  to { transform: rotate(360deg); }
}
.cl__toast.ok {
  background: rgba(13, 43, 38, 0.95);
  border-color: #1d7a68;
  color: #a7f3e3;
}
.cl__bar {
  position: absolute;
  left: 50%;
  bottom: 18px;
  transform: translateX(-50%);
  z-index: 8;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 11px;
  border-radius: 12px;
  background: rgba(11, 20, 27, 0.92);
  border: 1px solid #263744;
  backdrop-filter: blur(10px);
  max-width: calc(100% - 24px);
}
.cl__selinfo {
  font-size: 12px;
  color: #a9bccb;
  white-space: nowrap;
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.18s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>

