import{B as e,F as t,Gt as n,Ht as r,I as i,R as a,Wt as o,a as s,d as c,et as l,f as u,lt as d,m as f,p,t as m,vt as h,y as g}from"./_plugin-vue_export-helper-DwdOwMIf.js";import{A as _,An as ee,B as v,Ba as te,Fr as ne,Ir as re,Lt as y,Ma as ie,Mn as ae,Qi as oe,U as b,ar as x,ct as se,ea as ce,in as le,it as ue,j as S,jr as de,mr as fe,no as pe,or as C,pa as me,qa as he,qi as ge,qt as w,ro as _e,sn as ve,ta as T,wr as ye,z as be}from"./three.core-BF58tRDi.js";import{d as xe,l as Se,t as Ce}from"./index-OThlX9yq.js";import{r as we,t as Te}from"./SceneView-N7U0CFKp.js";import{t as Ee}from"./SceneLoading-kClwYjMl.js";import"./tween.esm-CcBy3dmj.js";var De=`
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
`,Oe=`
uniform vec3 uColor;
uniform vec3 uColor1;
varying vec3 vColor;
varying float vOpacity;
void main() {
  gl_FragColor = vec4(vColor, vOpacity);
}
`,ke=`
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
`,Ae=`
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
`,je=`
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
`,Me=`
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
`,E=`
uniform float uWaveR;
uniform float uWaveB;
uniform vec2 uWaveC;
uniform float uWaveOn;
varying vec2 vWaveXZ;
`,Ne=`
  vWaveXZ = (modelMatrix * vec4(transformed, 1.0)).xz;`,D=`
            if (uWaveOn > 0.5) {
              float d = length(vWaveXZ - uWaveC);
              gl_FragColor.a *= 1.0 - smoothstep(uWaveR - uWaveB, uWaveR + uWaveB, d);
            }`,Pe=(e,t=!1)=>`${t?`uniform float uGrow;
