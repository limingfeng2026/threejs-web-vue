import{B as e,F as t,Gt as n,H as r,Ht as i,I as a,Q as o,R as s,a as c,d as l,et as u,f as d,lt as f,m as p,t as m,tt as h,u as g,v as _,vt as v,y}from"./_plugin-vue_export-helper-DwdOwMIf.js";import{Lt as b,U as x,ar as ee,j as te,jr as ne,no as re,or as ie,ta as ae}from"./three.core-BF58tRDi.js";import{d as oe,g as S}from"./index-OThlX9yq.js";import{r as se,t as ce}from"./SceneView-N7U0CFKp.js";var le=`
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

两者都叠加在楼体颜色之上，配合后期辉光产生光晕。波前宽度、揭示时长、扫光宽度与速度、上升速度与光带宽度都能调。`,fe={class:`fb-stage`},pe={class:`doc-head`},me={class:`doc-head-text`},he={class:`doc-title`},ge=[`title`],_e={class:`doc-body`},ve=[`innerHTML`],ye={class:`doc-points`},be=[`innerHTML`],xe={class:`fb-debug`},Se={class:`tab-row`},Ce=[`onClick`],we={class:`tab-body`},Te={class:`param-block`},Ee={class:`block-body`},De={class:`row`},Oe={class:`row-head`},ke={class:`row-name`},Ae={class:`row`},je={class:`row-head`},Me={class:`row-name`},Ne={class:`row`},Pe={class:`row-head`},Fe={class:`row-name`},Ie={class:`row row-color`},Le={class:`row-head`},Re={class:`row-name`},ze={class:`row row-color`},Be={class:`row-head`},Ve={class:`row-name`},He={class:`param-block`},Ue={class:`block-title static`},We={class:`block-body`},Ge={class:`block-hint`},Ke={class:`row`},qe={class:`row-head`},Je={class:`row-name`},Ye={class:`row`},Xe={class:`row-head`},Ze={class:`row-name`},Qe={class:`row`},$e={class:`row-head`},et={class:`row-name`},tt={class:`row row-color`},nt={class:`row-head`},rt={class:`row-name`},it={class:`param-block`},at={class:`block-title static`},ot={class:`block-body`},st={class:`row-head`},ct={class:`row-name`},lt={class:`row-head`},ut={class:`row-name`},dt={class:`row-head`},ft={class:`row-name`},pt={class:`row-head`},mt={class:`row-name`},ht={class:`row-head`},gt={class:`row-name`},_t={class:`row-head`},vt={class:`row-name`},yt={class:`row-head`},bt={class:`row-name`},xt={class:`row-head`},St={class:`row-name`},Ct={class:`param-block`},wt={class:`block-title static`},Tt={class:`block-body`},Et=[`innerHTML`],Dt={class:`row-head`},Ot={class:`row-name`},kt={class:`row-head`},At={class:`row-name`},jt={class:`row-head`},Mt={class:`row-name`},Nt={class:`tab-body code-wrap`},Pt={class:`code-head`},Ft={class:`code-text`},It={class:`tab-body code-wrap`},Lt={class:`code-head`},Rt={class:`code-text`},zt=145,C=m({__name:`index`,setup(m){let{t:C}=oe(),Bt=f(null),Vt=g(()=>[{id:`param`,title:C(`fxBuilding.tabs.param`)},{id:`glsl`,title:C(`fxBuilding.tabs.glsl`)},{id:`prompt`,title:C(`fxBuilding.tabs.prompt`)}]),w=[`#2fb8ff`,`#7dffd8`,`#9fe8ff`,`#b58cff`,`#ffd27d`],T=f(`param`),E=f(!1),Ht=f(!0),Ut=f(!0),Wt=f(!0),Gt=f(!0),D=f(``),Kt=de,O=f(1.8),k=f(.25),A=f(1),j=f(`#06141f`),M=f(`#025f8f`),qt=f(2.8),N=f(10),P=f(.8),F=f(`#7dffd8`),I=f(!0),L=f(.16),R=f(12),z=f(.85),B=f(`#9fe8ff`),V=f(.25),H=f(16),U=f(.9),W=f(`#7dffd8`),G=f(!0),K=f(.2),q=f(.45),J=f(.7),Y=(e,t=2)=>Number(e).toFixed(t),X=e=>String(e||``).replace(`#`,``).toUpperCase(),Jt=g(()=>`// ============================================================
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
    uBottom: { value: new THREE.Color(0x${X(j.value)}) },
    uTop: { value: new THREE.Color(0x${X(M.value)}) },
    uWaveColor: { value: new THREE.Color(0x${X(F.value)}) },
    uSweepColor: { value: new THREE.Color(0x${X(B.value)}) },
    uRiseColor: { value: new THREE.Color(0x${X(W.value)}) },
    uGradPow: { value: ${Y(O.value,2)} },
    uTopEdge: { value: ${Y(k.value,2)} },
    uWaveOn: { value: 1 },
    uReveal: { value: 0 },
    uWaveMax: { value: ${zt} },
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
  const DURATION = ${Y(qt.value,1)}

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
    uniforms.uSweepR.value = sweep * ${zt}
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
city.scale.y = ${Y(A.value,2)} // 楼高倍率（渐变按自身高度算，不受影响）
scene.add(city)

// 渲染循环里（delta 用 THREE.Clock 取）
// material.userData.tick(delta)

// 地面随便给一块深色平面垫底，效果全靠楼体 shader：
// const ground = new THREE.Mesh(new THREE.PlaneGeometry(460, 460).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x060a12 }))

// ---------------- 后期辉光（SceneView 的 postProcessing） ----------------
// bloom: { enabled: ${G.value}, strength: ${Y(K.value,2)}, radius: ${Y(q.value,2)}, threshold: ${Y(J.value,2)} }
`);function Yt(e=20261203){let t=e>>>0,n=()=>{t=t+1831565813>>>0;let e=t;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296},r=[],i=[],a=[],o=[],s=(e,t,n,s,c,l,u)=>{r.push(...e,...t,...n,...e,...n,...s);for(let e=0;e<6;e++)i.push(c),a.push(l),o.push(...u)};for(let e=0;e<11;e++)for(let t=0;t<11;t++){if(n()<.12)continue;let r=(e-5)*16,i=(t-5)*16,a=16*(.55+n()*.16),o=16*(.55+n()*.16),c=Math.max(0,1-Math.hypot(r,i)/78),l=8+n()*20+c*c*46;n()>.93&&(l*=1.55);let u=n(),d=r-a/2,f=r+a/2,p=i-o/2,m=i+o/2;s([d,l,p],[f,l,p],[f,l,m],[d,l,m],l,u,[0,1,0]),s([d,0,m],[f,0,m],[f,l,m],[d,l,m],l,u,[0,0,1]),s([f,0,p],[d,0,p],[d,l,p],[f,l,p],l,u,[0,0,-1]),s([f,0,m],[f,0,p],[f,l,p],[f,l,m],l,u,[1,0,0]),s([d,0,p],[d,0,m],[d,l,m],[d,l,p],l,u,[-1,0,0])}let c=new te;return c.setAttribute(`position`,new b(r,3)),c.setAttribute(`aBuildH`,new b(i,1)),c.setAttribute(`aTint`,new b(a,1)),c.setAttribute(`normal`,new b(o,3)),c}let Z=null,Q=null,$=null,Xt=null,Zt=f(0),Qt=f(!1),$t=0,en=0;function tn(){if(!Q)return;let e=Q.uniforms;e.uGradPow.value=O.value,e.uTopEdge.value=k.value,e.uWaveB.value=N.value,e.uWaveGlow.value=P.value,e.uSweepW.value=R.value,e.uSweepInt.value=z.value,e.uRiseWidth.value=H.value,e.uRiseInt.value=U.value,e.uBottom.value.set(j.value),e.uTop.value.set(M.value),e.uWaveColor.value.set(F.value),e.uSweepColor.value.set(B.value),e.uRiseColor.value.set(W.value),$&&($.scale.y=A.value),Qt.value&&(e.uSweepOn.value=+!!I.value,e.uRiseOn.value=+!!I.value)}function nn(){let e=Z?.bloomPass;e&&(e.enabled=G.value,e.strength=K.value,e.radius=q.value,e.threshold=J.value)}function rn(){if(Zt.value=0,Qt.value=!1,$t=0,en=0,!Q)return;let e=Q.uniforms;e.uReveal.value=0,e.uWaveOn.value=1,e.uSweepOn.value=0,e.uRiseOn.value=0,e.uSweepR.value=0,e.uRiseT.value=0}async function an(e){try{await navigator.clipboard.writeText(e),D.value=T.value===`glsl`?`code`:`prompt`,clearTimeout(Xt),Xt=setTimeout(()=>D.value=``,1600)}catch{D.value=``}}return o([O,k,N,P,R,z,H,U],tn),o(A,tn),o([j,M,F,B,W],tn),o(I,tn),o([G,K,q,J],nn),t(()=>{Z=new ce(Bt.value,{bgColor:263950,environment:!1,shadowMapEnabled:!1,floor:{enabled:!1},fog:{enabled:!1},control:{enabled:!0,enableDamping:!0,dampingFactor:.12,maxDistance:260,minDistance:26,maxPolarAngle:Math.PI/2-.12,panLimit:{enabled:!0,min:{x:-60,z:-60},max:{x:60,z:60}}},postProcessing:{enabled:!0,smaa:{enabled:!0},bloom:{enabled:G.value,strength:K.value,radius:q.value,threshold:J.value},vignette:{enabled:!0,offset:.9,darkness:.75}}});let e=Z.scene;Z.camera.position.set(96,74,132),Z.controls.target.set(0,8,0);let t=new ee(new ne(460,460),new ie({color:395794}));t.rotation.x=-Math.PI/2,t.position.y=-.05,e.add(t),Q=new ae({transparent:!0,side:2,depthWrite:!0,fog:!0,uniforms:{...se.fog,uBottom:{value:new x(j.value)},uTop:{value:new x(M.value)},uWaveColor:{value:new x(F.value)},uSweepColor:{value:new x(B.value)},uRiseColor:{value:new x(W.value)},uGradPow:{value:O.value},uTopEdge:{value:k.value},uWaveOn:{value:1},uReveal:{value:0},uWaveMax:{value:zt},uWaveB:{value:N.value},uWaveGlow:{value:P.value},uWaveC:{value:new re(0,0)},uSweepOn:{value:0},uSweepR:{value:0},uSweepW:{value:R.value},uSweepInt:{value:z.value},uRiseOn:{value:0},uRiseT:{value:0},uRiseWidth:{value:H.value},uRiseInt:{value:U.value}},vertexShader:le,fragmentShader:ue}),$=new ee(Yt(),Q),$.name=`fx-city`,$.scale.y=A.value,e.add($),rn(),Z.animateCallback=e=>{if(!Q)return;let t=Q.uniforms;Qt.value?I.value&&($t=($t+e*L.value)%1,t.uSweepR.value=$t*zt,en=(en+e*V.value)%1,t.uRiseT.value=en):(Zt.value=Math.max(0,Math.min(1,Zt.value+e/Math.max(qt.value,.2))),t.uReveal.value=Zt.value,Zt.value>=1&&(Qt.value=!0,t.uWaveOn.value=0,t.uSweepOn.value=+!!I.value,t.uRiseOn.value=+!!I.value))},Z.start()}),a(()=>{clearTimeout(Xt),Z&&=(Z.clear(),null),Q=null,$=null}),(t,a)=>{let o=r(`ArrowUpBold`),f=r(`ArrowDownBold`),m=r(`el-icon`),g=r(`el-slider`),b=r(`el-color-picker`),x=r(`el-switch`);return s(),p(`div`,fe,[l(`div`,{ref_key:`container`,ref:Bt,class:`fb-canvas`},null,512),l(`section`,{class:i([`fb-doc`,{collapsed:!E.value}])},[l(`div`,pe,[l(`div`,me,[a[29]||=l(`div`,{class:`doc-eyebrow`},`SHADER & PARTICLES / 02`,-1),l(`h1`,he,n(v(C)(`fxBuilding.title`)),1)]),l(`button`,{type:`button`,class:`doc-toggle`,title:E.value?v(C)(`common.collapse`):v(C)(`common.expand`),onClick:a[0]||=e=>E.value=!E.value},[y(m,null,{default:u(()=>[E.value?(s(),d(o,{key:0})):(s(),d(f,{key:1}))]),_:1})],8,ge)]),h(l(`div`,_e,[l(`p`,{class:`doc-sub`,innerHTML:v(C)(`fxBuilding.docSub`)},null,8,ve),l(`ul`,ye,[(s(),p(c,null,e(4,e=>l(`li`,{key:e,innerHTML:v(C)(`fxBuilding.docPoint${e}`)},null,8,be)),64))])],512),[[S,E.value]])],2),l(`section`,xe,[l(`div`,Se,[(s(!0),p(c,null,e(Vt.value,e=>(s(),p(`button`,{key:e.id,type:`button`,class:i([`tab-btn`,{active:T.value===e.id}]),onClick:t=>T.value=e.id},n(e.title),11,Ce))),128))]),h(l(`div`,we,[l(`div`,Te,[l(`button`,{type:`button`,class:i([`block-title`,{open:Ht.value}]),onClick:a[1]||=e=>Ht.value=!Ht.value},[l(`span`,null,n(v(C)(`fxBuilding.gradTitle`)),1),y(m,null,{default:u(()=>[y(o)]),_:1})],2),h(l(`div`,Ee,[l(`div`,De,[l(`div`,Oe,[l(`span`,ke,[_(n(v(C)(`fxBuilding.gradPow`))+` `,1),l(`i`,null,n(O.value.toFixed(2)),1)]),a[30]||=l(`code`,{class:`row-field`},`uGradPow`,-1)]),y(g,{modelValue:O.value,"onUpdate:modelValue":a[2]||=e=>O.value=e,min:.6,max:3,step:.05,size:`small`},null,8,[`modelValue`])]),l(`div`,Ae,[l(`div`,je,[l(`span`,Me,[_(n(v(C)(`fxBuilding.topEdge`))+` `,1),l(`i`,null,n(k.value.toFixed(2)),1)]),a[31]||=l(`code`,{class:`row-field`},`uTopEdge`,-1)]),y(g,{modelValue:k.value,"onUpdate:modelValue":a[3]||=e=>k.value=e,min:0,max:1,step:.02,size:`small`},null,8,[`modelValue`])]),l(`div`,Ne,[l(`div`,Pe,[l(`span`,Fe,[_(n(v(C)(`fxBuilding.heightScale`))+` `,1),l(`i`,null,n(A.value.toFixed(2)),1)]),a[32]||=l(`code`,{class:`row-field`},`mesh.scale.y`,-1)]),y(g,{modelValue:A.value,"onUpdate:modelValue":a[4]||=e=>A.value=e,min:.5,max:1.6,step:.05,size:`small`},null,8,[`modelValue`])]),l(`div`,Ie,[l(`div`,Le,[l(`span`,Re,n(v(C)(`fxBuilding.bottomColor`)),1),a[33]||=l(`code`,{class:`row-field`},`uBottom`,-1)]),y(b,{modelValue:j.value,"onUpdate:modelValue":a[5]||=e=>j.value=e,size:`small`,predefine:w},null,8,[`modelValue`])]),l(`div`,ze,[l(`div`,Be,[l(`span`,Ve,n(v(C)(`fxBuilding.topColor`)),1),a[34]||=l(`code`,{class:`row-field`},`uTop`,-1)]),y(b,{modelValue:M.value,"onUpdate:modelValue":a[6]||=e=>M.value=e,size:`small`,predefine:w},null,8,[`modelValue`])])],512),[[S,Ht.value]])]),l(`div`,He,[l(`div`,Ue,[l(`button`,{type:`button`,class:i([`block-toggle`,{open:Ut.value}]),onClick:a[7]||=e=>Ut.value=!Ut.value},[l(`span`,null,n(v(C)(`fxBuilding.waveTitle`)),1),y(m,null,{default:u(()=>[y(o)]),_:1})],2),l(`button`,{type:`button`,class:`mini-btn`,onClick:rn},n(v(C)(`fxBuilding.replay`)),1)]),h(l(`div`,We,[l(`p`,Ge,n(v(C)(`fxBuilding.waveHint`)),1),l(`div`,Ke,[l(`div`,qe,[l(`span`,Je,[_(n(v(C)(`fxBuilding.revealDur`))+` `,1),l(`i`,null,n(qt.value.toFixed(1))+`s`,1)]),a[35]||=l(`code`,{class:`row-field`},`uReveal`,-1)]),y(g,{modelValue:qt.value,"onUpdate:modelValue":a[8]||=e=>qt.value=e,min:1,max:6,step:.1,size:`small`},null,8,[`modelValue`])]),l(`div`,Ye,[l(`div`,Xe,[l(`span`,Ze,[_(n(v(C)(`fxBuilding.waveBand`))+` `,1),l(`i`,null,n(N.value.toFixed(0)),1)]),a[36]||=l(`code`,{class:`row-field`},`uWaveB`,-1)]),y(g,{modelValue:N.value,"onUpdate:modelValue":a[9]||=e=>N.value=e,min:2,max:30,step:1,size:`small`},null,8,[`modelValue`])]),l(`div`,Qe,[l(`div`,$e,[l(`span`,et,[_(n(v(C)(`fxBuilding.waveGlow`))+` `,1),l(`i`,null,n(P.value.toFixed(2)),1)]),a[37]||=l(`code`,{class:`row-field`},`uWaveGlow`,-1)]),y(g,{modelValue:P.value,"onUpdate:modelValue":a[10]||=e=>P.value=e,min:0,max:2,step:.05,size:`small`},null,8,[`modelValue`])]),l(`div`,tt,[l(`div`,nt,[l(`span`,rt,n(v(C)(`fxBuilding.waveColor`)),1),a[38]||=l(`code`,{class:`row-field`},`uWaveColor`,-1)]),y(b,{modelValue:F.value,"onUpdate:modelValue":a[11]||=e=>F.value=e,size:`small`,predefine:w},null,8,[`modelValue`])])],512),[[S,Ut.value]])]),l(`div`,it,[l(`div`,at,[l(`button`,{type:`button`,class:i([`block-toggle`,{open:Wt.value}]),onClick:a[12]||=e=>Wt.value=!Wt.value},[l(`span`,null,n(v(C)(`fxBuilding.sweepTitle`)),1),y(m,null,{default:u(()=>[y(o)]),_:1})],2),y(x,{modelValue:I.value,"onUpdate:modelValue":a[13]||=e=>I.value=e,size:`small`},null,8,[`modelValue`])]),h(l(`div`,ot,[l(`div`,{class:i([`row`,{dim:!I.value}])},[l(`div`,st,[l(`span`,ct,[_(n(v(C)(`fxBuilding.sweepSpeed`))+` `,1),l(`i`,null,n(L.value.toFixed(2)),1)]),a[39]||=l(`code`,{class:`row-field`},`tick · sweep`,-1)]),y(g,{modelValue:L.value,"onUpdate:modelValue":a[14]||=e=>L.value=e,min:.02,max:.4,step:.01,size:`small`,disabled:!I.value},null,8,[`modelValue`,`disabled`])],2),l(`div`,{class:i([`row`,{dim:!I.value}])},[l(`div`,lt,[l(`span`,ut,[_(n(v(C)(`fxBuilding.sweepWidth`))+` `,1),l(`i`,null,n(R.value.toFixed(0)),1)]),a[40]||=l(`code`,{class:`row-field`},`uSweepW`,-1)]),y(g,{modelValue:R.value,"onUpdate:modelValue":a[15]||=e=>R.value=e,min:2,max:30,step:1,size:`small`,disabled:!I.value},null,8,[`modelValue`,`disabled`])],2),l(`div`,{class:i([`row`,{dim:!I.value}])},[l(`div`,dt,[l(`span`,ft,[_(n(v(C)(`fxBuilding.sweepIntensity`))+` `,1),l(`i`,null,n(z.value.toFixed(2)),1)]),a[41]||=l(`code`,{class:`row-field`},`uSweepInt`,-1)]),y(g,{modelValue:z.value,"onUpdate:modelValue":a[16]||=e=>z.value=e,min:0,max:2,step:.05,size:`small`,disabled:!I.value},null,8,[`modelValue`,`disabled`])],2),l(`div`,{class:i([`row row-color`,{dim:!I.value}])},[l(`div`,pt,[l(`span`,mt,n(v(C)(`fxBuilding.sweepColor`)),1),a[42]||=l(`code`,{class:`row-field`},`uSweepColor`,-1)]),y(b,{modelValue:B.value,"onUpdate:modelValue":a[17]||=e=>B.value=e,size:`small`,predefine:w},null,8,[`modelValue`])],2),l(`div`,{class:i([`row`,{dim:!I.value}])},[l(`div`,ht,[l(`span`,gt,[_(n(v(C)(`fxBuilding.riseSpeed`))+` `,1),l(`i`,null,n(V.value.toFixed(2)),1)]),a[43]||=l(`code`,{class:`row-field`},`tick · rise`,-1)]),y(g,{modelValue:V.value,"onUpdate:modelValue":a[18]||=e=>V.value=e,min:.05,max:1,step:.01,size:`small`,disabled:!I.value},null,8,[`modelValue`,`disabled`])],2),l(`div`,{class:i([`row`,{dim:!I.value}])},[l(`div`,_t,[l(`span`,vt,[_(n(v(C)(`fxBuilding.riseWidth`))+` `,1),l(`i`,null,n(H.value.toFixed(0)),1)]),a[44]||=l(`code`,{class:`row-field`},`uRiseWidth`,-1)]),y(g,{modelValue:H.value,"onUpdate:modelValue":a[19]||=e=>H.value=e,min:5,max:40,step:1,size:`small`,disabled:!I.value},null,8,[`modelValue`,`disabled`])],2),l(`div`,{class:i([`row`,{dim:!I.value}])},[l(`div`,yt,[l(`span`,bt,[_(n(v(C)(`fxBuilding.riseIntensity`))+` `,1),l(`i`,null,n(U.value.toFixed(2)),1)]),a[45]||=l(`code`,{class:`row-field`},`uRiseInt`,-1)]),y(g,{modelValue:U.value,"onUpdate:modelValue":a[20]||=e=>U.value=e,min:0,max:2,step:.05,size:`small`,disabled:!I.value},null,8,[`modelValue`,`disabled`])],2),l(`div`,{class:i([`row row-color`,{dim:!I.value}])},[l(`div`,xt,[l(`span`,St,n(v(C)(`fxBuilding.riseColor`)),1),a[46]||=l(`code`,{class:`row-field`},`uRiseColor`,-1)]),y(b,{modelValue:W.value,"onUpdate:modelValue":a[21]||=e=>W.value=e,size:`small`,predefine:w},null,8,[`modelValue`])],2)],512),[[S,Wt.value]])]),l(`div`,Ct,[l(`div`,wt,[l(`button`,{type:`button`,class:i([`block-toggle`,{open:Gt.value}]),onClick:a[22]||=e=>Gt.value=!Gt.value},[l(`span`,null,n(v(C)(`fxBuilding.bloomTitle`)),1),y(m,null,{default:u(()=>[y(o)]),_:1})],2),y(x,{modelValue:G.value,"onUpdate:modelValue":a[23]||=e=>G.value=e,size:`small`},null,8,[`modelValue`])]),h(l(`div`,Tt,[l(`p`,{class:`block-hint`,innerHTML:v(C)(`fxBuilding.bloomHint`)},null,8,Et),l(`div`,{class:i([`row`,{dim:!G.value}])},[l(`div`,Dt,[l(`span`,Ot,[_(n(v(C)(`fxBuilding.strength`))+` `,1),l(`i`,null,n(K.value.toFixed(2)),1)]),a[47]||=l(`code`,{class:`row-field`},`bloom.strength`,-1)]),y(g,{modelValue:K.value,"onUpdate:modelValue":a[24]||=e=>K.value=e,min:0,max:2,step:.02,size:`small`,disabled:!G.value},null,8,[`modelValue`,`disabled`])],2),l(`div`,{class:i([`row`,{dim:!G.value}])},[l(`div`,kt,[l(`span`,At,[_(n(v(C)(`fxBuilding.radius`))+` `,1),l(`i`,null,n(q.value.toFixed(2)),1)]),a[48]||=l(`code`,{class:`row-field`},`bloom.radius`,-1)]),y(g,{modelValue:q.value,"onUpdate:modelValue":a[25]||=e=>q.value=e,min:0,max:1,step:.02,size:`small`,disabled:!G.value},null,8,[`modelValue`,`disabled`])],2),l(`div`,{class:i([`row`,{dim:!G.value}])},[l(`div`,jt,[l(`span`,Mt,[_(n(v(C)(`fxBuilding.threshold`))+` `,1),l(`i`,null,n(J.value.toFixed(2)),1)]),a[49]||=l(`code`,{class:`row-field`},`bloom.threshold`,-1)]),y(g,{modelValue:J.value,"onUpdate:modelValue":a[26]||=e=>J.value=e,min:0,max:1,step:.02,size:`small`,disabled:!G.value},null,8,[`modelValue`,`disabled`])],2)],512),[[S,Gt.value]])])],512),[[S,T.value===`param`]]),h(l(`div`,Nt,[l(`div`,Pt,[l(`span`,null,n(v(C)(`fxBuilding.codeHint`)),1),l(`button`,{type:`button`,class:`copy-btn`,onClick:a[27]||=e=>an(Jt.value)},n(D.value===`code`?v(C)(`common.copied`):v(C)(`common.copy`)),1)]),l(`pre`,Ft,n(Jt.value),1)],512),[[S,T.value===`glsl`]]),h(l(`div`,It,[l(`div`,Lt,[l(`span`,null,n(v(C)(`fxBuilding.promptHint`)),1),l(`button`,{type:`button`,class:`copy-btn`,onClick:a[28]||=e=>an(v(Kt))},n(D.value===`prompt`?v(C)(`common.copied`):v(C)(`common.copy`)),1)]),l(`pre`,Rt,n(v(Kt)),1)],512),[[S,T.value===`prompt`]])])])}}},[[`__scopeId`,`data-v-58e2b1ec`]]);export{C as default};