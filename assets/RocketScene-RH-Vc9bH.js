import{B as e,F as t,Gt as n,Ht as r,I as i,R as a,Wt as o,_ as s,a as c,d as l,lt as u,m as d,p as f,st as p,t as m,tt as h,u as g,v as ee}from"./_plugin-vue_export-helper-DwdOwMIf.js";import{$n as _,Aa as v,Go as te,H as ne,Hr as y,In as b,J as re,Ja as x,Kr as ie,Nt as ae,Tr as S,Ua as C,Un as oe,V as w,Vn as se,Wo as ce,X as T,Yn as le,Z as E,Za as D,_r as ue,ct as de,et as fe,fa as pe,fr as me,gr as O,ia as he,in as k,ja as ge,la as A,mo as j,po as M,qr as _e,ta as ve,ti as N,wa as ye,wr as be,yt as P,z as F}from"./index-C9eyLvoG.js";import{t as xe}from"./SceneView-CgIuYkkb.js";import{t as Se}from"./china-DMG61Rms.js";var I={white:15789542,whiteShade:14210250,red:12653087,blue:1784427,dark:2764341,nozzle:5264734,nozzleInner:9277592,pad:4869460,padDark:3356220},L=(e,t=.5,n={})=>new S({color:e,roughness:t,metalness:.05,...n}),R={white:new be({color:I.white,roughness:.38,metalness:.02,clearcoat:.35,clearcoatRoughness:.28}),whiteShade:L(I.whiteShade,.55),red:L(I.red,.45),blue:L(I.blue,.5),dark:L(I.dark,.55),nozzle:L(I.nozzle,.6,{metalness:.35}),nozzleInner:L(I.nozzleInner,.4,{metalness:.6}),pad:L(I.pad,.85),padDark:L(I.padDark,.9),grid:L(7041144,.4,{metalness:.5})},z=(e,t,n,r)=>{let i=new O(e,t);return i.name=n,i.userData.part=r,i.castShadow=!0,i.receiveShadow=!0,i},B=(e,t,n,r=36)=>new P(e,t,n,r,1,!1);function Ce(e=.13,t=.26,n=.4){let r=[];for(let i=0;i<=6;i++){let a=i/6,o=e+(t-e)*a**.62;r.push(new M(o,-a*n))}return new b(r,30)}var V=.32,H=.36,U=5.42,we=V*.67;function Te(e,t,n){let r=document.createElement(`canvas`);r.width=e,r.height=t,n(r.getContext(`2d`),e,t);let i=new re(r);return i.colorSpace=A,i.anisotropy=4,i}var Ee=e=>new S({map:e,transparent:!0,roughness:.55,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),W=new Map,De=2400;function Oe(e,t){let{size:n=.3,gap:r=.135,color:i=`#16325a`,weight:a=800}=t,o=`${e.join(``)}|${n}|${r}|${i}|${a}`,s=W.get(o);if(s)return s;let c=n,l=r*e.length,u=Math.max(64,Math.round(c*De)),d=Math.max(64,Math.round(l*De)),f=d/e.length;return s=Ee(Te(u,d,t=>{t.clearRect(0,0,u,d),t.fillStyle=i;let n=Math.round(Math.min(u,f)*.88);t.font=`${a} ${n}px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif`,t.textAlign=`center`,t.textBaseline=`middle`,e.forEach((e,n)=>t.fillText(e,u/2,f*(n+.5)))})),s.userData={w:c,h:l},W.set(o,s),s}function G(e,t,n){let{r,yTop:i,theta:a,w:o,h:s,part:c,seg:l=24}=n,u=r+.004,d=Math.min(Math.PI*1.4,o/u),f=new P(u,u,s,l,1,!0,a-d/2,d),p=new O(f,t);return p.position.y=i-s/2,p.userData.part=c,e.add(p),p}function ke(e,t,n){let{r,yTop:i,size:a=.3,gap:o=.135,color:s=`#16325a`,part:c=`stage1`}=n,l=n.thetas||[Math.PI*.2,Math.PI*1.2],u=[...t],d=Oe(u,{size:a,gap:o,color:s}),f=o*u.length;l.forEach(t=>G(e,d,{r,yTop:i,theta:t,w:a,h:f,part:c}))}var K=null;function Ae(){return K||(K=Ee(Te(384,256,(e,t,n)=>{e.fillStyle=`#c1121f`,e.fillRect(0,0,t,n),e.fillStyle=`#ffd400`;let r=(t,n,r,i=0)=>{e.beginPath();for(let a=0;a<10;a++){let o=i+Math.PI/5*a,s=a%2==0?r:r*.42,c=t+Math.sin(o)*s,l=n-Math.cos(o)*s;a===0?e.moveTo(c,l):e.lineTo(c,l)}e.closePath(),e.fill()},i=t/30;r(5*i,5*i,3*i),[[10,2],[14,5],[14,9],[10,12]].forEach(([e,t])=>r(e*i,t*i,1*i,-.35))})),K)}function je(e,t){let{r:n,y:r,theta:i,w:a=.2,h:o=.13,part:s}=t;return G(e,Ae(),{r:n,yTop:r+o/2,theta:i,w:a,h:o,part:s})}function Me(){let e=Te(64,64,e=>{e.fillStyle=`#8d939c`,e.fillRect(0,0,64,64),e.fillStyle=`#5b6169`;for(let t=0;t<8;t++)e.fillRect(t*8+2,0,4,64)});return e.wrapS=ve,e.wrapT=ve,e.repeat.set(40,1),new S({map:e,roughness:.45,metalness:.35})}function Ne(){let e=new k;e.name=`stage1`,e.userData.part=`stage1`;let t=z(B(V,V,4.6899999999999995,48),R.white,`stage1Body`,`stage1`);t.position.y=5.41/2,e.add(t);let n=z(B(V*1.03,V*1.03,.32,48),R.dark,`stage1Tail`,`stage1`);n.position.y=.52,e.add(n);for(let t of[4.6899999999999995,4.93]){let n=z(B(V*1.015,V*1.015,.045,48),R.red,`stage1Band`,`stage1`);n.position.y=t,e.add(n)}let r=Ce(.058,.125,.3);for(let t=0;t<4;t++){let n=Math.PI/2*t,i=z(r,R.nozzle,`stage1Nozzle_${t}`,`stage1`);i.position.set(Math.cos(n)*V*.56,H,Math.sin(n)*V*.56),e.add(i);let a=z(Ce(.042,.095,.26),R.nozzleInner,`stage1NozzleIn_${t}`,`stage1`);a.position.set(Math.cos(n)*V*.56,.33999999999999997,Math.sin(n)*V*.56),e.add(a)}let i=z(Ce(.055,.12,.28),R.nozzle,`stage1NozzleC`,`stage1`);return i.position.y=H,e.add(i),ke(e,`CZ|24F`,{r:V*1.012,yTop:4.3,size:.2,gap:.2,color:`#16325a`,part:`stage1`}),je(e,{r:V*1.012,y:8.15,theta:Math.PI*.7,w:.2,h:.13,part:`stage1`}),e}function Pe(){let e=new k;e.name=`stage2`,e.userData.part=`stage2`;let t=z(B(V*1.01,V*1.01,.3700000000000001,48),Me(),`interstage`,`stage2`);t.position.y=10.469999999999999/2,e.add(t);let n=z(B(V,V,2.6799999999999997,48),R.white,`stage2Body`,`stage2`);n.position.y=13.52/2,e.add(n);for(let t of[7.68,7.9399999999999995]){let n=z(B(V*1.015,V*1.015,.05,48),R.red,`stage2Band`,`stage2`);n.position.y=t,e.add(n)}for(let t=0;t<4;t++){let n=Math.PI/2*t+Math.PI/4,r=z(Ce(.038,.075,.16),R.nozzle,`vernier_${t}`,`stage2`);r.position.set(Math.cos(n)*V*.42,U,Math.sin(n)*V*.42),e.add(r)}return ke(e,`中国航天`,{r:V,yTop:7.15,size:1,gap:.29,color:`#16325a`,part:`stage2`}),e}function Fe(){let e=new k;e.name=`spacecraft`,e.userData.part=`spacecraft`;let t=L(1456223,.34,{metalness:.45}),n=L(12042187,.5,{metalness:.35}),r=L(15659510,.55,{metalness:.1}),i=L(10134963,.45,{metalness:.4}),a=L(2764856,.6,{metalness:.3}),o=z(B(.245,.245,.56,32),n,`svcModule`,`spacecraft`);o.position.y=8.399999999999999,e.add(o);let s=z(B(.25,.215,.06,32),R.nozzle,`svcRing`,`spacecraft`);s.position.y=8.149999999999999,e.add(s);for(let n of[-1,1]){let r=z(new F(.028,.5,.11),t,`svcWing`,`spacecraft`);r.position.set(n*.263,8.399999999999999,0),e.add(r)}let c=z(B(.16,.245,.44,32),r,`returnCapsule`,`spacecraft`);c.position.y=8.92,e.add(c);let l=z(B(.249,.249,.024,32),a,`seamSvcCap`,`spacecraft`);l.position.y=8.712,e.add(l);let u=z(B(.16,.135,.05,28),R.whiteShade,`capsuleLid`,`spacecraft`);u.position.y=9.159999999999998,e.add(u),je(e,{r:.222,y:8.884799999999998,theta:Math.PI*.35,w:.11,h:.074,part:`spacecraft`});let d=z(B(.165,.165,.46,32),i,`orbitalModule`,`spacecraft`);d.position.y=9.459999999999999,e.add(d);let f=z(B(.168,.168,.022,28),a,`seamCapOrb`,`spacecraft`);f.position.y=9.192999999999998,e.add(f);for(let n of[-1,1]){let r=z(new F(.026,.4,.1),t,`orbWing`,`spacecraft`);r.position.set(n*.181,9.459999999999999,0),e.add(r)}let p=z(B(.085,.075,.11,24),R.whiteShade,`dockPort`,`spacecraft`);p.position.y=9.74,e.add(p);let m=z(new x(.072,.012,10,28),R.nozzle,`dockRing`,`spacecraft`);return m.position.y=9.78,m.rotation.x=Math.PI/2,e.add(m),e}function Ie(){let e=new k;e.name=`fairing`,e.userData.part=`fairing`;let t=V*1.14,n=1.35,r=new be({color:I.white,roughness:.42,metalness:.02,clearcoat:.25,clearcoatRoughness:.35,side:2}),i=[];for(let e=0;e<=18;e++){let n=e/18,r=t*Math.cos(n*Math.PI*.5)**.85;i.push(new M(Math.max(.02,r),9.45+n*1.0500000000000003))}return[{name:`fairingHalfA`,phi0:0},{name:`fairingHalfB`,phi0:Math.PI}].forEach(({name:a,phi0:o},s)=>{let c=new k;c.name=a,c.userData.part=`fairing`;let l=z(new P(t,t,n,24,1,!0,o,Math.PI),r,`fairingBarrel_${s}`,`fairing`);l.position.y=8.775,c.add(l);let u=z(new b(i,24,o,Math.PI),r,`fairingNose_${s}`,`fairing`);c.add(u);let d=o+Math.PI/2,f=z(new F(.05,n*.92,.02),R.red,`fairingStripe`,`fairing`);f.position.set(Math.sin(d)*.37679999999999997,8.775,Math.cos(d)*.37679999999999997),f.rotation.y=d,c.add(f);let p=o+Math.PI*.2;ke(c,`神箭`,{r:t*.995,yTop:9.206999999999999,size:.35,gap:.4,color:`#e28b09`,part:`fairing`,thetas:[p]}),je(c,{r:t*.995,y:8.2755,theta:p,w:.26,h:.173,part:`fairing`}),e.add(c)}),e}function Le(){let e=new k;e.name=`escapeTower`,e.userData.part=`escapeTower`;let t=z(B(.1,.15,.22,20),R.white,`towerSkirt`,`escapeTower`);t.position.y=10.61,e.add(t);let n=z(B(.045,.06,.62,16),R.white,`towerStem`,`escapeTower`);n.position.y=11.06,e.add(n);let r=z(B(.018,.11,.4,18),R.white,`towerCone`,`escapeTower`);r.position.y=11.57,e.add(r);let i=z(new de(.038,.18,12),R.dark,`towerTip`,`escapeTower`);i.position.y=11.83,e.add(i);for(let t=0;t<4;t++){let n=Math.PI/2*t+Math.PI/4,r=z(new F(.24,.3,.015),R.grid,`towerFin_${t}`,`escapeTower`);r.position.set(Math.cos(n)*.06,10.92,Math.sin(n)*.06),r.rotation.y=-n,e.add(r)}for(let t=0;t<4;t++){let n=Math.PI/2*t+Math.PI/4,r=z(Ce(.026,.055,.13),R.nozzle,`towerNoz_${t}`,`escapeTower`);r.position.set(Math.cos(n)*.1,10.52,Math.sin(n)*.1),r.rotation.z=Math.cos(n)*.35,r.rotation.x=-Math.sin(n)*.35,e.add(r)}let a=z(B(.075,.075,.05,16),R.red,`towerRing`,`escapeTower`);return a.position.y=11.36,e.add(a),e}var Re=[];function ze(){let e=new k;e.name=`boosters`,e.userData.part=`boosters`,Re.length=0;let t=H,n=.517248;for(let r=0;r<4;r++){let i=Math.PI/2*r+Math.PI/4,a=Math.cos(i)*n,o=Math.sin(i)*n,s=new k;s.name=`booster_${r}`,s.userData.part=`booster`,s.userData.index=r,s.position.set(a,0,o);let c=z(B(we,we,2.62,32),R.white,`boosterBody_${r}`,`booster`);c.position.y=3.34/2,s.add(c);let l=[];for(let e=0;e<=10;e++){let t=e/10;l.push(new M(Math.max(.012,we*Math.cos(t*Math.PI*.5)),2.98+t*.34))}s.add(z(new b(l,32),R.white,`boosterHead_${r}`,`booster`));for(let e of[i+.5,i-.5]){let t=z(new F(.035,1.9,.018),R.red,`boosterStripe_${r}`,`booster`),n=Math.sin(e-i)*.22540000000000002,a=Math.cos(e-i)*.22540000000000002;t.position.set(n,1.71,a),t.rotation.y=e-i,s.add(t)}let u=z(Ce(we*.34,we*.56,.28),R.nozzle,`boosterNozzle_${r}`,`booster`);u.position.y=t,s.add(u);let d=z(new F(.3,.06,.06),R.dark,`boosterStrut_${r}`,`booster`);d.position.set(-a*.42,1.4100000000000001,-o*.42),d.rotation.y=-i,s.add(d);let f=qe(.5,!0);f.name=`boosterFlame_${r}`,f.position.set(0,.32,0),s.add(f),Re.push(f),e.add(s)}return e}function Be(){let e=new k;e.name=`launchPad`;let t=new O(new he(2.2,5.6,48),R.pad);t.name=`padDeck`,t.userData.part=`pad`,t.rotation.x=-Math.PI/2,t.position.y=0,t.receiveShadow=!0,e.add(t);let n=z(new P(5.6,5.6,2.2,48,1,!0),R.pad,`padOuterWall`,`pad`);n.position.y=-1.1,e.add(n);let r=z(new P(2.2,2.2,2.2,32,1,!0),R.padDark,`padWell`,`pad`);r.position.y=-1.1,r.material.side=2,e.add(r);let i=z(new E(2.2,32),R.padDark,`padWellFloor`,`pad`);i.rotation.x=-Math.PI/2,i.position.y=-2.18,e.add(i);let a=z(new x(5.6,.12,8,48),R.padDark,`padRim`,`pad`);a.rotation.x=Math.PI/2,a.position.y=0,e.add(a);let o=new S({color:2837126,roughness:.52,metalness:.35}),s=new S({color:3756158,roughness:.7,metalness:.25}),c=new S({color:13673761,roughness:.45,metalness:.45}),l=.55,u=1.72,d=z(new P(u,u,l,28,1,!0),o,`platformWall`,`pad`);d.position.y=l/2,e.add(d);let f=z(new he(1,u,28),o,`platformTop`,`pad`);f.rotation.x=-Math.PI/2,f.position.y=l,e.add(f);let p=z(new P(1,1,l,20,1,!0),s,`platformHole`,`pad`);p.position.y=l/2,p.material.side=2,e.add(p);let m=z(new x(u,.05,6,28),c,`platformRim`,`pad`);m.rotation.x=Math.PI/2,m.position.y=l,e.add(m);for(let t=0;t<4;t++){let n=Math.PI/2*t+Math.PI/4,r=z(new F(.24,.55,.24),s,`platformLeg_${t}`,`pad`);r.position.set(Math.cos(n)*1.85,l*.5,Math.sin(n)*1.85),r.rotation.z=Math.cos(n)*.42,r.rotation.x=-Math.sin(n)*.42,e.add(r)}for(let t=0;t<4;t++){let n=Math.PI/2*t+Math.PI/4,r=z(new F(.55,l,.55),c,`platformSaddle_${t}`,`pad`);r.position.set(Math.cos(n)*.96,l/2,Math.sin(n)*.96),e.add(r)}for(let t=0;t<4;t++){let n=Math.PI/2*t+Math.PI/4,r=z(new F(.26,1.1,.26),R.dark,`padLeg_${t}`,`pad`);r.position.set(Math.cos(n)*3.4,.5,Math.sin(n)*3.4),e.add(r)}let h=new k;h.position.set(-3.62,0,-1.52),h.rotation.y=-.398;let g=13.4;for(let e of[-1,1])for(let t of[-1,1]){let n=z(new F(.11,g,.11),R.grid,`towerPost`,`pad`);n.position.set(e,g/2,t),h.add(n)}let ee=1.28;for(let e=0,t=.55;t<=13.41;e++,t+=ee){for(let n of[-1,1]){let r=z(new F(2,.06,.06),e%4==0?R.red:R.grid,`towerBeam`,`pad`);r.position.set(0,t,n),h.add(r)}for(let e of[-1,1]){let n=z(new F(.06,.06,2),R.grid,`towerBeam`,`pad`);n.position.set(e,t,0),h.add(n)}if(e%2==1){let e=z(new F(2.14,.045,2.14),R.dark,`towerDeck`,`pad`);e.position.set(0,t,0),h.add(e)}for(let n of[-1,1]){let r=z(new F(.05,ee*1.25,.05),R.grid,`towerBrace`,`pad`);r.position.set(0,t+ee/2,n),r.rotation.z=e%2?.78:-.78,h.add(r)}for(let n of[-1,1]){let r=z(new F(.05,ee*1.25,.05),R.grid,`towerBrace`,`pad`);r.position.set(n,t+ee/2,0),r.rotation.x=e%2?.78:-.78,h.add(r)}}for(let[e,t]of[[4,2.6],[8.2,2.6],[11.2,2.4]]){let n=z(new F(t,.09,.09),R.grid,`towerArm`,`pad`);n.position.set(1+t/2-.05,e,0),h.add(n);let r=z(new F(.12,.44,.44),R.dark,`towerClamp`,`pad`);r.position.set(1+t-.05,e,0),h.add(r);let i=z(new F(.16,.24,.24),R.dark,`towerHinge`,`pad`);i.position.set(.96,e,0),h.add(i)}let _=z(new F(2.3,.08,2.3),R.dark,`towerCap`,`pad`);_.position.set(0,13.44,0),h.add(_);let v=z(new P(.045,.05,2.3,8),R.grid,`towerMast`,`pad`);v.position.set(0,14.6,0),h.add(v);let te=z(new de(.055,.36,8),R.dark,`towerTip`,`pad`);te.position.set(0,15.9,0),h.add(te),e.add(h);let ne=Te(160,160,(e,t,n)=>{let r=e.createRadialGradient(t/2,n/2,t*.05,t/2,n/2,t*.5);r.addColorStop(0,`rgba(255,255,252,0.95)`),r.addColorStop(.22,`rgba(255,241,216,0.9)`),r.addColorStop(.46,`rgba(255,208,152,0.5)`),r.addColorStop(.72,`rgba(255,172,98,0.2)`),r.addColorStop(1,`rgba(255,150,70,0)`),e.fillStyle=r,e.fillRect(0,0,t,n)}),b=new ue({map:ne,transparent:!0,blending:2,depthWrite:!1,side:2,toneMapped:!1,opacity:0}),re=new O(new y(7.6,5.2),b);return re.name=`groundJet`,re.rotateX(-Math.PI/2),re.position.set(0,.585,.4),re.visible=!1,e.add(re),e.userData.groundJet=re,e}var Ve=`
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
`;function Ge({count:e,length:t,radius:n,pointScale:r=1,turb:i=1,core:a=0,spark:o=!1}){let s=new Float32Array(e*3),c=new Float32Array(e),l=new Float32Array(e),u=new Float32Array(e),d=new Float32Array(e),f=new Float32Array(e),p=new Float32Array(e);for(let t=0;t<e;t++)c[t]=Math.random(),l[t]=Math.random(),u[t]=.7+Math.random()*.6,d[t]=Math.random()**.72,f[t]=Math.random()*Math.PI*2,p[t]=.75+Math.random()*.6;let m=new ne;m.setAttribute(`position`,new w(s,3)),m.setAttribute(`aSeed`,new w(c,1)),m.setAttribute(`aPhase`,new w(l,1)),m.setAttribute(`aSpeed`,new w(u,1)),m.setAttribute(`aRad`,new w(d,1)),m.setAttribute(`aAng`,new w(f,1)),m.setAttribute(`aSize`,new w(p,1));let h=new pe({uniforms:{uTime:{value:0},uPower:{value:0},uLength:{value:t},uRadius:{value:n},uPointScale:{value:r},uTurb:{value:i},uCore:{value:a}},vertexShader:o?Ue:Ve,fragmentShader:o?We:He,transparent:!0,blending:2,depthWrite:!1,depthTest:!0}),g=new ie(m,h);return g.name=o?`exhaustSparks`:a>.5?`exhaustPlumeCore`:`exhaustPlume`,g.frustumCulled=!1,g.renderOrder=o?12:a>.5?11:10,{points:g,mat:h}}function Ke(e=3.6){let t=1024,n=document.createElement(`canvas`);n.width=256,n.height=t;let r=n.getContext(`2d`);r.clearRect(0,0,256,t);for(let e=0;e<6;e++){let n=(e+.5)*(t/6),i=t/6*.44,a=1-e/5*.58,o=r.createLinearGradient(90.88,0,165.12,0);o.addColorStop(0,`rgba(66,72,190,0)`),o.addColorStop(.2,`rgba(78,86,205,${.3*a})`),o.addColorStop(.4,`rgba(150,190,240,${.55*a})`),o.addColorStop(.5,`rgba(244,252,255,${.95*a})`),o.addColorStop(.6,`rgba(150,190,240,${.55*a})`),o.addColorStop(.8,`rgba(78,86,205,${.3*a})`),o.addColorStop(1,`rgba(66,72,190,0)`),r.save(),r.filter!==void 0&&(r.filter=`blur(2px)`),r.beginPath(),r.moveTo(128,n-i),r.lineTo(165.12,n),r.lineTo(128,n+i),r.lineTo(90.88,n),r.closePath(),r.fillStyle=o,r.fill(),r.filter!==void 0&&(r.filter=`none`);let s=r.createRadialGradient(128,n,0,128,n,81.664);s.addColorStop(0,`rgba(248,253,255,${.42*a})`),s.addColorStop(1,`rgba(248,253,255,0)`),r.fillStyle=s,r.fillRect(0,0,256,t),r.restore()}let i=new re(n);i.colorSpace=A,i.needsUpdate=!0;let a=new y(1.05,e,1,1);a.translate(0,-e/2,0);let o=new ue({map:i,transparent:!0,opacity:0,blending:2,depthWrite:!1,depthTest:!0,side:2,toneMapped:!1}),s=new k;s.name=`shockCore`;let c=new O(a,o);c.renderOrder=13,c.frustumCulled=!1;let l=c.clone();return l.rotation.y=Math.PI/2,s.add(c),s.add(l),{group:s,mat:o}}function qe(e=1,t=!1){let n=new k;n.name=`flame`,n.scale.setScalar(e);let r=Ge({count:t?520:1200,length:5.8,radius:.42,pointScale:1.35,turb:1,core:0}),i=Ge({count:t?380:900,length:4.6,radius:.2,pointScale:1.1,turb:.5,core:1});n.add(r.points),n.add(i.points);let a=[r.mat,i.mat];if(!t){let e=Ge({count:200,length:5.2,radius:.3,turb:1,spark:!0});n.add(e.points),a.push(e.mat);let t=Ke(3.4);n.add(t.group),a.push(t.mat)}n.userData.materials=a,n.userData.setPower=e=>{a.forEach(t=>{t.uniforms&&t.uniforms.uPower?t.uniforms.uPower.value=e:t.opacity=e*.88}),n.visible=e>.01};let o=[];if(r.mat.uniforms.uLength&&o.push([r.mat.uniforms.uLength,5.8]),i.mat.uniforms.uLength&&o.push([i.mat.uniforms.uLength,4.6]),!t){let e=a[2];e&&e.uniforms&&e.uniforms.uLength&&o.push([e.uniforms.uLength,5.2])}let s=n.children.find(e=>e.name===`shockCore`);return n.userData.setLen=e=>{let t=Math.max(.02,Math.min(1.6,e));o.forEach(([e,n])=>e.value=n*t),s&&s.scale.set(1,t,1)},n.userData.setWide=e=>{let t=Math.max(.6,Math.min(2.2,e));n.scale.set(t,1,t)},n.userData.tick=e=>{a.forEach(t=>{t.uniforms&&t.uniforms.uTime&&(t.uniforms.uTime.value=e)})},n.userData.setPower(0),n.userData.setLen(1),n}function Je(){let e=new k;e.name=`satellite`;let t=new S({color:12042187,roughness:.5,metalness:.35}),n=new S({color:15659510,roughness:.55,metalness:.1}),r=new S({color:10134963,roughness:.45,metalness:.4}),i=new S({color:2764856,roughness:.6,metalness:.3}),a=new S({color:1586524,roughness:.3,metalness:.7}),o=new S({color:2830908,roughness:.65,metalness:.55}),s=.56,c=.245,l=.165,u=new O(new P(c,c,s,32),t);u.position.y=s/2,e.add(u);let d=new O(new P(c*1.02,c*.88,.07,28),o);d.position.y=.02,e.add(d);let f=new O(new P(.16,c,.44,32),n);f.position.y=.8,e.add(f);let p=new O(new P(c*1.015,c*1.015,.024,32),i);p.position.y=.5920000000000001,e.add(p);let m=new O(new P(.16,.135,.05,28),n);m.position.y=1.04,e.add(m);let h=new O(new P(l,l,.46,32),r);h.position.y=1.34,e.add(h);let g=new O(new P(l*1.02,l*1.02,.022,28),i);g.position.y=1.0730000000000002,e.add(g);let ee=new O(new P(.085,.075,.11,24),t);ee.position.y=1.62,e.add(ee);let _=new O(new x(.072,.012,10,28),o);_.position.y=1.57+.09,_.rotation.x=Math.PI/2,e.add(_);let v=[],te=(t,n,r,i)=>{let o=new k;o.position.set(t*r,n,0);let s=new O(new F(i,.02,.26),a);s.position.x=t*(i/2+.015),o.add(s),o.rotation.z=t*Math.PI/2,e.add(o),v.push({hinge:o,s:t})};return[-1,1].forEach(e=>{te(e,.28,.257,.5),te(e,1.34,.17700000000000002,.62)}),e.userData.deploy=e=>{let t=1-(1-Math.min(1,Math.max(0,e)))**3;v.forEach(({hinge:e,s:n})=>{e.rotation.z=Math.PI/2*n*(1-t)})},e.userData.deploy(0),e}function Ye(){let e=new k;e.name=`ShenzhouRocket`,e.userData.totalHeight=11.8,e.add(Ne()),e.add(Pe()),e.add(Fe()),e.add(Ie()),e.add(Le()),e.add(ze());let t=qe();return t.position.y=.09,e.add(t),e.userData.flame=t,e.userData.boosterFlames=Re.slice(),e.userData.parts={stage1:e.getObjectByName(`stage1`),stage2:e.getObjectByName(`stage2`),fairing:e.getObjectByName(`fairing`),fairingHalfA:e.getObjectByName(`fairingHalfA`),fairingHalfB:e.getObjectByName(`fairingHalfB`),spacecraft:e.getObjectByName(`spacecraft`),escapeTower:e.getObjectByName(`escapeTower`),boosters:e.getObjectByName(`boosters`)},e.userData.nozzleY={stage1:.04,stage2:U},e.traverse(e=>{e.isMesh&&(e.material&&(e.material.transparent||e.material===R.grid)&&(e.castShadow=!1),/Stripe|Seam|Band|gridFin|towerFin/.test(e.name)&&(e.castShadow=!1))}),e}var q=new j(15,14,13).normalize(),Xe=`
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
`,Ze=`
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
`;function it(e=6371,t=100){let n=new k;n.name=`earth`;let r=new C().load(`/threejs-web-vue/3d/earth/earth-day.jpg`);r.colorSpace=A,r.anisotropy=16,r.minFilter=_,r.magFilter=le,r.generateMipmaps=!0;let i=new O(new ye(e,160,120),new pe({uniforms:{uSun:{value:q.clone()},uMap:{value:r}},vertexShader:Xe,fragmentShader:Ze,polygonOffset:!0,polygonOffsetFactor:1,polygonOffsetUnits:1}));i.name=`earthBody`;let a=49.0394*Math.PI/180,o=280.2954/360*Math.PI*2,s=new j(-Math.cos(o)*Math.sin(a),Math.cos(a),Math.sin(o)*Math.sin(a)),c=Math.atan2(s.z,s.x)-Math.PI/2,l=new N().setFromAxisAngle(new j(0,1,0),c),u=new N().setFromAxisAngle(new j(1,0,0),-a);n.quaternion.copy(u).multiply(l),n.add(i);let d=new C().load(`/threejs-web-vue/3d/earth/clouds.jpg`);d.colorSpace=A,d.anisotropy=16,d.minFilter=_,d.magFilter=le,d.generateMipmaps=!0;let f=new O(new ye(e*1.008,128,96),new pe({uniforms:{uCloud:{value:d},uSun:{value:q.clone()},uOpacity:{value:.62},uFresPow:{value:2.7}},vertexShader:nt,fragmentShader:rt,transparent:!0,depthWrite:!1}));f.name=`earthClouds`,f.renderOrder=2,n.add(f);let p=new O(new ye(e+t/2,128,96),new pe({uniforms:{uSun:{value:q.clone()},uPow:{value:6.1},uStrength:{value:2.3},uTint:{value:new fe(.14,.42,.98)}},vertexShader:Qe,fragmentShader:$e,transparent:!0,depthWrite:!1,blending:2}));p.name=`earthAtmosphere`,n.add(p);let m=new O(new ye(e*1.08,128,96),new pe({uniforms:{glowColor:{value:new fe(.14,.42,.98)},c:{value:.5},p:{value:8},uIntensity:{value:2.4},uOpacity:{value:1}},vertexShader:et,fragmentShader:tt,side:1,transparent:!0,depthWrite:!1,blending:2}));return m.name=`earthHalo`,m.renderOrder=5,n.add(m),n.position.set(0,-e,0),n}function at(e=420,t=.05){let n=new ye(e+.02,72,22,0,Math.PI*2,0,t),r=new S({color:3158585,roughness:.95,metalness:0}),i=new O(n,r);return i.name=`localGround`,i.position.y=-e,i.receiveShadow=!0,i}var J=Math.PI/180;function ot(e,t,n){let r=(90-t)*J,i=(e+180)*J,a=Math.sin(r);return new j(-Math.cos(i)*a,Math.cos(r),Math.sin(i)*a).multiplyScalar(n)}var st=`
  attribute float aDist;
  varying float vD;
  void main() {
    vD = aDist;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,ct=`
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
`;function lt(e){let t=new k;t.name=`chinaOutline`;let n=e*1.006,r=new pe({uniforms:{uBase:{value:new fe(5226472)},uHead:{value:new fe(12447999)},uTime:{value:0},uSpeed:{value:.24},uOpacity:{value:1}},vertexShader:st,fragmentShader:ct,transparent:!0,depthWrite:!1,blending:2}),i=Se.features&&Se.features[0],a=i&&i.geometry&&i.geometry.coordinates||[],o=0;for(let e of a)for(let i of e){if(!i||i.length<3)continue;let e=1/0,a=-1/0,s=1/0,c=-1/0;for(let[t,n]of i)t<e&&(e=t),t>a&&(a=t),n<s&&(s=n),n>c&&(c=n);let l=Math.max(a-e,c-s);if(i.length<40&&l<1.6)continue;let u=i.map(([e,t])=>ot(e,t,n));u.push(u[0].clone());let d=u.length,f=new Float32Array(d),p=0;for(let e=1;e<d;e++)p+=u[e].distanceTo(u[e-1]),f[e]=p;if(p<=0)continue;for(let e=0;e<d;e++)f[e]/=p;let m=new ne().setFromPoints(u);m.setAttribute(`aDist`,new w(f,1));let h=new se(m,r);h.name=`chinaRing`,h.frustumCulled=!1,t.add(h),o++}return t.userData.ringCount=o,t.userData.material=r,t.userData.tick=e=>{r.uniforms.uTime.value=e},t}var ut=Math.PI/180,dt=12610559,ft=16753980,pt=5232360,mt=4818672,Y={pole:`#c06bff`,eq:`#ffa53c`,lat:`#4fd6e8`,lng:`#4986f0`};function X(e,t,n){let r=(90-t)*ut,i=(e+180)*ut;return new j(-Math.cos(i)*Math.sin(r),Math.cos(r),Math.sin(i)*Math.sin(r)).multiplyScalar(n)}function ht(e,t,n,r={}){let i=`${r.weight||700} 96px "Microsoft YaHei", "PingFang SC", "Helvetica Neue", sans-serif`,a=document.createElement(`canvas`),o=a.getContext(`2d`);o.font=i;let s=Math.ceil(o.measureText(e).width)+104;a.width=s,a.height=176,o=a.getContext(`2d`),o.font=i,o.textAlign=`center`,o.textBaseline=`middle`,o.shadowColor=t,o.shadowBlur=22,o.fillStyle=t,o.fillText(e,s/2,88),o.shadowBlur=0;let c=new re(a);c.colorSpace=A,c.anisotropy=8,c.minFilter=le;let l=new ge({map:c,transparent:!0,depthWrite:!1,opacity:r.opacity==null?1:r.opacity,depthTest:!0}),u=new v(l);return u.scale.set(s/176*n,n,1),u.renderOrder=8,u}function gt(e,t,n){let r=new ne().setFromPoints(e),i=new oe({color:t,transparent:!0,opacity:n,depthWrite:!1,blending:2}),a=new se(r,i);return a.renderOrder=4,a}function _t(e=6371){let t=new k;t.name=`globeGrid`;let n=e*1.012,r=e*1.0132,i=e*1.062;for(let e=-180;e<180;e+=15){if(e%30==0)continue;let n=[];for(let t=-87;t<=87;t+=3)n.push(X(e,t,r));t.add(gt(n,mt,.1))}for(let e=-75;e<=75;e+=15){if(e%30==0)continue;let n=[];for(let t=-180;t<=180;t+=3)n.push(X(t,e,r));t.add(gt(n,pt,.12))}for(let e=-180;e<180;e+=30){if(e===0)continue;let r=[];for(let t=-87;t<=87;t+=3)r.push(X(e,t,n));t.add(gt(r,mt,e%90==0?.5:.26))}[0,180].forEach(e=>{let r=[];for(let t=-87;t<=87;t+=3)r.push(X(e,t,n));t.add(gt(r,mt,.62))});for(let e=-60;e<=60;e+=30){if(e===0)continue;let r=[];for(let t=-180;t<=180;t+=3)r.push(X(t,e,n));t.add(gt(r,pt,.34))}[-66.5,66.5].forEach(e=>{let r=[];for(let t=-180;t<=180;t+=4)r.push(X(t,e,n));t.add(gt(r,pt,.16))});{let r=[];for(let e=-180;e<=180;e+=2)r.push(X(e,0,n));let i=new T(r,!0,`catmullrom`,0),a=new O(new D(i,360,e*.0034,6,!0),new ue({color:ft,transparent:!0,opacity:.75,depthWrite:!1,blending:2}));a.renderOrder=4,t.add(a)}{let n=e*2.55,r=new k,i=new O(new P(e*.0034,e*.0034,n,10,1,!0),new ue({color:dt,transparent:!0,opacity:.55,depthWrite:!1,blending:2}));i.renderOrder=3,r.add(i);let a=new ye(e*.012,12,10),o=new ue({color:dt,transparent:!0,opacity:.9}),s=new O(a,o);s.position.y=n/2;let c=new O(a,o);c.position.y=-n/2,r.add(s,c),t.add(r)}let a=e*.072,o=(e,t)=>X(e,t,i),s=[{text:`北极 N`,color:Y.pole,pos:X(0,90,e*1.3)},{text:`南极 S`,color:Y.pole,pos:X(0,-90,e*1.3)},{text:`赤道 0°`,color:Y.eq,pos:o(0,6)},{text:`赤道 90°E`,color:Y.eq,pos:o(90,6)},{text:`赤道 90°W`,color:Y.eq,pos:o(-90,6)},{text:`北纬 30°`,color:Y.lat,pos:o(0,30)},{text:`北纬 60°`,color:Y.lat,pos:o(0,60)},{text:`南纬 30°`,color:Y.lat,pos:o(0,-30)},{text:`南纬 60°`,color:Y.lat,pos:o(0,-60)},{text:`东经 90°`,color:Y.lng,pos:o(90,18)},{text:`西经 90°`,color:Y.lng,pos:o(-90,18)},{text:`180°`,color:Y.lng,pos:o(180,18)}];s.forEach(({text:e,color:n,pos:r})=>{let i=ht(e,n,a);i.position.copy(r),t.add(i)});let c=a*.6,l=(e,t)=>X(e,t,i),u=[];return[-75,-45,-15,15,45,75].forEach(e=>{u.push({text:`${Math.abs(e)}°`,color:Y.lat,pos:l(6,e)})}),[-165,-135,-105,-75,-45,-15,15,45,75,105,135,165].forEach(e=>{let t=e===180||e===-180?`180°`:`${Math.abs(e)}°${e>0?`E`:`W`}`;u.push({text:t,color:Y.lng,pos:l(e,4)})}),u.forEach(({text:e,color:n,pos:r})=>{let i=ht(e,n,c,{weight:400,opacity:.78});i.position.copy(r),t.add(i)}),t.userData={labels:s.length+u.length},t}function vt(e,t=3){let n=Math.floor(e.sampleRate*t),r=e.createBuffer(1,n,e.sampleRate),i=r.getChannelData(0),a=0;for(let e=0;e<n;e++){let t=Math.random()*2-1;a=(a+.02*t)/1.02,i[e]=a*3.2}return r}function yt(){let e=null,t=null,n=null,r=null,i=1,a=null,o=null,s=null,c=null,l=null,u=null,d=null,f=!1,p=!1,m=!1,h=()=>e.currentTime;function g(){if(e||m)return e;let i=window.AudioContext||window.webkitAudioContext;if(!i)return null;e=new i,t=e.createGain(),t.gain.value=0,r=e.createGain(),r.gain.value=1,r.connect(e.destination),t.connect(r),n=e.createGain(),n.gain.value=1,n.connect(t);let f=vt(e);a=e.createGain(),a.gain.value=0;let p=e.createGain();return p.gain.value=1,p.connect(a),a.connect(n),[31,42,57,74].forEach((t,n)=>{let r=e.createOscillator();r.type=`sine`,r.frequency.value=t;let i=e.createOscillator();i.frequency.value=.4+n*.23;let a=e.createGain();a.gain.value=1.6+n*.6,i.connect(a),a.connect(r.frequency),i.start();let o=e.createGain();o.gain.value=.45/(n+1),r.connect(o),o.connect(p),r.start()}),c=e.createBiquadFilter(),c.type=`bandpass`,c.frequency.value=260,c.Q.value=.8,o=e.createGain(),o.gain.value=0,o.connect(n),u=e.createBufferSource(),u.buffer=f,u.loop=!0,u.connect(c),c.connect(o),u.start(),l=e.createBiquadFilter(),l.type=`highpass`,l.frequency.value=2200,s=e.createGain(),s.gain.value=0,s.connect(n),d=e.createBufferSource(),d.buffer=f,d.loop=!0,d.playbackRate.value=1.6,d.connect(l),l.connect(s),d.start(),e}function ee(){let n=h()+.22;[1,.62].forEach(r=>{let i=e.createOscillator();i.type=`sine`,i.frequency.setValueAtTime(110*r,n),i.frequency.exponentialRampToValueAtTime(26,n+1.1);let a=e.createGain();a.gain.setValueAtTime(1e-4,n),a.gain.exponentialRampToValueAtTime(.9*r,n+.08),a.gain.exponentialRampToValueAtTime(1e-4,n+1.4),i.connect(a),a.connect(t),i.start(n),i.stop(n+1.5)});let r=e.createBufferSource();r.buffer=vt(e,1.2);let i=e.createBiquadFilter();i.type=`lowpass`,i.frequency.setValueAtTime(2400,n),i.frequency.exponentialRampToValueAtTime(180,n+.6);let a=e.createGain();a.gain.setValueAtTime(1e-4,n),a.gain.exponentialRampToValueAtTime(.55,n+.05),a.gain.exponentialRampToValueAtTime(1e-4,n+.9),r.connect(i),i.connect(a),a.connect(t),r.start(n),r.stop(n+1)}return{start(){if(m)return;let e=g();if(!e||(e.state===`suspended`&&e.resume(),f))return;f=!0;let n=h();t.gain.cancelScheduledValues(n),t.gain.setValueAtTime(Math.max(t.gain.value,1e-4),n),t.gain.exponentialRampToValueAtTime(p?1e-4:.6,n+.35),ee(),this.setThrust(.15)},setThrust(t){if(!e||!f)return;let n=t<0?0:t>1?1:t,r=h(),i=.12;a.gain.setTargetAtTime(.26+.5*n,r,i),o.gain.setTargetAtTime(.05+.42*n,r,i),s.gain.setTargetAtTime(.02+.14*n*n,r,i),c.frequency.setTargetAtTime(240+220*n,r,i),l.frequency.setTargetAtTime(2600-900*n,r,i)},stop(){if(!e||!f)return;let n=h();t.gain.cancelScheduledValues(n),t.gain.setTargetAtTime(1e-4,n,.25),f=!1,a.gain.setTargetAtTime(0,n,.2),o.gain.setTargetAtTime(0,n,.2),s.gain.setTargetAtTime(0,n,.2)},setProximity(t){let n=t<=26?1:t>=190?0:((190-t)/164)**1.5;i=n,e&&r&&r.gain.setTargetAtTime(n,h(),.12)},getProximity(){return i},setMuted(n){if(p=!!n,!e||!t)return;let r=h();p?t.gain.setTargetAtTime(1e-4,r,.05):f&&t.gain.setTargetAtTime(.6,r,.05)},dispose(){m=!0;try{u&&u.stop(),d&&d.stop()}catch{}e&&e.close(),e=null}}}var bt={class:`rocket-scene`},xt={class:`timeline`},St={class:`tl-main`},Ct={class:`tl-hud`},wt={class:`hud-clock`},Tt={class:`hud-alt`},Et={class:`hud-stage`},Dt={class:`ctrl-dock`},Ot={class:`hint`},kt={key:0,class:`err-bar`},At=5.2,jt=.09,Mt=6371,Nt=.0039,Pt=11.8,Ft=.06,It=100.2954,Lt=40.9606,Rt=.001,zt=128,Bt=130,Vt=160,Ht=196,Ut=580,Wt=583,Gt=202,Kt=330,qt=390,Jt=596,Yt=612,Xt=41.5,Zt=1,Qt=.0011,$t=20,en=3,tn=104.113164,nn=37.570667,rn=26e3,an=12e3,on=36e3,sn=.36,cn=.0042,ln=.0035,un=4.6,dn=3.2,fn=3.4,pn=4e3,mn=m({__name:`index`,setup(m){let _=u(null),v=null,y=null,b=null,x=null,C=null,T=null,le=null,E=null,D=null,ue=null,de=null,ge=null,A=.19,M=1,ve={x:17.5,y:8.6,z:23};new j(0,6.3,0);let N=new j(0,-6371,0),be=Math.PI/180;function P(e,t){let n=(90-t)*be,r=(e+180)*be,i=Math.sin(n);return new j(-Math.cos(r)*i,Math.cos(n),Math.sin(r)*i)}let F=e=>e*Zt,Se=49.0394*Math.PI/180,I=-Math.cos(Xt*Math.PI/180)/Math.sin(Se),L=Math.sqrt(Math.max(0,1-I*I)),R=new j(-I,0,L),z=[[0,0],[2,1],[5,5],[8,12],[12,22],[18,34],[26,48],[36,64],[50,82],[70,102],[90,120],[110,138],[128,152],[160,172],[196,186],[240,194],[300,198],[583,Gt],[590,Gt],[Jt,Kt],[Yt,qt],[900,qt]];function B(e){if(e<=0)return 0;let t=z;for(let n=1;n<t.length;n++)if(e<=t[n][0]){let[r,i]=t[n-1],[a,o]=t[n];return i+(o-i)*((e-r)/(a-r))}return t[t.length-1][1]}function Ce(e,t){let n=Mt+F(t),r=Math.sin(e);return new j(R.x*r*n,-6371+Math.cos(e)*n,R.z*r*n)}let V=u(``),H=u(`ready`),U=p({boosters:!1,stage1:!1,fairing:!1,escapeTower:!1}),we=u(!1),Te=u(`T+ 00:00.0`),Ee=u(`0.0`),W=u(`待发射`),De=-1,Oe=0,G=null,ke=0,K=-1,Ae=new j(0,1,0),je=[{t:0,label:`起飞`,align:`start`},{t:zt,label:`逃逸塔`,row:1},{t:Bt,label:`助推`,row:0},{t:Vt,label:`一级`,row:1},{t:Ht,label:`整流罩`,row:0},{t:Ut,label:`关机`,row:1,align:`end`},{t:Wt,label:`入轨`,row:0,align:`end`}],Me=e=>J(e/Wt)*100,Ne=g(()=>{let e=Array(en).fill(-1e9),t=[];return je.map(n=>{let r=Me(n.t),i=(n.label.length*11+8)/800*100,a=r-i/2;n.align===`start`?a=r:n.align===`end`&&(a=r-i),a=Math.max(0,Math.min(100-i,a));let o=0;for(;o<en&&a<=e[o]+.8;)o++;return o>=en&&(o=t.reduce((e,t)=>t<e?t:e,0)),e[o]=a+i,t[o]=(t[o]||0)+1,{...n,left:a,row:o,passed:r/100<=Le.value+1e-4}})}),Pe=g(()=>34),Fe=g(()=>H.value===`ready`),Ie=u(null),Le=u(0),Re=u(!1),ze=e=>J(e)*Wt,Ve=e=>J(e/Wt),He=e=>{let t=Math.floor(e/60),n=(e-t*60).toFixed(1).padStart(4,`0`);return`T+ ${String(t).padStart(2,`0`)}:${n}`},Ue=yt(),We=0,Ge=-1,Ke=()=>{we.value=!we.value,Ue.setMuted(we.value)},qe=0,q=0,Xe=-1,Ze=-1,Qe=!1,$e=!1,et=0,tt=[],nt=new Map,rt=[],J=e=>e<0?0:e>1?1:e,ot=e=>1-(1-e)*(1-e);function st(){let e=new ye(2e4,32,24),t=new pe({side:1,depthWrite:!1,uniforms:{uSpace:{value:0}},vertexShader:`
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
    `}),n=new O(e,t);return n.name=`sky`,n}function ct(){let e=2400,t=new Float32Array(e*3),n=new Float32Array(e);for(let r=0;r<e;r++){let e=Math.random()*Math.PI*2,i=Math.acos(Math.random()*.9),a=15e3;t[r*3]=a*Math.sin(i)*Math.cos(e),t[r*3+1]=a*Math.cos(i),t[r*3+2]=a*Math.sin(i)*Math.sin(e),n[r]=.6+Math.random()*1.8}let r=new ne;r.setAttribute(`position`,new w(t,3)),r.setAttribute(`aSize`,new w(n,1));let i=new pe({uniforms:{uTime:{value:0}},vertexShader:`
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
    `,transparent:!0,depthWrite:!1,blending:2});return new ie(r,i)}function ut(){let e=new k,t=new O(new he(6.5,19,64),new S({color:3816773,roughness:.9}));return t.rotation.x=-Math.PI/2,t.position.y=.03,t.receiveShadow=!0,e.add(t),e}let dt=e=>{T&&T.userData.setPower(e),rt.forEach(t=>{t.parent&&t.parent.userData.fly||t.userData.setPower(e*.95)}),We=e,Math.abs(e-Ge)>.06&&(Ge=e,Ue.setThrust(e))},ft=e=>{T&&T.userData.setLen&&T.userData.setLen(e),rt.forEach(t=>{t.parent&&t.parent.userData.fly||t.userData.setLen&&t.userData.setLen(e)})},pt=e=>{T&&T.userData.setWide&&T.userData.setWide(e),rt.forEach(t=>{t.parent&&t.parent.userData.fly||t.userData.setWide&&t.userData.setWide(e)})},mt=()=>{H.value===`ready`&&(H.value=`ignition`,Xe=q,W.value=`点火 · 推力建立`,Ge=-1,ft(.5),dt(.38),pt(1.5),Ue.start())};function Y(e,t,n){if(!e||!y)return;y.attach(e);let r=e.position.clone(),i=new j(0,et,0).add(new j(t[0],t[1],t[2]));e.userData.fly={p:r,v:i,rot:new j(n[0],n[1],n[2]),born:q}}function X(){H.value!==`ready`&&!U.boosters&&C&&(U.boosters=!0,tt.forEach((e,t)=>{let n=Math.PI/2*t+Math.PI/4,r=Math.cos(n),i=Math.sin(n);Y(e,[r*3.2,-1.6,i*3.2],[(Math.random()-.5)*1.6,0,(Math.random()-.5)*2.2]),rt.filter(t=>t.parent===e).forEach(e=>e.userData.setPower(0))}))}function ht(e){if(H.value===`ready`||U.stage1)return;U.stage1=!0;let t=e.stage2;T&&t&&(t.add(T),T.position.set(0,C.userData.nozzleY.stage2,0)),Y(e.stage1,[0,-2.6,0],[.16,0,-.26])}function gt(e){H.value===`ready`||U.fairing||(U.fairing=!0,Y(e.fairingHalfA,[.4,1,2.8],[.28,.12,.5]),Y(e.fairingHalfB,[-.4,1.05,-2.8],[-.24,-.12,-.46]))}function vt(e){H.value===`ready`||U.escapeTower||(U.escapeTower=!0,Y(e.escapeTower,[-1.4,4.2,0],[0,0,-.5]))}function mn(e,t){if(G||!y)return;let n=C?.userData.parts;if(n&&n.stage2&&!n.stage2.userData.fly&&Y(n.stage2,[0,-2.2,-.7],[.16,0,-.22]),G=Je(),G.position.copy(Ce(0,Gt)),G.scale.setScalar(M*1.05),G.userData.deploy(0),y.add(G),ke=0,K=q,C&&(C.visible=!1),dt(0),Ue.stop(),W.value=`船箭分离 · 入轨 ${Gt} km（随后变轨爬升到 ${qt} km）`,!t&&!Z.value&&b&&x&&$==null){let e=b.position.clone().sub(x.target);e.length()>10&&e.setLength(10);let t=G.position.clone().add(e);x.target.copy(G.position),Mn(t,b.up.clone(),1.5)}}function hn(){nt.forEach((e,t)=>{t.parent!==e.parent&&e.parent.attach(t),t.position.copy(e.pos),t.rotation.copy(e.rot),t.visible=!0,t.userData.fly=null}),Object.keys(U).forEach(e=>U[e]=!1),rt.forEach(e=>e.userData.setPower(0))}function gn(e,t){e&&(e.visible=!1,e.userData.fly=null,t&&(U[t]=!0))}function _n(e){if(!C)return;let t=C.userData.parts;hn(),G&&=(y.remove(G),null),ke=0,K=-1,$e=!1,H.value=e<=.05?`ready`:`flight`,Qe=e>.05,Ze=Qe?q-e:-1,Xe=-1,Qe||q+2,et=(F(B(e+.4))-F(B(e)))/.4;let n=B(e);if(Oe=-rr(F(n)),C.position.set(nr(e),A+F(n),0),C.rotation.set(0,0,Oe),C.visible=!0,E&&(E.material.uniforms.uSpace.value=J((n-8)/120)),T&&(e>=Vt&&t.stage2?(t.stage2.add(T),T.position.set(0,C.userData.nozzleY.stage2,0)):(C.add(T),T.position.set(0,jt,0)),T.scale.set(1,1,1)),dt(e>.05&&e<Ut?.95:0),ft(1),pt(1),e>=zt&&gn(t.escapeTower,`escapeTower`),e>=Bt&&tt.forEach(e=>gn(e,`boosters`)),e>=Vt&&gn(t.stage1,`stage1`),e>=Ht&&(gn(t.fairingHalfA,`fairing`),gn(t.fairingHalfB,`fairing`)),e>=Wt){let t=b&&x?b.position.clone().sub(x.target):null;if(mn(n,!0),ke=(e-Wt)*Qt*$t,G){K=q,G.position.copy(Ce(ke,B(e)));let n=G.position.clone().setY(G.position.y+Mt).normalize();if(G.quaternion.setFromUnitVectors(Ae,n),G.scale.setScalar(M*1.05),G.userData.deploy(0),t&&b&&x&&!Z.value){$=null;let e=t.clone();e.length()>10&&e.setLength(10),x.target.copy(G.position),b.position.copy(G.position).add(e),b.lookAt(x.target),x.update()}}}W.value=e>=Wt?`船箭分离 · 太阳翼展开中`:ur(e),Te.value=He(e),Ee.value=n.toFixed(1),Le.value=Ve(e),ir(e),G&&er(G.position.x,G.position.y,G.position.z)}let vn=u(``),yn=null,bn=0,xn=e=>{let t=Ie.value;if(!t)return 0;let n=t.getBoundingClientRect();return n.width?J((e-n.left)/n.width):0},Z=u(!1),Sn=new j(0,1,0),Cn=new j(0,1,0),wn=null,Tn=new j(0,6,0),En=me.degToRad(124),Q={az:0,phi:0,dist:rn,targetAz:0,targetPhi:0,velAz:0,velPhi:0,dragging:!1,x:0,y:0,lastT:0};function Dn(){let e=Sn.clone().applyAxisAngle(Cn,Q.az),t=Math.acos(Math.min(1,Math.max(-1,e.dot(Cn)))),n=Math.min(En,Math.max(sn,Q.phi>0?Q.phi:t));if(Math.abs(n-t)<1e-6)return e;let r=new j().crossVectors(Cn,e);return r.lengthSq()<1e-9?e:(r.normalize(),e.applyAxisAngle(r,n-t))}function On(){if(!b||!x)return;let e=Dn();b.up.copy(Cn),x.target.copy(N),b.position.copy(N).addScaledVector(e,Q.dist),b.lookAt(N)}function kn(){return N.clone().addScaledVector(Dn(),Q.dist)}function An(e){let t=performance.now();if(!Q.dragging&&t-Q.lastT<160){Q.targetAz+=Q.velAz*e;let t=Q.targetPhi+Q.velPhi*e,n=Math.min(En,Math.max(sn,t));n!==t&&(Q.velPhi=0),Q.targetPhi=n}let n=Math.exp(-e*dn);Q.velAz*=n,Q.velPhi*=n,Math.abs(Q.velAz)<1e-4&&(Q.velAz=0),Math.abs(Q.velPhi)<1e-4&&(Q.velPhi=0);let r=1-Math.exp(-e*un);Q.az+=(Q.targetAz-Q.az)*r,Q.phi+=(Q.targetPhi-Q.phi)*r}let jn=e=>e<.5?2*e*e:1-(-2*e+2)**2/2,$=null;function Mn(e,t,n=1){if(!b)return;let r=b.position.clone().sub(N),i=e.clone().sub(N),a=r.length(),o=i.length(),s=r.clone().normalize(),c=i.clone().normalize(),l=new j().crossVectors(s,c),u=Math.acos(Math.min(1,Math.max(-1,s.dot(c))));l.lengthSq()<1e-7&&(l.crossVectors(s,new j(0,1,0)),l.lengthSq()<1e-7&&l.set(1,0,0),u=0),l.normalize(),$={t:0,dur:n,n0:s,r0:a,r1:o,axis:l,angle:u,u0:b.up.clone(),u1:t.clone()},x&&(x.enabled=!1)}function Nn(e){if(!$||!b)return;$.t+=e;let t=jn(Math.min(1,$.t/$.dur)),n=$.n0.clone().applyAxisAngle($.axis,$.angle*t);b.position.copy(N).addScaledVector(n,$.r0+($.r1-$.r0)*t),b.up.copy($.u0).lerp($.u1,t),b.up.lengthSq()<1e-6&&b.up.copy($.u1),b.up.normalize(),Z.value?b.lookAt(N):(x&&x.target.lerp(or(),t),b.lookAt(x?x.target:Tn)),t>=1&&($=null,Z.value?On():x&&(x.enabled=!0,x.target.copy(or()),b.lookAt(x.target)))}function Pn(e,t){v?.setCameraClip(e,t)}function Fn(e=!1){Z.value=!0;let t=Sn.angleTo(Cn);Q.az=0,Q.phi=t,Q.targetAz=0,Q.targetPhi=t,Q.velAz=0,Q.velPhi=0,Q.dragging=!1,Q.dist=rn,ge&&(ge.visible=!0),wn&&(wn.visible=!0),Pn(2e3,6e4),D&&D.scale.setScalar(5),b&&(e?(On(),x&&(x.enabled=!1)):Mn(kn(),Cn,1.15))}function In(e=!1){Z.value=!1,ge&&(ge.visible=!1),wn&&(wn.visible=!1),Pn(.05,4e4),D&&D.scale.setScalar(1);let t=or(),n=lr(t);e||!b?(b.position.copy(n),b.up.set(0,1,0),x&&(x.enabled=!0,x.target.copy(t)),b.lookAt(t)):(x.target.copy(t),Mn(n,new j(0,1,0),1.15))}let Ln=g(()=>Z.value?`火箭发射中心`:Fe.value?`点火`:`复位`),Rn=()=>{Z.value?In():Fe.value?mt():_r()},zn=g(()=>Z.value?`全景：左键拖动绕南北极轴转 · 滚轮缩放 · 俯仰有上限，翻不到南极 · 切视角走飞行动画`:`近景：左键拖动绕火箭环视 · 滚轮缩放 · 点火后相机自动跟拍，点「复位」或「全景」回到初始`);function Bn(){Z.value?Fn(!0):(_r(!0),Fn())}let Vn=e=>{Z.value&&!$&&(Q.dragging=!0,Q.x=e.clientX,Q.y=e.clientY,Q.velAz=0,Q.velPhi=0,Q.lastT=performance.now())},Hn=e=>{if(!Z.value||!Q.dragging||$)return;let t=e.clientX-Q.x,n=e.clientY-Q.y;Q.x=e.clientX,Q.y=e.clientY;let r=-t*cn,i=-n*ln,a=performance.now(),o=Math.max(.008,(a-Q.lastT)/1e3);Q.lastT=a,Q.targetAz+=r;let s=Q.targetPhi+i,c=Math.min(En,Math.max(sn,s));if(c===s){let e=r/o,t=i/o;Q.velAz=Math.max(-3.4,Math.min(fn,Q.velAz*.55+e*.45)),Q.velPhi=Math.max(-3.4,Math.min(fn,Q.velPhi*.55+t*.45))}else Q.velAz*=.55,Q.velPhi=0;Q.targetPhi=c},Un=()=>{Q.dragging=!1,Q.lastT=performance.now()},Wn=e=>{if(!Z.value||$)return;e.preventDefault();let t=e.deltaY>0?1.08:1/1.08;Q.dist=Math.min(on,Math.max(an,Q.dist*t)),On()},Gn=null,Kn=null,qn=null,Jn=null,Yn=0,Xn=new j;function Zn(){let e=document.createElement(`canvas`);e.width=e.height=64;let t=e.getContext(`2d`),n=t.createRadialGradient(32,32,0,32,32,32);n.addColorStop(0,`rgba(255,255,255,1)`),n.addColorStop(.3,`rgba(214,236,255,0.9)`),n.addColorStop(.65,`rgba(140,190,255,0.35)`),n.addColorStop(1,`rgba(90,140,255,0)`),t.fillStyle=n,t.fillRect(0,0,64,64);let r=new re(e);return r.needsUpdate=!0,r}function Qn(){Jn=new Float32Array(pn*3),qn=new ne,qn.setAttribute(`position`,new w(Jn,3)),qn.setDrawRange(0,0),Gn=new se(qn,new oe({color:13625855,transparent:!0,opacity:.55,depthWrite:!1,blending:2})),Kn=new ie(qn,new _e({color:15398655,size:2.6,sizeAttenuation:!1,map:Zn(),transparent:!0,opacity:.9,depthWrite:!1,blending:2})),Gn.frustumCulled=!1,Kn.frustumCulled=!1,Gn.renderOrder=3,Kn.renderOrder=4,y.add(Gn,Kn),Yn=0}function $n(){Yn=0,qn&&qn.setDrawRange(0,0)}function er(e,t,n){if(!qn||Yn>=pn)return;let r=Yn*3;Jn[r]=e,Jn[r+1]=t,Jn[r+2]=n,Yn++,qn.setDrawRange(0,Yn),qn.attributes.position.needsUpdate=!0,Xn.set(e,t,n)}let tr=e=>.3*e*e/(e+30),nr=e=>tr(F(B(e))),rr=e=>Math.atan2(tr(e+.05)-tr(e),.05);function ir(e){$n(),Xn.set(0,A,0);for(let t=0;t<=e;t+=2)er(nr(t),A+F(B(t)),0);er(nr(e),A+F(B(e)),0)}function ar(){return G?G.position.clone():new j(C.position.x,C.position.y+At*M,0)}function or(){return H.value===`ready`||!C?Tn.clone():ar()}function sr(){x&&b&&(x.target.copy(or()),b.lookAt(x.target),x.update())}let cr=new j(ve.x,ve.y,ve.z);function lr(e){return e.clone().add(cr.clone().sub(Tn))}let ur=e=>e>=Wt?`在轨飞行`:e>=Ut?`二级关机`:e>=Ht?`整流罩分离后 · 二级飞行`:e>=Vt?`一级分离后 · 二级点火`:e>=Bt?`助推器分离后`:e>=zt?`逃逸塔分离后`:e>.05?`一级飞行`:`待发射`,dr=e=>{let t=ze(e);return{t,text:`${He(t)} · ${ur(t)}`}},fr=e=>{try{_n(e)}catch(e){V.value=`时间轴：`+(e&&e.message?e.message:String(e)),console.error(e)}},pr=e=>{if(!Ie.value)return;Re.value=!0,yn=e.pointerId;let t=xn(e.clientX);Le.value=t,vn.value=dr(t).text,window.addEventListener(`pointermove`,mr),window.addEventListener(`pointerup`,gr),window.addEventListener(`pointercancel`,gr),dr(t).t<Ut&&fr(dr(t).t)},mr=e=>{if(!Re.value||e.pointerId!==yn)return;let t=xn(e.clientX);Le.value=t;let{t:n,text:r}=dr(t);vn.value=r;let i=performance.now();n<Ut&&i-bn>70&&(bn=i,fr(n))},hr=(e,t)=>t>.99?Wt:e,gr=e=>{Re.value&&(e&&e.pointerId!=null&&e.pointerId!==yn||(Re.value=!1,yn=null,window.removeEventListener(`pointermove`,mr),window.removeEventListener(`pointerup`,gr),window.removeEventListener(`pointercancel`,gr),fr(hr(ze(Le.value),Le.value)),vn.value=``))};function _r(e=!1){H.value=`ready`,Object.keys(U).forEach(e=>U[e]=!1),dt(0),Ue.stop(),Ge=-1,qe=0,Xe=-1,Ze=-1,Qe=!1,Oe=0,et=0,ft(0),pt(1),$n(),Te.value=`T+ 00:00.0`,Ee.value=`0.0`,W.value=`待发射`,Le.value=0,Re.value=!1,De=-1,G&&=(y.remove(G),null),ke=0,K=-1,C&&(C.visible=!0),E&&(E.material.uniforms.uSpace.value=0),$e=!e,$=null,e?(C&&(C.position.set(0,A,0),C.rotation.set(0,0,0)),nt.forEach((e,t)=>{t.parent!==e.parent&&e.parent.attach(t),t.position.copy(e.pos),t.rotation.copy(e.rot),t.visible=!0,t.userData.fly=null}),C&&C.position.y):b&&In(!0),T&&C&&(C.add(T),T.position.set(0,jt,0),T.scale.set(1,1,1)),nt.forEach((e,t)=>t.userData.fly=null)}return t(()=>{v=new xe(_.value,{mode:``,bgColor:461330,camera:{fov:34,near:.05,far:4e4,dynamicNear:{enabled:!0,ratio:.02,min:.05,max:3e3,threshold:.08}},geo:{center:[It,Lt],worldScale:Rt},environment:!0,shadowMapEnabled:!0,floor:{enabled:!1},floorReflection:{enabled:!1},fog:{enabled:!1},hemiLight:{enabled:!0,skyColor:11059944,groundColor:4864560,intensity:.5},ambLight:{enabled:!0,color:16777215,intensity:.22},dirLight:{enabled:!0,color:16773594,intensity:2.5,position:{x:15,y:14,z:13},castShadow:!0,shadowCameraLeft:-30,shadowCameraRight:30,shadowCameraTop:40,shadowCameraBottom:-20,shadowCameraNear:1,shadowCameraFar:120,shadowRadius:3,shadowCameraMapSize:{width:2048,height:2048},normalBias:.04,bias:-7e-4},control:{type:`orbit`,enableDamping:!0,dampingFactor:.075,minDistance:.2,maxDistance:6e4,minPolarAngle:.001,maxPolarAngle:Math.PI-.001,enablePan:!0,zoomSpeed:1.2},postProcessing:{enabled:!0,bloom:{enabled:!1},gtao:{enabled:!1},vignette:{enabled:!0}}}),y=v.scene,b=v.camera,x=v.controls,y.background=new fe(461330),E=st(),D=ct(),y.add(E,D);let e=it(Mt);e.getObjectByName(`earthBody`),e.getObjectByName(`earthAtmosphere`),ue=e.getObjectByName(`earthHalo`),de=e.getObjectByName(`earthClouds`),ge=lt(Mt),ge.visible=!1,e.add(ge),Sn=P(tn,nn).applyQuaternion(e.quaternion).normalize(),Cn=new j(0,1,0).applyQuaternion(e.quaternion).normalize(),wn=_t(Mt),wn.visible=!1,e.add(wn),y.add(e),y.add(at(Mt,Nt));let t=ut(),n=Be();n.position.y=0;let r=new ae(10340095,1.1);r.position.set(-.064,.049,-.074),y.add(r),C=Ye(),M=Pt/(C.userData.totalHeight||11.8),A=.19*M,ve={x:17.5*M,y:8.6*M,z:23*M};let i=v.projectToScene(It,Lt,0);C.scale.setScalar(M),C.position.set(i.x,i.y+A,i.z),y.add(C),n.scale.setScalar(M),n.position.copy(i),y.add(n),le=n.userData.groundJet||null,t.scale.setScalar(M),t.position.copy(i),y.add(t),Tn.set(i.x,i.y+5.2*M,i.z),Qn(),T=C.userData.flame,rt=C.userData.boosterFlames||[],C.position.y,dt(0);let a=C.userData.parts;[`stage1`,`stage2`,`fairingHalfA`,`fairingHalfB`,`spacecraft`,`escapeTower`].forEach(e=>{let t=a[e];nt.set(t,{pos:t.position.clone(),rot:t.rotation.clone(),parent:t.parent})}),a.boosters.children.forEach(e=>{tt.push(e),nt.set(e,{pos:e.position.clone(),rot:e.rotation.clone(),parent:e.parent})}),b.position.set(ve.x,ve.y,ve.z),x.rotateSpeed=.55,x.zoomSpeed=1.2,x.enablePan=!1,x.minDistance=.6,x.maxDistance=34e3,sr(),v.animateCallback=e=>{try{let t=Math.min(e||0,.05);if(q+=t,T&&T.userData.tick(q),b){let e=G?G.position:C?C.position:null;e&&Ue.setProximity(b.position.distanceTo(e))}if(rt.forEach(e=>e.userData.tick(q+.7)),D&&(D.material.uniforms.uTime.value=q),ge&&ge.userData.tick(q),de&&(de.rotation.y+=t*.0022),ue&&(ue.visible=b.position.distanceTo(N)>Mt*1.05),le){let e=We*J(1-B(q)/5);le.visible=e>.04,le.material.opacity=e*.8,le.scale.set(.85+.28*Math.sin(q*9.3),1,.9+.18*Math.sin(q*6.1+1.2))}if(H.value===`ignition`&&Xe>=0){let e=q-Xe,t=J(e/.28),n=J(e/1.2),r=1+.35*Math.exp(-e*3);ft(.5+.5*ot(t)),pt(1+.5*Math.exp(-e*2.2)),dt(Math.min(1,(.4+.6*ot(t))*r)*.95),qe=ot(n)*.9,n>=1&&(H.value=`flight`,Qe=!0,Ze=q,ft(1),pt(1))}if(H.value===`flight`&&Qe){let e=q-Ze,t=B(e);et=(F(B(e+.4))-F(t))/.4,Oe=-rr(F(t)),C.position.set(nr(e),A+F(t),0),qe=Math.max(.05,.6*Math.exp(-e*.35));let n=Math.min(1,t/40),r=Math.min(1,t/160);if(T){let e=1+n*.35+r*.55;T.scale.set(e,1+n*.55+r*.4,e)}let i=.95-n*.6;rt.forEach(e=>{e.parent&&e.parent.userData.fly||e.userData.setPower(i)}),e<zt&&(W.value=`起飞 · 一级飞行 · ${t.toFixed(0)} km`);let a=C.userData.parts;e>=zt&&!U.escapeTower&&(vt(a),W.value=`逃逸塔分离 · ${t.toFixed(0)} km`),e>=Bt&&!U.boosters&&(X(),W.value=`助推器分离 · ${t.toFixed(0)} km`),e>=Vt&&!U.stage1&&(ht(a),W.value=`一级分离 · 二级点火 · ${t.toFixed(0)} km`),e>=Ht&&!U.fairing&&(gt(a),W.value=`整流罩分离 · ${t.toFixed(0)} km`),e>=Ut?(dt(0),G||(W.value=`二级关机`,mn(t))):e<Ut&&dt(.95),E&&(E.material.uniforms.uSpace.value=J((t-8)/120))}if(G){ke+=t*Qt*$t;let e=Math.max(B(q),Gt),n=Ce(ke,e);G.position.copy(n);let r=n.clone().setY(n.y+Mt).normalize();G.quaternion.setFromUnitVectors(Ae,r);let i=K>=0?(q-K)/8:0;G.userData.deploy(i),K>=0&&q-K>8.2&&(W.value=`在轨飞行 · 太阳翼展开`)}if(G?Xn.distanceToSquared(G.position)>900&&er(G.position.x,G.position.y,G.position.z):Qe&&C&&Xn.distanceToSquared(C.position)>9&&er(C.position.x,C.position.y,C.position.z),q-De>.08){De=q;let e=Qe?Math.max(0,q-Ze):0;Te.value=He(e),Ee.value=G?Math.max(B(e),Gt).toFixed(1):B(e).toFixed(1),Re.value||(Le.value=Ve(e))}if(qe>.001){let e=qe*.004;C.rotation.z=Oe+Math.sin(q*78)*e,C.rotation.x=Math.cos(q*66)*e}else C.rotation.z=Oe,C.rotation.x*=.9;if(nt.forEach((e,n)=>{let r=n.userData.fly;if(!r)return;let i=N.clone().sub(r.p),a=i.length(),o=Ft*Math.min(1.6,Mt/Math.max(a,Mt*.9));r.v.addScaledVector(i.normalize(),o*t),r.p.addScaledVector(r.v,t),n.position.copy(r.p),n.rotation.x+=r.rot.x*t,n.rotation.y+=r.rot.y*t,n.rotation.z+=r.rot.z*t,r.rot.multiplyScalar(Math.exp(-t*.9)),a<=6372.2&&(n.visible=!1,n.userData.fly=null)}),$e){let e=!0,n=Math.min(1,t*6);C.position.y+=(A-C.position.y)*n,C.position.x+=(0-C.position.x)*n,C.rotation.x*=.9,C.rotation.z*=.9,Math.abs(C.position.y-A)>.02&&(e=!1),nt.forEach((t,r)=>{r.visible=!0,r.userData.fly=null,r.parent===t.parent?(r.position.x+=(t.pos.x-r.position.x)*n,r.position.y+=(t.pos.y-r.position.y)*n,r.position.z+=(t.pos.z-r.position.z)*n,r.rotation.x+=(t.rot.x-r.rotation.x)*n,r.rotation.y+=(t.rot.y-r.rotation.y)*n,r.rotation.z+=(t.rot.z-r.rotation.z)*n,r.position.distanceTo(t.pos)>.03&&(e=!1)):(t.parent.attach(r),r.position.copy(t.pos),r.rotation.copy(t.rot),r.visible=!0,r.userData.fly=null)}),C.position.y,e&&($e=!1);return}if(!$e&&x&&C){if($)Nn(t);else if(Z.value)An(t),On();else{let e=H.value!==`ready`,n=b.position.clone().sub(x.target);if(e){if(G)x.target.copy(ar());else{let e=1-Math.exp(-t*6.5);x.target.lerp(or(),e)}}else x.target.copy(Tn);x.update(),b.position.copy(x.target).add(n),b.lookAt(x.target)}let e=b.position.distanceTo(N)-Mt;E&&(E.material.uniforms.uSpace.value=J((e-8)/120))}E&&E.position.copy(b.position),D&&D.position.copy(b.position)}catch(e){V.value=e&&e.message?e.message:String(e),console.error(e)}},v.start(),Fn(!0);let o=_.value;o&&(o.addEventListener(`pointerdown`,Vn),o.addEventListener(`wheel`,Wn,{passive:!1}),window.addEventListener(`pointermove`,Hn),window.addEventListener(`pointerup`,Un))}),i(()=>{let e=_.value;e&&(e.removeEventListener(`pointerdown`,Vn),e.removeEventListener(`wheel`,Wn)),window.removeEventListener(`pointermove`,Hn),window.removeEventListener(`pointerup`,Un),v&&=(v.clear(),null),Ue.dispose(),y=b=x=C=T=E=D=null}),(t,i)=>(a(),d(`div`,bt,[l(`div`,{ref_key:`container`,ref:_,class:`stage`},null,512),i[4]||=l(`aside`,{class:`info-card`},[l(`h3`,{class:`info-title`},`神舟飞船 · 运载火箭`),l(`p`,{class:`info-sub`},`分级拆解 · 点火升空 · 尾焰`),l(`div`,{class:`info-tags`},[l(`span`,null,`芯一级`),l(`span`,null,`四助推`),l(`span`,null,`整流罩`),l(`span`,null,`逃逸塔`)])],-1),h(l(`div`,xt,[l(`div`,St,[l(`div`,{class:`tl-labels`,style:o({height:Pe.value+`px`})},[(a(!0),d(c,null,e(Ne.value,(e,t)=>(a(),d(`span`,{key:t,class:r([`tl-label`,[e.align||``,e.passed?`passed`:``]]),style:o({left:e.left+`%`,top:e.row*12+`px`})},n(e.label),7))),128))],4),l(`div`,{ref_key:`trackRef`,ref:Ie,class:`tl-track`,onPointerdown:te(pr,[`stop`])},[(a(),d(c,null,e(je,(e,t)=>l(`span`,{key:`k`+t,class:`tl-tick`,style:o({left:Me(e.t)+`%`})},null,4)),64)),l(`div`,{class:`tl-fill`,style:o({width:Le.value*100+`%`})},null,4),l(`div`,{class:`tl-pointer`,style:o({left:Le.value*100+`%`})},[l(`span`,{class:r([`tl-tip`,{show:Re.value}])},n(vn.value||Te.value),3)],4)],544)]),l(`div`,Ct,[l(`span`,wt,n(Te.value),1),i[2]||=l(`span`,{class:`hud-divider`},null,-1),l(`span`,Tt,[i[0]||=ee(`高度 `,-1),l(`b`,null,n(Ee.value),1),i[1]||=ee(` km`,-1)]),i[3]||=l(`span`,{class:`hud-divider`},null,-1),l(`span`,Et,n(W.value),1)])],512),[[ce,!Z.value]]),l(`div`,Dt,[l(`button`,{class:r([`ctrl-btn ghost`,{active:Z.value}]),onClick:Bn},n(Z.value?`全景中`:`全景`),3),l(`button`,{class:r([`ctrl-btn ghost`,{active:!Z.value,"ignite-btn":Fe.value&&!Z.value}]),onClick:Rn},n(Ln.value),3),l(`button`,{class:`ctrl-btn ghost`,onClick:Ke},n(we.value?`🔇 静音`:`🔊 音效`),1)]),i[5]||=s(`<div class="scale-card" data-v-58000d68><div class="sc-title" data-v-58000d68>比例尺度</div><div class="sc-row" data-v-58000d68><span data-v-58000d68>地球直径</span><b data-v-58000d68>12 742 km</b></div><div class="sc-row" data-v-58000d68><span data-v-58000d68>场景单位</span><b data-v-58000d68>1 = 1 km</b></div><div class="sc-row" data-v-58000d68><span data-v-58000d68>火箭全长</span><b data-v-58000d68>58.3 m</b></div><div class="sc-row" data-v-58000d68><span data-v-58000d68>尺度比</span><b data-v-58000d68>≈ 21.9 万倍</b></div><div class="sc-note" data-v-58000d68>地球按 1:1 真实尺寸，箭体放大以便观看</div></div>`,1),l(`div`,Ot,n(zn.value),1),V.value?(a(),d(`div`,kt,n(V.value),1)):f(``,!0)]))}},[[`__scopeId`,`data-v-58000d68`]]);export{mn as default};