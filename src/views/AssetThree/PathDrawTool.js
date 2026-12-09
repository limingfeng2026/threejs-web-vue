import * as THREE from 'three'

/**
 * 场景内路径绘制工具
 *
 * 用法：
 *   const tool = new PathDrawTool(sceneView, { onChange: (points) => {} })
 *   tool.enable()          // 进入绘制模式，鼠标左键点击拾取
 *   tool.setVisible(false) // 隐藏已画的路径（不影响点位数据）
 *   tool.enable(); tool.disable()
 *   tool.undo() / tool.clear()
 *   tool.printJSON()       // 控制台打印 JSON，返回 [[x, z], ...]
 *   tool.destroy()
 *
 * 拾取优先级：指定的 pickTargets（模型网格）→ y = planeY 的水平面兜底
 * 拖拽（超过 pixelTolerance 像素）视为旋转视角，不会加点
 */
const UP = new THREE.Vector3(0, 1, 0)

export default class PathDrawTool {
  constructor(sceneView, options = {}) {
    if (!sceneView) throw new Error('[PathDrawTool] sceneView 不能为空')
    this.sceneView = sceneView

    this.options = Object.assign(
      {
        color: 0x09cfcc,
        pointColor: 0xffffff,
        lineRadius: 0.035, // 线用圆柱体画，WebGL 的 linewidth 在多数平台无效
        pointRadius: 0.09,
        heightOffset: 0.06, // 抬离地面，避免与地板 z-fighting
        pixelTolerance: 6, // 按下/抬起位移小于该值才算一次点击
        planeY: 0, // 打不中模型时的兜底平面高度
        precision: 3, // 导出坐标保留小数位
        depthTest: true,
        onChange: null
      },
      options
    )

    this.enabled = false
    this.visible = true
    this.points = [] // 世界坐标，未加 heightOffset 的原始拾取值
    this.pickTargets = null // 外部指定参与拾取的 Mesh 数组；为空则拾取整个场景

    this.group = new THREE.Group()
    this.group.name = 'PathDrawTool'
    this.group.renderOrder = 999

    this._canvas = null
    this._down = null
    this._pointer = new THREE.Vector2()
    this._raycaster = new THREE.Raycaster()
    this._plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)

    this._onPointerDown = this._onPointerDown.bind(this)
    this._onPointerUp = this._onPointerUp.bind(this)

