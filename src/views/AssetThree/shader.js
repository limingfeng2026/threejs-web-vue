import * as THREE from 'three'

// 地板砖 shader 的默认参数，想调砖大小/缝宽/淡出距离只改这里
export const FLOOR_SHADER_DEFAULTS = {
  tile: 3, // 单块砖边长（场景单位≈米）
  seam: 0.04, // 砖缝半宽
  seamDark: 0.6, // 缝里的明暗系数
  seamRoughness: 0.85, // 缝里的粗糙度
  fadeNear: 100, // 从这个视距开始变透明
  fadeFar: 300, // 到这个视距完全透明，地板彻底交给背景
  // ---- 砖缝流光：一圈光沿着缝从中心往外推，推到远端自然淡掉再从头来 ----
  flowColor: 0x7fd8f0, // 流光颜色（和场景冷蓝同调）
  flowStrength: 2.2, // 叠到 emissive 上的强度
  flowDuration: 6, // 一圈光从中心走到远端要几秒
  flowSpan: 120, // 最远推到多少米（之后淡出、复位）
  flowWidth: 2, // 光环的径向宽度（米），越大越柔和
  flowTail: 4, // 环内侧拖尾长度（米）
  flowCenter: [0, 0] // 扩散圆心（世界 XZ），模型已居中，原点就是中心
}

/**
 * 给地板材质挂上「大块地砖」程序化效果，只用 onBeforeCompile 注入几段 GLSL，不改原材质。
 * 四件事：砖缝压暗 / 缝里粗糙度抬高 / 砖缝流光扩散 / 远处整体淡化到透明。
 * 远处不再靠雾色混，而是让 alpha 归零，露出 scene.background 的天空，天然没有交界线。
 *
 * 返回值里的 uFlowTime 需要外部每帧喂秒数，否则流光不动：
 *   const u = applyFloorTileShader(mat)
 *   sceneView.animateCallback = () => { u.uFlowTime.value = performance.now() / 1000 }
 */
export function applyFloorTileShader(material, options = {}) {
  const o = { ...FLOOR_SHADER_DEFAULTS, ...options }

  const uniforms = {
    uTile: { value: o.tile },
    uSeam: { value: o.seam },
    uSeamDark: { value: o.seamDark },
    uSeamRough: { value: o.seamRoughness },
    uFadeNear: { value: o.fadeNear },
    uFadeFar: { value: o.fadeFar },
    uFlowColor: { value: new THREE.Color(o.flowColor) },
    uFlowStrength: { value: o.flowStrength },
    uFlowDuration: { value: o.flowDuration },
    uFlowSpan: { value: o.flowSpan },
    uFlowWidth: { value: o.flowWidth },
    uFlowTail: { value: o.flowTail },
    uFlowCenter: { value: new THREE.Vector2(o.flowCenter[0], o.flowCenter[1]) },
    uFlowTime: { value: 0 }
  }

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFloorWorld;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvFloorWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;'
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vFloorWorld;
        uniform float uTile;
        uniform float uSeam;
        uniform float uSeamDark;
        uniform float uSeamRough;
        uniform float uFadeNear;
        uniform float uFadeFar;
        uniform vec3 uFlowColor;
        uniform float uFlowStrength;
        uniform float uFlowDuration;
        uniform float uFlowSpan;
        uniform float uFlowWidth;
        uniform float uFlowTail;
        uniform vec2 uFlowCenter;
        uniform float uFlowTime;
        // 1 = 砖缝里，0 = 砖面上
        float floorSeam(vec2 p) {
          vec2 d = abs(fract(p / uTile - 0.5) - 0.5) * uTile;
          return 1.0 - smoothstep(uSeam, uSeam * 2.0, min(d.x, d.y));
        }
        // 沿半径扩散的光环：环头最亮，环尾拖一条指数衰减的余晖
        float floorFlow(vec2 p) {
          float dist = length(p - uFlowCenter);
          // 0→1 循环，乘出环头当前半径
          float t = fract(uFlowTime / max(uFlowDuration, 0.001));
          float radius = t * uFlowSpan;
          float ahead = radius - dist; // >0 说明这点在光环内侧（已经被扫过）
          float ring = 1.0 - smoothstep(0.0, uFlowWidth, abs(ahead));
          float tail = ahead > 0.0 ? exp(-ahead / max(uFlowTail, 0.001)) : 0.0;
          float flow = max(ring, tail * 0.55);
          // 刚出生的一小段和逼近远端的那一段都淡掉，复位时看不出接缝
          flow *= smoothstep(0.0, 2.0, radius);
          flow *= 1.0 - smoothstep(uFlowSpan * 0.55, uFlowSpan, radius);
          return flow;
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float floorSeamMask = floorSeam(vFloorWorld.xz);
        float floorFlowMask = floorFlow(vFloorWorld.xz) * floorSeamMask;
        diffuseColor.rgb *= mix(1.0, uSeamDark, floorSeamMask);
        // 光扫过时缝本身也提一点亮，免得只有自发光、正面看发灰
        diffuseColor.rgb += uFlowColor * floorFlowMask * 0.18;
        // 按视距淡出到透明，远处地板慢慢消失、露出背景天空
        diffuseColor.a *= 1.0 - smoothstep(uFadeNear, uFadeFar, length(vViewPosition));`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, uSeamRough, floorSeamMask);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += uFlowColor * floorFlowMask * uFlowStrength;`
      )
  }

  // 换材质 shader 后要强制重编译，缓存键固定住避免和其它材质的 program 撞车
  material.customProgramCacheKey = () => 'floorTileShader'
  // 走透明队列：远处要能看到 alpha 淡出
  material.transparent = true
  // 地板在最底层，仍然写深度，免得和建筑、玻璃的遮挡关系乱掉
  material.depthWrite = true
  material.needsUpdate = true

  return uniforms
}