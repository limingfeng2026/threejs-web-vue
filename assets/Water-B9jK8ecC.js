import{c as e}from"./SceneView-BmACYgHM.js";import{To as t,Ur as n,Wr as r,_o as i,ha as a,ln as o,rt as s,so as c,vo as l,vr as u,yr as d}from"./index-nWU7jQeM.js";var f=class extends d{constructor(d,f={}){super(d),this.isWater=!0;let p=this,m=f.textureWidth===void 0?512:f.textureWidth,h=f.textureHeight===void 0?512:f.textureHeight,g=f.clipBias===void 0?0:f.clipBias,_=f.alpha===void 0?1:f.alpha,v=f.time===void 0?0:f.time,y=f.waterNormals===void 0?null:f.waterNormals,b=f.sunDirection===void 0?new i(.70707,.70707,0):f.sunDirection,x=new s(f.sunColor===void 0?16777215:f.sunColor),S=new s(f.waterColor===void 0?8355711:f.waterColor),C=f.eye===void 0?new i(0,0,0):f.eye,w=f.distortionScale===void 0?20:f.distortionScale,T=f.side===void 0?0:f.side,E=f.fog!==void 0&&f.fog,D=new r,O=new i,k=new i,A=new i,j=new u,M=new i(0,0,-1),N=new l,P=new i,F=new i,I=new l,L=new u,R=new n,z=new t(m,h,{type:o}),B={name:`MirrorShader`,uniforms:c.merge([e.fog,e.lights,{normalSampler:{value:null},mirrorSampler:{value:null},alpha:{value:1},time:{value:0},size:{value:1},distortionScale:{value:20},textureMatrix:{value:new u},sunColor:{value:new s(8355711)},sunDirection:{value:new i(.70707,.70707,0)},eye:{value:new i},waterColor:{value:new s(5592405)}}]),vertexShader:`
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
				}`},V=new a({name:B.name,uniforms:c.clone(B.uniforms),vertexShader:B.vertexShader,fragmentShader:B.fragmentShader,lights:!0,side:T,fog:E});V.uniforms.mirrorSampler.value=z.texture,V.uniforms.textureMatrix.value=L,V.uniforms.alpha.value=_,V.uniforms.time.value=v,V.uniforms.normalSampler.value=y,V.uniforms.sunColor.value=x,V.uniforms.waterColor.value=S,V.uniforms.sunDirection.value=b,V.uniforms.distortionScale.value=w,V.uniforms.eye.value=C,p.material=V,p.onBeforeRender=function(e,t,n){if(k.setFromMatrixPosition(p.matrixWorld),A.setFromMatrixPosition(n.matrixWorld),j.extractRotation(p.matrixWorld),O.set(0,0,1),O.applyMatrix4(j),P.subVectors(k,A),P.dot(O)>0)return;P.reflect(O).negate(),P.add(k),j.extractRotation(n.matrixWorld),M.set(0,0,-1),M.applyMatrix4(j),M.add(A),F.subVectors(k,M),F.reflect(O).negate(),F.add(k),R.position.copy(P),R.up.set(0,1,0),R.up.applyMatrix4(j),R.up.reflect(O),R.lookAt(F),R.far=n.far,R.updateMatrixWorld(),R.projectionMatrix.copy(n.projectionMatrix),L.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),L.multiply(R.projectionMatrix),L.multiply(R.matrixWorldInverse),D.setFromNormalAndCoplanarPoint(O,k),D.applyMatrix4(R.matrixWorldInverse),N.set(D.normal.x,D.normal.y,D.normal.z,D.constant);let r=R.projectionMatrix;I.x=(Math.sign(N.x)+r.elements[8])/r.elements[0],I.y=(Math.sign(N.y)+r.elements[9])/r.elements[5],I.z=-1,I.w=(1+r.elements[10])/r.elements[14],N.multiplyScalar(2/N.dot(I)),r.elements[2]=N.x,r.elements[6]=N.y,r.elements[10]=N.z+1-g,r.elements[14]=N.w,C.setFromMatrixPosition(n.matrixWorld);let i=e.getRenderTarget(),a=e.xr.enabled,o=e.shadowMap.autoUpdate;p.visible=!1,e.xr.enabled=!1,e.shadowMap.autoUpdate=!1,e.setRenderTarget(z),e.state.buffers.depth.setMask(!0),e.autoClear===!1&&e.clear(),e.render(t,R),p.visible=!0,e.xr.enabled=a,e.shadowMap.autoUpdate=o,e.setRenderTarget(i);let s=n.viewport;s!==void 0&&e.state.viewport(s)}}};export{f as t};