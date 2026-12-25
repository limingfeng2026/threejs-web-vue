import{$ as e,F as t,L as n,P as r,Ut as i,Vt as a,Wt as o,_t as s,ct as c,d as l,f as u,i as d,p as f,u as p,v as m,z as h}from"./runtime-core.esm-bundler-5KQ_P9PR.js";import{$ as g,Da as ee,G as _,Gr as te,Ka as v,Kn as ne,Or as re,Rr as ie,St as y,W as b,Wn as ae,Xr as oe,Yr as se,Zt as x,_o as S,br as C,eo as ce,et as le,fa as ue,go as de,ha as w,l as fe,ma as pe,p as me,rt as T,sa as he,sn as E,so as ge,t as _e,u as ve,vn as ye,vt as be,xn as xe,yr as D}from"./index-nWU7jQeM.js";import{c as Se,t as Ce}from"./SceneView-BmACYgHM.js";import{t as we}from"./SceneLoading-CyB7darW.js";import"./tween.esm-CcBy3dmj.js";var Te=`
attribute float index;
attribute float current;
uniform float size;
uniform vec3 uColor;
uniform vec3 uColor1;
uniform float uRange;
uniform float uTotal;
uniform float iTime;
varying vec3 vColor;
varying float vOpacity;
void main() {
  float showNumber = uTotal * mod(iTime / 2.0, 1.0);
  float s = size;
  if (showNumber > current && showNumber < current + uRange) {
    vOpacity = 1.0;
    s *= (current + uRange - showNumber) / uRange;
  } else {
    vOpacity = 0.0;
    s = 0.0;
  }
  vColor = mix(uColor, uColor1, index);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = s * 5.0 / (-mvPosition.z);
}
`,Ee=`
uniform vec3 uColor;
uniform vec3 uColor1;
varying vec3 vColor;
varying float vOpacity;
void main() {
  gl_FragColor = vec4(vColor, vOpacity);
}
`,De=`
uniform float uGrow;
attribute float aBuildH;
varying vec3 vPosition;
varying vec2 vWaveXZ;
varying float vBuildH;
#include <fog_pars_vertex>
void main() {
  vPosition = position;
  // 每栋楼自身高度（worker 挤出时写入），上升流光按它做 0→1 归一化
  vBuildH = aBuildH;
  // 高度生长：z 是楼体的高度轴，按 uGrow 从地面往上长
  vec3 grown = position;
  grown.z *= uGrow;
  vWaveXZ = (modelMatrix * vec4(grown, 1.0)).xz;
  vec4 mvPosition = modelViewMatrix * vec4(grown, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`,Oe=`
uniform vec3 uBottom;
uniform vec3 uTop;
uniform float uMaxHeight;
uniform float uWaveR;
uniform float uWaveB;
uniform vec2 uWaveC;
uniform float uWaveOn;
uniform float uSweepR;
uniform float uSweepW;
uniform vec3 uSweepColor;
uniform float uSweepOn;
uniform float uRiseT;
uniform float uRiseOn;
uniform float uRiseSpeed;
uniform float uRiseWidth;
uniform vec3 uRiseColor;
varying vec3 vPosition;
varying vec2 vWaveXZ;
varying float vBuildH;
#include <fog_pars_fragment>
void main() {
  float t = clamp(vPosition.z / uMaxHeight, 0.0, 1.0);
  gl_FragColor = vec4(mix(uBottom, uTop, t), 1.0);
  #include <fog_fragment>
  // 扩散波：只让半径 R 以内的楼体露脸，换主题时从中心往外推开
  if (uWaveOn > 0.5) {
    float d = length(vWaveXZ - uWaveC);
    gl_FragColor.a *= 1.0 - smoothstep(uWaveR - uWaveB, uWaveR + uWaveB, d);
  }
  // 扫光：一条从中心向外扩散的光带，经过的楼体被提亮
  if (uSweepOn > 0.01) {
    float d = length(vWaveXZ - uWaveC);
    float band = 1.0 - smoothstep(0.0, uSweepW, abs(d - uSweepR));
    // 远处（已吃雾）的楼不加重，否则外圈会糊成一片白
    float fade = 1.0;
    #ifdef USE_FOG
      #ifdef FOG_EXP2
        fade = exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
      #else
        fade = 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
      #endif
    #endif
    gl_FragColor.rgb += uSweepColor * band * uSweepOn * fade;
  }
  // 上升流光：一条光带沿每栋楼自己的高度从地面爬到楼顶，循环往复。
  // 相位按楼体世界位置错开，成片楼群才有"波浪翻上去"的感觉，而不是整齐划一地闪。
  if (uRiseOn > 0.01) {
    float fadeUp = 1.0;
    #ifdef USE_FOG
      #ifdef FOG_EXP2
        fadeUp = exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
      #else
        fadeUp = 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
      #endif
    #endif
    // 局部高度 0→1（每栋楼自己的高度），矮楼高楼都是"底→顶"一遍
    float ht = clamp(vPosition.z / max(vBuildH, 0.001), 0.0, 1.0);
    // 全城同步：不加位置相位，所有楼体同一时刻处在同样的相对高度，整片墙一起往上爬
    float head = fract(uRiseT * uRiseSpeed);
    // 环形距离：楼顶与地面接成一条闭环，光带从顶出去的同时从底进来，流动不断档
    float dRise = abs(ht - head);
    dRise = min(dRise, 1.0 - dRise);
    // 高斯光带：越窄越像"一道光"，宽度由 uRiseWidth 控制
    float band = exp(-pow(dRise * uRiseWidth, 2.0));
    // 楼顶不亮：光带到顶前就收掉，顶部保持暗；
    // 底端靠上面的环形距离自然接续（头走掉时底部已经在亮），所以流动不断档
    band *= 1.0 - smoothstep(0.8, 0.96, ht);
    gl_FragColor.rgb += uRiseColor * band * uRiseOn * fadeUp;
  }
}
`,ke=`
attribute float aProgress;
varying float vProgress;
varying float vRibbonV;
#include <fog_pars_vertex>
void main() {
  vProgress = aProgress;
  vRibbonV = uv.y;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`,Ae=`
uniform vec3 lineColor;
uniform vec3 hiColor;
uniform float iTime;
uniform float uSpeed;
uniform float uPhase;
uniform float uCount;
uniform float uTail;
uniform float uOpacity;
uniform float uHi;      // 0/1 图例选中：整条线提亮
uniform float uBreath;  // 0..1 呼吸相位
varying float vProgress;
varying float vRibbonV;
#include <fog_pars_fragment>
void main() {
  float u = vProgress;
  float bestCore = 0.0;
  float bestTail = 0.0;
  for (int k = 0; k < 8; k++) {
    if (float(k) >= uCount) break;
    float head = fract(iTime * uSpeed + uPhase + float(k) / uCount);
    float ahead = fract(u - head);
    float behind = fract(head - u);
    float core = 1.0 - smoothstep(0.0, 0.05, ahead);
    float tailMask = 1.0 - smoothstep(uTail * 0.66, uTail, behind);
    float tail = exp(-behind * 6.5) * tailMask;
    bestCore = max(bestCore, core);
    bestTail = max(bestTail, tail);
  }
  vec3 col = mix(lineColor, hiColor, bestCore);
  // 选中：整条线往白里提 + 呼吸式加成；亮度冲过 1 之后由 bloom 接管，
  // 细线周围自然浮出一圈光晕，就是那条“描边”
  float pulse = uHi * (0.55 + 0.45 * uBreath);
  col = mix(col, vec3(1.0), pulse * 0.55);
  float boost = 1.0 + pulse * 1.9;
  // 底噪保持住整条线的存在感；横向再乘一道边缘衰减，
  // 让扁带两侧不是一个刀切硬边，而是往中间收的柔光（配合 bloom 会更像地面光带）
  float alpha = clamp(0.45 + bestTail * 0.6 + bestCore * 1.2, 0.0, 1.0);
  float edgeFade = smoothstep(0.0, 0.22, vRibbonV) * (1.0 - smoothstep(0.78, 1.0, vRibbonV));
  alpha *= edgeFade;
  // 不吃雾：远景线路保持亮度（材质也设了 fog: false，这里不再手动按雾气衰减）
  gl_FragColor = vec4(col * boost, alpha * uOpacity);
}
`,O=`
uniform float uWaveR;
uniform float uWaveB;
uniform vec2 uWaveC;
uniform float uWaveOn;
varying vec2 vWaveXZ;
`,je=`
  vWaveXZ = (modelMatrix * vec4(transformed, 1.0)).xz;`,k=`
            if (uWaveOn > 0.5) {
              float d = length(vWaveXZ - uWaveC);
              gl_FragColor.a *= 1.0 - smoothstep(uWaveR - uWaveB, uWaveR + uWaveB, d);
            }`,Me=(e,t=!1)=>`${t?`uniform float uGrow;
