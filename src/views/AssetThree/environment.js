import * as THREE from 'three'

// ==================== 程序化天空 / 环境贴图 ====================
// Canvas 画等距圆柱天光图（冷蓝天顶 → 蓝灰天际线 → 蓝黑地平线下），叠上程序化积云

// 贴图尺寸：2048×1024 是等距圆柱的常规档位，背景按贴图高度转 6 面立方图，够清晰
export const SKY_WIDTH = 2048
export const SKY_HEIGHT = 1024

// 天顶 / 天际线 / 地平线下的色标（等距圆柱里 y = 0.5 才是物理地平线，往上才是天）
export const SKYLINE = 0.52

// 天空段（0 ~ 0.5）按 SKYLINE/0.5 拉长，地平线以下（0.5 ~ 1）压到天际线之后，保证渐变不断层
const SKY_STOPS = [
  [0.000, '#2a6cb4'], // 天顶
  [0.120, '#3378bd'],
  [0.240, '#4287c5'],
  [0.340, '#4c90ca'],
  [0.420, '#5598ce'],
  [0.470, '#5e9dc8'],
  [0.492, '#7696ad'],
  [0.500, '#798ca0'] // 天际线那一格，压一档冷蓝灰
]
const GROUND_STOPS = [
  [0.504, '#556c80'], // 天际线下方，亮度留着，饱和度往灰蓝靠
  [0.512, '#495f73'],
  [0.560, '#3c4f62'],
  [0.700, '#324352'],
  [0.850, '#2a3846'],
  [1.000, '#232f3b']
]

// 云的噪声参数：PX / PY 是横向 / 纵向的噪声周期数，TH 是成云阈值
export const CLOUD_CONFIG = {
  width: 1536, // 云的独立底图，贴回 2048 宽只放 1.3 倍，边缘才不被采样抹平
  height: 768,
  px: 34, // 横向 34 个周期：云块小
  py: 48, // 纵向 48 段：云带很窄，纵向频率低了云只会连成一条横带
  threshold: 0.40, // 抬高了云更少、更散
  soft: 0.05,
  // 云带（相对「地平线以上那半张」的高度比例）
  bandIn: [0.70, 0.80],
  bandOut: [0.92, 0.965],
  // 云区遮盖：只做浓淡、不做清空，保底 0.6
  patchFreq: [11, 12],
  patchRange: [0.30, 0.60],
  patchFloor: 0.6,
  // 明暗：亮部 / 暗部云色
  litColor: [255, 255, 255],
  shadeColor: [188, 203, 219],
  hazeColor: [216, 230, 244],
  hazeWeight: 0.35
}

// 环境光贴图的提亮系数：天空为了压住天际线偏暗，直接当 IBL 会把墙面地板整体压黑
export const ENV_BRIGHTNESS = 1.15
export const ENVIRONMENT_INTENSITY = 0.5
export const BACKGROUND_INTENSITY = 1.0

/* ------------------------------ 噪声 ------------------------------ */

function smoothstep(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0 || 1e-6)))
  return t * t * (3 - 2 * t)
}

// 整数格点哈希 → [0,1)。用 Math.imul 保证 32 位溢出可控
function cloudHash(x, y) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295
}

// 值噪声：四角格点双线性插值。x 按 px 回绕，等距圆柱贴图左右接缝才不会出现一条硬边
function cloudNoise(x, y, px) {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const w0 = ((x0 % px) + px) % px
  const w1 = (((x0 + 1) % px) + px) % px
  const n00 = cloudHash(w0, y0)
  const n10 = cloudHash(w1, y0)
  const n01 = cloudHash(w0, y0 + 1)
  const n11 = cloudHash(w1, y0 + 1)
  const a = n00 + (n10 - n00) * sx
  const b = n01 + (n11 - n01) * sx
  return a + (b - a) * sy
}

// 分形叠加：低频定云团走向，高频补边缘绒毛感。
// amp 衰减 0.58（默认 0.5 更"抱团"）：高频占比高一点，云边更碎、更容易断开
function cloudFbm(x, y, octaves, px) {
  let sum = 0
  let amp = 0.58
  let freq = 1
  let norm = 0
  for (let i = 0; i < octaves; i++) {
    sum += cloudNoise(x * freq, y * freq, px * freq) * amp
    norm += amp
    freq *= 2
    amp *= 0.58
  }
  return sum / norm
}

/* ------------------------------ 画云 ------------------------------ */

/**
 * 在天空贴图的「地平线以上」那一半画云。
 * 低分辨率（768×384）算完 fbm 再放大贴上去：云本来就是软的，放大反而更自然，
 * 逐像素噪声只算一次，初始化时百来毫秒就结束了。嫌首屏慢就把 width/height 再减半。
 */
