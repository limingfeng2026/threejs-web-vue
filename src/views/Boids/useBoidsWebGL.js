/**
 * Boid 集群 —— WebGL2 兜底实现（GPUComputationRenderer 双纹理 ping-pong）
 * 不支持 WebGPU 的浏览器走这条路径，粒子渲染用 Points 点精灵。
 */
import * as THREE from 'three'
import { GPUComputationRenderer } from 'three/examples/jsm/misc/GPUComputationRenderer.js'
import SceneView from '@/components/SceneView/index.js'

// 粒子数 = GRID²
const GRID = 64
const COUNT = GRID * GRID
const BOUND = 13
const SEP_RADIUS = 0.9
const MAX_SPEED = 2.8
const MIN_SPEED = 1.0

// 速度着色器：一个片元 = 一个粒子，直接遍历全部邻居
const VELOCITY_SHADER = /* glsl */ `
  uniform float uDelta;
  uniform float uPerception;
  uniform float uSeparation;
  uniform float uAlignment;
  uniform float uCohesion;
  uniform float uBound;
  uniform float uSepRadius;
  uniform float uMaxSpeed;
  uniform float uMinSpeed;

  const int GRID = ${GRID};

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
`

// 位置着色器：积分 + 重叠消除（球与球不允许互相穿插）
const POSITION_SHADER = /* glsl */ `
  uniform float uDelta;
  uniform float uMinDist;

  const int GRID = ${GRID};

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
`

const POINT_VERT = /* glsl */ `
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
`

const POINT_FRAG = /* glsl */ `
  varying float vSpeed;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.05, d);
    vec3 col = mix(vec3(0.22, 0.62, 1.0), vec3(0.78, 1.0, 1.0), clamp(vSpeed / 2.8, 0.0, 1.0));
    gl_FragColor = vec4(col, a * 0.85);
  }
`

/**
 * 装配 WebGL 版 Boid 场景
 * @param {{ container: HTMLElement, options: object, params: object, onFps: Function }} ctx
 */
export async function createBoidsGL({ container, options, params, onFps }) {
  const sceneView = new SceneView(container, { ...options, renderer: { type: 'webgl' } })
  sceneView.camera.position.set(0, 8, 36)
  sceneView.controls?.update()
  sceneView.start()

  let gpu = null
  let posVar = null
  let velVar = null
  let points = null
  let fpsTimer = 0
  let fpsFrames = 0

  const initBoids = () => {
    gpu = new GPUComputationRenderer(GRID, GRID, sceneView.renderer)

    const posTex = gpu.createTexture()
    const velTex = gpu.createTexture()
    const pdata = posTex.image.data
    const vdata = velTex.image.data
    for (let i = 0; i < COUNT; i++) {
      const r = BOUND * 0.6 * Math.cbrt(Math.random())
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      pdata[i * 4] = r * Math.sin(phi) * Math.cos(theta)
      pdata[i * 4 + 1] = r * Math.cos(phi)
      pdata[i * 4 + 2] = r * Math.sin(phi) * Math.sin(theta)
      pdata[i * 4 + 3] = 1
      vdata[i * 4] = Math.random() - 0.5
      vdata[i * 4 + 1] = Math.random() - 0.5
      vdata[i * 4 + 2] = Math.random() - 0.5
      vdata[i * 4 + 3] = 1
    }

    posVar = gpu.addVariable('texturePosition', POSITION_SHADER, posTex)
    velVar = gpu.addVariable('textureVelocity', VELOCITY_SHADER, velTex)
    gpu.setVariableDependencies(posVar, [posVar, velVar])
    gpu.setVariableDependencies(velVar, [posVar, velVar])

    const vu = velVar.material.uniforms
    vu.uDelta = { value: 0 }
    vu.uPerception = { value: params.perception }
    vu.uSeparation = { value: params.separation }
    vu.uAlignment = { value: params.alignment }
    vu.uCohesion = { value: params.cohesion }
    vu.uBound = { value: BOUND }
    vu.uSepRadius = { value: SEP_RADIUS }
    vu.uMaxSpeed = { value: MAX_SPEED }
    vu.uMinSpeed = { value: MIN_SPEED }
    posVar.material.uniforms.uDelta = { value: 0 }
    posVar.material.uniforms.uMinDist = { value: 0.17 }

    if (gpu.init()) return

    const geo = new THREE.BufferGeometry()
    const refs = []
    const dummy = []
    for (let i = 0; i < COUNT; i++) {
      refs.push((i % GRID) / GRID + 0.5 / GRID, Math.floor(i / GRID) / GRID + 0.5 / GRID)
      dummy.push(0, 0, 0)
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(dummy, 3))
    geo.setAttribute('reference', new THREE.Float32BufferAttribute(refs, 2))

    points = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms: {
          texturePosition: { value: null },
          textureVelocity: { value: null },
          uSize: { value: 0.62 },
        },
        vertexShader: POINT_VERT,
        fragmentShader: POINT_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    )
    points.frustumCulled = false
    sceneView.scene.add(points)
  }

  await sceneView.whenReady()
  initBoids()

  sceneView.animateCallback = (delta) => {
    if (!gpu || !points) return
    const dt = Math.min(delta || 0.016, 0.05)

    const vu = velVar.material.uniforms
    vu.uDelta.value = dt
    vu.uPerception.value = params.perception
    vu.uSeparation.value = params.separation
    vu.uAlignment.value = params.alignment
    vu.uCohesion.value = params.cohesion
    posVar.material.uniforms.uDelta.value = dt

    gpu.compute()
    points.material.uniforms.texturePosition.value = gpu.getCurrentRenderTarget(posVar).texture
    points.material.uniforms.textureVelocity.value = gpu.getCurrentRenderTarget(velVar).texture

    fpsFrames++
    fpsTimer += dt
    if (fpsTimer > 0.5) {
      onFps?.(Math.round(fpsFrames / fpsTimer))
      fpsFrames = 0
      fpsTimer = 0
    }
  }

  return {
    count: COUNT,
    backend: 'WebGL2 · GPGPU',
    setSpeed(mult) {
      if (!velVar) return
      velVar.material.uniforms.uMinSpeed.value = MIN_SPEED * mult
      velVar.material.uniforms.uMaxSpeed.value = MAX_SPEED * mult
    },
    setSize(v) {
      if (points) points.material.uniforms.uSize.value = v * 7.4
      if (posVar) posVar.material.uniforms.uMinDist.value = v * 2
    },
    dispose() {
      if (points) {
        sceneView.scene?.remove(points)
        points.geometry.dispose()
        points.material.dispose()
        points = null
      }
      gpu?.dispose?.()
      gpu = null
      sceneView.dispose?.()
    },
  }
}
