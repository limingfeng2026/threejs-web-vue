import{F as e,L as t,P as n,Ut as r,Vt as i,Wt as a,_ as o,_t as s,ct as c,et as l,f as u,i as d,l as f,ot as p,p as m,u as h,z as ee}from"./runtime-core.esm-bundler-5KQ_P9PR.js";import{c as te,u as ne}from"./runtime-dom.esm-bundler-DHWWjtW6.js";import{$ as re,Da as ie,Dr as g,G as ae,Gr as _,H as v,It as oe,Ka as y,Kn as se,Na as b,Or as x,Pa as S,Qn as C,St as w,W as T,Wn as ce,Xr as le,Yr as ue,Z as de,Za as E,_o as D,br as fe,dt as O,eo as k,et as pe,fa as me,go as A,ha as he,hr as ge,ia as j,ii as M,nr as _e,p as ve,rt as ye,sa as be,sn as N,u as P,yr as F,zn as xe}from"./index-nWU7jQeM.js";import{t as Se}from"./SceneView-BmACYgHM.js";import{t as Ce}from"./china-DMG61Rms.js";var I={white:15789542,whiteShade:14210250,red:12653087,blue:1784427,dark:2764341,nozzle:5264734,nozzleInner:9277592,pad:4869460,padDark:3356220},L=(e,t=.5,n={})=>new x({color:e,roughness:t,metalness:.05,...n}),R={white:new g({color:I.white,roughness:.38,metalness:.02,clearcoat:.35,clearcoatRoughness:.28}),whiteShade:L(I.whiteShade,.55),red:L(I.red,.45),blue:L(I.blue,.5),dark:L(I.dark,.55),nozzle:L(I.nozzle,.6,{metalness:.35}),nozzleInner:L(I.nozzleInner,.4,{metalness:.6}),pad:L(I.pad,.85),padDark:L(I.padDark,.9),grid:L(7041144,.4,{metalness:.5})},z=(e,t,n,r)=>{let i=new F(e,t);return i.name=n,i.userData.part=r,i.castShadow=!0,i.receiveShadow=!0,i},B=(e,t,n,r=36)=>new w(e,t,n,r,1,!1);function we(e=.13,t=.26,n=.4){let r=[];for(let i=0;i<=6;i++){let a=i/6,o=e+(t-e)*a**.62;r.push(new A(o,-a*n))}return new xe(r,30)}var V=.32,Te=.36,Ee=5.42,H=V*.67;function U(e,t,n){let r=document.createElement(`canvas`);r.width=e,r.height=t,n(r.getContext(`2d`),e,t);let i=new de(r);return i.colorSpace=me,i.anisotropy=4,i}var De=e=>new x({map:e,transparent:!0,roughness:.55,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),Oe=new Map,ke=2400;function W(e,t){let{size:n=.3,gap:r=.135,color:i=`#16325a`,weight:a=800}=t,o=`${e.join(``)}|${n}|${r}|${i}|${a}`,s=Oe.get(o);if(s)return s;let c=n,l=r*e.length,u=Math.max(64,Math.round(c*ke)),d=Math.max(64,Math.round(l*ke)),f=d/e.length;return s=De(U(u,d,t=>{t.clearRect(0,0,u,d),t.fillStyle=i;let n=Math.round(Math.min(u,f)*.88);t.font=`${a} ${n}px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif`,t.textAlign=`center`,t.textBaseline=`middle`,e.forEach((e,n)=>t.fillText(e,u/2,f*(n+.5)))})),s.userData={w:c,h:l},Oe.set(o,s),s}function Ae(e,t,n){let{r,yTop:i,theta:a,w:o,h:s,part:c,seg:l=24}=n,u=r+.004,d=Math.min(Math.PI*1.4,o/u),f=new w(u,u,s,l,1,!0,a-d/2,d),p=new F(f,t);return p.position.y=i-s/2,p.userData.part=c,e.add(p),p}function je(e,t,n){let{r,yTop:i,size:a=.3,gap:o=.135,color:s=`#16325a`,part:c=`stage1`}=n,l=n.thetas||[Math.PI*.2,Math.PI*1.2],u=[...t],d=W(u,{size:a,gap:o,color:s}),f=o*u.length;l.forEach(t=>Ae(e,d,{r,yTop:i,theta:t,w:a,h:f,part:c}))}var G=null;function Me(){return G||(G=De(U(384,256,(e,t,n)=>{e.fillStyle=`#c1121f`,e.fillRect(0,0,t,n),e.fillStyle=`#ffd400`;let r=(t,n,r,i=0)=>{e.beginPath();for(let a=0;a<10;a++){let o=i+Math.PI/5*a,s=a%2==0?r:r*.42,c=t+Math.sin(o)*s,l=n-Math.cos(o)*s;a===0?e.moveTo(c,l):e.lineTo(c,l)}e.closePath(),e.fill()},i=t/30;r(5*i,5*i,3*i),[[10,2],[14,5],[14,9],[10,12]].forEach(([e,t])=>r(e*i,t*i,1*i,-.35))})),G)}function K(e,t){let{r:n,y:r,theta:i,w:a=.2,h:o=.13,part:s}=t;return Ae(e,Me(),{r:n,yTop:r+o/2,theta:i,w:a,h:o,part:s})}function Ne(){let e=U(64,64,e=>{e.fillStyle=`#8d939c`,e.fillRect(0,0,64,64),e.fillStyle=`#5b6169`;for(let t=0;t<8;t++)e.fillRect(t*8+2,0,4,64)});return e.wrapS=j,e.wrapT=j,e.repeat.set(40,1),new x({map:e,roughness:.45,metalness:.35})}function Pe(){let e=new N;e.name=`stage1`,e.userData.part=`stage1`;let t=z(B(V,V,4.6899999999999995,48),R.white,`stage1Body`,`stage1`);t.position.y=5.41/2,e.add(t);let n=z(B(V*1.03,V*1.03,.32,48),R.dark,`stage1Tail`,`stage1`);n.position.y=.52,e.add(n);for(let t of[4.6899999999999995,4.93]){let n=z(B(V*1.015,V*1.015,.045,48),R.red,`stage1Band`,`stage1`);n.position.y=t,e.add(n)}let r=we(.058,.125,.3);for(let t=0;t<4;t++){let n=Math.PI/2*t,i=z(r,R.nozzle,`stage1Nozzle_${t}`,`stage1`);i.position.set(Math.cos(n)*V*.56,Te,Math.sin(n)*V*.56),e.add(i);let a=z(we(.042,.095,.26),R.nozzleInner,`stage1NozzleIn_${t}`,`stage1`);a.position.set(Math.cos(n)*V*.56,.33999999999999997,Math.sin(n)*V*.56),e.add(a)}let i=z(we(.055,.12,.28),R.nozzle,`stage1NozzleC`,`stage1`);return i.position.y=Te,e.add(i),je(e,`CZ|24F`,{r:V*1.012,yTop:4.3,size:.2,gap:.2,color:`#16325a`,part:`stage1`}),K(e,{r:V*1.012,y:8.15,theta:Math.PI*.7,w:.2,h:.13,part:`stage1`}),e}function Fe(){let e=new N;e.name=`stage2`,e.userData.part=`stage2`;let t=z(B(V*1.01,V*1.01,.3700000000000001,48),Ne(),`interstage`,`stage2`);t.position.y=10.469999999999999/2,e.add(t);let n=z(B(V,V,2.6799999999999997,48),R.white,`stage2Body`,`stage2`);n.position.y=13.52/2,e.add(n);for(let t of[7.68,7.9399999999999995]){let n=z(B(V*1.015,V*1.015,.05,48),R.red,`stage2Band`,`stage2`);n.position.y=t,e.add(n)}for(let t=0;t<4;t++){let n=Math.PI/2*t+Math.PI/4,r=z(we(.038,.075,.16),R.nozzle,`vernier_${t}`,`stage2`);r.position.set(Math.cos(n)*V*.42,Ee,Math.sin(n)*V*.42),e.add(r)}return je(e,`中国航天`,{r:V,yTop:7.15,size:1,gap:.29,color:`#16325a`,part:`stage2`}),e}function Ie(){let e=new N;e.name=`spacecraft`,e.userData.part=`spacecraft`;let t=L(1456223,.34,{metalness:.45}),n=L(12042187,.5,{metalness:.35}),r=L(15659510,.55,{metalness:.1}),i=L(10134963,.45,{metalness:.4}),a=L(2764856,.6,{metalness:.3}),o=z(B(.245,.245,.56,32),n,`svcModule`,`spacecraft`);o.position.y=8.399999999999999,e.add(o);let s=z(B(.25,.215,.06,32),R.nozzle,`svcRing`,`spacecraft`);s.position.y=8.149999999999999,e.add(s);for(let n of[-1,1]){let r=z(new v(.028,.5,.11),t,`svcWing`,`spacecraft`);r.position.set(n*.263,8.399999999999999,0),e.add(r)}let c=z(B(.16,.245,.44,32),r,`returnCapsule`,`spacecraft`);c.position.y=8.92,e.add(c);let l=z(B(.249,.249,.024,32),a,`seamSvcCap`,`spacecraft`);l.position.y=8.712,e.add(l);let u=z(B(.16,.135,.05,28),R.whiteShade,`capsuleLid`,`spacecraft`);u.position.y=9.159999999999998,e.add(u),K(e,{r:.222,y:8.884799999999998,theta:Math.PI*.35,w:.11,h:.074,part:`spacecraft`});let d=z(B(.165,.165,.46,32),i,`orbitalModule`,`spacecraft`);d.position.y=9.459999999999999,e.add(d);let f=z(B(.168,.168,.022,28),a,`seamCapOrb`,`spacecraft`);f.position.y=9.192999999999998,e.add(f);for(let n of[-1,1]){let r=z(new v(.026,.4,.1),t,`orbWing`,`spacecraft`);r.position.set(n*.181,9.459999999999999,0),e.add(r)}let p=z(B(.085,.075,.11,24),R.whiteShade,`dockPort`,`spacecraft`);p.position.y=9.74,e.add(p);let m=z(new E(.072,.012,10,28),R.nozzle,`dockRing`,`spacecraft`);return m.position.y=9.78,m.rotation.x=Math.PI/2,e.add(m),e}function Le(){let e=new N;e.name=`fairing`,e.userData.part=`fairing`;let t=V*1.14,n=1.35,r=new g({color:I.white,roughness:.42,metalness:.02,clearcoat:.25,clearcoatRoughness:.35,side:2}),i=[];for(let e=0;e<=18;e++){let n=e/18,r=t*Math.cos(n*Math.PI*.5)**.85;i.push(new A(Math.max(.02,r),9.45+n*1.0500000000000003))}return[{name:`fairingHalfA`,phi0:0},{name:`fairingHalfB`,phi0:Math.PI}].forEach(({name:a,phi0:o},s)=>{let c=new N;c.name=a,c.userData.part=`fairing`;let l=z(new w(t,t,n,24,1,!0,o,Math.PI),r,`fairingBarrel_${s}`,`fairing`);l.position.y=8.775,c.add(l);let u=z(new xe(i,24,o,Math.PI),r,`fairingNose_${s}`,`fairing`);c.add(u);let d=o+Math.PI/2,f=z(new v(.05,n*.92,.02),R.red,`fairingStripe`,`fairing`);f.position.set(Math.sin(d)*.37679999999999997,8.775,Math.cos(d)*.37679999999999997),f.rotation.y=d,c.add(f);let p=o+Math.PI*.2;je(c,`神箭`,{r:t*.995,yTop:9.206999999999999,size:.35,gap:.4,color:`#e28b09`,part:`fairing`,thetas:[p]}),K(c,{r:t*.995,y:8.2755,theta:p,w:.26,h:.173,part:`fairing`}),e.add(c)}),e}function Re(){let e=new N;e.name=`escapeTower`,e.userData.part=`escapeTower`;let t=z(B(.1,.15,.22,20),R.white,`towerSkirt`,`escapeTower`);t.position.y=10.61,e.add(t);let n=z(B(.045,.06,.62,16),R.white,`towerStem`,`escapeTower`);n.position.y=11.06,e.add(n);let r=z(B(.018,.11,.4,18),R.white,`towerCone`,`escapeTower`);r.position.y=11.57,e.add(r);let i=z(new O(.038,.18,12),R.dark,`towerTip`,`escapeTower`);i.position.y=11.83,e.add(i);for(let t=0;t<4;t++){let n=Math.PI/2*t+Math.PI/4,r=z(new v(.24,.3,.015),R.grid,`towerFin_${t}`,`escapeTower`);r.position.set(Math.cos(n)*.06,10.92,Math.sin(n)*.06),r.rotation.y=-n,e.add(r)}for(let t=0;t<4;t++){let n=Math.PI/2*t+Math.PI/4,r=z(we(.026,.055,.13),R.nozzle,`towerNoz_${t}`,`escapeTower`);r.position.set(Math.cos(n)*.1,10.52,Math.sin(n)*.1),r.rotation.z=Math.cos(n)*.35,r.rotation.x=-Math.sin(n)*.35,e.add(r)}let a=z(B(.075,.075,.05,16),R.red,`towerRing`,`escapeTower`);return a.position.y=11.36,e.add(a),e}var ze=[];function q(){let e=new N;e.name=`boosters`,e.userData.part=`boosters`,ze.length=0;let t=Te,n=.517248;for(let r=0;r<4;r++){let i=Math.PI/2*r+Math.PI/4,a=Math.cos(i)*n,o=Math.sin(i)*n,s=new N;s.name=`booster_${r}`,s.userData.part=`booster`,s.userData.index=r,s.position.set(a,0,o);let c=z(B(H,H,2.62,32),R.white,`boosterBody_${r}`,`booster`);c.position.y=3.34/2,s.add(c);let l=[];for(let e=0;e<=10;e++){let t=e/10;l.push(new A(Math.max(.012,H*Math.cos(t*Math.PI*.5)),2.98+t*.34))}s.add(z(new xe(l,32),R.white,`boosterHead_${r}`,`booster`));for(let e of[i+.5,i-.5]){let t=z(new v(.035,1.9,.018),R.red,`boosterStripe_${r}`,`booster`),n=Math.sin(e-i)*.22540000000000002,a=Math.cos(e-i)*.22540000000000002;t.position.set(n,1.71,a),t.rotation.y=e-i,s.add(t)}let u=z(we(H*.34,H*.56,.28),R.nozzle,`boosterNozzle_${r}`,`booster`);u.position.y=t,s.add(u);let d=z(new v(.3,.06,.06),R.dark,`boosterStrut_${r}`,`booster`);d.position.set(-a*.42,1.4100000000000001,-o*.42),d.rotation.y=-i,s.add(d);let f=qe(.5,!0);f.name=`boosterFlame_${r}`,f.position.set(0,.32,0),s.add(f),ze.push(f),e.add(s)}return e}function Be(){let e=new N;e.name=`launchPad`;let t=new F(new be(2.2,5.6,48),R.pad);t.name=`padDeck`,t.userData.part=`pad`,t.rotation.x=-Math.PI/2,t.position.y=0,t.receiveShadow=!0,e.add(t);let n=z(new w(5.6,5.6,2.2,48,1,!0),R.pad,`padOuterWall`,`pad`);n.position.y=-1.1,e.add(n);let r=z(new w(2.2,2.2,2.2,32,1,!0),R.padDark,`padWell`,`pad`);r.position.y=-1.1,r.material.side=2,e.add(r);let i=z(new pe(2.2,32),R.padDark,`padWellFloor`,`pad`);i.rotation.x=-Math.PI/2,i.position.y=-2.18,e.add(i);let a=z(new E(5.6,.12,8,48),R.padDark,`padRim`,`pad`);a.rotation.x=Math.PI/2,a.position.y=0,e.add(a);let o=new x({color:2837126,roughness:.52,metalness:.35}),s=new x({color:3756158,roughness:.7,metalness:.25}),c=new x({color:13673761,roughness:.45,metalness:.45}),l=.55,u=1.72,d=z(new w(u,u,l,28,1,!0),o,`platformWall`,`pad`);d.position.y=l/2,e.add(d);let f=z(new be(1,u,28),o,`platformTop`,`pad`);f.rotation.x=-Math.PI/2,f.position.y=l,e.add(f);let p=z(new w(1,1,l,20,1,!0),s,`platformHole`,`pad`);p.position.y=l/2,p.material.side=2,e.add(p);let m=z(new E(u,.05,6,28),c,`platformRim`,`pad`);m.rotation.x=Math.PI/2,m.position.y=l,e.add(m);for(let t=0;t<4;t++){let n=Math.PI/2*t+Math.PI/4,r=z(new v(.24,.55,.24),s,`platformLeg_${t}`,`pad`);r.position.set(Math.cos(n)*1.85,l*.5,Math.sin(n)*1.85),r.rotation.z=Math.cos(n)*.42,r.rotation.x=-Math.sin(n)*.42,e.add(r)}for(let t=0;t<4;t++){let n=Math.PI/2*t+Math.PI/4,r=z(new v(.55,l,.55),c,`platformSaddle_${t}`,`pad`);r.position.set(Math.cos(n)*.96,l/2,Math.sin(n)*.96),e.add(r)}for(let t=0;t<4;t++){let n=Math.PI/2*t+Math.PI/4,r=z(new v(.26,1.1,.26),R.dark,`padLeg_${t}`,`pad`);r.position.set(Math.cos(n)*3.4,.5,Math.sin(n)*3.4),e.add(r)}let h=new N;h.position.set(-3.62,0,-1.52),h.rotation.y=-.398;let ee=13.4;for(let e of[-1,1])for(let t of[-1,1]){let n=z(new v(.11,ee,.11),R.grid,`towerPost`,`pad`);n.position.set(e,ee/2,t),h.add(n)}let te=1.28;for(let e=0,t=.55;t<=13.41;e++,t+=te){for(let n of[-1,1]){let r=z(new v(2,.06,.06),e%4==0?R.red:R.grid,`towerBeam`,`pad`);r.position.set(0,t,n),h.add(r)}for(let e of[-1,1]){let n=z(new v(.06,.06,2),R.grid,`towerBeam`,`pad`);n.position.set(e,t,0),h.add(n)}if(e%2==1){let e=z(new v(2.14,.045,2.14),R.dark,`towerDeck`,`pad`);e.position.set(0,t,0),h.add(e)}for(let n of[-1,1]){let r=z(new v(.05,te*1.25,.05),R.grid,`towerBrace`,`pad`);r.position.set(0,t+te/2,n),r.rotation.z=e%2?.78:-.78,h.add(r)}for(let n of[-1,1]){let r=z(new v(.05,te*1.25,.05),R.grid,`towerBrace`,`pad`);r.position.set(n,t+te/2,0),r.rotation.x=e%2?.78:-.78,h.add(r)}}for(let[e,t]of[[4,2.6],[8.2,2.6],[11.2,2.4]]){let n=z(new v(t,.09,.09),R.grid,`towerArm`,`pad`);n.position.set(1+t/2-.05,e,0),h.add(n);let r=z(new v(.12,.44,.44),R.dark,`towerClamp`,`pad`);r.position.set(1+t-.05,e,0),h.add(r);let i=z(new v(.16,.24,.24),R.dark,`towerHinge`,`pad`);i.position.set(.96,e,0),h.add(i)}let ne=z(new v(2.3,.08,2.3),R.dark,`towerCap`,`pad`);ne.position.set(0,13.44,0),h.add(ne);let re=z(new w(.045,.05,2.3,8),R.grid,`towerMast`,`pad`);re.position.set(0,14.6,0),h.add(re);let ie=z(new O(.055,.36,8),R.dark,`towerTip`,`pad`);ie.position.set(0,15.9,0),h.add(ie),e.add(h);let g=U(160,160,(e,t,n)=>{let r=e.createRadialGradient(t/2,n/2,t*.05,t/2,n/2,t*.5);r.addColorStop(0,`rgba(255,255,252,0.95)`),r.addColorStop(.22,`rgba(255,241,216,0.9)`),r.addColorStop(.46,`rgba(255,208,152,0.5)`),r.addColorStop(.72,`rgba(255,172,98,0.2)`),r.addColorStop(1,`rgba(255,150,70,0)`),e.fillStyle=r,e.fillRect(0,0,t,n)}),ae=new fe({map:g,transparent:!0,blending:2,depthWrite:!1,side:2,toneMapped:!1,opacity:0}),oe=new F(new _(7.6,5.2),ae);return oe.name=`groundJet`,oe.rotateX(-Math.PI/2),oe.position.set(0,.585,.4),oe.visible=!1,e.add(oe),e.userData.groundJet=oe,e}var Ve=`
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
`;function Ge({count:e,length:t,radius:n,pointScale:r=1,turb:i=1,core:a=0,spark:o=!1}){let s=new Float32Array(e*3),c=new Float32Array(e),l=new Float32Array(e),u=new Float32Array(e),d=new Float32Array(e),f=new Float32Array(e),p=new Float32Array(e);for(let t=0;t<e;t++)c[t]=Math.random(),l[t]=Math.random(),u[t]=.7+Math.random()*.6,d[t]=Math.random()**.72,f[t]=Math.random()*Math.PI*2,p[t]=.75+Math.random()*.6;let m=new ae;m.setAttribute(`position`,new T(s,3)),m.setAttribute(`aSeed`,new T(c,1)),m.setAttribute(`aPhase`,new T(l,1)),m.setAttribute(`aSpeed`,new T(u,1)),m.setAttribute(`aRad`,new T(d,1)),m.setAttribute(`aAng`,new T(f,1)),m.setAttribute(`aSize`,new T(p,1));let h=new he({uniforms:{uTime:{value:0},uPower:{value:0},uLength:{value:t},uRadius:{value:n},uPointScale:{value:r},uTurb:{value:i},uCore:{value:a}},vertexShader:o?Ue:Ve,fragmentShader:o?We:He,transparent:!0,blending:2,depthWrite:!1,depthTest:!0}),ee=new ue(m,h);return ee.name=o?`exhaustSparks`:a>.5?`exhaustPlumeCore`:`exhaustPlume`,ee.frustumCulled=!1,ee.renderOrder=o?12:a>.5?11:10,{points:ee,mat:h}}function Ke(e=3.6){let t=1024,n=document.createElement(`canvas`);n.width=256,n.height=t;let r=n.getContext(`2d`);r.clearRect(0,0,256,t);for(let e=0;e<6;e++){let n=(e+.5)*(t/6),i=t/6*.44,a=1-e/5*.58,o=r.createLinearGradient(90.88,0,165.12,0);o.addColorStop(0,`rgba(66,72,190,0)`),o.addColorStop(.2,`rgba(78,86,205,${.3*a})`),o.addColorStop(.4,`rgba(150,190,240,${.55*a})`),o.addColorStop(.5,`rgba(244,252,255,${.95*a})`),o.addColorStop(.6,`rgba(150,190,240,${.55*a})`),o.addColorStop(.8,`rgba(78,86,205,${.3*a})`),o.addColorStop(1,`rgba(66,72,190,0)`),r.save(),r.filter!==void 0&&(r.filter=`blur(2px)`),r.beginPath(),r.moveTo(128,n-i),r.lineTo(165.12,n),r.lineTo(128,n+i),r.lineTo(90.88,n),r.closePath(),r.fillStyle=o,r.fill(),r.filter!==void 0&&(r.filter=`none`);let s=r.createRadialGradient(128,n,0,128,n,81.664);s.addColorStop(0,`rgba(248,253,255,${.42*a})`),s.addColorStop(1,`rgba(248,253,255,0)`),r.fillStyle=s,r.fillRect(0,0,256,t),r.restore()}let i=new de(n);i.colorSpace=me,i.needsUpdate=!0;let a=new _(1.05,e,1,1);a.translate(0,-e/2,0);let o=new fe({map:i,transparent:!0,opacity:0,blending:2,depthWrite:!1,depthTest:!0,side:2,toneMapped:!1}),s=new N;s.name=`shockCore`;let c=new F(a,o);c.renderOrder=13,c.frustumCulled=!1;let l=c.clone();return l.rotation.y=Math.PI/2,s.add(c),s.add(l),{group:s,mat:o}}function qe(e=1,t=!1){let n=new N;n.name=`flame`,n.scale.setScalar(e);let r=Ge({count:t?520:1200,length:5.8,radius:.42,pointScale:1.35,turb:1,core:0}),i=Ge({count:t?380:900,length:4.6,radius:.2,pointScale:1.1,turb:.5,core:1});n.add(r.points),n.add(i.points);let a=[r.mat,i.mat];if(!t){let e=Ge({count:200,length:5.2,radius:.3,turb:1,spark:!0});n.add(e.points),a.push(e.mat);let t=Ke(3.4);n.add(t.group),a.push(t.mat)}n.userData.materials=a,n.userData.setPower=e=>{a.forEach(t=>{t.uniforms&&t.uniforms.uPower?t.uniforms.uPower.value=e:t.opacity=e*.88}),n.visible=e>.01};let o=[];if(r.mat.uniforms.uLength&&o.push([r.mat.uniforms.uLength,5.8]),i.mat.uniforms.uLength&&o.push([i.mat.uniforms.uLength,4.6]),!t){let e=a[2];e&&e.uniforms&&e.uniforms.uLength&&o.push([e.uniforms.uLength,5.2])}let s=n.children.find(e=>e.name===`shockCore`);return n.userData.setLen=e=>{let t=Math.max(.02,Math.min(1.6,e));o.forEach(([e,n])=>e.value=n*t),s&&s.scale.set(1,t,1)},n.userData.setWide=e=>{let t=Math.max(.6,Math.min(2.2,e));n.scale.set(t,1,t)},n.userData.tick=e=>{a.forEach(t=>{t.uniforms&&t.uniforms.uTime&&(t.uniforms.uTime.value=e)})},n.userData.setPower(0),n.userData.setLen(1),n}function Je(){let e=new N;e.name=`satellite`;let t=new x({color:12042187,roughness:.5,metalness:.35}),n=new x({color:15659510,roughness:.55,metalness:.1}),r=new x({color:10134963,roughness:.45,metalness:.4}),i=new x({color:2764856,roughness:.6,metalness:.3}),a=new x({color:1586524,roughness:.3,metalness:.7}),o=new x({color:2830908,roughness:.65,metalness:.55}),s=.56,c=.245,l=.165,u=new F(new w(c,c,s,32),t);u.position.y=s/2,e.add(u);let d=new F(new w(c*1.02,c*.88,.07,28),o);d.position.y=.02,e.add(d);let f=new F(new w(.16,c,.44,32),n);f.position.y=.8,e.add(f);let p=new F(new w(c*1.015,c*1.015,.024,32),i);p.position.y=.5920000000000001,e.add(p);let m=new F(new w(.16,.135,.05,28),n);m.position.y=1.04,e.add(m);let h=new F(new w(l,l,.46,32),r);h.position.y=1.34,e.add(h);let ee=new F(new w(l*1.02,l*1.02,.022,28),i);ee.position.y=1.0730000000000002,e.add(ee);let te=new F(new w(.085,.075,.11,24),t);te.position.y=1.62,e.add(te);let ne=new F(new E(.072,.012,10,28),o);ne.position.y=1.57+.09,ne.rotation.x=Math.PI/2,e.add(ne);let re=[],ie=(t,n,r,i)=>{let o=new N;o.position.set(t*r,n,0);let s=new F(new v(i,.02,.26),a);s.position.x=t*(i/2+.015),o.add(s),o.rotation.z=t*Math.PI/2,e.add(o),re.push({hinge:o,s:t})};return[-1,1].forEach(e=>{ie(e,.28,.257,.5),ie(e,1.34,.17700000000000002,.62)}),e.userData.deploy=e=>{let t=1-(1-Math.min(1,Math.max(0,e)))**3;re.forEach(({hinge:e,s:n})=>{e.rotation.z=Math.PI/2*n*(1-t)})},e.userData.deploy(0),e}function Ye(){let e=new N;e.name=`ShenzhouRocket`,e.userData.totalHeight=11.8,e.add(Pe()),e.add(Fe()),e.add(Ie()),e.add(Le()),e.add(Re()),e.add(q());let t=qe();return t.position.y=.09,e.add(t),e.userData.flame=t,e.userData.boosterFlames=ze.slice(),e.userData.parts={stage1:e.getObjectByName(`stage1`),stage2:e.getObjectByName(`stage2`),fairing:e.getObjectByName(`fairing`),fairingHalfA:e.getObjectByName(`fairingHalfA`),fairingHalfB:e.getObjectByName(`fairingHalfB`),spacecraft:e.getObjectByName(`spacecraft`),escapeTower:e.getObjectByName(`escapeTower`),boosters:e.getObjectByName(`boosters`)},e.userData.nozzleY={stage1:.04,stage2:Ee},e.traverse(e=>{e.isMesh&&(e.material&&(e.material.transparent||e.material===R.grid)&&(e.castShadow=!1),/Stripe|Seam|Band|gridFin|towerFin/.test(e.name)&&(e.castShadow=!1))}),e}var Xe=new D(15,14,13).normalize(),Ze=`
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
`;function it(e=6371,t=100){let n=new N;n.name=`earth`;let r=new y().load(`/threejs-web-vue/3d/earth/earth-day.jpg`);r.colorSpace=me,r.anisotropy=16,r.minFilter=_e,r.magFilter=C,r.generateMipmaps=!0;let i=new F(new ie(e,160,120),new he({uniforms:{uSun:{value:Xe.clone()},uMap:{value:r}},vertexShader:Ze,fragmentShader:J,polygonOffset:!0,polygonOffsetFactor:1,polygonOffsetUnits:1}));i.name=`earthBody`;let a=49.0394*Math.PI/180,o=280.2954/360*Math.PI*2,s=new D(-Math.cos(o)*Math.sin(a),Math.cos(a),Math.sin(o)*Math.sin(a)),c=Math.atan2(s.z,s.x)-Math.PI/2,l=new M().setFromAxisAngle(new D(0,1,0),c),u=new M().setFromAxisAngle(new D(1,0,0),-a);n.quaternion.copy(u).multiply(l),n.add(i);let d=new y().load(`/threejs-web-vue/3d/earth/clouds.jpg`);d.colorSpace=me,d.anisotropy=16,d.minFilter=_e,d.magFilter=C,d.generateMipmaps=!0;let f=new F(new ie(e*1.008,128,96),new he({uniforms:{uCloud:{value:d},uSun:{value:Xe.clone()},uOpacity:{value:.62},uFresPow:{value:2.7}},vertexShader:nt,fragmentShader:rt,transparent:!0,depthWrite:!1}));f.name=`earthClouds`,f.renderOrder=2,n.add(f);let p=new F(new ie(e+t/2,128,96),new he({uniforms:{uSun:{value:Xe.clone()},uPow:{value:6.1},uStrength:{value:2.3},uTint:{value:new ye(.14,.42,.98)}},vertexShader:Qe,fragmentShader:$e,transparent:!0,depthWrite:!1,blending:2}));p.name=`earthAtmosphere`,n.add(p);let m=new F(new ie(e*1.08,128,96),new he({uniforms:{glowColor:{value:new ye(.14,.42,.98)},c:{value:.5},p:{value:8},uIntensity:{value:2.4},uOpacity:{value:1}},vertexShader:et,fragmentShader:tt,side:1,transparent:!0,depthWrite:!1,blending:2}));return m.name=`earthHalo`,m.renderOrder=5,n.add(m),n.position.set(0,-e,0),n}function at(e=420,t=.05){let n=new ie(e+.02,72,22,0,Math.PI*2,0,t),r=new x({color:3158585,roughness:.95,metalness:0}),i=new F(n,r);return i.name=`localGround`,i.position.y=-e,i.receiveShadow=!0,i}var ot=Math.PI/180;function st(e,t,n){let r=(90-t)*ot,i=(e+180)*ot,a=Math.sin(r);return new D(-Math.cos(i)*a,Math.cos(r),Math.sin(i)*a).multiplyScalar(n)}var ct=`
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
`;function ut(e){let t=new N;t.name=`chinaOutline`;let n=e*1.006,r=new he({uniforms:{uBase:{value:new ye(5226472)},uHead:{value:new ye(12447999)},uTime:{value:0},uSpeed:{value:.24},uOpacity:{value:1}},vertexShader:ct,fragmentShader:lt,transparent:!0,depthWrite:!1,blending:2}),i=Ce.features&&Ce.features[0],a=i&&i.geometry&&i.geometry.coordinates||[],o=0;for(let e of a)for(let i of e){if(!i||i.length<3)continue;let e=1/0,a=-1/0,s=1/0,c=-1/0;for(let[t,n]of i)t<e&&(e=t),t>a&&(a=t),n<s&&(s=n),n>c&&(c=n);let l=Math.max(a-e,c-s);if(i.length<40&&l<1.6)continue;let u=i.map(([e,t])=>st(e,t,n));u.push(u[0].clone());let d=u.length,f=new Float32Array(d),p=0;for(let e=1;e<d;e++)p+=u[e].distanceTo(u[e-1]),f[e]=p;if(p<=0)continue;for(let e=0;e<d;e++)f[e]/=p;let m=new ae().setFromPoints(u);m.setAttribute(`aDist`,new T(f,1));let h=new ce(m,r);h.name=`chinaRing`,h.frustumCulled=!1,t.add(h),o++}return t.userData.ringCount=o,t.userData.material=r,t.userData.tick=e=>{r.uniforms.uTime.value=e},t}var dt=Math.PI/180,ft=12610559,pt=16753980,mt=5232360,ht=4818672,Y={pole:`#c06bff`,eq:`#ffa53c`,lat:`#4fd6e8`,lng:`#4986f0`};function X(e,t,n){let r=(90-t)*dt,i=(e+180)*dt;return new D(-Math.cos(i)*Math.sin(r),Math.cos(r),Math.sin(i)*Math.sin(r)).multiplyScalar(n)}function gt(e,t,n,r={}){let i=`${r.weight||700} 96px "Microsoft YaHei", "PingFang SC", "Helvetica Neue", sans-serif`,a=document.createElement(`canvas`),o=a.getContext(`2d`);o.font=i;let s=Math.ceil(o.measureText(e).width)+104;a.width=s,a.height=176,o=a.getContext(`2d`),o.font=i,o.textAlign=`center`,o.textBaseline=`middle`,o.shadowColor=t,o.shadowBlur=22,o.fillStyle=t,o.fillText(e,s/2,88),o.shadowBlur=0;let c=new de(a);c.colorSpace=me,c.anisotropy=8,c.minFilter=C;let l=new S({map:c,transparent:!0,depthWrite:!1,opacity:r.opacity==null?1:r.opacity,depthTest:!0}),u=new b(l);return u.scale.set(s/176*n,n,1),u.renderOrder=8,u}function _t(e,t,n){let r=new ae().setFromPoints(e),i=new se({color:t,transparent:!0,opacity:n,depthWrite:!1,blending:2}),a=new ce(r,i);return a.renderOrder=4,a}function vt(e=6371){let t=new N;t.name=`globeGrid`;let n=e*1.012,r=e*1.0132,i=e*1.062;for(let e=-180;e<180;e+=15){if(e%30==0)continue;let n=[];for(let t=-87;t<=87;t+=3)n.push(X(e,t,r));t.add(_t(n,ht,.1))}for(let e=-75;e<=75;e+=15){if(e%30==0)continue;let n=[];for(let t=-180;t<=180;t+=3)n.push(X(t,e,r));t.add(_t(n,mt,.12))}for(let e=-180;e<180;e+=30){if(e===0)continue;let r=[];for(let t=-87;t<=87;t+=3)r.push(X(e,t,n));t.add(_t(r,ht,e%90==0?.5:.26))}[0,180].forEach(e=>{let r=[];for(let t=-87;t<=87;t+=3)r.push(X(e,t,n));t.add(_t(r,ht,.62))});for(let e=-60;e<=60;e+=30){if(e===0)continue;let r=[];for(let t=-180;t<=180;t+=3)r.push(X(t,e,n));t.add(_t(r,mt,.34))}[-66.5,66.5].forEach(e=>{let r=[];for(let t=-180;t<=180;t+=4)r.push(X(t,e,n));t.add(_t(r,mt,.16))});{let r=[];for(let e=-180;e<=180;e+=2)r.push(X(e,0,n));let i=new re(r,!0,`catmullrom`,0),a=new F(new k(i,360,e*.0034,6,!0),new fe({color:pt,transparent:!0,opacity:.75,depthWrite:!1,blending:2}));a.renderOrder=4,t.add(a)}{let n=e*2.55,r=new N,i=new F(new w(e*.0034,e*.0034,n,10,1,!0),new fe({color:ft,transparent:!0,opacity:.55,depthWrite:!1,blending:2}));i.renderOrder=3,r.add(i);let a=new ie(e*.012,12,10),o=new fe({color:ft,transparent:!0,opacity:.9}),s=new F(a,o);s.position.y=n/2;let c=new F(a,o);c.position.y=-n/2,r.add(s,c),t.add(r)}let a=e*.072,o=(e,t)=>X(e,t,i),s=[{text:`北极 N`,color:Y.pole,pos:X(0,90,e*1.3)},{text:`南极 S`,color:Y.pole,pos:X(0,-90,e*1.3)},{text:`赤道 0°`,color:Y.eq,pos:o(0,6)},{text:`赤道 90°E`,color:Y.eq,pos:o(90,6)},{text:`赤道 90°W`,color:Y.eq,pos:o(-90,6)},{text:`北纬 30°`,color:Y.lat,pos:o(0,30)},{text:`北纬 60°`,color:Y.lat,pos:o(0,60)},{text:`南纬 30°`,color:Y.lat,pos:o(0,-30)},{text:`南纬 60°`,color:Y.lat,pos:o(0,-60)},{text:`东经 90°`,color:Y.lng,pos:o(90,18)},{text:`西经 90°`,color:Y.lng,pos:o(-90,18)},{text:`180°`,color:Y.lng,pos:o(180,18)}];s.forEach(({text:e,color:n,pos:r})=>{let i=gt(e,n,a);i.position.copy(r),t.add(i)});let c=a*.6,l=(e,t)=>X(e,t,i),u=[];return[-75,-45,-15,15,45,75].forEach(e=>{u.push({text:`${Math.abs(e)}°`,color:Y.lat,pos:l(6,e)})}),[-165,-135,-105,-75,-45,-15,15,45,75,105,135,165].forEach(e=>{let t=e===180||e===-180?`180°`:`${Math.abs(e)}°${e>0?`E`:`W`}`;u.push({text:t,color:Y.lng,pos:l(e,4)})}),u.forEach(({text:e,color:n,pos:r})=>{let i=gt(e,n,c,{weight:400,opacity:.78});i.position.copy(r),t.add(i)}),t.userData={labels:s.length+u.length},t}function yt(e,t=3){let n=Math.floor(e.sampleRate*t),r=e.createBuffer(1,n,e.sampleRate),i=r.getChannelData(0),a=0;for(let e=0;e<n;e++){let t=Math.random()*2-1;a=(a+.02*t)/1.02,i[e]=a*3.2}return r}function bt(){let e=null,t=null,n=null,r=null,i=1,a=null,o=null,s=null,c=null,l=null,u=null,d=null,f=!1,p=!1,m=!1,h=()=>e.currentTime;function ee(){if(e||m)return e;let i=window.AudioContext||window.webkitAudioContext;if(!i)return null;e=new i,t=e.createGain(),t.gain.value=0,r=e.createGain(),r.gain.value=1,r.connect(e.destination),t.connect(r),n=e.createGain(),n.gain.value=1,n.connect(t);let f=yt(e);a=e.createGain(),a.gain.value=0;let p=e.createGain();return p.gain.value=1,p.connect(a),a.connect(n),[31,42,57,74].forEach((t,n)=>{let r=e.createOscillator();r.type=`sine`,r.frequency.value=t;let i=e.createOscillator();i.frequency.value=.4+n*.23;let a=e.createGain();a.gain.value=1.6+n*.6,i.connect(a),a.connect(r.frequency),i.start();let o=e.createGain();o.gain.value=.45/(n+1),r.connect(o),o.connect(p),r.start()}),c=e.createBiquadFilter(),c.type=`bandpass`,c.frequency.value=260,c.Q.value=.8,o=e.createGain(),o.gain.value=0,o.connect(n),u=e.createBufferSource(),u.buffer=f,u.loop=!0,u.connect(c),c.connect(o),u.start(),l=e.createBiquadFilter(),l.type=`highpass`,l.frequency.value=2200,s=e.createGain(),s.gain.value=0,s.connect(n),d=e.createBufferSource(),d.buffer=f,d.loop=!0,d.playbackRate.value=1.6,d.connect(l),l.connect(s),d.start(),e}function te(){let n=h()+.22;[1,.62].forEach(r=>{let i=e.createOscillator();i.type=`sine`,i.frequency.setValueAtTime(110*r,n),i.frequency.exponentialRampToValueAtTime(26,n+1.1);let a=e.createGain();a.gain.setValueAtTime(1e-4,n),a.gain.exponentialRampToValueAtTime(.9*r,n+.08),a.gain.exponentialRampToValueAtTime(1e-4,n+1.4),i.connect(a),a.connect(t),i.start(n),i.stop(n+1.5)});let r=e.createBufferSource();r.buffer=yt(e,1.2);let i=e.createBiquadFilter();i.type=`lowpass`,i.frequency.setValueAtTime(2400,n),i.frequency.exponentialRampToValueAtTime(180,n+.6);let a=e.createGain();a.gain.setValueAtTime(1e-4,n),a.gain.exponentialRampToValueAtTime(.55,n+.05),a.gain.exponentialRampToValueAtTime(1e-4,n+.9),r.connect(i),i.connect(a),a.connect(t),r.start(n),r.stop(n+1)}return{start(){if(m)return;let e=ee();if(!e||(e.state===`suspended`&&e.resume(),f))return;f=!0;let n=h();t.gain.cancelScheduledValues(n),t.gain.setValueAtTime(Math.max(t.gain.value,1e-4),n),t.gain.exponentialRampToValueAtTime(p?1e-4:.6,n+.35),te(),this.setThrust(.15)},setThrust(t){if(!e||!f)return;let n=t<0?0:t>1?1:t,r=h(),i=.12;a.gain.setTargetAtTime(.26+.5*n,r,i),o.gain.setTargetAtTime(.05+.42*n,r,i),s.gain.setTargetAtTime(.02+.14*n*n,r,i),c.frequency.setTargetAtTime(240+220*n,r,i),l.frequency.setTargetAtTime(2600-900*n,r,i)},stop(){if(!e||!f)return;let n=h();t.gain.cancelScheduledValues(n),t.gain.setTargetAtTime(1e-4,n,.25),f=!1,a.gain.setTargetAtTime(0,n,.2),o.gain.setTargetAtTime(0,n,.2),s.gain.setTargetAtTime(0,n,.2)},setProximity(t){let n=t<=26?1:t>=190?0:((190-t)/164)**1.5;i=n,e&&r&&r.gain.setTargetAtTime(n,h(),.12)},getProximity(){return i},setMuted(n){if(p=!!n,!e||!t)return;let r=h();p?t.gain.setTargetAtTime(1e-4,r,.05):f&&t.gain.setTargetAtTime(.6,r,.05)},dispose(){m=!0;try{u&&u.stop(),d&&d.stop()}catch{}e&&e.close(),e=null}}}var xt={class:`rocket-scene`},St={class:`info-card`},Ct={class:`info-title`},wt={class:`info-sub`},Tt={class:`info-tags`},Et={class:`timeline`},Dt={class:`tl-main`},Ot={class:`tl-hud`},kt={class:`hud-clock`},At={class:`hud-alt`},jt={class:`hud-stage`},Mt={class:`ctrl-dock`},Nt={class:`scale-card`},Pt={class:`sc-title`},Ft={class:`sc-row`},It={class:`sc-row`},Lt={class:`sc-row`},Rt={class:`sc-row`},zt={class:`sc-note`},Bt={class:`hint`},Vt={key:0,class:`err-bar`},Ht=5.2,Ut=.09,Wt=6371,Gt=.0039,Kt=11.8,qt=.06,Jt=100.2954,Yt=40.9606,Xt=.001,Zt=128,Qt=130,$t=160,en=196,tn=580,nn=583,rn=202,an=330,on=390,sn=596,cn=612,ln=41.5,un=1,dn=.0011,fn=20,pn=3,mn=104.113164,hn=37.570667,gn=26e3,_n=12e3,vn=36e3,yn=.36,bn=.0042,xn=.0035,Sn=4.6,Cn=3.2,wn=3.4,Tn=4e3,En=P({__name:`index`,setup(re){let{t:g}=ve(),_=(e,t)=>g(`rocketScene.stages.${e}`,t||{}),v=c(null),y=null,b=null,S=null,C=null,w=null,E=null,fe=null,O=null,k=null,pe=null,me=null,A=null,j=.19,M=1,_e={x:17.5,y:8.6,z:23};new D(0,6.3,0);let P=new D(0,-6371,0),xe=Math.PI/180;function Ce(e,t){let n=(90-t)*xe,r=(e+180)*xe,i=Math.sin(n);return new D(-Math.cos(r)*i,Math.cos(n),Math.sin(r)*i)}let I=e=>e*un,L=49.0394*Math.PI/180,R=-Math.cos(ln*Math.PI/180)/Math.sin(L),z=Math.sqrt(Math.max(0,1-R*R)),B=new D(-R,0,z),we=[[0,0],[2,1],[5,5],[8,12],[12,22],[18,34],[26,48],[36,64],[50,82],[70,102],[90,120],[110,138],[128,152],[160,172],[196,186],[240,194],[300,198],[583,rn],[590,rn],[sn,an],[cn,on],[900,on]];function V(e){if(e<=0)return 0;let t=we;for(let n=1;n<t.length;n++)if(e<=t[n][0]){let[r,i]=t[n-1],[a,o]=t[n];return i+(o-i)*((e-r)/(a-r))}return t[t.length-1][1]}function Te(e,t){let n=Wt+I(t),r=Math.sin(e);return new D(B.x*r*n,-6371+Math.cos(e)*n,B.z*r*n)}let Ee=c(``),H=c(`ready`),U=p({boosters:!1,stage1:!1,fairing:!1,escapeTower:!1}),De=c(!1),Oe=c(`T+ 00:00.0`),ke=c(`0.0`),W=c(_(`idle`)),Ae=-1,je=0,G=null,Me=0,K=-1,Ne=new D(0,1,0),Pe=[{t:0,key:`liftoff`,align:`start`},{t:Zt,key:`tower`,row:1},{t:Qt,key:`booster`,row:0},{t:$t,key:`stage1`,row:1},{t:en,key:`fairing`,row:0},{t:tn,key:`seco`,row:1,align:`end`},{t:nn,key:`orbit`,row:0,align:`end`}],Fe=e=>ct(e/nn)*100,Ie=f(()=>{let e=Array(pn).fill(-1e9),t=[];return Pe.map(n=>{let r=Fe(n.t),i=g(`rocketScene.markers.${n.key}`),a=(i.length*11+8)/800*100,o=r-a/2;n.align===`start`?o=r:n.align===`end`&&(o=r-a),o=Math.max(0,Math.min(100-a,o));let s=0;for(;s<pn&&o<=e[s]+.8;)s++;return s>=pn&&(s=t.reduce((e,t)=>t<e?t:e,0)),e[s]=o+a,t[s]=(t[s]||0)+1,{...n,label:i,left:o,row:s,passed:r/100<=q.value+1e-4}})}),Le=f(()=>34),Re=f(()=>H.value===`ready`),ze=c(null),q=c(0),Ve=c(!1),He=e=>ct(e)*nn,Ue=e=>ct(e/nn),We=e=>{let t=Math.floor(e/60),n=(e-t*60).toFixed(1).padStart(4,`0`);return`T+ ${String(t).padStart(2,`0`)}:${n}`},Ge=bt(),Ke=0,qe=-1,Xe=()=>{De.value=!De.value,Ge.setMuted(De.value)},Ze=0,J=0,Qe=-1,$e=-1,et=!1,tt=!1,nt=0,rt=[],ot=new Map,st=[],ct=e=>e<0?0:e>1?1:e,lt=e=>1-(1-e)*(1-e);function dt(){let e=new ie(2e4,32,24),t=new he({side:1,depthWrite:!1,uniforms:{uSpace:{value:0}},vertexShader:`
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
    `}),n=new F(e,t);return n.name=`sky`,n}function ft(){let e=2400,t=new Float32Array(e*3),n=new Float32Array(e);for(let r=0;r<e;r++){let e=Math.random()*Math.PI*2,i=Math.acos(Math.random()*.9),a=15e3;t[r*3]=a*Math.sin(i)*Math.cos(e),t[r*3+1]=a*Math.cos(i),t[r*3+2]=a*Math.sin(i)*Math.sin(e),n[r]=.6+Math.random()*1.8}let r=new ae;r.setAttribute(`position`,new T(t,3)),r.setAttribute(`aSize`,new T(n,1));let i=new he({uniforms:{uTime:{value:0}},vertexShader:`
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
    `,transparent:!0,depthWrite:!1,blending:2});return new ue(r,i)}function pt(){let e=new N,t=new F(new be(6.5,19,64),new x({color:3816773,roughness:.9}));return t.rotation.x=-Math.PI/2,t.position.y=.03,t.receiveShadow=!0,e.add(t),e}let mt=e=>{E&&E.userData.setPower(e),st.forEach(t=>{t.parent&&t.parent.userData.fly||t.userData.setPower(e*.95)}),Ke=e,Math.abs(e-qe)>.06&&(qe=e,Ge.setThrust(e))},ht=e=>{E&&E.userData.setLen&&E.userData.setLen(e),st.forEach(t=>{t.parent&&t.parent.userData.fly||t.userData.setLen&&t.userData.setLen(e)})},Y=e=>{E&&E.userData.setWide&&E.userData.setWide(e),st.forEach(t=>{t.parent&&t.parent.userData.fly||t.userData.setWide&&t.userData.setWide(e)})},X=()=>{H.value===`ready`&&(H.value=`ignition`,Qe=J,W.value=_(`ignite`),qe=-1,ht(.5),mt(.38),Y(1.5),Ge.start())};function gt(e,t,n){if(!e||!b)return;b.attach(e);let r=e.position.clone(),i=new D(0,nt,0).add(new D(t[0],t[1],t[2]));e.userData.fly={p:r,v:i,rot:new D(n[0],n[1],n[2]),born:J}}function _t(){H.value!==`ready`&&!U.boosters&&w&&(U.boosters=!0,rt.forEach((e,t)=>{let n=Math.PI/2*t+Math.PI/4,r=Math.cos(n),i=Math.sin(n);gt(e,[r*3.2,-1.6,i*3.2],[(Math.random()-.5)*1.6,0,(Math.random()-.5)*2.2]),st.filter(t=>t.parent===e).forEach(e=>e.userData.setPower(0))}))}function yt(e){if(H.value===`ready`||U.stage1)return;U.stage1=!0;let t=e.stage2;E&&t&&(t.add(E),E.position.set(0,w.userData.nozzleY.stage2,0)),gt(e.stage1,[0,-2.6,0],[.16,0,-.26])}function En(e){H.value===`ready`||U.fairing||(U.fairing=!0,gt(e.fairingHalfA,[.4,1,2.8],[.28,.12,.5]),gt(e.fairingHalfB,[-.4,1.05,-2.8],[-.24,-.12,-.46]))}function Dn(e){H.value===`ready`||U.escapeTower||(U.escapeTower=!0,gt(e.escapeTower,[-1.4,4.2,0],[0,0,-.5]))}function On(e,t){if(G||!b)return;let n=w?.userData.parts;if(n&&n.stage2&&!n.stage2.userData.fly&&gt(n.stage2,[0,-2.2,-.7],[.16,0,-.22]),G=Je(),G.position.copy(Te(0,rn)),G.scale.setScalar(M*1.05),G.userData.deploy(0),b.add(G),Me=0,K=J,w&&(w.visible=!1),mt(0),Ge.stop(),W.value=_(`sepOrbit`,{a:rn,b:on}),!t&&!Z.value&&S&&C&&$==null){let e=S.position.clone().sub(C.target);e.length()>10&&e.setLength(10);let t=G.position.clone().add(e);C.target.copy(G.position),Kn(t,S.up.clone(),1.5)}}function kn(){ot.forEach((e,t)=>{t.parent!==e.parent&&e.parent.attach(t),t.position.copy(e.pos),t.rotation.copy(e.rot),t.visible=!0,t.userData.fly=null}),Object.keys(U).forEach(e=>U[e]=!1),st.forEach(e=>e.userData.setPower(0))}function An(e,t){e&&(e.visible=!1,e.userData.fly=null,t&&(U[t]=!0))}function jn(e){if(!w)return;let t=w.userData.parts;kn(),G&&=(b.remove(G),null),Me=0,K=-1,tt=!1,H.value=e<=.05?`ready`:`flight`,et=e>.05,$e=et?J-e:-1,Qe=-1,et||J+2,nt=(I(V(e+.4))-I(V(e)))/.4;let n=V(e);if(je=-_r(I(n)),w.position.set(gr(e),j+I(n),0),w.rotation.set(0,0,je),w.visible=!0,O&&(O.material.uniforms.uSpace.value=ct((n-8)/120)),E&&(e>=$t&&t.stage2?(t.stage2.add(E),E.position.set(0,w.userData.nozzleY.stage2,0)):(w.add(E),E.position.set(0,Ut,0)),E.scale.set(1,1,1)),mt(e>.05&&e<tn?.95:0),ht(1),Y(1),e>=Zt&&An(t.escapeTower,`escapeTower`),e>=Qt&&rt.forEach(e=>An(e,`boosters`)),e>=$t&&An(t.stage1,`stage1`),e>=en&&(An(t.fairingHalfA,`fairing`),An(t.fairingHalfB,`fairing`)),e>=nn){let t=S&&C?S.position.clone().sub(C.target):null;if(On(n,!0),Me=(e-nn)*dn*fn,G){K=J,G.position.copy(Te(Me,V(e)));let n=G.position.clone().setY(G.position.y+Wt).normalize();if(G.quaternion.setFromUnitVectors(Ne,n),G.scale.setScalar(M*1.05),G.userData.deploy(0),t&&S&&C&&!Z.value){$=null;let e=t.clone();e.length()>10&&e.setLength(10),C.target.copy(G.position),S.position.copy(G.position).add(e),S.lookAt(C.target),C.update()}}}W.value=e>=nn?_(`sepDeploy`):wr(e),Oe.value=We(e),ke.value=n.toFixed(1),q.value=Ue(e),vr(e),G&&mr(G.position.x,G.position.y,G.position.z)}let Mn=c(``),Nn=null,Pn=0,Fn=e=>{let t=ze.value;if(!t)return 0;let n=t.getBoundingClientRect();return n.width?ct((e-n.left)/n.width):0},Z=c(!1),In=new D(0,1,0),Ln=new D(0,1,0),Rn=null,zn=new D(0,6,0),Bn=ge.degToRad(124),Q={az:0,phi:0,dist:gn,targetAz:0,targetPhi:0,velAz:0,velPhi:0,dragging:!1,x:0,y:0,lastT:0};function Vn(){let e=In.clone().applyAxisAngle(Ln,Q.az),t=Math.acos(Math.min(1,Math.max(-1,e.dot(Ln)))),n=Math.min(Bn,Math.max(yn,Q.phi>0?Q.phi:t));if(Math.abs(n-t)<1e-6)return e;let r=new D().crossVectors(Ln,e);return r.lengthSq()<1e-9?e:(r.normalize(),e.applyAxisAngle(r,n-t))}function Hn(){if(!S||!C)return;let e=Vn();S.up.copy(Ln),C.target.copy(P),S.position.copy(P).addScaledVector(e,Q.dist),S.lookAt(P)}function Un(){return P.clone().addScaledVector(Vn(),Q.dist)}function Wn(e){let t=performance.now();if(!Q.dragging&&t-Q.lastT<160){Q.targetAz+=Q.velAz*e;let t=Q.targetPhi+Q.velPhi*e,n=Math.min(Bn,Math.max(yn,t));n!==t&&(Q.velPhi=0),Q.targetPhi=n}let n=Math.exp(-e*Cn);Q.velAz*=n,Q.velPhi*=n,Math.abs(Q.velAz)<1e-4&&(Q.velAz=0),Math.abs(Q.velPhi)<1e-4&&(Q.velPhi=0);let r=1-Math.exp(-e*Sn);Q.az+=(Q.targetAz-Q.az)*r,Q.phi+=(Q.targetPhi-Q.phi)*r}let Gn=e=>e<.5?2*e*e:1-(-2*e+2)**2/2,$=null;function Kn(e,t,n=1){if(!S)return;let r=S.position.clone().sub(P),i=e.clone().sub(P),a=r.length(),o=i.length(),s=r.clone().normalize(),c=i.clone().normalize(),l=new D().crossVectors(s,c),u=Math.acos(Math.min(1,Math.max(-1,s.dot(c))));l.lengthSq()<1e-7&&(l.crossVectors(s,new D(0,1,0)),l.lengthSq()<1e-7&&l.set(1,0,0),u=0),l.normalize(),$={t:0,dur:n,n0:s,r0:a,r1:o,axis:l,angle:u,u0:S.up.clone(),u1:t.clone()},C&&(C.enabled=!1)}function qn(e){if(!$||!S)return;$.t+=e;let t=Gn(Math.min(1,$.t/$.dur)),n=$.n0.clone().applyAxisAngle($.axis,$.angle*t);S.position.copy(P).addScaledVector(n,$.r0+($.r1-$.r0)*t),S.up.copy($.u0).lerp($.u1,t),S.up.lengthSq()<1e-6&&S.up.copy($.u1),S.up.normalize(),Z.value?S.lookAt(P):(C&&C.target.lerp(br(),t),S.lookAt(C?C.target:zn)),t>=1&&($=null,Z.value?Hn():C&&(C.enabled=!0,C.target.copy(br()),S.lookAt(C.target)))}function Jn(e,t){y?.setCameraClip(e,t)}function Yn(e=!1){Z.value=!0;let t=In.angleTo(Ln);Q.az=0,Q.phi=t,Q.targetAz=0,Q.targetPhi=t,Q.velAz=0,Q.velPhi=0,Q.dragging=!1,Q.dist=gn,A&&(A.visible=!0),Rn&&(Rn.visible=!0),Jn(2e3,6e4),k&&k.scale.setScalar(5),S&&(e?(Hn(),C&&(C.enabled=!1)):Kn(Un(),Ln,1.15))}function Xn(e=!1){Z.value=!1,A&&(A.visible=!1),Rn&&(Rn.visible=!1),Jn(.05,4e4),k&&k.scale.setScalar(1);let t=br(),n=Cr(t);e||!S?(S.position.copy(n),S.up.set(0,1,0),C&&(C.enabled=!0,C.target.copy(t)),S.lookAt(t)):(C.target.copy(t),Kn(n,new D(0,1,0),1.15))}let Zn=f(()=>Z.value?g(`rocketScene.launchCenter`):Re.value?g(`rocketScene.ignite`):g(`rocketScene.reset`)),Qn=()=>{Z.value?Xn():Re.value?X():jr()},$n=f(()=>Z.value?g(`rocketScene.hintOverview`):g(`rocketScene.hintClose`));function er(){Z.value?Yn(!0):(jr(!0),Yn())}let tr=e=>{Z.value&&!$&&(Q.dragging=!0,Q.x=e.clientX,Q.y=e.clientY,Q.velAz=0,Q.velPhi=0,Q.lastT=performance.now())},nr=e=>{if(!Z.value||!Q.dragging||$)return;let t=e.clientX-Q.x,n=e.clientY-Q.y;Q.x=e.clientX,Q.y=e.clientY;let r=-t*bn,i=-n*xn,a=performance.now(),o=Math.max(.008,(a-Q.lastT)/1e3);Q.lastT=a,Q.targetAz+=r;let s=Q.targetPhi+i,c=Math.min(Bn,Math.max(yn,s));if(c===s){let e=r/o,t=i/o;Q.velAz=Math.max(-3.4,Math.min(wn,Q.velAz*.55+e*.45)),Q.velPhi=Math.max(-3.4,Math.min(wn,Q.velPhi*.55+t*.45))}else Q.velAz*=.55,Q.velPhi=0;Q.targetPhi=c},rr=()=>{Q.dragging=!1,Q.lastT=performance.now()},ir=e=>{if(!Z.value||$)return;e.preventDefault();let t=e.deltaY>0?1.08:1/1.08;Q.dist=Math.min(vn,Math.max(_n,Q.dist*t)),Hn()},ar=null,or=null,sr=null,cr=null,lr=0,ur=new D;function dr(){let e=document.createElement(`canvas`);e.width=e.height=64;let t=e.getContext(`2d`),n=t.createRadialGradient(32,32,0,32,32,32);n.addColorStop(0,`rgba(255,255,255,1)`),n.addColorStop(.3,`rgba(214,236,255,0.9)`),n.addColorStop(.65,`rgba(140,190,255,0.35)`),n.addColorStop(1,`rgba(90,140,255,0)`),t.fillStyle=n,t.fillRect(0,0,64,64);let r=new de(e);return r.needsUpdate=!0,r}function fr(){cr=new Float32Array(Tn*3),sr=new ae,sr.setAttribute(`position`,new T(cr,3)),sr.setDrawRange(0,0),ar=new ce(sr,new se({color:13625855,transparent:!0,opacity:.55,depthWrite:!1,blending:2})),or=new ue(sr,new le({color:15398655,size:2.6,sizeAttenuation:!1,map:dr(),transparent:!0,opacity:.9,depthWrite:!1,blending:2})),ar.frustumCulled=!1,or.frustumCulled=!1,ar.renderOrder=3,or.renderOrder=4,b.add(ar,or),lr=0}function pr(){lr=0,sr&&sr.setDrawRange(0,0)}function mr(e,t,n){if(!sr||lr>=Tn)return;let r=lr*3;cr[r]=e,cr[r+1]=t,cr[r+2]=n,lr++,sr.setDrawRange(0,lr),sr.attributes.position.needsUpdate=!0,ur.set(e,t,n)}let hr=e=>.3*e*e/(e+30),gr=e=>hr(I(V(e))),_r=e=>Math.atan2(hr(e+.05)-hr(e),.05);function vr(e){pr(),ur.set(0,j,0);for(let t=0;t<=e;t+=2)mr(gr(t),j+I(V(t)),0);mr(gr(e),j+I(V(e)),0)}function yr(){return G?G.position.clone():new D(w.position.x,w.position.y+Ht*M,0)}function br(){return H.value===`ready`||!w?zn.clone():yr()}function xr(){C&&S&&(C.target.copy(br()),S.lookAt(C.target),C.update())}let Sr=new D(_e.x,_e.y,_e.z);function Cr(e){return e.clone().add(Sr.clone().sub(zn))}let wr=e=>_(e>=nn?`onOrbit`:e>=tn?`seco`:e>=en?`afterFairing`:e>=$t?`afterStage1`:e>=Qt?`afterBooster`:e>=Zt?`afterTower`:e>.05?`flight1`:`idle`),Tr=e=>{let t=He(e);return{t,text:`${We(t)} · ${wr(t)}`}},Er=e=>{try{jn(e)}catch(t){Ee.value=e(`rocketScene.timelineErr`,{msg:t&&t.message?t.message:String(t)}),console.error(t)}},Dr=e=>{if(!ze.value)return;Ve.value=!0,Nn=e.pointerId;let t=Fn(e.clientX);q.value=t,Mn.value=Tr(t).text,window.addEventListener(`pointermove`,Or),window.addEventListener(`pointerup`,Ar),window.addEventListener(`pointercancel`,Ar),Tr(t).t<tn&&Er(Tr(t).t)},Or=e=>{if(!Ve.value||e.pointerId!==Nn)return;let t=Fn(e.clientX);q.value=t;let{t:n,text:r}=Tr(t);Mn.value=r;let i=performance.now();n<tn&&i-Pn>70&&(Pn=i,Er(n))},kr=(e,t)=>t>.99?nn:e,Ar=e=>{Ve.value&&(e&&e.pointerId!=null&&e.pointerId!==Nn||(Ve.value=!1,Nn=null,window.removeEventListener(`pointermove`,Or),window.removeEventListener(`pointerup`,Ar),window.removeEventListener(`pointercancel`,Ar),Er(kr(He(q.value),q.value)),Mn.value=``))};function jr(e=!1){H.value=`ready`,Object.keys(U).forEach(e=>U[e]=!1),mt(0),Ge.stop(),qe=-1,Ze=0,Qe=-1,$e=-1,et=!1,je=0,nt=0,ht(0),Y(1),pr(),Oe.value=`T+ 00:00.0`,ke.value=`0.0`,W.value=_(`idle`),q.value=0,Ve.value=!1,Ae=-1,G&&=(b.remove(G),null),Me=0,K=-1,w&&(w.visible=!0),O&&(O.material.uniforms.uSpace.value=0),tt=!e,$=null,e?(w&&(w.position.set(0,j,0),w.rotation.set(0,0,0)),ot.forEach((e,t)=>{t.parent!==e.parent&&e.parent.attach(t),t.position.copy(e.pos),t.rotation.copy(e.rot),t.visible=!0,t.userData.fly=null}),w&&w.position.y):S&&Xn(!0),E&&w&&(w.add(E),E.position.set(0,Ut,0),E.scale.set(1,1,1)),ot.forEach((e,t)=>t.userData.fly=null)}return n(()=>{y=new Se(v.value,{mode:``,bgColor:461330,camera:{fov:34,near:.05,far:4e4,dynamicNear:{enabled:!0,ratio:.02,min:.05,max:3e3,threshold:.08}},geo:{center:[Jt,Yt],worldScale:Xt},environment:!0,shadowMapEnabled:!0,floor:{enabled:!1},floorReflection:{enabled:!1},fog:{enabled:!1},hemiLight:{enabled:!0,skyColor:11059944,groundColor:4864560,intensity:.5},ambLight:{enabled:!0,color:16777215,intensity:.22},dirLight:{enabled:!0,color:16773594,intensity:2.5,position:{x:15,y:14,z:13},castShadow:!0,shadowCameraLeft:-30,shadowCameraRight:30,shadowCameraTop:40,shadowCameraBottom:-20,shadowCameraNear:1,shadowCameraFar:120,shadowRadius:3,shadowCameraMapSize:{width:2048,height:2048},normalBias:.04,bias:-7e-4},control:{type:`orbit`,enableDamping:!0,dampingFactor:.075,minDistance:.2,maxDistance:6e4,minPolarAngle:.001,maxPolarAngle:Math.PI-.001,enablePan:!0,zoomSpeed:1.2},postProcessing:{enabled:!0,bloom:{enabled:!1},gtao:{enabled:!1},vignette:{enabled:!0}}}),b=y.scene,S=y.camera,C=y.controls,b.background=new ye(461330),O=dt(),k=ft(),b.add(O,k);let e=it(Wt);e.getObjectByName(`earthBody`),e.getObjectByName(`earthAtmosphere`),pe=e.getObjectByName(`earthHalo`),me=e.getObjectByName(`earthClouds`),A=ut(Wt),A.visible=!1,e.add(A),In=Ce(mn,hn).applyQuaternion(e.quaternion).normalize(),Ln=new D(0,1,0).applyQuaternion(e.quaternion).normalize(),Rn=vt(Wt),Rn.visible=!1,e.add(Rn),b.add(e),b.add(at(Wt,Gt));let t=pt(),n=Be();n.position.y=0;let r=new oe(10340095,1.1);r.position.set(-.064,.049,-.074),b.add(r),w=Ye(),M=Kt/(w.userData.totalHeight||11.8),j=.19*M,_e={x:17.5*M,y:8.6*M,z:23*M};let i=y.projectToScene(Jt,Yt,0);w.scale.setScalar(M),w.position.set(i.x,i.y+j,i.z),b.add(w),n.scale.setScalar(M),n.position.copy(i),b.add(n),fe=n.userData.groundJet||null,t.scale.setScalar(M),t.position.copy(i),b.add(t),zn.set(i.x,i.y+5.2*M,i.z),fr(),E=w.userData.flame,st=w.userData.boosterFlames||[],w.position.y,mt(0);let a=w.userData.parts;[`stage1`,`stage2`,`fairingHalfA`,`fairingHalfB`,`spacecraft`,`escapeTower`].forEach(e=>{let t=a[e];ot.set(t,{pos:t.position.clone(),rot:t.rotation.clone(),parent:t.parent})}),a.boosters.children.forEach(e=>{rt.push(e),ot.set(e,{pos:e.position.clone(),rot:e.rotation.clone(),parent:e.parent})}),S.position.set(_e.x,_e.y,_e.z),C.rotateSpeed=.55,C.zoomSpeed=1.2,C.enablePan=!1,C.minDistance=.6,C.maxDistance=34e3,xr(),y.animateCallback=e=>{try{let t=Math.min(e||0,.05);if(J+=t,E&&E.userData.tick(J),S){let e=G?G.position:w?w.position:null;e&&Ge.setProximity(S.position.distanceTo(e))}if(st.forEach(e=>e.userData.tick(J+.7)),k&&(k.material.uniforms.uTime.value=J),A&&A.userData.tick(J),me&&(me.rotation.y+=t*.0022),pe&&(pe.visible=S.position.distanceTo(P)>Wt*1.05),fe){let e=Ke*ct(1-V(J)/5);fe.visible=e>.04,fe.material.opacity=e*.8,fe.scale.set(.85+.28*Math.sin(J*9.3),1,.9+.18*Math.sin(J*6.1+1.2))}if(H.value===`ignition`&&Qe>=0){let e=J-Qe,t=ct(e/.28),n=ct(e/1.2),r=1+.35*Math.exp(-e*3);ht(.5+.5*lt(t)),Y(1+.5*Math.exp(-e*2.2)),mt(Math.min(1,(.4+.6*lt(t))*r)*.95),Ze=lt(n)*.9,n>=1&&(H.value=`flight`,et=!0,$e=J,ht(1),Y(1))}if(H.value===`flight`&&et){let e=J-$e,t=V(e);nt=(I(V(e+.4))-I(t))/.4,je=-_r(I(t)),w.position.set(gr(e),j+I(t),0),Ze=Math.max(.05,.6*Math.exp(-e*.35));let n=Math.min(1,t/40),r=Math.min(1,t/160);if(E){let e=1+n*.35+r*.55;E.scale.set(e,1+n*.55+r*.4,e)}let i=.95-n*.6;st.forEach(e=>{e.parent&&e.parent.userData.fly||e.userData.setPower(i)}),e<Zt&&(W.value=_(`flightAlt`,{alt:t.toFixed(0)}));let a=w.userData.parts;e>=Zt&&!U.escapeTower&&(Dn(a),W.value=_(`towerSep`,{alt:t.toFixed(0)})),e>=Qt&&!U.boosters&&(_t(),W.value=_(`boosterSep`,{alt:t.toFixed(0)})),e>=$t&&!U.stage1&&(yt(a),W.value=_(`stage1Sep`,{alt:t.toFixed(0)})),e>=en&&!U.fairing&&(En(a),W.value=_(`fairingSep`,{alt:t.toFixed(0)})),e>=tn?(mt(0),G||(W.value=_(`seco`),On(t))):e<tn&&mt(.95),O&&(O.material.uniforms.uSpace.value=ct((t-8)/120))}if(G){Me+=t*dn*fn;let e=Math.max(V(J),rn),n=Te(Me,e);G.position.copy(n);let r=n.clone().setY(n.y+Wt).normalize();G.quaternion.setFromUnitVectors(Ne,r);let i=K>=0?(J-K)/8:0;G.userData.deploy(i),K>=0&&J-K>8.2&&(W.value=_(`onOrbitDeploy`))}if(G?ur.distanceToSquared(G.position)>900&&mr(G.position.x,G.position.y,G.position.z):et&&w&&ur.distanceToSquared(w.position)>9&&mr(w.position.x,w.position.y,w.position.z),J-Ae>.08){Ae=J;let e=et?Math.max(0,J-$e):0;Oe.value=We(e),ke.value=G?Math.max(V(e),rn).toFixed(1):V(e).toFixed(1),Ve.value||(q.value=Ue(e))}if(Ze>.001){let e=Ze*.004;w.rotation.z=je+Math.sin(J*78)*e,w.rotation.x=Math.cos(J*66)*e}else w.rotation.z=je,w.rotation.x*=.9;if(ot.forEach((e,n)=>{let r=n.userData.fly;if(!r)return;let i=P.clone().sub(r.p),a=i.length(),o=qt*Math.min(1.6,Wt/Math.max(a,Wt*.9));r.v.addScaledVector(i.normalize(),o*t),r.p.addScaledVector(r.v,t),n.position.copy(r.p),n.rotation.x+=r.rot.x*t,n.rotation.y+=r.rot.y*t,n.rotation.z+=r.rot.z*t,r.rot.multiplyScalar(Math.exp(-t*.9)),a<=6372.2&&(n.visible=!1,n.userData.fly=null)}),tt){let e=!0,n=Math.min(1,t*6);w.position.y+=(j-w.position.y)*n,w.position.x+=(0-w.position.x)*n,w.rotation.x*=.9,w.rotation.z*=.9,Math.abs(w.position.y-j)>.02&&(e=!1),ot.forEach((t,r)=>{r.visible=!0,r.userData.fly=null,r.parent===t.parent?(r.position.x+=(t.pos.x-r.position.x)*n,r.position.y+=(t.pos.y-r.position.y)*n,r.position.z+=(t.pos.z-r.position.z)*n,r.rotation.x+=(t.rot.x-r.rotation.x)*n,r.rotation.y+=(t.rot.y-r.rotation.y)*n,r.rotation.z+=(t.rot.z-r.rotation.z)*n,r.position.distanceTo(t.pos)>.03&&(e=!1)):(t.parent.attach(r),r.position.copy(t.pos),r.rotation.copy(t.rot),r.visible=!0,r.userData.fly=null)}),w.position.y,e&&(tt=!1);return}if(!tt&&C&&w){if($)qn(t);else if(Z.value)Wn(t),Hn();else{let e=H.value!==`ready`,n=S.position.clone().sub(C.target);if(e){if(G)C.target.copy(yr());else{let e=1-Math.exp(-t*6.5);C.target.lerp(br(),e)}}else C.target.copy(zn);C.update(),S.position.copy(C.target).add(n),S.lookAt(C.target)}let e=S.position.distanceTo(P)-Wt;O&&(O.material.uniforms.uSpace.value=ct((e-8)/120))}O&&O.position.copy(S.position),k&&k.position.copy(S.position)}catch(e){Ee.value=e&&e.message?e.message:String(e),console.error(e)}},y.start(),Yn(!0);let o=v.value;o&&(o.addEventListener(`pointerdown`,tr),o.addEventListener(`wheel`,ir,{passive:!1}),window.addEventListener(`pointermove`,nr),window.addEventListener(`pointerup`,rr))}),e(()=>{let e=v.value;e&&(e.removeEventListener(`pointerdown`,tr),e.removeEventListener(`wheel`,ir)),window.removeEventListener(`pointermove`,nr),window.removeEventListener(`pointerup`,rr),y&&=(y.clear(),null),Ge.dispose(),b=S=C=w=E=O=k=null}),(e,n)=>(t(),m(`div`,xt,[h(`div`,{ref_key:`container`,ref:v,class:`stage`},null,512),h(`aside`,St,[h(`h3`,Ct,a(s(g)(`rocketScene.title`)),1),h(`p`,wt,a(s(g)(`rocketScene.sub`)),1),h(`div`,Tt,[h(`span`,null,a(s(g)(`rocketScene.tagStage1`)),1),h(`span`,null,a(s(g)(`rocketScene.tagBoosters`)),1),h(`span`,null,a(s(g)(`rocketScene.tagFairing`)),1),h(`span`,null,a(s(g)(`rocketScene.tagTower`)),1)])]),l(h(`div`,Et,[h(`div`,Dt,[h(`div`,{class:`tl-labels`,style:r({height:Le.value+`px`})},[(t(!0),m(d,null,ee(Ie.value,(e,n)=>(t(),m(`span`,{key:n,class:i([`tl-label`,[e.align||``,e.passed?`passed`:``]]),style:r({left:e.left+`%`,top:e.row*12+`px`})},a(e.label),7))),128))],4),h(`div`,{ref_key:`trackRef`,ref:ze,class:`tl-track`,onPointerdown:ne(Dr,[`stop`])},[(t(),m(d,null,ee(Pe,(e,t)=>h(`span`,{key:`k`+t,class:`tl-tick`,style:r({left:Fe(e.t)+`%`})},null,4)),64)),h(`div`,{class:`tl-fill`,style:r({width:q.value*100+`%`})},null,4),h(`div`,{class:`tl-pointer`,style:r({left:q.value*100+`%`})},[h(`span`,{class:i([`tl-tip`,{show:Ve.value}])},a(Mn.value||Oe.value),3)],4)],544)]),h(`div`,Ot,[h(`span`,kt,a(Oe.value),1),n[1]||=h(`span`,{class:`hud-divider`},null,-1),h(`span`,At,[o(a(s(g)(`rocketScene.altitude`))+` `,1),h(`b`,null,a(ke.value),1),n[0]||=o(` km`,-1)]),n[2]||=h(`span`,{class:`hud-divider`},null,-1),h(`span`,jt,a(W.value),1)])],512),[[te,!Z.value]]),h(`div`,Mt,[h(`button`,{class:i([`ctrl-btn ghost`,{active:Z.value}]),onClick:er},a(Z.value?s(g)(`rocketScene.overviewOn`):s(g)(`rocketScene.overview`)),3),h(`button`,{class:i([`ctrl-btn ghost`,{active:!Z.value,"ignite-btn":Re.value&&!Z.value}]),onClick:Qn},a(Zn.value),3),h(`button`,{class:`ctrl-btn ghost`,onClick:Xe},a(De.value?s(g)(`rocketScene.muted`):s(g)(`rocketScene.sound`)),1)]),h(`div`,Nt,[h(`div`,Pt,a(s(g)(`rocketScene.scaleTitle`)),1),h(`div`,Ft,[h(`span`,null,a(s(g)(`rocketScene.earthDia`)),1),n[3]||=h(`b`,null,`12 742 km`,-1)]),h(`div`,It,[h(`span`,null,a(s(g)(`rocketScene.sceneUnit`)),1),n[4]||=h(`b`,null,`1 = 1 km`,-1)]),h(`div`,Lt,[h(`span`,null,a(s(g)(`rocketScene.rocketLen`)),1),n[5]||=h(`b`,null,`58.3 m`,-1)]),h(`div`,Rt,[h(`span`,null,a(s(g)(`rocketScene.scaleRatio`)),1),h(`b`,null,`≈ `+a(s(g)(`rocketScene.times`)),1)]),h(`div`,zt,a(s(g)(`rocketScene.scaleNote`)),1)]),h(`div`,Bt,a($n.value),1),Ee.value?(t(),m(`div`,Vt,a(Ee.value),1)):u(``,!0)]))}},[[`__scopeId`,`data-v-f2cfa384`]]);export{En as default};