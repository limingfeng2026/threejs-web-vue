import{F as e,Gt as t,Ht as n,I as r,Q as i,R as a,d as o,lt as s,m as c,p as l,t as u,u as d,vt as f,y as p}from"./_plugin-vue_export-helper-DwdOwMIf.js";import{Ar as m,U as h,Yt as g,ar as _,do as v,io as y,ir as b,kr as x,qa as S,ro as C,ta as w}from"./three.core-BF58tRDi.js";import{d as T}from"./index-OThlX9yq.js";import{r as E,t as D}from"./SceneView-N7U0CFKp.js";import{t as O}from"./SceneLoading-kClwYjMl.js";var k=class extends _{constructor(e,t={}){super(e),this.isWater=!0;let n=this,r=t.textureWidth===void 0?512:t.textureWidth,i=t.textureHeight===void 0?512:t.textureHeight,a=t.clipBias===void 0?0:t.clipBias,o=t.alpha===void 0?1:t.alpha,s=t.time===void 0?0:t.time,c=t.waterNormals===void 0?null:t.waterNormals,l=t.sunDirection===void 0?new C(.70707,.70707,0):t.sunDirection,u=new h(t.sunColor===void 0?16777215:t.sunColor),d=new h(t.waterColor===void 0?8355711:t.waterColor),f=t.eye===void 0?new C(0,0,0):t.eye,p=t.distortionScale===void 0?20:t.distortionScale,_=t.side===void 0?0:t.side,T=t.fog!==void 0&&t.fog,D=new m,O=new C,k=new C,A=new C,j=new b,M=new C(0,0,-1),N=new y,P=new C,F=new C,I=new y,L=new b,R=new x,z=new v(r,i,{type:g}),B={name:`MirrorShader`,uniforms:S.merge([E.fog,E.lights,{normalSampler:{value:null},mirrorSampler:{value:null},alpha:{value:1},time:{value:0},size:{value:1},distortionScale:{value:20},textureMatrix:{value:new b},sunColor:{value:new h(8355711)},sunDirection:{value:new C(.70707,.70707,0)},eye:{value:new C},waterColor:{value:new h(5592405)}}]),vertexShader:`
				uniform mat4 textureMatrix;
				uniform float time;

				varying vec4 mirrorCoord;
				varying vec4 worldPosition;

				#include <common>
				#include <fog_pars_vertex>
				#include <shadowmap_pars_vertex>
				#include <logdepthbuf_pars_vertex>

				void main() {
					mirrorCoord = modelMatrix * vec4( position, 1.0 );
					worldPosition = mirrorCoord.xyzw;
					mirrorCoord = textureMatrix * mirrorCoord;
					vec4 mvPosition =  modelViewMatrix * vec4( position, 1.0 );
					gl_Position = projectionMatrix * mvPosition;

				#include <beginnormal_vertex>
				#include <defaultnormal_vertex>
				#include <logdepthbuf_vertex>
				#include <fog_vertex>
				#include <shadowmap_vertex>
			}`,fragmentShader:`
				uniform sampler2D mirrorSampler;
				uniform float alpha;
				uniform float time;
				uniform float size;
				uniform float distortionScale;
				uniform sampler2D normalSampler;
				uniform vec3 sunColor;
				uniform vec3 sunDirection;
				uniform vec3 eye;
				uniform vec3 waterColor;

				varying vec4 mirrorCoord;
				varying vec4 worldPosition;

				vec4 getNoise( vec2 uv ) {
					vec2 uv0 = ( uv / 103.0 ) + vec2(time / 17.0, time / 29.0);
					vec2 uv1 = uv / 107.0-vec2( time / -19.0, time / 31.0 );
					vec2 uv2 = uv / vec2( 8907.0, 9803.0 ) + vec2( time / 101.0, time / 97.0 );
					vec2 uv3 = uv / vec2( 1091.0, 1027.0 ) - vec2( time / 109.0, time / -113.0 );
					vec4 noise = texture2D( normalSampler, uv0 ) +
						texture2D( normalSampler, uv1 ) +
						texture2D( normalSampler, uv2 ) +
						texture2D( normalSampler, uv3 );
					return noise * 0.5 - 1.0;
				}

				void sunLight( const vec3 surfaceNormal, const vec3 eyeDirection, float shiny, float spec, float diffuse, inout vec3 diffuseColor, inout vec3 specularColor ) {
					vec3 reflection = normalize( reflect( -sunDirection, surfaceNormal ) );
					float direction = max( 0.0, dot( eyeDirection, reflection ) );
					specularColor += pow( direction, shiny ) * sunColor * spec;
					diffuseColor += max( dot( sunDirection, surfaceNormal ), 0.0 ) * sunColor * diffuse;
				}

				#include <common>
				#include <packing>
				#include <bsdfs>
				#include <fog_pars_fragment>
				#include <logdepthbuf_pars_fragment>
				#include <lights_pars_begin>
				#include <shadowmap_pars_fragment>
				#include <shadowmask_pars_fragment>

				void main() {

					#include <logdepthbuf_fragment>
					vec4 noise = getNoise( worldPosition.xz * size );
					vec3 surfaceNormal = normalize( noise.xzy * vec3( 1.5, 1.0, 1.5 ) );

					vec3 diffuseLight = vec3(0.0);
					vec3 specularLight = vec3(0.0);

					vec3 worldToEye = eye-worldPosition.xyz;
					vec3 eyeDirection = normalize( worldToEye );
					sunLight( surfaceNormal, eyeDirection, 100.0, 2.0, 0.5, diffuseLight, specularLight );

					float distance = length(worldToEye);

					vec2 distortion = surfaceNormal.xz * ( 0.001 + 1.0 / distance ) * distortionScale;
					vec3 reflectionSample = vec3( texture2D( mirrorSampler, mirrorCoord.xy / mirrorCoord.w + distortion ) );

					float theta = max( dot( eyeDirection, surfaceNormal ), 0.0 );
					float rf0 = 0.02;
					float reflectance = rf0 + ( 1.0 - rf0 ) * pow( ( 1.0 - theta ), 5.0 );
					vec3 scatter = max( 0.0, dot( surfaceNormal, eyeDirection ) ) * waterColor;
					vec3 albedo = mix( ( sunColor * diffuseLight * 0.3 + scatter ) * getShadowMask(), reflectionSample + specularLight, reflectance );
					vec3 outgoingLight = albedo;
					gl_FragColor = vec4( outgoingLight, alpha );

					#include <tonemapping_fragment>
					#include <colorspace_fragment>
					#include <fog_fragment>	
				}`},V=new w({name:B.name,uniforms:S.clone(B.uniforms),vertexShader:B.vertexShader,fragmentShader:B.fragmentShader,lights:!0,side:_,fog:T});V.uniforms.mirrorSampler.value=z.texture,V.uniforms.textureMatrix.value=L,V.uniforms.alpha.value=o,V.uniforms.time.value=s,V.uniforms.normalSampler.value=c,V.uniforms.sunColor.value=u,V.uniforms.waterColor.value=d,V.uniforms.sunDirection.value=l,V.uniforms.distortionScale.value=p,V.uniforms.eye.value=f,n.material=V,n.onBeforeRender=function(e,t,r){if(k.setFromMatrixPosition(n.matrixWorld),A.setFromMatrixPosition(r.matrixWorld),j.extractRotation(n.matrixWorld),O.set(0,0,1),O.applyMatrix4(j),P.subVectors(k,A),P.dot(O)>0)return;P.reflect(O).negate(),P.add(k),j.extractRotation(r.matrixWorld),M.set(0,0,-1),M.applyMatrix4(j),M.add(A),F.subVectors(k,M),F.reflect(O).negate(),F.add(k),R.position.copy(P),R.up.set(0,1,0),R.up.applyMatrix4(j),R.up.reflect(O),R.lookAt(F),R.far=r.far,R.updateMatrixWorld(),R.projectionMatrix.copy(r.projectionMatrix),L.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),L.multiply(R.projectionMatrix),L.multiply(R.matrixWorldInverse),D.setFromNormalAndCoplanarPoint(O,k),D.applyMatrix4(R.matrixWorldInverse),N.set(D.normal.x,D.normal.y,D.normal.z,D.constant);let i=R.projectionMatrix;I.x=(Math.sign(N.x)+i.elements[8])/i.elements[0],I.y=(Math.sign(N.y)+i.elements[9])/i.elements[5],I.z=-1,I.w=(1+i.elements[10])/i.elements[14],N.multiplyScalar(2/N.dot(I)),i.elements[2]=N.x,i.elements[6]=N.y,i.elements[10]=N.z+1-a,i.elements[14]=N.w,f.setFromMatrixPosition(r.matrixWorld);let o=e.getRenderTarget(),s=e.xr.enabled,c=e.shadowMap.autoUpdate;n.visible=!1,e.xr.enabled=!1,e.shadowMap.autoUpdate=!1,e.setRenderTarget(z),e.state.buffers.depth.setMask(!0),e.autoClear===!1&&e.clear(),e.render(t,R),n.visible=!0,e.xr.enabled=s,e.shadowMap.autoUpdate=c,e.setRenderTarget(o);let l=r.viewport;l!==void 0&&e.state.viewport(l)}}},A={class:`sence-container`},j=u({__name:`ThreeScene`,setup(u){let{t:m}=T(),h=s(null),g=s(0),_=null,v=null,y=null,b=null,x=null,S=null,C=null,w=null,E=null,j=null,M=s(0),N=s(!1),P=s(!1),F=s(!1),I=s({"/3d/glb/main-d.glb":{total:0,loaded:0,show:!0},"/3d/glb/树.glb":{total:0,loaded:0,show:!0},"/3d/glb/配楼.glb":{total:0,loaded:0,show:!0},"/3d/glb/cameras.glb":{total:0,loaded:0,show:!0},"/3d/glb/water.glb":{total:0,loaded:0,show:!0},"/3d/glb/b1-d.glb":{total:0,loaded:0,pos:[11,0,-3],rot:[0,Math.PI/1.98,0],show:!1},"/3d/glb/世纪仓库-d.glb":{total:0,loaded:0,pos:[-9,0,-12],rot:[0,Math.PI/1.95,0],show:!1},"/3d/glb/edge.glb":{total:0,loaded:0,show:!0},"/3d/glb/货物.glb":{total:0,loaded:0,pos:[-9,0,-12],rot:[0,Math.PI/1.95,0],show:!1}}),L={x:0,y:45,z:0},R={environmentIntensity:.38,ambient:{color:15397375,intensity:.05},hemisphere:{skyColor:12375807,groundColor:13350298,intensity:.14},directional:{color:16764830,intensity:.5,outdoorIntensity:11.8,position:{x:100,y:85,z:0},target:{x:-9,y:0,z:-12}},indoor:{environmentIntensity:.5,ambient:{color:15397375,intensity:.14},hemisphere:{skyColor:12375807,groundColor:13350298,intensity:.36}}},z=[{name:`B1栋`,typeName:[`/3d/glb/b1-d.glb`],size:[8.2,2.4,4],rot:[0,.02,0],pos:[11.1,1.2,-3.8]},{name:`世纪物流园`,typeName:[`/3d/glb/世纪仓库-d.glb`,`/3d/glb/货物.glb`],size:[8.2,2.8,4],rot:[0,Math.PI/1.95,0],pos:[-9.2,1.4,-11.8],storageRot:[0,0,0]},{name:`闸口`,size:[4.2,1,2],rot:[0,.02,0],pos:[4.2,.5,-14.8]}];i(I.value,e=>{let t=0,n=0,r=Object.keys(e).length;for(let r in e)t+=e[r].total||0,n+=e[r].loaded||0;let i;i=t>0?n/t*100:r>0?M.value/r*100:0,g.value=Math.min(100,Math.max(0,Math.round(i)))});let B=d(()=>g.value<100||M.value!==Object.keys(I.value).length);i(B,e=>{e||(g.value=100,W(),K(),G(S),H())});let V=e=>{let t=new v.Box3,n=new v.Vector3;e.traverse(e=>{e.isMesh&&(e.receiveShadow=!0,t.setFromObject(e),t.getSize(n),e.castShadow=n.y>.35)})},H=()=>{if(!_||!_.dirLight||!S)return;S.updateMatrixWorld(!0);let e=new v.Box3,t=new v.Box3,n=new v.Vector3;if(S.traverse(r=>{r.isMesh&&(t.setFromObject(r),t.isEmpty()||(t.getSize(n),Math.max(n.x,n.y,n.z)>200||e.union(t)))}),e.isEmpty())return;let r=e.getCenter(new v.Vector3),i=e.getSize(new v.Vector3),a=v.MathUtils.clamp(Math.max(i.x,i.z)*.62+4,12,80),o=_.dirLight,s=new v.Vector3().subVectors(o.target.position,o.position).normalize(),c=o.position.distanceTo(o.target.position);o.target.position.copy(r),o.target.updateMatrixWorld(),o.position.copy(r).addScaledVector(s,-c);let l=o.shadow.camera;l.left=-a,l.right=a,l.top=a,l.bottom=-a,l.near=Math.max(c-a*2,.1),l.far=c+a*2,l.updateProjectionMatrix(),o.shadow.mapSize.set(2048,2048),o.shadow.needsUpdate=!0,_.renderer.shadowMap.needsUpdate=!0},U=async e=>{_.camera.position.set(L.x,L.y+15,L.z),_.glbModelLoader(e,t=>{let n=t.scene;if(n.name=e,I.value[e].show)S.add(n),S.updateMatrixWorld(!0),V(n);else{w.add(n),n.visible=!1,n.on(`dblclick`,(e,t,n)=>{console.log(`双击模型:`,t,n),_.setOutlineObjects(t)});let e=[];n.traverse(t=>{t.isMesh&&(t.name.indexOf(`SM_摄像头`)!==-1&&(t.material.emissiveIntensity=1,t.material.metalness=.1,t.material.roughness=.8),t.name.indexOf(`墙_2`)!==-1&&(t.material.metalness=.1,t.material.roughness=.8),t.name.indexOf(`停车`)!==-1&&(t.material.emissiveIntensity=20),t.name.indexOf(`Plane`)!==-1&&(t.material=new v.MeshBasicMaterial({color:t.material.color,map:t.material.map})),t.name.indexOf(`1号楼`)!==-1&&(t.material.metalness=.1,t.material.roughness=.8),(t.name.indexOf(`地面反射`)!==-1||t.name.indexOf(`B1_地面`)!==-1)&&e.push(t))}),_.addFloorReflections(e)}I.value[e].pos&&(n.position.set(...I.value[e].pos),n.scale.set(.05,.05,.05)),I.value[e].rot&&n.rotation.set(...I.value[e].rot),M.value++},t=>{I.value[e].total=t.total,I.value[e].loaded=t.loaded})},W=async()=>{await _.thingAnimate(_.camera.position,L,1200)},G=e=>{e.on(`dblclick`,(e,t,n)=>{console.log(`双击模型:`,t,n),_.setOutlineObjects(t)});let t=[`b1_diji004_3`,`3d66-PolyMeshObject-20022528-001`,`对象005_4`,`对象005_3`,`对象005_2`,`Line001`,`Line002`,`1号楼`,`SM_DiMian_1`,`3d66-PolyMeshObject-20022528-006`];e.traverse(e=>{if(e.isMesh&&(e.castShadow=!0,e.receiveShadow=!0),e.isLight&&(e.intensity=0),e.isMesh&&e.name===`Water_Plane`){let t=e.position.clone();t.y=-20;let n=new v.Box3().setFromObject(e),r=new v.Vector3;n.getSize(r);let i=r.x/.05,a=r.z/.05,o=new v.PlaneGeometry(i,a,64,64);o.computeVertexNormals();let s=new k(o,{textureWidth:512,textureHeight:512,waterNormals:new v.TextureLoader().load(`/3d/textures/waternormals.png`,e=>{e.wrapS=e.wrapT=v.RepeatWrapping}),sunDirection:new v.Vector3(1,1,1),sunColor:16777215,waterColor:16448,distortionScale:1,alpha:1});s.position.copy(t),s.rotateX(-Math.PI/2),e.parent.add(s),e.parent.remove(e),y=s}e.isMesh&&t.includes(e.name)&&(e.receiveShadow=!0),e.isMesh&&e.name===`3d66-PolyMeshObject-20022528-006`&&(e.position.y=2.5),e.isMesh&&e.name===`Plane_(1)`&&(e.visible=!1),e.isMesh&&e.name===`边缘`&&(b=e,e.material.alphaMap=e.material.map,e.material.alphaTest=.05),e.isMesh&&[`T2_1_2`,`T4_1_2`].includes(e.name)&&e.material.color.set(24576),e.isMesh&&[`Line001`,`Line002`,`1号楼`].includes(e.name)&&e.material.color.set(6710886)})},K=()=>{let e=new v.Group;x=new v.MeshBasicMaterial({color:4316572,transparent:!0,opacity:.15}),z.forEach(t=>{let n=new v.Mesh(new v.BoxGeometry(...t.size),x);if(n.position.set(...t.pos),n.rotation.set(...t.rot),n.userData=t,n.name=t.name,t.name){let e=_.createText({element:t.name,className:`building-name`,color:`#fff`,position:{x:t.pos[0],y:t.size[1]+2,z:t.pos[2]}});C.add(e)}if(t.subName){let e=_.createText({element:t.subName,className:`building-name-3d`,color:`rgba(255, 255, 255, 0.45)`,type:`3d`,position:{x:t.pos[0],y:t.size[1],z:t.pos[2]}});e.rotateX(-Math.PI/2),e.scale.set(.06,.06,.06),C.add(e)}e.add(n)}),e.name=`building-box`,e.on(`hover`,(e,t)=>{document.body.style.cursor=`pointer`,_.setOutlineObjects(t)},()=>{document.body.style.cursor=`default`,_.clearOutline()}),e.on(`click`,(e,t)=>{J(t)}),C.add(e)},q=e=>{_&&_.renderer&&(_.renderer.shadowMap.enabled=e,_.dirLight&&(_.dirLight.castShadow=e),_.renderer.shadowMap.needsUpdate=e)},J=async e=>{if(P.value||!e.userData.typeName)return;P.value=!0,j=e,e.userData.typeName.forEach(e=>{w.getObjectByName(e).visible=!0});let t=new v.Vector3(e.position.x,e.position.y+20,e.position.z),n=new v.Vector3(e.position.x,e.position.y+5,e.position.z),r={x:e.position.x,y:e.position.y-1,z:e.position.z};Promise.all([_.thingAnimate(_.camera.position,[t,n],800),_.thingAnimate(_.controls.target,r,800)]),C.traverse(e=>{e.isCSS2DObject&&(e.element.style.opacity=0)}),setTimeout(()=>{E.near=.001,_.switchScene({scene:w,camera:E,transition:{type:4,duration:1},onComplete:()=>{q(!1),C.traverse(e=>{e.isMesh&&(e.visible=!1)}),N.value=!0,P.value=!1,e.userData.storageRot&&e.userData.typeName.forEach(t=>{let n=w.getObjectByName(t),r=e.userData.storageRot;_.thingAnimate(n.rotation,[{x:r[0],y:r[1],z:r[2]}],500)})}})},800)},Y=async()=>{if(P.value)return;P.value=!0,q(!0),C.traverse(e=>{e.isMesh&&(e.visible=!0)}),_.camera.near=1,_.switchScene({scene:C,camera:_.camera,transition:{type:5,duration:1},onComplete:()=>{N.value=!1,P.value=!1,j.userData.typeName.forEach(e=>{w.getObjectByName(e).visible=!1}),C.traverse(e=>{e.isCSS2DObject&&(e.element.style.opacity=1)})}}),j.userData.storageRot&&j.userData.typeName.forEach(e=>{let t=w.getObjectByName(e),n=j.userData.storageRot;_.thingAnimate(t.rotation,[{x:n[0],y:Math.PI/2,z:n[2]}],500)});let e=j.userData.pos;await _.thingAnimate(_.camera.position,[new v.Vector3(e[0],e[1]+15,e[2])],800),Promise.all([_.thingAnimate(_.camera.position,new v.Vector3(0,50,1),1e3),_.thingAnimate(_.controls.target,new v.Vector3(0,0,0),1e3)])},X=()=>{w=new v.Scene,w.name=`innerScene`,E=_.camera,w.environment=_.scene.environment,w.environmentIntensity=R.indoor.environmentIntensity,_.environmentCallback=e=>{w&&(w.environment=e,w.environmentIntensity=R.indoor.environmentIntensity)};let e=new v.AmbientLight(R.indoor.ambient.color,R.indoor.ambient.intensity);w.add(e);let t=new v.HemisphereLight(R.indoor.hemisphere.skyColor,R.indoor.hemisphere.groundColor,R.indoor.hemisphere.intensity);w.add(t);let n=new v.DirectionalLight(R.directional.color,R.directional.intensity);n.position.set(R.directional.position.x,R.directional.position.y,R.directional.position.z),n.target.position.set(R.directional.target.x,R.directional.target.y,R.directional.target.z),w.add(n),w.add(n.target)},Z=()=>{if(y&&(y.material.uniforms.time.value=performance.now()*5e-4),b&&b.visible){let e=b.material;e.map.offset.x+=.01}if(_&&_.camera&&_.dirLight&&!N.value){let e=_.camera.position.y,t=_.params.dirLight.intensity,n=t,r=t*.55,i=n;if(e>=70)i=r,_.bloomPass&&(_.bloomPass.enabled=!0),x&&(x.opacity=.15),F.value=!0;else if(e>40){let t=(e-40)/30;b&&(b.visible=!0),i=v.MathUtils.lerp(n,r,t),_.bloomPass&&(_.bloomPass.enabled=!0),x&&(x.opacity=.15),F.value=!0}else b&&(b.visible=!1),_.bloomPass&&(_.bloomPass.enabled=!1),x&&(x.opacity=0),F.value=!1;_.dirLight.intensity=i}N.value&&_.bloomPass&&(_.bloomPass.enabled=!0)};return e(()=>{_=new D(h.value,{mode:``}),v=_.THREE,C=_.scene,X(),S=new v.Group,S.scale.set(.05,.05,.05),S.rotation.y=Math.PI*1.1,S.position.set(95,0,-3),C.add(S),Object.keys(I.value).forEach(e=>{U(e)}),_.animateCallback=Z,_.start()}),setTimeout(()=>{B.value&&(g.value=100,M.value=Object.keys(I.value).length)},3e4),r(()=>{_.clear(),w&&(w.traverse(e=>{e.isMesh&&(e.geometry&&e.geometry.dispose(),e.material&&(Array.isArray(e.material)?e.material.forEach(e=>e.dispose()):e.material.dispose()))}),w.clear()),E=null,S=null}),(e,r)=>(a(),c(`div`,A,[o(`div`,{ref_key:`container`,ref:h,class:`sence-canvas-wrap`},null,512),p(O,{visible:B.value,progress:g.value,brand:`THREE SCENE`,title:f(m)(`threeScene.loadingTitle`),status:f(m)(`threeScene.loadingStatus`),accent:`#39d8ff`,accent2:`#7ce8c8`},null,8,[`visible`,`progress`,`title`,`status`]),o(`div`,{class:n([{show:f(F)},`container-mask`])},null,2),f(N)&&!f(P)?(a(),c(`button`,{key:0,class:`back-btn`,onClick:Y},t(f(m)(`common.back`)),1)):l(``,!0)]))}},[[`__scopeId`,`data-v-529a332a`]]);export{j as default};