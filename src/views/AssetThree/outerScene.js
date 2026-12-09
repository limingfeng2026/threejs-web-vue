import * as THREE from 'three'

// source 下的六面天空盒，顺序固定：px / nx / py / ny / pz / nz
const SKY_FACES = ['posx', 'negx', 'posy', 'negy', 'posz', 'negz']
export function skyCube() {
  const cube = new THREE.CubeTextureLoader()
    .setPath('/source/')
    .load(SKY_FACES.map((k) => `sky_${k}.jpg`))
  cube.colorSpace = THREE.SRGBColorSpace
  return cube
}

/**
 * 用实景楼体模型搭外景：整组转正、下移让入口层中心落在世界 y = 0，跟内层模型同一基准
 * @param {THREE.Object3D} model 楼体模型（1 栋 + 2 栋 + 广场合成组）
 * @param {{ view: object, rotationY?: number, offsetX?: number, offsetZ?: number }} opts
 */
export function createPortalScene(model, opts = {}) {
  const view = opts.view
  // 外景走 SceneView 的兄弟场景：渲染器 / 环境贴图 / 后处理复用内景那套
  // 天空只换背景（source 里六面 jpg 天空盒），IBL 环境贴图保持原 HDR 不动
  const scene = view.createSiblingScene({
    name: 'outer-scene',
    background: skyCube(),
    dirLight: {
      // 外景主光偏暖（夕照感），阴影照旧
      color: 0xffe2bd,
      intensity: 2.6,
      castShadow: true,
      // 光位 / 目标 / 阴影范围都按当前楼体离线量好：改摆位或换模型要重算这三个
      position: { x: 60.4, y: 200, z: 300 },
      target: { x: -59.6, y: -0.5, z: -20.9 },
      shadowSpan: 400,
      shadowCameraNear: 1,
      shadowCameraFar: 1000,
      shadowMapSize: { width: 2048, height: 2048 },
      bias: -0.0006,
      normalBias: 0.05
    },
    hemiLight: { skyColor: 0xc9dbe8, groundColor: 0x22303c, intensity: 0.45 },
    // 外景空气感：远端起雾，颜色对齐天际线那一格天空（#798ca0）
    fog: { color: 0x798ca0, near: 420, far: 2400 }
  })
  // 内景那份 backgroundIntensity 是 0.45（按 HDR 调的），天空盒要用原亮度，否则整片发灰
  scene.backgroundIntensity = 1

  const group = new THREE.Group()
  group.add(model)
  // 固定绕 Y 转 154°，让正面大致正对初始机位
  group.rotation.y = (opts.rotationY != null ? opts.rotationY : 154) * (Math.PI / 180)
  // 整体沿世界 -X 平移一点，摆位按画面构图调
  group.position.x = opts.offsetX != null ? opts.offsetX : -60
  group.position.z = opts.offsetZ != null ? opts.offsetZ : -10
  group.updateMatrixWorld(true)

  // 楼体尺寸全部离线量好写死：改模型 / 朝向 / 偏移都要同步更新这组数
  const TOWER_SIZE = { height: 105.1, radius: 101.2, topY: 52.5, bottomY: -52.6 }
  // 整组下沉 51.2，入口层中心落到世界 y = 0
  group.position.y = -51.2
  // 单栋微调：shifts 按世界方向的 dx/dz 给，这里换回整组旋转前的本地轴再叠到那栋楼上
  ;(opts.shifts || []).forEach((s) => {
    const node = model.getObjectByName('outer_' + s.name)
    if (!node || (!s.dx && !s.dz)) return
    const local = new THREE.Vector3(s.dx || 0, 0, s.dz || 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), -group.rotation.y)
    node.position.add(local)
  })
  scene.add(group)

  // 楼体投影、广场接影；卫星地面是不受光材质，接不到影子
  model.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = true
    o.receiveShadow = true
    if (o.name.indexOf('中轴广场') === 0) o.receiveShadow = true
  })
  // 实景楼体整组作为入口：点模型任意位置即进入内景
  return {
    scene,
    portal: group,
    model,
    height: TOWER_SIZE.height,
    topY: TOWER_SIZE.topY,
    bottomY: TOWER_SIZE.bottomY,
    radius: TOWER_SIZE.radius
  }
}

