import * as THREE from 'three'
import { FLAME_IDS } from '../labModel'

export const FLAME_VERTEX_SHADER = `
uniform float uTime;
uniform float uH;
uniform float uR;
uniform float uScale;
attribute float aSeed;
attribute float aSpeed;
attribute float aAngle;
varying float vT;
varying float vFlicker;

void main() {
  float t = fract(uTime * aSpeed + aSeed);
  vT = t;

  float taper = pow(1.0 - t, 0.72);
  float bulge = 0.35 + 0.95 * sin(3.14159 * min(t * 1.12, 1.0));
  float r = uR * taper * bulge * (0.55 + 0.45 * fract(aSeed * 7.31));
  float wob = sin(uTime * 6.0 + aSeed * 31.0) * uR * 0.22 * (0.3 + t);

  vec3 p = vec3(
    cos(aAngle) * r + wob,
    t * uH,
    sin(aAngle) * r + wob * 0.6
  );

  vFlicker = 0.82 + 0.18 * sin(uTime * 15.0 + aSeed * 47.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uScale * (0.62 + 0.5 * (1.0 - t)) * vFlicker / max(-mv.z, 0.05);
  gl_Position = projectionMatrix * mv;
}
`

export const FLAME_FRAGMENT_SHADER = `
uniform float uIntensity;
varying float vT;
varying float vFlicker;

void main() {
  float d = length(gl_PointCoord - vec2(0.5));
  float edge = smoothstep(0.5, 0.04, d);
  float rootIn = mix(0.58, 1.0, smoothstep(0.0, 0.12, vT));
  float tipFade = 1.0 - smoothstep(0.88, 1.0, vT);
  float alpha = edge * rootIn * tipFade * vFlicker * uIntensity;

  vec3 blue = vec3(0.20, 0.40, 1.0);
  vec3 whiteOrange = vec3(1.0, 0.78, 0.46);
  vec3 orange = vec3(1.0, 0.50, 0.16);
  vec3 deepOrange = vec3(0.78, 0.16, 0.025);

  vec3 color = mix(blue, whiteOrange, smoothstep(0.05, 0.24, vT));
  color = mix(color, orange, smoothstep(0.28, 0.60, vT));
  color = mix(color, deepOrange, smoothstep(0.62, 0.96, vT));

  gl_FragColor = vec4(color, alpha);
}
`

const PARTICLE_COUNT = 170

export function createFlameSystem() {
  const flames = []

  function create(parent, x, y, z, height, radius) {
    const geometry = new THREE.BufferGeometry()
    const seed = new Float32Array(PARTICLE_COUNT)
    const speed = new Float32Array(PARTICLE_COUNT)
    const angle = new Float32Array(PARTICLE_COUNT)

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      seed[i] = Math.random()
      speed[i] = 0.6 + Math.random() * 0.5
      angle[i] = Math.random() * Math.PI * 2
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PARTICLE_COUNT * 3), 3))
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1))
    geometry.setAttribute('aAngle', new THREE.BufferAttribute(angle, 1))

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uH: { value: height },
        uR: { value: radius },
        uScale: { value: 30 * Math.max(height, 0.04) / 0.09 },
        uIntensity: { value: 0.95 },
      },
      vertexShader: FLAME_VERTEX_SHADER,
      fragmentShader: FLAME_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })

    const points = new THREE.Points(geometry, material)
    points.position.set(x, y, z)
    points.frustumCulled = false
    points.raycast = () => {}
    parent.add(points)
    flames.push({ material })
    return points
  }

  function attach(item) {
    const flameId = item.parts.find((id) => FLAME_IDS.has(id))
    const node = flameId ? item.obj.getObjectByName(flameId) : null
    if (!node?.userData.box) return

    const box = node.userData.box
    create(
      node,
      box.cx,
      box.maxY - box.h * 0.02,
      box.cz,
      box.h * 0.62,
      box.w * 0.075,
    )
  }

  function clear(object) {
    object.traverse((child) => {
      if (!child.isPoints) return
      const index = flames.findIndex((flame) => flame.material === child.material)
      if (index >= 0) flames.splice(index, 1)
      child.geometry.dispose()
      child.material.dispose()
    })
  }

  function update(time) {
    for (const flame of flames) flame.material.uniforms.uTime.value = time
  }

  function reset() {
    flames.length = 0
  }

  return { attach, clear, update, reset }
}
