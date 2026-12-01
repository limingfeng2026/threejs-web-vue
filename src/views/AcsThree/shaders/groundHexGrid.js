import * as THREE from 'three'

/**
 * 蜂窝地板材质（六边形网格 + CityMap 式半径扩散扫光 + 场景雾衰减）
 *
 * 取消实体底板后，这一层透明平面自己就是"地面"：
 * 网格贴格边画线，扫光按半径从中心推到平面半对角线，雾只压 alpha 不改颜色。
 */

// 扫光节奏：单次扩散 3.2s，两轮之间歇 1s（总周期 4.2s）
export const GROUND_SWEEP_DURATION = 3.2
export const GROUND_SWEEP_INTERVAL = 4.2

export const GROUND_HEX_VERTEX = /* glsl */`
#include <fog_pars_vertex>
varying vec2 vXZ;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vXZ = wp.xz;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`

/**
 * 扫光的周期/时长是编译期常量（照原实现直接写进 shader 源码），
 * 所以换数值 = 换一段 frag 文本，工厂里现拼。
 */
export function buildGroundHexFragmentShader(options = {}) {
  const {
    sweepDuration = GROUND_SWEEP_DURATION,
    sweepInterval = GROUND_SWEEP_INTERVAL,
  } = options
  const duration = sweepDuration.toFixed(2)
  const interval = sweepInterval.toFixed(2)

  return /* glsl */`
precision highp float;
#include <fog_pars_fragment>
varying vec2 vXZ;
uniform vec3 uColor;
uniform float uScale;
uniform float uOpacity;
uniform vec2 uCenter;
uniform float uInner;
uniform float uOuter;
uniform float uLineWidth;
uniform float uTime;
uniform float uSweepMaxR;
uniform float uSweepW;
uniform vec3 uSweepColor;
uniform float uSweepOn;

const vec2 R = vec2(1.0, 1.7320508);

float hexDist(vec2 p) {
  p = abs(p);
  return max(dot(p, R * 0.5), p.x);
}

void main() {
  vec2 uv = vXZ / uScale;
  vec2 h = R * 0.5;
  vec2 a = mod(uv, R) - h;
  vec2 b = mod(uv - h, R) - h;
  vec2 gv = dot(a, a) < dot(b, b) ? a : b;   // 离得最近的那个格心
  vec2 id = uv - gv;

  float d = hexDist(gv);                      // 0 = 格心，0.5 = 格边
  float aa = max(fwidth(d), 1e-4) * 1.2;
  float w = uLineWidth / uScale;              // 世界单位线宽换算进格子坐标

  // 线贴着 d→0.5 的格边画：相邻两个格各自算出同一位置的线，天然重合，不留暗缝
  float line = smoothstep(0.5 - w - aa, 0.5 - w + aa, d);
  // 线内侧一圈柔光：把线和格内之间的硬过渡糊开，否则看着像给格子描了道黑边
  float halo = smoothstep(0.5 - w * 3.2, 0.5 - w, d) * 0.22;

  // 扫光：照 CityMap 的写法 —— 半径每轮从中心匀速推到地板半对角线（整块地扫满），
  // 推完歇一会儿再重来。相位/开关全部由 uTime 现算，shader 自己就会动
  float dist = length(vXZ - uCenter);
  float p = mod(uTime, ${interval});
  float on = step(p, ${duration});
  float sweepR = uSweepMaxR * clamp(p / ${duration}, 0.0, 1.0);
  float band = (1.0 - smoothstep(0.0, uSweepW, abs(dist - sweepR))) * on * uSweepOn;

  // 光带经过时线本身也加宽一点点，视觉上更"厚"、更像一道扫过的光
  float wBoost = w * (1.0 + band * 0.35);
  float lineHot = smoothstep(0.5 - wBoost - aa, 0.5 - wBoost + aa, d);

  // 颜色往冷青绿推，光带中心直接上 HDR 倍率：加法混合下不进 >1 的值根本亮不起来
  vec3 col = uColor * (1.0 - band) + uSweepColor * band * 5.0;

  // alpha 只由"线"决定：格内不参与，扫光扫过空白处不留光斑
  float alpha = (line * (1.0 - band) * 0.9 + lineHot * band * 1.5 + halo * (0.5 + band * 1.4)) * uOpacity;

  // 距离掩码：楼体附近淡出、向外逐步变实；扫光不受这个遮罩限制，路过就亮
  float fade = smoothstep(uInner, uOuter, dist);
  float outA = min(alpha * max(fade, band * 0.9), 1.0);

  // 雾衰减：加法混合下"混雾色"会把远处刷亮，所以只压 alpha，让远处的线安静地融进背景
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogF = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      float fogF = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    outA *= 1.0 - fogF * 0.92;
  #endif

  gl_FragColor = vec4(col, outA);
}
`
}