// 在线瓦片拼成一张画布贴图：拉 cols×rows 张小图，画满再上传，避免一张贴图多次重建
function composeTiles(urlOf, tx, ty, cols, rows, zoom, anisotropy) {
  const PX = 256
  const canvas = document.createElement('canvas')
  canvas.width = cols * PX
  canvas.height = rows * PX
  const ctx = canvas.getContext('2d')
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = anisotropy
  map.wrapS = THREE.ClampToEdgeWrapping
  map.wrapT = THREE.ClampToEdgeWrapping
  let pending = cols * rows
  const done = () => {
    if (--pending === 0) map.needsUpdate = true
  }
  for (let dy = 0; dy < rows; dy++) {
    for (let dx = 0; dx < cols; dx++) {
      const img = new Image()
      // 天地图带 Access-Control-Allow-Origin: *，贴图必须走 anonymous 才不会被污染
      img.crossOrigin = 'anonymous'
      img.onload = () => {
        ctx.drawImage(img, dx * PX, dy * PX, PX, PX)
        done()
      }
      img.onerror = done
      img.src = urlOf(tx + dx, ty + dy, zoom)
    }
  }
  return map
}

// 卫星瓦片地面：本地离线影像砖，z17 一层铺满 ±3.6km
// 边界用 Web Mercator 算，块块严格共边，不做外扩，避免出现错缝重影
export function createSatelliteGround(scene, opts = {}) {
  const zoom = opts.zoom || 18
  // 中心点：WGS-84 112.87056 / 28.231781（芯城科技园 2 栋），z18 下落在瓦片 213261 / 109628
  const center = opts.center || [112.87056, 28.231781]
  const cx = opts.cx || 213261
  const cy = opts.cy || 109628
  const r = opts.r || 13
  const tileSize = opts.tileSize || 134
  const baseY = opts.y || 0
  const base = opts.base || '/tiles-sat'
  const dir = opts.dir || 'ground'

  const n = Math.pow(2, zoom)
  const lonOf = (x) => (x / n) * 360 - 180
  const latOf = (y) => (Math.atan(Math.sinh(Math.PI - (2 * Math.PI * y) / n)) * 180) / Math.PI
  // 球半径锚在 z18 的 134 米/块上，换 zoom 时世界尺度不变
  const R = (tileSize * Math.pow(2, 18)) / (2 * Math.PI)
  const toX = (lon) => (R * (lon * Math.PI)) / 180
  const toY = (lat) => R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))
  // 世界原点直接取中心点本身，跟 SceneView 的 geo.center 完全重合，不差半块瓦
  const x0 = toX(center[0])
  const y0 = toY(center[1])

  const group = new THREE.Group()
  group.name = 'satellite-ground'

  const loader = new THREE.TextureLoader()
  // 共用一块单位平面，靠 scale 拉成每张图的尺寸（墨卡托下块块等边）
  const geometry = new THREE.PlaneGeometry(1, 1)
  // 以楼中心为圆心径向淡出：内圈近处实心，外圈从更远处才开始收
  const FADE_IN = opts.fadeIn != null ? opts.fadeIn : 300
  const FADE_OUT = opts.fadeOut != null ? opts.fadeOut : 2000
  const groundFade = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGXZ = (modelMatrix * vec4(transformed, 1.0)).xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGXZ;')
      .replace(
        '#include <alphamap_fragment>',
        '#include <alphamap_fragment>\n' +
          `diffuseColor.a *= 1.0 - smoothstep(${FADE_IN}.0, ${FADE_OUT}.0, length(vGXZ));`
      )
  }
  const makeMaterial = (map) =>
    new THREE.MeshPhysicalMaterial({
      map,
      // 九张统一走透明通道，径向 alpha 在片元里算，跨图也能连成一片
      transparent: true,
      depthWrite: true,
      color: 0xffffff,
      // 跳过后期色调映射，卫星图按贴图原始颜色直出，不吃任何光照
      toneMapped: false,
      onBeforeCompile: groundFade
    })
  // 瓦片已离线拼成 3x3 张大图，每张盖 grp x grp 块，接缝只剩 8 条
  const grp = opts.grp || 9
  // stagger：按「离中心几圈」错开入场的毫秒数，贴图先解码好，外圈晚间才挂进场景
  const stagger = opts.stagger || 0
  const addTile = (mesh, ring) => {
    if (stagger > 0 && ring > 0) setTimeout(() => group.add(mesh), ring * stagger)
    else group.add(mesh)
  }
  for (let gy = 0; gy < 3; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      const tx = cx - r + gx * grp
      const ty = cy - r + gy * grp
      // 四条边直接取瓦片经纬边界，相邻大图共用同一条线，不会重叠也不会缝
      const xw = toX(lonOf(tx)) - x0
      const xe = toX(lonOf(tx + grp)) - x0
      const yn = toY(latOf(ty)) - y0
      const ys = toY(latOf(ty + grp)) - y0
      // 传入 tileUrl 就走在线瓦片（拼画布），否则读本地大图
      const map = opts.tileUrl
        ? composeTiles(opts.tileUrl, tx, ty, grp, grp, zoom, 8)
        : loader.load(`${base}/${dir}/g${gx}_${gy}.jpg`)
      map.colorSpace = THREE.SRGBColorSpace
      map.anisotropy = 8
      map.wrapS = THREE.ClampToEdgeWrapping
      map.wrapT = THREE.ClampToEdgeWrapping
      const mesh = new THREE.Mesh(geometry, makeMaterial(map))
      mesh.rotation.x = -Math.PI / 2
      // 每边多给 0.03 单位盖住大图之间的缝，肉眼看不出来
      mesh.scale.set(xe - xw + 0.06, yn - ys + 0.06, 1)
      mesh.position.set((xw + xe) / 2, baseY, -(yn + ys) / 2)
      mesh.receiveShadow = true
      addTile(mesh, Math.max(Math.abs(gx - 1), Math.abs(gy - 1)))
    }
  }
  scene.add(group)
  return group
}

