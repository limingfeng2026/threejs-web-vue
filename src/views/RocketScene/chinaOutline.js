/**
 * 中国轮廓动态描边：把 china.json 的国界/岛屿环线贴到球面上，
 * 再用 shader 让一段亮光沿着环线不停往前跑。
 *
 * 坐标系与地球贴图严格一致（等距柱状 UV → 球面），所以国界线会正正好好
 * 压在贴图上的中国版图上，不会飘到海里。
 */
import * as THREE from 'three'
import chinaGeo from '../EarthScene/china.json'

const D2R = Math.PI / 180

/** 经纬度 → 球面单位向量（与 earth.js 的贴图对齐公式完全一致） */
function toVec(lng, lat, r) {
  const theta = (90 - lat) * D2R
  const phi = (lng + 180) * D2R
  const st = Math.sin(theta)
  return new THREE.Vector3(-Math.cos(phi) * st, Math.cos(theta), Math.sin(phi) * st).multiplyScalar(r)
}

const outlineVert = /* glsl */ `
  attribute float aDist;
  varying float vD;
  void main() {
    vD = aDist;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const outlineFrag = /* glsl */ `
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
`

/**
 * @param {number} radius 地球半径（世界单位），轮廓会贴着半径 +0.6% 处走，防 z-fighting
 */
export function createChinaOutline(radius) {
  const group = new THREE.Group()
  group.name = 'chinaOutline'

  const R = radius * 1.006

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uBase: { value: new THREE.Color(0x4fbfe8) }, // 底子：冷蓝，压得住贴图又不抢戏
      uHead: { value: new THREE.Color(0xbdf0ff) }, // 流光头部：冰青白
      uTime: { value: 0 },
      uSpeed: { value: 0.24 },
      uOpacity: { value: 1.0 },
    },
    vertexShader: outlineVert,
    fragmentShader: outlineFrag,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })

  const feat = chinaGeo.features && chinaGeo.features[0]
  const polys = (feat && feat.geometry && feat.geometry.coordinates) || []

  let rings = 0
  for (const poly of polys) {
    // MultiPolygon → 每个 poly 是若干 ring（外环 + 洞），洞也一起描，反正都是轮廓
    for (const ring of poly) {
      if (!ring || ring.length < 3) continue
      // 过滤碎屑：南海那些礁石、小岛环线只有几个点，
      // 在全景里只会变成一片白色噪点，既不认识也难看
      let minLng = Infinity
      let maxLng = -Infinity
      let minLat = Infinity
      let maxLat = -Infinity
      for (const [lng, lat] of ring) {
        if (lng < minLng) minLng = lng
        if (lng > maxLng) maxLng = lng
        if (lat < minLat) minLat = lat
        if (lat > maxLat) maxLat = lat
      }
      const span = Math.max(maxLng - minLng, maxLat - minLat)
      if (ring.length < 40 && span < 1.6) continue

      const pts = ring.map(([lng, lat]) => toVec(lng, lat, R))
      // 环首尾相接，补一遍收口
      pts.push(pts[0].clone())

      const n = pts.length
      const dist = new Float32Array(n)
      let total = 0
      for (let i = 1; i < n; i++) {
        total += pts[i].distanceTo(pts[i - 1])
        dist[i] = total
      }
      if (total <= 0) continue
      for (let i = 0; i < n; i++) dist[i] /= total

      const g = new THREE.BufferGeometry().setFromPoints(pts)
      g.setAttribute('aDist', new THREE.BufferAttribute(dist, 1))
      const line = new THREE.Line(g, material)
      line.name = 'chinaRing'
      line.frustumCulled = false
      group.add(line)
      rings++
    }
  }

  group.userData.ringCount = rings
  group.userData.material = material
  group.userData.tick = (t) => {
    material.uniforms.uTime.value = t
  }
  return group
}
