import * as THREE from 'three'

/**
 * 区域平面：根据一组三维点生成多边形平面，材质全部由 shader 控制
 *
 * 特性：
 *  - 边缘 → 中心快速渐变到透明（不遮挡模型）
 *  - 边框线（uBorderColor / uBorderWidth）
 *  - UV 贴图（canvas 画文字，颜色和大小由 shader 控制）
 *  - 点击时以点击位置为圆心扩散扫光
 *
 * 用法：
 *   const plane = new RegionPlane(sceneView, {
 *     points: [[x, y, z], ...],
 *     text: ['A 区', '资产 12 项'],
 *     onSelect: (info) => {}
 *   })
 *   plane.setText(['B 区'])
 *   plane.update({ edgeColor: '#ff7a00', textColor: '#ffffff', textSize: 1.2 })
 *   plane.pulse(0.5, 0.5)   // 手动触发扫光（uv 坐标）
 *   plane.destroy()
 */

// 顶点着色器：把世界坐标带进片元，片元里用它算到多边形边界的距离
const VERT = `
varying vec2 vUv;
varying vec3 vWorld;

void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

const FRAG = `
precision highp float;

varying vec2 vUv;
varying vec3 vWorld;

uniform sampler2D uMap;
uniform vec3 uEdgeColor;
uniform vec3 uBorderColor;
uniform vec3 uTextColor;

uniform float uFillAlpha;     // 内部基础底色
uniform float uEdgeAlpha;     // 边缘更强的叠加
uniform float uTextAlpha;
uniform float uFadeWidth;     // 边缘 → 中心的衰减距离（米）
uniform float uBorderWidth;   // 边框线宽（米）
uniform float uTextScale;     // 文字缩放，>1 变大
uniform vec2 uTextCenter;     // 平面中心（xz），文字按世界尺度居中排布
uniform vec2 uTextSpan;       // 文字贴图覆盖的世界尺寸（米），保证非等比区域文字不变形
uniform float uRippleTime;    // 0~1 扫光进度，<0 表示未播放
uniform float uRippleWidth;
uniform float uRippleMax;     // 平面到中心的最大距离（米），把世界距离归一成 0~1

uniform int uPtCount;         // 含首点重复的闭合点数量
uniform vec2 uPts[16];

float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

float polyDist(vec2 p) {
  float d = 1e6;
  for (int i = 0; i < 16; i++) {
    if (i >= uPtCount - 1) break;
    d = min(d, segDist(p, uPts[i], uPts[i + 1]));
  }
  return d;
}

void main() {
  // 到多边形边界的最短距离：边界为 0，越往中心越大
  float d = polyDist(vWorld.xz);

  // 边缘 1 → 中心 0，快速衰减
  float edge = 1.0 - smoothstep(0.0, uFadeWidth, d);
  // 边框线：只在 d 很小的范围内为 1
  float border = 1.0 - smoothstep(uBorderWidth * 0.5, uBorderWidth, d);

  vec3 color = mix(uEdgeColor, uBorderColor, border);
  float alpha = uFillAlpha + edge * uEdgeAlpha + border * 0.65;
  alpha = clamp(alpha, 0.0, 1.0);
  // 悬停/选中的描边交给 SceneView 的 OutlinePass（setOutlineObjects），
  // shader 这里只管基础边框，避免两层描边叠在一起

  // 文字：按世界尺度采样，区域再扁再长也不会把字拉变形；
  // span 是贴图铺开的世界尺寸，越大字越大，所以 textScale 用乘不用除
  vec2 span = uTextSpan * max(uTextScale, 0.001);
  vec2 tc = vec2(
    (vWorld.x - uTextCenter.x) / span.x + 0.5,
    (uTextCenter.y - vWorld.z) / span.y + 0.5
  );
  float inside = step(0.0, tc.x) * step(tc.x, 1.0) * step(0.0, tc.y) * step(tc.y, 1.0);
  // 文字贴图走双通道：R = 字形，B = 黑色投影（canvas 里分别用红/蓝画，颜色在 shader 里再赋）
  vec4 tex = texture2D(uMap, tc);
  float shadowA = tex.b * inside;
  float textA = tex.r * inside;
  // 投影：字后面垫一层近乎全黑的柔影，浅色地板上白字才立得起来
  color = mix(color, vec3(0.0, 0.0, 0.02), shadowA * 0.72);
  alpha = max(alpha, shadowA * 0.8);
  // 字形本体
  color = mix(color, uTextColor, clamp(textA, 0.0, 1.0));
  alpha = max(alpha, textA * uTextAlpha);
  // 文字块整体（含投影）：后面的扫光要避开，不然波纹扫过时字就被冲淡了
  float textMask = max(textA, shadowA);

  // 扫光：从平面中心向外扩散的水波环，同一时刻只有一个。
  // 用世界距离而不是 uv：uv 是按包围盒归一化的，区域一扁扫光就成了椭圆
  if (uRippleTime >= 0.0) {
    float r = length(vWorld.xz - uTextCenter) / max(uRippleMax, 0.001);
    float t = uRippleTime;
    float waveR = t;
    float waveW = uRippleWidth * (0.7 + 1.6 * t);
    float ring = exp(-pow((r - waveR) / waveW, 2.0));
    // 起手淡入 + 结尾淡出，避免圆心突然冒出一个硬点
    float fade = smoothstep(0.0, 0.12, t) * pow(1.0 - t, 1.4);
    // 波纹经过文字块时淡出，保证区域名称始终压得住
    float ringKeep = 1.0 - textMask;
    color = mix(color, uBorderColor, ring * fade * ringKeep);
    alpha = max(alpha, ring * fade * 0.85 * ringKeep);
  }

  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}