    this._ensureCanvas()
    this._ensureGroup()
  }

  /* ---------------- 生命周期 ---------------- */

  _ensureCanvas() {
    const canvas = this.sceneView.renderer && this.sceneView.renderer.domElement
    if (canvas && canvas !== this._canvas) {
      this._unbind()
      this._canvas = canvas
      this._bind()
    }
    return this._canvas
  }

  _ensureGroup(scene) {
    const target = scene || (this.sceneView && this.sceneView.scene)
    if (!target) return
    // 切场景后把整组挪到当前场景，路径仍能显示在画面里
    if (this.group.parent !== target) {
      if (this.group.parent) this.group.parent.remove(this.group)
      target.add(this.group)
    }
    this.group.visible = this.visible
  }

  /** 切场景时调用：挪组到当前场景，同时换掉拾取目标与兜底平面高度 */
  attachTo(scene, targets, planeY) {
    this._ensureGroup(scene)
    this.pickTargets = targets || null
    if (typeof planeY === 'number') this.options.planeY = planeY
    return this
  }

  _bind() {
    if (!this._canvas) return
    this._canvas.addEventListener('pointerdown', this._onPointerDown)
    this._canvas.addEventListener('pointerup', this._onPointerUp)
  }

  _unbind() {
    if (!this._canvas) return
    this._canvas.removeEventListener('pointerdown', this._onPointerDown)
    this._canvas.removeEventListener('pointerup', this._onPointerUp)
  }

  destroy() {
    this._unbind()
    this._disposeChildren()
    if (this.group && this.group.parent) this.group.parent.remove(this.group)
    this.points = []
    this.pickTargets = null
    this._canvas = null
    this.sceneView = null
  }

  /* ---------------- 开关 ------------------- */

  enable() {
    this._ensureCanvas()
    this._ensureGroup()
    this.enabled = true
    if (this._canvas) this._canvas.style.cursor = 'crosshair'
    return this
  }

  disable() {
    this.enabled = false
    if (this._canvas) this._canvas.style.cursor = ''
    return this
  }

  toggle(force) {
    return typeof force === 'boolean' ? (force ? this.enable() : this.disable()) : this.enabled ? this.disable() : this.enable()
  }

  /** 控制已绘制路径的显示/隐藏（数据保留） */
  setVisible(val) {
    this.visible = !!val
    this._ensureGroup()
    this.group.visible = this.visible
    return this
  }

  show() {
    return this.setVisible(true)
  }

  hide() {
    return this.setVisible(false)
  }

  /* ---------------- 交互 ------------------- */

  _onPointerDown(event) {
    if (!this.enabled || event.button !== 0) return
    this._down = { x: event.clientX, y: event.clientY }
  }

  _onPointerUp(event) {
    if (!this.enabled || !this._down) return
    const dx = event.clientX - this._down.x
    const dy = event.clientY - this._down.y
    this._down = null
    // 位移过大说明是在拖拽旋转/平移，不是点击，忽略
    if (Math.hypot(dx, dy) > this.options.pixelTolerance) return
    this.addPoint(event)
  }

  /** 屏幕坐标 → 世界坐标，成功则加点 */
  addPoint(event) {
    const canvas = this._ensureCanvas()
    const camera = this.sceneView && this.sceneView.camera
    if (!canvas || !camera) return null

    const rect = canvas.getBoundingClientRect()
    this._pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    this._pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
    this._raycaster.setFromCamera(this._pointer, camera)

    const point = this._pickPoint()
    if (!point) return null

    this.points.push(point)
    this._rebuild()
    this._emitChange()
    return point
  }

  _pickPoint() {
    const targets = this.pickTargets || (this.sceneView.scene ? this.sceneView.scene.children : [])
    const hits = this._raycaster.intersectObjects(targets, true)
    const hit = hits.find((item) => !this._isOwnObject(item.object))
    if (hit) return hit.point.clone()

    // 打不中模型（点到天空/空白）：与高度为 planeY 的水平面求交，路径仍能落在地面
    this._plane.set(UP, -(this.options.planeY || 0))
    const out = new THREE.Vector3()
    if (this._raycaster.ray.intersectPlane(this._plane, out)) return out
    return null
  }

  _isOwnObject(obj) {
    let node = obj
    while (node) {
      if (node === this.group) return true
      node = node.parent
    }
    return false
  }

  /* ---------------- 渲染 ------------------- */

  _disposeChildren() {
    if (!this.group) return
    const cache = new Set()
    this.group.children.forEach((child) => {
      if (child.geometry && !cache.has(child.geometry)) {
        cache.add(child.geometry)
        child.geometry.dispose()
      }
      if (child.material && !cache.has(child.material)) {
        cache.add(child.material)
        child.material.dispose()
      }
    })
    this.group.clear()
  }

  _rebuild() {
    this._ensureGroup()
    this._disposeChildren()
    if (!this.points.length) return

    const { color, pointColor, lineRadius, pointRadius, heightOffset, depthTest } = this.options
    const display = this.points.map((p) => new THREE.Vector3(p.x, p.y + heightOffset, p.z))

    // 线段：圆柱体代替 Line，屏幕宽度稳定可见
    if (display.length >= 2) {
      const lineMat = new THREE.MeshBasicMaterial({ color, depthTest, transparent: true, opacity: 0.95 })
      for (let i = 1; i < display.length; i++) {
        const a = display[i - 1]
        const b = display[i]
        const dir = new THREE.Vector3().subVectors(b, a)
        const len = dir.length()
        if (len < 1e-6) continue
        const geo = new THREE.CylinderGeometry(lineRadius, lineRadius, len, 8, 1)
        geo.translate(0, len / 2, 0) // 以底端为原点，方便摆到 a 点
        const seg = new THREE.Mesh(geo, lineMat)
        seg.position.copy(a)
        seg.quaternion.setFromUnitVectors(UP, dir.normalize())
        seg.renderOrder = 999
        this.group.add(seg)
      }
    }

    // 顶点小球
    const pointMat = new THREE.MeshBasicMaterial({ color: pointColor, depthTest })
    const pointGeo = new THREE.SphereGeometry(pointRadius, 12, 12)
    display.forEach((p) => {
      const dot = new THREE.Mesh(pointGeo, pointMat)
      dot.position.copy(p)
      dot.renderOrder = 1000
      this.group.add(dot)
    })

    this.group.visible = this.visible
  }

  _emitChange() {
    if (typeof this.options.onChange === 'function') {
      this.options.onChange(this.getPath())
    }
  }

  /* ---------------- 数据 ------------------- */

  _round(v) {
    const p = Math.pow(10, this.options.precision)
    return Math.round(v * p) / p
  }

  /** 三维点位 [[x, y, z], ...] */
  getPath() {
    return this.points.map((p) => [this._round(p.x), this._round(p.y), this._round(p.z)])
  }

  /** 水平面二维点位 [[x, z], ...] */
  getPath2D() {
    return this.points.map((p) => [this._round(p.x), this._round(p.z)])
  }

  /** 控制台打印三维点位的 JSON 字符串，返回三维数组 [[x, y, z], ...] */
  printJSON() {
    const path3 = this.getPath()
    const json = JSON.stringify(path3)
    console.log(json)
    return path3
  }

  undo() {
    if (!this.points.length) return this
    this.points.pop()
    this._rebuild()
    this._emitChange()
    return this
  }

  clear() {
    this.points = []
    this._rebuild()
    this._emitChange()
    return this
  }
}