// 中心高清补丁：一层更高 zoom 的方图压在 z17 底图中央，硬边拼接
export function createSatellitePatch(scene, opts = {}) {
  const zoom = opts.zoom || 18
  const center = opts.center || [112.87056, 28.231781]
  const cx = opts.cx || 213261
  const cy = opts.cy || 109628
  // half = 中心瓦片两侧各多铺几张，9 张 = 2304px，覆盖约 ±600m
  const half = opts.half != null ? opts.half : 4
  const tileSize = opts.tileSize || 134
  const baseY = opts.y || 0
  const base = opts.base || '/tiles-sat'
  const dir = opts.dir || 'lod18'
  const file = opts.file || 'l18.jpg'

  const n = Math.pow(2, zoom)
  const lonOf = (x) => (x / n) * 360 - 180
  const latOf = (y) => (Math.atan(Math.sinh(Math.PI - (2 * Math.PI * y) / n)) * 180) / Math.PI
  // 跟底图共用同一套球半径，换 zoom 不影响世界尺度
  const R = (tileSize * Math.pow(2, 18)) / (2 * Math.PI)
  const toX = (lon) => (R * (lon * Math.PI)) / 180
  const toY = (lat) => R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))
  const x0 = toX(center[0])
  const y0 = toY(center[1])

  const span = half * 2 + 1
  const tx = cx - half
  const ty = cy - half
  const xw = toX(lonOf(tx)) - x0
  const xe = toX(lonOf(tx + span)) - x0
  const yn = toY(latOf(ty)) - y0
  const ys = toY(latOf(ty + span)) - y0

  const loader = new THREE.TextureLoader()
  // 补丁同样支持在线瓦片：整块 span×span 拼一张画布，边界仍按瓦片经纬算，和底图共边
  const map = opts.tileUrl
    ? composeTiles(opts.tileUrl, tx, ty, span, span, zoom, 16)
    : loader.load(`${base}/${dir}/${file}`)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 16
  map.wrapS = THREE.ClampToEdgeWrapping
  map.wrapT = THREE.ClampToEdgeWrapping

  // 不再做 alpha 羽化：瓦片边界本来就跟 z17 底图严格共边，硬拼不会错位
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshPhysicalMaterial({
      map,
      transparent: false,
      depthWrite: true,
      color: 0xffffff,
      // 跟底图一样跳过色调映射，保持原始影像颜色
      toneMapped: false
    })
  )
  mesh.name = 'satellite-patch'
  mesh.rotation.x = -Math.PI / 2
  mesh.scale.set(xe - xw + 0.02, yn - ys + 0.02, 1)
  mesh.position.set((xw + xe) / 2, baseY, -(yn + ys) / 2)
  mesh.receiveShadow = true
  scene.add(mesh)
  return mesh
}
