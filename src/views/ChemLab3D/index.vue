<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'
import * as THREE from 'three'
import { useI18n } from 'vue-i18n'
import * as CANNON from 'cannon-es'
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js'
import SceneView from '@/components/SceneView/index.js'
import {
  INSTS, INST_MAP, CAT_LABEL, VESSEL_IDS, REAL_SIZE, MODEL_URL,
  REAGENTS, RG_MAP, REACTION_MAP,
} from './labModel'
import { grp, smoothGlassGeometry } from './lib/chemUtils'
import {
  COLS, ROWS, CELL, SHELF_T, CAB, CAB_Y, CAB_Z,
  BENCH, BENCH_TOP_T, BENCH_Y, RG_CAB, ROOM, CAMERA_HOME,
} from './lib/layout'
import {
  cabinetLabelTexture,
  reagentLabelTexture,
  attachSurfaceLabel,
  attachNameSticker,
} from './lib/labels'
import { createFlameSystem } from './lib/flame'
import { createFpsController } from './lib/fpsControls'
import experimentsData from './experiments.json'
import { assemblePair, findConnection } from './lib/assembly'

const { t } = useI18n()
const container = ref(null)
const toast = reactive({ text: '', kind: '', on: false })
const selected = ref([])
const query = ref('')
const searchEl = ref(null)
const searchOpen = ref(false)
const detectTouchMode = () => (
  window.matchMedia?.('(pointer: coarse)').matches
  || navigator.maxTouchPoints > 0
  || 'ontouchstart' in window
  || window.innerWidth <= 820
)
const touchMode = ref(detectTouchMode())
const webglUnsupported = ref(false)
const experiments = experimentsData.experiments
const expOpen = ref(true)
const instName = (id) => INST_MAP[id]?.name || id
const rgName = (id) => RG_MAP[id]?.name || id
const ports = experimentsData.ports
const activeExperiment = ref(experiments[0] || null)
const activeAssemblies = computed(() => activeExperiment.value?.assemblies || [])

let sceneView = null
let scene = null
let camera = null
let controls = null
let renderer = null
// SwiftShader/llvmpipe 等软件 GL 下物理透射会发白，需要降级
let softwareGL = false
let itemsGroup = null
let debrisGroup = null
const debris = []
let simTime = 0
let debrisFreezeAt = 0
const breakQueue = []
let cabinetItems = []
const rgBottles = new Map()
let roomRoot = null
let roomReady = false
// 门：门板零件挂到铰链组绕门轴转，靠近时给开门/关门按钮
let entryDoor = null
const doorCenter = new THREE.Vector3()
const doorNear = ref(false)
const doorOpen = ref(false)
const DOOR_OPEN_ANGLE = Math.PI * 0.52
let doorAngle = 0
let doorTarget = 0
let modelsReady = false
let drag = null
let ray = new THREE.Raycaster()
let ndc = new THREE.Vector2()

const items = []
let uidN = 0
const objectOf = new WeakMap()
const HD_GLASS_IDS = new Set(INSTS.filter((i) => i.mat === 'glass').map((i) => i.id))

const ROOM_URL = `${import.meta.env.BASE_URL}models/lab-app/lab-room.glb`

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

/* ---------- 器材模型（Blender 导出的 GLB） ---------- */
const reagentCapMatCache = new Map()
const reagentContentMatCache = new Map()
const RG_CAP_COLORS = {
  酸: 0xb8403a, 碱: 0x2f6ea8, 盐: 0xd8d2c2, 指示剂: 0x7a42a8,
  '单质/氧化物': 0x59636e, 有机: 0xc78a2d, 其他: 0x6b8e9e,
}

function reagentVesselOwner(item) {
  return vesselPartOf(item) ? item : null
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
      const name = typeof o.name === 'string' ? o.name : ''
      if (name === 'cap' || name.startsWith('cap_')) caps.push(o)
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
      if (m.transmission > 0.4 && (softwareGL || detectTouchMode())) {
        // 软件渲染/移动端：透射很贵且部分手机 GPU 会黑屏，退回低透明 + 清漆模拟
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
    modelsReady = true
    tryPopulateDynamic()
  }
  // 分批加载：避免几十个请求同时轰炸 CDN，也降低手机峰值内存/GPU 压力
  const queue = [...INSTS]
  let inflight = 0
  const MAX_CONCURRENT = 6
  const next = () => {
    while (inflight < MAX_CONCURRENT && queue.length) {
      const ins = queue.shift()
      inflight++
      sceneView.loadGLB(
        MODEL_URL(ins.id),
        (gltf) => { inflight--; tick(ins.id, gltf.scene); next() },
        undefined,
        () => { inflight--; tick(ins.id, new THREE.Group()); next() },
      )
    }
  }
  next()
}

function tryPopulateDynamic() {
  if (!roomReady || !modelsReady) return
  populateCabinet()
  populateReagentCabinet()
}

function addRoomReflections() {
  // 移动端关闭平面反射（每帧多张 RT 很吃 GPU，是手机黑屏/卡顿的高危项）
  if (detectTouchMode()) return
  const floor = roomRoot?.getObjectByName('chem-floor')
  const benchTop = roomRoot?.getObjectByName('chem-bench-top')
  if (floor) {
    sceneView.addFloorReflection(floor, {
      name: 'FloorReflection',
      color: 0xd6e8f4,
      reflectStrength: 0.5,
      fresnelPower: 1.6,
      blur: 2.2,
      edgeFade: 0.22,
      textureSize: 512,
      reflectGap: 0.002,
      receiveShadow: true,
    })
  }
  if (benchTop) {
    sceneView.addFloorReflection(benchTop, {
      name: 'BenchTopReflection',
      color: 0xdcebf5,
      reflectStrength: 0.3,
      fresnelPower: 1.8,
      blur: 1.7,
      edgeFade: 0.1,
      textureSize: 256,
      reflectGap: 0.0015,
      receiveShadow: true,
    })
  }
}

