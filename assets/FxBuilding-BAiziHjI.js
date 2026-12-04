import{B as e,F as t,Gt as n,H as r,Ht as i,I as a,Q as o,R as s,_ as c,a as l,d as u,et as d,f,lt as p,m,t as h,tt as g,u as _,v,vt as ee,y}from"./_plugin-vue_export-helper-DwdOwMIf.js";import{H as b,Hr as te,Jt as ne,Wo as x,_r as re,et as S,fa as ie,gr as ae,po as oe}from"./index-C9eyLvoG.js";import{n as se,t as ce}from"./SceneView-CgIuYkkb.js";var le=`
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
`,ue=`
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
`,de=`用 three.js 的 ShaderMaterial 做一片科技感楼群的外立面，不要贴图，全部程序计算。

每栋楼按自身高度做底→顶渐变：底部深、顶部亮，楼顶再加一条细亮边；渐变曲线可调。楼群合并成一个 mesh 提交，每栋楼带高度属性，按自己的高度归一化。

进场先做一次"从无到有"的揭示，只播一次：从场景中心向外推进一个圆形波前，半径以内楼体显示、半径以外完全透明，过渡是柔边，波前边缘再叠一圈光，沿楼身越低越亮。推进结束就停在全显状态，不循环、不倒放。

揭示结束后接两条常驻动效。一是扫光：一条从中心向外扩散的亮带反复扫过楼群，带心是一道很窄、接近白热的高亮光线，外面带一圈淡光晕；只点亮迎光的那一侧立面，背光面压暗，光才有方向感，不要整片楼一起发白；带宽、速度、强度可调；二是上升流光：一条光带沿每栋楼自己的高度从地面爬到楼顶，到顶前收掉、从底部接续，看起来是连续的向上流动，别让整片楼整齐闪。

两者都叠加在楼体颜色之上，配合后期辉光产生光晕。波前宽度、揭示时长、扫光宽度与速度、上升速度与光带宽度都能调。`,fe={class:`fb-stage`},pe={class:`doc-head`},me=[`title`],he={class:`doc-body`},ge={class:`fb-debug`},_e={class:`tab-row`},ve=[`onClick`],ye={class:`tab-body`},be={class:`param-block`},xe={class:`block-body`},Se={class:`row`},Ce={class:`row-head`},we={class:`row-name`},Te={class:`row`},Ee={class:`row-head`},De={class:`row-name`},Oe={class:`row`},ke={class:`row-head`},Ae={class:`row-name`},je={class:`row row-color`},Me={class:`row row-color`},Ne={class:`param-block`},Pe={class:`block-title static`},Fe={class:`block-body`},Ie={class:`row`},Le={class:`row-head`},Re={class:`row-name`},ze={class:`row`},Be={class:`row-head`},Ve={class:`row-name`},He={class:`row`},Ue={class:`row-head`},We={class:`row-name`},Ge={class:`row row-color`},Ke={class:`param-block`},qe={class:`block-title static`},Je={class:`block-body`},Ye={class:`row-head`},Xe={class:`row-name`},Ze={class:`row-head`},Qe={class:`row-name`},$e={class:`row-head`},et={class:`row-name`},tt={class:`row-head`},nt={class:`row-name`},rt={class:`row-head`},it={class:`row-name`},at={class:`row-head`},ot={class:`row-name`},st={class:`param-block`},ct={class:`block-title static`},lt={class:`block-body`},ut={class:`row-head`},dt={class:`row-name`},ft={class:`row-head`},pt={class:`row-name`},mt={class:`row-head`},ht={class:`row-name`},gt={class:`tab-body code-wrap`},_t={class:`code-head`},vt={class:`code-text`},yt={class:`tab-body code-wrap`},bt={class:`code-head`},xt={class:`code-text`},St=145,Ct=h({__name:`index`,setup(h){let Ct=p(null),wt=[{id:`param`,title:`参数`},{id:`glsl`,title:`着色器代码`},{id:`prompt`,title:`AI 提示词`}],C=[`#2fb8ff`,`#7dffd8`,`#9fe8ff`,`#b58cff`,`#ffd27d`],w=p(`param`),T=p(!1),Tt=p(!0),Et=p(!0),Dt=p(!0),Ot=p(!0),E=p(``),kt=de,D=p(1.8),O=p(.25),k=p(1),A=p(`#06141f`),j=p(`#025f8f`),M=p(2.8),N=p(10),P=p(.8),F=p(`#7dffd8`),I=p(!0),L=p(.16),R=p(12),z=p(.85),B=p(`#9fe8ff`),V=p(.25),H=p(16),U=p(.9),W=p(`#7dffd8`),G=p(!0),K=p(.2),q=p(.45),J=p(.7),Y=(e,t=2)=>Number(e).toFixed(t),X=e=>String(e||``).replace(`#`,``).toUpperCase(),At=_(()=>`// ============================================================
// 楼体渐变 · 一次性波前 → 扫光 + 上升流光 · 可直接运行的 three.js 代码
// 右侧面板调过的参数已经写进来了，复制到任意 three.js 项目即可用
// ============================================================
import * as THREE from 'three'

const vertexShader = /* glsl */ \`
${le.trim()}
\`

const fragmentShader = /* glsl */ \`
${ue.trim()}
\`

/**
 * 生成楼群几何：横平竖直的街区，每栋楼是一个没有底面的盒子。
 * 合并成一个 BufferGeometry，额外写 aBuildH（自身高度）和 aTint（明暗随机）。
 */
export function createCityGeometry(seed = 20261203) {
  let s = seed >>> 0
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  const positions = []
  const heights = []
  const tints = []
  const normals = []
  const quad = (a, b, c, d, h, tint, n) => {
    positions.push(...a, ...b, ...c, ...a, ...c, ...d)
    for (let k = 0; k < 6; k++) {
      heights.push(h)
      tints.push(tint)
      normals.push(...n)
    }
  }

  const GRID = 11      // 11 × 11 个街区
  const SPACING = 16   // 街区中心间距
  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      if (rand() < 0.12) continue // 留几块空地当广场
      const cx = (i - (GRID - 1) / 2) * SPACING
      const cz = (j - (GRID - 1) / 2) * SPACING
      const w = SPACING * (0.55 + rand() * 0.16)
      const d = SPACING * (0.55 + rand() * 0.16)
      const core = Math.max(0, 1 - Math.hypot(cx, cz) / 78)
      let h = 8 + rand() * 20 + core * core * 46
      if (rand() > 0.93) h *= 1.55 // 偶尔冒几栋塔楼
      const tint = rand()
      const x0 = cx - w / 2, x1 = cx + w / 2
      const z0 = cz - d / 2, z1 = cz + d / 2
      // 顶面
      quad([x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1], h, tint, [0, 1, 0])
      // 四个侧面（不封底）
      quad([x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1], h, tint, [0, 0, 1])
      quad([x1, 0, z0], [x0, 0, z0], [x0, h, z0], [x1, h, z0], h, tint, [0, 0, -1])
      quad([x1, 0, z1], [x1, 0, z0], [x1, h, z0], [x1, h, z1], h, tint, [1, 0, 0])
      quad([x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0], h, tint, [-1, 0, 0])
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('aBuildH', new THREE.Float32BufferAttribute(heights, 1))
  geo.setAttribute('aTint', new THREE.Float32BufferAttribute(tints, 1))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  return geo
}

export function createBuildingMaterial() {
  const uniforms = {
    uBottom: { value: new THREE.Color(0x${X(A.value)}) },
    uTop: { value: new THREE.Color(0x${X(j.value)}) },
    uWaveColor: { value: new THREE.Color(0x${X(F.value)}) },
    uSweepColor: { value: new THREE.Color(0x${X(B.value)}) },
    uRiseColor: { value: new THREE.Color(0x${X(W.value)}) },
    uGradPow: { value: ${Y(D.value,2)} },
    uTopEdge: { value: ${Y(O.value,2)} },
    uWaveOn: { value: 1 },
    uReveal: { value: 0 },
    uWaveMax: { value: ${St} },
    uWaveB: { value: ${Y(N.value,0)} },
    uWaveGlow: { value: ${Y(P.value,2)} },
    uWaveC: { value: new THREE.Vector2(0, 0) },
    uSweepOn: { value: 0 },
    uSweepR: { value: 0 },
    uSweepW: { value: ${Y(R.value,0)} },
    uSweepInt: { value: ${Y(z.value,2)} },
    uRiseOn: { value: 0 },
    uRiseT: { value: 0 },
    uRiseWidth: { value: ${Y(H.value,0)} },
    uRiseInt: { value: ${Y(U.value,2)} },
  }

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: true,
    fog: true,
  })

  // 进场：只播一次揭示，播完自动接常驻动效
  let reveal = 0
  let sweep = 0
  let rise = 0
  let done = false
  const DURATION = ${Y(M.value,1)}

  material.userData.tick = (dt) => {
    if (!done) {
      reveal = Math.max(0, Math.min(1, reveal + dt / DURATION))
      uniforms.uReveal.value = reveal
      if (reveal >= 1) {
        done = true
        uniforms.uWaveOn.value = 0
        uniforms.uSweepOn.value = 1
        uniforms.uRiseOn.value = 1
      }
      return
    }
    // 扫光：半径从 0 推到 uWaveMax 后重来
    sweep = (sweep + dt * ${Y(L.value,2)}) % 1
    uniforms.uSweepR.value = sweep * ${St}
    // 上升流光：相位 0→1 循环
    rise = (rise + dt * ${Y(V.value,2)}) % 1
    uniforms.uRiseT.value = rise
  }

  // 想再看一次揭楼就调它
  material.userData.replay = () => {
    reveal = 0
    sweep = 0
    rise = 0
    done = false
    uniforms.uReveal.value = 0
    uniforms.uWaveOn.value = 1
    uniforms.uSweepOn.value = 0
    uniforms.uRiseOn.value = 0
  }
  return material
}

// ---------------- 用法 ----------------
const material = createBuildingMaterial()
const city = new THREE.Mesh(createCityGeometry(), material)
city.scale.y = ${Y(k.value,2)} // 楼高倍率（渐变按自身高度算，不受影响）
scene.add(city)

// 渲染循环里（delta 用 THREE.Clock 取）
// material.userData.tick(delta)

// 地面随便给一块深色平面垫底，效果全靠楼体 shader：
// const ground = new THREE.Mesh(new THREE.PlaneGeometry(460, 460).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x060a12 }))

// ---------------- 后期辉光（SceneView 的 postProcessing） ----------------
// bloom: { enabled: ${G.value}, strength: ${Y(K.value,2)}, radius: ${Y(q.value,2)}, threshold: ${Y(J.value,2)} }
`);function jt(e=20261203){let t=e>>>0,n=()=>{t=t+1831565813>>>0;let e=t;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296},r=[],i=[],a=[],o=[],s=(e,t,n,s,c,l,u)=>{r.push(...e,...t,...n,...e,...n,...s);for(let e=0;e<6;e++)i.push(c),a.push(l),o.push(...u)};for(let e=0;e<11;e++)for(let t=0;t<11;t++){if(n()<.12)continue;let r=(e-5)*16,i=(t-5)*16,a=16*(.55+n()*.16),o=16*(.55+n()*.16),c=Math.max(0,1-Math.hypot(r,i)/78),l=8+n()*20+c*c*46;n()>.93&&(l*=1.55);let u=n(),d=r-a/2,f=r+a/2,p=i-o/2,m=i+o/2;s([d,l,p],[f,l,p],[f,l,m],[d,l,m],l,u,[0,1,0]),s([d,0,m],[f,0,m],[f,l,m],[d,l,m],l,u,[0,0,1]),s([f,0,p],[d,0,p],[d,l,p],[f,l,p],l,u,[0,0,-1]),s([f,0,m],[f,0,p],[f,l,p],[f,l,m],l,u,[1,0,0]),s([d,0,p],[d,0,m],[d,l,m],[d,l,p],l,u,[-1,0,0])}let c=new b;return c.setAttribute(`position`,new ne(r,3)),c.setAttribute(`aBuildH`,new ne(i,1)),c.setAttribute(`aTint`,new ne(a,1)),c.setAttribute(`normal`,new ne(o,3)),c}let Z=null,Q=null,$=null,Mt=null,Nt=p(0),Pt=p(!1),Ft=0,It=0;function Lt(){if(!Q)return;let e=Q.uniforms;e.uGradPow.value=D.value,e.uTopEdge.value=O.value,e.uWaveB.value=N.value,e.uWaveGlow.value=P.value,e.uSweepW.value=R.value,e.uSweepInt.value=z.value,e.uRiseWidth.value=H.value,e.uRiseInt.value=U.value,e.uBottom.value.set(A.value),e.uTop.value.set(j.value),e.uWaveColor.value.set(F.value),e.uSweepColor.value.set(B.value),e.uRiseColor.value.set(W.value),$&&($.scale.y=k.value),Pt.value&&(e.uSweepOn.value=+!!I.value,e.uRiseOn.value=+!!I.value)}function Rt(){let e=Z?.bloomPass;e&&(e.enabled=G.value,e.strength=K.value,e.radius=q.value,e.threshold=J.value)}function zt(){if(Nt.value=0,Pt.value=!1,Ft=0,It=0,!Q)return;let e=Q.uniforms;e.uReveal.value=0,e.uWaveOn.value=1,e.uSweepOn.value=0,e.uRiseOn.value=0,e.uSweepR.value=0,e.uRiseT.value=0}async function Bt(e){try{await navigator.clipboard.writeText(e),E.value=w.value===`glsl`?`code`:`prompt`,clearTimeout(Mt),Mt=setTimeout(()=>E.value=``,1600)}catch{E.value=``}}return o([D,O,N,P,R,z,H,U],Lt),o(k,Lt),o([A,j,F,B,W],Lt),o(I,Lt),o([G,K,q,J],Rt),t(()=>{Z=new ce(Ct.value,{bgColor:263950,environment:!1,shadowMapEnabled:!1,floor:{enabled:!1},fog:{enabled:!1},control:{enabled:!0,enableDamping:!0,dampingFactor:.12,maxDistance:260,minDistance:26,maxPolarAngle:Math.PI/2-.12,panLimit:{enabled:!0,min:{x:-60,z:-60},max:{x:60,z:60}}},postProcessing:{enabled:!0,smaa:{enabled:!0},bloom:{enabled:G.value,strength:K.value,radius:q.value,threshold:J.value},vignette:{enabled:!0,offset:.9,darkness:.75}}});let e=Z.scene;Z.camera.position.set(96,74,132),Z.controls.target.set(0,8,0);let t=new ae(new te(460,460),new re({color:395794}));t.rotation.x=-Math.PI/2,t.position.y=-.05,e.add(t),Q=new ie({transparent:!0,side:2,depthWrite:!0,fog:!0,uniforms:{...se.fog,uBottom:{value:new S(A.value)},uTop:{value:new S(j.value)},uWaveColor:{value:new S(F.value)},uSweepColor:{value:new S(B.value)},uRiseColor:{value:new S(W.value)},uGradPow:{value:D.value},uTopEdge:{value:O.value},uWaveOn:{value:1},uReveal:{value:0},uWaveMax:{value:St},uWaveB:{value:N.value},uWaveGlow:{value:P.value},uWaveC:{value:new oe(0,0)},uSweepOn:{value:0},uSweepR:{value:0},uSweepW:{value:R.value},uSweepInt:{value:z.value},uRiseOn:{value:0},uRiseT:{value:0},uRiseWidth:{value:H.value},uRiseInt:{value:U.value}},vertexShader:le,fragmentShader:ue}),$=new ae(jt(),Q),$.name=`fx-city`,$.scale.y=k.value,e.add($),zt(),Z.animateCallback=e=>{if(!Q)return;let t=Q.uniforms;Pt.value?I.value&&(Ft=(Ft+e*L.value)%1,t.uSweepR.value=Ft*St,It=(It+e*V.value)%1,t.uRiseT.value=It):(Nt.value=Math.max(0,Math.min(1,Nt.value+e/Math.max(M.value,.2))),t.uReveal.value=Nt.value,Nt.value>=1&&(Pt.value=!0,t.uWaveOn.value=0,t.uSweepOn.value=+!!I.value,t.uRiseOn.value=+!!I.value))},Z.start()}),a(()=>{clearTimeout(Mt),Z&&=(Z.clear(),null),Q=null,$=null}),(t,a)=>{let o=r(`ArrowUpBold`),p=r(`ArrowDownBold`),h=r(`el-icon`),_=r(`el-slider`),b=r(`el-color-picker`),te=r(`el-switch`);return s(),m(`div`,fe,[u(`div`,{ref_key:`container`,ref:Ct,class:`fb-canvas`},null,512),u(`section`,{class:i([`fb-doc`,{collapsed:!T.value}])},[u(`div`,pe,[a[29]||=u(`div`,{class:`doc-head-text`},[u(`div`,{class:`doc-eyebrow`},`SHADER & PARTICLES / 02`),u(`h1`,{class:`doc-title`},`楼体渐变 · 波前揭楼`)],-1),u(`button`,{type:`button`,class:`doc-toggle`,title:T.value?`收起说明`:`展开说明`,onClick:a[0]||=e=>T.value=!T.value},[y(h,null,{default:d(()=>[T.value?(s(),f(o,{key:0})):(s(),f(p,{key:1}))]),_:1})],8,me)]),g(u(`div`,he,[...a[30]||=[c(`<p class="doc-sub" data-v-3a3642e9> 一整片楼群合并成一个 mesh，只挂一个 ShaderMaterial。进场先做一次&quot;从无到有&quot;的揭楼， 播完接上常驻的扫光与上升流光，不再循环倒放。 </p><ul class="doc-points" data-v-3a3642e9><li data-v-3a3642e9><b data-v-3a3642e9>自身高度归一化</b>：顶点着色器用 <code data-v-3a3642e9>aBuildH</code> 把 <code data-v-3a3642e9>position.y</code> 压到 0~1，矮楼高楼渐变比例一致。</li><li data-v-3a3642e9><b data-v-3a3642e9>一次性揭示</b>：<code data-v-3a3642e9>uReveal</code> 只从 0 走到 1，半径外 alpha 归零；到 1 后置 <code data-v-3a3642e9>uWaveOn = 0</code>，停在全显状态。</li><li data-v-3a3642e9><b data-v-3a3642e9>扫光 + 上升</b>：扫光是世界 XZ 半径上的亮带，用世界法线只点亮迎光面团；上升是每栋楼自身高度上的高斯光带。</li><li data-v-3a3642e9><b data-v-3a3642e9>单 draw call</b>：楼体几何在 CPU 侧合并，每栋楼只多写几个 attribute，几千栋也不掉帧。</li></ul>`,2)]],512),[[x,T.value]])],2),u(`section`,ge,[u(`div`,_e,[(s(),m(l,null,e(wt,e=>u(`button`,{key:e.id,type:`button`,class:i([`tab-btn`,{active:w.value===e.id}]),onClick:t=>w.value=e.id},n(e.title),11,ve)),64))]),g(u(`div`,ye,[u(`div`,be,[u(`button`,{type:`button`,class:i([`block-title`,{open:Tt.value}]),onClick:a[1]||=e=>Tt.value=!Tt.value},[a[31]||=u(`span`,null,`渐变与形体`,-1),y(h,null,{default:d(()=>[y(o)]),_:1})],2),g(u(`div`,xe,[u(`div`,Se,[u(`div`,Ce,[u(`span`,we,[a[32]||=v(`渐变曲线 `,-1),u(`i`,null,n(D.value.toFixed(2)),1)]),a[33]||=u(`code`,{class:`row-field`},`uGradPow`,-1)]),y(_,{modelValue:D.value,"onUpdate:modelValue":a[2]||=e=>D.value=e,min:.6,max:3,step:.05,size:`small`},null,8,[`modelValue`])]),u(`div`,Te,[u(`div`,Ee,[u(`span`,De,[a[34]||=v(`楼顶亮边 `,-1),u(`i`,null,n(O.value.toFixed(2)),1)]),a[35]||=u(`code`,{class:`row-field`},`uTopEdge`,-1)]),y(_,{modelValue:O.value,"onUpdate:modelValue":a[3]||=e=>O.value=e,min:0,max:1,step:.02,size:`small`},null,8,[`modelValue`])]),u(`div`,Oe,[u(`div`,ke,[u(`span`,Ae,[a[36]||=v(`楼高倍率 `,-1),u(`i`,null,n(k.value.toFixed(2)),1)]),a[37]||=u(`code`,{class:`row-field`},`mesh.scale.y`,-1)]),y(_,{modelValue:k.value,"onUpdate:modelValue":a[4]||=e=>k.value=e,min:.5,max:1.6,step:.05,size:`small`},null,8,[`modelValue`])]),u(`div`,je,[a[38]||=u(`div`,{class:`row-head`},[u(`span`,{class:`row-name`},`楼底颜色`),u(`code`,{class:`row-field`},`uBottom`)],-1),y(b,{modelValue:A.value,"onUpdate:modelValue":a[5]||=e=>A.value=e,size:`small`,predefine:C},null,8,[`modelValue`])]),u(`div`,Me,[a[39]||=u(`div`,{class:`row-head`},[u(`span`,{class:`row-name`},`楼顶颜色`),u(`code`,{class:`row-field`},`uTop`)],-1),y(b,{modelValue:j.value,"onUpdate:modelValue":a[6]||=e=>j.value=e,size:`small`,predefine:C},null,8,[`modelValue`])])],512),[[x,Tt.value]])]),u(`div`,Ne,[u(`div`,Pe,[u(`button`,{type:`button`,class:i([`block-toggle`,{open:Et.value}]),onClick:a[7]||=e=>Et.value=!Et.value},[a[40]||=u(`span`,null,`波前揭示（只播一次）`,-1),y(h,null,{default:d(()=>[y(o)]),_:1})],2),u(`button`,{type:`button`,class:`mini-btn`,onClick:zt},`重播`)]),g(u(`div`,Fe,[a[48]||=u(`p`,{class:`block-hint`},`进场自动播一次；点「重播」再看一遍。播完不会自己再来。`,-1),u(`div`,Ie,[u(`div`,Le,[u(`span`,Re,[a[41]||=v(`揭示时长 `,-1),u(`i`,null,n(M.value.toFixed(1))+`s`,1)]),a[42]||=u(`code`,{class:`row-field`},`uReveal`,-1)]),y(_,{modelValue:M.value,"onUpdate:modelValue":a[8]||=e=>M.value=e,min:1,max:6,step:.1,size:`small`},null,8,[`modelValue`])]),u(`div`,ze,[u(`div`,Be,[u(`span`,Ve,[a[43]||=v(`波前柔边 `,-1),u(`i`,null,n(N.value.toFixed(0)),1)]),a[44]||=u(`code`,{class:`row-field`},`uWaveB`,-1)]),y(_,{modelValue:N.value,"onUpdate:modelValue":a[9]||=e=>N.value=e,min:2,max:30,step:1,size:`small`},null,8,[`modelValue`])]),u(`div`,He,[u(`div`,Ue,[u(`span`,We,[a[45]||=v(`波前光环 `,-1),u(`i`,null,n(P.value.toFixed(2)),1)]),a[46]||=u(`code`,{class:`row-field`},`uWaveGlow`,-1)]),y(_,{modelValue:P.value,"onUpdate:modelValue":a[10]||=e=>P.value=e,min:0,max:2,step:.05,size:`small`},null,8,[`modelValue`])]),u(`div`,Ge,[a[47]||=u(`div`,{class:`row-head`},[u(`span`,{class:`row-name`},`波前光色`),u(`code`,{class:`row-field`},`uWaveColor`)],-1),y(b,{modelValue:F.value,"onUpdate:modelValue":a[11]||=e=>F.value=e,size:`small`,predefine:C},null,8,[`modelValue`])])],512),[[x,Et.value]])]),u(`div`,Ke,[u(`div`,qe,[u(`button`,{type:`button`,class:i([`block-toggle`,{open:Dt.value}]),onClick:a[12]||=e=>Dt.value=!Dt.value},[a[49]||=u(`span`,null,`扫光 + 上升流光`,-1),y(h,null,{default:d(()=>[y(o)]),_:1})],2),y(te,{modelValue:I.value,"onUpdate:modelValue":a[13]||=e=>I.value=e,size:`small`},null,8,[`modelValue`])]),g(u(`div`,Je,[u(`div`,{class:i([`row`,{dim:!I.value}])},[u(`div`,Ye,[u(`span`,Xe,[a[50]||=v(`扫光速度 `,-1),u(`i`,null,n(L.value.toFixed(2)),1)]),a[51]||=u(`code`,{class:`row-field`},`tick · sweep`,-1)]),y(_,{modelValue:L.value,"onUpdate:modelValue":a[14]||=e=>L.value=e,min:.02,max:.4,step:.01,size:`small`,disabled:!I.value},null,8,[`modelValue`,`disabled`])],2),u(`div`,{class:i([`row`,{dim:!I.value}])},[u(`div`,Ze,[u(`span`,Qe,[a[52]||=v(`扫光宽度 `,-1),u(`i`,null,n(R.value.toFixed(0)),1)]),a[53]||=u(`code`,{class:`row-field`},`uSweepW`,-1)]),y(_,{modelValue:R.value,"onUpdate:modelValue":a[15]||=e=>R.value=e,min:2,max:30,step:1,size:`small`,disabled:!I.value},null,8,[`modelValue`,`disabled`])],2),u(`div`,{class:i([`row`,{dim:!I.value}])},[u(`div`,$e,[u(`span`,et,[a[54]||=v(`扫光强度 `,-1),u(`i`,null,n(z.value.toFixed(2)),1)]),a[55]||=u(`code`,{class:`row-field`},`uSweepInt`,-1)]),y(_,{modelValue:z.value,"onUpdate:modelValue":a[16]||=e=>z.value=e,min:0,max:2,step:.05,size:`small`,disabled:!I.value},null,8,[`modelValue`,`disabled`])],2),u(`div`,{class:i([`row row-color`,{dim:!I.value}])},[a[56]||=u(`div`,{class:`row-head`},[u(`span`,{class:`row-name`},`扫光颜色`),u(`code`,{class:`row-field`},`uSweepColor`)],-1),y(b,{modelValue:B.value,"onUpdate:modelValue":a[17]||=e=>B.value=e,size:`small`,predefine:C},null,8,[`modelValue`])],2),u(`div`,{class:i([`row`,{dim:!I.value}])},[u(`div`,tt,[u(`span`,nt,[a[57]||=v(`上升速度 `,-1),u(`i`,null,n(V.value.toFixed(2)),1)]),a[58]||=u(`code`,{class:`row-field`},`tick · rise`,-1)]),y(_,{modelValue:V.value,"onUpdate:modelValue":a[18]||=e=>V.value=e,min:.05,max:1,step:.01,size:`small`,disabled:!I.value},null,8,[`modelValue`,`disabled`])],2),u(`div`,{class:i([`row`,{dim:!I.value}])},[u(`div`,rt,[u(`span`,it,[a[59]||=v(`光带宽度 `,-1),u(`i`,null,n(H.value.toFixed(0)),1)]),a[60]||=u(`code`,{class:`row-field`},`uRiseWidth`,-1)]),y(_,{modelValue:H.value,"onUpdate:modelValue":a[19]||=e=>H.value=e,min:5,max:40,step:1,size:`small`,disabled:!I.value},null,8,[`modelValue`,`disabled`])],2),u(`div`,{class:i([`row`,{dim:!I.value}])},[u(`div`,at,[u(`span`,ot,[a[61]||=v(`流光强度 `,-1),u(`i`,null,n(U.value.toFixed(2)),1)]),a[62]||=u(`code`,{class:`row-field`},`uRiseInt`,-1)]),y(_,{modelValue:U.value,"onUpdate:modelValue":a[20]||=e=>U.value=e,min:0,max:2,step:.05,size:`small`,disabled:!I.value},null,8,[`modelValue`,`disabled`])],2),u(`div`,{class:i([`row row-color`,{dim:!I.value}])},[a[63]||=u(`div`,{class:`row-head`},[u(`span`,{class:`row-name`},`流光颜色`),u(`code`,{class:`row-field`},`uRiseColor`)],-1),y(b,{modelValue:W.value,"onUpdate:modelValue":a[21]||=e=>W.value=e,size:`small`,predefine:C},null,8,[`modelValue`])],2)],512),[[x,Dt.value]])]),u(`div`,st,[u(`div`,ct,[u(`button`,{type:`button`,class:i([`block-toggle`,{open:Ot.value}]),onClick:a[22]||=e=>Ot.value=!Ot.value},[a[64]||=u(`span`,null,`后期 · 辉光通道`,-1),y(h,null,{default:d(()=>[y(o)]),_:1})],2),y(te,{modelValue:G.value,"onUpdate:modelValue":a[23]||=e=>G.value=e,size:`small`},null,8,[`modelValue`])]),g(u(`div`,lt,[a[71]||=u(`p`,{class:`block-hint`},[v(`关掉就是 `),u(`code`,null,`UnrealBloomPass.enabled = false`),v(`，波前与流光的亮边会明显变硬。`)],-1),u(`div`,{class:i([`row`,{dim:!G.value}])},[u(`div`,ut,[u(`span`,dt,[a[65]||=v(`强度 `,-1),u(`i`,null,n(K.value.toFixed(2)),1)]),a[66]||=u(`code`,{class:`row-field`},`bloom.strength`,-1)]),y(_,{modelValue:K.value,"onUpdate:modelValue":a[24]||=e=>K.value=e,min:0,max:2,step:.02,size:`small`,disabled:!G.value},null,8,[`modelValue`,`disabled`])],2),u(`div`,{class:i([`row`,{dim:!G.value}])},[u(`div`,ft,[u(`span`,pt,[a[67]||=v(`半径 `,-1),u(`i`,null,n(q.value.toFixed(2)),1)]),a[68]||=u(`code`,{class:`row-field`},`bloom.radius`,-1)]),y(_,{modelValue:q.value,"onUpdate:modelValue":a[25]||=e=>q.value=e,min:0,max:1,step:.02,size:`small`,disabled:!G.value},null,8,[`modelValue`,`disabled`])],2),u(`div`,{class:i([`row`,{dim:!G.value}])},[u(`div`,mt,[u(`span`,ht,[a[69]||=v(`阈值 `,-1),u(`i`,null,n(J.value.toFixed(2)),1)]),a[70]||=u(`code`,{class:`row-field`},`bloom.threshold`,-1)]),y(_,{modelValue:J.value,"onUpdate:modelValue":a[26]||=e=>J.value=e,min:0,max:1,step:.02,size:`small`,disabled:!G.value},null,8,[`modelValue`,`disabled`])],2)],512),[[x,Ot.value]])])],512),[[x,w.value===`param`]]),g(u(`div`,gt,[u(`div`,_t,[a[72]||=u(`span`,null,`完整 JS 代码，复制到项目即可运行；数值随上面的滑杆同步`,-1),u(`button`,{type:`button`,class:`copy-btn`,onClick:a[27]||=e=>Bt(At.value)},n(E.value===`code`?`已复制`:`复制`),1)]),u(`pre`,vt,n(At.value),1)],512),[[x,w.value===`glsl`]]),g(u(`div`,yt,[u(`div`,bt,[a[73]||=u(`span`,null,`只描述这段 shader 怎么写，可直接喂给 AI 复用`,-1),u(`button`,{type:`button`,class:`copy-btn`,onClick:a[28]||=e=>Bt(ee(kt))},n(E.value===`prompt`?`已复制`:`复制`),1)]),u(`pre`,xt,n(ee(kt)),1)],512),[[x,w.value===`prompt`]])])])}}},[[`__scopeId`,`data-v-3a3642e9`]]);export{Ct as default};