export const GROUND_HEX_FRAGMENT = buildGroundHexFragmentShader()

function toVector2(center) {
  if (!center) return new THREE.Vector2(0, 0)
  if (Array.isArray(center)) return new THREE.Vector2(center[0], center[1])
  if (typeof center === 'object' && 'x' in center && 'y' in center) {
    return new THREE.Vector2(center.x, center.y)
  }
  return new THREE.Vector2(0, 0)
}

/**
 * 建蜂窝地板材质。几何尺寸相关参数（center/inner/outer/sweepMaxR）由调用方按模型包围盒算好传进来。
 * @param {{
 *   color?: number, scale?: number, opacity?: number, lineWidth?: number,
 *   center?: {x:number,y:number}|number[], inner?: number, outer?: number,
 *   sweepMaxR?: number, sweepWidth?: number, sweepColor?: number, sweepOn?: number,
 *   sweepDuration?: number, sweepInterval?: number
 * }} options
 */
export function createGroundHexMaterial(options = {}) {
  const {
    color = 0x6ce8ff,
    scale = 32,
    opacity = 0.28,
    lineWidth = 0.5,
    center,
    inner = 0,
    outer = 1,
    sweepMaxR = 100,
    sweepWidth = 32,
    sweepColor = 0x7dffd8,
    sweepOn = 1,
    sweepDuration = GROUND_SWEEP_DURATION,
    sweepInterval = GROUND_SWEEP_INTERVAL,
  } = options

  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // 让蜂窝跟着场景雾一起衰减：远处自然溶解进背景，不会在边界上硬生生断掉
    fog: true,
    // 加法混合：线是往底板上"叠光"，不是盖一层半透明色。
    // 之前用默认 alpha 混合，扫光再怎么调也只能逼近底板亮度，永远亮不起来
    blending: THREE.AdditiveBlending,
    uniforms: {
      // ShaderMaterial 用内置雾时，雾的 uniforms 得自己带一份，否则 renderer 刷新雾参数会取不到
      ...THREE.UniformsLib.fog,
      uColor: { value: new THREE.Color(color) },
      uScale: { value: scale },
      uOpacity: { value: opacity },
      uCenter: { value: toVector2(center) },
      uInner: { value: inner },
      uOuter: { value: outer },
      uLineWidth: { value: lineWidth },
      // 扫光：时间统一由 uTime 传入，半径和开关都在 shader 里按 CityMap 的节奏算，
      // uSweepMaxR 取地板平面的半对角线，扫到角上才算扫完一整块地
      uTime: { value: 0 },
      uSweepMaxR: { value: sweepMaxR },
      uSweepW: { value: sweepWidth },
      uSweepColor: { value: new THREE.Color(sweepColor) },
      uSweepOn: { value: sweepOn },
    },
    vertexShader: GROUND_HEX_VERTEX,
    fragmentShader:
      sweepDuration === GROUND_SWEEP_DURATION && sweepInterval === GROUND_SWEEP_INTERVAL
        ? GROUND_HEX_FRAGMENT
        : buildGroundHexFragmentShader({ sweepDuration, sweepInterval }),
  })
}