function tuneRoomMaterials(root) {
  root.traverse((o) => {
    if (!o.isMesh) return
    const name = typeof o.name === 'string' ? o.name : ''
    const mats = Array.isArray(o.material) ? o.material : [o.material]
    mats.forEach((mat) => {
      if (!mat) return
      const matName = typeof mat.name === 'string' ? mat.name : ''
      const isGlass = /glass/i.test(name) || /room_glass/i.test(matName)
      const isView = name === 'window-view' || /window_view/i.test(matName)

      if (isView) {
        // 已经有真实天空，窗外远景片直接隐藏，免得把天空洗成灰白
        o.visible = false
        return
      }

      if (isGlass) {
        mat.transparent = true
        mat.opacity = /door/i.test(name) ? 0.22 : 0.15
        mat.depthWrite = false
        mat.side = THREE.DoubleSide
        mat.roughness = 0.03
        mat.metalness = 0
        mat.envMapIntensity = 1.3
        if ('transmission' in mat && !softwareGL && !detectTouchMode()) {
          mat.transmission = 0.3
          mat.thickness = 0.01
          mat.ior = 1.45
        }
        if ('clearcoat' in mat) {
          mat.clearcoat = 1
          mat.clearcoatRoughness = 0.04
        }
        mat.needsUpdate = true
        o.renderOrder = 2
        return
      }

      if (!mat.emissive) return
      if (name.startsWith('ceiling-lamp')) {
        mat.color?.set(0xfff2dc)
        mat.emissive.set(0xffe2b8)
        mat.emissiveIntensity = 0.82
      }
    })
  })
}

function addCeilingLights(root) {
  const fallbackZ = [0.55, 2.35]
  fallbackZ.forEach((z, i) => {
    const lamp = root.getObjectByName(`ceiling-lamp-${i === 0 ? 'a' : 'b'}`)
    const pos = lamp
      ? new THREE.Box3().setFromObject(lamp).getCenter(new THREE.Vector3())
      : new THREE.Vector3(0, 3.49, z)
    pos.y -= 0.08

    const target = new THREE.Object3D()
    target.position.set(pos.x, 0.86, pos.z - 0.12)
    const light = new THREE.SpotLight(0xffe6c6, 65, 7, 0.9, 0.9, 1.7)
    light.position.copy(pos)
    light.target = target
    light.castShadow = true
    light.shadow.mapSize.set(1024, 1024)
    light.shadow.camera.near = 0.2
    light.shadow.camera.far = 8
    light.shadow.camera.fov = 55
    light.shadow.bias = -0.0003
    light.shadow.normalBias = 0.03
    scene.add(target, light)
  })
}

// 门板零件（门框不动），挂到门轴组成一组才能整体旋转
const DOOR_PARTS = [
  'door-bottom', 'door-top-panel', 'door-stile-a', 'door-stile-b', 'door-glass', 'door-handle',
]

function setupDoor(root) {
  const parts = []
  root.traverse((o) => {
    if (o.isMesh && DOOR_PARTS.includes(o.name)) parts.push(o)
  })
  if (!parts.length) return
  const box = new THREE.Box3()
  parts.forEach((p) => box.expandByObject(p))
  box.getCenter(doorCenter)
  entryDoor = new THREE.Group()
  // 铰链放在门板内侧竖边，绕 Y 轴向室内转开
  entryDoor.position.set(box.max.x, 0, box.min.z)
  root.add(entryDoor)
  parts.forEach((p) => entryDoor.attach(p))
}

function toggleDoor() {
  if (!entryDoor) return
  doorOpen.value = !doorOpen.value
  doorTarget = doorOpen.value ? DOOR_OPEN_ANGLE : 0
  showToast(t(doorOpen.value ? 'chemLab3d.openDoor' : 'chemLab3d.closeDoor'), 'ok')
}

function updateDoor(dt) {
  if (!entryDoor) return
  doorAngle += (doorTarget - doorAngle) * Math.min(1, dt * 7)
  if (Math.abs(doorTarget - doorAngle) < 1e-3) doorAngle = doorTarget
  entryDoor.rotation.y = doorAngle
  if (camera) doorNear.value = camera.position.distanceTo(doorCenter) < 1.9
}

// 门外天空：直接把资产管理项目那张 HDR 全景原样拿来当背景
const SKY_URL = `${import.meta.env.BASE_URL}models/lab-app/sky_1.hdr`
let skyTex = null

function applySky() {
  if (!scene || !skyTex) return
  scene.background = skyTex
  // 背景会被后续的暗色覆盖，这里显式装回去
  scene.backgroundIntensity = 1
}

function addSkyDome() {
  new RGBELoader().load(SKY_URL, (tex) => {
    tex.mapping = THREE.EquirectangularReflectionMapping
    skyTex = tex
    applySky()
  })
}

function loadRoom() {
  return new Promise((resolve) => {
    sceneView.loadGLB(
      ROOM_URL,
      (gltf) => {
        roomRoot = gltf.scene
        const noShadow = new Set([
          'window-glass', 'door-glass', 'window-view',
          'ceiling-lamp-a', 'ceiling-lamp-b',
        ])
        roomRoot.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = !noShadow.has(o.name)
            o.receiveShadow = true
          }
        })
        tuneRoomMaterials(roomRoot)
        scene.add(roomRoot)
        setupDoor(roomRoot)
        addCeilingLights(roomRoot)
        addRoomReflections()
        roomReady = true
        tryPopulateDynamic()
        resolve()
      },
      undefined,
      () => {
        roomReady = true
        resolve()
      },
    )
  })
}

