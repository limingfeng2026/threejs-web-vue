// 地板 Shader 三连：六边形蜂窝扫光 / 同心雷达波纹 / 直线扫描光带
// 三种效果共用同一张地面材质，靠 uMode 分支 + 距离场函数切换，方便对比同一套骨架的不同玩法

export const floorVertex = /* glsl */ `
#include <fog_pars_vertex>
varying vec2 vXZ;
void main() {
  // 用世界坐标的 xz 做距离场，平面平移/旋转后纹理不会跟着跑
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vXZ = wp.xz;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`

export const floorFragment = /* glsl */ `
precision highp float;
#include <fog_pars_fragment>

varying vec2 vXZ;

uniform float uTime;
uniform float uMode;        // 0 = 蜂窝扫光, 1 = 雷达波纹, 2 = 扫描光带
uniform vec3  uColor;       // 网格线颜色
uniform vec3  uAccent;      // 光带颜色
uniform float uScale;       // 六边形边长（世界单位）
uniform float uLineWidth;   // 线宽（世界单位）
uniform float uOpacity;     // 蜂窝网格线的透明度（0~1），只压网格线，不影响扫光/波纹亮带
uniform vec2  uCenter;      // 扫光/波纹中心
uniform float uMaxR;        // 扫光/波纹的最大半径
uniform float uBandWidth;   // 扫光带宽（世界单位）

// 六边形网格的两个基向量，1.7320508 = sqrt(3)
const vec2 R = vec2(1.0, 1.7320508);

// 到最近格边的距离：0 = 格心，0.5 = 格边
float hexDist(vec2 p) {
  p = abs(p);
  return max(dot(p, R * 0.5), p.x);
}

// 六边形网格线：用两次 mod 找出最近的格心，再按 hexDist 画贴边的线
// 用 fwidth 做屏幕像素自适应，远处的线不会掉到亚像素后整片消失
float hexGrid(vec2 xz) {
  vec2 uv = xz / uScale;
  vec2 h = R * 0.5;
  vec2 a = mod(uv, R) - h;
  vec2 b = mod(uv - h, R) - h;
  vec2 gv = dot(a, a) < dot(b, b) ? a : b;
  float d = hexDist(gv);
  float aa = max(fwidth(d), 1e-4) * 1.2;
  float w = uLineWidth / uScale;
  return smoothstep(0.5 - w - aa, 0.5 - w + aa, d);
}

void main() {
  float dist = length(vXZ - uCenter);
  vec3 col = vec3(0.0);
  float alpha = 0.0;

  float edge = hexGrid(vXZ);

  if (uMode < 0.5) {
    // ---- 模式 0：蜂窝 + 半径扩散扫光 ----
    // 单轮 3.2s，周期 4.2s，扫完歇 1s；相位由 uTime 现算，shader 自己就会动
    float p = mod(uTime, 4.2);
    float on = step(p, 3.2);
    float sweepR = uMaxR * clamp(p / 3.2, 0.0, 1.0);
    // 带宽由 uBandWidth 决定（世界单位），与半径无关
    float band = (1.0 - smoothstep(0.0, uBandWidth, abs(dist - sweepR))) * on;

    // 扫光只点亮蜂窝线条本身：线色向 uAccent 过渡，alpha 也只乘在 edge 上
    col = mix(uColor, uAccent, clamp(band * 0.8, 0.0, 1.0));
    alpha = edge * (uOpacity + band * 0.9);
  } else if (uMode < 1.5) {
    // ---- 模式 1：同心雷达波纹 ----
    // 周期 = 26 个世界单位；锯齿相位做出"外扩 + 尾巴"的彗星式波峰
    float ph = fract(dist / 26.0 - uTime * 0.22);
    float ring = smoothstep(0.0, 0.03, ph) * (1.0 - smoothstep(0.12, 0.42, ph));
    col = uColor * 0.6 + uAccent * ring * 1.35;
    alpha = edge * uOpacity * 0.2 + ring * 0.42;
  } else {
    // ---- 模式 2：直线扫描光带 ----
    // 一条带子沿 X 轴从 -uMaxR 推到 +uMaxR，扫过处网格线被点亮点
    float pos = mix(-uMaxR, uMaxR, fract(uTime * 0.16));
    float band = 1.0 - smoothstep(0.0, uBandWidth, abs(vXZ.x - pos));
    col = uColor * (1.0 - band * 0.35) + uAccent * band * 1.75;
    alpha = edge * (uOpacity * 0.5 + band * 1.2);
  }

  // 边缘淡出：平面的硬边不要露出来
  alpha *= 1.0 - smoothstep(uMaxR * 0.72, uMaxR * 1.02, dist);

  // 加法混合下"混雾色"会把远处刷亮，所以雾只压 alpha
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogF = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      float fogF = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    alpha *= 1.0 - fogF * 0.92;
  #endif

  gl_FragColor = vec4(col, alpha);
}
`

export const MODES = [
  {
    id: 0,
    key: 'hex',
    title: '蜂窝扫光',
    en: 'Hex Sweep',
    accent: 0x7dffd8,
    tip: '六边形距离场画格边，光带按半径从中心推到边界，经过的线自动加宽提亮。',
  },
  {
    id: 1,
    key: 'radar',
    title: '雷达波纹',
    en: 'Radar Rings',
    accent: 0x2fb8ff,
    tip: '同心圆按 26 单位周期外扩，锯齿相位做出带尾巴的波峰，网格线同时压暗当底。',
  },
  {
    id: 2,
    key: 'scan',
    title: '扫描光带',
    en: 'Scan Band',
    accent: 0x9fe8ff,
    tip: '一条直带沿 X 轴往返推进，带内网格线被 HDR 提亮，像一道探照灯扫过地板。',
  },
]







