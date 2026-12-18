import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

export const V = (x, y, z) => new THREE.Vector3(x, y, z)
export const grp = () => new THREE.Group()

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export function canvasTex(size, draw, repeatX = 1, repeatY = 1) {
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

export function noiseDots(ctx, s, n, alpha, light = true) {
  for (let i = 0; i < n; i++) {
    const v = light ? 255 : 0
    ctx.fillStyle = `rgba(${v},${v},${v},${Math.random() * alpha})`
    ctx.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 2, 1 + Math.random() * 2)
  }
}

// 焊接旧 GLB 的重复顶点并重算法线，减轻玻璃折面感。
export function smoothGlassGeometry(object) {
  const g = object.geometry
  if (!g || g.userData.smoothGlass) return
  try {
    const merged = mergeVertices(g, 1e-5)
    merged.computeVertexNormals()
    merged.userData.smoothGlass = true
    object.geometry = merged
  } catch {
    g.userData.smoothGlass = true
  }
}
