import{B as e,F as t,Gt as n,Ht as r,I as i,R as a,Wt as o,a as s,d as c,et as l,f as u,lt as d,m as f,p,t as m,y as h}from"./_plugin-vue_export-helper-DwdOwMIf.js";import{n as g,t as _}from"./SceneView-CgIuYkkb.js";import{t as ee}from"./SceneLoading-DmkJJK9c.js";import{Fr as v,H as y,Hr as te,Jt as b,Kr as x,Tr as ne,Ua as re,Un as ie,V as S,Vn as ae,X as oe,Z as se,Za as ce,_r as le,da as ue,et as C,fa as w,gr as T,hn as de,ht as fe,ia as pe,in as E,io as me,l as he,la as ge,mo as _e,po as ve,qr as ye,t as be,vn as xe,wa as Se,yt as Ce}from"./index-C9eyLvoG.js";import"./tween.esm-CcBy3dmj.js";var we=`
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
`,Te=`
uniform vec3 uColor;
uniform vec3 uColor1;
varying vec3 vColor;
varying float vOpacity;
void main() {
  gl_FragColor = vec4(vColor, vOpacity);
}
`,Ee=`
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
`,De=`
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
`,Oe=`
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
`,ke=`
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
`,Ae=`
uniform float uWaveR;
uniform float uWaveB;
uniform vec2 uWaveC;
uniform float uWaveOn;
varying vec2 vWaveXZ;
`,D=`
  vWaveXZ = (modelMatrix * vec4(transformed, 1.0)).xz;`,O=`
            if (uWaveOn > 0.5) {
              float d = length(vWaveXZ - uWaveC);
              gl_FragColor.a *= 1.0 - smoothstep(uWaveR - uWaveB, uWaveR + uWaveB, d);
            }`,je=(e,t=!1)=>`${t?`uniform float uGrow;
