import{Et as e,G as t,Qt as n,To as r,Yr as i,Zt as a,ha as o,jr as s,pi as c}from"./index-nWU7jQeM.js";import{r as l,t as u}from"./SceneView-BmACYgHM.js";var d=class{constructor(t,i,a){this.variables=[],this.currentTextureIndex=0;let u=n,d={passThruTexture:{value:null}},f=h(_(),d),p=new l(f);this.setDataType=function(e){return u=e,this},this.addVariable=function(e,t,n){let r={name:e,initialValueTexture:n,material:this.createShaderMaterial(t),dependencies:null,renderTargets:[],wrapS:null,wrapT:null,minFilter:s,magFilter:s};return this.variables.push(r),r},this.setVariableDependencies=function(e,t){e.dependencies=t},this.init=function(){if(a.capabilities.maxVertexTextures===0)return`No support for vertex shader textures.`;for(let e=0;e<this.variables.length;e++){let n=this.variables[e];n.renderTargets[0]=this.createRenderTarget(t,i,n.wrapS,n.wrapT,n.minFilter,n.magFilter),n.renderTargets[1]=this.createRenderTarget(t,i,n.wrapS,n.wrapT,n.minFilter,n.magFilter),this.renderTexture(n.initialValueTexture,n.renderTargets[0]),this.renderTexture(n.initialValueTexture,n.renderTargets[1]);let r=n.material,a=r.uniforms;if(n.dependencies!==null)for(let e=0;e<n.dependencies.length;e++){let t=n.dependencies[e];if(t.name!==n.name){let e=!1;for(let n=0;n<this.variables.length;n++)if(t.name===this.variables[n].name){e=!0;break}if(!e)return`Variable dependency not found. Variable=`+n.name+`, dependency=`+t.name}a[t.name]={value:null},r.fragmentShader=`
uniform sampler2D `+t.name+`;
`+r.fragmentShader}}return this.currentTextureIndex=0,null},this.compute=function(){let e=this.currentTextureIndex,t=+(this.currentTextureIndex===0);for(let n=0,r=this.variables.length;n<r;n++){let r=this.variables[n];if(r.dependencies!==null){let t=r.material.uniforms;for(let n=0,i=r.dependencies.length;n<i;n++){let i=r.dependencies[n];t[i.name].value=i.renderTargets[e].texture}}this.doRenderTarget(r.material,r.renderTargets[t])}this.currentTextureIndex=t},this.getCurrentRenderTarget=function(e){return e.renderTargets[this.currentTextureIndex]},this.getAlternateRenderTarget=function(e){return e.renderTargets[+(this.currentTextureIndex===0)]},this.dispose=function(){p.dispose();let e=this.variables;for(let t=0;t<e.length;t++){let n=e[t];n.initialValueTexture&&n.initialValueTexture.dispose();let r=n.renderTargets;for(let e=0;e<r.length;e++)r[e].dispose();n.material.dispose()}};function m(e){e.defines.resolution=`vec2( `+t.toFixed(1)+`, `+i.toFixed(1)+` )`}this.addResolutionDefine=m;function h(e,t){t||={};let n=new o({name:`GPUComputationShader`,uniforms:t,vertexShader:g(),fragmentShader:e});return m(n),n}this.createShaderMaterial=h,this.createRenderTarget=function(e,n,a,o,s,l){return e||=t,n||=i,a||=1001,o||=1001,s||=1003,l||=1003,new r(e,n,{wrapS:a,wrapT:o,minFilter:s,magFilter:l,format:c,type:u,depthBuffer:!1})},this.createTexture=function(){let r=new Float32Array(t*i*4),a=new e(r,t,i,c,n);return a.needsUpdate=!0,a},this.renderTexture=function(e,t){d.passThruTexture.value=e,this.doRenderTarget(f,t),d.passThruTexture.value=null},this.doRenderTarget=function(e,t){let n=a.getRenderTarget(),r=a.xr.enabled,i=a.shadowMap.autoUpdate;a.xr.enabled=!1,a.shadowMap.autoUpdate=!1,p.material=e,a.setRenderTarget(t),p.render(a),p.material=f,a.xr.enabled=r,a.shadowMap.autoUpdate=i,a.setRenderTarget(n)};function g(){return`void main()	{

	gl_Position = vec4( position, 1.0 );

}
`}function _(){return`uniform sampler2D passThruTexture;

void main() {

	vec2 uv = gl_FragCoord.xy / resolution.xy;

	gl_FragColor = texture2D( passThruTexture, uv );

}
`}}},f=64,p=4096,m=13,h=.9,g=2.8,_=1,v=`
  uniform float uDelta;
  uniform float uPerception;
  uniform float uSeparation;
  uniform float uAlignment;
  uniform float uCohesion;
  uniform float uBound;
  uniform float uSepRadius;
  uniform float uMaxSpeed;
  uniform float uMinSpeed;

  const int GRID = ${f};

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec3 pos = texture2D(texturePosition, uv).xyz;
    vec3 vel = texture2D(textureVelocity, uv).xyz;

    vec3 sep = vec3(0.0);
    vec3 ali = vec3(0.0);
    vec3 coh = vec3(0.0);
    int n = 0;

    for (int y = 0; y < GRID; y++) {
      for (int x = 0; x < GRID; x++) {
        vec2 nuv = (vec2(float(x), float(y)) + 0.5) / resolution.xy;
        vec3 npos = texture2D(texturePosition, nuv).xyz;
        vec3 dp = npos - pos;
        float d2 = dot(dp, dp);
        if (d2 > 0.00001 && d2 < uPerception * uPerception) {
          ali += texture2D(textureVelocity, nuv).xyz;
          coh += npos;
          n++;
          if (d2 < uSepRadius * uSepRadius) sep -= dp / d2;
        }
      }
    }

    if (n > 0) {
      ali = ali / float(n) - vel;
      coh = coh / float(n) - pos;
      vel += ali * uAlignment * uDelta;
      vel += coh * uCohesion * uDelta * 0.9;
      vel += sep * uSeparation * uDelta * 6.0;
    }

    float dist = length(pos);
    if (dist > uBound) vel -= (pos / dist) * (dist - uBound) * 6.0 * uDelta;

    float sp = length(vel);
    if (sp > 0.0001) vel *= clamp(sp, uMinSpeed, uMaxSpeed) / sp;

    gl_FragColor = vec4(vel, 1.0);
  }
`,y=`
  uniform float uDelta;
  uniform float uMinDist;

  const int GRID = ${f};

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec3 pos = texture2D(texturePosition, uv).xyz;
    vec3 vel = texture2D(textureVelocity, uv).xyz;
    vec3 next = pos + vel * uDelta;
    ivec2 me = ivec2(gl_FragCoord.xy);
    vec3 push = vec3(0.0);

    for (int y = 0; y < GRID; y++) {
      for (int x = 0; x < GRID; x++) {
        if (x == me.x && y == me.y) continue;
        vec2 nuv = (vec2(float(x), float(y)) + 0.5) / resolution.xy;
        vec3 dp = next - texture2D(texturePosition, nuv).xyz;
        float d = length(dp);
        if (d < uMinDist && d > 0.0001) push += (dp / d) * (uMinDist - d) * 0.5;
      }
    }

    gl_FragColor = vec4(next + push, 1.0);
  }
`,b=`
  uniform sampler2D texturePosition;
  uniform sampler2D textureVelocity;
  uniform float uSize;
  attribute vec2 reference;
  varying float vSpeed;

  void main() {
    vec4 pos = texture2D(texturePosition, reference);
    vec3 vel = texture2D(textureVelocity, reference).xyz;
    vSpeed = length(vel);
    vec4 mv = modelViewMatrix * vec4(pos.xyz, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (320.0 / max(-mv.z, 0.001));
  }
`,x=`
  varying float vSpeed;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.05, d);
    vec3 col = mix(vec3(0.22, 0.62, 1.0), vec3(0.78, 1.0, 1.0), clamp(vSpeed / 2.8, 0.0, 1.0));
    gl_FragColor = vec4(col, a * 0.85);
  }
`;async function S({container:e,options:n,params:r,onFps:s}){let c=new u(e,{...n,renderer:{type:`webgl`}});c.camera.position.set(0,8,36),c.controls?.update(),c.start();let l=null,S=null,C=null,w=null,T=0,E=0;return await c.whenReady(),(()=>{l=new d(f,f,c.renderer);let e=l.createTexture(),n=l.createTexture(),s=e.image.data,u=n.image.data;for(let e=0;e<p;e++){let t=m*.6*Math.cbrt(Math.random()),n=Math.random()*Math.PI*2,r=Math.acos(2*Math.random()-1);s[e*4]=t*Math.sin(r)*Math.cos(n),s[e*4+1]=t*Math.cos(r),s[e*4+2]=t*Math.sin(r)*Math.sin(n),s[e*4+3]=1,u[e*4]=Math.random()-.5,u[e*4+1]=Math.random()-.5,u[e*4+2]=Math.random()-.5,u[e*4+3]=1}S=l.addVariable(`texturePosition`,y,e),C=l.addVariable(`textureVelocity`,v,n),l.setVariableDependencies(S,[S,C]),l.setVariableDependencies(C,[S,C]);let T=C.material.uniforms;if(T.uDelta={value:0},T.uPerception={value:r.perception},T.uSeparation={value:r.separation},T.uAlignment={value:r.alignment},T.uCohesion={value:r.cohesion},T.uBound={value:m},T.uSepRadius={value:h},T.uMaxSpeed={value:g},T.uMinSpeed={value:_},S.material.uniforms.uDelta={value:0},S.material.uniforms.uMinDist={value:.17},l.init())return;let E=new t,D=[],O=[];for(let e=0;e<p;e++)D.push(e%f/f+.5/f,Math.floor(e/f)/f+.5/f),O.push(0,0,0);E.setAttribute(`position`,new a(O,3)),E.setAttribute(`reference`,new a(D,2)),w=new i(E,new o({uniforms:{texturePosition:{value:null},textureVelocity:{value:null},uSize:{value:.62}},vertexShader:b,fragmentShader:x,transparent:!0,depthWrite:!1,blending:2})),w.frustumCulled=!1,c.scene.add(w)})(),c.animateCallback=e=>{if(!l||!w)return;let t=Math.min(e||.016,.05),n=C.material.uniforms;n.uDelta.value=t,n.uPerception.value=r.perception,n.uSeparation.value=r.separation,n.uAlignment.value=r.alignment,n.uCohesion.value=r.cohesion,S.material.uniforms.uDelta.value=t,l.compute(),w.material.uniforms.texturePosition.value=l.getCurrentRenderTarget(S).texture,w.material.uniforms.textureVelocity.value=l.getCurrentRenderTarget(C).texture,E++,T+=t,T>.5&&(s?.(Math.round(E/T)),E=0,T=0)},{count:p,backend:`WebGL2 · GPGPU`,setSpeed(e){C&&(C.material.uniforms.uMinSpeed.value=_*e,C.material.uniforms.uMaxSpeed.value=g*e)},setSize(e){w&&(w.material.uniforms.uSize.value=e*7.4),S&&(S.material.uniforms.uMinDist.value=e*2)},dispose(){w&&=(c.scene?.remove(w),w.geometry.dispose(),w.material.dispose(),null),l?.dispose?.(),l=null,c.dispose?.()}}}export{S as createBoidsGL};