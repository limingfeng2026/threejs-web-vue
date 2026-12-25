import{$ as e,F as t,L as n,P as r,V as i,Vt as a,Wt as o,Z as s,_ as c,_t as l,ct as u,d,et as f,i as p,l as m,p as h,u as g,v as _,z as v}from"./runtime-core.esm-bundler-5KQ_P9PR.js";import{c as y}from"./runtime-dom.esm-bundler-DHWWjtW6.js";import{Gr as b,go as x,ha as S,p as ee,rt as C,u as te,yr as ne}from"./index-nWU7jQeM.js";import{c as re,t as ie}from"./SceneView-BmACYgHM.js";var ae=`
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
`,oe=`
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
`,se=[{id:0,key:`hex`,title:`蜂窝扫光`,en:`Hex Sweep`,accent:8257496,tip:`六边形距离场画格边，光带按半径从中心推到边界，经过的线自动加宽提亮。`},{id:1,key:`radar`,title:`雷达波纹`,en:`Radar Rings`,accent:3127551,tip:`同心圆按 26 单位周期外扩，锯齿相位做出带尾巴的波峰，网格线同时压暗当底。`},{id:2,key:`scan`,title:`扫描光带`,en:`Scan Band`,accent:10479871,tip:`一条直带沿 X 轴往返推进，带内网格线被 HDR 提亮，像一道探照灯扫过地板。`}],ce=`帮我写一个 three.js 的地面着色器（ShaderMaterial），一张透明平面躺在水平面上，用同一个片元着色器通过一个模式参数切换三种地面特效，整体是深色科技风的发光感。

三种模式的效果要求：

1) 蜂窝扫光：地面铺一层六边形网格线，线条要细、清晰，从近到远粗细均匀（不要远处糊成一片或直接消失）。网格上有一圈光带从中心向外扩散到边界，走到哪儿哪儿的线就被点亮加宽，颜色从网格线的冷蓝过渡到偏青的高光，扫完一圈歇一会儿再来。

2) 雷达波纹：以中心为圆心不断向外扩的同心光环，每一圈都要有明显的「头亮尾淡」的彗星感（前沿最亮，往后逐渐拖尾消散），底下同时压一层很淡的六边形网格当底纹，整体亮度克制，不要糊成一片白。

3) 扫描光带：一条竖直的光带沿地面从一侧平移到另一侧，反复扫，扫过的地方网格线被强光提亮，看起来像探照灯扫过地板。

几个硬要求：
- 光要靠加法叠加在黑底上发光，不要用半透明铺一层底色；网格线宽在屏幕上保持稳定，别被距离拉成一条糊线。
- 地面边缘要柔和淡出，不能露出平面的直角硬边；远处的亮度靠透明度衰减，不要靠混成雾色（那样加法混合下会整片刷亮）。
- 地面纹理要贴在世界坐标上，平面平移或旋转时图案不跟着跑。
- 下面这些要能在 uniforms 里实时调：动画速度、六边形大小、线宽、蜂窝网格线的透明度、扫光带宽、网格线颜色、光带高光颜色。`,le={class:`fx-stage`},ue={class:`doc-head`},de={class:`doc-head-text`},fe={class:`doc-title`},pe=[`title`],me={class:`doc-body`},he=[`innerHTML`],ge={class:`doc-points`},_e=[`innerHTML`],ve={class:`fx-debug`},ye={class:`tab-row`},be=[`onClick`],xe={class:`tab-body`},Se={class:`param-block`},Ce={class:`block-body`},we={class:`row`},Te={class:`row-head`},Ee={class:`row-name`},De={class:`row`},Oe={class:`row-head`},ke={class:`row-name`},Ae={class:`row`},je={class:`row-head`},Me={class:`row-name`},Ne={class:`row`},Pe={class:`row-head`},Fe={class:`row-name`},Ie={class:`row`},Le={class:`row-head`},Re={class:`row-name`},ze={class:`row row-color`},Be={class:`row-head`},Ve={class:`row-name`},He={class:`row row-color`},Ue={class:`row-head`},We={class:`row-name`},Ge={class:`param-block`},Ke={class:`block-title static`},qe={class:`block-body`},Je=[`innerHTML`],Ye={class:`row-head`},Xe={class:`row-name`},Ze={class:`row-head`},Qe={class:`row-name`},$e={class:`row-head`},et={class:`row-name`},tt={class:`tab-body code-wrap`},nt={class:`code-head`},rt={class:`code-text`},it={class:`tab-body code-wrap`},at={class:`code-head`},ot={class:`code-text`},st={class:`fx-controls`},ct={class:`mode-row`},lt=[`onClick`],ut={class:`mode-title`},dt={class:`mode-en`},ft={class:`mode-tip`},w=te({__name:`index`,setup(te){let{t:w}=ee(),T=u(null),E=m(()=>se.map(e=>({...e,title:w(`fxFloor.modes.${e.key}.title`),en:w(`fxFloor.modes.${e.key}.en`),tip:w(`fxFloor.modes.${e.key}.tip`)}))),pt=m(()=>[{id:`param`,title:w(`fxFloor.tabs.param`)},{id:`glsl`,title:w(`fxFloor.tabs.glsl`)},{id:`prompt`,title:w(`fxFloor.tabs.prompt`)}]),D=[`#2fb8ff`,`#7dffd8`,`#9fe8ff`,`#b58cff`,`#ffd27d`],O=u(`param`),k=u(0),A=u(!1),j=u(!0),M=u(!0),N=u(``),P=ce,F=u(1),I=u(3.6),L=u(.24),R=u(.8),z=u(8),B=u(90),V=u(`#2b6f9c`),H=u(`#7dffd8`),U=u(!0),W=u(.62),G=u(.55),K=u(.32),mt=m(()=>E.value.find(e=>e.id===k.value)||E.value[0]),q=null,J=null,Y=null,ht=0,X=null,gt=!1,Z=(e,t=2)=>Number(e).toFixed(t),_t=e=>String(e||``).replace(`#`,``).toUpperCase(),vt=m(()=>{let e=J?J.uniforms:null,t=e?e.uMode.value:k.value,n=Z(B.value*2.6,0);return`// ============================================================
// 地板 Shader 三连 · 可直接运行的 three.js 代码
// 右侧面板调过的参数已经写进来了，复制到任意 three.js 项目即可用
// ============================================================
import * as THREE from 'three'

const vertexShader = /* glsl */ \`
${ae.trim()}
\`

const fragmentShader = /* glsl */ \`
${oe.trim()}
\`

/**
 * 生成地面材质
 * 模式：0 蜂窝扫光 / 1 雷达波纹 / 2 扫描光带
 */
export function createFloorMaterial() {
  const uniforms = {
    uTime: { value: 0 },
    uMode: { value: ${Z(t,1)} },
    uColor: { value: new THREE.Color(0x${_t(V.value)}) }, // 网格线色
    uAccent: { value: new THREE.Color(0x${_t(H.value)}) }, // 光带高光色
    uScale: { value: ${Z(I.value,2)} },
    uLineWidth: { value: ${Z(L.value,2)} },
    uOpacity: { value: ${Z(R.value,2)} }, // 蜂窝网格线透明度，不影响扫光
    uCenter: { value: new THREE.Vector2(0, 0) },
    uMaxR: { value: ${Z(B.value,0)} },
    uBandWidth: { value: ${Z(z.value,1)} }, // 扫光带宽度（世界单位）
  }

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
  })

  // 每帧调用：dt 是秒，speed 是动画倍率
  material.userData.tick = (dt, speed = ${Z(F.value,2)}) => {
    uniforms.uTime.value += dt * speed
  }
  // 切模式
  material.userData.setMode = (m) => {
    uniforms.uMode.value = m
  }
  return material
}

// ---------------- 用法 ----------------
const material = createFloorMaterial()
const geometry = new THREE.PlaneGeometry(${n}, ${n})
geometry.rotateX(-Math.PI / 2) // 平面躺平
const floor = new THREE.Mesh(geometry, material)
floor.position.y = 0
scene.add(floor)

// 渲染循环里（delta 用 THREE.Clock 取）
// material.userData.tick(delta)

// 改 uMaxR 后记得同步重建平面，避免地面边缘不够大：
// const size = uMaxR * 2.6
// geometry.dispose(); floor.geometry = new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2)

// ---------------- 后期辉光（SceneView 的 postProcessing） ----------------
// bloom: {
//   enabled: ${U.value},
//   strength: ${Z(W.value,2)},
//   radius: ${Z(G.value,2)},
//   threshold: ${Z(K.value,2)},
// }
`});function Q(){J&&(J.uniforms.uScale.value=I.value,J.uniforms.uLineWidth.value=L.value,J.uniforms.uOpacity.value=R.value,J.uniforms.uBandWidth.value=z.value,J.uniforms.uMaxR.value=B.value,J.uniforms.uColor.value.set(V.value),J.uniforms.uAccent.value.set(H.value))}function yt(){let e=q?.bloomPass;e&&(e.enabled=U.value,e.strength=W.value,e.radius=G.value,e.threshold=K.value)}function bt(){if(!Y)return;let e=new b(B.value*2.6,B.value*2.6,1,1);e.rotateX(-Math.PI/2),Y.geometry.dispose(),Y.geometry=e}function xt(e){k.value=e;let t=E.value.find(t=>t.id===e)||E.value[0];J&&(J.uniforms.uMode.value=e),gt||(H.value=`#${t.accent.toString(16).padStart(6,`0`)}`)}async function $(e){try{await navigator.clipboard.writeText(e),N.value=O.value===`glsl`?`code`:`prompt`,clearTimeout(X),X=setTimeout(()=>N.value=``,1600)}catch{N.value=``}}return s([I,L,R,z],Q),s(B,()=>{Q(),bt()}),s([V],Q),s([H],()=>{gt=!0,Q()}),s([U,W,G,K],yt),r(()=>{q=new ie(T.value,{bgColor:263950,environment:!1,shadowMapEnabled:!1,floor:{enabled:!1},fog:{enabled:!1},control:{enabled:!0,enableDamping:!0,dampingFactor:.35,maxDistance:260,minDistance:24,maxPolarAngle:Math.PI/2-.12,panLimit:{enabled:!0,min:{x:-70,z:-70},max:{x:70,z:70}}},postProcessing:{enabled:!0,smaa:{enabled:!0},bloom:{enabled:U.value,strength:W.value,radius:G.value,threshold:K.value},vignette:{enabled:!0,offset:.9,darkness:.75}}});let e=q.scene;q.camera.position.set(0,72,96),q.controls.target.set(0,0,0);let t=new b(B.value*2.6,B.value*2.6,1,1);t.rotateX(-Math.PI/2),J=new S({transparent:!0,depthWrite:!1,fog:!0,blending:2,uniforms:{...re.fog,uTime:{value:0},uMode:{value:0},uColor:{value:new C(V.value)},uAccent:{value:new C(se[0].accent)},uScale:{value:I.value},uLineWidth:{value:L.value},uOpacity:{value:R.value},uCenter:{value:new x(0,0)},uMaxR:{value:B.value},uBandWidth:{value:z.value}},vertexShader:ae,fragmentShader:oe}),Y=new ne(t,J),Y.name=`fx-floor`,Y.frustumCulled=!1,e.add(Y),xt(0),q.animateCallback=e=>{ht+=e*F.value,J.uniforms.uTime.value=ht},q.start()}),t(()=>{clearTimeout(X),q&&=(q.clear(),null),J=null,Y=null}),(t,r)=>{let s=i(`ArrowUpBold`),u=i(`ArrowDownBold`),m=i(`el-icon`),b=i(`el-slider`),x=i(`el-color-picker`),S=i(`el-switch`);return n(),h(`div`,le,[g(`div`,{ref_key:`container`,ref:T,class:`fx-canvas`},null,512),g(`section`,{class:a([`fx-doc`,{collapsed:!A.value}])},[g(`div`,ue,[g(`div`,de,[r[16]||=g(`div`,{class:`doc-eyebrow`},`SHADER & PARTICLES / 01`,-1),g(`h1`,fe,o(l(w)(`fxFloor.title`)),1)]),g(`button`,{type:`button`,class:`doc-toggle`,title:A.value?l(w)(`fxFloor.collapse`):l(w)(`fxFloor.expand`),onClick:r[0]||=e=>A.value=!A.value},[_(m,null,{default:e(()=>[A.value?(n(),d(s,{key:0})):(n(),d(u,{key:1}))]),_:1})],8,pe)]),f(g(`div`,me,[g(`p`,{class:`doc-sub`,innerHTML:l(w)(`fxFloor.docSub`)},null,8,he),g(`ul`,ge,[(n(),h(p,null,v(4,e=>g(`li`,{key:e,innerHTML:l(w)(`fxFloor.docPoint${e}`)},null,8,_e)),64))])],512),[[y,A.value]])],2),g(`section`,ve,[g(`div`,ye,[(n(!0),h(p,null,v(pt.value,e=>(n(),h(`button`,{key:e.id,type:`button`,class:a([`tab-btn`,{active:O.value===e.id}]),onClick:t=>O.value=e.id},o(e.title),11,be))),128))]),f(g(`div`,xe,[g(`div`,Se,[g(`button`,{type:`button`,class:a([`block-title`,{open:j.value}]),onClick:r[1]||=e=>j.value=!j.value},[g(`span`,null,o(l(w)(`fxFloor.uniformTitle`)),1),_(m,null,{default:e(()=>[_(s)]),_:1})],2),f(g(`div`,Ce,[g(`div`,we,[g(`div`,Te,[g(`span`,Ee,[c(o(l(w)(`fxFloor.speed`))+` `,1),g(`i`,null,`×`+o(F.value.toFixed(1)),1)]),r[17]||=g(`code`,{class:`row-field`},`speed`,-1)]),_(b,{modelValue:F.value,"onUpdate:modelValue":r[2]||=e=>F.value=e,min:.2,max:2,step:.1,size:`small`},null,8,[`modelValue`])]),g(`div`,De,[g(`div`,Oe,[g(`span`,ke,[c(o(l(w)(`fxFloor.hexSize`))+` `,1),g(`i`,null,o(I.value.toFixed(1)),1)]),r[18]||=g(`code`,{class:`row-field`},`uScale`,-1)]),_(b,{modelValue:I.value,"onUpdate:modelValue":r[3]||=e=>I.value=e,min:2,max:8,step:.2,size:`small`},null,8,[`modelValue`])]),g(`div`,Ae,[g(`div`,je,[g(`span`,Me,[c(o(l(w)(`fxFloor.lineWidth`))+` `,1),g(`i`,null,o(L.value.toFixed(2)),1)]),r[19]||=g(`code`,{class:`row-field`},`uLineWidth`,-1)]),_(b,{modelValue:L.value,"onUpdate:modelValue":r[4]||=e=>L.value=e,min:.06,max:.6,step:.02,size:`small`},null,8,[`modelValue`])]),g(`div`,Ne,[g(`div`,Pe,[g(`span`,Fe,[c(o(l(w)(`fxFloor.honeyOpacity`))+` `,1),g(`i`,null,o(R.value.toFixed(2)),1)]),r[20]||=g(`code`,{class:`row-field`},`uOpacity`,-1)]),_(b,{modelValue:R.value,"onUpdate:modelValue":r[5]||=e=>R.value=e,min:0,max:1,step:.02,size:`small`},null,8,[`modelValue`])]),g(`div`,Ie,[g(`div`,Le,[g(`span`,Re,[c(o(l(w)(`fxFloor.bandWidth`))+` `,1),g(`i`,null,o(z.value.toFixed(1)),1)]),r[21]||=g(`code`,{class:`row-field`},`uBandWidth`,-1)]),_(b,{modelValue:z.value,"onUpdate:modelValue":r[6]||=e=>z.value=e,min:.5,max:12,step:.5,size:`small`},null,8,[`modelValue`])]),g(`div`,ze,[g(`div`,Be,[g(`span`,Ve,o(l(w)(`fxFloor.gridColor`)),1),r[22]||=g(`code`,{class:`row-field`},`uColor`,-1)]),_(x,{modelValue:V.value,"onUpdate:modelValue":r[7]||=e=>V.value=e,size:`small`,predefine:D},null,8,[`modelValue`])]),g(`div`,He,[g(`div`,Ue,[g(`span`,We,o(l(w)(`fxFloor.bandColor`)),1),r[23]||=g(`code`,{class:`row-field`},`uAccent`,-1)]),_(x,{modelValue:H.value,"onUpdate:modelValue":r[8]||=e=>H.value=e,size:`small`,predefine:D},null,8,[`modelValue`])])],512),[[y,j.value]])]),g(`div`,Ge,[g(`div`,Ke,[g(`button`,{type:`button`,class:a([`block-toggle`,{open:M.value}]),onClick:r[9]||=e=>M.value=!M.value},[g(`span`,null,o(l(w)(`fxFloor.bloomTitle`)),1),_(m,null,{default:e(()=>[_(s)]),_:1})],2),_(S,{modelValue:U.value,"onUpdate:modelValue":r[10]||=e=>U.value=e,size:`small`},null,8,[`modelValue`])]),f(g(`div`,qe,[g(`p`,{class:`block-hint`,innerHTML:l(w)(`fxFloor.bloomHint`)},null,8,Je),g(`div`,{class:a([`row`,{dim:!U.value}])},[g(`div`,Ye,[g(`span`,Xe,[c(o(l(w)(`fxFloor.strength`))+` `,1),g(`i`,null,o(W.value.toFixed(2)),1)]),r[24]||=g(`code`,{class:`row-field`},`bloom.strength`,-1)]),_(b,{modelValue:W.value,"onUpdate:modelValue":r[11]||=e=>W.value=e,min:0,max:2,step:.02,size:`small`,disabled:!U.value},null,8,[`modelValue`,`disabled`])],2),g(`div`,{class:a([`row`,{dim:!U.value}])},[g(`div`,Ze,[g(`span`,Qe,[c(o(l(w)(`fxFloor.radius`))+` `,1),g(`i`,null,o(G.value.toFixed(2)),1)]),r[25]||=g(`code`,{class:`row-field`},`bloom.radius`,-1)]),_(b,{modelValue:G.value,"onUpdate:modelValue":r[12]||=e=>G.value=e,min:0,max:1,step:.02,size:`small`,disabled:!U.value},null,8,[`modelValue`,`disabled`])],2),g(`div`,{class:a([`row`,{dim:!U.value}])},[g(`div`,$e,[g(`span`,et,[c(o(l(w)(`fxFloor.threshold`))+` `,1),g(`i`,null,o(K.value.toFixed(2)),1)]),r[26]||=g(`code`,{class:`row-field`},`bloom.threshold`,-1)]),_(b,{modelValue:K.value,"onUpdate:modelValue":r[13]||=e=>K.value=e,min:0,max:1,step:.02,size:`small`,disabled:!U.value},null,8,[`modelValue`,`disabled`])],2)],512),[[y,M.value]])])],512),[[y,O.value===`param`]]),f(g(`div`,tt,[g(`div`,nt,[g(`span`,null,o(l(w)(`fxFloor.codeHint`)),1),g(`button`,{type:`button`,class:`copy-btn`,onClick:r[14]||=e=>$(vt.value)},o(N.value===`code`?l(w)(`common.copied`):l(w)(`common.copy`)),1)]),g(`pre`,rt,o(vt.value),1)],512),[[y,O.value===`glsl`]]),f(g(`div`,it,[g(`div`,at,[g(`span`,null,o(l(w)(`fxFloor.promptHint`)),1),g(`button`,{type:`button`,class:`copy-btn`,onClick:r[15]||=e=>$(l(P))},o(N.value===`prompt`?l(w)(`common.copied`):l(w)(`common.copy`)),1)]),g(`pre`,ot,o(l(P)),1)],512),[[y,O.value===`prompt`]])]),g(`section`,st,[g(`div`,ct,[(n(!0),h(p,null,v(E.value,e=>(n(),h(`button`,{key:e.id,type:`button`,class:a([`mode-btn`,{active:k.value===e.id}]),onClick:t=>xt(e.id)},[g(`span`,ut,o(e.title),1),g(`span`,dt,o(e.en),1)],10,lt))),128))]),g(`p`,ft,o(mt.value.tip),1)])])}}},[[`__scopeId`,`data-v-b9783646`]]);export{w as default};