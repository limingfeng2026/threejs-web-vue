import{B as e,F as t,Gt as n,Ht as r,I as i,R as a,Wt as o,a as s,d as c,lt as l,m as u,p as d,st as f,t as p,tt as m,u as h,v as ee,vt as g}from"./_plugin-vue_export-helper-DwdOwMIf.js";import{A as _,An as te,B as v,Ba as y,Fr as ne,Hn as re,Ir as ie,L as ae,La as b,Ma as x,Mn as oe,O as S,Qi as C,Rn as w,St as se,Tn as T,U as ce,Wi as le,Wr as E,Z as D,ar as O,ba as ue,ct as k,j as de,jr as A,mr as j,no as M,or as N,pa as fe,pr as pe,qi as me,qt as P,ro as F,ta as he,tr as ge,ya as I,z as _e}from"./three.core-BF58tRDi.js";import{_ as ve,d as ye,g as be}from"./index-OThlX9yq.js";import{t as xe}from"./SceneView-N7U0CFKp.js";import{t as Se}from"./china-DMG61Rms.js";var L={white:15789542,whiteShade:14210250,red:12653087,blue:1784427,dark:2764341,nozzle:5264734,nozzleInner:9277592,pad:4869460,padDark:3356220},R=(e,t=.5,n={})=>new j({color:e,roughness:t,metalness:.05,...n}),z={white:new pe({color:L.white,roughness:.38,metalness:.02,clearcoat:.35,clearcoatRoughness:.28}),whiteShade:R(L.whiteShade,.55),red:R(L.red,.45),blue:R(L.blue,.5),dark:R(L.dark,.55),nozzle:R(L.nozzle,.6,{metalness:.35}),nozzleInner:R(L.nozzleInner,.4,{metalness:.6}),pad:R(L.pad,.85),padDark:R(L.padDark,.9),grid:R(7041144,.4,{metalness:.5})},B=(e,t,n,r)=>{let i=new O(e,t);return i.name=n,i.userData.part=r,i.castShadow=!0,i.receiveShadow=!0,i},V=(e,t,n,r=36)=>new k(e,t,n,r,1,!1);function Ce(e=.13,t=.26,n=.4){let r=[];for(let i=0;i<=6;i++){let a=i/6,o=e+(t-e)*a**.62;r.push(new M(o,-a*n))}return new T(r,30)}var H=.32,we=.36,Te=5.42,U=H*.67;function W(e,t,n){let r=document.createElement(`canvas`);r.width=e,r.height=t,n(r.getContext(`2d`),e,t);let i=new ae(r);return i.colorSpace=C,i.anisotropy=4,i}var Ee=e=>new j({map:e,transparent:!0,roughness:.55,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),De=new Map,Oe=2400;function G(e,t){let{size:n=.3,gap:r=.135,color:i=`#16325a`,weight:a=800}=t,o=`${e.join(``)}|${n}|${r}|${i}|${a}`,s=De.get(o);if(s)return s;let c=n,l=r*e.length,u=Math.max(64,Math.round(c*Oe)),d=Math.max(64,Math.round(l*Oe)),f=d/e.length;return s=Ee(W(u,d,t=>{t.clearRect(0,0,u,d),t.fillStyle=i;let n=Math.round(Math.min(u,f)*.88);t.font=`${a} ${n}px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif`,t.textAlign=`center`,t.textBaseline=`middle`,e.forEach((e,n)=>t.fillText(e,u/2,f*(n+.5)))})),s.userData={w:c,h:l},De.set(o,s),s}function ke(e,t,n){let{r,yTop:i,theta:a,w:o,h:s,part:c,seg:l=24}=n,u=r+.004,d=Math.min(Math.PI*1.4,o/u),f=new k(u,u,s,l,1,!0,a-d/2,d),p=new O(f,t);return p.position.y=i-s/2,p.userData.part=c,e.add(p),p}function Ae(e,t,n){let{r,yTop:i,size:a=.3,gap:o=.135,color:s=`#16325a`,part:c=`stage1`}=n,l=n.thetas||[Math.PI*.2,Math.PI*1.2],u=[...t],d=G(u,{size:a,gap:o,color:s}),f=o*u.length;l.forEach(t=>ke(e,d,{r,yTop:i,theta:t,w:a,h:f,part:c}))}var K=null;function je(){return K||(K=Ee(W(384,256,(e,t,n)=>{e.fillStyle=`#c1121f`,e.fillRect(0,0,t,n),e.fillStyle=`#ffd400`;let r=(t,n,r,i=0)=>{e.beginPath();for(let a=0;a<10;a++){let o=i+Math.PI/5*a,s=a%2==0?r:r*.42,c=t+Math.sin(o)*s,l=n-Math.cos(o)*s;a===0?e.moveTo(c,l):e.lineTo(c,l)}e.closePath(),e.fill()},i=t/30;r(5*i,5*i,3*i),[[10,2],[14,5],[14,9],[10,12]].forEach(([e,t])=>r(e*i,t*i,1*i,-.35))})),K)}function q(e,t){let{r:n,y:r,theta:i,w:a=.2,h:o=.13,part:s}=t;return ke(e,je(),{r:n,yTop:r+o/2,theta:i,w:a,h:o,part:s})}function Me(){let e=W(64,64,e=>{e.fillStyle=`#8d939c`,e.fillRect(0,0,64,64),e.fillStyle=`#5b6169`;for(let t=0;t<8;t++)e.fillRect(t*8+2,0,4,64)});return e.wrapS=le,e.wrapT=le,e.repeat.set(40,1),new j({map:e,roughness:.45,metalness:.35})}function Ne(){let e=new P;e.name=`stage1`,e.userData.part=`stage1`;let t=B(V(H,H,4.6899999999999995,48),z.white,`stage1Body`,`stage1`);t.position.y=5.41/2,e.add(t);let n=B(V(H*1.03,H*1.03,.32,48),z.dark,`stage1Tail`,`stage1`);n.position.y=.52,e.add(n);for(let t of[4.6899999999999995,4.93]){let n=B(V(H*1.015,H*1.015,.045,48),z.red,`stage1Band`,`stage1`);n.position.y=t,e.add(n)}let r=Ce(.058,.125,.3);for(let t=0;t<4;t++){let n=Math.PI/2*t,i=B(r,z.nozzle,`stage1Nozzle_${t}`,`stage1`);i.position.set(Math.cos(n)*H*.56,we,Math.sin(n)*H*.56),e.add(i);let a=B(Ce(.042,.095,.26),z.nozzleInner,`stage1NozzleIn_${t}`,`stage1`);a.position.set(Math.cos(n)*H*.56,.33999999999999997,Math.sin(n)*H*.56),e.add(a)}let i=B(Ce(.055,.12,.28),z.nozzle,`stage1NozzleC`,`stage1`);return i.position.y=we,e.add(i),Ae(e,`CZ|24F`,{r:H*1.012,yTop:4.3,size:.2,gap:.2,color:`#16325a`,part:`stage1`}),q(e,{r:H*1.012,y:8.15,theta:Math.PI*.7,w:.2,h:.13,part:`stage1`}),e}function Pe(){let e=new P;e.name=`stage2`,e.userData.part=`stage2`;let t=B(V(H*1.01,H*1.01,.3700000000000001,48),Me(),`interstage`,`stage2`);t.position.y=10.469999999999999/2,e.add(t);let n=B(V(H,H,2.6799999999999997,48),z.white,`stage2Body`,`stage2`);n.position.y=13.52/2,e.add(n);for(let t of[7.68,7.9399999999999995]){let n=B(V(H*1.015,H*1.015,.05,48),z.red,`stage2Band`,`stage2`);n.position.y=t,e.add(n)}for(let t=0;t<4;t++){let n=Math.PI/2*t+Math.PI/4,r=B(Ce(.038,.075,.16),z.nozzle,`vernier_${t}`,`stage2`);r.position.set(Math.cos(n)*H*.42,Te,Math.sin(n)*H*.42),e.add(r)}return Ae(e,`中国航天`,{r:H,yTop:7.15,size:1,gap:.29,color:`#16325a`,part:`stage2`}),e}function Fe(){let e=new P;e.name=`spacecraft`,e.userData.part=`spacecraft`;let t=R(1456223,.34,{metalness:.45}),n=R(12042187,.5,{metalness:.35}),r=R(15659510,.55,{metalness:.1}),i=R(10134963,.45,{metalness:.4}),a=R(2764856,.6,{metalness:.3}),o=B(V(.245,.245,.56,32),n,`svcModule`,`spacecraft`);o.position.y=8.399999999999999,e.add(o);let s=B(V(.25,.215,.06,32),z.nozzle,`svcRing`,`spacecraft`);s.position.y=8.149999999999999,e.add(s);for(let n of[-1,1]){let r=B(new S(.028,.5,.11),t,`svcWing`,`spacecraft`);r.position.set(n*.263,8.399999999999999,0),e.add(r)}let c=B(V(.16,.245,.44,32),r,`returnCapsule`,`spacecraft`);c.position.y=8.92,e.add(c);let l=B(V(.249,.249,.024,32),a,`seamSvcCap`,`spacecraft`);l.position.y=8.712,e.add(l);let u=B(V(.16,.135,.05,28),z.whiteShade,`capsuleLid`,`spacecraft`);u.position.y=9.159999999999998,e.add(u),q(e,{r:.222,y:8.884799999999998,theta:Math.PI*.35,w:.11,h:.074,part:`spacecraft`});let d=B(V(.165,.165,.46,32),i,`orbitalModule`,`spacecraft`);d.position.y=9.459999999999999,e.add(d);let f=B(V(.168,.168,.022,28),a,`seamCapOrb`,`spacecraft`);f.position.y=9.192999999999998,e.add(f);for(let n of[-1,1]){let r=B(new S(.026,.4,.1),t,`orbWing`,`spacecraft`);r.position.set(n*.181,9.459999999999999,0),e.add(r)}let p=B(V(.085,.075,.11,24),z.whiteShade,`dockPort`,`spacecraft`);p.position.y=9.74,e.add(p);let m=B(new b(.072,.012,10,28),z.nozzle,`dockRing`,`spacecraft`);return m.position.y=9.78,m.rotation.x=Math.PI/2,e.add(m),e}function Ie(){let e=new P;e.name=`fairing`,e.userData.part=`fairing`;let t=H*1.14,n=1.35,r=new pe({color:L.white,roughness:.42,metalness:.02,clearcoat:.25,clearcoatRoughness:.35,side:2}),i=[];for(let e=0;e<=18;e++){let n=e/18,r=t*Math.cos(n*Math.PI*.5)**.85;i.push(new M(Math.max(.02,r),9.45+n*1.0500000000000003))}return[{name:`fairingHalfA`,phi0:0},{name:`fairingHalfB`,phi0:Math.PI}].forEach(({name:a,phi0:o},s)=>{let c=new P;c.name=a,c.userData.part=`fairing`;let l=B(new k(t,t,n,24,1,!0,o,Math.PI),r,`fairingBarrel_${s}`,`fairing`);l.position.y=8.775,c.add(l);let u=B(new T(i,24,o,Math.PI),r,`fairingNose_${s}`,`fairing`);c.add(u);let d=o+Math.PI/2,f=B(new S(.05,n*.92,.02),z.red,`fairingStripe`,`fairing`);f.position.set(Math.sin(d)*.37679999999999997,8.775,Math.cos(d)*.37679999999999997),f.rotation.y=d,c.add(f);let p=o+Math.PI*.2;Ae(c,`神箭`,{r:t*.995,yTop:9.206999999999999,size:.35,gap:.4,color:`#e28b09`,part:`fairing`,thetas:[p]}),q(c,{r:t*.995,y:8.2755,theta:p,w:.26,h:.173,part:`fairing`}),e.add(c)}),e}function Le(){let e=new P;e.name=`escapeTower`,e.userData.part=`escapeTower`;let t=B(V(.1,.15,.22,20),z.white,`towerSkirt`,`escapeTower`);t.position.y=10.61,e.add(t);let n=B(V(.045,.06,.62,16),z.white,`towerStem`,`escapeTower`);n.position.y=11.06,e.add(n);let r=B(V(.018,.11,.4,18),z.white,`towerCone`,`escapeTower`);r.position.y=11.57,e.add(r);let i=B(new D(.038,.18,12),z.dark,`towerTip`,`escapeTower`);i.position.y=11.83,e.add(i);for(let t=0;t<4;t++){let n=Math.PI/2*t+Math.PI/4,r=B(new S(.24,.3,.015),z.grid,`towerFin_${t}`,`escapeTower`);r.position.set(Math.cos(n)*.06,10.92,Math.sin(n)*.06),r.rotation.y=-n,e.add(r)}for(let t=0;t<4;t++){let n=Math.PI/2*t+Math.PI/4,r=B(Ce(.026,.055,.13),z.nozzle,`towerNoz_${t}`,`escapeTower`);r.position.set(Math.cos(n)*.1,10.52,Math.sin(n)*.1),r.rotation.z=Math.cos(n)*.35,r.rotation.x=-Math.sin(n)*.35,e.add(r)}let a=B(V(.075,.075,.05,16),z.red,`towerRing`,`escapeTower`);return a.position.y=11.36,e.add(a),e}var Re=[];function ze(){let e=new P;e.name=`boosters`,e.userData.part=`boosters`,Re.length=0;let t=we,n=.517248;for(let r=0;r<4;r++){let i=Math.PI/2*r+Math.PI/4,a=Math.cos(i)*n,o=Math.sin(i)*n,s=new P;s.name=`booster_${r}`,s.userData.part=`booster`,s.userData.index=r,s.position.set(a,0,o);let c=B(V(U,U,2.62,32),z.white,`boosterBody_${r}`,`booster`);c.position.y=3.34/2,s.add(c);let l=[];for(let e=0;e<=10;e++){let t=e/10;l.push(new M(Math.max(.012,U*Math.cos(t*Math.PI*.5)),2.98+t*.34))}s.add(B(new T(l,32),z.white,`boosterHead_${r}`,`booster`));for(let e of[i+.5,i-.5]){let t=B(new S(.035,1.9,.018),z.red,`boosterStripe_${r}`,`booster`),n=Math.sin(e-i)*.22540000000000002,a=Math.cos(e-i)*.22540000000000002;t.position.set(n,1.71,a),t.rotation.y=e-i,s.add(t)}let u=B(Ce(U*.34,U*.56,.28),z.nozzle,`boosterNozzle_${r}`,`booster`);u.position.y=t,s.add(u);let d=B(new S(.3,.06,.06),z.dark,`boosterStrut_${r}`,`booster`);d.position.set(-a*.42,1.4100000000000001,-o*.42),d.rotation.y=-i,s.add(d);let f=qe(.5,!0);f.name=`boosterFlame_${r}`,f.position.set(0,.32,0),s.add(f),Re.push(f),e.add(s)}return e}function Be(){let e=new P;e.name=`launchPad`;let t=new O(new me(2.2,5.6,48),z.pad);t.name=`padDeck`,t.userData.part=`pad`,t.rotation.x=-Math.PI/2,t.position.y=0,t.receiveShadow=!0,e.add(t);let n=B(new k(5.6,5.6,2.2,48,1,!0),z.pad,`padOuterWall`,`pad`);n.position.y=-1.1,e.add(n);let r=B(new k(2.2,2.2,2.2,32,1,!0),z.padDark,`padWell`,`pad`);r.position.y=-1.1,r.material.side=2,e.add(r);let i=B(new v(2.2,32),z.padDark,`padWellFloor`,`pad`);i.rotation.x=-Math.PI/2,i.position.y=-2.18,e.add(i);let a=B(new b(5.6,.12,8,48),z.padDark,`padRim`,`pad`);a.rotation.x=Math.PI/2,a.position.y=0,e.add(a);let o=new j({color:2837126,roughness:.52,metalness:.35}),s=new j({color:3756158,roughness:.7,metalness:.25}),c=new j({color:13673761,roughness:.45,metalness:.45}),l=.55,u=1.72,d=B(new k(u,u,l,28,1,!0),o,`platformWall`,`pad`);d.position.y=l/2,e.add(d);let f=B(new me(1,u,28),o,`platformTop`,`pad`);f.rotation.x=-Math.PI/2,f.position.y=l,e.add(f);let p=B(new k(1,1,l,20,1,!0),s,`platformHole`,`pad`);p.position.y=l/2,p.material.side=2,e.add(p);let m=B(new b(u,.05,6,28),c,`platformRim`,`pad`);m.rotation.x=Math.PI/2,m.position.y=l,e.add(m);for(let t=0;t<4;t++){let n=Math.PI/2*t+Math.PI/4,r=B(new S(.24,.55,.24),s,`platformLeg_${t}`,`pad`);r.position.set(Math.cos(n)*1.85,l*.5,Math.sin(n)*1.85),r.rotation.z=Math.cos(n)*.42,r.rotation.x=-Math.sin(n)*.42,e.add(r)}for(let t=0;t<4;t++){let n=Math.PI/2*t+Math.PI/4,r=B(new S(.55,l,.55),c,`platformSaddle_${t}`,`pad`);r.position.set(Math.cos(n)*.96,l/2,Math.sin(n)*.96),e.add(r)}for(let t=0;t<4;t++){let n=Math.PI/2*t+Math.PI/4,r=B(new S(.26,1.1,.26),z.dark,`padLeg_${t}`,`pad`);r.position.set(Math.cos(n)*3.4,.5,Math.sin(n)*3.4),e.add(r)}let h=new P;h.position.set(-3.62,0,-1.52),h.rotation.y=-.398;let ee=13.4;for(let e of[-1,1])for(let t of[-1,1]){let n=B(new S(.11,ee,.11),z.grid,`towerPost`,`pad`);n.position.set(e,ee/2,t),h.add(n)}let g=1.28;for(let e=0,t=.55;t<=13.41;e++,t+=g){for(let n of[-1,1]){let r=B(new S(2,.06,.06),e%4==0?z.red:z.grid,`towerBeam`,`pad`);r.position.set(0,t,n),h.add(r)}for(let e of[-1,1]){let n=B(new S(.06,.06,2),z.grid,`towerBeam`,`pad`);n.position.set(e,t,0),h.add(n)}if(e%2==1){let e=B(new S(2.14,.045,2.14),z.dark,`towerDeck`,`pad`);e.position.set(0,t,0),h.add(e)}for(let n of[-1,1]){let r=B(new S(.05,g*1.25,.05),z.grid,`towerBrace`,`pad`);r.position.set(0,t+g/2,n),r.rotation.z=e%2?.78:-.78,h.add(r)}for(let n of[-1,1]){let r=B(new S(.05,g*1.25,.05),z.grid,`towerBrace`,`pad`);r.position.set(n,t+g/2,0),r.rotation.x=e%2?.78:-.78,h.add(r)}}for(let[e,t]of[[4,2.6],[8.2,2.6],[11.2,2.4]]){let n=B(new S(t,.09,.09),z.grid,`towerArm`,`pad`);n.position.set(1+t/2-.05,e,0),h.add(n);let r=B(new S(.12,.44,.44),z.dark,`towerClamp`,`pad`);r.position.set(1+t-.05,e,0),h.add(r);let i=B(new S(.16,.24,.24),z.dark,`towerHinge`,`pad`);i.position.set(.96,e,0),h.add(i)}let _=B(new S(2.3,.08,2.3),z.dark,`towerCap`,`pad`);_.position.set(0,13.44,0),h.add(_);let te=B(new k(.045,.05,2.3,8),z.grid,`towerMast`,`pad`);te.position.set(0,14.6,0),h.add(te);let y=B(new D(.055,.36,8),z.dark,`towerTip`,`pad`);y.position.set(0,15.9,0),h.add(y),e.add(h);let ne=W(160,160,(e,t,n)=>{let r=e.createRadialGradient(t/2,n/2,t*.05,t/2,n/2,t*.5);r.addColorStop(0,`rgba(255,255,252,0.95)`),r.addColorStop(.22,`rgba(255,241,216,0.9)`),r.addColorStop(.46,`rgba(255,208,152,0.5)`),r.addColorStop(.72,`rgba(255,172,98,0.2)`),r.addColorStop(1,`rgba(255,150,70,0)`),e.fillStyle=r,e.fillRect(0,0,t,n)}),re=new N({map:ne,transparent:!0,blending:2,depthWrite:!1,side:2,toneMapped:!1,opacity:0}),ie=new O(new A(7.6,5.2),re);return ie.name=`groundJet`,ie.rotateX(-Math.PI/2),ie.position.set(0,.585,.4),ie.visible=!1,e.add(ie),e.userData.groundJet=ie,e}var Ve=`
  attribute float aSeed;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aRad;     // 0~1，落点在半径上的位置（已开方，面积均匀）
  attribute float aAng;     // 起始相位角
  attribute float aSize;

  uniform float uTime;
  uniform float uLength;
  uniform float uRadius;
  uniform float uPower;
  uniform float uPointScale;  // 蓝芯层用更细的粒子
  uniform float uTurb;        // 抖动幅度系数

  varying float vLife;      // 0 = 刚出喷口，1 = 烧完
  varying float vSeed;
  varying float vRad;       // 落点在半径上的位置，0 = 正中心

  void main() {
    // 寿命循环：每颗粒子按自己的速度从喷口跑到焰尾再重生（流速又提快一档）
    float life = fract(uTime * 0.98 * aSpeed + aPhase);

    // 焰流长度缓慢伸缩：两路不同周期叠加，看起来就是尾巴在长长短短地切换
    float pulse = 1.0 + 0.055 * sin(uTime * 2.15 + 0.4) + 0.035 * sin(uTime * 4.30 + 1.7);
    float len = uLength * pulse;

    // 包络：喷口收着，中段鼓开，往下不再收成一根针，而是慢慢散成喇叭口
    float env = mix(0.42, 1.0, smoothstep(0.0, 0.26, life));
    env *= mix(1.0, 0.30, smoothstep(0.38, 1.0, life));
    env *= mix(1.0, 1.70, smoothstep(0.22, 1.0, life));

    // 激波菱形：节点处焰流鼓一圈，腰部收窄，轮廓本身就是一串菱形
    float seg = life * 6.0;
    float nodeK = pow(1.0 - abs(fract(seg) * 2.0 - 1.0), 3.0);
    nodeK *= smoothstep(0.02, 0.10, life) * (1.0 - smoothstep(0.45, 0.80, life));
    env *= 1.0 + 0.18 * nodeK;

    // 螺旋漂移，让焰流带一点卷
    float ang = aAng + life * 1.15 + sin(uTime * 1.6 + aSeed * 12.0) * 0.20;
    float r = aRad * uRadius * env;

    vec3 p;
    p.x = cos(ang) * r + sin(uTime * 7.0 + aSeed * 21.0) * (0.020 + 0.075 * life) * uTurb;
    p.z = sin(ang) * r + cos(uTime * 6.0 + aSeed * 17.0) * (0.020 + 0.075 * life) * uTurb;
    p.y = -life * len + sin(uTime * 13.0 + aSeed * 31.0) * 0.015 * (1.0 - life) * uTurb;

    vLife = life;
    vSeed = aSeed;
    vRad = aRad;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    // 粒子越到尾部越蓬，喷口处密而小
    float grow = 0.62 + 1.15 * life;
    gl_PointSize = (0.42 * aSize * grow) * uPointScale * (900.0 / -mv.z) * (0.35 + 0.65 * uPower);
    gl_Position = projectionMatrix * mv;
  }
`,He=`
  uniform float uPower;
  uniform float uCore;      // 1 = 蓝焰芯层，0 = 主焰
  varying float vLife;
  varying float vSeed;
  varying float vRad;

  void main() {
    // 高斯软圆：从中心到边缘连续衰减，不会出现硬边小圆片
    vec2 q = gl_PointCoord - 0.5;
    float d = length(q) * 2.0;
    float soft = exp(-d * d * 2.4) - 0.0907;
    if (soft <= 0.001) discard;

    // 焰芯白炽 → 钢蓝 → 火金 → 边缘淡紫金：整体不艳不脏，亮度靠加色叠
    vec3 whiteHot  = vec3(0.68, 0.83, 0.94);  // 焰芯近白炽（冷白，靠 bloom 提亮，不死白）
    vec3 steel     = vec3(0.26, 0.44, 0.68);  // 中段钢蓝
    vec3 fireGold  = vec3(0.94, 0.72, 0.26);  // 外圈金黄（不透明段的主色）
    vec3 violetGold = vec3(0.78, 0.66, 0.44); // 边缘淡紫金偏金
    vec3 ember     = vec3(0.82, 0.56, 0.16);  // 尾部余烬：金黄偏暗

    // 径向四段过渡：轴心白炽 → 钢蓝 → 火金 → 边缘淡紫金
    float rNorm = clamp(vRad, 0.0, 1.0);

    // 轴向：喷口附近最热
    float heat = 1.0 - smoothstep(0.0, 0.72, vLife);

    vec3 col = mix(fireGold, violetGold, smoothstep(0.70, 1.0, rNorm));
    col = mix(steel, col, smoothstep(0.30, 0.70, rNorm));
    col = mix(whiteHot, col, smoothstep(0.10, 0.34, rNorm));
    // 喷口段再往里压白一点，但别压满，否则加色叠起来整根焰都变死白
    col = mix(col, whiteHot, (1.0 - smoothstep(0.06, 0.40, rNorm)) * heat * 0.62);
    // 焰尾转暖：从喷口白炽一路压到金黄，尾端再压暗成"金黄偏暗黑"
    col = mix(col, ember, smoothstep(0.50, 0.92, vLife));
    col *= mix(1.0, 0.55, smoothstep(0.88, 1.0, vLife));

    if (uCore > 0.5) {
      // 蓝芯层：整层冷青白，中心最实
      col = mix(vec3(0.42, 0.76, 0.98), whiteHot, pow(heat, 1.5));
      col = mix(col, ember, smoothstep(0.62, 0.96, vLife) * 0.85);
    }

    // 马赫环 / 激波菱形串：粒子层只做一点微弱呼应，真菱形由 shockCore 那层画
    float seg = vLife * 6.0;
    float nodeK = pow(1.0 - abs(fract(seg) * 2.0 - 1.0), 5.0);
    float diamondR = 1.0 - smoothstep(0.08, 0.30, rNorm);
    float shock = nodeK * diamondR * (1.0 - smoothstep(0.45, 0.78, vLife));
    shock *= smoothstep(0.02, 0.08, vLife);
    col += vec3(0.72, 0.96, 1.00) * shock * 0.10;

    // 首尾淡出：喷口不硬切，焰尾拉得更长再收
    float fade = smoothstep(0.0, 0.10, vLife) * (1.0 - smoothstep(0.88, 1.0, vLife));
    // 单粒子透明度：11.8 单位 = 11.8 km 的标尺下相机离箭 20~30 单位，粒子点径只有十几像素，
    // 原来 0.02 的系数叠不满一片亮，火焰几乎看不见 —— 这里按"看得见"重定到 0.07 量级
    float a = soft * fade * (0.070 + 0.050 * vSeed) * uPower;
    // 激波节点更实、腰更透，整体保持高通透
    a *= 1.0 + shock * 2.0;

    if (uCore > 0.5) {
      // 焰芯层要"不透明"：alpha 拉高，叠成实心白炽芯
      a *= 0.85;
    } else {
      // 边缘也保持金黄不透明，不再往透明掉
      a *= 0.55 + 0.45 * smoothstep(0.10, 0.52, vRad);
    }

    gl_FragColor = vec4(col, a);
  }
`,Ue=`
  attribute float aSeed;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aRad;
  attribute float aAng;
  attribute float aSize;

  uniform float uTime;
  uniform float uLength;
  uniform float uRadius;
  uniform float uPower;

  varying float vLife;
  varying float vSeed;

  void main() {
    // 渣子掉得比焰流快得多，冲到尾部就烧没了
    float life = fract(uTime * 1.55 * aSpeed + aPhase);

    // 和主焰同步的伸长脉动，尾巴长短切换时渣子也跟着甩远甩近
    float pulse = 1.0 + 0.055 * sin(uTime * 2.15 + 0.4) + 0.035 * sin(uTime * 4.30 + 1.7);
    float len = uLength * pulse;

    // 越往下甩得越开，像被气流吹散的碎渣
    float ang = aAng + life * 2.2;
    float r = aRad * uRadius * (0.5 + 1.9 * life);
    vec3 p;
    p.x = cos(ang) * r + sin(uTime * 9.0 + aSeed * 33.0) * 0.09 * life;
    p.z = sin(ang) * r + cos(uTime * 8.0 + aSeed * 27.0) * 0.09 * life;
    p.y = -life * len * 1.15 + sin(uTime * 11.0 + aSeed * 19.0) * 0.05 * life;

    vLife = life;
    vSeed = aSeed;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float grow = 1.0 - 0.55 * life;
    gl_PointSize = (0.085 * aSize * grow) * (900.0 / -mv.z) * (0.35 + 0.65 * uPower);
    gl_Position = projectionMatrix * mv;
  }
`,We=`
  uniform float uTime;
  uniform float uPower;
  varying float vLife;
  varying float vSeed;

  void main() {
    vec2 q = gl_PointCoord - 0.5;
    float d = length(q) * 2.0;
    if (d > 1.0) discard;
    float soft = 1.0 - smoothstep(0.25, 1.0, d);

    // 渣子只在焰尾出现：前段不冒渣，落到尾部才一颗颗炸出来
    vec3 c = mix(vec3(0.94, 0.86, 0.62), vec3(0.98, 0.66, 0.30), smoothstep(0.65, 1.0, vLife));
    // 随机闪烁，避免每颗都稳定发光像贴图
    float flick = 0.72 + 0.28 * sin(uTime * 26.0 + vSeed * 61.0);

    float fade = smoothstep(0.52, 0.72, vLife) * (1.0 - smoothstep(0.90, 0.98, vLife));
    float a = soft * fade * flick * 0.62 * uPower;

    gl_FragColor = vec4(c, a);
  }
`;function Ge({count:e,length:t,radius:n,pointScale:r=1,turb:i=1,core:a=0,spark:o=!1}){let s=new Float32Array(e*3),c=new Float32Array(e),l=new Float32Array(e),u=new Float32Array(e),d=new Float32Array(e),f=new Float32Array(e),p=new Float32Array(e);for(let t=0;t<e;t++)c[t]=Math.random(),l[t]=Math.random(),u[t]=.7+Math.random()*.6,d[t]=Math.random()**.72,f[t]=Math.random()*Math.PI*2,p[t]=.75+Math.random()*.6;let m=new de;m.setAttribute(`position`,new _(s,3)),m.setAttribute(`aSeed`,new _(c,1)),m.setAttribute(`aPhase`,new _(l,1)),m.setAttribute(`aSpeed`,new _(u,1)),m.setAttribute(`aRad`,new _(d,1)),m.setAttribute(`aAng`,new _(f,1)),m.setAttribute(`aSize`,new _(p,1));let h=new he({uniforms:{uTime:{value:0},uPower:{value:0},uLength:{value:t},uRadius:{value:n},uPointScale:{value:r},uTurb:{value:i},uCore:{value:a}},vertexShader:o?Ue:Ve,fragmentShader:o?We:He,transparent:!0,blending:2,depthWrite:!1,depthTest:!0}),ee=new ne(m,h);return ee.name=o?`exhaustSparks`:a>.5?`exhaustPlumeCore`:`exhaustPlume`,ee.frustumCulled=!1,ee.renderOrder=o?12:a>.5?11:10,{points:ee,mat:h}}function Ke(e=3.6){let t=1024,n=document.createElement(`canvas`);n.width=256,n.height=t;let r=n.getContext(`2d`);r.clearRect(0,0,256,t);for(let e=0;e<6;e++){let n=(e+.5)*(t/6),i=t/6*.44,a=1-e/5*.58,o=r.createLinearGradient(90.88,0,165.12,0);o.addColorStop(0,`rgba(66,72,190,0)`),o.addColorStop(.2,`rgba(78,86,205,${.3*a})`),o.addColorStop(.4,`rgba(150,190,240,${.55*a})`),o.addColorStop(.5,`rgba(244,252,255,${.95*a})`),o.addColorStop(.6,`rgba(150,190,240,${.55*a})`),o.addColorStop(.8,`rgba(78,86,205,${.3*a})`),o.addColorStop(1,`rgba(66,72,190,0)`),r.save(),r.filter!==void 0&&(r.filter=`blur(2px)`),r.beginPath(),r.moveTo(128,n-i),r.lineTo(165.12,n),r.lineTo(128,n+i),r.lineTo(90.88,n),r.closePath(),r.fillStyle=o,r.fill(),r.filter!==void 0&&(r.filter=`none`);let s=r.createRadialGradient(128,n,0,128,n,81.664);s.addColorStop(0,`rgba(248,253,255,${.42*a})`),s.addColorStop(1,`rgba(248,253,255,0)`),r.fillStyle=s,r.fillRect(0,0,256,t),r.restore()}let i=new ae(n);i.colorSpace=C,i.needsUpdate=!0;let a=new A(1.05,e,1,1);a.translate(0,-e/2,0);let o=new N({map:i,transparent:!0,opacity:0,blending:2,depthWrite:!1,depthTest:!0,side:2,toneMapped:!1}),s=new P;s.name=`shockCore`;let c=new O(a,o);c.renderOrder=13,c.frustumCulled=!1;let l=c.clone();return l.rotation.y=Math.PI/2,s.add(c),s.add(l),{group:s,mat:o}}function qe(e=1,t=!1){let n=new P;n.name=`flame`,n.scale.setScalar(e);let r=Ge({count:t?520:1200,length:5.8,radius:.42,pointScale:1.35,turb:1,core:0}),i=Ge({count:t?380:900,length:4.6,radius:.2,pointScale:1.1,turb:.5,core:1});n.add(r.points),n.add(i.points);let a=[r.mat,i.mat];if(!t){let e=Ge({count:200,length:5.2,radius:.3,turb:1,spark:!0});n.add(e.points),a.push(e.mat);let t=Ke(3.4);n.add(t.group),a.push(t.mat)}n.userData.materials=a,n.userData.setPower=e=>{a.forEach(t=>{t.uniforms&&t.uniforms.uPower?t.uniforms.uPower.value=e:t.opacity=e*.88}),n.visible=e>.01};let o=[];if(r.mat.uniforms.uLength&&o.push([r.mat.uniforms.uLength,5.8]),i.mat.uniforms.uLength&&o.push([i.mat.uniforms.uLength,4.6]),!t){let e=a[2];e&&e.uniforms&&e.uniforms.uLength&&o.push([e.uniforms.uLength,5.2])}let s=n.children.find(e=>e.name===`shockCore`);return n.userData.setLen=e=>{let t=Math.max(.02,Math.min(1.6,e));o.forEach(([e,n])=>e.value=n*t),s&&s.scale.set(1,t,1)},n.userData.setWide=e=>{let t=Math.max(.6,Math.min(2.2,e));n.scale.set(t,1,t)},n.userData.tick=e=>{a.forEach(t=>{t.uniforms&&t.uniforms.uTime&&(t.uniforms.uTime.value=e)})},n.userData.setPower(0),n.userData.setLen(1),n}function Je(){let e=new P;e.name=`satellite`;let t=new j({color:12042187,roughness:.5,metalness:.35}),n=new j({color:15659510,roughness:.55,metalness:.1}),r=new j({color:10134963,roughness:.45,metalness:.4}),i=new j({color:2764856,roughness:.6,metalness:.3}),a=new j({color:1586524,roughness:.3,metalness:.7}),o=new j({color:2830908,roughness:.65,metalness:.55}),s=.56,c=.245,l=.165,u=new O(new k(c,c,s,32),t);u.position.y=s/2,e.add(u);let d=new O(new k(c*1.02,c*.88,.07,28),o);d.position.y=.02,e.add(d);let f=new O(new k(.16,c,.44,32),n);f.position.y=.8,e.add(f);let p=new O(new k(c*1.015,c*1.015,.024,32),i);p.position.y=.5920000000000001,e.add(p);let m=new O(new k(.16,.135,.05,28),n);m.position.y=1.04,e.add(m);let h=new O(new k(l,l,.46,32),r);h.position.y=1.34,e.add(h);let ee=new O(new k(l*1.02,l*1.02,.022,28),i);ee.position.y=1.0730000000000002,e.add(ee);let g=new O(new k(.085,.075,.11,24),t);g.position.y=1.62,e.add(g);let _=new O(new b(.072,.012,10,28),o);_.position.y=1.57+.09,_.rotation.x=Math.PI/2,e.add(_);let te=[],v=(t,n,r,i)=>{let o=new P;o.position.set(t*r,n,0);let s=new O(new S(i,.02,.26),a);s.position.x=t*(i/2+.015),o.add(s),o.rotation.z=t*Math.PI/2,e.add(o),te.push({hinge:o,s:t})};return[-1,1].forEach(e=>{v(e,.28,.257,.5),v(e,1.34,.17700000000000002,.62)}),e.userData.deploy=e=>{let t=1-(1-Math.min(1,Math.max(0,e)))**3;te.forEach(({hinge:e,s:n})=>{e.rotation.z=Math.PI/2*n*(1-t)})},e.userData.deploy(0),e}function Ye(){let e=new P;e.name=`ShenzhouRocket`,e.userData.totalHeight=11.8,e.add(Ne()),e.add(Pe()),e.add(Fe()),e.add(Ie()),e.add(Le()),e.add(ze());let t=qe();return t.position.y=.09,e.add(t),e.userData.flame=t,e.userData.boosterFlames=Re.slice(),e.userData.parts={stage1:e.getObjectByName(`stage1`),stage2:e.getObjectByName(`stage2`),fairing:e.getObjectByName(`fairing`),fairingHalfA:e.getObjectByName(`fairingHalfA`),fairingHalfB:e.getObjectByName(`fairingHalfB`),spacecraft:e.getObjectByName(`spacecraft`),escapeTower:e.getObjectByName(`escapeTower`),boosters:e.getObjectByName(`boosters`)},e.userData.nozzleY={stage1:.04,stage2:Te},e.traverse(e=>{e.isMesh&&(e.material&&(e.material.transparent||e.material===z.grid)&&(e.castShadow=!1),/Stripe|Seam|Band|gridFin|towerFin/.test(e.name)&&(e.castShadow=!1))}),e}var Xe=new F(15,14,13).normalize(),Ze=`
  varying vec3 vPos;
  varying vec3 vNrm;
  varying vec3 vEye;
  varying vec2 vUv;

  void main() {
    vPos = normalize(position);
    vNrm = normalize(mat3(modelMatrix) * normal);
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vEye = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`,J=`
  precision highp float;

  varying vec3 vPos;
  varying vec3 vNrm;
  varying vec3 vEye;
  varying vec2 vUv;

  uniform vec3 uSun;
  uniform sampler2D uMap;

  void main() {
    // 真·卫星贴图（public/3d/earth/earth-day.jpg，等距柱状投影）。
    // 这里直接按贴图的 sRGB 值参与光照：ShaderMaterial 不走 three 的颜色管理，
    // 若再 pow(2.2) 线性化又没做输出编码，整颗球会发灰、糊成一片蓝。
    vec3 base = texture2D(uMap, vUv).rgb;

    // 纯物理光照：没有自发光，日光按法线夹角给，环境光给一点点（夜面保留陆地轮廓）
    float ndl = max(dot(normalize(vNrm), uSun), 0.0);
    vec3 col = base * (0.16 + 1.06 * ndl);

    // 大气边缘：贴着球缘一圈冷蓝，别做成一圈发光描边
    float rim = pow(1.0 - clamp(dot(normalize(vNrm), normalize(vEye)), 0.0, 1.0), 3.0);
    col += vec3(0.20, 0.46, 0.88) * rim * 0.30 * ndl;

    gl_FragColor = vec4(col, 1.0);
  }
`,Qe=`
  varying vec3 vNrm;
  varying vec3 vEye;
  void main() {
    vNrm = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vEye = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`,$e=`
  precision highp float;
  varying vec3 vNrm;
  varying vec3 vEye;
  uniform vec3 uSun;
  uniform float uPow;      // 光晕收束：值小 = 宽而柔的渐隐，值大 = 贴边细线
  uniform float uStrength; // 光晕强度
  uniform vec3 uTint;      // 光晕颜色

  void main() {
    float cosv = clamp(dot(normalize(vNrm), normalize(vEye)), 0.0, 1.0);
    float rim = pow(1.0 - cosv, uPow);
    // 向阳侧更亮，背阳侧留一点余光（参考实拍：晨昏线附近仍有一圈淡蓝）
    float lit = clamp(dot(normalize(vNrm), uSun) * 0.5 + 0.5, 0.0, 1.0);
    gl_FragColor = vec4(uTint, rim * uStrength * (0.32 + 0.68 * lit));
  }
`,et=`
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  void main() {
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`,tt=`
  precision highp float;
  uniform vec3 glowColor;
  uniform float c;
  uniform float p;
  uniform float uIntensity;
  uniform float uOpacity;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float intensity = pow(clamp(c - dot(normalize(vNormal), viewDir), 0.0, 1.0), p) * uIntensity;
    gl_FragColor = vec4(glowColor * intensity, clamp(intensity, 0.0, 1.0) * uOpacity);
  }
`,nt=`
  varying vec2 vUv;
  varying vec3 vNrm;
  varying vec3 vWPos;
  void main() {
    vUv = uv;
    vNrm = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`,rt=`
  precision highp float;
  varying vec2 vUv;
  varying vec3 vNrm;
  varying vec3 vWPos;
  uniform sampler2D uCloud;
  uniform vec3 uSun;
  uniform float uOpacity;
  uniform float uFresPow;

  void main() {
    vec3 c = texture2D(uCloud, vUv).rgb;
    float dens = max(c.r, max(c.g, c.b));
    // 0.30 以下当晴空、0.92 以上当厚云：中间给一段柔坡，云的边缘才不硬
    float a = smoothstep(0.30, 0.92, dens);
    float lit = clamp(dot(normalize(vNrm), uSun) * 0.85 + 0.32, 0.0, 1.0);

    // 菲涅尔：视线越贴着球面走（球缘、晨昏线附近），穿过的大气越厚，
    // 云层就越实、越偏蓝；正对着看时云薄而透，地面看得清
    vec3 viewDir = normalize(cameraPosition - vWPos);
    float ndv = clamp(dot(normalize(vNrm), viewDir), 0.0, 1.0);
    float fres = pow(1.0 - ndv, uFresPow);
    float thick = clamp(0.48 + 1.05 * fres, 0.0, 1.45);

    vec3 white = vec3(0.97, 0.985, 1.0) * (0.30 + 0.70 * lit);
    // 掠射时往冷蓝偏一点，云的厚度感才像大气而不是一张白纸
    vec3 col = mix(white, vec3(0.56, 0.78, 1.0), 0.46 * fres);
    gl_FragColor = vec4(col, a * uOpacity * (0.45 + 0.55 * lit) * thick);
  }
`;function it(e=6371,t=100){let n=new P;n.name=`earth`;let r=new x().load(`/threejs-web-vue/3d/earth/earth-day.jpg`);r.colorSpace=C,r.anisotropy=16,r.minFilter=re,r.magFilter=w,r.generateMipmaps=!0;let i=new O(new fe(e,160,120),new he({uniforms:{uSun:{value:Xe.clone()},uMap:{value:r}},vertexShader:Ze,fragmentShader:J,polygonOffset:!0,polygonOffsetFactor:1,polygonOffsetUnits:1}));i.name=`earthBody`;let a=49.0394*Math.PI/180,o=280.2954/360*Math.PI*2,s=new F(-Math.cos(o)*Math.sin(a),Math.cos(a),Math.sin(o)*Math.sin(a)),c=Math.atan2(s.z,s.x)-Math.PI/2,l=new E().setFromAxisAngle(new F(0,1,0),c),u=new E().setFromAxisAngle(new F(1,0,0),-a);n.quaternion.copy(u).multiply(l),n.add(i);let d=new x().load(`/threejs-web-vue/3d/earth/clouds.jpg`);d.colorSpace=C,d.anisotropy=16,d.minFilter=re,d.magFilter=w,d.generateMipmaps=!0;let f=new O(new fe(e*1.008,128,96),new he({uniforms:{uCloud:{value:d},uSun:{value:Xe.clone()},uOpacity:{value:.62},uFresPow:{value:2.7}},vertexShader:nt,fragmentShader:rt,transparent:!0,depthWrite:!1}));f.name=`earthClouds`,f.renderOrder=2,n.add(f);let p=new O(new fe(e+t/2,128,96),new he({uniforms:{uSun:{value:Xe.clone()},uPow:{value:6.1},uStrength:{value:2.3},uTint:{value:new ce(.14,.42,.98)}},vertexShader:Qe,fragmentShader:$e,transparent:!0,depthWrite:!1,blending:2}));p.name=`earthAtmosphere`,n.add(p);let m=new O(new fe(e*1.08,128,96),new he({uniforms:{glowColor:{value:new ce(.14,.42,.98)},c:{value:.5},p:{value:8},uIntensity:{value:2.4},uOpacity:{value:1}},vertexShader:et,fragmentShader:tt,side:1,transparent:!0,depthWrite:!1,blending:2}));return m.name=`earthHalo`,m.renderOrder=5,n.add(m),n.position.set(0,-e,0),n}function at(e=420,t=.05){let n=new fe(e+.02,72,22,0,Math.PI*2,0,t),r=new j({color:3158585,roughness:.95,metalness:0}),i=new O(n,r);return i.name=`localGround`,i.position.y=-e,i.receiveShadow=!0,i}var ot=Math.PI/180;function st(e,t,n){let r=(90-t)*ot,i=(e+180)*ot,a=Math.sin(r);return new F(-Math.cos(i)*a,Math.cos(r),Math.sin(i)*a).multiplyScalar(n)}var ct=`
  attribute float aDist;
  varying float vD;
  void main() {
    vD = aDist;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,lt=`
  precision highp float;
  uniform vec3 uBase;
  uniform vec3 uHead;
  uniform float uTime;
  uniform float uSpeed;
  uniform float uOpacity;
  varying float vD;

  void main() {
    // aDist 已按每条环的总长归一化到 0..1，时间一推就是一段亮光绕圈跑
    float t = fract(vD - uTime * uSpeed);
    float head = smoothstep(0.18, 0.0, t);
    float glow = 0.45 + 0.55 * head * head;
    vec3 c = mix(uBase, uHead, head);
    gl_FragColor = vec4(c, glow * uOpacity);
  }
`;function ut(e){let t=new P;t.name=`chinaOutline`;let n=e*1.006,r=new he({uniforms:{uBase:{value:new ce(5226472)},uHead:{value:new ce(12447999)},uTime:{value:0},uSpeed:{value:.24},uOpacity:{value:1}},vertexShader:ct,fragmentShader:lt,transparent:!0,depthWrite:!1,blending:2}),i=Se.features&&Se.features[0],a=i&&i.geometry&&i.geometry.coordinates||[],o=0;for(let e of a)for(let i of e){if(!i||i.length<3)continue;let e=1/0,a=-1/0,s=1/0,c=-1/0;for(let[t,n]of i)t<e&&(e=t),t>a&&(a=t),n<s&&(s=n),n>c&&(c=n);let l=Math.max(a-e,c-s);if(i.length<40&&l<1.6)continue;let u=i.map(([e,t])=>st(e,t,n));u.push(u[0].clone());let d=u.length,f=new Float32Array(d),p=0;for(let e=1;e<d;e++)p+=u[e].distanceTo(u[e-1]),f[e]=p;if(p<=0)continue;for(let e=0;e<d;e++)f[e]/=p;let m=new de().setFromPoints(u);m.setAttribute(`aDist`,new _(f,1));let h=new te(m,r);h.name=`chinaRing`,h.frustumCulled=!1,t.add(h),o++}return t.userData.ringCount=o,t.userData.material=r,t.userData.tick=e=>{r.uniforms.uTime.value=e},t}var dt=Math.PI/180,ft=12610559,pt=16753980,mt=5232360,ht=4818672,Y={pole:`#c06bff`,eq:`#ffa53c`,lat:`#4fd6e8`,lng:`#4986f0`};function X(e,t,n){let r=(90-t)*dt,i=(e+180)*dt;return new F(-Math.cos(i)*Math.sin(r),Math.cos(r),Math.sin(i)*Math.sin(r)).multiplyScalar(n)}function gt(e,t,n,r={}){let i=`${r.weight||700} 96px "Microsoft YaHei", "PingFang SC", "Helvetica Neue", sans-serif`,a=document.createElement(`canvas`),o=a.getContext(`2d`);o.font=i;let s=Math.ceil(o.measureText(e).width)+104;a.width=s,a.height=176,o=a.getContext(`2d`),o.font=i,o.textAlign=`center`,o.textBaseline=`middle`,o.shadowColor=t,o.shadowBlur=22,o.fillStyle=t,o.fillText(e,s/2,88),o.shadowBlur=0;let c=new ae(a);c.colorSpace=C,c.anisotropy=8,c.minFilter=w;let l=new ue({map:c,transparent:!0,depthWrite:!1,opacity:r.opacity==null?1:r.opacity,depthTest:!0}),u=new I(l);return u.scale.set(s/176*n,n,1),u.renderOrder=8,u}function _t(e,t,n){let r=new de().setFromPoints(e),i=new oe({color:t,transparent:!0,opacity:n,depthWrite:!1,blending:2}),a=new te(r,i);return a.renderOrder=4,a}function vt(e=6371){let t=new P;t.name=`globeGrid`;let n=e*1.012,r=e*1.0132,i=e*1.062;for(let e=-180;e<180;e+=15){if(e%30==0)continue;let n=[];for(let t=-87;t<=87;t+=3)n.push(X(e,t,r));t.add(_t(n,ht,.1))}for(let e=-75;e<=75;e+=15){if(e%30==0)continue;let n=[];for(let t=-180;t<=180;t+=3)n.push(X(t,e,r));t.add(_t(n,mt,.12))}for(let e=-180;e<180;e+=30){if(e===0)continue;let r=[];for(let t=-87;t<=87;t+=3)r.push(X(e,t,n));t.add(_t(r,ht,e%90==0?.5:.26))}[0,180].forEach(e=>{let r=[];for(let t=-87;t<=87;t+=3)r.push(X(e,t,n));t.add(_t(r,ht,.62))});for(let e=-60;e<=60;e+=30){if(e===0)continue;let r=[];for(let t=-180;t<=180;t+=3)r.push(X(t,e,n));t.add(_t(r,mt,.34))}[-66.5,66.5].forEach(e=>{let r=[];for(let t=-180;t<=180;t+=4)r.push(X(t,e,n));t.add(_t(r,mt,.16))});{let r=[];for(let e=-180;e<=180;e+=2)r.push(X(e,0,n));let i=new _e(r,!0,`catmullrom`,0),a=new O(new y(i,360,e*.0034,6,!0),new N({color:pt,transparent:!0,opacity:.75,depthWrite:!1,blending:2}));a.renderOrder=4,t.add(a)}{let n=e*2.55,r=new P,i=new O(new k(e*.0034,e*.0034,n,10,1,!0),new N({color:ft,transparent:!0,opacity:.55,depthWrite:!1,blending:2}));i.renderOrder=3,r.add(i);let a=new fe(e*.012,12,10),o=new N({color:ft,transparent:!0,opacity:.9}),s=new O(a,o);s.position.y=n/2;let c=new O(a,o);c.position.y=-n/2,r.add(s,c),t.add(r)}let a=e*.072,o=(e,t)=>X(e,t,i),s=[{text:`北极 N`,color:Y.pole,pos:X(0,90,e*1.3)},{text:`南极 S`,color:Y.pole,pos:X(0,-90,e*1.3)},{text:`赤道 0°`,color:Y.eq,pos:o(0,6)},{text:`赤道 90°E`,color:Y.eq,pos:o(90,6)},{text:`赤道 90°W`,color:Y.eq,pos:o(-90,6)},{text:`北纬 30°`,color:Y.lat,pos:o(0,30)},{text:`北纬 60°`,color:Y.lat,pos:o(0,60)},{text:`南纬 30°`,color:Y.lat,pos:o(0,-30)},{text:`南纬 60°`,color:Y.lat,pos:o(0,-60)},{text:`东经 90°`,color:Y.lng,pos:o(90,18)},{text:`西经 90°`,color:Y.lng,pos:o(-90,18)},{text:`180°`,color:Y.lng,pos:o(180,18)}];s.forEach(({text:e,color:n,pos:r})=>{let i=gt(e,n,a);i.position.copy(r),t.add(i)});let c=a*.6,l=(e,t)=>X(e,t,i),u=[];return[-75,-45,-15,15,45,75].forEach(e=>{u.push({text:`${Math.abs(e)}°`,color:Y.lat,pos:l(6,e)})}),[-165,-135,-105,-75,-45,-15,15,45,75,105,135,165].forEach(e=>{let t=e===180||e===-180?`180°`:`${Math.abs(e)}°${e>0?`E`:`W`}`;u.push({text:t,color:Y.lng,pos:l(e,4)})}),u.forEach(({text:e,color:n,pos:r})=>{let i=gt(e,n,c,{weight:400,opacity:.78});i.position.copy(r),t.add(i)}),t.userData={labels:s.length+u.length},t}function yt(e,t=3){let n=Math.floor(e.sampleRate*t),r=e.createBuffer(1,n,e.sampleRate),i=r.getChannelData(0),a=0;for(let e=0;e<n;e++){let t=Math.random()*2-1;a=(a+.02*t)/1.02,i[e]=a*3.2}return r}function bt(){let e=null,t=null,n=null,r=null,i=1,a=null,o=null,s=null,c=null,l=null,u=null,d=null,f=!1,p=!1,m=!1,h=()=>e.currentTime;function ee(){if(e||m)return e;let i=window.AudioContext||window.webkitAudioContext;if(!i)return null;e=new i,t=e.createGain(),t.gain.value=0,r=e.createGain(),r.gain.value=1,r.connect(e.destination),t.connect(r),n=e.createGain(),n.gain.value=1,n.connect(t);let f=yt(e);a=e.createGain(),a.gain.value=0;let p=e.createGain();return p.gain.value=1,p.connect(a),a.connect(n),[31,42,57,74].forEach((t,n)=>{let r=e.createOscillator();r.type=`sine`,r.frequency.value=t;let i=e.createOscillator();i.frequency.value=.4+n*.23;let a=e.createGain();a.gain.value=1.6+n*.6,i.connect(a),a.connect(r.frequency),i.start();let o=e.createGain();o.gain.value=.45/(n+1),r.connect(o),o.connect(p),r.start()}),c=e.createBiquadFilter(),c.type=`bandpass`,c.frequency.value=260,c.Q.value=.8,o=e.createGain(),o.gain.value=0,o.connect(n),u=e.createBufferSource(),u.buffer=f,u.loop=!0,u.connect(c),c.connect(o),u.start(),l=e.createBiquadFilter(),l.type=`highpass`,l.frequency.value=2200,s=e.createGain(),s.gain.value=0,s.connect(n),d=e.createBufferSource(),d.buffer=f,d.loop=!0,d.playbackRate.value=1.6,d.connect(l),l.connect(s),d.start(),e}function g(){let n=h()+.22;[1,.62].forEach(r=>{let i=e.createOscillator();i.type=`sine`,i.frequency.setValueAtTime(110*r,n),i.frequency.exponentialRampToValueAtTime(26,n+1.1);let a=e.createGain();a.gain.setValueAtTime(1e-4,n),a.gain.exponentialRampToValueAtTime(.9*r,n+.08),a.gain.exponentialRampToValueAtTime(1e-4,n+1.4),i.connect(a),a.connect(t),i.start(n),i.stop(n+1.5)});let r=e.createBufferSource();r.buffer=yt(e,1.2);let i=e.createBiquadFilter();i.type=`lowpass`,i.frequency.setValueAtTime(2400,n),i.frequency.exponentialRampToValueAtTime(180,n+.6);let a=e.createGain();a.gain.setValueAtTime(1e-4,n),a.gain.exponentialRampToValueAtTime(.55,n+.05),a.gain.exponentialRampToValueAtTime(1e-4,n+.9),r.connect(i),i.connect(a),a.connect(t),r.start(n),r.stop(n+1)}return{start(){if(m)return;let e=ee();if(!e||(e.state===`suspended`&&e.resume(),f))return;f=!0;let n=h();t.gain.cancelScheduledValues(n),t.gain.setValueAtTime(Math.max(t.gain.value,1e-4),n),t.gain.exponentialRampToValueAtTime(p?1e-4:.6,n+.35),g(),this.setThrust(.15)},setThrust(t){if(!e||!f)return;let n=t<0?0:t>1?1:t,r=h(),i=.12;a.gain.setTargetAtTime(.26+.5*n,r,i),o.gain.setTargetAtTime(.05+.42*n,r,i),s.gain.setTargetAtTime(.02+.14*n*n,r,i),c.frequency.setTargetAtTime(240+220*n,r,i),l.frequency.setTargetAtTime(2600-900*n,r,i)},stop(){if(!e||!f)return;let n=h();t.gain.cancelScheduledValues(n),t.gain.setTargetAtTime(1e-4,n,.25),f=!1,a.gain.setTargetAtTime(0,n,.2),o.gain.setTargetAtTime(0,n,.2),s.gain.setTargetAtTime(0,n,.2)},setProximity(t){let n=t<=26?1:t>=190?0:((190-t)/164)**1.5;i=n,e&&r&&r.gain.setTargetAtTime(n,h(),.12)},getProximity(){return i},setMuted(n){if(p=!!n,!e||!t)return;let r=h();p?t.gain.setTargetAtTime(1e-4,r,.05):f&&t.gain.setTargetAtTime(.6,r,.05)},dispose(){m=!0;try{u&&u.stop(),d&&d.stop()}catch{}e&&e.close(),e=null}}}var xt={class:`rocket-scene`},St={class:`info-card`},Ct={class:`info-title`},wt={class:`info-sub`},Tt={class:`info-tags`},Et={class:`timeline`},Dt={class:`tl-main`},Ot={class:`tl-hud`},kt={class:`hud-clock`},At={class:`hud-alt`},jt={class:`hud-stage`},Mt={class:`ctrl-dock`},Nt={class:`scale-card`},Pt={class:`sc-title`},Ft={class:`sc-row`},It={class:`sc-row`},Lt={class:`sc-row`},Rt={class:`sc-row`},zt={class:`sc-note`},Bt={class:`hint`},Vt={key:0,class:`err-bar`},Ht=5.2,Ut=.09,Wt=6371,Gt=.0039,Kt=11.8,qt=.06,Jt=100.2954,Yt=40.9606,Xt=.001,Zt=128,Qt=130,$t=160,en=196,tn=580,nn=583,rn=202,an=330,on=390,sn=596,cn=612,ln=41.5,un=1,dn=.0011,fn=20,pn=3,mn=104.113164,hn=37.570667,gn=26e3,_n=12e3,vn=36e3,yn=.36,bn=.0042,xn=.0035,Sn=4.6,Cn=3.2,wn=3.4,Tn=4e3,En=p({__name:`index`,setup(p){let{t:v}=ye(),y=(e,t)=>v(`rocketScene.stages.${e}`,t||{}),re=l(null),b=null,x=null,S=null,C=null,w=null,T=null,le=null,E=null,D=null,ue=null,k=null,A=null,M=.19,N=1,pe={x:17.5,y:8.6,z:23};new F(0,6.3,0);let I=new F(0,-6371,0),_e=Math.PI/180;function Se(e,t){let n=(90-t)*_e,r=(e+180)*_e,i=Math.sin(n);return new F(-Math.cos(r)*i,Math.cos(n),Math.sin(r)*i)}let L=e=>e*un,R=49.0394*Math.PI/180,z=-Math.cos(ln*Math.PI/180)/Math.sin(R),B=Math.sqrt(Math.max(0,1-z*z)),V=new F(-z,0,B),Ce=[[0,0],[2,1],[5,5],[8,12],[12,22],[18,34],[26,48],[36,64],[50,82],[70,102],[90,120],[110,138],[128,152],[160,172],[196,186],[240,194],[300,198],[583,rn],[590,rn],[sn,an],[cn,on],[900,on]];function H(e){if(e<=0)return 0;let t=Ce;for(let n=1;n<t.length;n++)if(e<=t[n][0]){let[r,i]=t[n-1],[a,o]=t[n];return i+(o-i)*((e-r)/(a-r))}return t[t.length-1][1]}function we(e,t){let n=Wt+L(t),r=Math.sin(e);return new F(V.x*r*n,-6371+Math.cos(e)*n,V.z*r*n)}let Te=l(``),U=l(`ready`),W=f({boosters:!1,stage1:!1,fairing:!1,escapeTower:!1}),Ee=l(!1),De=l(`T+ 00:00.0`),Oe=l(`0.0`),G=l(y(`idle`)),ke=-1,Ae=0,K=null,je=0,q=-1,Me=new F(0,1,0),Ne=[{t:0,key:`liftoff`,align:`start`},{t:Zt,key:`tower`,row:1},{t:Qt,key:`booster`,row:0},{t:$t,key:`stage1`,row:1},{t:en,key:`fairing`,row:0},{t:tn,key:`seco`,row:1,align:`end`},{t:nn,key:`orbit`,row:0,align:`end`}],Pe=e=>ct(e/nn)*100,Fe=h(()=>{let e=Array(pn).fill(-1e9),t=[];return Ne.map(n=>{let r=Pe(n.t),i=v(`rocketScene.markers.${n.key}`),a=(i.length*11+8)/800*100,o=r-a/2;n.align===`start`?o=r:n.align===`end`&&(o=r-a),o=Math.max(0,Math.min(100-a,o));let s=0;for(;s<pn&&o<=e[s]+.8;)s++;return s>=pn&&(s=t.reduce((e,t)=>t<e?t:e,0)),e[s]=o+a,t[s]=(t[s]||0)+1,{...n,label:i,left:o,row:s,passed:r/100<=ze.value+1e-4}})}),Ie=h(()=>34),Le=h(()=>U.value===`ready`),Re=l(null),ze=l(0),Ve=l(!1),He=e=>ct(e)*nn,Ue=e=>ct(e/nn),We=e=>{let t=Math.floor(e/60),n=(e-t*60).toFixed(1).padStart(4,`0`);return`T+ ${String(t).padStart(2,`0`)}:${n}`},Ge=bt(),Ke=0,qe=-1,Xe=()=>{Ee.value=!Ee.value,Ge.setMuted(Ee.value)},Ze=0,J=0,Qe=-1,$e=-1,et=!1,tt=!1,nt=0,rt=[],ot=new Map,st=[],ct=e=>e<0?0:e>1?1:e,lt=e=>1-(1-e)*(1-e);function dt(){let e=new fe(2e4,32,24),t=new he({side:1,depthWrite:!1,uniforms:{uSpace:{value:0}},vertexShader:`
      varying float vY;
      void main() {
        vY = normalize(position).y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,fragmentShader:`
      varying float vY;
      uniform float uSpace;
      void main() {
        float up = max(vY, 0.0);
        vec3 horizon = vec3(0.99, 0.60, 0.34);
        vec3 mid = vec3(0.14, 0.27, 0.47);
        vec3 top = vec3(0.02, 0.04, 0.10);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.26, up));
        col = mix(col, top, smoothstep(0.20, 0.92, up));
        col = mix(vec3(0.015, 0.025, 0.045), col, smoothstep(-0.04, 0.03, vY));
        // 爬升越高，大气越薄：先褪掉地平线暖色，再整片压向深空
        col = mix(col, vec3(0.030, 0.048, 0.090), uSpace * 0.55);
        col = mix(col, vec3(0.006, 0.008, 0.018), uSpace);
        gl_FragColor = vec4(col, 1.0);
      }
    `}),n=new O(e,t);return n.name=`sky`,n}function ft(){let e=2400,t=new Float32Array(e*3),n=new Float32Array(e);for(let r=0;r<e;r++){let e=Math.random()*Math.PI*2,i=Math.acos(Math.random()*.9),a=15e3;t[r*3]=a*Math.sin(i)*Math.cos(e),t[r*3+1]=a*Math.cos(i),t[r*3+2]=a*Math.sin(i)*Math.sin(e),n[r]=.6+Math.random()*1.8}let r=new de;r.setAttribute(`position`,new _(t,3)),r.setAttribute(`aSize`,new _(n,1));let i=new he({uniforms:{uTime:{value:0}},vertexShader:`
      attribute float aSize;
      uniform float uTime;
      varying float vTwinkle;
      void main() {
        vTwinkle = 0.6 + 0.4 * sin(uTime * 1.6 + aSize * 24.0 + position.x * 0.05);
        gl_PointSize = aSize * 1.6;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,fragmentShader:`
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.1, d) * vTwinkle;
        gl_FragColor = vec4(0.85, 0.92, 1.0, a);
      }
    `,transparent:!0,depthWrite:!1,blending:2});return new ne(r,i)}function pt(){let e=new P,t=new O(new me(6.5,19,64),new j({color:3816773,roughness:.9}));return t.rotation.x=-Math.PI/2,t.position.y=.03,t.receiveShadow=!0,e.add(t),e}let mt=e=>{T&&T.userData.setPower(e),st.forEach(t=>{t.parent&&t.parent.userData.fly||t.userData.setPower(e*.95)}),Ke=e,Math.abs(e-qe)>.06&&(qe=e,Ge.setThrust(e))},ht=e=>{T&&T.userData.setLen&&T.userData.setLen(e),st.forEach(t=>{t.parent&&t.parent.userData.fly||t.userData.setLen&&t.userData.setLen(e)})},Y=e=>{T&&T.userData.setWide&&T.userData.setWide(e),st.forEach(t=>{t.parent&&t.parent.userData.fly||t.userData.setWide&&t.userData.setWide(e)})},X=()=>{U.value===`ready`&&(U.value=`ignition`,Qe=J,G.value=y(`ignite`),qe=-1,ht(.5),mt(.38),Y(1.5),Ge.start())};function gt(e,t,n){if(!e||!x)return;x.attach(e);let r=e.position.clone(),i=new F(0,nt,0).add(new F(t[0],t[1],t[2]));e.userData.fly={p:r,v:i,rot:new F(n[0],n[1],n[2]),born:J}}function _t(){U.value!==`ready`&&!W.boosters&&w&&(W.boosters=!0,rt.forEach((e,t)=>{let n=Math.PI/2*t+Math.PI/4,r=Math.cos(n),i=Math.sin(n);gt(e,[r*3.2,-1.6,i*3.2],[(Math.random()-.5)*1.6,0,(Math.random()-.5)*2.2]),st.filter(t=>t.parent===e).forEach(e=>e.userData.setPower(0))}))}function yt(e){if(U.value===`ready`||W.stage1)return;W.stage1=!0;let t=e.stage2;T&&t&&(t.add(T),T.position.set(0,w.userData.nozzleY.stage2,0)),gt(e.stage1,[0,-2.6,0],[.16,0,-.26])}function En(e){U.value===`ready`||W.fairing||(W.fairing=!0,gt(e.fairingHalfA,[.4,1,2.8],[.28,.12,.5]),gt(e.fairingHalfB,[-.4,1.05,-2.8],[-.24,-.12,-.46]))}function Dn(e){U.value===`ready`||W.escapeTower||(W.escapeTower=!0,gt(e.escapeTower,[-1.4,4.2,0],[0,0,-.5]))}function On(e,t){if(K||!x)return;let n=w?.userData.parts;if(n&&n.stage2&&!n.stage2.userData.fly&&gt(n.stage2,[0,-2.2,-.7],[.16,0,-.22]),K=Je(),K.position.copy(we(0,rn)),K.scale.setScalar(N*1.05),K.userData.deploy(0),x.add(K),je=0,q=J,w&&(w.visible=!1),mt(0),Ge.stop(),G.value=y(`sepOrbit`,{a:rn,b:on}),!t&&!Z.value&&S&&C&&$==null){let e=S.position.clone().sub(C.target);e.length()>10&&e.setLength(10);let t=K.position.clone().add(e);C.target.copy(K.position),Kn(t,S.up.clone(),1.5)}}function kn(){ot.forEach((e,t)=>{t.parent!==e.parent&&e.parent.attach(t),t.position.copy(e.pos),t.rotation.copy(e.rot),t.visible=!0,t.userData.fly=null}),Object.keys(W).forEach(e=>W[e]=!1),st.forEach(e=>e.userData.setPower(0))}function An(e,t){e&&(e.visible=!1,e.userData.fly=null,t&&(W[t]=!0))}function jn(e){if(!w)return;let t=w.userData.parts;kn(),K&&=(x.remove(K),null),je=0,q=-1,tt=!1,U.value=e<=.05?`ready`:`flight`,et=e>.05,$e=et?J-e:-1,Qe=-1,et||J+2,nt=(L(H(e+.4))-L(H(e)))/.4;let n=H(e);if(Ae=-_r(L(n)),w.position.set(gr(e),M+L(n),0),w.rotation.set(0,0,Ae),w.visible=!0,E&&(E.material.uniforms.uSpace.value=ct((n-8)/120)),T&&(e>=$t&&t.stage2?(t.stage2.add(T),T.position.set(0,w.userData.nozzleY.stage2,0)):(w.add(T),T.position.set(0,Ut,0)),T.scale.set(1,1,1)),mt(e>.05&&e<tn?.95:0),ht(1),Y(1),e>=Zt&&An(t.escapeTower,`escapeTower`),e>=Qt&&rt.forEach(e=>An(e,`boosters`)),e>=$t&&An(t.stage1,`stage1`),e>=en&&(An(t.fairingHalfA,`fairing`),An(t.fairingHalfB,`fairing`)),e>=nn){let t=S&&C?S.position.clone().sub(C.target):null;if(On(n,!0),je=(e-nn)*dn*fn,K){q=J,K.position.copy(we(je,H(e)));let n=K.position.clone().setY(K.position.y+Wt).normalize();if(K.quaternion.setFromUnitVectors(Me,n),K.scale.setScalar(N*1.05),K.userData.deploy(0),t&&S&&C&&!Z.value){$=null;let e=t.clone();e.length()>10&&e.setLength(10),C.target.copy(K.position),S.position.copy(K.position).add(e),S.lookAt(C.target),C.update()}}}G.value=e>=nn?y(`sepDeploy`):wr(e),De.value=We(e),Oe.value=n.toFixed(1),ze.value=Ue(e),vr(e),K&&mr(K.position.x,K.position.y,K.position.z)}let Mn=l(``),Nn=null,Pn=0,Fn=e=>{let t=Re.value;if(!t)return 0;let n=t.getBoundingClientRect();return n.width?ct((e-n.left)/n.width):0},Z=l(!1),In=new F(0,1,0),Ln=new F(0,1,0),Rn=null,zn=new F(0,6,0),Bn=ge.degToRad(124),Q={az:0,phi:0,dist:gn,targetAz:0,targetPhi:0,velAz:0,velPhi:0,dragging:!1,x:0,y:0,lastT:0};function Vn(){let e=In.clone().applyAxisAngle(Ln,Q.az),t=Math.acos(Math.min(1,Math.max(-1,e.dot(Ln)))),n=Math.min(Bn,Math.max(yn,Q.phi>0?Q.phi:t));if(Math.abs(n-t)<1e-6)return e;let r=new F().crossVectors(Ln,e);return r.lengthSq()<1e-9?e:(r.normalize(),e.applyAxisAngle(r,n-t))}function Hn(){if(!S||!C)return;let e=Vn();S.up.copy(Ln),C.target.copy(I),S.position.copy(I).addScaledVector(e,Q.dist),S.lookAt(I)}function Un(){return I.clone().addScaledVector(Vn(),Q.dist)}function Wn(e){let t=performance.now();if(!Q.dragging&&t-Q.lastT<160){Q.targetAz+=Q.velAz*e;let t=Q.targetPhi+Q.velPhi*e,n=Math.min(Bn,Math.max(yn,t));n!==t&&(Q.velPhi=0),Q.targetPhi=n}let n=Math.exp(-e*Cn);Q.velAz*=n,Q.velPhi*=n,Math.abs(Q.velAz)<1e-4&&(Q.velAz=0),Math.abs(Q.velPhi)<1e-4&&(Q.velPhi=0);let r=1-Math.exp(-e*Sn);Q.az+=(Q.targetAz-Q.az)*r,Q.phi+=(Q.targetPhi-Q.phi)*r}let Gn=e=>e<.5?2*e*e:1-(-2*e+2)**2/2,$=null;function Kn(e,t,n=1){if(!S)return;let r=S.position.clone().sub(I),i=e.clone().sub(I),a=r.length(),o=i.length(),s=r.clone().normalize(),c=i.clone().normalize(),l=new F().crossVectors(s,c),u=Math.acos(Math.min(1,Math.max(-1,s.dot(c))));l.lengthSq()<1e-7&&(l.crossVectors(s,new F(0,1,0)),l.lengthSq()<1e-7&&l.set(1,0,0),u=0),l.normalize(),$={t:0,dur:n,n0:s,r0:a,r1:o,axis:l,angle:u,u0:S.up.clone(),u1:t.clone()},C&&(C.enabled=!1)}function qn(e){if(!$||!S)return;$.t+=e;let t=Gn(Math.min(1,$.t/$.dur)),n=$.n0.clone().applyAxisAngle($.axis,$.angle*t);S.position.copy(I).addScaledVector(n,$.r0+($.r1-$.r0)*t),S.up.copy($.u0).lerp($.u1,t),S.up.lengthSq()<1e-6&&S.up.copy($.u1),S.up.normalize(),Z.value?S.lookAt(I):(C&&C.target.lerp(br(),t),S.lookAt(C?C.target:zn)),t>=1&&($=null,Z.value?Hn():C&&(C.enabled=!0,C.target.copy(br()),S.lookAt(C.target)))}function Jn(e,t){b?.setCameraClip(e,t)}function Yn(e=!1){Z.value=!0;let t=In.angleTo(Ln);Q.az=0,Q.phi=t,Q.targetAz=0,Q.targetPhi=t,Q.velAz=0,Q.velPhi=0,Q.dragging=!1,Q.dist=gn,A&&(A.visible=!0),Rn&&(Rn.visible=!0),Jn(2e3,6e4),D&&D.scale.setScalar(5),S&&(e?(Hn(),C&&(C.enabled=!1)):Kn(Un(),Ln,1.15))}function Xn(e=!1){Z.value=!1,A&&(A.visible=!1),Rn&&(Rn.visible=!1),Jn(.05,4e4),D&&D.scale.setScalar(1);let t=br(),n=Cr(t);e||!S?(S.position.copy(n),S.up.set(0,1,0),C&&(C.enabled=!0,C.target.copy(t)),S.lookAt(t)):(C.target.copy(t),Kn(n,new F(0,1,0),1.15))}let Zn=h(()=>Z.value?v(`rocketScene.launchCenter`):Le.value?v(`rocketScene.ignite`):v(`rocketScene.reset`)),Qn=()=>{Z.value?Xn():Le.value?X():jr()},$n=h(()=>Z.value?v(`rocketScene.hintOverview`):v(`rocketScene.hintClose`));function er(){Z.value?Yn(!0):(jr(!0),Yn())}let tr=e=>{Z.value&&!$&&(Q.dragging=!0,Q.x=e.clientX,Q.y=e.clientY,Q.velAz=0,Q.velPhi=0,Q.lastT=performance.now())},nr=e=>{if(!Z.value||!Q.dragging||$)return;let t=e.clientX-Q.x,n=e.clientY-Q.y;Q.x=e.clientX,Q.y=e.clientY;let r=-t*bn,i=-n*xn,a=performance.now(),o=Math.max(.008,(a-Q.lastT)/1e3);Q.lastT=a,Q.targetAz+=r;let s=Q.targetPhi+i,c=Math.min(Bn,Math.max(yn,s));if(c===s){let e=r/o,t=i/o;Q.velAz=Math.max(-3.4,Math.min(wn,Q.velAz*.55+e*.45)),Q.velPhi=Math.max(-3.4,Math.min(wn,Q.velPhi*.55+t*.45))}else Q.velAz*=.55,Q.velPhi=0;Q.targetPhi=c},rr=()=>{Q.dragging=!1,Q.lastT=performance.now()},ir=e=>{if(!Z.value||$)return;e.preventDefault();let t=e.deltaY>0?1.08:1/1.08;Q.dist=Math.min(vn,Math.max(_n,Q.dist*t)),Hn()},ar=null,or=null,sr=null,cr=null,lr=0,ur=new F;function dr(){let e=document.createElement(`canvas`);e.width=e.height=64;let t=e.getContext(`2d`),n=t.createRadialGradient(32,32,0,32,32,32);n.addColorStop(0,`rgba(255,255,255,1)`),n.addColorStop(.3,`rgba(214,236,255,0.9)`),n.addColorStop(.65,`rgba(140,190,255,0.35)`),n.addColorStop(1,`rgba(90,140,255,0)`),t.fillStyle=n,t.fillRect(0,0,64,64);let r=new ae(e);return r.needsUpdate=!0,r}function fr(){cr=new Float32Array(Tn*3),sr=new de,sr.setAttribute(`position`,new _(cr,3)),sr.setDrawRange(0,0),ar=new te(sr,new oe({color:13625855,transparent:!0,opacity:.55,depthWrite:!1,blending:2})),or=new ne(sr,new ie({color:15398655,size:2.6,sizeAttenuation:!1,map:dr(),transparent:!0,opacity:.9,depthWrite:!1,blending:2})),ar.frustumCulled=!1,or.frustumCulled=!1,ar.renderOrder=3,or.renderOrder=4,x.add(ar,or),lr=0}function pr(){lr=0,sr&&sr.setDrawRange(0,0)}function mr(e,t,n){if(!sr||lr>=Tn)return;let r=lr*3;cr[r]=e,cr[r+1]=t,cr[r+2]=n,lr++,sr.setDrawRange(0,lr),sr.attributes.position.needsUpdate=!0,ur.set(e,t,n)}let hr=e=>.3*e*e/(e+30),gr=e=>hr(L(H(e))),_r=e=>Math.atan2(hr(e+.05)-hr(e),.05);function vr(e){pr(),ur.set(0,M,0);for(let t=0;t<=e;t+=2)mr(gr(t),M+L(H(t)),0);mr(gr(e),M+L(H(e)),0)}function yr(){return K?K.position.clone():new F(w.position.x,w.position.y+Ht*N,0)}function br(){return U.value===`ready`||!w?zn.clone():yr()}function xr(){C&&S&&(C.target.copy(br()),S.lookAt(C.target),C.update())}let Sr=new F(pe.x,pe.y,pe.z);function Cr(e){return e.clone().add(Sr.clone().sub(zn))}let wr=e=>y(e>=nn?`onOrbit`:e>=tn?`seco`:e>=en?`afterFairing`:e>=$t?`afterStage1`:e>=Qt?`afterBooster`:e>=Zt?`afterTower`:e>.05?`flight1`:`idle`),Tr=e=>{let t=He(e);return{t,text:`${We(t)} · ${wr(t)}`}},Er=e=>{try{jn(e)}catch(t){Te.value=e(`rocketScene.timelineErr`,{msg:t&&t.message?t.message:String(t)}),console.error(t)}},Dr=e=>{if(!Re.value)return;Ve.value=!0,Nn=e.pointerId;let t=Fn(e.clientX);ze.value=t,Mn.value=Tr(t).text,window.addEventListener(`pointermove`,Or),window.addEventListener(`pointerup`,Ar),window.addEventListener(`pointercancel`,Ar),Tr(t).t<tn&&Er(Tr(t).t)},Or=e=>{if(!Ve.value||e.pointerId!==Nn)return;let t=Fn(e.clientX);ze.value=t;let{t:n,text:r}=Tr(t);Mn.value=r;let i=performance.now();n<tn&&i-Pn>70&&(Pn=i,Er(n))},kr=(e,t)=>t>.99?nn:e,Ar=e=>{Ve.value&&(e&&e.pointerId!=null&&e.pointerId!==Nn||(Ve.value=!1,Nn=null,window.removeEventListener(`pointermove`,Or),window.removeEventListener(`pointerup`,Ar),window.removeEventListener(`pointercancel`,Ar),Er(kr(He(ze.value),ze.value)),Mn.value=``))};function jr(e=!1){U.value=`ready`,Object.keys(W).forEach(e=>W[e]=!1),mt(0),Ge.stop(),qe=-1,Ze=0,Qe=-1,$e=-1,et=!1,Ae=0,nt=0,ht(0),Y(1),pr(),De.value=`T+ 00:00.0`,Oe.value=`0.0`,G.value=y(`idle`),ze.value=0,Ve.value=!1,ke=-1,K&&=(x.remove(K),null),je=0,q=-1,w&&(w.visible=!0),E&&(E.material.uniforms.uSpace.value=0),tt=!e,$=null,e?(w&&(w.position.set(0,M,0),w.rotation.set(0,0,0)),ot.forEach((e,t)=>{t.parent!==e.parent&&e.parent.attach(t),t.position.copy(e.pos),t.rotation.copy(e.rot),t.visible=!0,t.userData.fly=null}),w&&w.position.y):S&&Xn(!0),T&&w&&(w.add(T),T.position.set(0,Ut,0),T.scale.set(1,1,1)),ot.forEach((e,t)=>t.userData.fly=null)}return t(()=>{b=new xe(re.value,{mode:``,bgColor:461330,camera:{fov:34,near:.05,far:4e4,dynamicNear:{enabled:!0,ratio:.02,min:.05,max:3e3,threshold:.08}},geo:{center:[Jt,Yt],worldScale:Xt},environment:!0,shadowMapEnabled:!0,floor:{enabled:!1},floorReflection:{enabled:!1},fog:{enabled:!1},hemiLight:{enabled:!0,skyColor:11059944,groundColor:4864560,intensity:.5},ambLight:{enabled:!0,color:16777215,intensity:.22},dirLight:{enabled:!0,color:16773594,intensity:2.5,position:{x:15,y:14,z:13},castShadow:!0,shadowCameraLeft:-30,shadowCameraRight:30,shadowCameraTop:40,shadowCameraBottom:-20,shadowCameraNear:1,shadowCameraFar:120,shadowRadius:3,shadowCameraMapSize:{width:2048,height:2048},normalBias:.04,bias:-7e-4},control:{type:`orbit`,enableDamping:!0,dampingFactor:.075,minDistance:.2,maxDistance:6e4,minPolarAngle:.001,maxPolarAngle:Math.PI-.001,enablePan:!0,zoomSpeed:1.2},postProcessing:{enabled:!0,bloom:{enabled:!1},gtao:{enabled:!1},vignette:{enabled:!0}}}),x=b.scene,S=b.camera,C=b.controls,x.background=new ce(461330),E=dt(),D=ft(),x.add(E,D);let e=it(Wt);e.getObjectByName(`earthBody`),e.getObjectByName(`earthAtmosphere`),ue=e.getObjectByName(`earthHalo`),k=e.getObjectByName(`earthClouds`),A=ut(Wt),A.visible=!1,e.add(A),In=Se(mn,hn).applyQuaternion(e.quaternion).normalize(),Ln=new F(0,1,0).applyQuaternion(e.quaternion).normalize(),Rn=vt(Wt),Rn.visible=!1,e.add(Rn),x.add(e),x.add(at(Wt,Gt));let t=pt(),n=Be();n.position.y=0;let r=new se(10340095,1.1);r.position.set(-.064,.049,-.074),x.add(r),w=Ye(),N=Kt/(w.userData.totalHeight||11.8),M=.19*N,pe={x:17.5*N,y:8.6*N,z:23*N};let i=b.projectToScene(Jt,Yt,0);w.scale.setScalar(N),w.position.set(i.x,i.y+M,i.z),x.add(w),n.scale.setScalar(N),n.position.copy(i),x.add(n),le=n.userData.groundJet||null,t.scale.setScalar(N),t.position.copy(i),x.add(t),zn.set(i.x,i.y+5.2*N,i.z),fr(),T=w.userData.flame,st=w.userData.boosterFlames||[],w.position.y,mt(0);let a=w.userData.parts;[`stage1`,`stage2`,`fairingHalfA`,`fairingHalfB`,`spacecraft`,`escapeTower`].forEach(e=>{let t=a[e];ot.set(t,{pos:t.position.clone(),rot:t.rotation.clone(),parent:t.parent})}),a.boosters.children.forEach(e=>{rt.push(e),ot.set(e,{pos:e.position.clone(),rot:e.rotation.clone(),parent:e.parent})}),S.position.set(pe.x,pe.y,pe.z),C.rotateSpeed=.55,C.zoomSpeed=1.2,C.enablePan=!1,C.minDistance=.6,C.maxDistance=34e3,xr(),b.animateCallback=e=>{try{let t=Math.min(e||0,.05);if(J+=t,T&&T.userData.tick(J),S){let e=K?K.position:w?w.position:null;e&&Ge.setProximity(S.position.distanceTo(e))}if(st.forEach(e=>e.userData.tick(J+.7)),D&&(D.material.uniforms.uTime.value=J),A&&A.userData.tick(J),k&&(k.rotation.y+=t*.0022),ue&&(ue.visible=S.position.distanceTo(I)>Wt*1.05),le){let e=Ke*ct(1-H(J)/5);le.visible=e>.04,le.material.opacity=e*.8,le.scale.set(.85+.28*Math.sin(J*9.3),1,.9+.18*Math.sin(J*6.1+1.2))}if(U.value===`ignition`&&Qe>=0){let e=J-Qe,t=ct(e/.28),n=ct(e/1.2),r=1+.35*Math.exp(-e*3);ht(.5+.5*lt(t)),Y(1+.5*Math.exp(-e*2.2)),mt(Math.min(1,(.4+.6*lt(t))*r)*.95),Ze=lt(n)*.9,n>=1&&(U.value=`flight`,et=!0,$e=J,ht(1),Y(1))}if(U.value===`flight`&&et){let e=J-$e,t=H(e);nt=(L(H(e+.4))-L(t))/.4,Ae=-_r(L(t)),w.position.set(gr(e),M+L(t),0),Ze=Math.max(.05,.6*Math.exp(-e*.35));let n=Math.min(1,t/40),r=Math.min(1,t/160);if(T){let e=1+n*.35+r*.55;T.scale.set(e,1+n*.55+r*.4,e)}let i=.95-n*.6;st.forEach(e=>{e.parent&&e.parent.userData.fly||e.userData.setPower(i)}),e<Zt&&(G.value=y(`flightAlt`,{alt:t.toFixed(0)}));let a=w.userData.parts;e>=Zt&&!W.escapeTower&&(Dn(a),G.value=y(`towerSep`,{alt:t.toFixed(0)})),e>=Qt&&!W.boosters&&(_t(),G.value=y(`boosterSep`,{alt:t.toFixed(0)})),e>=$t&&!W.stage1&&(yt(a),G.value=y(`stage1Sep`,{alt:t.toFixed(0)})),e>=en&&!W.fairing&&(En(a),G.value=y(`fairingSep`,{alt:t.toFixed(0)})),e>=tn?(mt(0),K||(G.value=y(`seco`),On(t))):e<tn&&mt(.95),E&&(E.material.uniforms.uSpace.value=ct((t-8)/120))}if(K){je+=t*dn*fn;let e=Math.max(H(J),rn),n=we(je,e);K.position.copy(n);let r=n.clone().setY(n.y+Wt).normalize();K.quaternion.setFromUnitVectors(Me,r);let i=q>=0?(J-q)/8:0;K.userData.deploy(i),q>=0&&J-q>8.2&&(G.value=y(`onOrbitDeploy`))}if(K?ur.distanceToSquared(K.position)>900&&mr(K.position.x,K.position.y,K.position.z):et&&w&&ur.distanceToSquared(w.position)>9&&mr(w.position.x,w.position.y,w.position.z),J-ke>.08){ke=J;let e=et?Math.max(0,J-$e):0;De.value=We(e),Oe.value=K?Math.max(H(e),rn).toFixed(1):H(e).toFixed(1),Ve.value||(ze.value=Ue(e))}if(Ze>.001){let e=Ze*.004;w.rotation.z=Ae+Math.sin(J*78)*e,w.rotation.x=Math.cos(J*66)*e}else w.rotation.z=Ae,w.rotation.x*=.9;if(ot.forEach((e,n)=>{let r=n.userData.fly;if(!r)return;let i=I.clone().sub(r.p),a=i.length(),o=qt*Math.min(1.6,Wt/Math.max(a,Wt*.9));r.v.addScaledVector(i.normalize(),o*t),r.p.addScaledVector(r.v,t),n.position.copy(r.p),n.rotation.x+=r.rot.x*t,n.rotation.y+=r.rot.y*t,n.rotation.z+=r.rot.z*t,r.rot.multiplyScalar(Math.exp(-t*.9)),a<=6372.2&&(n.visible=!1,n.userData.fly=null)}),tt){let e=!0,n=Math.min(1,t*6);w.position.y+=(M-w.position.y)*n,w.position.x+=(0-w.position.x)*n,w.rotation.x*=.9,w.rotation.z*=.9,Math.abs(w.position.y-M)>.02&&(e=!1),ot.forEach((t,r)=>{r.visible=!0,r.userData.fly=null,r.parent===t.parent?(r.position.x+=(t.pos.x-r.position.x)*n,r.position.y+=(t.pos.y-r.position.y)*n,r.position.z+=(t.pos.z-r.position.z)*n,r.rotation.x+=(t.rot.x-r.rotation.x)*n,r.rotation.y+=(t.rot.y-r.rotation.y)*n,r.rotation.z+=(t.rot.z-r.rotation.z)*n,r.position.distanceTo(t.pos)>.03&&(e=!1)):(t.parent.attach(r),r.position.copy(t.pos),r.rotation.copy(t.rot),r.visible=!0,r.userData.fly=null)}),w.position.y,e&&(tt=!1);return}if(!tt&&C&&w){if($)qn(t);else if(Z.value)Wn(t),Hn();else{let e=U.value!==`ready`,n=S.position.clone().sub(C.target);if(e){if(K)C.target.copy(yr());else{let e=1-Math.exp(-t*6.5);C.target.lerp(br(),e)}}else C.target.copy(zn);C.update(),S.position.copy(C.target).add(n),S.lookAt(C.target)}let e=S.position.distanceTo(I)-Wt;E&&(E.material.uniforms.uSpace.value=ct((e-8)/120))}E&&E.position.copy(S.position),D&&D.position.copy(S.position)}catch(e){Te.value=e&&e.message?e.message:String(e),console.error(e)}},b.start(),Yn(!0);let o=re.value;o&&(o.addEventListener(`pointerdown`,tr),o.addEventListener(`wheel`,ir,{passive:!1}),window.addEventListener(`pointermove`,nr),window.addEventListener(`pointerup`,rr))}),i(()=>{let e=re.value;e&&(e.removeEventListener(`pointerdown`,tr),e.removeEventListener(`wheel`,ir)),window.removeEventListener(`pointermove`,nr),window.removeEventListener(`pointerup`,rr),b&&=(b.clear(),null),Ge.dispose(),x=S=C=w=T=E=D=null}),(t,i)=>(a(),u(`div`,xt,[c(`div`,{ref_key:`container`,ref:re,class:`stage`},null,512),c(`aside`,St,[c(`h3`,Ct,n(g(v)(`rocketScene.title`)),1),c(`p`,wt,n(g(v)(`rocketScene.sub`)),1),c(`div`,Tt,[c(`span`,null,n(g(v)(`rocketScene.tagStage1`)),1),c(`span`,null,n(g(v)(`rocketScene.tagBoosters`)),1),c(`span`,null,n(g(v)(`rocketScene.tagFairing`)),1),c(`span`,null,n(g(v)(`rocketScene.tagTower`)),1)])]),m(c(`div`,Et,[c(`div`,Dt,[c(`div`,{class:`tl-labels`,style:o({height:Ie.value+`px`})},[(a(!0),u(s,null,e(Fe.value,(e,t)=>(a(),u(`span`,{key:t,class:r([`tl-label`,[e.align||``,e.passed?`passed`:``]]),style:o({left:e.left+`%`,top:e.row*12+`px`})},n(e.label),7))),128))],4),c(`div`,{ref_key:`trackRef`,ref:Re,class:`tl-track`,onPointerdown:ve(Dr,[`stop`])},[(a(),u(s,null,e(Ne,(e,t)=>c(`span`,{key:`k`+t,class:`tl-tick`,style:o({left:Pe(e.t)+`%`})},null,4)),64)),c(`div`,{class:`tl-fill`,style:o({width:ze.value*100+`%`})},null,4),c(`div`,{class:`tl-pointer`,style:o({left:ze.value*100+`%`})},[c(`span`,{class:r([`tl-tip`,{show:Ve.value}])},n(Mn.value||De.value),3)],4)],544)]),c(`div`,Ot,[c(`span`,kt,n(De.value),1),i[1]||=c(`span`,{class:`hud-divider`},null,-1),c(`span`,At,[ee(n(g(v)(`rocketScene.altitude`))+` `,1),c(`b`,null,n(Oe.value),1),i[0]||=ee(` km`,-1)]),i[2]||=c(`span`,{class:`hud-divider`},null,-1),c(`span`,jt,n(G.value),1)])],512),[[be,!Z.value]]),c(`div`,Mt,[c(`button`,{class:r([`ctrl-btn ghost`,{active:Z.value}]),onClick:er},n(Z.value?g(v)(`rocketScene.overviewOn`):g(v)(`rocketScene.overview`)),3),c(`button`,{class:r([`ctrl-btn ghost`,{active:!Z.value,"ignite-btn":Le.value&&!Z.value}]),onClick:Qn},n(Zn.value),3),c(`button`,{class:`ctrl-btn ghost`,onClick:Xe},n(Ee.value?g(v)(`rocketScene.muted`):g(v)(`rocketScene.sound`)),1)]),c(`div`,Nt,[c(`div`,Pt,n(g(v)(`rocketScene.scaleTitle`)),1),c(`div`,Ft,[c(`span`,null,n(g(v)(`rocketScene.earthDia`)),1),i[3]||=c(`b`,null,`12 742 km`,-1)]),c(`div`,It,[c(`span`,null,n(g(v)(`rocketScene.sceneUnit`)),1),i[4]||=c(`b`,null,`1 = 1 km`,-1)]),c(`div`,Lt,[c(`span`,null,n(g(v)(`rocketScene.rocketLen`)),1),i[5]||=c(`b`,null,`58.3 m`,-1)]),c(`div`,Rt,[c(`span`,null,n(g(v)(`rocketScene.scaleRatio`)),1),c(`b`,null,`≈ `+n(g(v)(`rocketScene.times`)),1)]),c(`div`,zt,n(g(v)(`rocketScene.scaleNote`)),1)]),c(`div`,Bt,n($n.value),1),Te.value?(a(),u(`div`,Vt,n(Te.value),1)):d(``,!0)]))}},[[`__scopeId`,`data-v-f2cfa384`]]);export{En as default};