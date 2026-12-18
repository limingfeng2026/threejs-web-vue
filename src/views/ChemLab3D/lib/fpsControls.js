import * as THREE from 'three'

const EYE_HEIGHT = 1.62
const WALK_SPEED = 1.2
const RUN_SPEED = 1.9
const LOOK_SPEED = 0.0022
const MOVE_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight',
])

export function createFpsController(camera, dom, options = {}) {
  const target = new THREE.Vector3()
  const heldKeys = new Set()
  const heldTouch = new Set()
  const forward = new THREE.Vector3()
  const right = new THREE.Vector3()
  const worldUp = new THREE.Vector3(0, 1, 0)

  let yaw = 0
  let pitch = 0
  let lookPointerId = null
  let lastX = 0
  let lastY = 0

  const controls = {
    enabled: true,
    target,
    update,
    reset,
    pressDirection,
    dispose,
  }

  function applyRotation() {
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
  }

  function reset(position, lookTarget) {
    camera.position.set(...position)
    const dir = new THREE.Vector3(...lookTarget).sub(camera.position).normalize()
    yaw = Math.atan2(-dir.x, -dir.z)
    pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1))
    applyRotation()
  }

  function pressDirection(dir, pressed) {
    if (pressed) heldTouch.add(dir)
    else heldTouch.delete(dir)
  }

  function isTyping(el) {
    if (!el) return false
    const tag = el.tagName
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
  }

  function onKeyDown(e) {
    if (isTyping(document.activeElement) || !controls.enabled) return
    if (!MOVE_KEYS.has(e.code)) return
    heldKeys.add(e.code)
    e.preventDefault()
  }

  function onKeyUp(e) {
    heldKeys.delete(e.code)
  }

  function clearInput() {
    heldKeys.clear()
    heldTouch.clear()
    lookPointerId = null
  }

  function onPointerDown(e) {
    if (!controls.enabled || e.button > 0) return
    if (options.isLookBlocked?.()) return
    lookPointerId = e.pointerId
    lastX = e.clientX
    lastY = e.clientY
  }

  function onPointerMove(e) {
    if (e.pointerId !== lookPointerId || options.isLookBlocked?.()) return
    const dx = e.clientX - lastX
    const dy = e.clientY - lastY
    lastX = e.clientX
    lastY = e.clientY
    yaw -= dx * LOOK_SPEED
    pitch = THREE.MathUtils.clamp(pitch - dy * LOOK_SPEED, -1.45, 1.45)
    applyRotation()
  }

  function onPointerUp(e) {
    if (e.pointerId === lookPointerId) lookPointerId = null
  }

  function readAxis() {
    const key = (...codes) => codes.some((code) => heldKeys.has(code))
    let f = 0
    let s = 0

    if (key('KeyW', 'ArrowUp') || heldTouch.has('forward')) f += 1
    if (key('KeyS', 'ArrowDown') || heldTouch.has('back')) f -= 1
    if (key('KeyD', 'ArrowRight') || heldTouch.has('right')) s += 1
    if (key('KeyA', 'ArrowLeft') || heldTouch.has('left')) s -= 1

    const len = Math.hypot(f, s)
    return len > 1 ? { f: f / len, s: s / len } : { f, s }
  }

  function update(dt) {
    if (!controls.enabled || options.isMovementBlocked?.()) return

    const { f, s } = readAxis()
    if (f === 0 && s === 0) {
      camera.position.y = EYE_HEIGHT
      return
    }

    camera.getWorldDirection(forward)
    forward.y = 0
    forward.normalize()
    right.crossVectors(forward, worldUp).normalize()

    const speed = heldKeys.has('ShiftLeft') || heldKeys.has('ShiftRight') ? RUN_SPEED : WALK_SPEED
    const dx = (forward.x * f + right.x * s) * speed * dt
    const dz = (forward.z * f + right.z * s) * speed * dt

    if (options.move) {
      options.move(dx, dz)
    } else {
      camera.position.x += dx
      camera.position.z += dz
    }

    camera.position.y = EYE_HEIGHT
  }

  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', clearInput)
  dom.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerUp)

  function dispose() {
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    window.removeEventListener('blur', clearInput)
    dom.removeEventListener('pointerdown', onPointerDown)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
  }

  return controls
}