`

export const REGION_PLANE_DEFAULTS = {
  edgeColor: '#0f9bd8',
  borderColor: '#5ef2ff',
  textColor: '#eafcff',
  fillAlpha: 0.08,
  edgeAlpha: 0.42,
  textAlpha: 0.95,
  // 边缘 → 中心的衰减距离，固定 2 米：跟平面尺寸无关，大房间小房间的渐变带一样宽
  fadeWidth: 2.0,
  borderWidth: 0.12,
  textSize: 1.0,
  textWorldSize: [7, 3.5], // 文字贴图的基础覆盖尺寸（米），实际 = 该值 × textSize；越大字越大
  heightOffset: 0.04,
  rippleWidth: 0.06,
  rippleDuration: 2600,
  text: []
}

const MAX_POINTS = 16

export default class RegionPlane {
  /**
   * @param {object} sceneView SceneView 实例
   * @param {object} options points / text / onSelect 等
   */
  constructor(sceneView, options = {}) {
    if (!sceneView) throw new Error('[RegionPlane] sceneView 不能为空')
    this.sceneView = sceneView
    this.options = Object.assign({}, REGION_PLANE_DEFAULTS, options)

    this.mesh = null
    this.geometry = null
    this.material = null
    this.texture = null
    this.uniforms = null

    this._raf = 0
    this.hovered = false
    this.selected = false

    this.build()
  }

  /* ---------------- 构建 ---------------- */

  build() {
    const raw = this.options.points || []
    if (raw.length < 3) throw new Error('[RegionPlane] 至少需要 3 个点')

    const pts = raw.map((p) => new THREE.Vector3(p[0], p[1], p[2]))
    // 平面高度取平均，再加一点偏移防止与地板 z-fighting
    const avgY = pts.reduce((sum, p) => sum + p.y, 0) / pts.length
    const yPlane = avgY + this.options.heightOffset

    // 水平投影后三角化（点集不一定严格共面，统一压到一个高度上更好用）
    const contour = pts.map((p) => new THREE.Vector2(p.x, p.z))
    const faces = THREE.ShapeUtils.triangulateShape(contour, [])

    let minX = Infinity
    let maxX = -Infinity
    let minZ = Infinity
    let maxZ = -Infinity
    contour.forEach((c) => {
      minX = Math.min(minX, c.x)
      maxX = Math.max(maxX, c.x)
      minZ = Math.min(minZ, c.y)
      maxZ = Math.max(maxZ, c.y)
    })
    const sizeX = Math.max(maxX - minX, 1e-4)
    const sizeZ = Math.max(maxZ - minZ, 1e-4)

    // 平面中心（xz）与最远顶点距离：文字居中、扫光归一化都用它
    const centerX = (minX + maxX) / 2
    const centerZ = (minZ + maxZ) / 2
    let maxRadius = 0
    contour.forEach((c) => {
      maxRadius = Math.max(maxRadius, Math.hypot(c.x - centerX, c.y - centerZ))
    })
    // 区域中心（世界坐标）：选中时的准星和连线从这个点出发
    this.center = new THREE.Vector3(centerX, yPlane, centerZ)

    const positions = []
    const uvs = []
    contour.forEach((c) => {
      positions.push(c.x, yPlane, c.y)
      // v 轴翻转：贴图 v=1 对应 canvas 顶部，而 +Z 方向的相机看到的是 -Z 在上，
      // 不翻的话文字会上下颠倒
      uvs.push((c.x - minX) / sizeX, 1 - (c.y - minZ) / sizeZ)
    })
    const index = []
    faces.forEach((f) => index.push(f[0], f[1], f[2]))

    this.geometry = new THREE.BufferGeometry()
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    this.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    this.geometry.setIndex(index)
    this.geometry.computeVertexNormals()
    this.geometry.computeBoundingSphere()

    // 闭合点集喂给 shader（首点在末尾重复一次），最多 8 个
    const loop = contour.concat([contour[0]]).slice(0, MAX_POINTS)
    const ptArray = []
    for (let i = 0; i < MAX_POINTS; i++) {
      const p = loop[Math.min(i, loop.length - 1)]
      ptArray.push(new THREE.Vector2(p.x, p.y))
    }

    this.uniforms = {
      uMap: { value: this.buildTextTexture(this.options.text) },
      uEdgeColor: { value: new THREE.Color(this.options.edgeColor) },
      uBorderColor: { value: new THREE.Color(this.options.borderColor) },
      uTextColor: { value: new THREE.Color(this.options.textColor) },
      uFillAlpha: { value: this.options.fillAlpha },
      uEdgeAlpha: { value: this.options.edgeAlpha },
      uTextAlpha: { value: this.options.textAlpha },
      uFadeWidth: { value: this.options.fadeWidth },
      uBorderWidth: { value: this.options.borderWidth },
      uTextScale: { value: this.options.textSize },
      uTextCenter: { value: new THREE.Vector2(centerX, centerZ) },
      uTextSpan: {
        value: new THREE.Vector2(
          (this.options.textWorldSize && this.options.textWorldSize[0]) || 7,
          (this.options.textWorldSize && this.options.textWorldSize[1]) || 3.5
        )
      },
      uRippleTime: { value: -1 },
      uRippleWidth: { value: this.options.rippleWidth },
      uRippleMax: { value: Math.max(maxRadius, 0.001) },
      uPtCount: { value: loop.length },
      uPts: { value: ptArray }
    }
    this.texture = this.uniforms.uMap.value

    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    })

    this.mesh = new THREE.Mesh(this.geometry, this.material)
    this.mesh.name = 'RegionPlane'
    this.mesh.renderOrder = 10
    this.mesh.frustumCulled = false
    this.mesh.userData.regionPlane = this

    this.sceneView.scene.add(this.mesh)
    this._bindEvents()
    return this
  }

  /**
   * 事件走上 SceneView 给 Object3D 打的补丁：mesh.on('hover' / 'click')
   * hover 的第二个回调是移出，节流和射线检测都在 SceneView 内部做完了
   */
  _bindEvents() {
    if (!this.mesh || typeof this.mesh.on !== 'function') return
    this.mesh.on(
      'hover',
      () => this.setHover(true),
      () => this.setHover(false)
    )
    this.mesh.on('click', (obj, target, point) => {
      // 画路径等工具占用点击时，这里不响应
      if (typeof this.options.isPickDisabled === 'function' && this.options.isPickDisabled()) return
      // 扫光不在这里启动：选中/取消都交给页面决定，避免再点一次取消时闪一下波纹
      if (typeof this.options.onSelect === 'function') this.options.onSelect({ point, plane: this })
    })
  }

  /** canvas 画文字：R 通道 = 字形，B 通道 = 黑色投影，颜色由 shader 赋 */
  buildTextTexture(text) {
    const lines = (Array.isArray(text) ? text : text ? [text] : []).filter(Boolean)
    const W = 1024
    const H = 512
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, W, H)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    if (lines.length) {
      const baseSize = lines.length > 1 ? 168 : 208
      const lineH = baseSize * 0.95
      const fontOf = (fs) => `700 ${fs}px "PingFang SC", "Microsoft YaHei", sans-serif`

      const drawText = () => {
        lines.forEach((line, i) => {
          ctx.font = fontOf(i === 0 ? baseSize : baseSize * 0.62)
          const y = H / 2 + (i - (lines.length - 1) / 2) * lineH
          ctx.fillText(line, W / 2, y, W * 0.9)
        })
      }

      // 1) 投影通道（蓝）：右下方偏移 + 模糊，形成一个贴着字的黑影
      ctx.fillStyle = '#0000ff'
      ctx.shadowColor = '#0000ff'
      ctx.shadowBlur = 24
      ctx.shadowOffsetX = 4
      ctx.shadowOffsetY = 5
      drawText()
      // 2) 再来一圈无偏移的柔边：只在字四周撑开，避免正上方一点影子都没有
      ctx.shadowBlur = 14
      ctx.shadowOffsetX = 0
      ctx.shadowOffsetY = 0
      drawText()
      // 3) 字形通道（红）：盖在投影上，留出外圈的黑影
      ctx.shadowBlur = 0
      ctx.fillStyle = '#ff0000'
      drawText()
    }

    const tex = new THREE.CanvasTexture(canvas)
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.generateMipmaps = false
    // 这张图只当遮罩用（R/G 两个通道），不能按 sRGB 解码，否则通道值会被压非
    tex.colorSpace = THREE.NoColorSpace
    tex.needsUpdate = true

    if (this.texture && this.texture !== tex) this.texture.dispose()
    if (this.uniforms && this.uniforms.uMap) this.uniforms.uMap.value = tex
    return tex
  }

  /* ---------------- 对外修改 ---------------- */

  /** 更新文字（重画贴图） */
  setText(text) {
    this.options.text = text
    this.texture = this.buildTextTexture(text)
    return this
  }

  /**
   * 更新 shader 参数：颜色 / 边框宽度 / 文字大小与透明度 / 渐变距离
   * 支持 key：edgeColor borderColor textColor fillAlpha edgeAlpha textAlpha
   *          fadeWidth borderWidth textSize rippleWidth
   */
  update(patch = {}) {
    if (!this.uniforms) return this
    const colorKeys = { edgeColor: 'uEdgeColor', borderColor: 'uBorderColor', textColor: 'uTextColor' }
    Object.keys(patch).forEach((key) => {
      const value = patch[key]
      if (colorKeys[key]) {
        this.uniforms[colorKeys[key]].value.set(value)
      } else if (key === 'fadeWidth') {
        this.uniforms.uFadeWidth.value = value
      } else if (key === 'borderWidth') {
        this.uniforms.uBorderWidth.value = value
      } else if (key === 'textSize') {
        this.uniforms.uTextScale.value = value
      } else if (key === 'rippleWidth') {
        this.uniforms.uRippleWidth.value = value
      } else if (key === 'fillAlpha') {
        this.uniforms.uFillAlpha.value = value
      } else if (key === 'edgeAlpha') {
        this.uniforms.uEdgeAlpha.value = value
      } else if (key === 'textAlpha') {
        this.uniforms.uTextAlpha.value = value
      }
      this.options[key] = value
    })
    return this
  }

  /** 触发一次扩散扫光（圆心固定为平面中心） */
  pulse() {
    return this.startRipple(0.5, 0.5, false)
  }

  /**
   * 扩散扫光，loop=true 时持续循环（选中状态用），直到 stopRipple()
   * u/v 参数只为兼容旧调用，圆心始终是平面中心
   */
  startRipple(u = 0.5, v = 0.5, loop = true) {
    if (!this.uniforms) return this
    this.uniforms.uRippleTime.value = 0
    if (this._raf) cancelAnimationFrame(this._raf)
    const duration = Math.max(this.options.rippleDuration, 100)
    const start = performance.now()
    const tick = (now) => {
      const t = (now - start) / duration
      if (!loop && t >= 1) {
        this.uniforms.uRippleTime.value = -1
        this._raf = 0
        return
      }
      this.uniforms.uRippleTime.value = t % 1
      this._raf = requestAnimationFrame(tick)
    }
    this._raf = requestAnimationFrame(tick)
    return this
  }

  /** 停止循环扫光 */
  stopRipple() {
    if (this._raf) {
      cancelAnimationFrame(this._raf)
      this._raf = 0
    }
    if (this.uniforms) this.uniforms.uRippleTime.value = -1
    return this
  }

  /* ---------------- hover / 选中状态 ---------------- */

  /** hover 描边开关：描边本身由 SceneView 的 OutlinePass 画，这里只维护状态并通知外部 */
  setHover(value) {
    const next = !!value
    if (next === this.hovered) return this
    this.hovered = next
    const canvas = this.sceneView && this.sceneView.renderer && this.sceneView.renderer.domElement
    if (canvas) {
      if (next) canvas.style.cursor = 'pointer'
      else if (canvas.style.cursor === 'pointer') canvas.style.cursor = ''
    }
    if (typeof this.options.onHover === 'function') this.options.onHover(next, this)
    return this
  }

  /** 选中状态（描边 + 呼吸由页面统一驱动） */
  setSelected(value) {
    this.selected = !!value
    return this
  }

  /* ---------------- 显隐与销毁 ---------------- */

  setVisible(visible) {
    if (this.mesh) this.mesh.visible = !!visible
    return this
  }

  destroy() {
    if (this._raf) {
      cancelAnimationFrame(this._raf)
      this._raf = 0
    }
    // 解绑 Object3D 上注册的 hover / click，否则事件表里会留野指针
    if (this.mesh) {
      if (typeof this.mesh.offAll === 'function') this.mesh.offAll()
      if (this.mesh.parent) this.mesh.parent.remove(this.mesh)
    }
    if (this.geometry) this.geometry.dispose()
    if (this.material) this.material.dispose()
    if (this.texture) this.texture.dispose()
    this.mesh = null
    this.geometry = null
    this.material = null
    this.texture = null
    this.uniforms = null
    this.sceneView = null
  }
}