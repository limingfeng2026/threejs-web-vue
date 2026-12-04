import{B as e,F as t,Gt as n,H as r,Ht as i,I as a,Q as o,R as s,_ as ee,a as c,d as l,et as u,f as d,lt as f,m as p,t as m,tt as h,u as g,v as _,vt as v,y}from"./_plugin-vue_export-helper-DwdOwMIf.js";import{Hr as b,Wo as x,et as S,fa as te,gr as ne,po as re}from"./index-C9eyLvoG.js";import{n as ie,t as ae}from"./SceneView-CgIuYkkb.js";var C=`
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
`,w=`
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
`,oe=[{id:0,key:`hex`,title:`蜂窝扫光`,en:`Hex Sweep`,accent:8257496,tip:`六边形距离场画格边，光带按半径从中心推到边界，经过的线自动加宽提亮。`},{id:1,key:`radar`,title:`雷达波纹`,en:`Radar Rings`,accent:3127551,tip:`同心圆按 26 单位周期外扩，锯齿相位做出带尾巴的波峰，网格线同时压暗当底。`},{id:2,key:`scan`,title:`扫描光带`,en:`Scan Band`,accent:10479871,tip:`一条直带沿 X 轴往返推进，带内网格线被 HDR 提亮，像一道探照灯扫过地板。`}],se=`帮我写一个 three.js 的地面着色器（ShaderMaterial），一张透明平面躺在水平面上，用同一个片元着色器通过一个模式参数切换三种地面特效，整体是深色科技风的发光感。

三种模式的效果要求：

1) 蜂窝扫光：地面铺一层六边形网格线，线条要细、清晰，从近到远粗细均匀（不要远处糊成一片或直接消失）。网格上有一圈光带从中心向外扩散到边界，走到哪儿哪儿的线就被点亮加宽，颜色从网格线的冷蓝过渡到偏青的高光，扫完一圈歇一会儿再来。

2) 雷达波纹：以中心为圆心不断向外扩的同心光环，每一圈都要有明显的「头亮尾淡」的彗星感（前沿最亮，往后逐渐拖尾消散），底下同时压一层很淡的六边形网格当底纹，整体亮度克制，不要糊成一片白。

3) 扫描光带：一条竖直的光带沿地面从一侧平移到另一侧，反复扫，扫过的地方网格线被强光提亮，看起来像探照灯扫过地板。

几个硬要求：
- 光要靠加法叠加在黑底上发光，不要用半透明铺一层底色；网格线宽在屏幕上保持稳定，别被距离拉成一条糊线。
- 地面边缘要柔和淡出，不能露出平面的直角硬边；远处的亮度靠透明度衰减，不要靠混成雾色（那样加法混合下会整片刷亮）。
- 地面纹理要贴在世界坐标上，平面平移或旋转时图案不跟着跑。
- 下面这些要能在 uniforms 里实时调：动画速度、六边形大小、线宽、蜂窝网格线的透明度、扫光带宽、网格线颜色、光带高光颜色。`,ce={class:`fx-stage`},le={class:`doc-head`},ue=[`title`],de={class:`doc-body`},fe={class:`fx-debug`},pe={class:`tab-row`},me=[`onClick`],he={class:`tab-body`},ge={class:`param-block`},_e={class:`block-body`},ve={class:`row`},ye={class:`row-head`},be={class:`row-name`},xe={class:`row`},Se={class:`row-head`},Ce={class:`row-name`},we={class:`row`},Te={class:`row-head`},Ee={class:`row-name`},De={class:`row`},Oe={class:`row-head`},ke={class:`row-name`},Ae={class:`row`},je={class:`row-head`},Me={class:`row-name`},Ne={class:`row row-color`},Pe={class:`row row-color`},Fe={class:`param-block`},Ie={class:`block-title static`},Le={class:`block-body`},Re={class:`row-head`},ze={class:`row-name`},Be={class:`row-head`},Ve={class:`row-name`},He={class:`row-head`},Ue={class:`row-name`},We={class:`tab-body code-wrap`},Ge={class:`code-head`},Ke={class:`code-text`},qe={class:`tab-body code-wrap`},Je={class:`code-head`},Ye={class:`code-text`},Xe={class:`fx-controls`},Ze={class:`mode-row`},Qe=[`onClick`],$e={class:`mode-title`},et={class:`mode-en`},tt={class:`mode-tip`},T=m({__name:`index`,setup(m){let T=f(null),E=oe,nt=[{id:`param`,title:`参数`},{id:`glsl`,title:`着色器代码`},{id:`prompt`,title:`AI 提示词`}],D=[`#2fb8ff`,`#7dffd8`,`#9fe8ff`,`#b58cff`,`#ffd27d`],O=f(`param`),k=f(0),A=f(!1),j=f(!0),M=f(!0),N=f(``),P=se,F=f(1),I=f(3.6),L=f(.24),R=f(.8),z=f(8),B=f(90),V=f(`#2b6f9c`),H=f(`#7dffd8`),U=f(!0),W=f(.62),G=f(.55),K=f(.32),rt=g(()=>E.find(e=>e.id===k.value)||E[0]),q=null,J=null,Y=null,it=0,X=null,at=!1,Z=(e,t=2)=>Number(e).toFixed(t),ot=e=>String(e||``).replace(`#`,``).toUpperCase(),st=g(()=>{let e=J?J.uniforms:null,t=e?e.uMode.value:k.value,n=Z(B.value*2.6,0);return`// ============================================================
// 地板 Shader 三连 · 可直接运行的 three.js 代码
// 右侧面板调过的参数已经写进来了，复制到任意 three.js 项目即可用
// ============================================================
import * as THREE from 'three'

const vertexShader = /* glsl */ \`
${C.trim()}
\`

const fragmentShader = /* glsl */ \`
${w.trim()}
\`

/**
 * 生成地面材质
 * 模式：0 蜂窝扫光 / 1 雷达波纹 / 2 扫描光带
 */
export function createFloorMaterial() {
  const uniforms = {
    uTime: { value: 0 },
    uMode: { value: ${Z(t,1)} },
    uColor: { value: new THREE.Color(0x${ot(V.value)}) }, // 网格线色
    uAccent: { value: new THREE.Color(0x${ot(H.value)}) }, // 光带高光色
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
`});function Q(){J&&(J.uniforms.uScale.value=I.value,J.uniforms.uLineWidth.value=L.value,J.uniforms.uOpacity.value=R.value,J.uniforms.uBandWidth.value=z.value,J.uniforms.uMaxR.value=B.value,J.uniforms.uColor.value.set(V.value),J.uniforms.uAccent.value.set(H.value))}function ct(){let e=q?.bloomPass;e&&(e.enabled=U.value,e.strength=W.value,e.radius=G.value,e.threshold=K.value)}function lt(){if(!Y)return;let e=new b(B.value*2.6,B.value*2.6,1,1);e.rotateX(-Math.PI/2),Y.geometry.dispose(),Y.geometry=e}function ut(e){k.value=e;let t=E.find(t=>t.id===e)||E[0];J&&(J.uniforms.uMode.value=e),at||(H.value=`#${t.accent.toString(16).padStart(6,`0`)}`)}async function $(e){try{await navigator.clipboard.writeText(e),N.value=O.value===`glsl`?`code`:`prompt`,clearTimeout(X),X=setTimeout(()=>N.value=``,1600)}catch{N.value=``}}return o([I,L,R,z],Q),o(B,()=>{Q(),lt()}),o([V],Q),o([H],()=>{at=!0,Q()}),o([U,W,G,K],ct),t(()=>{q=new ae(T.value,{bgColor:263950,environment:!1,shadowMapEnabled:!1,floor:{enabled:!1},fog:{enabled:!1},control:{enabled:!0,enableDamping:!0,dampingFactor:.35,maxDistance:260,minDistance:24,maxPolarAngle:Math.PI/2-.12,panLimit:{enabled:!0,min:{x:-70,z:-70},max:{x:70,z:70}}},postProcessing:{enabled:!0,smaa:{enabled:!0},bloom:{enabled:U.value,strength:W.value,radius:G.value,threshold:K.value},vignette:{enabled:!0,offset:.9,darkness:.75}}});let e=q.scene;q.camera.position.set(0,72,96),q.controls.target.set(0,0,0);let t=new b(B.value*2.6,B.value*2.6,1,1);t.rotateX(-Math.PI/2),J=new te({transparent:!0,depthWrite:!1,fog:!0,blending:2,uniforms:{...ie.fog,uTime:{value:0},uMode:{value:0},uColor:{value:new S(V.value)},uAccent:{value:new S(E[0].accent)},uScale:{value:I.value},uLineWidth:{value:L.value},uOpacity:{value:R.value},uCenter:{value:new re(0,0)},uMaxR:{value:B.value},uBandWidth:{value:z.value}},vertexShader:C,fragmentShader:w}),Y=new ne(t,J),Y.name=`fx-floor`,Y.frustumCulled=!1,e.add(Y),ut(0),q.animateCallback=e=>{it+=e*F.value,J.uniforms.uTime.value=it},q.start()}),a(()=>{clearTimeout(X),q&&=(q.clear(),null),J=null,Y=null}),(t,a)=>{let o=r(`ArrowUpBold`),f=r(`ArrowDownBold`),m=r(`el-icon`),g=r(`el-slider`),b=r(`el-color-picker`),S=r(`el-switch`);return s(),p(`div`,ce,[l(`div`,{ref_key:`container`,ref:T,class:`fx-canvas`},null,512),l(`section`,{class:i([`fx-doc`,{collapsed:!A.value}])},[l(`div`,le,[a[16]||=l(`div`,{class:`doc-head-text`},[l(`div`,{class:`doc-eyebrow`},`SHADER & PARTICLES / 01`),l(`h1`,{class:`doc-title`},`地板 Shader 三连`)],-1),l(`button`,{type:`button`,class:`doc-toggle`,title:A.value?`收起说明`:`展开说明`,onClick:a[0]||=e=>A.value=!A.value},[y(m,null,{default:u(()=>[A.value?(s(),d(o,{key:0})):(s(),d(f,{key:1}))]),_:1})],8,ue)]),h(l(`div`,de,[...a[17]||=[ee(`<p class="doc-sub" data-v-0ab850dc> 一张透明平面 + 一个 ShaderMaterial，用距离场做出三种地面效果。切换模式只改 <code data-v-0ab850dc>uMode</code>， 网格、光带、配色都是 uniform。 </p><ul class="doc-points" data-v-0ab850dc><li data-v-0ab850dc><b data-v-0ab850dc>六边形距离场</b>：两次 <code data-v-0ab850dc>mod</code> 取最近格心，<code data-v-0ab850dc>hexDist</code> 贴格边画线，<code data-v-0ab850dc>fwidth</code> 让线宽在远近视野下都约 1 像素。</li><li data-v-0ab850dc><b data-v-0ab850dc>光带用半径算</b>：蜂窝扫光是&quot;环&quot;，扫描光带是&quot;直带&quot;，两者都靠 <code data-v-0ab850dc>smoothstep</code> 切一刀，再用 HDR 倍率提亮。</li><li data-v-0ab850dc><b data-v-0ab850dc>加法混合</b>：光是在暗底上叠加，不是盖半透明色；雾因此只压 alpha，否则远处会被雾色刷亮。</li><li data-v-0ab850dc><b data-v-0ab850dc>世界坐标</b>：距离场取 <code data-v-0ab850dc>position</code> 的世界 xz，平面挪动/旋转时纹理不会跟着跑。</li></ul>`,2)]],512),[[x,A.value]])],2),l(`section`,fe,[l(`div`,pe,[(s(),p(c,null,e(nt,e=>l(`button`,{key:e.id,type:`button`,class:i([`tab-btn`,{active:O.value===e.id}]),onClick:t=>O.value=e.id},n(e.title),11,me)),64))]),h(l(`div`,he,[l(`div`,ge,[l(`button`,{type:`button`,class:i([`block-title`,{open:j.value}]),onClick:a[1]||=e=>j.value=!j.value},[a[18]||=l(`span`,null,`着色器 uniform`,-1),y(m,null,{default:u(()=>[y(o)]),_:1})],2),h(l(`div`,_e,[l(`div`,ve,[l(`div`,ye,[l(`span`,be,[a[19]||=_(`速度 `,-1),l(`i`,null,`×`+n(F.value.toFixed(1)),1)]),a[20]||=l(`code`,{class:`row-field`},`speed`,-1)]),y(g,{modelValue:F.value,"onUpdate:modelValue":a[2]||=e=>F.value=e,min:.2,max:2,step:.1,size:`small`},null,8,[`modelValue`])]),l(`div`,xe,[l(`div`,Se,[l(`span`,Ce,[a[21]||=_(`六边形边长 `,-1),l(`i`,null,n(I.value.toFixed(1)),1)]),a[22]||=l(`code`,{class:`row-field`},`uScale`,-1)]),y(g,{modelValue:I.value,"onUpdate:modelValue":a[3]||=e=>I.value=e,min:2,max:8,step:.2,size:`small`},null,8,[`modelValue`])]),l(`div`,we,[l(`div`,Te,[l(`span`,Ee,[a[23]||=_(`线宽 `,-1),l(`i`,null,n(L.value.toFixed(2)),1)]),a[24]||=l(`code`,{class:`row-field`},`uLineWidth`,-1)]),y(g,{modelValue:L.value,"onUpdate:modelValue":a[4]||=e=>L.value=e,min:.06,max:.6,step:.02,size:`small`},null,8,[`modelValue`])]),l(`div`,De,[l(`div`,Oe,[l(`span`,ke,[a[25]||=_(`蜂窝透明度 `,-1),l(`i`,null,n(R.value.toFixed(2)),1)]),a[26]||=l(`code`,{class:`row-field`},`uOpacity`,-1)]),y(g,{modelValue:R.value,"onUpdate:modelValue":a[5]||=e=>R.value=e,min:0,max:1,step:.02,size:`small`},null,8,[`modelValue`])]),l(`div`,Ae,[l(`div`,je,[l(`span`,Me,[a[27]||=_(`扫光宽度 `,-1),l(`i`,null,n(z.value.toFixed(1)),1)]),a[28]||=l(`code`,{class:`row-field`},`uBandWidth`,-1)]),y(g,{modelValue:z.value,"onUpdate:modelValue":a[6]||=e=>z.value=e,min:.5,max:12,step:.5,size:`small`},null,8,[`modelValue`])]),l(`div`,Ne,[a[29]||=l(`div`,{class:`row-head`},[l(`span`,{class:`row-name`},`网格颜色`),l(`code`,{class:`row-field`},`uColor`)],-1),y(b,{modelValue:V.value,"onUpdate:modelValue":a[7]||=e=>V.value=e,size:`small`,predefine:D},null,8,[`modelValue`])]),l(`div`,Pe,[a[30]||=l(`div`,{class:`row-head`},[l(`span`,{class:`row-name`},`光带颜色`),l(`code`,{class:`row-field`},`uAccent`)],-1),y(b,{modelValue:H.value,"onUpdate:modelValue":a[8]||=e=>H.value=e,size:`small`,predefine:D},null,8,[`modelValue`])])],512),[[x,j.value]])]),l(`div`,Fe,[l(`div`,Ie,[l(`button`,{type:`button`,class:i([`block-toggle`,{open:M.value}]),onClick:a[9]||=e=>M.value=!M.value},[a[31]||=l(`span`,null,`后期 · 辉光通道`,-1),y(m,null,{default:u(()=>[y(o)]),_:1})],2),y(S,{modelValue:U.value,"onUpdate:modelValue":a[10]||=e=>U.value=e,size:`small`},null,8,[`modelValue`])]),h(l(`div`,Le,[a[38]||=l(`p`,{class:`block-hint`},[_(`关掉就等于把 `),l(`code`,null,`UnrealBloomPass.enabled`),_(` 置 false，场景直接走 SMAA + 暗角，不再叠辉光。`)],-1),l(`div`,{class:i([`row`,{dim:!U.value}])},[l(`div`,Re,[l(`span`,ze,[a[32]||=_(`强度 `,-1),l(`i`,null,n(W.value.toFixed(2)),1)]),a[33]||=l(`code`,{class:`row-field`},`bloom.strength`,-1)]),y(g,{modelValue:W.value,"onUpdate:modelValue":a[11]||=e=>W.value=e,min:0,max:2,step:.02,size:`small`,disabled:!U.value},null,8,[`modelValue`,`disabled`])],2),l(`div`,{class:i([`row`,{dim:!U.value}])},[l(`div`,Be,[l(`span`,Ve,[a[34]||=_(`半径 `,-1),l(`i`,null,n(G.value.toFixed(2)),1)]),a[35]||=l(`code`,{class:`row-field`},`bloom.radius`,-1)]),y(g,{modelValue:G.value,"onUpdate:modelValue":a[12]||=e=>G.value=e,min:0,max:1,step:.02,size:`small`,disabled:!U.value},null,8,[`modelValue`,`disabled`])],2),l(`div`,{class:i([`row`,{dim:!U.value}])},[l(`div`,He,[l(`span`,Ue,[a[36]||=_(`阈值 `,-1),l(`i`,null,n(K.value.toFixed(2)),1)]),a[37]||=l(`code`,{class:`row-field`},`bloom.threshold`,-1)]),y(g,{modelValue:K.value,"onUpdate:modelValue":a[13]||=e=>K.value=e,min:0,max:1,step:.02,size:`small`,disabled:!U.value},null,8,[`modelValue`,`disabled`])],2)],512),[[x,M.value]])])],512),[[x,O.value===`param`]]),h(l(`div`,We,[l(`div`,Ge,[a[39]||=l(`span`,null,`完整 JS 代码，复制到项目即可运行；数值随上面的滑杆同步`,-1),l(`button`,{type:`button`,class:`copy-btn`,onClick:a[14]||=e=>$(st.value)},n(N.value===`code`?`已复制`:`复制`),1)]),l(`pre`,Ke,n(st.value),1)],512),[[x,O.value===`glsl`]]),h(l(`div`,qe,[l(`div`,Je,[a[40]||=l(`span`,null,`只描述这段 shader 怎么写，可直接喂给 AI 复用`,-1),l(`button`,{type:`button`,class:`copy-btn`,onClick:a[15]||=e=>$(v(P))},n(N.value===`prompt`?`已复制`:`复制`),1)]),l(`pre`,Ye,n(v(P)),1)],512),[[x,O.value===`prompt`]])]),l(`section`,Xe,[l(`div`,Ze,[(s(!0),p(c,null,e(v(E),e=>(s(),p(`button`,{key:e.id,type:`button`,class:i([`mode-btn`,{active:k.value===e.id}]),onClick:t=>ut(e.id)},[l(`span`,$e,n(e.title),1),l(`span`,et,n(e.en),1)],10,Qe))),128))]),l(`p`,tt,n(rt.value.tip),1)])])}}},[[`__scopeId`,`data-v-0ab850dc`]]);export{T as default};