export function paintSkyClouds(ctx, W, H, cfg = CLOUD_CONFIG) {
  const LW = cfg.width
  const LH = cfg.height
  const canvas = document.createElement('canvas')
  canvas.width = LW
  canvas.height = LH
  const cctx = canvas.getContext('2d')
  const img = cctx.createImageData(LW, LH)
  const d = img.data

  for (let y = 0; y < LH; y++) {
    const vert = y / LH // 0 = 天顶，1 = 地平线
    // 云带在可视天空里整体上抬一档：主区 vert 0.80~0.92 → 仰角 7°~18°，
    // 下沿 0.965 收干净（仰角 3°），和天际线之间仍留一条干净蓝天
    const band = smoothstep(cfg.bandIn[0], cfg.bandIn[1], vert) * (1 - smoothstep(cfg.bandOut[0], cfg.bandOut[1], vert))
    if (band <= 0.0001) continue
    // 贴近地平线的云才被大气透视冲淡
    const haze = smoothstep(0.90, 0.99, vert)
    for (let x = 0; x < LW; x++) {
      const raw = cloudFbm((x / LW) * cfg.px, vert * cfg.py, 4, cfg.px)
      // 幂变换：把高值再抬高、低值压得更低，云团之间会被拉开缝隙，不再糊成一整片
      const n = Math.pow(raw, 1.5)
      let a = smoothstep(cfg.threshold - cfg.soft, cfg.threshold + cfg.soft, n) * band
      if (a <= 0.004) continue
      // 边缘硬化：云心迅速吃满不透明，只剩最外面一窄圈是软的
      a = Math.pow(a, 0.65)
      // 云区遮盖：叠一层低频噪声把云带切成几段，段与段之间留干净蓝天
      // 只做"浓淡"不做"清空"：横向格子数少的时候，镜头一转就整段落进低谷、那一侧的云凭空消失
      const patch = cloudNoise((x / LW) * cfg.patchFreq[0], vert * cfg.patchFreq[1], cfg.patchFreq[0])
      a *= cfg.patchFloor + (1 - cfg.patchFloor) * smoothstep(cfg.patchRange[0], cfg.patchRange[1], patch)
      if (a <= 0.004) continue
      // 大尺度明暗：另取一层低频噪声当"受光面/背光面"，云心亮白、云边压到冷灰蓝，才有体积感
      const shade = cloudNoise((x / LW) * 5, vert * 4, 5)
      const lit = smoothstep(0.44, 0.60, shade)
      const [sR, sG, sB] = cfg.shadeColor
      const [lR, lG, lB] = cfg.litColor
      let r = sR + (lR - sR) * lit
      let g = sG + (lG - sG) * lit
      let b = sB + (lB - sB) * lit
      // 贴地平线压向偏蓝的白，而不是纯白——不然远处云和天一个色，就分不出边界
      const [hR, hG, hB] = cfg.hazeColor
      r += (hR - r) * haze * cfg.hazeWeight
      g += (hG - g) * haze * cfg.hazeWeight
      b += (hB - b) * haze * cfg.hazeWeight
      const i = (y * LW + x) * 4
      d[i] = r
      d[i + 1] = g
      d[i + 2] = b
      d[i + 3] = a * 255
    }
  }
  cctx.putImageData(img, 0, 0)

  // 贴到主 canvas 的地平线以上区域（0 ~ H/2），横向拉伸到满宽
  ctx.drawImage(canvas, 0, 0, W, H / 2)
}

/* --------------------------- 生成贴图 --------------------------- */

/**
 * 画天空渐变（不含云），返回主 canvas
 */
export function createSkyGradientCanvas(W = SKY_WIDTH, H = SKY_HEIGHT, skyline = SKYLINE) {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')

  const grad = ctx.createLinearGradient(0, 0, 0, H)
  // 天空段按 skyline/0.5 拉伸，地平线以下压缩到 skyline 之后
  const K = skyline / 0.5
  const dn = (v) => skyline + (v - 0.5) * 2 * (1 - skyline)
  const STOPS = SKY_STOPS.map(([p, c]) => [p * K, c]).concat(GROUND_STOPS.map(([p, c]) => [dn(p), c]))
  STOPS.forEach(([p, c]) => grad.addColorStop(p, c))
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)

  return canvas
}

/**
 * 建一套完整的天空环境：
 * - backgroundTexture：带云的背景贴图（scene.background），传 background:false 则不生成
 * - environmentRT：无云、提亮后的 PMREM 结果（scene.environment）
 * 云不参与 IBL，免得顺带把整体材质照明抬亮。
 */
export function buildSkyEnvironment(sceneView, options = {}) {
  const W = options.width || SKY_WIDTH
  const H = options.height || SKY_HEIGHT
  const skyline = options.skyline != null ? options.skyline : SKYLINE

  const canvas = createSkyGradientCanvas(W, H, skyline)

  // 环境光单独提亮一版：拷走无云的干净渐变
  const envCanvas = document.createElement('canvas')
  envCanvas.width = W
  envCanvas.height = H
  const envCtx = envCanvas.getContext('2d')
  envCtx.filter = `brightness(${options.envBrightness || ENV_BRIGHTNESS})`
  envCtx.drawImage(canvas, 0, 0)
  envCtx.filter = 'none'

  const tex = new THREE.CanvasTexture(canvas)
  const envTex = new THREE.CanvasTexture(envCanvas)
  envTex.mapping = THREE.EquirectangularReflectionMapping
  envTex.colorSpace = THREE.SRGBColorSpace

  // PMREM 预过滤：按粗糙度生成正确 mip，PBR 的反射/漫反射环境色才准确
  const pmrem = new THREE.PMREMGenerator(sceneView.renderer)
  pmrem.compileEquirectangularShader()
  const rt = pmrem.fromEquirectangular(envTex)
  pmrem.dispose()
  envTex.dispose()
  tex.dispose()

  const scene = sceneView.scene
  scene.environment = rt.texture
  scene.environmentIntensity = options.environmentIntensity != null ? options.environmentIntensity : ENVIRONMENT_INTENSITY

  return { environmentRT: rt }
}
