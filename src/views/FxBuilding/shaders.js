// ==================== 楼体科技渐变 · 一次性波前揭示 · 扫光 + 上升流光 ====================
// 一整片楼群合并成一个 BufferGeometry，只挂一个 ShaderMaterial：
//   ① 按每栋楼自身高度做底→顶渐变（aBuildH）
//   ② 一次性波前揭示：uReveal 从 0 走到 1，楼体按半径露脸，播完不再重复
//   ③ 揭示结束后接上两条常驻动效：从中心外扩的扫光带 + 沿楼身爬升的流光

export const buildingVertex = /* glsl */ `
attribute float aBuildH;   // 每栋楼自身高度，用来把顶点高度归一化到 0~1
attribute float aTint;     // 0~1 随机明暗，避免整片楼亮度一模一样
varying float vH;
varying float vTint;
varying vec2 vXZ;
varying vec3 vNrm;         // 世界空间法线，用来判断立面是否"迎光"
#include <fog_pars_vertex>
void main() {
  // 每栋楼各算各的：矮楼从底到顶、高楼也从底到顶，渐变比例一致
  vH = clamp(position.y / max(aBuildH, 0.001), 0.0, 1.0);
  vTint = aTint;
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vXZ = worldPos.xz;
  vNrm = normalize(mat3(modelMatrix) * normal);
  vec4 mvPosition = viewMatrix * worldPos;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`

export const buildingFragment = /* glsl */ `
uniform vec3 uBottom;         // 楼底颜色
uniform vec3 uTop;            // 楼顶颜色
uniform vec3 uWaveColor;      // 揭示波前的边缘光环
uniform vec3 uSweepColor;     // 外扩扫光带颜色
uniform vec3 uRiseColor;      // 沿楼身上升的流光颜色
uniform float uGradPow;       // 渐变曲线
uniform float uTopEdge;       // 楼顶亮边强度

uniform float uWaveOn;        // 揭示进行中 = 1；播完置 0，不留边缘环
uniform float uReveal;        // 一次性揭示进度 0~1
uniform float uWaveMax;       // 揭示最大半径（世界单位）
uniform float uWaveB;         // 揭示柔边宽度
uniform float uWaveGlow;      // 揭示边缘光环强度
uniform vec2 uWaveC;          // 波心（世界 XZ）

uniform float uSweepOn;       // 扫光开关（揭示完成后由 JS 打开）
uniform float uSweepR;        // 当前扫光半径，JS 每帧推进
uniform float uSweepW;        // 扫光带宽（世界单位）
uniform float uSweepInt;      // 扫光强度

uniform float uRiseOn;        // 上升流光开关
uniform float uRiseT;         // 流光相位，JS 每帧推进
uniform float uRiseWidth;     // 光带宽度（按楼体自身高度归一化）
uniform float uRiseInt;       // 流光强度

varying float vH;
varying float vTint;
varying vec2 vXZ;
varying vec3 vNrm;
#include <fog_pars_fragment>

void main() {
  // ① 底→顶渐变：按楼体自身高度归一化，pow 调曲线
  float t = pow(clamp(vH, 0.0, 1.0), uGradPow);
  vec3 col = mix(uBottom, uTop, t);
  // 每栋楼给一点随机明暗，成片楼群才不会像一块塑料板
  col *= 0.86 + 0.28 * vTint;
  // 楼顶一条细亮边，楼群才有"封顶"的形体感
  col += uTop * smoothstep(0.86, 1.0, vH) * uTopEdge;

  // ② 一次性揭示：半径以内露脸，半径外 alpha=0
  float alpha = 1.0;
  if (uWaveOn > 0.5) {
    float d = length(vXZ - uWaveC);
    float r = uWaveMax * uReveal;
    // 柔边：半径前后 uWaveB 宽度内过渡
    alpha = 1.0 - smoothstep(r - uWaveB, r + uWaveB, d);
    // 波前边缘的一圈光，只落在已露出的那一侧
    float ring = (1.0 - smoothstep(0.0, uWaveB * 2.2, abs(d - r))) * alpha;
    // 光环沿楼身高度衰减：底部强、顶部弱，光像贴着地面推过去
    col += uWaveColor * ring * uWaveGlow * (0.35 + 0.65 * (1.0 - vH));
  }

  // ③ 外扩扫光带：窄高斯硬核 + 只点亮"朝外"的立面，背面压暗，光才有方向感
  if (uSweepOn > 0.01) {
    float d2 = length(vXZ - uWaveC);
    float w = max(uSweepW, 0.8);
    // 硬核：窄而白热，扫过时楼身被"切"出一道高亮线
    float core = exp(-pow((d2 - uSweepR) / w * 2.4, 2.0));
    // 淡底：只铺一点点，避免整片楼糊成白幕
    float halo = 1.0 - smoothstep(0.0, w * 2.4, abs(d2 - uSweepR));
    halo *= halo;
    // 迎光面：法线与"从波心指向自己"的径向同向，才算被光正面扫到
    vec3 radial = normalize(vec3(vXZ.x - uWaveC.x, 1e-4, vXZ.y - uWaveC.y));
    vec3 nLevel = normalize(vec3(vNrm.x, 1e-4, vNrm.z));
    float facing = clamp(dot(nLevel, radial), 0.0, 1.0);
    float band = core * (0.5 + 0.7 * facing) + halo * 0.1;
    // 沿高度衰减：底部最亮，楼顶略收
    float heightFade = 0.68 + 0.32 * (1.0 - vH);
    col += uSweepColor * band * uSweepInt * heightFade;
  }

  // ④ 上升流光：一条光带沿每栋楼自己的高度从地面爬到楼顶，循环往复
  if (uRiseOn > 0.01) {
    // 环形距离：楼顶与地面接成闭环，光带从顶出去的同时从底进来，不断档
    float head = fract(uRiseT);
    float dRise = abs(vH - head);
    dRise = min(dRise, 1.0 - dRise);
    // 高斯光带：越窄越像"一道光"
    float riseBand = exp(-pow(dRise * uRiseWidth, 2.0));
    // 楼顶不亮：光带到顶前就收掉，顶部保持暗
    riseBand *= 1.0 - smoothstep(0.78, 0.96, vH);
    col += uRiseColor * riseBand * uRiseInt;
  }

  gl_FragColor = vec4(col, alpha);
  #include <fog_fragment>
}
`