function populateCabinet() {
  if (!roomRoot || cabinetItems.length) return
  const anchorPos = new THREE.Vector3()

  INSTS.forEach((ins, i) => {
    const col = i % COLS
    const row = Math.floor(i / COLS)
    const cellAnchor = roomRoot.getObjectByName(`cab-cell-${row}-${col}`)
    const labelAnchor = roomRoot.getObjectByName(`cab-label-${row}-${col}`)
    if (!cellAnchor) return

    cellAnchor.getWorldPosition(anchorPos)
    const obj = makeInstrument(ins.id)
    const b = obj.userData.box
    const h = Math.max(b.h, 0.001)
    const w = Math.max(b.w, b.d, 0.001)
    obj.scale.setScalar(Math.min((CELL.h * 0.72) / h, (CELL.w * 0.78) / w))
    obj.updateMatrixWorld(true)

    const bb = new THREE.Box3().setFromObject(obj)
    obj.position.set(
      anchorPos.x - (bb.min.x + bb.max.x) / 2,
      anchorPos.y + 0.004 - bb.min.y,
      anchorPos.z - (bb.min.z + bb.max.z) / 2,
    )
    obj.userData.cabId = ins.id
    scene.add(obj)

    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.272, 0.068),
      new THREE.MeshBasicMaterial({
        map: cabinetLabelTexture(ins.name),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    )
    if (labelAnchor) label.position.copy(labelAnchor.getWorldPosition(new THREE.Vector3()))
    label.renderOrder = 20
    label.raycast = () => {}
    scene.add(label)

    const cab = { id: ins.id, name: ins.name, obj, label, out: 0, match: true }
    bindCabinetPick(cab)
    cabinetItems.push(cab)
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

let reagentShelfPopulated = false

function populateReagentCabinet() {
  if (!roomRoot || reagentShelfPopulated) return
  reagentShelfPopulated = true
  const pos = new THREE.Vector3()

  REAGENTS.slice(0, RG_CAB.rows * RG_CAB.cols).forEach((r, i) => {
    const slot = roomRoot.getObjectByName(`rg-slot-${i}`)
    if (!slot) return
    slot.getWorldPosition(pos)
    const bottle = createReagentBottle(r)
    bottle.position.copy(pos)
    bottle.rotation.y = -Math.PI / 2
    bindReagentShelfPick(bottle, r.id)
    scene.add(bottle)
    rgBottles.set(r.id, bottle)
  })

  const titleAnchor = roomRoot.getObjectByName('rg-title')
  if (titleAnchor) {
    const title = new THREE.Mesh(
      new THREE.PlaneGeometry(0.38, 0.095),
      new THREE.MeshBasicMaterial({
        map: cabinetLabelTexture('药品试剂柜'),
        transparent: true,
        toneMapped: false,
      }),
    )
    title.position.copy(titleAnchor.getWorldPosition(new THREE.Vector3()))
    title.rotation.y = -Math.PI / 2
    title.renderOrder = 6
    title.raycast = () => {}
    scene.add(title)
  }
}

/** out 计数：从柜里取走一件就隐藏该格，放回去（拆除/丢弃）再显示 */
function setCabinetOut(id, delta) {
  const c = cabinetItems.find((x) => x.id === id)
  if (!c) return
  c.out = Math.max(0, c.out + delta)
  const visible = c.out === 0 && c.match
  c.obj.visible = visible
  if (c.label) c.label.visible = visible
  if (c.out > 0 && cabSelObj === c.obj) setCabOutline(null)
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
  const dt = delta || 0.016
  simTime += dt
  world.step(1 / 60, Math.min(dt, 0.12), 8)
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
  // 碎片物理只演 1.4s，之后整批摘掉刚体，静态网格不可能再抖
  if (simTime >= debrisFreezeAt && debris.some((d) => d.body)) {
    for (const d of debris) {
      if (!d.body) continue
      world.removeBody(d.body)
      d.body = null
    }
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
  const cols = 5
  for (let i = 0; i < count; i++) {
    const sx = Math.max(0.012, Math.min(size.x, size.z) * (0.12 + Math.random() * 0.22))
    const sy = 0.004 + Math.random() * 0.008
    const sz = Math.max(0.012, Math.min(size.x, size.z) * (0.1 + Math.random() * 0.2))
    const mesh = new THREE.Mesh(shardGeo, shardMat)
    mesh.scale.set(sx, sy, sz)
    // 按网格错位生成，避免碎片初始相互穿插导致永远分离不出来
    const gx = ((i % cols) + 0.5) / cols - 0.5
    const gz = ((Math.floor(i / cols) % cols) + 0.5) / cols - 0.5
    mesh.position.set(
      center.x + gx * size.x * 0.9,
      center.y + ((i % 3) - 1) * Math.min(size.y, 0.03) * 0.6,
      center.z + gz * size.z * 0.9,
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
    body.linearDamping = 0.2
    body.angularDamping = 0.5
    world.addBody(body)
    debris.push({ obj: mesh, body, pivot: new THREE.Vector3() })
  }
  debrisFreezeAt = simTime + 1.4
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

/* ---------- 火焰粒子 ---------- */
const flameSystem = createFlameSystem()
const attachFlame = (item) => flameSystem.attach(item)
const clearFlames = (object) => flameSystem.clear(object)
const updateFlames = (time) => flameSystem.update(time)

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

function addItem(partId, name, x, z) {
  const obj = makeInstrument(partId, true, true)
  obj.position.set(x, BENCH_Y, z)
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
  itemsGroup.add(obj)
  const item = {
    uid: 'i' + ++uidN, name, parts: [partId], obj, contents: [],
    body: null, pivot: null, flames: null, breakable: false, broken: false, breakQueued: false,
    assembly: null, children: [],
  }
  items.push(item)
  objectOf.set(obj, item)
  bindItemPick(obj)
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
    uid: 'r' + ++uidN, name: rg.name, parts: [], obj, contents: [],
    body: null, pivot: null, flames: null, reagentId: rid,
    breakable: false, broken: false, breakQueued: false,
    assembly: null, children: [],
  }
  items.push(item)
  objectOf.set(obj, item)
  bindItemPick(obj)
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
  item.obj.traverse((o) => {
    if (o.userData?.__chemPickBound && typeof o.offAll === 'function') o.offAll()
  })
  itemsGroup.remove(item.obj)
  const i = items.indexOf(item)
  if (i >= 0) items.splice(i, 1)
  selected.value = selected.value.filter((u) => u !== item.uid)
  syncOutline()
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
  if (i >= 0) selected.value.splice(i, 1)
  else selected.value.push(item.uid)
  syncOutline()
}

const selectedItems = computed(() => selected.value.map((u) => items.find((i) => i.uid === u)).filter(Boolean))
const selText = computed(() => {
  const n = selectedItems.value.length
  if (!n) return ''
  if (n === 1) return t('chemLab3d.selectedOne', { a: selectedItems.value[0].name })
  return t('chemLab3d.selectedMany', { n })
})
const canAssemble = computed(() => {
  const sel = selectedItems.value
  if (sel.length !== 2) return false
  const [a, b] = sel
  if (a.reagentId || b.reagentId || a.parts.length !== 1 || b.parts.length !== 1) return false
  return !!findConnection(activeAssemblies.value, a.parts[0], b.parts[0])
})
const canDetach = computed(() => {
  const it = selectedItems.value[0]
  return !!it && (!!it.assembly || (it.children?.length > 0))
})

function removeSelected() {
  for (const it of [...selectedItems.value]) {
    if (it.assembly) detachItem(it)
    if (it.children?.length) {
      for (const uid of [...it.children]) {
        const c = items.find((i) => i.uid === uid)
        if (c) detachItem(c)
      }
    }
    removeItem(it)
  }
  selected.value = []
  syncOutline()
}

/* ---------- 组装 ---------- */
function rootOf(item) {
  let it = item
  const seen = new Set()
  while (it.assembly && !seen.has(it.uid)) {
    seen.add(it.uid)
    const p = items.find((i) => i.uid === it.assembly.parentUid)
    if (!p) break
    it = p
  }
  return it
}

function detachItem(item) {
  if (!item.assembly) return
  const parent = items.find((i) => i.uid === item.assembly.parentUid)
  itemsGroup.attach(item.obj)
  attachBody(item)
  item.assembly = null
  if (parent) {
    const i = parent.children.indexOf(item.uid)
    if (i >= 0) parent.children.splice(i, 1)
  }
}

function doAssemble(parentItem, childItem, conn) {
  if (childItem.assembly) return
  if (childItem.body && world) {
    if (childItem.onCollide) childItem.body.removeEventListener('collide', childItem.onCollide)
    world.removeBody(childItem.body)
    childItem.body = null
  }
  const pDef = ports[conn.parent]?.[conn.parentPort]
  const cDef = ports[conn.child]?.[conn.childPort]
  if (!pDef || !cDef) return
  assemblePair(parentItem.obj, childItem.obj, pDef, cDef, conn.insert || 0)
  childItem.assembly = { parentUid: parentItem.uid, conn }
  parentItem.children.push(childItem.uid)
}

function assembleSelected() {
  const sel = selectedItems.value
  if (sel.length !== 2) return
  const [a, b] = sel
  const conn = findConnection(activeAssemblies.value, a.parts[0], b.parts[0])
  if (!conn) return
  const parentItem = a.parts[0] === conn.parent ? a : b
  const childItem = a.parts[0] === conn.child ? a : b
  doAssemble(parentItem, childItem, conn)
  selected.value = []
  syncOutline()
  showToast(t('chemLab3d.assembled', { a: childItem.name, b: parentItem.name }))
}

function detachSelected() {
  const it = selectedItems.value[0]
  if (!it) return
  if (it.assembly) {
    detachItem(it)
  } else if (it.children?.length) {
    for (const uid of [...it.children]) {
      const c = items.find((i) => i.uid === uid)
      if (c) detachItem(c)
    }
  }
  selected.value = []
  syncOutline()
}

function assembleExperiment(exp) {
  if (!modelsReady) return
  for (const it of [...items]) {
    if (it.assembly) detachItem(it)
  }
  for (const it of [...items]) removeItem(it)
  selected.value = []

  const spawned = new Map()
  const ensureItem = (instId) => {
    if (spawned.has(instId)) return spawned.get(instId)
    const cab = cabinetItems.find((c) => c.id === instId)
    if (!cab) return null
    const item = spawnCabinetItem(cab)
    spawned.set(instId, item)
    return item
  }
  const rootId = exp.assemblies[0]?.parent
  const rootItem = rootId ? ensureItem(rootId) : null
  if (rootItem) {
    rootItem.obj.position.set(0, BENCH_Y, 0.2)
    rootItem.obj.updateMatrixWorld(true)
    if (rootItem.body) {
      if (rootItem.onCollide) rootItem.body.removeEventListener('collide', rootItem.onCollide)
      world.removeBody(rootItem.body)
      rootItem.body = null
    }
  }
  for (const conn of exp.assemblies) {
    const p = ensureItem(conn.parent)
    const c = ensureItem(conn.child)
    if (p && c && p !== c) doAssemble(p, c, conn)
  }
  syncOutline()
}

/* ---------- 拾取与自由拖拽 ---------- */
const dragDir = new THREE.Vector3()
let downEmpty = false
let downXY = [0, 0]

function toNDC(e) {
  const r = renderer.domElement.getBoundingClientRect()
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
}

function pickItem(exclude = null) {
  ray.setFromCamera(ndc, camera)
  const hits = ray.intersectObjects(itemsGroup.children, true)
  for (const hit of hits) {
    let o = hit.object
    while (o && !objectOf.has(o)) o = o.parent
    const item = o ? objectOf.get(o) : null
    if (item && item !== exclude) return item
  }
  return null
}

function isWorldVisible(obj) {
  let o = obj
  while (o) {
    if (!o.visible) return false
    o = o.parent
  }
  return true
}

function itemFromHit(hit) {
  let o = hit
  while (o && !objectOf.has(o)) o = o.parent
  return o ? objectOf.get(o) : null
}

// 直接订阅真实模型网格；SceneView 内部完成递归射线检测，不额外加拾取盒
function bindObjectDown(root, handler) {
  if (!root || root.userData.__chemPickBound || typeof root.on !== 'function') return
  root.userData.__chemPickBound = true
  root.on('mousedown', (eventRoot, hit, point, event) => {
    if (!isWorldVisible(root) || !event) return
    downEmpty = false
    handler(hit, point, event)
  })
}

function bindItemPick(root) {
  bindObjectDown(root, (hit, point, event) => {
    const item = itemFromHit(hit)
    if (!item) return
    const target = rootOf(item)
    controls.enabled = false
    setCabOutline(null)
    const wasSelected = selected.value.includes(target.uid)
    if (!wasSelected) toggleSelect(target)
    startItemDrag(target, point, event, wasSelected)
  })
}

function beginCabinetDown(cab, event) {
  controls.enabled = false
  selected.value = []
  syncOutline()
  setCabOutline(cab.id)
  drag = { kind: 'cabinet-pending', cab, startX: event.clientX, startY: event.clientY }
}

function bindCabinetPick(cab) {
  bindObjectDown(cab.obj, (_hit, _point, event) => beginCabinetDown(cab, event))
}

function beginReagentShelfDown(reagentId, source, event) {
  controls.enabled = false
  selected.value = []
  syncOutline()
  cabSelObj = source
  syncOutline()
  drag = {
    kind: 'rg-pending',
    rgId: reagentId,
    source,
    startX: event.clientX,
    startY: event.clientY,
  }
}

function bindReagentShelfPick(root, reagentId) {
  bindObjectDown(root, (_hit, _point, event) => beginReagentShelfDown(reagentId, root, event))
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
  const item = addItem(cab.id, cab.name, from.x, from.z)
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
  // 具体命中由 SceneView 的 Object3D 事件回调处理；这里只记录空白点击用于取消选中
  downEmpty = true
  downXY = [e.clientX, e.clientY]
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
      const vesselTarget = reagentVesselOwner(target)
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
const searchResults = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return []
  const apps = INSTS
    .filter((i) => i.name.includes(q) || i.en.toLowerCase().includes(q) || (CAT_LABEL[i.cat] || '').includes(q))
    .map((i) => ({ type: 'app', id: i.id, name: i.name }))
  const rgs = REAGENTS
    .filter((r) => r.name.includes(q) || (r.f || '').toLowerCase().includes(q) || r.cat.includes(q))
    .map((r) => ({ type: 'rg', id: r.id, name: r.name }))
  return [...apps, ...rgs].slice(0, 8)
})

function applySearch() {
  searchOpen.value = !!query.value.trim()
  const q = query.value.trim().toLowerCase()
  cabinetItems.forEach((c) => {
    const ins = INST_MAP[c.id]
    c.match = !q || ins.name.includes(q) || ins.en.toLowerCase().includes(q) || CAT_LABEL[ins.cat].includes(q)
    const visible = c.match && c.out === 0
    c.obj.visible = visible
    if (c.label) c.label.visible = visible
  })
}

function pickResult(r) {
  const id = r.id
  query.value = ''
  applySearch()
  const target = r.type === 'app'
    ? (cabinetItems.find((c) => c.id === id)?.obj || null)
    : (rgBottles.get(id) || null)
  if (target) {
    target.visible = true
    flashObject(target)
    lookAtObject(target)
  }
  searchEl.value?.blur()
}

function pickFirst() {
  if (searchResults.value.length) pickResult(searchResults.value[0])
}

/* ---------- 搜索高亮（发射光脉冲，移动端无后处理也可见） ---------- */
let flashCancel = null

function flashObject(root, ms = 2600) {
  if (flashCancel) flashCancel()
  flashCancel = null
  if (!root) return
  const swaps = []
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return
    const isArr = Array.isArray(o.material)
    const mats = isArr ? o.material : [o.material]
    let changed = false
    const cloned = mats.map((m) => {
      if (!m || !m.emissive) return m
      const c = m.clone()
      c.emissive = new THREE.Color(0xffc94d)
      c.emissiveIntensity = 0.3
      changed = true
      return c
    })
    if (!changed) return
    swaps.push({ o, isArr, mats })
    o.material = isArr ? cloned : cloned[0]
  })
  if (!swaps.length) return

  const t0 = performance.now()
  let raf = 0
  const finish = () => {
    cancelAnimationFrame(raf)
    swaps.forEach(({ o, isArr, mats }) => { o.material = isArr ? mats : mats[0] })
    flashCancel = null
  }
  const tick = () => {
    const k = (performance.now() - t0) / ms
    if (k >= 1) { finish(); return }
    const pulse = 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(k * Math.PI * 6))
    swaps.forEach(({ o }) => {
      const cur = Array.isArray(o.material) ? o.material : [o.material]
      cur.forEach((m) => { if (m && m.emissiveIntensity !== undefined) m.emissiveIntensity = pulse })
    })
    raf = requestAnimationFrame(tick)
  }
  flashCancel = finish
  tick()
}

function lookAtObject(obj) {
  if (!camera || !controls || !obj) return
  const p = new THREE.Vector3()
  obj.getWorldPosition(p)
  controls.reset(camera.position.toArray(), p.toArray())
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

const PLAYER_RADIUS = 0.24
const PLAYER_BOXES = [
  {
    minX: -BENCH.w / 2 - PLAYER_RADIUS,
    maxX: BENCH.w / 2 + PLAYER_RADIUS,
    minZ: BENCH.z - BENCH.d / 2 - PLAYER_RADIUS,
    maxZ: BENCH.z + BENCH.d / 2 + PLAYER_RADIUS,
  },
  {
    minX: RG_CAB.x - RG_CAB.d / 2 - PLAYER_RADIUS,
    maxX: RG_CAB.x + RG_CAB.d / 2 + PLAYER_RADIUS,
    minZ: RG_CAB.z - RG_CAB.w / 2 - PLAYER_RADIUS,
    maxZ: RG_CAB.z + RG_CAB.w / 2 + PLAYER_RADIUS,
  },
]

function canPlayerStand(x, z) {
  if (
    x < ROOM.minX + PLAYER_RADIUS || x > ROOM.maxX - PLAYER_RADIUS ||
    z < ROOM.minZ + PLAYER_RADIUS || z > ROOM.maxZ - PLAYER_RADIUS
  ) return false
  return !PLAYER_BOXES.some((b) => (
    x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ
  ))
}

function movePlayer(dx, dz) {
  const p = camera.position
  if (canPlayerStand(p.x + dx, p.z)) p.x += dx
  if (canPlayerStand(p.x, p.z + dz)) p.z += dz
}

function updateTouchMode() {
  touchMode.value = detectTouchMode()
}

function holdMove(dir, pressed, event) {
  event.preventDefault()
  controls?.pressDirection(dir, pressed)
}

/* ---------- 初始化 ---------- */
function resetView() {
  controls.reset(CAMERA_HOME.position, CAMERA_HOME.target)
}

/** 相机活动范围交给 controls 的 panLimit 管，逐帧夹紧会白白吃掉性能 */
onMounted(() => {
  // 部分手机 WebView / 旧浏览器缺少 WebGL2，three r187 无法渲染，直接给出常驻提示避免黑屏
  if (!document.createElement('canvas').getContext('webgl2')) {
    webglUnsupported.value = true
    return
  }
  const isMobile = detectTouchMode()
  sceneView = new SceneView(container.value, {
    bgColor: 0x0a1118,
    environment: true,
    environmentIntensity: 0.35,
    backgroundIntensity: 0,
    shadowMapEnabled: true,
    shadowMapType: THREE.PCFShadowMap,
    floor: { enabled: false },
    camera: { fov: 58, near: 0.01, far: 30 },
    quality: { maxPixelRatio: isMobile ? 1 : 1.5 },
    fog: { enabled: true, color: 0x0a1118, near: 5.5, far: 15 },
    ambLight: { enabled: true, color: 0x9fb4c8, intensity: 0.16 },
    hemiLight: {
      enabled: true,
      skyColor: 0x9fbcd6,
      groundColor: 0x3a2a20,
      intensity: 0.14,
    },
    dirLight: {
      enabled: true,
      color: 0xfff0d8,
      intensity: 1.5,
      position: { x: -6.6, y: 3.0, z: -0.1 },
      target: { x: 0.4, y: 0.2, z: -0.3 },
      castShadow: true,
      shadowCameraLeft: -4,
      shadowCameraRight: 4,
      shadowCameraTop: 5,
      shadowCameraBottom: -3,
      shadowCameraNear: 0.5,
      shadowCameraFar: 18,
      shadowCameraMapSize: { width: 1024, height: 1024 },
      shadowRadius: 4,
      blurSamples: 8,
      shadowIntensity: 0.5,
      bias: -0.0004,
      normalBias: 0.02,
    },
    control: { enabled: false },
    postProcessing: {
      enabled: !isMobile,
      smaa: { enabled: true },
      bloom: { enabled: false },
      vignette: { enabled: true, offset: 1.35, darkness: 0.38 },
      output: {
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 0.88,
      },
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
  renderer = sceneView.renderer
  try {
    const gl = renderer.getContext()
    const dbg = gl.getExtension('WEBGL_debug_renderer_info')
    const name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : ''
    softwareGL = /swiftshader|llvmpipe|software|microsoft basic render/i.test(name)
  } catch {
    softwareGL = false
  }
  camera.fov = CAMERA_HOME.fov
  camera.updateProjectionMatrix()
  touchMode.value = detectTouchMode()
  window.addEventListener('resize', updateTouchMode)
  controls = createFpsController(camera, renderer.domElement, {
    move: movePlayer,
    isLookBlocked: () => !!drag,
    isMovementBlocked: () => !!drag,
  })

  // HDR 只保留玻璃反射所需的弱环境光，背景固定为室内暗色
  sceneView.whenReady?.().then(() => {
    if (!scene) return
    scene.environmentIntensity = 0.35
    scene.background = new THREE.Color(0x0a1118)
    applySky()
    if (renderer) renderer.toneMappingExposure = 0.88
  })

  itemsGroup = new THREE.Group()
  scene.add(itemsGroup)
  debrisGroup = new THREE.Group()
  scene.add(debrisGroup)

  addSkyDome()
  initPhysics()
  resetView()
  // 先加载房间（含灯光/反射），房间就绪后再批量加载器材，避免首屏一片黑
  loadRoom().then(() => loadModels())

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
    controls?.update(dt)
    syncPhysics(dt)
    updateFlames(elapsed)
    updateDoor(dt)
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
  window.removeEventListener('resize', updateTouchMode)
  controls?.dispose?.()
  controls = null
  flameSystem.reset()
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
</script>

<template>
  <div class="cl">
    <div ref="container" class="cl__stage">
      <!-- 顶部居中搜索 -->
      <div class="cl__top">
        <div class="cl__brand">{{ t('chemLab3d.title') }}</div>
        <div class="cl__searchwrap" :class="{ 'is-open': searchOpen && searchResults.length }">
          <svg class="cl__search-ico" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <line x1="16.2" y1="16.2" x2="21" y2="21" />
          </svg>
          <input
            ref="searchEl"
            v-model="query"
            class="cl__search"
            type="text"
            :placeholder="t('chemLab3d.searchPlaceholder')"
            autocomplete="off"
            spellcheck="false"
            @input="applySearch"
            @focus="searchOpen = true"
            @blur="searchOpen = false"
            @keydown.enter.prevent="pickFirst"
            @keydown.esc="searchOpen = false"
          />
          <button
            v-if="query"
            class="cl__search-clear"
            aria-label="clear"
            @pointerdown.prevent="query = ''; applySearch()"
          >×</button>
          <div v-if="searchOpen && searchResults.length" class="cl__search-list">
            <button
              v-for="r in searchResults"
              :key="r.type + r.id"
              class="cl__search-item"
              @pointerdown.prevent="pickResult(r)"
            >
              <span class="cl__search-tag" :class="'is-' + r.type">{{ r.type === 'rg' ? '药' : '器' }}</span>
              <span class="cl__search-name">{{ r.name }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- 右上角：实验数据面板（读 experiments.json，后续加实验即多一条） -->
      <aside class="cl__exp" :class="{ 'is-open': expOpen }">
        <button class="cl__exp-tab" @click="expOpen = !expOpen">
          {{ t('chemLab3d.experiments') }}
        </button>
        <div v-if="expOpen" class="cl__exp-body">
          <template v-for="exp in experiments" :key="exp.id">
            <div class="cl__exp-head">
              <span class="cl__exp-name">{{ exp.name }}</span>
              <span class="cl__exp-cat">{{ exp.category }}</span>
            </div>
            <p class="cl__exp-eq">{{ exp.equation }}</p>
            <p class="cl__exp-desc">{{ exp.description }}</p>
            <div class="cl__exp-sec">
              <span class="cl__exp-k">{{ t('chemLab3d.apparatus') }}</span>
              <span v-for="a in exp.apparatus" :key="a" class="cl__exp-chip">{{ instName(a) }}</span>
            </div>
            <div class="cl__exp-sec">
              <span class="cl__exp-k">{{ t('chemLab3d.reagents') }}</span>
              <span v-for="r in exp.reagents" :key="r" class="cl__exp-chip is-rg">{{ rgName(r) }}</span>
            </div>
            <div class="cl__exp-sec">
              <span class="cl__exp-k">{{ t('chemLab3d.steps') }}</span>
              <ol class="cl__exp-steps">
                <li v-for="(s, i) in exp.steps" :key="i">{{ s }}</li>
              </ol>
            </div>
            <button class="cl__exp-run" @click="assembleExperiment(exp)">
              {{ t('chemLab3d.autoAssemble') }}
            </button>
          </template>
        </div>
      </aside>

      <transition name="fade">
        <div v-if="toast.on" class="cl__toast" :class="toast.kind">{{ toast.text }}</div>
      </transition>

      <div v-if="!loading.done && !webglUnsupported" class="cl__loading">
        <i class="cl__spin" />
        {{ t('chemLab3d.loadingModel', { n: loading.n, total: loading.total }) }}
      </div>

      <div v-if="webglUnsupported" class="cl__webgl-err">
        {{ t('chemLab3d.webglUnsupported') }}
      </div>

      <div v-if="showBar" class="cl__bar">
        <span class="cl__selinfo">{{ selText }}</span>
        <el-button v-if="canAssemble" type="primary" size="small" @click="assembleSelected">
          {{ t('chemLab3d.assemble') }}
        </el-button>
        <el-button v-if="canDetach" size="small" @click="detachSelected">
          {{ t('chemLab3d.detach') }}
        </el-button>
        <el-button type="danger" size="small" @click="removeSelected">
          {{ t('chemLab3d.remove') }}
        </el-button>
        <el-button size="small" text @click="selected = []">{{ t('chemLab3d.cancel') }}</el-button>
      </div>

      <!-- 靠近门时：开门 / 关门 -->
      <transition name="fade">
        <button v-if="doorNear" class="cl__door" @click="toggleDoor">
          {{ t(doorOpen ? 'chemLab3d.closeDoor' : 'chemLab3d.openDoor') }}
        </button>
      </transition>

      <!-- 底部中间：重置视角 -->
      <button class="cl__reset" @click="resetView">{{ t('chemLab3d.resetView') }}</button>

      <!-- 右下角说明 -->
      <div class="cl__hint">{{ touchMode ? t('chemLab3d.touchHint') : t('chemLab3d.walkHint') }}</div>

      <!-- 左下角方向键 -->
      <div class="cl__pad" :class="{ 'is-show': touchMode }" @contextmenu.prevent>
        <button
          class="cl__pad-btn is-up"
          :aria-label="t('chemLab3d.moveForward')"
          @pointerdown="holdMove('forward', true, $event)"
          @pointerup="holdMove('forward', false, $event)"
          @pointercancel="holdMove('forward', false, $event)"
          @pointerleave="holdMove('forward', false, $event)"
        >▲</button>
        <button
          class="cl__pad-btn is-left"
          :aria-label="t('chemLab3d.moveLeft')"
          @pointerdown="holdMove('left', true, $event)"
          @pointerup="holdMove('left', false, $event)"
          @pointercancel="holdMove('left', false, $event)"
          @pointerleave="holdMove('left', false, $event)"
        >◀</button>
        <button
          class="cl__pad-btn is-down"
          :aria-label="t('chemLab3d.moveBack')"
          @pointerdown="holdMove('back', true, $event)"
          @pointerup="holdMove('back', false, $event)"
          @pointercancel="holdMove('back', false, $event)"
          @pointerleave="holdMove('back', false, $event)"
        >▼</button>
        <button
          class="cl__pad-btn is-right"
          :aria-label="t('chemLab3d.moveRight')"
          @pointerdown="holdMove('right', true, $event)"
          @pointerup="holdMove('right', false, $event)"
          @pointercancel="holdMove('right', false, $event)"
          @pointerleave="holdMove('right', false, $event)"
        >▶</button>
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
  z-index: 12;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 14px 16px;
  pointer-events: none;
}
.cl__top > * {
  pointer-events: auto;
}
.cl__brand {
  position: absolute;
  left: 16px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.5px;
  padding: 7px 12px;
  border-radius: 10px;
  background: rgba(10, 16, 22, 0.62);
  border: 1px solid rgba(46, 230, 200, 0.18);
  color: #d7f6ef;
  backdrop-filter: blur(10px);
}
.cl__brand::before {
  content: '';
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #2ee6c8;
  box-shadow: 0 0 8px #2ee6c8;
}
.cl__searchwrap {
  position: relative;
  display: flex;
  align-items: center;
  width: min(420px, 62vw);
  height: 40px;
  border-radius: 999px;
  background: rgba(12, 20, 28, 0.78);
  border: 1px solid rgba(94, 126, 145, 0.32);
  backdrop-filter: blur(12px);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.35);
  transition: border-color 0.2s, box-shadow 0.2s;
}
.cl__searchwrap.is-open,
.cl__searchwrap:focus-within {
  border-color: rgba(46, 230, 200, 0.65);
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.4), 0 0 0 3px rgba(46, 230, 200, 0.12);
}
.cl__search-ico {
  flex: none;
  margin-left: 14px;
  stroke: #7e93a6;
  stroke-width: 2;
  fill: none;
  stroke-linecap: round;
}
.cl__searchwrap:focus-within .cl__search-ico {
  stroke: #2ee6c8;
}
.cl__search {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0 12px;
  border: 0;
  outline: none;
  background: transparent;
  color: #eaf3f7;
  font-size: 14px;
}
.cl__search::placeholder {
  color: #7e93a6;
}
.cl__search-clear {
  flex: none;
  width: 24px;
  height: 24px;
  margin-right: 8px;
  border: 0;
  border-radius: 50%;
  background: rgba(94, 126, 145, 0.25);
  color: #aebfcd;
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
}
.cl__search-list {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(100% + 8px);
  z-index: 20;
  overflow: hidden;
  border-radius: 14px;
  padding: 6px;
  background: rgba(13, 22, 30, 0.96);
  border: 1px solid rgba(94, 126, 145, 0.28);
  backdrop-filter: blur(14px);
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.45);
}
.cl__search-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 10px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: #dce8f0;
  font-size: 13.5px;
  text-align: left;
  cursor: pointer;
}
.cl__search-item:hover,
.cl__search-item:active {
  background: rgba(46, 230, 200, 0.12);
}
.cl__search-tag {
  flex: none;
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
}
.cl__search-tag.is-app {
  background: rgba(46, 230, 200, 0.16);
  color: #2ee6c8;
}
.cl__search-tag.is-rg {
  background: rgba(255, 201, 77, 0.16);
  color: #ffc94d;
}
.cl__search-name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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
.cl__webgl-err {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 10;
  max-width: min(86%, 420px);
  padding: 16px 18px;
  border-radius: 12px;
  font-size: 13.5px;
  line-height: 1.6;
  text-align: center;
  color: #ffd9d2;
  background: rgba(38, 15, 15, 0.96);
  border: 1px solid #7a2d24;
}
.cl__toast.ok {
  background: rgba(13, 43, 38, 0.95);
  border-color: #1d7a68;
  color: #a7f3e3;
}
.cl__bar {
  position: absolute;
  left: 50%;
  bottom: 84px;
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
.cl__hint {
  position: absolute;
  right: 16px;
  bottom: 16px;
  z-index: 6;
  max-width: 240px;
  padding: 7px 11px;
  border-radius: 10px;
  font-size: 11px;
  line-height: 1.45;
  color: #9fb3c4;
  background: rgba(10, 18, 25, 0.66);
  border: 1px solid rgba(44, 61, 77, 0.7);
  pointer-events: none;
}
.cl__reset {
  position: absolute;
  left: 50%;
  bottom: 22px;
  transform: translateX(-50%);
  z-index: 10;
  padding: 9px 18px;
  border: 1px solid rgba(46, 230, 200, 0.3);
  border-radius: 999px;
  background: rgba(12, 20, 28, 0.78);
  color: #c8f6ee;
  font-size: 12.5px;
  letter-spacing: 0.5px;
  backdrop-filter: blur(10px);
  cursor: pointer;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.32);
  transition: background 0.2s, border-color 0.2s;
}
.cl__reset:hover,
.cl__reset:active {
  background: rgba(46, 230, 200, 0.16);
  border-color: rgba(46, 230, 200, 0.6);
}
.cl__door {
  position: absolute;
  left: 50%;
  bottom: 68px;
  transform: translateX(-50%);
  z-index: 10;
  padding: 9px 18px;
  border: 1px solid rgba(46, 230, 200, 0.55);
  border-radius: 999px;
  background: rgba(46, 230, 200, 0.18);
  color: #d6fbf4;
  font-size: 12.5px;
  letter-spacing: 0.5px;
  backdrop-filter: blur(10px);
  cursor: pointer;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.34);
  transition: background 0.2s, border-color 0.2s;
}
.cl__door:hover,
.cl__door:active {
  background: rgba(46, 230, 200, 0.3);
  border-color: rgba(46, 230, 200, 0.85);
}
.cl__pad {
  position: absolute;
  left: 18px;
  bottom: 22px;
  z-index: 10;
  display: none;
  grid-template-columns: repeat(3, 52px);
  grid-template-rows: repeat(3, 52px);
  gap: 6px;
  pointer-events: auto;
  touch-action: none;
}
.cl__pad.is-show {
  display: grid;
}
@media (pointer: coarse), (max-width: 820px) {
  .cl__pad {
    display: grid;
  }
}
.cl__pad-btn {
  border: 1px solid rgba(94, 126, 145, 0.55);
  border-radius: 14px;
  color: #d9ecf5;
  background: rgba(17, 31, 41, 0.72);
  backdrop-filter: blur(8px);
  font-size: 16px;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
.cl__pad-btn:active {
  background: rgba(46, 230, 200, 0.32);
  border-color: #2ee6c8;
}
.cl__pad-btn.is-up { grid-column: 2; grid-row: 1; }
.cl__pad-btn.is-left { grid-column: 1; grid-row: 2; }
.cl__pad-btn.is-down { grid-column: 2; grid-row: 3; }
.cl__pad-btn.is-right { grid-column: 3; grid-row: 2; }
@media (pointer: coarse), (max-width: 768px) {
  .cl__hint {
    right: 12px;
    bottom: 12px;
    max-width: 46%;
    font-size: 10px;
  }
  .cl__searchwrap {
    width: min(420px, 86vw);
  }
  .cl__brand {
    display: none;
  }
  .cl__bar {
    bottom: 78px;
  }
  .cl__door {
    bottom: 62px;
  }
}
@media (max-width: 480px) {
  .cl__pad {
    grid-template-columns: repeat(3, 44px);
    grid-template-rows: repeat(3, 44px);
    gap: 5px;
    left: 12px;
    bottom: 12px;
  }
  .cl__pad-btn {
    border-radius: 12px;
    font-size: 14px;
  }
  .cl__reset {
    bottom: 16px;
    padding: 8px 14px;
    font-size: 11.5px;
  }
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.18s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
.cl__exp {
  position: absolute;
  right: 16px;
  top: 16px;
  z-index: 12;
  width: 266px;
  pointer-events: auto;
}
.cl__exp-tab {
  width: 100%;
  padding: 9px 12px;
  border: 1px solid rgba(46, 230, 200, 0.3);
  border-radius: 12px;
  background: rgba(12, 20, 28, 0.82);
  color: #c8f6ee;
  font-size: 13px;
  letter-spacing: 0.5px;
  backdrop-filter: blur(10px);
  cursor: pointer;
  text-align: left;
}
.cl__exp-body {
  margin-top: 8px;
  padding: 12px;
  border-radius: 14px;
  background: rgba(11, 20, 27, 0.92);
  border: 1px solid #263744;
  backdrop-filter: blur(12px);
  max-height: calc(100vh - 140px);
  overflow: auto;
}
.cl__exp-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.cl__exp-name {
  font-size: 14px;
  font-weight: 700;
  color: #eaf3f7;
}
.cl__exp-cat {
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 10.5px;
  background: rgba(46, 230, 200, 0.14);
  color: #2ee6c8;
}
.cl__exp-eq {
  margin: 9px 0 6px;
  font-size: 13px;
  color: #ffd98a;
  font-weight: 600;
  letter-spacing: 0.3px;
}
.cl__exp-desc {
  margin: 0 0 10px;
  font-size: 11.5px;
  line-height: 1.55;
  color: #9fb3c4;
}
.cl__exp-sec {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
}
.cl__exp-k {
  flex-basis: 100%;
  font-size: 11px;
  color: #7e93a6;
  letter-spacing: 0.5px;
}
.cl__exp-chip {
  padding: 3px 8px;
  border-radius: 7px;
  font-size: 11px;
  background: rgba(46, 230, 200, 0.12);
  color: #bff5ec;
  border: 1px solid rgba(46, 230, 200, 0.18);
}
.cl__exp-chip.is-rg {
  background: rgba(255, 201, 77, 0.12);
  color: #ffe1a1;
  border-color: rgba(255, 201, 77, 0.2);
}
.cl__exp-steps {
  margin: 4px 0 0;
  padding-left: 18px;
  font-size: 11.5px;
  line-height: 1.7;
  color: #b6c8d8;
}
.cl__exp-run {
  width: 100%;
  margin-top: 4px;
  padding: 8px 10px;
  border: 1px solid rgba(46, 230, 200, 0.45);
  border-radius: 9px;
  background: linear-gradient(135deg, rgba(46, 230, 200, 0.18), rgba(46, 230, 200, 0.06));
  color: #bff5ec;
  font-size: 12.5px;
  letter-spacing: 0.5px;
  cursor: pointer;
  transition: background 0.15s, transform 0.05s;
}
.cl__exp-run:hover {
  background: linear-gradient(135deg, rgba(46, 230, 200, 0.28), rgba(46, 230, 200, 0.1));
}
.cl__exp-run:active {
  transform: scale(0.98);
}
@media (max-width: 820px) {
  .cl__exp {
    width: 220px;
    right: 10px;
    top: 10px;
  }
  .cl__exp-body {
    max-height: calc(100vh - 120px);
  }
}
</style>