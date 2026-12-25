import{$ as e,F as t,L as n,P as r,V as i,Vt as a,Wt as o,Z as s,_ as c,_t as l,ct as u,d,et as f,i as p,l as m,p as ee,u as h,v as g,z as te}from"./runtime-core.esm-bundler-5KQ_P9PR.js";import{c as _}from"./runtime-dom.esm-bundler-DHWWjtW6.js";import{G as v,Gr as y,Zt as b,br as ne,go as re,ha as ie,p as ae,rt as oe,u as se,yr as ce}from"./index-nWU7jQeM.js";import{c as le,t as ue}from"./SceneView-BmACYgHM.js";var de=`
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
`,fe=`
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
`,pe=`用 three.js 的 ShaderMaterial 做一片科技感楼群的外立面，不要贴图，全部程序计算。

每栋楼按自身高度做底→顶渐变：底部深、顶部亮，楼顶再加一条细亮边；渐变曲线可调。楼群合并成一个 mesh 提交，每栋楼带高度属性，按自己的高度归一化。

进场先做一次"从无到有"的揭示，只播一次：从场景中心向外推进一个圆形波前，半径以内楼体显示、半径以外完全透明，过渡是柔边，波前边缘再叠一圈光，沿楼身越低越亮。推进结束就停在全显状态，不循环、不倒放。

揭示结束后接两条常驻动效。一是扫光：一条从中心向外扩散的亮带反复扫过楼群，带心是一道很窄、接近白热的高亮光线，外面带一圈淡光晕；只点亮迎光的那一侧立面，背光面压暗，光才有方向感，不要整片楼一起发白；带宽、速度、强度可调；二是上升流光：一条光带沿每栋楼自己的高度从地面爬到楼顶，到顶前收掉、从底部接续，看起来是连续的向上流动，别让整片楼整齐闪。

两者都叠加在楼体颜色之上，配合后期辉光产生光晕。波前宽度、揭示时长、扫光宽度与速度、上升速度与光带宽度都能调。`,me={class:`fb-stage`},he={class:`doc-head`},ge={class:`doc-head-text`},_e={class:`doc-title`},ve=[`title`],ye={class:`doc-body`},be=[`innerHTML`],xe={class:`doc-points`},Se=[`innerHTML`],Ce={class:`fb-debug`},we={class:`tab-row`},Te=[`onClick`],Ee={class:`tab-body`},De={class:`param-block`},Oe={class:`block-body`},ke={class:`row`},Ae={class:`row-head`},je={class:`row-name`},Me={class:`row`},Ne={class:`row-head`},Pe={class:`row-name`},Fe={class:`row`},Ie={class:`row-head`},Le={class:`row-name`},Re={class:`row row-color`},ze={class:`row-head`},Be={class:`row-name`},Ve={class:`row row-color`},He={class:`row-head`},Ue={class:`row-name`},We={class:`param-block`},Ge={class:`block-title static`},Ke={class:`block-body`},qe={class:`block-hint`},Je={class:`row`},Ye={class:`row-head`},Xe={class:`row-name`},Ze={class:`row`},Qe={class:`row-head`},$e={class:`row-name`},et={class:`row`},tt={class:`row-head`},nt={class:`row-name`},rt={class:`row row-color`},it={class:`row-head`},at={class:`row-name`},ot={class:`param-block`},st={class:`block-title static`},ct={class:`block-body`},lt={class:`row-head`},ut={class:`row-name`},dt={class:`row-head`},ft={class:`row-name`},pt={class:`row-head`},mt={class:`row-name`},ht={class:`row-head`},gt={class:`row-name`},_t={class:`row-head`},vt={class:`row-name`},yt={class:`row-head`},bt={class:`row-name`},xt={class:`row-head`},St={class:`row-name`},Ct={class:`row-head`},wt={class:`row-name`},Tt={class:`param-block`},Et={class:`block-title static`},Dt={class:`block-body`},Ot=[`innerHTML`],kt={class:`row-head`},At={class:`row-name`},jt={class:`row-head`},Mt={class:`row-name`},Nt={class:`row-head`},Pt={class:`row-name`},Ft={class:`tab-body code-wrap`},It={class:`code-head`},Lt={class:`code-text`},Rt={class:`tab-body code-wrap`},zt={class:`code-head`},Bt={class:`code-text`},Vt=145,x=se({__name:`index`,setup(se){let{t:x}=ae(),Ht=u(null),Ut=m(()=>[{id:`param`,title:x(`fxBuilding.tabs.param`)},{id:`glsl`,title:x(`fxBuilding.tabs.glsl`)},{id:`prompt`,title:x(`fxBuilding.tabs.prompt`)}]),S=[`#2fb8ff`,`#7dffd8`,`#9fe8ff`,`#b58cff`,`#ffd27d`],C=u(`param`),w=u(!1),Wt=u(!0),Gt=u(!0),Kt=u(!0),qt=u(!0),T=u(``),Jt=pe,E=u(1.8),D=u(.25),O=u(1),k=u(`#06141f`),A=u(`#025f8f`),j=u(2.8),M=u(10),N=u(.8),P=u(`#7dffd8`),F=u(!0),I=u(.16),L=u(12),R=u(.85),z=u(`#9fe8ff`),B=u(.25),V=u(16),H=u(.9),U=u(`#7dffd8`),W=u(!0),G=u(.2),K=u(.45),q=u(.7),J=(e,t=2)=>Number(e).toFixed(t),Y=e=>String(e||``).replace(`#`,``).toUpperCase(),Yt=m(()=>`// ============================================================
// 楼体渐变 · 一次性波前 → 扫光 + 上升流光 · 可直接运行的 three.js 代码
// 右侧面板调过的参数已经写进来了，复制到任意 three.js 项目即可用
// ============================================================
import * as THREE from 'three'

const vertexShader = /* glsl */ \`
${de.trim()}
\`

const fragmentShader = /* glsl */ \`
${fe.trim()}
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
    uBottom: { value: new THREE.Color(0x${Y(k.value)}) },
    uTop: { value: new THREE.Color(0x${Y(A.value)}) },
    uWaveColor: { value: new THREE.Color(0x${Y(P.value)}) },
    uSweepColor: { value: new THREE.Color(0x${Y(z.value)}) },
    uRiseColor: { value: new THREE.Color(0x${Y(U.value)}) },
    uGradPow: { value: ${J(E.value,2)} },
    uTopEdge: { value: ${J(D.value,2)} },
    uWaveOn: { value: 1 },
    uReveal: { value: 0 },
    uWaveMax: { value: ${Vt} },
    uWaveB: { value: ${J(M.value,0)} },
    uWaveGlow: { value: ${J(N.value,2)} },
    uWaveC: { value: new THREE.Vector2(0, 0) },
    uSweepOn: { value: 0 },
    uSweepR: { value: 0 },
    uSweepW: { value: ${J(L.value,0)} },
    uSweepInt: { value: ${J(R.value,2)} },
    uRiseOn: { value: 0 },
    uRiseT: { value: 0 },
    uRiseWidth: { value: ${J(V.value,0)} },
    uRiseInt: { value: ${J(H.value,2)} },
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
  const DURATION = ${J(j.value,1)}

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
    sweep = (sweep + dt * ${J(I.value,2)}) % 1
    uniforms.uSweepR.value = sweep * ${Vt}
    // 上升流光：相位 0→1 循环
    rise = (rise + dt * ${J(B.value,2)}) % 1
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
city.scale.y = ${J(O.value,2)} // 楼高倍率（渐变按自身高度算，不受影响）
scene.add(city)

// 渲染循环里（delta 用 THREE.Clock 取）
// material.userData.tick(delta)

// 地面随便给一块深色平面垫底，效果全靠楼体 shader：
// const ground = new THREE.Mesh(new THREE.PlaneGeometry(460, 460).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x060a12 }))

// ---------------- 后期辉光（SceneView 的 postProcessing） ----------------
// bloom: { enabled: ${W.value}, strength: ${J(G.value,2)}, radius: ${J(K.value,2)}, threshold: ${J(q.value,2)} }
`);function Xt(e=20261203){let t=e>>>0,n=()=>{t=t+1831565813>>>0;let e=t;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296},r=[],i=[],a=[],o=[],s=(e,t,n,s,c,l,u)=>{r.push(...e,...t,...n,...e,...n,...s);for(let e=0;e<6;e++)i.push(c),a.push(l),o.push(...u)};for(let e=0;e<11;e++)for(let t=0;t<11;t++){if(n()<.12)continue;let r=(e-5)*16,i=(t-5)*16,a=16*(.55+n()*.16),o=16*(.55+n()*.16),c=Math.max(0,1-Math.hypot(r,i)/78),l=8+n()*20+c*c*46;n()>.93&&(l*=1.55);let u=n(),d=r-a/2,f=r+a/2,p=i-o/2,m=i+o/2;s([d,l,p],[f,l,p],[f,l,m],[d,l,m],l,u,[0,1,0]),s([d,0,m],[f,0,m],[f,l,m],[d,l,m],l,u,[0,0,1]),s([f,0,p],[d,0,p],[d,l,p],[f,l,p],l,u,[0,0,-1]),s([f,0,m],[f,0,p],[f,l,p],[f,l,m],l,u,[1,0,0]),s([d,0,p],[d,0,m],[d,l,m],[d,l,p],l,u,[-1,0,0])}let c=new v;return c.setAttribute(`position`,new b(r,3)),c.setAttribute(`aBuildH`,new b(i,1)),c.setAttribute(`aTint`,new b(a,1)),c.setAttribute(`normal`,new b(o,3)),c}let X=null,Z=null,Q=null,Zt=null,$=u(0),Qt=u(!1),$t=0,en=0;function tn(){if(!Z)return;let e=Z.uniforms;e.uGradPow.value=E.value,e.uTopEdge.value=D.value,e.uWaveB.value=M.value,e.uWaveGlow.value=N.value,e.uSweepW.value=L.value,e.uSweepInt.value=R.value,e.uRiseWidth.value=V.value,e.uRiseInt.value=H.value,e.uBottom.value.set(k.value),e.uTop.value.set(A.value),e.uWaveColor.value.set(P.value),e.uSweepColor.value.set(z.value),e.uRiseColor.value.set(U.value),Q&&(Q.scale.y=O.value),Qt.value&&(e.uSweepOn.value=+!!F.value,e.uRiseOn.value=+!!F.value)}function nn(){let e=X?.bloomPass;e&&(e.enabled=W.value,e.strength=G.value,e.radius=K.value,e.threshold=q.value)}function rn(){if($.value=0,Qt.value=!1,$t=0,en=0,!Z)return;let e=Z.uniforms;e.uReveal.value=0,e.uWaveOn.value=1,e.uSweepOn.value=0,e.uRiseOn.value=0,e.uSweepR.value=0,e.uRiseT.value=0}async function an(e){try{await navigator.clipboard.writeText(e),T.value=C.value===`glsl`?`code`:`prompt`,clearTimeout(Zt),Zt=setTimeout(()=>T.value=``,1600)}catch{T.value=``}}return s([E,D,M,N,L,R,V,H],tn),s(O,tn),s([k,A,P,z,U],tn),s(F,tn),s([W,G,K,q],nn),r(()=>{X=new ue(Ht.value,{bgColor:263950,environment:!1,shadowMapEnabled:!1,floor:{enabled:!1},fog:{enabled:!1},control:{enabled:!0,enableDamping:!0,dampingFactor:.12,maxDistance:260,minDistance:26,maxPolarAngle:Math.PI/2-.12,panLimit:{enabled:!0,min:{x:-60,z:-60},max:{x:60,z:60}}},postProcessing:{enabled:!0,smaa:{enabled:!0},bloom:{enabled:W.value,strength:G.value,radius:K.value,threshold:q.value},vignette:{enabled:!0,offset:.9,darkness:.75}}});let e=X.scene;X.camera.position.set(96,74,132),X.controls.target.set(0,8,0);let t=new ce(new y(460,460),new ne({color:395794}));t.rotation.x=-Math.PI/2,t.position.y=-.05,e.add(t),Z=new ie({transparent:!0,side:2,depthWrite:!0,fog:!0,uniforms:{...le.fog,uBottom:{value:new oe(k.value)},uTop:{value:new oe(A.value)},uWaveColor:{value:new oe(P.value)},uSweepColor:{value:new oe(z.value)},uRiseColor:{value:new oe(U.value)},uGradPow:{value:E.value},uTopEdge:{value:D.value},uWaveOn:{value:1},uReveal:{value:0},uWaveMax:{value:Vt},uWaveB:{value:M.value},uWaveGlow:{value:N.value},uWaveC:{value:new re(0,0)},uSweepOn:{value:0},uSweepR:{value:0},uSweepW:{value:L.value},uSweepInt:{value:R.value},uRiseOn:{value:0},uRiseT:{value:0},uRiseWidth:{value:V.value},uRiseInt:{value:H.value}},vertexShader:de,fragmentShader:fe}),Q=new ce(Xt(),Z),Q.name=`fx-city`,Q.scale.y=O.value,e.add(Q),rn(),X.animateCallback=e=>{if(!Z)return;let t=Z.uniforms;Qt.value?F.value&&($t=($t+e*I.value)%1,t.uSweepR.value=$t*Vt,en=(en+e*B.value)%1,t.uRiseT.value=en):($.value=Math.max(0,Math.min(1,$.value+e/Math.max(j.value,.2))),t.uReveal.value=$.value,$.value>=1&&(Qt.value=!0,t.uWaveOn.value=0,t.uSweepOn.value=+!!F.value,t.uRiseOn.value=+!!F.value))},X.start()}),t(()=>{clearTimeout(Zt),X&&=(X.clear(),null),Z=null,Q=null}),(t,r)=>{let s=i(`ArrowUpBold`),u=i(`ArrowDownBold`),m=i(`el-icon`),v=i(`el-slider`),y=i(`el-color-picker`),b=i(`el-switch`);return n(),ee(`div`,me,[h(`div`,{ref_key:`container`,ref:Ht,class:`fb-canvas`},null,512),h(`section`,{class:a([`fb-doc`,{collapsed:!w.value}])},[h(`div`,he,[h(`div`,ge,[r[29]||=h(`div`,{class:`doc-eyebrow`},`SHADER & PARTICLES / 02`,-1),h(`h1`,_e,o(l(x)(`fxBuilding.title`)),1)]),h(`button`,{type:`button`,class:`doc-toggle`,title:w.value?l(x)(`common.collapse`):l(x)(`common.expand`),onClick:r[0]||=e=>w.value=!w.value},[g(m,null,{default:e(()=>[w.value?(n(),d(s,{key:0})):(n(),d(u,{key:1}))]),_:1})],8,ve)]),f(h(`div`,ye,[h(`p`,{class:`doc-sub`,innerHTML:l(x)(`fxBuilding.docSub`)},null,8,be),h(`ul`,xe,[(n(),ee(p,null,te(4,e=>h(`li`,{key:e,innerHTML:l(x)(`fxBuilding.docPoint${e}`)},null,8,Se)),64))])],512),[[_,w.value]])],2),h(`section`,Ce,[h(`div`,we,[(n(!0),ee(p,null,te(Ut.value,e=>(n(),ee(`button`,{key:e.id,type:`button`,class:a([`tab-btn`,{active:C.value===e.id}]),onClick:t=>C.value=e.id},o(e.title),11,Te))),128))]),f(h(`div`,Ee,[h(`div`,De,[h(`button`,{type:`button`,class:a([`block-title`,{open:Wt.value}]),onClick:r[1]||=e=>Wt.value=!Wt.value},[h(`span`,null,o(l(x)(`fxBuilding.gradTitle`)),1),g(m,null,{default:e(()=>[g(s)]),_:1})],2),f(h(`div`,Oe,[h(`div`,ke,[h(`div`,Ae,[h(`span`,je,[c(o(l(x)(`fxBuilding.gradPow`))+` `,1),h(`i`,null,o(E.value.toFixed(2)),1)]),r[30]||=h(`code`,{class:`row-field`},`uGradPow`,-1)]),g(v,{modelValue:E.value,"onUpdate:modelValue":r[2]||=e=>E.value=e,min:.6,max:3,step:.05,size:`small`},null,8,[`modelValue`])]),h(`div`,Me,[h(`div`,Ne,[h(`span`,Pe,[c(o(l(x)(`fxBuilding.topEdge`))+` `,1),h(`i`,null,o(D.value.toFixed(2)),1)]),r[31]||=h(`code`,{class:`row-field`},`uTopEdge`,-1)]),g(v,{modelValue:D.value,"onUpdate:modelValue":r[3]||=e=>D.value=e,min:0,max:1,step:.02,size:`small`},null,8,[`modelValue`])]),h(`div`,Fe,[h(`div`,Ie,[h(`span`,Le,[c(o(l(x)(`fxBuilding.heightScale`))+` `,1),h(`i`,null,o(O.value.toFixed(2)),1)]),r[32]||=h(`code`,{class:`row-field`},`mesh.scale.y`,-1)]),g(v,{modelValue:O.value,"onUpdate:modelValue":r[4]||=e=>O.value=e,min:.5,max:1.6,step:.05,size:`small`},null,8,[`modelValue`])]),h(`div`,Re,[h(`div`,ze,[h(`span`,Be,o(l(x)(`fxBuilding.bottomColor`)),1),r[33]||=h(`code`,{class:`row-field`},`uBottom`,-1)]),g(y,{modelValue:k.value,"onUpdate:modelValue":r[5]||=e=>k.value=e,size:`small`,predefine:S},null,8,[`modelValue`])]),h(`div`,Ve,[h(`div`,He,[h(`span`,Ue,o(l(x)(`fxBuilding.topColor`)),1),r[34]||=h(`code`,{class:`row-field`},`uTop`,-1)]),g(y,{modelValue:A.value,"onUpdate:modelValue":r[6]||=e=>A.value=e,size:`small`,predefine:S},null,8,[`modelValue`])])],512),[[_,Wt.value]])]),h(`div`,We,[h(`div`,Ge,[h(`button`,{type:`button`,class:a([`block-toggle`,{open:Gt.value}]),onClick:r[7]||=e=>Gt.value=!Gt.value},[h(`span`,null,o(l(x)(`fxBuilding.waveTitle`)),1),g(m,null,{default:e(()=>[g(s)]),_:1})],2),h(`button`,{type:`button`,class:`mini-btn`,onClick:rn},o(l(x)(`fxBuilding.replay`)),1)]),f(h(`div`,Ke,[h(`p`,qe,o(l(x)(`fxBuilding.waveHint`)),1),h(`div`,Je,[h(`div`,Ye,[h(`span`,Xe,[c(o(l(x)(`fxBuilding.revealDur`))+` `,1),h(`i`,null,o(j.value.toFixed(1))+`s`,1)]),r[35]||=h(`code`,{class:`row-field`},`uReveal`,-1)]),g(v,{modelValue:j.value,"onUpdate:modelValue":r[8]||=e=>j.value=e,min:1,max:6,step:.1,size:`small`},null,8,[`modelValue`])]),h(`div`,Ze,[h(`div`,Qe,[h(`span`,$e,[c(o(l(x)(`fxBuilding.waveBand`))+` `,1),h(`i`,null,o(M.value.toFixed(0)),1)]),r[36]||=h(`code`,{class:`row-field`},`uWaveB`,-1)]),g(v,{modelValue:M.value,"onUpdate:modelValue":r[9]||=e=>M.value=e,min:2,max:30,step:1,size:`small`},null,8,[`modelValue`])]),h(`div`,et,[h(`div`,tt,[h(`span`,nt,[c(o(l(x)(`fxBuilding.waveGlow`))+` `,1),h(`i`,null,o(N.value.toFixed(2)),1)]),r[37]||=h(`code`,{class:`row-field`},`uWaveGlow`,-1)]),g(v,{modelValue:N.value,"onUpdate:modelValue":r[10]||=e=>N.value=e,min:0,max:2,step:.05,size:`small`},null,8,[`modelValue`])]),h(`div`,rt,[h(`div`,it,[h(`span`,at,o(l(x)(`fxBuilding.waveColor`)),1),r[38]||=h(`code`,{class:`row-field`},`uWaveColor`,-1)]),g(y,{modelValue:P.value,"onUpdate:modelValue":r[11]||=e=>P.value=e,size:`small`,predefine:S},null,8,[`modelValue`])])],512),[[_,Gt.value]])]),h(`div`,ot,[h(`div`,st,[h(`button`,{type:`button`,class:a([`block-toggle`,{open:Kt.value}]),onClick:r[12]||=e=>Kt.value=!Kt.value},[h(`span`,null,o(l(x)(`fxBuilding.sweepTitle`)),1),g(m,null,{default:e(()=>[g(s)]),_:1})],2),g(b,{modelValue:F.value,"onUpdate:modelValue":r[13]||=e=>F.value=e,size:`small`},null,8,[`modelValue`])]),f(h(`div`,ct,[h(`div`,{class:a([`row`,{dim:!F.value}])},[h(`div`,lt,[h(`span`,ut,[c(o(l(x)(`fxBuilding.sweepSpeed`))+` `,1),h(`i`,null,o(I.value.toFixed(2)),1)]),r[39]||=h(`code`,{class:`row-field`},`tick · sweep`,-1)]),g(v,{modelValue:I.value,"onUpdate:modelValue":r[14]||=e=>I.value=e,min:.02,max:.4,step:.01,size:`small`,disabled:!F.value},null,8,[`modelValue`,`disabled`])],2),h(`div`,{class:a([`row`,{dim:!F.value}])},[h(`div`,dt,[h(`span`,ft,[c(o(l(x)(`fxBuilding.sweepWidth`))+` `,1),h(`i`,null,o(L.value.toFixed(0)),1)]),r[40]||=h(`code`,{class:`row-field`},`uSweepW`,-1)]),g(v,{modelValue:L.value,"onUpdate:modelValue":r[15]||=e=>L.value=e,min:2,max:30,step:1,size:`small`,disabled:!F.value},null,8,[`modelValue`,`disabled`])],2),h(`div`,{class:a([`row`,{dim:!F.value}])},[h(`div`,pt,[h(`span`,mt,[c(o(l(x)(`fxBuilding.sweepIntensity`))+` `,1),h(`i`,null,o(R.value.toFixed(2)),1)]),r[41]||=h(`code`,{class:`row-field`},`uSweepInt`,-1)]),g(v,{modelValue:R.value,"onUpdate:modelValue":r[16]||=e=>R.value=e,min:0,max:2,step:.05,size:`small`,disabled:!F.value},null,8,[`modelValue`,`disabled`])],2),h(`div`,{class:a([`row row-color`,{dim:!F.value}])},[h(`div`,ht,[h(`span`,gt,o(l(x)(`fxBuilding.sweepColor`)),1),r[42]||=h(`code`,{class:`row-field`},`uSweepColor`,-1)]),g(y,{modelValue:z.value,"onUpdate:modelValue":r[17]||=e=>z.value=e,size:`small`,predefine:S},null,8,[`modelValue`])],2),h(`div`,{class:a([`row`,{dim:!F.value}])},[h(`div`,_t,[h(`span`,vt,[c(o(l(x)(`fxBuilding.riseSpeed`))+` `,1),h(`i`,null,o(B.value.toFixed(2)),1)]),r[43]||=h(`code`,{class:`row-field`},`tick · rise`,-1)]),g(v,{modelValue:B.value,"onUpdate:modelValue":r[18]||=e=>B.value=e,min:.05,max:1,step:.01,size:`small`,disabled:!F.value},null,8,[`modelValue`,`disabled`])],2),h(`div`,{class:a([`row`,{dim:!F.value}])},[h(`div`,yt,[h(`span`,bt,[c(o(l(x)(`fxBuilding.riseWidth`))+` `,1),h(`i`,null,o(V.value.toFixed(0)),1)]),r[44]||=h(`code`,{class:`row-field`},`uRiseWidth`,-1)]),g(v,{modelValue:V.value,"onUpdate:modelValue":r[19]||=e=>V.value=e,min:5,max:40,step:1,size:`small`,disabled:!F.value},null,8,[`modelValue`,`disabled`])],2),h(`div`,{class:a([`row`,{dim:!F.value}])},[h(`div`,xt,[h(`span`,St,[c(o(l(x)(`fxBuilding.riseIntensity`))+` `,1),h(`i`,null,o(H.value.toFixed(2)),1)]),r[45]||=h(`code`,{class:`row-field`},`uRiseInt`,-1)]),g(v,{modelValue:H.value,"onUpdate:modelValue":r[20]||=e=>H.value=e,min:0,max:2,step:.05,size:`small`,disabled:!F.value},null,8,[`modelValue`,`disabled`])],2),h(`div`,{class:a([`row row-color`,{dim:!F.value}])},[h(`div`,Ct,[h(`span`,wt,o(l(x)(`fxBuilding.riseColor`)),1),r[46]||=h(`code`,{class:`row-field`},`uRiseColor`,-1)]),g(y,{modelValue:U.value,"onUpdate:modelValue":r[21]||=e=>U.value=e,size:`small`,predefine:S},null,8,[`modelValue`])],2)],512),[[_,Kt.value]])]),h(`div`,Tt,[h(`div`,Et,[h(`button`,{type:`button`,class:a([`block-toggle`,{open:qt.value}]),onClick:r[22]||=e=>qt.value=!qt.value},[h(`span`,null,o(l(x)(`fxBuilding.bloomTitle`)),1),g(m,null,{default:e(()=>[g(s)]),_:1})],2),g(b,{modelValue:W.value,"onUpdate:modelValue":r[23]||=e=>W.value=e,size:`small`},null,8,[`modelValue`])]),f(h(`div`,Dt,[h(`p`,{class:`block-hint`,innerHTML:l(x)(`fxBuilding.bloomHint`)},null,8,Ot),h(`div`,{class:a([`row`,{dim:!W.value}])},[h(`div`,kt,[h(`span`,At,[c(o(l(x)(`fxBuilding.strength`))+` `,1),h(`i`,null,o(G.value.toFixed(2)),1)]),r[47]||=h(`code`,{class:`row-field`},`bloom.strength`,-1)]),g(v,{modelValue:G.value,"onUpdate:modelValue":r[24]||=e=>G.value=e,min:0,max:2,step:.02,size:`small`,disabled:!W.value},null,8,[`modelValue`,`disabled`])],2),h(`div`,{class:a([`row`,{dim:!W.value}])},[h(`div`,jt,[h(`span`,Mt,[c(o(l(x)(`fxBuilding.radius`))+` `,1),h(`i`,null,o(K.value.toFixed(2)),1)]),r[48]||=h(`code`,{class:`row-field`},`bloom.radius`,-1)]),g(v,{modelValue:K.value,"onUpdate:modelValue":r[25]||=e=>K.value=e,min:0,max:1,step:.02,size:`small`,disabled:!W.value},null,8,[`modelValue`,`disabled`])],2),h(`div`,{class:a([`row`,{dim:!W.value}])},[h(`div`,Nt,[h(`span`,Pt,[c(o(l(x)(`fxBuilding.threshold`))+` `,1),h(`i`,null,o(q.value.toFixed(2)),1)]),r[49]||=h(`code`,{class:`row-field`},`bloom.threshold`,-1)]),g(v,{modelValue:q.value,"onUpdate:modelValue":r[26]||=e=>q.value=e,min:0,max:1,step:.02,size:`small`,disabled:!W.value},null,8,[`modelValue`,`disabled`])],2)],512),[[_,qt.value]])])],512),[[_,C.value===`param`]]),f(h(`div`,Ft,[h(`div`,It,[h(`span`,null,o(l(x)(`fxBuilding.codeHint`)),1),h(`button`,{type:`button`,class:`copy-btn`,onClick:r[27]||=e=>an(Yt.value)},o(T.value===`code`?l(x)(`common.copied`):l(x)(`common.copy`)),1)]),h(`pre`,Lt,o(Yt.value),1)],512),[[_,C.value===`glsl`]]),f(h(`div`,Rt,[h(`div`,zt,[h(`span`,null,o(l(x)(`fxBuilding.promptHint`)),1),h(`button`,{type:`button`,class:`copy-btn`,onClick:r[28]||=e=>an(l(Jt))},o(T.value===`prompt`?l(x)(`common.copied`):l(x)(`common.copy`)),1)]),h(`pre`,Bt,o(l(Jt)),1)],512),[[_,C.value===`prompt`]])])])}}},[[`__scopeId`,`data-v-58e2b1ec`]]);export{x as default};