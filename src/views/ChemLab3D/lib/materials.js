import * as THREE from 'three'
import { canvasTex, noiseDots } from './chemUtils'

function createWoodTexture() {
  return canvasTex(512, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, 0, s, 0)
    grad.addColorStop(0, '#6e452b')
    grad.addColorStop(0.5, '#83573a')
    grad.addColorStop(1, '#6b4228')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, s, s)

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
}

function createWallTexture() {
  return canvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#d4dde3'
    ctx.fillRect(0, 0, s, s)
    noiseDots(ctx, s, 9000, 0.045, true)
    noiseDots(ctx, s, 7000, 0.05, false)
    ctx.strokeStyle = 'rgba(120,138,150,0.10)'
    ctx.lineWidth = 2
    for (let x = 0; x <= s; x += 128) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, s)
      ctx.stroke()
    }
  }, 6, 2.4)
}

function createFloorTexture() {
  return canvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#8b98a1'
    ctx.fillRect(0, 0, s, s)
    noiseDots(ctx, s, 14000, 0.05, true)
    noiseDots(ctx, s, 10000, 0.06, false)
    ctx.strokeStyle = 'rgba(60,72,80,0.18)'
    ctx.lineWidth = 3
    ctx.strokeRect(1.5, 1.5, s - 3, s - 3)
  }, 7, 10)
}

function createCeilingTexture() {
  return canvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#e7edf1'
    ctx.fillRect(0, 0, s, s)
    noiseDots(ctx, s, 5000, 0.035, true)
    ctx.strokeStyle = 'rgba(126,143,154,.42)'
    ctx.lineWidth = 5
    ctx.strokeRect(2.5, 2.5, s - 5, s - 5)
    ctx.strokeStyle = 'rgba(255,255,255,.55)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(7, 7, s - 14, s - 14)
  }, 6, 4)
}

function createBenchTexture() {
  return canvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#2c3a45'
    ctx.fillRect(0, 0, s, s)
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
}

export function createRoomMaterials() {
  const wood = createWoodTexture()
  const wall = createWallTexture()
  const floor = createFloorTexture()
  const ceiling = createCeilingTexture()
  const bench = createBenchTexture()

  return {
    wood: new THREE.MeshStandardMaterial({ map: wood, roughness: 0.62, metalness: 0.05 }),
    benchTop: new THREE.MeshStandardMaterial({ map: bench, roughness: 0.24, metalness: 0.34 }),
    wall: new THREE.MeshStandardMaterial({ map: wall, roughness: 0.94, metalness: 0.02 }),
    floor: new THREE.MeshStandardMaterial({ map: floor, roughness: 0.32, metalness: 0.14 }),
    ceiling: new THREE.MeshStandardMaterial({
      map: ceiling,
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
    metal: new THREE.MeshStandardMaterial({ color: 0x9aa7b2, roughness: 0.3, metalness: 0.82 }),
  }
}

export function createWindowViewTexture() {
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
