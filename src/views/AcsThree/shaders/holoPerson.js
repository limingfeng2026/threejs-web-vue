import * as THREE from 'three'

/**
 * 夜间人物全息材质（网格 + 顶到底扫光）
 *
 * 网格坐标取绑定姿势的物体空间（position 属性），蒙皮只改 transformed，
 * 所以网格是"长在皮肤上"的，跟着走路一起变形，不会浮在人物外面漂移。
 */

export const HOLO_PERSON_VERTEX = /* glsl */`
#include <common>
#include <skinning_pars_vertex>

varying vec3 vObjPos;
varying float vModelY;
varying vec3 vNormalView;

void main() {
  vObjPos = position;
  vec3 transformed = vec3( position );
  // 蒙皮两步都要：skinbase_vertex 先按 skinIndex 取出 boneMatX/Y/Z/W，
  // skinning_vertex 才用这几个矩阵做混合。少一步就是 "boneMatX undeclared"，整个 program 编不过
  #include <skinbase_vertex>
  #include <skinning_vertex>

  // 蒙皮之后的模型空间高度：和 vObjPos 同一套坐标，天然就是 0~1.8 的量级，
  // 不带父级 scale(6.6)、不带世界位置(y=7)，扫描面永远不会跑出身体
  vModelY = transformed.y;

  vec3 objectNormal = vec3( normal );
  #include <skinnormal_vertex>
  vNormalView = normalize( normalMatrix * objectNormal );

  gl_Position = projectionMatrix * modelViewMatrix * vec4( transformed, 1.0 );
}
`

export const HOLO_PERSON_FRAGMENT = /* glsl */`
uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;
uniform float uYMin;
uniform float uYMax;

varying vec3 vObjPos;
varying float vModelY;
varying vec3 vNormalView;

void main() {
  // 细线满身：用 fwidth 做"屏幕像素自适应线宽"。
  // 纯几何线宽写死的话，人物离远一点线就掉到亚像素，抗锯齿一平均整条消失；
  // fwidth 拿到 1 像素对应多少格，线宽永远约 1 像素，远看是细线、近看还是细线
  // 频率 18：人物模型高 1.8，正好 32 格；宽 0.97 约 17 格，格子接近正方
  vec2 gp = vObjPos.xy * 18.0;
  vec2 g = fract( gp );
  vec2 dist = min( g, 1.0 - g ); // 0 = 正好在格线上，0.5 = 格心
  vec2 aa = clamp( fwidth( gp ) * 0.8, 0.0, 0.25 );
  float lx = 1.0 - smoothstep( 0.0, aa.x, dist.x );
  float ly = 1.0 - smoothstep( 0.0, aa.y, dist.y );
  float line = max( lx, ly );

  float rim = pow( 1.0 - abs( vNormalView.z ), 3.0 ) * 0.15;

  // 扫光：在模型空间放一块水平面，从头顶(1.808)降到脚底(-0.869)，身体穿过去。
  // 不经过世界坐标、不经过身高比例、不经过 clamp —— 这三个坑各让扫光错位一次
  float T = 3.0;
  float k = mod( uTime, T ) / T; // 0 = 头顶，1 = 脚底
  float vis = smoothstep( 0.0, 0.10, k ) * ( 1.0 - smoothstep( 0.90, 1.0, k ) );
  float sweepY = mix( uYMax, uYMin, k );
  float dy = vModelY - sweepY;
  float band = ( 1.0 - smoothstep( 0.0, 0.06, abs( dy ) ) ) * vis; // 光带本体
  float halo = ( 1.0 - smoothstep( 0.0, 0.18, abs( dy ) ) ) * vis; // 光带外的柔光

  // 整身基础亮度恒定，不让 sine 去调制它，避免整个人跟着"呼吸"闪
  float a = max( line * 0.9, rim );
  a = max( a, band );

  // 屏幕空间细网格兜底：不管物体网格怎么采样，身上一定铺满细线（全息投影就是这种扫描网）
  vec2 gs = gl_FragCoord.xy / 5.0;
  vec2 gf = fract( gs );
  vec2 gd = min( gf, 1.0 - gf );
  float sa = 1.0 - smoothstep( 0.0, max( fwidth( gs ).x, 0.12 ), gd.x );
  float sb = 1.0 - smoothstep( 0.0, max( fwidth( gs ).y, 0.12 ), gd.y );
  a = max( a, max( sa, sb ) * 0.55 );

  // 颜色必须大于 1（HDR）：UnrealBloomPass 的 threshold 是 0.78，
  // 只到 0.5 亮度的话人物永远进不了泛光层，看起来就是一坨"不发光"的青色
  vec3 col = uColor * ( 1.85 + halo * 2.0 + band * 3.0 );
  gl_FragColor = vec4( col, clamp( a * uOpacity, 0.0, 1.0 ) );
}
`

export const HOLO_PERSON_COLOR = 0x45e6e2

/**
 * 每个 root 一份材质：男女身高不同，uYMin/uYMax 得按各自 boundingBox 填
 * @param {{color?: number, opacity?: number, yMin?: number, yMax?: number}} options
 */
export function createHoloPersonMaterial(options = {}) {
  const {
    color = HOLO_PERSON_COLOR,
    opacity = 1.0,
    yMin = 0,
    yMax = 1,
  } = options

  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
      uYMin: { value: yMin },
      // 首次替换时按模型空间包围盒填，扫描面就从头顶落到脚底
      uYMax: { value: yMax },
    },
    vertexShader: HOLO_PERSON_VERTEX,
    fragmentShader: HOLO_PERSON_FRAGMENT,
    transparent: true,
    depthWrite: false,
    // 全息穿透：不被墙体/地板遮挡，整个人形永远浮在最上层
    depthTest: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  })
}