`:``}varying vec2 vWaveXZ;\n${e.replace(`#include <begin_vertex>`,`#include <begin_vertex>${t?`
  transformed.z *= uGrow;`:``}${Ne}`)}`,Fe=e=>`${E}${e.replace(`#include <dithering_fragment>`,`#include <dithering_fragment>${D}`)}`,Ie={class:`city-container`},Le={class:`city-header`},Re={class:`city-switch`},ze={class:`pd-cover`},Be=[`src`],Ve={class:`pd-rank`},He={class:`pd-head`},Ue={class:`pd-tags`},We={key:0},Ge={class:`pd-intro`},Ke={class:`pd-sub`},qe={class:`pd-sec`},Je={key:0,class:`pd-sec`},Ye={key:1,class:`pd-sec`},Xe={class:`pd-foot`},Ze={key:1,class:`metro-legend`},Qe={class:`ml-head`},$e=[`onClick`],et=0,tt=0,nt=`/3d/source/cs_poi.json`,rt=.1,it=30,at=1.1,ot=.006,st=1.1,ct=6613247,lt=16726802,ut=1.4,dt=40,ft=1.2,pt=1.6,mt=.45,ht=1800,gt=.04,_t=.12,vt=.055,yt=1.006,bt=.4,xt=8,St=22,O=m({__name:`index`,setup(m){let{t:E}=xe(),Ne=[16731469,16747008,3526911,65448,16711935,10320895,14548736,65280,16753920,16765952],D=[],O=null,Ct=async()=>{let e=await(await fetch(nt)).json();D=(Array.isArray(e.points)?e.points:[]).map((e,t)=>({...e,img:Ce(e.img),lng:+(+e.lng+et).toFixed(6),lat:+(+e.lat+tt).toFixed(6),color:Ne[t%Ne.length],time:900+t*80,onMap:e.lat<=jn.north&&e.lat>=jn.south&&e.lng>=jn.west&&e.lng<=jn.east})),O=D.find(e=>e.name.indexOf(`橘子洲`)>=0&&e.onMap)||D.find(e=>e.onMap),O&&(O.hub=!0);let t=D.filter(e=>!e.onMap);t.length&&console.info(`[poi] 落在瓦片范围外的点位：`,t.map(e=>e.name).join(`、`))},k=d(null),A=d(null),wt=e=>{A.value!==e&&(A.value=e,dn(e),mn(e))},Tt=()=>{A.value=null,dn(null),mn(null)},j=null,M=null,N=null,P=0,Et=!1,F=`dark`,Dt=d([]),I=d(-1),Ot=e=>{I.value=I.value===e?-1:e,jt()},kt=null,At=()=>{if(!j)return;let e=[],t=I.value;if(t>=0){let n=Jt[t]||Wt[t];n&&e.push(n)}if(kt){let t=Yt.find(e=>e.point===kt);t&&e.push(t.obj)}e.length?j.setOutlineObjects(e):j.clearOutline()},jt=At,Mt=d(!0),L=d(0),Nt=0,Pt={tiles:60,buildings:25,metro:15},Ft=0,It=0,Lt=!1,Rt=!1,zt=!1,R=()=>{let e=It>0?Ft/It*Pt.tiles:0;Nt=Math.min(100,e+(Lt?Pt.buildings:0)+(Rt?Pt.metro:0))},Bt=new w,z=new w,Vt=new w,B=new w,Ht=[],Ut=[],Wt=[],Gt=new ce,Kt=new w,qt=new w;Gt.add(Kt,qt);let Jt=[],Yt=[],V=[],Xt=e=>{B.traverse(t=>{let n=t.material;if(!n||!(`blending`in n))return;let r=e?1:2;n.blending!==r&&(n.blending=r,n.needsUpdate=!0)})},H=null,Zt=(e,t)=>{let n=e.distanceTo(t)/3,r=new _e().lerpVectors(e,t,1/3),i=new _e().lerpVectors(e,t,2/3);return r.y+=n,i.y+=n,new ue(e,r,i,t)},Qt=e=>Math.max(24,Math.round(e.getLength()*it)),$t=e=>{let t=e.getPoints(Qt(e)),n=[],r=[],i=new b;t.forEach((e,t)=>{i.setHSL(.552+t*4e-4,.95,.55),n.push(e.x,e.y,e.z),r.push(i.r,i.g,i.b)});let a=new S;a.setAttribute(`position`,new y(n,3)),a.setAttribute(`color`,new y(r,3));let o=new ae({vertexColors:!0,transparent:!0,opacity:.35});return new ee(a,o)},en=e=>{let t=e.getPoints(Qt(e)),n=[],r=[],i=[];t.forEach((e,a)=>{n.push(e.x,e.y,e.z),r.push(a/(t.length-1)),i.push(a)});let a=Math.min(t.length,Math.max(4,Math.round(at*it))),o=new S;o.setAttribute(`position`,new y(n,3)),o.setAttribute(`index`,new y(r,1)),o.setAttribute(`current`,new y(i,1));let s=new T({uniforms:{iTime:{value:0},size:{value:8},uRange:{value:a},uTotal:{value:t.length},uColor:{value:new b(5232895)},uColor1:{value:new b(1994239)}},transparent:!0,depthTest:!0,blending:2,vertexShader:De,fragmentShader:Oe});return Ht.push(s),new ne(o,s)},tn=e=>{let t=new se(.026,.05,st,12,1,!0),n=new T({uniforms:{uColor:{value:new b(e)},uTime:{value:0}},transparent:!0,depthTest:!1,depthWrite:!1,side:2,blending:2,fog:!1,vertexShader:`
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
    `}),r=new x(t,n);return r.position.y=st/2-.08800000000000001,r.renderOrder=12,r.userData.pillarMat=n,r},nn={dur:2.6,from:.07,to:5.5,alpha:.62},rn=new de(1,1);rn.rotateX(-Math.PI/2);let an=[],on=[],sn=null,cn=null,U=null,ln=()=>{let e=an.length*2;if(!e)return null;let t=rn.clone(),n=new Float32Array(e*3),r=new Float32Array(e),i=new T({uniforms:{uTime:{value:0}},transparent:!0,depthTest:!1,depthWrite:!1,blending:2,side:2,vertexShader:`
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
        float p = fract(uTime / ${nn.dur.toFixed(1)} + vPhase);
        float e = 1.0 - pow(1.0 - p, 2.0);           // 起步快、尾巴慢，和原来 Quadratic.Out 一致
        float outer = ${nn.from.toFixed(3)} * (1.0 + ${(nn.to-1).toFixed(1)} * e);
        // 环带固定宽度、硬边：只在 1~2 像素内过渡，避免糊成一团，也避免锯齿闪烁
        float d = abs(r - outer);
        float w = 0.022;
        float aa = fwidth(r) * 1.5 + 0.0005;
        float band = 1.0 - smoothstep(w - aa, w + aa, d);
        float alpha = ${nn.alpha.toFixed(2)} * (1.0 - p) * band;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(vColor, alpha);
      }
    `}),a=new ve(t,i,e),o=new ye;return an.forEach((e,t)=>{let i=new b(e.color);e.ids=[t*2,t*2+1];for(let s=0;s<2;s++){let c=t*2+s;o.position.set(e.x,.012,e.z),o.updateMatrix(),a.setMatrixAt(c,o.matrix),n[c*3]=i.r,n[c*3+1]=i.g,n[c*3+2]=i.b,r[c]=s*.5}}),t.setAttribute(`aColor`,new le(n,3)),t.setAttribute(`aPhase`,new le(r,1)),a.instanceMatrix.needsUpdate=!0,a.frustumCulled=!1,a.renderOrder=11,sn=i,cn=t,U=n,a},un=[],dn=e=>{let t=new b(lt);on.forEach(n=>{let r=n.point===e?t:n.base;if(n.mat.uniforms.uColor.value.copy(r),U&&n.spot.ids)for(let e of n.spot.ids)U[e*3]=r.r,U[e*3+1]=r.g,U[e*3+2]=r.b});let n=cn&&cn.attributes.aColor;n&&(n.needsUpdate=!0)},fn=()=>{D.forEach((e,t)=>{if(!e.onMap)return;let n=j.projectToScene(e.lng,e.lat,rt),r=tn(ct),i=r.userData.pillarMat;un.push(i);let a={x:n.x,z:n.z,color:ct};an.push(a),on.push({point:e,mat:i,spot:a,base:new b(ct)});let o=document.createElement(`div`);o.className=`poi-card`,o.style.setProperty(`--poi`,`#`+new b(e.color).getHexString());let s=[e.level,e.score?e.score+`分`:``,e.price].filter(Boolean).join(` · `);o.innerHTML=`<span class="poi-rank"><b>`+String(e.rank).padStart(2,`0`)+`</b></span><div class="poi-thumb"><img src="`+e.img+`" alt="" draggable="false"></div><div class="poi-body"><div class="poi-name">`+e.name+`</div><div class="poi-meta">`+s+`</div></div>`;let c=j.createText({element:o,className:`poi-card`,type:`3ds`});o.style.cursor=`pointer`,o.addEventListener(`click`,t=>{t.stopPropagation(),wt(e)}),c.scale.set(ot,ot,ot),c.position.set(0,1.1400000000000001,0);let l=new C({transparent:!0,opacity:0,depthWrite:!1,depthTest:!1}),u=new x(new me(.22,10,8),l);u.position.y=.45;let d=new x(new v(.24,24),l);d.rotation.x=-Math.PI/2,d.position.y=-.08800000000000001,u.renderOrder=20,d.renderOrder=20;let f=new w;f.add(r),f.add(u),f.add(d),f.add(c),f.position.copy(n),f.userData={pillar:r,tip:c,point:e,hitBall:u,hitDisc:d},Bt.add(f);let p={scene:!1,card:!1},m=()=>{p.scene||p.card?(kt=e,k.value&&(k.value.style.cursor=`pointer`)):kt===e&&(kt=null,k.value&&(k.value.style.cursor=``)),At()};f.on(`hover`,()=>{p.scene=!0,m()},()=>{p.scene=!1,m()}),f.on(`click`,()=>wt(e)),o.addEventListener(`mouseenter`,()=>{p.card=!0,m()}),o.addEventListener(`mouseleave`,()=>{p.card=!1,m()});let h=new x(new se(.05,.05,st,16,1,!1),new C({color:16777215}));h.position.y=st/2-.08800000000000001;let g=new x(new ge(.17,.26,40),new C({color:16777215}));g.rotation.x=-Math.PI/2,g.position.y=.012;let _=new w;_.add(h),_.add(g),_.position.copy(n),qt.add(_),Yt.push({point:e,obj:_})});let e=ln();e&&Bt.add(e),M.add(Bt)},pn=()=>{for(let e=z.children.length-1;e>=0;e--){let t=z.children[e];if(z.remove(t),t.geometry?.dispose(),t.material){let e=Ht.indexOf(t.material);e>=0&&Ht.splice(e,1),t.material.dispose()}}},mn=e=>{if(pn(),z.parent||M.add(z),!e){z.visible=!1;return}let t=j.projectToScene(e.lng,e.lat,rt);D.forEach(n=>{if(n===e||!n.onMap)return;let r=j.projectToScene(n.lng,n.lat,rt),i=Zt(r,t);z.add($t(i)),z.add(en(i))}),z.visible=F===`dark`},hn=new pe(0,0),gn=()=>({uWaveR:{value:dt},uWaveB:{value:ft},uWaveC:{value:hn},uWaveOn:{value:0}}),W={dark:gn(),sat:gn()},G={sci:gn(),real:gn()},_n=new b(729649),vn=new b(13230830),yn=new b,bn=new b,xn={heightScale:.004,minHeight:.05,maxHeight:.9},Sn={delay:.5,duration:1.6},K={color:16777215,width:2,radius:44,duration:3,interval:4,intensity:.5},Cn={value:0},q={uSweepR:{value:0},uSweepW:{value:K.width},uSweepColor:{value:new b(K.color)},uSweepOn:{value:0}},wn={color:8384767,speed:.22,width:15,intensity:.7},J={uRiseT:{value:0},uRiseOn:{value:0},uRiseSpeed:{value:wn.speed},uRiseWidth:{value:wn.width},uRiseColor:{value:new b(wn.color)}},Tn=(()=>{let e=new T({uniforms:he.merge([we.fog,{uBottom:{value:new b(725088)},uTop:{value:new b(2795716)},uMaxHeight:{value:xn.maxHeight}}]),fog:!0,side:2,depthWrite:!0,transparent:!0,vertexShader:ke,fragmentShader:Ae});return e.uniforms.uWaveR=G.sci.uWaveR,e.uniforms.uWaveB=G.sci.uWaveB,e.uniforms.uWaveC=G.sci.uWaveC,e.uniforms.uWaveOn=G.sci.uWaveOn,e.uniforms.uGrow=Cn,e.uniforms.uSweepR=q.uSweepR,e.uniforms.uSweepW=q.uSweepW,e.uniforms.uSweepColor=q.uSweepColor,e.uniforms.uSweepOn=q.uSweepOn,e.uniforms.uRiseT=J.uRiseT,e.uniforms.uRiseOn=J.uRiseOn,e.uniforms.uRiseSpeed=J.uRiseSpeed,e.uniforms.uRiseWidth=J.uRiseWidth,e.uniforms.uRiseColor=J.uRiseColor,e})(),En=new fe({color:10134703,roughness:.85,metalness:.06,fog:!0,side:2,transparent:!0});En.onBeforeCompile=e=>{e.uniforms.uWaveR=G.real.uWaveR,e.uniforms.uWaveB=G.real.uWaveB,e.uniforms.uWaveC=G.real.uWaveC,e.uniforms.uWaveOn=G.real.uWaveOn,e.uniforms.uGrow=Cn,e.vertexShader=Pe(e.vertexShader,!0),e.fragmentShader=Fe(e.fragmentShader)};let Y=null,X=null,Dn=()=>{H=new Worker(new URL(`/threejs-web-vue/assets/buildings.worker-DBVwMc9l.js`,``+import.meta.url),{type:`module`}),H.postMessage({url:`/3d/source/cs_city_full.json`,center:[112.96,28.195],worldScale:.0012,heightScale:xn.heightScale,minHeight:xn.minHeight,maxHeight:xn.maxHeight}),H.onmessage=e=>{let t=e.data;if(Et||!t||t.error){H?.terminate(),H=null;return}let n=new S;if(n.setAttribute(`position`,new _(new Float32Array(t.position),3)),n.setAttribute(`normal`,new _(new Float32Array(t.normal),3)),t.uv&&n.setAttribute(`uv`,new _(new Float32Array(t.uv),2)),t.buildH&&n.setAttribute(`aBuildH`,new _(new Float32Array(t.buildH),1)),t.index){let e=t.indexType===`uint32`?Uint32Array:Uint16Array;n.setIndex(new _(new e(t.index),1))}Y=new x(n,Tn),X=new x(n,En),[Y,X].forEach((e,t)=>{e.rotateX(-Math.PI/2),e.renderOrder=t+1,Vt.add(e)}),Y.visible=F===`dark`,X.visible=F===`sat`,M.add(Vt),Lt=!0,R(),H.terminate(),H=null},H.onerror=e=>{console.error(`[building worker]`,e),Lt=!0,R(),H?.terminate(),H=null}},On=async()=>{let e=await(await fetch(`/3d/source/cs_dt.json`)).json();if(Et)return;let t=[],n=new Map;if(Dt.value=[],Wt.length=0,Jt.length=0,V.length=0,Kt.clear(),(e.l||[]).forEach((r,i)=>{let a=(r.st||[]).map(e=>{let[t,r]=String(e.sl).split(`,`).map(Number);if(Number.isNaN(t)||Number.isNaN(r))return null;let[a,o]=j.gcj02ToWgs84(t,r),{x:s,y:c}=j.projectPlane(a,o);if(e.n){let t=e.n+`@`+Math.round(s*2)+`,`+Math.round(c*2),r=n.get(t);r?r.lines.add(i):n.set(t,{name:e.n,x:s,y:c,lines:new Set([i])})}return new _e(s,gt,-c)}).filter(Boolean);if(a.length<2)return;let o=new be(a,!1,`catmullrom`,.1),s=Math.max(60,Math.min(1600,Math.round(o.getLength()/.05))),c=o.getPoints(s),l=j.ribbonGeometry(c,vt,!1,gt);if(!l)return;let u=l.getAttribute(`uv`),d=new Float32Array(u.count);for(let e=0;e<u.count;e++)d[e]=u.getX(e);l.setAttribute(`aProgress`,new _(d,1));let f=new T({uniforms:{lineColor:{value:new b(`#`+r.cl)},hiColor:{value:new b(16777215)},iTime:{value:0},uSpeed:{value:.18},uPhase:{value:i/Math.max(1,e.l.length)},uCount:{value:2},uTail:{value:.5},uOpacity:{value:.95},uHi:{value:0},uBreath:{value:0}},fog:!1,transparent:!0,depthWrite:!1,depthTest:!1,blending:2,vertexShader:je,fragmentShader:Me});f.userData.legendIndex=Dt.value.length,Dt.value.push({name:r.ln,color:`#`+r.cl}),Ut.push(f);let p=new x(l,f);p.renderOrder=8,p.userData.legendIndex=f.userData.legendIndex,Wt.push(p),B.add(p);let m=new te(o,180,.045,4,!1),h=new x(m,new C({color:16777215}));h.userData.legendIndex=f.userData.legendIndex,Kt.add(h),Jt.push(h),t.push(...a)}),t.length){let e=new S().setFromPoints(t),n=new ne(e,new re({color:16777215,size:.06,sizeAttenuation:!0,transparent:!0,opacity:.9,depthTest:!1}));n.renderOrder=9,B.add(n)}n.forEach(({name:e,x:t,y:n,lines:r})=>{let i=r.size>1,a=document.createElement(`div`);a.className=i?`metro-hub`:`metro-tip`,i?(a.title=e+`（换乘站）`,a.innerHTML=`<i>⇄</i><span>`+e+`</span>`):a.innerText=e;let o=j.createText({element:a,className:a.className,type:`3ds`}),s=i?.008:.006;o.scale.set(s,s,s),o.position.set(t,_t,-n),V.push({label:o,base:s,lines:r,k:1}),B.add(o)}),M.add(B),Rt=!0,R()},Z={dark:{dir:`/tiles-ofm`,zoom:14,xMin:13324,xMax:13343,yMin:6843,yMax:6859,ext:`.webp`,opacity:.95},sat:{dir:`/tiles-sat`,zoom:14,xMin:13324,xMax:13343,yMin:6843,yMax:6859,ext:`.webp`,opacity:1}},kn=(e,t)=>e/2**t*360-180,An=(e,t)=>180/Math.PI*Math.atan(Math.sinh(Math.PI-2*Math.PI*e/2**t)),jn={west:kn(Z.dark.xMin,Z.dark.zoom),east:kn(Z.dark.xMax+1,Z.dark.zoom),north:An(Z.dark.yMin,Z.dark.zoom),south:An(Z.dark.yMax+1,Z.dark.zoom)},Mn={},Nn=e=>{let{zoom:t,xMin:n,xMax:r,yMin:i,yMax:a,dir:o,ext:s,opacity:c}=Z[e],l=new ie,u=new w,d=W[e],f=0,p=e===`dark`;u.userData.ready=!1;let m=()=>{--f,p&&(Ft+=1,R()),f<=0&&(u.userData.ready=!0)},h=(e,t)=>j.projectPlane(e,t),g=jn;for(let e=n;e<=r;e++){let n=kn(e,t),r=kn(e+1,t),_=Math.max(n,g.west),ee=Math.min(r,g.east);if(!(ee<=_))for(let v=i;v<=a;v++){let i=An(v,t),a=An(v+1,t),te=Math.min(i,g.north),ne=Math.max(a,g.south);if(te<=ne)continue;let re=h(_,ne),y=h(ee,te),ie=y.x-re.x,ae=y.y-re.y,b=(_-n)/(r-n),se=(ee-n)/(r-n),ce=(ne-a)/(i-a),le=(te-a)/(i-a);f+=1,p&&(It+=1);let ue=l.load(`${o}/${t}/${e}_${v}${s}`,m,void 0,m);ue.colorSpace=oe;let S=new C({map:ue,transparent:!0,opacity:c,depthWrite:!1,fog:!0});S.onBeforeCompile=e=>{e.uniforms.uWaveR=d.uWaveR,e.uniforms.uWaveB=d.uWaveB,e.uniforms.uWaveC=d.uWaveC,e.uniforms.uWaveOn=d.uWaveOn,e.vertexShader=Pe(e.vertexShader),e.fragmentShader=Fe(e.fragmentShader)};let fe=new de(ie*yt,ae*yt);if(b>0||se<1||ce>0||le<1){let e=fe.attributes.uv;for(let t=0;t<e.count;t++)e.setXY(t,b+(se-b)*e.getX(t),ce+(le-ce)*e.getY(t));e.needsUpdate=!0}let pe=new x(fe,S);pe.rotateX(-Math.PI/2),pe.position.set((re.x+y.x)/2,.02,-(re.y+y.y)/2),u.add(pe)}}return M.add(u),u.renderOrder=0,Mn[e]=u,f<=0&&(u.userData.ready=!0),u},Pn=d(!1),Q=null,$=null,Fn=e=>{yn.copy(_n).lerp(vn,e),M.background&&M.background.isColor&&M.background.copy(yn)},In=()=>{M.fog&&(M.fog.near=xt,M.fog.far=St)},Ln=e=>{M.fog&&M.fog.color&&(bn.copy(_n).lerp(vn,e),M.fog.color.copy(bn))},Rn=()=>{if(!Q)return;let e=Q.next===`sat`;F=Q.next,Pn.value=e;for(let e of[`dark`,`sat`])W[e].uWaveR.value=dt,W[e].uWaveOn.value=0;for(let e of[`sci`,`real`])G[e].uWaveR.value=dt,G[e].uWaveOn.value=0;Fn(+!!e),In(),Ln(+!!e),B.visible=!0,z.visible=!e&&!!A.value,Xt(e),j.bloomPass&&(e?($=null,j.bloomPass.strength=0,j.bloomPass.enabled=!1):(j.bloomPass.enabled=!0,$={from:j.bloomPass.strength??0,to:bt,t:0})),Q=null},zn=e=>{if(!j||!M||(Q&&Rn(),e===F))return;let t=e===`sat`;t&&!Mn.sat&&Nn(`sat`);let n=Mn[t?`sat`:`dark`],r=Mn[t?`dark`:`sat`];if(!n||!r)return;if(Pn.value=t,n.visible=!0,n.renderOrder=-1,r.visible=!0,r.renderOrder=-2,W.sat.uWaveOn.value=+!!t,W.dark.uWaveOn.value=+!t,W.sat.uWaveR.value=0,W.dark.uWaveR.value=0,Y&&X){let e=t?X:Y,n=t?Y:X;e.visible=!0,n.visible=!0,e.renderOrder=2,n.renderOrder=1,G.real.uWaveOn.value=+!!t,G.sci.uWaveOn.value=+!t,G.real.uWaveR.value=0,G.sci.uWaveR.value=0}j.dirLight&&(j.dirLight.intensity=t?1.15:.5),j.ambLight&&(j.ambLight.intensity=t?.85:.5),t&&(z.visible=!1),Xt(t),document.body.classList.toggle(`cm-sat`,t);let i=!1;if(t&&j.bloomPass){let e=j.bloomPass,t=e.enabled?e.strength??bt:0;e.enabled=!0,t>.001?($={from:t,to:0,t:0},i=!0):(e.strength=0,e.enabled=!1)}Q={next:e,t:0,waitBloom:i,waiting:!n.userData.ready}},Bn=e=>{if(!Q)return;if(Q.waitBloom){if($)return;Q.waitBloom=!1,Q.t=0}let t=Mn[Q.next===`sat`?`sat`:`dark`];if(Q.waiting){if(!t||!t.userData.ready)return;Q.waiting=!1,Q.t=0}Q.t=Math.min(1,Q.t+Math.min(e,.05)/ut);let n=Q.t**+pt,r=dt*n;W.dark.uWaveR.value=r,W.sat.uWaveR.value=r,G.sci.uWaveR.value=r,G.real.uWaveR.value=r;let i=Q.next===`sat`;Fn(i?n:1-n),Ln(i?n:1-n),Q.t>=1&&Rn()},Vn=e=>{if(!$||!j?.bloomPass)return;let t=j.bloomPass;$.t=Math.min(1,$.t+Math.min(e,.05)/mt);let n=$.t*$.t*(3-2*$.t);t.strength=$.from+($.to-$.from)*n,$.t>=1&&(t.strength=$.to,t.enabled=$.to>0,$=null)},Hn=0,Un=0,Wn=e=>1-(1-e)**3,Gn=e=>{if(!zt)return;Hn+=e;let t=ht/1e3+Sn.delay,n=Math.min(1,Math.max(0,(Hn-t)/Sn.duration));if(Cn.value=Wn(n),F===`dark`&&n>=1){J.uRiseT.value=Hn,J.uRiseOn.value=wn.intensity,Un+=e;let t=Un%K.interval;t<K.duration?(q.uSweepOn.value=K.intensity,q.uSweepR.value=K.radius*(t/K.duration)):q.uSweepOn.value=0}else q.uSweepOn.value=0,J.uRiseOn.value=0},Kn=e=>{P+=e;for(let e=0;e<un.length;e++)un[e].uniforms.uTime.value=P;if(sn&&(sn.uniforms.uTime.value=P),j&&j.outlinePass&&(j.outlinePass.renderCamera=N),V.length){let t=I.value;for(let n=0;n<V.length;n++){let r=V[n],i=t>=0&&r.lines.has(t)?2.2:1;r.k+=(i-r.k)*Math.min(1,e*8),r.k!==r.applied&&(r.label.scale.setScalar(r.base*r.k),r.applied=r.k)}}if(Mt.value){let t=Math.min(1,e*6),n=L.value;L.value=Math.max(n,n+(Nt-n)*t),Nt<100&&L.value>70&&(L.value+=(98.7-L.value)*Math.min(1,e*.6)),L.value>100&&(L.value=100),Nt>=100&&L.value>=99.5&&(L.value=100,Mt.value=!1,!zt&&j&&N&&(zt=!0,j.flyTo(N.position,{x:0,y:6,z:10},1800)))}if(!M)return;Gn(e),Bn(e),Vn(e),Ht.forEach(e=>{e.uniforms.iTime.value=P});let t=I.value;Ut.forEach(e=>{e.uniforms.iTime.value=P;let n=e.userData.legendIndex===t;e.uniforms.uOpacity.value=t>=0?n?1:.4:.95})};return t(async()=>{j=new Te(k.value,{mode:``,bgColor:729649,environment:!1,shadowMapEnabled:!1,floor:{enabled:!1},fog:{enabled:!0,color:729649,near:8,far:22},ambLight:{enabled:!0,color:4210752,intensity:.5},dirLight:{enabled:!0,color:16777215,intensity:.5,position:{x:0,y:30,z:50}},control:{enabled:!0,enableDamping:!0,dampingFactor:.3,zoomSpeed:2,minDistance:1,maxDistance:16,minPolarAngle:-Math.PI/2,maxPolarAngle:Math.PI/2.2,panLimit:{enabled:!0,min:{x:-10,z:-10},max:{x:20,z:10}}},geo:{center:[112.96,28.195],worldScale:.0012},postProcessing:{enabled:!0,smaa:{enabled:!0},gtao:{enabled:!0},bloom:{enabled:!0,strength:.4,radius:.35,threshold:.4},vignette:{enabled:!0,darkness:.75,offset:1.6},film:{enabled:!1},bokeh:{enabled:!1},outline:{enabled:!0,edgeStrength:3.4,edgeGlow:.2,edgeThickness:1.2,pulsePeriod:3,visibleEdgeColor:new b(8387026),hiddenEdgeColor:new b(8387026)}}}),M=j.scene,N=j.camera,N.position.set(0,34,30),j.outlinePass&&(j.outlinePass.renderScene=Gt);try{await Ct()}catch(e){console.warn(`[poi] 点位数据加载失败`,e)}fn(),mn(null),O&&wt(O),Nn(`dark`),Dn(),On().finally(()=>{Rt=!0,R()}),j.animateCallback=Kn,j.start()}),i(()=>{Et=!0,document.body.classList.remove(`cm-sat`),H?.terminate(),H=null,Gt.traverse(e=>{e.isMesh&&(e.geometry?.dispose(),e.material?.dispose())}),Gt.clear(),Jt.length=0,j&&=(j.clear(),null),M=null,N=null}),(t,i)=>(a(),f(`div`,Ie,[c(`div`,{ref_key:`container`,ref:k,class:`city-canvas-wrap`},null,512),g(Ee,{visible:Mt.value,progress:L.value,brand:`CITY MAP`,title:h(E)(`cityMap.loadingTitle`),status:h(E)(`cityMap.loadingStatus`),accent:`#4fd1ff`,accent2:`#7cf7c4`},null,8,[`visible`,`progress`,`title`,`status`]),c(`div`,Le,[c(`h3`,null,n(h(E)(`cityMap.headerTitle`)),1),c(`span`,null,n(h(E)(`cityMap.headerSub`)),1)]),c(`div`,Re,[c(`button`,{class:r([`theme-btn`,Pn.value?`is-sat`:`is-dark`]),onClick:i[0]||=e=>zn(Pn.value?`dark`:`sat`)},n(Pn.value?h(E)(`cityMap.darkBg`):h(E)(`cityMap.satBg`)),3)]),A.value?(a(),u(Se,{key:0,class:`poi-detail`,"thumb-color":`rgba(79, 209, 255, 0.32)`,"thumb-hover-color":`rgba(79, 209, 255, 0.9)`},{default:l(()=>[c(`button`,{class:`pd-close`,onClick:Tt},`×`),c(`div`,ze,[c(`img`,{src:A.value.img,alt:``},null,8,Be),c(`span`,Ve,`TOP `+n(A.value.rank),1)]),c(`div`,He,[c(`h4`,null,n(A.value.name),1),c(`div`,Ue,[A.value.level?(a(),f(`span`,We,n(A.value.level),1)):p(``,!0),c(`span`,null,n(h(E)(`cityMap.score`,{n:A.value.score})),1),c(`span`,null,n(A.value.price),1)]),c(`p`,Ge,n(A.value.intro),1),c(`p`,Ke,n(h(E)(`cityMap.comments`,{n:A.value.comments}))+` · `+n(A.value.open),1)]),c(`section`,qe,[c(`h5`,null,n(h(E)(`cityMap.features`)),1),c(`p`,null,n(A.value.features),1)]),A.value.plays&&A.value.plays.length?(a(),f(`section`,Je,[c(`h5`,null,n(h(E)(`cityMap.plays`)),1),c(`ul`,null,[(a(!0),f(s,null,e(A.value.plays,e=>(a(),f(`li`,{key:e},n(e),1))),128))])])):p(``,!0),A.value.foods&&A.value.foods.length?(a(),f(`section`,Ye,[c(`h5`,null,n(h(E)(`cityMap.foods`)),1),c(`ul`,null,[(a(!0),f(s,null,e(A.value.foods,e=>(a(),f(`li`,{key:e},n(e),1))),128))])])):p(``,!0),c(`div`,Xe,n(h(E)(`cityMap.addr`,{addr:A.value.addr})),1)]),_:1})):p(``,!0),Dt.value.length?(a(),f(`div`,Ze,[c(`div`,Qe,n(h(E)(`cityMap.metroTitle`)),1),(a(!0),f(s,null,e(Dt.value,(e,t)=>(a(),f(`button`,{key:e.name,class:r([`ml-item`,{active:I.value===t}]),style:o({"--line":e.color}),onClick:e=>Ot(t)},[i[1]||=c(`i`,{class:`ml-bar`},null,-1),c(`span`,null,n(e.name),1)],14,$e))),128))])):p(``,!0)]))}},[[`__scopeId`,`data-v-789f30a2`]]);export{O as default};