`:``}varying vec2 vWaveXZ;\n${e.replace(`#include <begin_vertex>`,`#include <begin_vertex>${t?`
  transformed.z *= uGrow;`:``}${je}`)}`,Ne=e=>`${O}${e.replace(`#include <dithering_fragment>`,`#include <dithering_fragment>${k}`)}`,Pe={class:`city-container`},Fe={class:`city-header`},Ie={class:`city-switch`},Le={class:`pd-cover`},Re=[`src`],ze={class:`pd-rank`},Be={class:`pd-head`},Ve={class:`pd-tags`},He={key:0},Ue={class:`pd-intro`},We={class:`pd-sub`},Ge={class:`pd-sec`},Ke={key:0,class:`pd-sec`},qe={key:1,class:`pd-sec`},Je={class:`pd-foot`},Ye={key:1,class:`metro-legend`},Xe={class:`ml-head`},Ze=[`onClick`],Qe=0,$e=0,et=`/3d/source/cs_poi.json`,tt=.1,nt=30,rt=1.1,it=.006,at=1.1,ot=6613247,st=16726802,ct=1.4,lt=40,ut=1.2,dt=1.6,ft=.45,pt=1800,mt=.04,ht=.12,gt=.055,_t=1.006,vt=.4,yt=8,bt=22,A=ve({__name:`index`,setup(ve){let{t:O}=me(),je=[16731469,16747008,3526911,65448,16711935,10320895,14548736,65280,16753920,16765952],k=[],A=null,xt=async()=>{let e=await(await fetch(et)).json();k=(Array.isArray(e.points)?e.points:[]).map((e,t)=>({...e,img:_e(e.img),lng:+(+e.lng+Qe).toFixed(6),lat:+(+e.lat+$e).toFixed(6),color:je[t%je.length],time:900+t*80,onMap:e.lat<=jn.north&&e.lat>=jn.south&&e.lng>=jn.west&&e.lng<=jn.east})),A=k.find(e=>e.name.indexOf(`橘子洲`)>=0&&e.onMap)||k.find(e=>e.onMap),A&&(A.hub=!0);let t=k.filter(e=>!e.onMap);t.length&&console.info(`[poi] 落在瓦片范围外的点位：`,t.map(e=>e.name).join(`、`))},j=c(null),M=c(null),St=e=>{M.value!==e&&(M.value=e,dn(e),mn(e))},Ct=()=>{M.value=null,dn(null),mn(null)},N=null,P=null,F=null,wt=0,Tt=!1,I=`dark`,Et=c([]),L=c(-1),Dt=e=>{L.value=L.value===e?-1:e,At()},Ot=null,kt=()=>{if(!N)return;let e=[],t=L.value;if(t>=0){let n=qt[t]||Ut[t];n&&e.push(n)}if(Ot){let t=Jt.find(e=>e.point===Ot);t&&e.push(t.obj)}e.length?N.setOutlineObjects(e):N.clearOutline()},At=kt,jt=c(!0),R=c(0),Mt=0,Nt={tiles:60,buildings:25,metro:15},Pt=0,Ft=0,It=!1,Lt=!1,Rt=!1,z=()=>{let e=Ft>0?Pt/Ft*Nt.tiles:0;Mt=Math.min(100,e+(It?Nt.buildings:0)+(Lt?Nt.metro:0))},zt=new E,B=new E,Bt=new E,V=new E,Vt=[],Ht=[],Ut=[],Wt=new pe,Gt=new E,Kt=new E;Wt.add(Gt,Kt);let qt=[],Jt=[],H=[],Yt=e=>{V.traverse(t=>{let n=t.material;if(!n||!(`blending`in n))return;let r=e?1:2;n.blending!==r&&(n.blending=r,n.needsUpdate=!0)})},U=null,Xt=(e,t)=>{let n=e.distanceTo(t)/3,r=new S().lerpVectors(e,t,1/3),i=new S().lerpVectors(e,t,2/3);return r.y+=n,i.y+=n,new be(e,r,i,t)},Zt=e=>Math.max(24,Math.round(e.getLength()*nt)),Qt=e=>{let t=e.getPoints(Zt(e)),n=[],r=[],i=new T;t.forEach((e,t)=>{i.setHSL(.552+t*4e-4,.95,.55),n.push(e.x,e.y,e.z),r.push(i.r,i.g,i.b)});let a=new _;a.setAttribute(`position`,new x(n,3)),a.setAttribute(`color`,new x(r,3));let o=new ne({vertexColors:!0,transparent:!0,opacity:.35});return new ae(a,o)},$t=e=>{let t=e.getPoints(Zt(e)),n=[],r=[],i=[];t.forEach((e,a)=>{n.push(e.x,e.y,e.z),r.push(a/(t.length-1)),i.push(a)});let a=Math.min(t.length,Math.max(4,Math.round(rt*nt))),o=new _;o.setAttribute(`position`,new x(n,3)),o.setAttribute(`index`,new x(r,1)),o.setAttribute(`current`,new x(i,1));let s=new w({uniforms:{iTime:{value:0},size:{value:8},uRange:{value:a},uTotal:{value:t.length},uColor:{value:new T(5232895)},uColor1:{value:new T(1994239)}},transparent:!0,depthTest:!0,blending:2,vertexShader:Te,fragmentShader:Ee});return Vt.push(s),new se(o,s)},en=e=>{let t=new y(.026,.05,at,12,1,!0),n=new w({uniforms:{uColor:{value:new T(e)},uTime:{value:0}},transparent:!0,depthTest:!1,depthWrite:!1,side:2,blending:2,fog:!1,vertexShader:`
      varying float vH;
      varying vec3 vN;
      void main() {
        vH = uv.y;
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,fragmentShader:`
      uniform vec3 uColor;
      uniform float uTime;
      varying float vH;
      varying vec3 vN;
      void main() {
        // 竖向渐隐：底强顶弱，底段最亮，往上一路融进夜色
        float fade = pow(1.0 - vH, 1.7) * 1.15 + 0.1;
        // 圆柱边缘更亮一点，避免从侧面看像一根实心棍
        float rim = 1.0 - abs(vN.x);
        float glow = 0.6 + 0.4 * smoothstep(0.0, 0.6, rim);
        // 一点点沿高度流动的呼吸，光柱才有"活"的感觉
        float flow = 0.5 + 0.5 * sin(uTime * 2.2 - vH * 6.0);
        gl_FragColor = vec4(uColor * (1.15 + 0.55 * flow), fade * glow);
      }
    `}),r=new D(t,n);return r.position.y=at/2-.08800000000000001,r.renderOrder=12,r.userData.pillarMat=n,r},tn={dur:2.6,from:.07,to:5.5,alpha:.62},nn=new te(1,1);nn.rotateX(-Math.PI/2);let rn=[],an=[],on=null,sn=null,cn=null,ln=()=>{let e=rn.length*2;if(!e)return null;let t=nn.clone(),n=new Float32Array(e*3),r=new Float32Array(e),i=new w({uniforms:{uTime:{value:0}},transparent:!0,depthTest:!1,depthWrite:!1,blending:2,side:2,vertexShader:`
      attribute vec3 aColor;
      attribute float aPhase;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vPhase;
      void main() {
        vUv = uv;
        vColor = aColor;
        vPhase = aPhase;
        vec4 mv = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          mv = instanceMatrix * mv;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * mv;
      }
    `,fragmentShader:`
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vPhase;
      void main() {
        // 平面边长 1 世界单位，uv 减中心就是世界半径
        float r = length(vUv - vec2(0.5));
        float p = fract(uTime / ${tn.dur.toFixed(1)} + vPhase);
        float e = 1.0 - pow(1.0 - p, 2.0);           // 起步快、尾巴慢，和原来 Quadratic.Out 一致
        float outer = ${tn.from.toFixed(3)} * (1.0 + ${(tn.to-1).toFixed(1)} * e);
        // 环带固定宽度、硬边：只在 1~2 像素内过渡，避免糊成一团，也避免锯齿闪烁
        float d = abs(r - outer);
        float w = 0.022;
        float aa = fwidth(r) * 1.5 + 0.0005;
        float band = 1.0 - smoothstep(w - aa, w + aa, d);
        float alpha = ${tn.alpha.toFixed(2)} * (1.0 - p) * band;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(vColor, alpha);
      }
    `}),a=new xe(t,i,e),o=new ie;return rn.forEach((e,t)=>{let i=new T(e.color);e.ids=[t*2,t*2+1];for(let s=0;s<2;s++){let c=t*2+s;o.position.set(e.x,.012,e.z),o.updateMatrix(),a.setMatrixAt(c,o.matrix),n[c*3]=i.r,n[c*3+1]=i.g,n[c*3+2]=i.b,r[c]=s*.5}}),t.setAttribute(`aColor`,new ye(n,3)),t.setAttribute(`aPhase`,new ye(r,1)),a.instanceMatrix.needsUpdate=!0,a.frustumCulled=!1,a.renderOrder=11,on=i,sn=t,cn=n,a},un=[],dn=e=>{let t=new T(st);an.forEach(n=>{let r=n.point===e?t:n.base;if(n.mat.uniforms.uColor.value.copy(r),cn&&n.spot.ids)for(let e of n.spot.ids)cn[e*3]=r.r,cn[e*3+1]=r.g,cn[e*3+2]=r.b});let n=sn&&sn.attributes.aColor;n&&(n.needsUpdate=!0)},fn=()=>{k.forEach((e,t)=>{if(!e.onMap)return;let n=N.projectToScene(e.lng,e.lat,tt),r=en(ot),i=r.userData.pillarMat;un.push(i);let a={x:n.x,z:n.z,color:ot};rn.push(a),an.push({point:e,mat:i,spot:a,base:new T(ot)});let o=document.createElement(`div`);o.className=`poi-card`,o.style.setProperty(`--poi`,`#`+new T(e.color).getHexString());let s=[e.level,e.score?e.score+`分`:``,e.price].filter(Boolean).join(` · `);o.innerHTML=`<span class="poi-rank"><b>`+String(e.rank).padStart(2,`0`)+`</b></span><div class="poi-thumb"><img src="`+e.img+`" alt="" draggable="false"></div><div class="poi-body"><div class="poi-name">`+e.name+`</div><div class="poi-meta">`+s+`</div></div>`;let c=N.createText({element:o,className:`poi-card`,type:`3ds`});o.style.cursor=`pointer`,o.addEventListener(`click`,t=>{t.stopPropagation(),St(e)}),c.scale.set(it,it,it),c.position.set(0,1.1400000000000001,0);let l=new C({transparent:!0,opacity:0,depthWrite:!1,depthTest:!1}),u=new D(new ee(.22,10,8),l);u.position.y=.45;let d=new D(new le(.24,24),l);d.rotation.x=-Math.PI/2,d.position.y=-.08800000000000001,u.renderOrder=20,d.renderOrder=20;let f=new E;f.add(r),f.add(u),f.add(d),f.add(c),f.position.copy(n),f.userData={pillar:r,tip:c,point:e,hitBall:u,hitDisc:d},zt.add(f);let p={scene:!1,card:!1},m=()=>{p.scene||p.card?(Ot=e,j.value&&(j.value.style.cursor=`pointer`)):Ot===e&&(Ot=null,j.value&&(j.value.style.cursor=``)),kt()};f.on(`hover`,()=>{p.scene=!0,m()},()=>{p.scene=!1,m()}),f.on(`click`,()=>St(e)),o.addEventListener(`mouseenter`,()=>{p.card=!0,m()}),o.addEventListener(`mouseleave`,()=>{p.card=!1,m()});let h=new D(new y(.05,.05,at,16,1,!1),new C({color:16777215}));h.position.y=at/2-.08800000000000001;let g=new D(new he(.17,.26,40),new C({color:16777215}));g.rotation.x=-Math.PI/2,g.position.y=.012;let _=new E;_.add(h),_.add(g),_.position.copy(n),Kt.add(_),Jt.push({point:e,obj:_})});let e=ln();e&&zt.add(e),P.add(zt)},pn=()=>{for(let e=B.children.length-1;e>=0;e--){let t=B.children[e];if(B.remove(t),t.geometry?.dispose(),t.material){let e=Vt.indexOf(t.material);e>=0&&Vt.splice(e,1),t.material.dispose()}}},mn=e=>{if(pn(),B.parent||P.add(B),!e){B.visible=!1;return}let t=N.projectToScene(e.lng,e.lat,tt);k.forEach(n=>{if(n===e||!n.onMap)return;let r=N.projectToScene(n.lng,n.lat,tt),i=Xt(r,t);B.add(Qt(i)),B.add($t(i))}),B.visible=I===`dark`},hn=new de(0,0),gn=()=>({uWaveR:{value:lt},uWaveB:{value:ut},uWaveC:{value:hn},uWaveOn:{value:0}}),W={dark:gn(),sat:gn()},G={sci:gn(),real:gn()},_n=new T(729649),vn=new T(13230830),yn=new T,bn=new T,xn={heightScale:.004,minHeight:.05,maxHeight:.9},Sn={delay:.5,duration:1.6},K={color:16777215,width:2,radius:44,duration:3,interval:4,intensity:.5},Cn={value:0},q={uSweepR:{value:0},uSweepW:{value:K.width},uSweepColor:{value:new T(K.color)},uSweepOn:{value:0}},wn={color:8384767,speed:.22,width:15,intensity:.7},J={uRiseT:{value:0},uRiseOn:{value:0},uRiseSpeed:{value:wn.speed},uRiseWidth:{value:wn.width},uRiseColor:{value:new T(wn.color)}},Tn=(()=>{let e=new w({uniforms:ge.merge([Se.fog,{uBottom:{value:new T(725088)},uTop:{value:new T(2795716)},uMaxHeight:{value:xn.maxHeight}}]),fog:!0,side:2,depthWrite:!0,transparent:!0,vertexShader:De,fragmentShader:Oe});return e.uniforms.uWaveR=G.sci.uWaveR,e.uniforms.uWaveB=G.sci.uWaveB,e.uniforms.uWaveC=G.sci.uWaveC,e.uniforms.uWaveOn=G.sci.uWaveOn,e.uniforms.uGrow=Cn,e.uniforms.uSweepR=q.uSweepR,e.uniforms.uSweepW=q.uSweepW,e.uniforms.uSweepColor=q.uSweepColor,e.uniforms.uSweepOn=q.uSweepOn,e.uniforms.uRiseT=J.uRiseT,e.uniforms.uRiseOn=J.uRiseOn,e.uniforms.uRiseSpeed=J.uRiseSpeed,e.uniforms.uRiseWidth=J.uRiseWidth,e.uniforms.uRiseColor=J.uRiseColor,e})(),En=new re({color:10134703,roughness:.85,metalness:.06,fog:!0,side:2,transparent:!0});En.onBeforeCompile=e=>{e.uniforms.uWaveR=G.real.uWaveR,e.uniforms.uWaveB=G.real.uWaveB,e.uniforms.uWaveC=G.real.uWaveC,e.uniforms.uWaveOn=G.real.uWaveOn,e.uniforms.uGrow=Cn,e.vertexShader=Me(e.vertexShader,!0),e.fragmentShader=Ne(e.fragmentShader)};let Y=null,X=null,Dn=()=>{U=new Worker(new URL(`/threejs-web-vue/assets/buildings.worker-DBVwMc9l.js`,``+import.meta.url),{type:`module`}),U.postMessage({url:`/3d/source/cs_city_full.json`,center:[112.96,28.195],worldScale:.0012,heightScale:xn.heightScale,minHeight:xn.minHeight,maxHeight:xn.maxHeight}),U.onmessage=e=>{let t=e.data;if(Tt||!t||t.error){U?.terminate(),U=null;return}let n=new _;if(n.setAttribute(`position`,new b(new Float32Array(t.position),3)),n.setAttribute(`normal`,new b(new Float32Array(t.normal),3)),t.uv&&n.setAttribute(`uv`,new b(new Float32Array(t.uv),2)),t.buildH&&n.setAttribute(`aBuildH`,new b(new Float32Array(t.buildH),1)),t.index){let e=t.indexType===`uint32`?Uint32Array:Uint16Array;n.setIndex(new b(new e(t.index),1))}Y=new D(n,Tn),X=new D(n,En),[Y,X].forEach((e,t)=>{e.rotateX(-Math.PI/2),e.renderOrder=t+1,Bt.add(e)}),Y.visible=I===`dark`,X.visible=I===`sat`,P.add(Bt),It=!0,z(),U.terminate(),U=null},U.onerror=e=>{console.error(`[building worker]`,e),It=!0,z(),U?.terminate(),U=null}},On=async()=>{let e=await(await fetch(`/3d/source/cs_dt.json`)).json();if(Tt)return;let t=[],n=new Map;if(Et.value=[],Ut.length=0,qt.length=0,H.length=0,Gt.clear(),(e.l||[]).forEach((r,i)=>{let a=(r.st||[]).map(e=>{let[t,r]=String(e.sl).split(`,`).map(Number);if(Number.isNaN(t)||Number.isNaN(r))return null;let[a,o]=N.gcj02ToWgs84(t,r),{x:s,y:c}=N.projectPlane(a,o);if(e.n){let t=e.n+`@`+Math.round(s*2)+`,`+Math.round(c*2),r=n.get(t);r?r.lines.add(i):n.set(t,{name:e.n,x:s,y:c,lines:new Set([i])})}return new S(s,mt,-c)}).filter(Boolean);if(a.length<2)return;let o=new g(a,!1,`catmullrom`,.1),s=Math.max(60,Math.min(1600,Math.round(o.getLength()/.05))),c=o.getPoints(s),l=N.ribbonGeometry(c,gt,!1,mt);if(!l)return;let u=l.getAttribute(`uv`),d=new Float32Array(u.count);for(let e=0;e<u.count;e++)d[e]=u.getX(e);l.setAttribute(`aProgress`,new b(d,1));let f=new w({uniforms:{lineColor:{value:new T(`#`+r.cl)},hiColor:{value:new T(16777215)},iTime:{value:0},uSpeed:{value:.18},uPhase:{value:i/Math.max(1,e.l.length)},uCount:{value:2},uTail:{value:.5},uOpacity:{value:.95},uHi:{value:0},uBreath:{value:0}},fog:!1,transparent:!0,depthWrite:!1,depthTest:!1,blending:2,vertexShader:ke,fragmentShader:Ae});f.userData.legendIndex=Et.value.length,Et.value.push({name:r.ln,color:`#`+r.cl}),Ht.push(f);let p=new D(l,f);p.renderOrder=8,p.userData.legendIndex=f.userData.legendIndex,Ut.push(p),V.add(p);let m=new ce(o,180,.045,4,!1),h=new D(m,new C({color:16777215}));h.userData.legendIndex=f.userData.legendIndex,Gt.add(h),qt.push(h),t.push(...a)}),t.length){let e=new _().setFromPoints(t),n=new se(e,new oe({color:16777215,size:.06,sizeAttenuation:!0,transparent:!0,opacity:.9,depthTest:!1}));n.renderOrder=9,V.add(n)}n.forEach(({name:e,x:t,y:n,lines:r})=>{let i=r.size>1,a=document.createElement(`div`);a.className=i?`metro-hub`:`metro-tip`,i?(a.title=e+`（换乘站）`,a.innerHTML=`<i>⇄</i><span>`+e+`</span>`):a.innerText=e;let o=N.createText({element:a,className:a.className,type:`3ds`}),s=i?.008:.006;o.scale.set(s,s,s),o.position.set(t,ht,-n),H.push({label:o,base:s,lines:r,k:1}),V.add(o)}),P.add(V),Lt=!0,z()},Z={dark:{dir:`/tiles-ofm`,zoom:14,xMin:13324,xMax:13343,yMin:6843,yMax:6859,ext:`.webp`,opacity:.95},sat:{dir:`/tiles-sat`,zoom:14,xMin:13324,xMax:13343,yMin:6843,yMax:6859,ext:`.webp`,opacity:1}},kn=(e,t)=>e/2**t*360-180,An=(e,t)=>180/Math.PI*Math.atan(Math.sinh(Math.PI-2*Math.PI*e/2**t)),jn={west:kn(Z.dark.xMin,Z.dark.zoom),east:kn(Z.dark.xMax+1,Z.dark.zoom),north:An(Z.dark.yMin,Z.dark.zoom),south:An(Z.dark.yMax+1,Z.dark.zoom)},Mn={},Nn=e=>{let{zoom:t,xMin:n,xMax:r,yMin:i,yMax:a,dir:o,ext:s,opacity:c}=Z[e],l=new v,u=new E,d=W[e],f=0,p=e===`dark`;u.userData.ready=!1;let m=()=>{--f,p&&(Pt+=1,z()),f<=0&&(u.userData.ready=!0)},h=(e,t)=>N.projectPlane(e,t),g=jn;for(let e=n;e<=r;e++){let n=kn(e,t),r=kn(e+1,t),ee=Math.max(n,g.west),_=Math.min(r,g.east);if(!(_<=ee))for(let v=i;v<=a;v++){let i=An(v,t),a=An(v+1,t),ne=Math.min(i,g.north),re=Math.max(a,g.south);if(ne<=re)continue;let ie=h(ee,re),y=h(_,ne),b=y.x-ie.x,ae=y.y-ie.y,oe=(ee-n)/(r-n),se=(_-n)/(r-n),x=(re-a)/(i-a),S=(ne-a)/(i-a);f+=1,p&&(Ft+=1);let ce=l.load(`${o}/${t}/${e}_${v}${s}`,m,void 0,m);ce.colorSpace=ue;let le=new C({map:ce,transparent:!0,opacity:c,depthWrite:!1,fog:!0});le.onBeforeCompile=e=>{e.uniforms.uWaveR=d.uWaveR,e.uniforms.uWaveB=d.uWaveB,e.uniforms.uWaveC=d.uWaveC,e.uniforms.uWaveOn=d.uWaveOn,e.vertexShader=Me(e.vertexShader),e.fragmentShader=Ne(e.fragmentShader)};let de=new te(b*_t,ae*_t);if(oe>0||se<1||x>0||S<1){let e=de.attributes.uv;for(let t=0;t<e.count;t++)e.setXY(t,oe+(se-oe)*e.getX(t),x+(S-x)*e.getY(t));e.needsUpdate=!0}let w=new D(de,le);w.rotateX(-Math.PI/2),w.position.set((ie.x+y.x)/2,.02,-(ie.y+y.y)/2),u.add(w)}}return P.add(u),u.renderOrder=0,Mn[e]=u,f<=0&&(u.userData.ready=!0),u},Pn=c(!1),Q=null,$=null,Fn=e=>{yn.copy(_n).lerp(vn,e),P.background&&P.background.isColor&&P.background.copy(yn)},In=()=>{P.fog&&(P.fog.near=yt,P.fog.far=bt)},Ln=e=>{P.fog&&P.fog.color&&(bn.copy(_n).lerp(vn,e),P.fog.color.copy(bn))},Rn=()=>{if(!Q)return;let e=Q.next===`sat`;I=Q.next,Pn.value=e;for(let e of[`dark`,`sat`])W[e].uWaveR.value=lt,W[e].uWaveOn.value=0;for(let e of[`sci`,`real`])G[e].uWaveR.value=lt,G[e].uWaveOn.value=0;Fn(+!!e),In(),Ln(+!!e),V.visible=!0,B.visible=!e&&!!M.value,Yt(e),N.bloomPass&&(e?($=null,N.bloomPass.strength=0,N.bloomPass.enabled=!1):(N.bloomPass.enabled=!0,$={from:N.bloomPass.strength??0,to:vt,t:0})),Q=null},zn=e=>{if(!N||!P||(Q&&Rn(),e===I))return;let t=e===`sat`;t&&!Mn.sat&&Nn(`sat`);let n=Mn[t?`sat`:`dark`],r=Mn[t?`dark`:`sat`];if(!n||!r)return;if(Pn.value=t,n.visible=!0,n.renderOrder=-1,r.visible=!0,r.renderOrder=-2,W.sat.uWaveOn.value=+!!t,W.dark.uWaveOn.value=+!t,W.sat.uWaveR.value=0,W.dark.uWaveR.value=0,Y&&X){let e=t?X:Y,n=t?Y:X;e.visible=!0,n.visible=!0,e.renderOrder=2,n.renderOrder=1,G.real.uWaveOn.value=+!!t,G.sci.uWaveOn.value=+!t,G.real.uWaveR.value=0,G.sci.uWaveR.value=0}N.dirLight&&(N.dirLight.intensity=t?1.15:.5),N.ambLight&&(N.ambLight.intensity=t?.85:.5),t&&(B.visible=!1),Yt(t),document.body.classList.toggle(`cm-sat`,t);let i=!1;if(t&&N.bloomPass){let e=N.bloomPass,t=e.enabled?e.strength??vt:0;e.enabled=!0,t>.001?($={from:t,to:0,t:0},i=!0):(e.strength=0,e.enabled=!1)}Q={next:e,t:0,waitBloom:i,waiting:!n.userData.ready}},Bn=e=>{if(!Q)return;if(Q.waitBloom){if($)return;Q.waitBloom=!1,Q.t=0}let t=Mn[Q.next===`sat`?`sat`:`dark`];if(Q.waiting){if(!t||!t.userData.ready)return;Q.waiting=!1,Q.t=0}Q.t=Math.min(1,Q.t+Math.min(e,.05)/ct);let n=Q.t**+dt,r=lt*n;W.dark.uWaveR.value=r,W.sat.uWaveR.value=r,G.sci.uWaveR.value=r,G.real.uWaveR.value=r;let i=Q.next===`sat`;Fn(i?n:1-n),Ln(i?n:1-n),Q.t>=1&&Rn()},Vn=e=>{if(!$||!N?.bloomPass)return;let t=N.bloomPass;$.t=Math.min(1,$.t+Math.min(e,.05)/ft);let n=$.t*$.t*(3-2*$.t);t.strength=$.from+($.to-$.from)*n,$.t>=1&&(t.strength=$.to,t.enabled=$.to>0,$=null)},Hn=0,Un=0,Wn=e=>1-(1-e)**3,Gn=e=>{if(!Rt)return;Hn+=e;let t=pt/1e3+Sn.delay,n=Math.min(1,Math.max(0,(Hn-t)/Sn.duration));if(Cn.value=Wn(n),I===`dark`&&n>=1){J.uRiseT.value=Hn,J.uRiseOn.value=wn.intensity,Un+=e;let t=Un%K.interval;t<K.duration?(q.uSweepOn.value=K.intensity,q.uSweepR.value=K.radius*(t/K.duration)):q.uSweepOn.value=0}else q.uSweepOn.value=0,J.uRiseOn.value=0},Kn=e=>{wt+=e;for(let e=0;e<un.length;e++)un[e].uniforms.uTime.value=wt;if(on&&(on.uniforms.uTime.value=wt),N&&N.outlinePass&&(N.outlinePass.renderCamera=F),H.length){let t=L.value;for(let n=0;n<H.length;n++){let r=H[n],i=t>=0&&r.lines.has(t)?2.2:1;r.k+=(i-r.k)*Math.min(1,e*8),r.k!==r.applied&&(r.label.scale.setScalar(r.base*r.k),r.applied=r.k)}}if(jt.value){let t=Math.min(1,e*6),n=R.value;R.value=Math.max(n,n+(Mt-n)*t),Mt<100&&R.value>70&&(R.value+=(98.7-R.value)*Math.min(1,e*.6)),R.value>100&&(R.value=100),Mt>=100&&R.value>=99.5&&(R.value=100,jt.value=!1,!Rt&&N&&F&&(Rt=!0,N.flyTo(F.position,{x:0,y:6,z:10},1800)))}if(!P)return;Gn(e),Bn(e),Vn(e),Vt.forEach(e=>{e.uniforms.iTime.value=wt});let t=L.value;Ht.forEach(e=>{e.uniforms.iTime.value=wt;let n=e.userData.legendIndex===t;e.uniforms.uOpacity.value=t>=0?n?1:.4:.95})};return r(async()=>{N=new Ce(j.value,{mode:``,bgColor:729649,environment:!1,shadowMapEnabled:!1,floor:{enabled:!1},fog:{enabled:!0,color:729649,near:8,far:22},ambLight:{enabled:!0,color:4210752,intensity:.5},dirLight:{enabled:!0,color:16777215,intensity:.5,position:{x:0,y:30,z:50}},control:{enabled:!0,enableDamping:!0,dampingFactor:.3,zoomSpeed:2,minDistance:1,maxDistance:16,minPolarAngle:-Math.PI/2,maxPolarAngle:Math.PI/2.2,panLimit:{enabled:!0,min:{x:-10,z:-10},max:{x:20,z:10}}},geo:{center:[112.96,28.195],worldScale:.0012},postProcessing:{enabled:!0,smaa:{enabled:!0},gtao:{enabled:!0},bloom:{enabled:!0,strength:.4,radius:.35,threshold:.4},vignette:{enabled:!0,darkness:.75,offset:1.6},film:{enabled:!1},bokeh:{enabled:!1},outline:{enabled:!0,edgeStrength:3.4,edgeGlow:.2,edgeThickness:1.2,pulsePeriod:3,visibleEdgeColor:new T(8387026),hiddenEdgeColor:new T(8387026)}}}),P=N.scene,F=N.camera,F.position.set(0,34,30),N.outlinePass&&(N.outlinePass.renderScene=Wt);try{await xt()}catch(e){console.warn(`[poi] 点位数据加载失败`,e)}fn(),mn(null),A&&St(A),Nn(`dark`),Dn(),On().finally(()=>{Lt=!0,z()}),N.animateCallback=Kn,N.start()}),t(()=>{Tt=!0,document.body.classList.remove(`cm-sat`),U?.terminate(),U=null,Wt.traverse(e=>{e.isMesh&&(e.geometry?.dispose(),e.material?.dispose())}),Wt.clear(),qt.length=0,N&&=(N.clear(),null),P=null,F=null}),(t,r)=>(n(),f(`div`,Pe,[p(`div`,{ref_key:`container`,ref:j,class:`city-canvas-wrap`},null,512),m(we,{visible:jt.value,progress:R.value,brand:`CITY MAP`,title:s(O)(`cityMap.loadingTitle`),status:s(O)(`cityMap.loadingStatus`),accent:`#4fd1ff`,accent2:`#7cf7c4`},null,8,[`visible`,`progress`,`title`,`status`]),p(`div`,Fe,[p(`h3`,null,o(s(O)(`cityMap.headerTitle`)),1),p(`span`,null,o(s(O)(`cityMap.headerSub`)),1)]),p(`div`,Ie,[p(`button`,{class:a([`theme-btn`,Pn.value?`is-sat`:`is-dark`]),onClick:r[0]||=e=>zn(Pn.value?`dark`:`sat`)},o(Pn.value?s(O)(`cityMap.darkBg`):s(O)(`cityMap.satBg`)),3)]),M.value?(n(),l(fe,{key:0,class:`poi-detail`,"thumb-color":`rgba(79, 209, 255, 0.32)`,"thumb-hover-color":`rgba(79, 209, 255, 0.9)`},{default:e(()=>[p(`button`,{class:`pd-close`,onClick:Ct},`×`),p(`div`,Le,[p(`img`,{src:M.value.img,alt:``},null,8,Re),p(`span`,ze,`TOP `+o(M.value.rank),1)]),p(`div`,Be,[p(`h4`,null,o(M.value.name),1),p(`div`,Ve,[M.value.level?(n(),f(`span`,He,o(M.value.level),1)):u(``,!0),p(`span`,null,o(s(O)(`cityMap.score`,{n:M.value.score})),1),p(`span`,null,o(M.value.price),1)]),p(`p`,Ue,o(M.value.intro),1),p(`p`,We,o(s(O)(`cityMap.comments`,{n:M.value.comments}))+` · `+o(M.value.open),1)]),p(`section`,Ge,[p(`h5`,null,o(s(O)(`cityMap.features`)),1),p(`p`,null,o(M.value.features),1)]),M.value.plays&&M.value.plays.length?(n(),f(`section`,Ke,[p(`h5`,null,o(s(O)(`cityMap.plays`)),1),p(`ul`,null,[(n(!0),f(d,null,h(M.value.plays,e=>(n(),f(`li`,{key:e},o(e),1))),128))])])):u(``,!0),M.value.foods&&M.value.foods.length?(n(),f(`section`,qe,[p(`h5`,null,o(s(O)(`cityMap.foods`)),1),p(`ul`,null,[(n(!0),f(d,null,h(M.value.foods,e=>(n(),f(`li`,{key:e},o(e),1))),128))])])):u(``,!0),p(`div`,Je,o(s(O)(`cityMap.addr`,{addr:M.value.addr})),1)]),_:1})):u(``,!0),Et.value.length?(n(),f(`div`,Ye,[p(`div`,Xe,o(s(O)(`cityMap.metroTitle`)),1),(n(!0),f(d,null,h(Et.value,(e,t)=>(n(),f(`button`,{key:e.name,class:a([`ml-item`,{active:L.value===t}]),style:i({"--line":e.color}),onClick:e=>Dt(t)},[r[1]||=p(`i`,{class:`ml-bar`},null,-1),p(`span`,null,o(e.name),1)],14,Ze))),128))])):u(``,!0)]))}},[[`__scopeId`,`data-v-789f30a2`]]);export{A as default};