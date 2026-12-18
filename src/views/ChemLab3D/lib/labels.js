import * as THREE from 'three'
import { INST_MAP, STICKER_IDS, STICKER_CFG } from '../labModel'
import { roundRect } from './chemUtils'

const stickerTextureCache = new Map()
const cabinetLabelTextureCache = new Map()
const reagentLabelTextureCache = new Map()

const DECAL_OFFSET = 0.00055
const DECAL_GRID_X = 20
const DECAL_GRID_Y = 12
const DECAL_HIT_RATE = 0.8
const decalRay = new THREE.Raycaster()

export function stickerTexture(name) {
  if (stickerTextureCache.has(name)) return stickerTextureCache.get(name)

  const W = 330
  const H = 230
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')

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
  stickerTextureCache.set(name, tex)
  return tex
}

export function cabinetLabelTexture(name) {
  if (cabinetLabelTextureCache.has(name)) return cabinetLabelTextureCache.get(name)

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
  cabinetLabelTextureCache.set(name, tex)
  return tex
}

export function reagentLabelTexture(reagent) {
  if (reagentLabelTextureCache.has(reagent.id)) return reagentLabelTextureCache.get(reagent.id)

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
  ctx.fillText(reagent.cat, W / 2, 26)

  ctx.fillStyle = '#172635'
  let fs = reagent.f.length > 7 ? 34 : 44
  do {
    ctx.font = `800 ${fs}px "Microsoft YaHei", sans-serif`
    fs -= 3
  } while (ctx.measureText(reagent.f).width > W - 34 && fs > 22)
  ctx.fillText(reagent.f, W / 2, 88)

  ctx.fillStyle = '#536777'
  ctx.font = '600 22px "Microsoft YaHei", sans-serif'
  ctx.fillText(reagent.name.length > 6 ? reagent.name.slice(0, 6) : reagent.name, W / 2, 128)

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  reagentLabelTextureCache.set(reagent.id, tex)
  return tex
}

function isDecalHitObject(object) {
  if (!object?.isMesh || object.name.includes('sticker')) return false
  let node = object
  while (node) {
    if (!node.visible) return false
    node = node.parent
  }
  return true
}

function conformingStickerGeo(root, box, labelW, labelH, yCenter, zRatio) {
  const positions = []
  const uvs = []
  const indices = []
  const originZ = box.cz + box.d / 2 + 0.4
  const fallbackZ = box.cz + box.d * 0.5 * zRatio + DECAL_OFFSET
  let hits = 0

  for (let iy = 0; iy <= DECAL_GRID_Y; iy++) {
    const vy = iy / DECAL_GRID_Y
    const y = yCenter + labelH / 2 - vy * labelH

    for (let ix = 0; ix <= DECAL_GRID_X; ix++) {
      const ux = ix / DECAL_GRID_X
      const x = box.cx - labelW / 2 + ux * labelW

      decalRay.set(new THREE.Vector3(x, y, originZ), new THREE.Vector3(0, 0, -1))
      decalRay.far = box.d + 0.8
      const intersections = decalRay
        .intersectObjects(root.children, true)
        .filter((hit) => isDecalHitObject(hit.object))

      let px = x
      let py = y
      let pz = fallbackZ

      if (intersections.length) {
        const hit = intersections[0]
        const normal = hit.face
          ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
          : new THREE.Vector3(0, 0, 1)
        if (normal.z < 0) normal.negate()

        const point = hit.point.clone().addScaledVector(normal, DECAL_OFFSET)
        root.worldToLocal(point)
        px = point.x
        py = point.y
        pz = point.z
        hits++
      }

      positions.push(px, py, pz)
      uvs.push(ux, 1 - vy)
    }
  }

  const total = (DECAL_GRID_X + 1) * (DECAL_GRID_Y + 1)
  if (hits / total < DECAL_HIT_RATE) return null

  for (let iy = 0; iy < DECAL_GRID_Y; iy++) {
    for (let ix = 0; ix < DECAL_GRID_X; ix++) {
      const a = iy * (DECAL_GRID_X + 1) + ix
      const b = a + 1
      const c = a + DECAL_GRID_X + 1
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

export function attachSurfaceLabel(root, box, texture, options) {
  const {
    width,
    height,
    y,
    zr = 0.8,
    name = 'surface-sticker',
    renderOrder = 12,
  } = options

  root.updateMatrixWorld(true)
  let geo = conformingStickerGeo(root, box, width, height, y, zr)
  let fallbackPosition = null

  if (!geo) {
    const surfaceZ = box.cz + box.d * 0.5 * zr
    const radius = Math.max(box.d * 0.5 * zr, width * 0.42)
    const arc = Math.min(1.2, width / radius)
    geo = new THREE.CylinderGeometry(radius, radius, height, 24, 1, true, -arc / 2, arc)
    fallbackPosition = new THREE.Vector3(box.cx, y, surfaceZ - radius + DECAL_OFFSET)
  }

  const label = new THREE.Mesh(geo, stickerMaterial(texture))
  label.name = name
  if (fallbackPosition) label.position.copy(fallbackPosition)
  label.renderOrder = renderOrder
  label.raycast = () => {}
  root.add(label)
  return label
}

export function attachNameSticker(root, id, box) {
  if (!STICKER_IDS.has(id)) return

  const cfg = STICKER_CFG[id] || {}
  const yRatio = cfg.y ?? 0.45
  const zRatio = cfg.zr ?? 0.8
  const widthRatio = cfg.w ?? 0.6
  const maxWidth = cfg.mw ?? 0.05
  const labelW = Math.min(box.w * widthRatio, maxWidth)
  const labelH = labelW * 23 / 33
  const yCenter = box.minY + box.h * yRatio

  attachSurfaceLabel(root, box, stickerTexture(INST_MAP[id].name), {
    width: labelW,
    height: labelH,
    y: yCenter,
    zr: zRatio,
    name: 'name-sticker',
  })
}