`:``}varying vec2 vWaveXZ;\n${e.replace(`#include <begin_vertex>`,`#include <begin_vertex>${t?`
  transformed.z *= uGrow;`:``}${D}`)}`,Me=e=>`${Ae}${e.replace(`#include <dithering_fragment>`,`#include <dithering_fragment>${O}`)}`,Ne={class:`city-container`},Pe={class:`city-switch`},Fe={class:`pd-cover`},Ie=[`src`],Le={class:`pd-rank`},Re={class:`pd-head`},ze={class:`pd-tags`},Be={key:0},Ve={class:`pd-intro`},He={class:`pd-sub`},Ue={class:`pd-sec`},We={key:0,class:`pd-sec`},Ge={key:1,class:`pd-sec`},Ke={class:`pd-foot`},qe={key:1,class:`metro-legend`},Je=[`onClick`],Ye=0,Xe=0,Ze=`/3d/source/cs_poi.json`,Qe=.1,$e=30,et=1.1,tt=.006,nt=1.1,rt=6613247,it=16726802,at=1.4,ot=40,st=1.2,ct=1.6,lt=.45,ut=1800,dt=.04,ft=.12,pt=.055,mt=1.006,ht=.4,gt=8,_t=22,vt=m({__name:`index`,setup(m){let Ae=[16731469,16747008,3526911,65448,16711935,10320895,14548736,65280,16753920,16765952],D=[],O=null,vt=async()=>{let e=await(await fetch(Ze)).json();D=(Array.isArray(e.points)?e.points:[]).map((e,t)=>({...e,img:be(e.img),lng:+(+e.lng+Ye).toFixed(6),lat:+(+e.lat+Xe).toFixed(6),color:Ae[t%Ae.length],time:900+t*80,onMap:e.lat<=En.north&&e.lat>=En.south&&e.lng>=En.west&&e.lng<=En.east})),O=D.find(e=>e.name.indexOf(`橘子洲`)>=0&&e.onMap)||D.find(e=>e.onMap),O&&(O.hub=!0);let t=D.filter(e=>!e.onMap);t.length&&console.info(`[poi] 落在瓦片范围外的点位：`,t.map(e=>e.name).join(`、`))},k=d(null),A=d(null),yt=e=>{A.value!==e&&(A.value=e,on(e),ln(e))},bt=()=>{A.value=null,on(null),ln(null)},j=null,M=null,N=null,xt=0,St=!1,P=`dark`,Ct=d([]),F=d(-1),wt=e=>{F.value=F.value===e?-1:e,Et()},I=null,Tt=()=>{if(!j)return;let e=[],t=F.value;if(t>=0){let n=Ut[t]||zt[t];n&&e.push(n)}if(I){let t=Wt.find(e=>e.point===I);t&&e.push(t.obj)}e.length?j.setOutlineObjects(e):j.clearOutline()},Et=Tt,Dt=d(!0),L=d(0),Ot=0,kt={tiles:60,buildings:25,metro:15},At=0,jt=0,Mt=!1,Nt=!1,Pt=!1,R=()=>{let e=jt>0?At/jt*kt.tiles:0;Ot=Math.min(100,e+(Mt?kt.buildings:0)+(Nt?kt.metro:0))},Ft=new E,z=new E,It=new E,B=new E,Lt=[],Rt=[],zt=[],Bt=new ue,Vt=new E,Ht=new E;Bt.add(Vt,Ht);let Ut=[],Wt=[],V=[],Gt=e=>{B.traverse(t=>{let n=t.material;if(!n||!(`blending`in n))return;let r=e?1:2;n.blending!==r&&(n.blending=r,n.needsUpdate=!0)})},H=null,Kt=(e,t)=>{let n=e.distanceTo(t)/3,r=new _e().lerpVectors(e,t,1/3),i=new _e().lerpVectors(e,t,2/3);return r.y+=n,i.y+=n,new fe(e,r,i,t)},qt=e=>Math.max(24,Math.round(e.getLength()*$e)),Jt=e=>{let t=e.getPoints(qt(e)),n=[],r=[],i=new C;t.forEach((e,t)=>{i.setHSL(.552+t*4e-4,.95,.55),n.push(e.x,e.y,e.z),r.push(i.r,i.g,i.b)});let a=new y;a.setAttribute(`position`,new b(n,3)),a.setAttribute(`color`,new b(r,3));let o=new ie({vertexColors:!0,transparent:!0,opacity:.35});return new ae(a,o)},Yt=e=>{let t=e.getPoints(qt(e)),n=[],r=[],i=[];t.forEach((e,a)=>{n.push(e.x,e.y,e.z),r.push(a/(t.length-1)),i.push(a)});let a=Math.min(t.length,Math.max(4,Math.round(et*$e))),o=new y;o.setAttribute(`position`,new b(n,3)),o.setAttribute(`index`,new b(r,1)),o.setAttribute(`current`,new b(i,1));let s=new w({uniforms:{iTime:{value:0},size:{value:8},uRange:{value:a},uTotal:{value:t.length},uColor:{value:new C(5232895)},uColor1:{value:new C(1994239)}},transparent:!0,depthTest:!0,blending:2,vertexShader:we,fragmentShader:Te});return Lt.push(s),new x(o,s)},Xt=e=>{let t=new Ce(.026,.05,nt,12,1,!0),n=new w({uniforms:{uColor:{value:new C(e)},uTime:{value:0}},transparent:!0,depthTest:!1,depthWrite:!1,side:2,blending:2,fog:!1,vertexShader:`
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
    `}),r=new T(t,n);return r.position.y=nt/2-.08800000000000001,r.renderOrder=12,r.userData.pillarMat=n,r},Zt={dur:2.6,from:.07,to:5.5,alpha:.62},Qt=new te(1,1);Qt.rotateX(-Math.PI/2);let $t=[],en=[],tn=null,nn=null,U=null,rn=()=>{let e=$t.length*2;if(!e)return null;let t=Qt.clone(),n=new Float32Array(e*3),r=new Float32Array(e),i=new w({uniforms:{uTime:{value:0}},transparent:!0,depthTest:!1,depthWrite:!1,blending:2,side:2,vertexShader:`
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
        float p = fract(uTime / ${Zt.dur.toFixed(1)} + vPhase);
        float e = 1.0 - pow(1.0 - p, 2.0);           // 起步快、尾巴慢，和原来 Quadratic.Out 一致
        float outer = ${Zt.from.toFixed(3)} * (1.0 + ${(Zt.to-1).toFixed(1)} * e);
        // 环带固定宽度、硬边：只在 1~2 像素内过渡，避免糊成一团，也避免锯齿闪烁
        float d = abs(r - outer);
        float w = 0.022;
        float aa = fwidth(r) * 1.5 + 0.0005;
        float band = 1.0 - smoothstep(w - aa, w + aa, d);
        float alpha = ${Zt.alpha.toFixed(2)} * (1.0 - p) * band;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(vColor, alpha);
      }
    `}),a=new xe(t,i,e),o=new v;return $t.forEach((e,t)=>{let i=new C(e.color);e.ids=[t*2,t*2+1];for(let s=0;s<2;s++){let c=t*2+s;o.position.set(e.x,.012,e.z),o.updateMatrix(),a.setMatrixAt(c,o.matrix),n[c*3]=i.r,n[c*3+1]=i.g,n[c*3+2]=i.b,r[c]=s*.5}}),t.setAttribute(`aColor`,new de(n,3)),t.setAttribute(`aPhase`,new de(r,1)),a.instanceMatrix.needsUpdate=!0,a.frustumCulled=!1,a.renderOrder=11,tn=i,nn=t,U=n,a},an=[],on=e=>{let t=new C(it);en.forEach(n=>{let r=n.point===e?t:n.base;if(n.mat.uniforms.uColor.value.copy(r),U&&n.spot.ids)for(let e of n.spot.ids)U[e*3]=r.r,U[e*3+1]=r.g,U[e*3+2]=r.b});let n=nn&&nn.attributes.aColor;n&&(n.needsUpdate=!0)},sn=()=>{D.forEach((e,t)=>{if(!e.onMap)return;let n=j.projectToScene(e.lng,e.lat,Qe),r=Xt(rt),i=r.userData.pillarMat;an.push(i);let a={x:n.x,z:n.z,color:rt};$t.push(a),en.push({point:e,mat:i,spot:a,base:new C(rt)});let o=document.createElement(`div`);o.className=`poi-card`,o.style.setProperty(`--poi`,`#`+new C(e.color).getHexString());let s=[e.level,e.score?e.score+`分`:``,e.price].filter(Boolean).join(` · `);o.innerHTML=`<span class="poi-rank"><b>`+String(e.rank).padStart(2,`0`)+`</b></span><div class="poi-thumb"><img src="`+e.img+`" alt="" draggable="false"></div><div class="poi-body"><div class="poi-name">`+e.name+`</div><div class="poi-meta">`+s+`</div></div>`;let c=j.createText({element:o,className:`poi-card`,type:`3ds`});o.style.cursor=`pointer`,o.addEventListener(`click`,t=>{t.stopPropagation(),yt(e)}),c.scale.set(tt,tt,tt),c.position.set(0,1.1400000000000001,0);let l=new le({transparent:!0,opacity:0,depthWrite:!1,depthTest:!1}),u=new T(new Se(.22,10,8),l);u.position.y=.45;let d=new T(new se(.24,24),l);d.rotation.x=-Math.PI/2,d.position.y=-.08800000000000001,u.renderOrder=20,d.renderOrder=20;let f=new E;f.add(r),f.add(u),f.add(d),f.add(c),f.position.copy(n),f.userData={pillar:r,tip:c,point:e,hitBall:u,hitDisc:d},Ft.add(f);let p={scene:!1,card:!1},m=()=>{p.scene||p.card?(I=e,k.value&&(k.value.style.cursor=`pointer`)):I===e&&(I=null,k.value&&(k.value.style.cursor=``)),Tt()};f.on(`hover`,()=>{p.scene=!0,m()},()=>{p.scene=!1,m()}),f.on(`click`,()=>yt(e)),o.addEventListener(`mouseenter`,()=>{p.card=!0,m()}),o.addEventListener(`mouseleave`,()=>{p.card=!1,m()});let h=new T(new Ce(.05,.05,nt,16,1,!1),new le({color:16777215}));h.position.y=nt/2-.08800000000000001;let g=new T(new pe(.17,.26,40),new le({color:16777215}));g.rotation.x=-Math.PI/2,g.position.y=.012;let _=new E;_.add(h),_.add(g),_.position.copy(n),Ht.add(_),Wt.push({point:e,obj:_})});let e=rn();e&&Ft.add(e),M.add(Ft)},cn=()=>{for(let e=z.children.length-1;e>=0;e--){let t=z.children[e];if(z.remove(t),t.geometry?.dispose(),t.material){let e=Lt.indexOf(t.material);e>=0&&Lt.splice(e,1),t.material.dispose()}}},ln=e=>{if(cn(),z.parent||M.add(z),!e){z.visible=!1;return}let t=j.projectToScene(e.lng,e.lat,Qe);D.forEach(n=>{if(n===e||!n.onMap)return;let r=j.projectToScene(n.lng,n.lat,Qe),i=Kt(r,t);z.add(Jt(i)),z.add(Yt(i))}),z.visible=P===`dark`},un=new ve(0,0),dn=()=>({uWaveR:{value:ot},uWaveB:{value:st},uWaveC:{value:un},uWaveOn:{value:0}}),W={dark:dn(),sat:dn()},G={sci:dn(),real:dn()},fn=new C(729649),pn=new C(13230830),mn=new C,hn=new C,gn={heightScale:.004,minHeight:.05,maxHeight:.9},_n={delay:.5,duration:1.6},K={color:16777215,width:2,radius:44,duration:3,interval:4,intensity:.5},vn={value:0},q={uSweepR:{value:0},uSweepW:{value:K.width},uSweepColor:{value:new C(K.color)},uSweepOn:{value:0}},yn={color:8384767,speed:.22,width:15,intensity:.7},J={uRiseT:{value:0},uRiseOn:{value:0},uRiseSpeed:{value:yn.speed},uRiseWidth:{value:yn.width},uRiseColor:{value:new C(yn.color)}},bn=(()=>{let e=new w({uniforms:me.merge([g.fog,{uBottom:{value:new C(725088)},uTop:{value:new C(2795716)},uMaxHeight:{value:gn.maxHeight}}]),fog:!0,side:2,depthWrite:!0,transparent:!0,vertexShader:Ee,fragmentShader:De});return e.uniforms.uWaveR=G.sci.uWaveR,e.uniforms.uWaveB=G.sci.uWaveB,e.uniforms.uWaveC=G.sci.uWaveC,e.uniforms.uWaveOn=G.sci.uWaveOn,e.uniforms.uGrow=vn,e.uniforms.uSweepR=q.uSweepR,e.uniforms.uSweepW=q.uSweepW,e.uniforms.uSweepColor=q.uSweepColor,e.uniforms.uSweepOn=q.uSweepOn,e.uniforms.uRiseT=J.uRiseT,e.uniforms.uRiseOn=J.uRiseOn,e.uniforms.uRiseSpeed=J.uRiseSpeed,e.uniforms.uRiseWidth=J.uRiseWidth,e.uniforms.uRiseColor=J.uRiseColor,e})(),xn=new ne({color:10134703,roughness:.85,metalness:.06,fog:!0,side:2,transparent:!0});xn.onBeforeCompile=e=>{e.uniforms.uWaveR=G.real.uWaveR,e.uniforms.uWaveB=G.real.uWaveB,e.uniforms.uWaveC=G.real.uWaveC,e.uniforms.uWaveOn=G.real.uWaveOn,e.uniforms.uGrow=vn,e.vertexShader=je(e.vertexShader,!0),e.fragmentShader=Me(e.fragmentShader)};let Y=null,X=null,Sn=()=>{H=new Worker(new URL(`/threejs-web-vue/assets/buildings.worker-DBVwMc9l.js`,``+import.meta.url),{type:`module`}),H.postMessage({url:`/3d/source/cs_city_full.json`,center:[112.96,28.195],worldScale:.0012,heightScale:gn.heightScale,minHeight:gn.minHeight,maxHeight:gn.maxHeight}),H.onmessage=e=>{let t=e.data;if(St||!t||t.error){H?.terminate(),H=null;return}let n=new y;if(n.setAttribute(`position`,new S(new Float32Array(t.position),3)),n.setAttribute(`normal`,new S(new Float32Array(t.normal),3)),t.uv&&n.setAttribute(`uv`,new S(new Float32Array(t.uv),2)),t.buildH&&n.setAttribute(`aBuildH`,new S(new Float32Array(t.buildH),1)),t.index){let e=t.indexType===`uint32`?Uint32Array:Uint16Array;n.setIndex(new S(new e(t.index),1))}Y=new T(n,bn),X=new T(n,xn),[Y,X].forEach((e,t)=>{e.rotateX(-Math.PI/2),e.renderOrder=t+1,It.add(e)}),Y.visible=P===`dark`,X.visible=P===`sat`,M.add(It),Mt=!0,R(),H.terminate(),H=null},H.onerror=e=>{console.error(`[building worker]`,e),Mt=!0,R(),H?.terminate(),H=null}},Cn=async()=>{let e=await(await fetch(`/3d/source/cs_dt.json`)).json();if(St)return;let t=[],n=new Map;if(Ct.value=[],zt.length=0,Ut.length=0,V.length=0,Vt.clear(),(e.l||[]).forEach((r,i)=>{let a=(r.st||[]).map(e=>{let[t,r]=String(e.sl).split(`,`).map(Number);if(Number.isNaN(t)||Number.isNaN(r))return null;let[a,o]=j.gcj02ToWgs84(t,r),{x:s,y:c}=j.projectPlane(a,o);if(e.n){let t=e.n+`@`+Math.round(s*2)+`,`+Math.round(c*2),r=n.get(t);r?r.lines.add(i):n.set(t,{name:e.n,x:s,y:c,lines:new Set([i])})}return new _e(s,dt,-c)}).filter(Boolean);if(a.length<2)return;let o=new oe(a,!1,`catmullrom`,.1),s=Math.max(60,Math.min(1600,Math.round(o.getLength()/.05))),c=o.getPoints(s),l=j.ribbonGeometry(c,pt,!1,dt);if(!l)return;let u=l.getAttribute(`uv`),d=new Float32Array(u.count);for(let e=0;e<u.count;e++)d[e]=u.getX(e);l.setAttribute(`aProgress`,new S(d,1));let f=new w({uniforms:{lineColor:{value:new C(`#`+r.cl)},hiColor:{value:new C(16777215)},iTime:{value:0},uSpeed:{value:.18},uPhase:{value:i/Math.max(1,e.l.length)},uCount:{value:2},uTail:{value:.5},uOpacity:{value:.95},uHi:{value:0},uBreath:{value:0}},fog:!1,transparent:!0,depthWrite:!1,depthTest:!1,blending:2,vertexShader:Oe,fragmentShader:ke});f.userData.legendIndex=Ct.value.length,Ct.value.push({name:r.ln,color:`#`+r.cl}),Rt.push(f);let p=new T(l,f);p.renderOrder=8,p.userData.legendIndex=f.userData.legendIndex,zt.push(p),B.add(p);let m=new ce(o,180,.045,4,!1),h=new T(m,new le({color:16777215}));h.userData.legendIndex=f.userData.legendIndex,Vt.add(h),Ut.push(h),t.push(...a)}),t.length){let e=new y().setFromPoints(t),n=new x(e,new ye({color:16777215,size:.06,sizeAttenuation:!0,transparent:!0,opacity:.9,depthTest:!1}));n.renderOrder=9,B.add(n)}n.forEach(({name:e,x:t,y:n,lines:r})=>{let i=r.size>1,a=document.createElement(`div`);a.className=i?`metro-hub`:`metro-tip`,i?(a.title=e+`（换乘站）`,a.innerHTML=`<i>⇄</i><span>`+e+`</span>`):a.innerText=e;let o=j.createText({element:a,className:a.className,type:`3ds`}),s=i?.008:.006;o.scale.set(s,s,s),o.position.set(t,ft,-n),V.push({label:o,base:s,lines:r,k:1}),B.add(o)}),M.add(B),Nt=!0,R()},Z={dark:{dir:`/tiles-ofm`,zoom:14,xMin:13324,xMax:13343,yMin:6843,yMax:6859,ext:`.webp`,opacity:.95},sat:{dir:`/tiles-sat`,zoom:14,xMin:13324,xMax:13343,yMin:6843,yMax:6859,ext:`.webp`,opacity:1}},wn=(e,t)=>e/2**t*360-180,Tn=(e,t)=>180/Math.PI*Math.atan(Math.sinh(Math.PI-2*Math.PI*e/2**t)),En={west:wn(Z.dark.xMin,Z.dark.zoom),east:wn(Z.dark.xMax+1,Z.dark.zoom),north:Tn(Z.dark.yMin,Z.dark.zoom),south:Tn(Z.dark.yMax+1,Z.dark.zoom)},Dn={},On=e=>{let{zoom:t,xMin:n,xMax:r,yMin:i,yMax:a,dir:o,ext:s,opacity:c}=Z[e],l=new re,u=new E,d=W[e],f=0,p=e===`dark`;u.userData.ready=!1;let m=()=>{--f,p&&(At+=1,R()),f<=0&&(u.userData.ready=!0)},h=(e,t)=>j.projectPlane(e,t),g=En;for(let e=n;e<=r;e++){let n=wn(e,t),r=wn(e+1,t),_=Math.max(n,g.west),ee=Math.min(r,g.east);if(!(ee<=_))for(let v=i;v<=a;v++){let i=Tn(v,t),a=Tn(v+1,t),y=Math.min(i,g.north),b=Math.max(a,g.south);if(y<=b)continue;let x=h(_,b),ne=h(ee,y),re=ne.x-x.x,ie=ne.y-x.y,S=(_-n)/(r-n),ae=(ee-n)/(r-n),oe=(b-a)/(i-a),se=(y-a)/(i-a);f+=1,p&&(jt+=1);let ce=l.load(`${o}/${t}/${e}_${v}${s}`,m,void 0,m);ce.colorSpace=ge;let ue=new le({map:ce,transparent:!0,opacity:c,depthWrite:!1,fog:!0});ue.onBeforeCompile=e=>{e.uniforms.uWaveR=d.uWaveR,e.uniforms.uWaveB=d.uWaveB,e.uniforms.uWaveC=d.uWaveC,e.uniforms.uWaveOn=d.uWaveOn,e.vertexShader=je(e.vertexShader),e.fragmentShader=Me(e.fragmentShader)};let C=new te(re*mt,ie*mt);if(S>0||ae<1||oe>0||se<1){let e=C.attributes.uv;for(let t=0;t<e.count;t++)e.setXY(t,S+(ae-S)*e.getX(t),oe+(se-oe)*e.getY(t));e.needsUpdate=!0}let w=new T(C,ue);w.rotateX(-Math.PI/2),w.position.set((x.x+ne.x)/2,.02,-(x.y+ne.y)/2),u.add(w)}}return M.add(u),u.renderOrder=0,Dn[e]=u,f<=0&&(u.userData.ready=!0),u},kn=d(!1),Q=null,$=null,An=e=>{mn.copy(fn).lerp(pn,e),M.background&&M.background.isColor&&M.background.copy(mn)},jn=()=>{M.fog&&(M.fog.near=gt,M.fog.far=_t)},Mn=e=>{M.fog&&M.fog.color&&(hn.copy(fn).lerp(pn,e),M.fog.color.copy(hn))},Nn=()=>{if(!Q)return;let e=Q.next===`sat`;P=Q.next,kn.value=e;for(let e of[`dark`,`sat`])W[e].uWaveR.value=ot,W[e].uWaveOn.value=0;for(let e of[`sci`,`real`])G[e].uWaveR.value=ot,G[e].uWaveOn.value=0;An(+!!e),jn(),Mn(+!!e),B.visible=!0,z.visible=!e&&!!A.value,Gt(e),j.bloomPass&&(e?($=null,j.bloomPass.strength=0,j.bloomPass.enabled=!1):(j.bloomPass.enabled=!0,$={from:j.bloomPass.strength??0,to:ht,t:0})),Q=null},Pn=e=>{if(!j||!M||(Q&&Nn(),e===P))return;let t=e===`sat`;t&&!Dn.sat&&On(`sat`);let n=Dn[t?`sat`:`dark`],r=Dn[t?`dark`:`sat`];if(!n||!r)return;if(kn.value=t,n.visible=!0,n.renderOrder=-1,r.visible=!0,r.renderOrder=-2,W.sat.uWaveOn.value=+!!t,W.dark.uWaveOn.value=+!t,W.sat.uWaveR.value=0,W.dark.uWaveR.value=0,Y&&X){let e=t?X:Y,n=t?Y:X;e.visible=!0,n.visible=!0,e.renderOrder=2,n.renderOrder=1,G.real.uWaveOn.value=+!!t,G.sci.uWaveOn.value=+!t,G.real.uWaveR.value=0,G.sci.uWaveR.value=0}j.dirLight&&(j.dirLight.intensity=t?1.15:.5),j.ambLight&&(j.ambLight.intensity=t?.85:.5),t&&(z.visible=!1),Gt(t),document.body.classList.toggle(`cm-sat`,t);let i=!1;if(t&&j.bloomPass){let e=j.bloomPass,t=e.enabled?e.strength??ht:0;e.enabled=!0,t>.001?($={from:t,to:0,t:0},i=!0):(e.strength=0,e.enabled=!1)}Q={next:e,t:0,waitBloom:i,waiting:!n.userData.ready}},Fn=e=>{if(!Q)return;if(Q.waitBloom){if($)return;Q.waitBloom=!1,Q.t=0}let t=Dn[Q.next===`sat`?`sat`:`dark`];if(Q.waiting){if(!t||!t.userData.ready)return;Q.waiting=!1,Q.t=0}Q.t=Math.min(1,Q.t+Math.min(e,.05)/at);let n=Q.t**+ct,r=ot*n;W.dark.uWaveR.value=r,W.sat.uWaveR.value=r,G.sci.uWaveR.value=r,G.real.uWaveR.value=r;let i=Q.next===`sat`;An(i?n:1-n),Mn(i?n:1-n),Q.t>=1&&Nn()},In=e=>{if(!$||!j?.bloomPass)return;let t=j.bloomPass;$.t=Math.min(1,$.t+Math.min(e,.05)/lt);let n=$.t*$.t*(3-2*$.t);t.strength=$.from+($.to-$.from)*n,$.t>=1&&(t.strength=$.to,t.enabled=$.to>0,$=null)},Ln=0,Rn=0,zn=e=>1-(1-e)**3,Bn=e=>{if(!Pt)return;Ln+=e;let t=ut/1e3+_n.delay,n=Math.min(1,Math.max(0,(Ln-t)/_n.duration));if(vn.value=zn(n),P===`dark`&&n>=1){J.uRiseT.value=Ln,J.uRiseOn.value=yn.intensity,Rn+=e;let t=Rn%K.interval;t<K.duration?(q.uSweepOn.value=K.intensity,q.uSweepR.value=K.radius*(t/K.duration)):q.uSweepOn.value=0}else q.uSweepOn.value=0,J.uRiseOn.value=0},Vn=e=>{xt+=e;for(let e=0;e<an.length;e++)an[e].uniforms.uTime.value=xt;if(tn&&(tn.uniforms.uTime.value=xt),j&&j.outlinePass&&(j.outlinePass.renderCamera=N),V.length){let t=F.value;for(let n=0;n<V.length;n++){let r=V[n],i=t>=0&&r.lines.has(t)?2.2:1;r.k+=(i-r.k)*Math.min(1,e*8),r.k!==r.applied&&(r.label.scale.setScalar(r.base*r.k),r.applied=r.k)}}if(Dt.value){let t=Math.min(1,e*6),n=L.value;L.value=Math.max(n,n+(Ot-n)*t),Ot<100&&L.value>70&&(L.value+=(98.7-L.value)*Math.min(1,e*.6)),L.value>100&&(L.value=100),Ot>=100&&L.value>=99.5&&(L.value=100,Dt.value=!1,!Pt&&j&&N&&(Pt=!0,j.flyTo(N.position,{x:0,y:6,z:10},1800)))}if(!M)return;Bn(e),Fn(e),In(e),Lt.forEach(e=>{e.uniforms.iTime.value=xt});let t=F.value;Rt.forEach(e=>{e.uniforms.iTime.value=xt;let n=e.userData.legendIndex===t;e.uniforms.uOpacity.value=t>=0?n?1:.4:.95})};return t(async()=>{j=new _(k.value,{mode:``,bgColor:729649,environment:!1,shadowMapEnabled:!1,floor:{enabled:!1},fog:{enabled:!0,color:729649,near:8,far:22},ambLight:{enabled:!0,color:4210752,intensity:.5},dirLight:{enabled:!0,color:16777215,intensity:.5,position:{x:0,y:30,z:50}},control:{enabled:!0,enableDamping:!0,dampingFactor:.3,zoomSpeed:2,minDistance:1,maxDistance:16,minPolarAngle:-Math.PI/2,maxPolarAngle:Math.PI/2.2,panLimit:{enabled:!0,min:{x:-10,z:-10},max:{x:20,z:10}}},geo:{center:[112.96,28.195],worldScale:.0012},postProcessing:{enabled:!0,smaa:{enabled:!0},gtao:{enabled:!0},bloom:{enabled:!0,strength:.4,radius:.35,threshold:.4},vignette:{enabled:!0,darkness:.75,offset:1.6},film:{enabled:!1},bokeh:{enabled:!1},outline:{enabled:!0,edgeStrength:3.4,edgeGlow:.2,edgeThickness:1.2,pulsePeriod:3,visibleEdgeColor:new C(8387026),hiddenEdgeColor:new C(8387026)}}}),M=j.scene,N=j.camera,N.position.set(0,34,30),j.outlinePass&&(j.outlinePass.renderScene=Bt);try{await vt()}catch(e){console.warn(`[poi] 点位数据加载失败`,e)}sn(),ln(null),O&&yt(O),On(`dark`),Sn(),Cn().finally(()=>{Nt=!0,R()}),j.animateCallback=Vn,j.start()}),i(()=>{St=!0,document.body.classList.remove(`cm-sat`),H?.terminate(),H=null,Bt.traverse(e=>{e.isMesh&&(e.geometry?.dispose(),e.material?.dispose())}),Bt.clear(),Ut.length=0,j&&=(j.clear(),null),M=null,N=null}),(t,i)=>(a(),f(`div`,Ne,[c(`div`,{ref_key:`container`,ref:k,class:`city-canvas-wrap`},null,512),h(ee,{visible:Dt.value,progress:L.value,brand:`CITY MAP`,title:`长沙城市模型载入`,status:`正在加载瓦片底图 · 楼体与地铁线路构建中`,accent:`#4fd1ff`,accent2:`#7cf7c4`},null,8,[`visible`,`progress`]),i[6]||=c(`div`,{class:`city-header`},[c(`h3`,null,`长沙 TOP10 景点`),c(`span`,null,`热度排名 · 实景缩略图 · 评级/评分/票价 · 汇聚飞线`)],-1),c(`div`,Pe,[c(`button`,{class:r([`theme-btn`,kn.value?`is-sat`:`is-dark`]),onClick:i[0]||=e=>Pn(kn.value?`dark`:`sat`)},n(kn.value?`深色背景`:`卫星背景`),3)]),A.value?(a(),u(he,{key:0,class:`poi-detail`,"thumb-color":`rgba(79, 209, 255, 0.32)`,"thumb-hover-color":`rgba(79, 209, 255, 0.9)`},{default:l(()=>[c(`button`,{class:`pd-close`,onClick:bt},`×`),c(`div`,Fe,[c(`img`,{src:A.value.img,alt:``},null,8,Ie),c(`span`,Le,`TOP `+n(A.value.rank),1)]),c(`div`,Re,[c(`h4`,null,n(A.value.name),1),c(`div`,ze,[A.value.level?(a(),f(`span`,Be,n(A.value.level),1)):p(``,!0),c(`span`,null,n(A.value.score)+` 分`,1),c(`span`,null,n(A.value.price),1)]),c(`p`,Ve,n(A.value.intro),1),c(`p`,He,n(A.value.comments)+` 条评论 · `+n(A.value.open),1)]),c(`section`,Ue,[i[1]||=c(`h5`,null,`景点特色`,-1),c(`p`,null,n(A.value.features),1)]),A.value.plays&&A.value.plays.length?(a(),f(`section`,We,[i[2]||=c(`h5`,null,`好玩项目`,-1),c(`ul`,null,[(a(!0),f(s,null,e(A.value.plays,e=>(a(),f(`li`,{key:e},n(e),1))),128))])])):p(``,!0),A.value.foods&&A.value.foods.length?(a(),f(`section`,Ge,[i[3]||=c(`h5`,null,`美食推荐`,-1),c(`ul`,null,[(a(!0),f(s,null,e(A.value.foods,e=>(a(),f(`li`,{key:e},n(e),1))),128))])])):p(``,!0),c(`div`,Ke,`地址：`+n(A.value.addr),1)]),_:1})):p(``,!0),Ct.value.length?(a(),f(`div`,qe,[i[5]||=c(`div`,{class:`ml-head`},`地铁线路`,-1),(a(!0),f(s,null,e(Ct.value,(e,t)=>(a(),f(`button`,{key:e.name,class:r([`ml-item`,{active:F.value===t}]),style:o({"--line":e.color}),onClick:e=>wt(t)},[i[4]||=c(`i`,{class:`ml-bar`},null,-1),c(`span`,null,n(e.name),1)],14,Je))),128))])):p(``,!0)]))}},[[`__scopeId`,`data-v-33bea55a`]]);export{vt as default};