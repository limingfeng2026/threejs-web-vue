/**
 * 地球：一颗真正的球体（球心在发射场正下方），程序化生成海陆 / 极冠 / 云层，
 * 外加一层菲涅尔大气光晕。发射场只是这颗球北极附近的一小块地表。
 *
 * 目的：火箭一路往上爬时，地面会自然退成一颗带弧度的球，而不是一块平板。
 */
import * as THREE from 'three'

const SUN_DIR = new THREE.Vector3(15, 14, 13).normalize()

const earthVert = /* glsl */ `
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
`

const earthFrag = /* glsl */ `
  precision highp float;

  varying vec3 vPos;
  varying vec3 vNrm;
  varying vec3 vEye;
  varying vec2 vUv;

  uniform vec3 uSun;
  uniform sampler2D uMap;

  void main() {
    // 真·卫星贴图（public/3d/earth/earth-day.jpg，等距柱状投影），sRGB 先线性化
    vec3 base = texture2D(uMap, vUv).rgb;
    base = pow(base, vec3(2.2));

    // 半兰伯特 + 一点环境光：夜面保留大陆轮廓的暗蓝，不要一大片死黑
    float ndl = dot(normalize(vNrm), uSun);
    float lit = 0.22 + 0.78 * clamp(ndl * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = base * (0.28 + 1.05 * lit);

    // 大气边缘：贴着球缘一圈冷蓝，别做成一圈发光描边
    float rim = pow(1.0 - clamp(dot(normalize(vNrm), normalize(vEye)), 0.0, 1.0), 3.0);
    col += vec3(0.20, 0.46, 0.88) * rim * 0.70 * lit;

    gl_FragColor = vec4(col, 1.0);
  }
`

const atmoVert = /* glsl */ `
  varying vec3 vNrm;
  varying vec3 vEye;
  void main() {
    vNrm = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vEye = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const atmoFrag = /* glsl */ `
  precision highp float;
  varying vec3 vNrm;
  varying vec3 vEye;
  uniform vec3 uSun;

  void main() {
    float rim = pow(1.0 - abs(dot(normalize(vNrm), normalize(vEye))), 4.2);
    float ndl = max(dot(normalize(vNrm), uSun), 0.0);
    vec3 c = vec3(0.26, 0.56, 1.0);
    gl_FragColor = vec4(c, rim * 0.30 * (0.18 + 0.82 * ndl));
  }
`

/** 地球本体（含大气晕），返回的 group 已经把球心放到 y = -radius。
 * 1:1 尺度：radius 用真实千米（6371），大气壳按真实厚度（约 100 km）叠在外面。
 */
export function createEarth(radius = 6371, atmoAlt = 100) {
  const g = new THREE.Group()
  g.name = 'earth'

  // 卫星日景贴图：public 里放，路径按 BASE_URL 拼，部署到子目录也不会 404
  const texUrl = `${import.meta.env.BASE_URL}3d/earth/earth-day.jpg`
  const map = new THREE.TextureLoader().load(texUrl)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8

  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 160, 120),
    new THREE.ShaderMaterial({
      uniforms: { uSun: { value: SUN_DIR.clone() }, uMap: { value: map } },
      vertexShader: earthVert,
      fragmentShader: earthFrag,
    }),
  )
  earth.name = 'earthBody'

  // 让贴图上的酒泉（100.2954E, 40.9606N）正好落在球顶 = 场景原点，
  // 这样发射场就真的站在它自己的经纬度上（赤道仍然保持水平，不歪球）。
  // 做法：先把经度转到位（绕 Y），再把纬度抬到正上方（绕 X）
  const LAT = 40.9606
  const LNG = 100.2954
  const theta = ((90 - LAT) * Math.PI) / 180
  const phi = ((LNG + 180) / 360) * Math.PI * 2
  const p0 = new THREE.Vector3(
    -Math.cos(phi) * Math.sin(theta),
    Math.cos(theta),
    Math.sin(phi) * Math.sin(theta),
  )
  const beta = Math.atan2(p0.z, p0.x)
  const alpha = beta - Math.PI / 2
  const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), alpha)
  const qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -(Math.PI / 2 - theta))
  g.quaternion.copy(qx).multiply(qy)
  g.add(earth)

  // 大气层：真实厚度 100 km 的球壳
  const atmo = new THREE.Mesh(
    new THREE.SphereGeometry(radius + atmoAlt, 128, 96),
    new THREE.ShaderMaterial({
      uniforms: { uSun: { value: SUN_DIR.clone() } },
      vertexShader: atmoVert,
      fragmentShader: atmoFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  atmo.name = 'earthAtmosphere'
  g.add(atmo)

  // 更外面一层很淡的散射辉光，让球缘在太空里还能看到一圈蓝边
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(radius + atmoAlt * 2.2, 96, 72),
    new THREE.ShaderMaterial({
      uniforms: { uSun: { value: SUN_DIR.clone() } },
      vertexShader: atmoVert,
      fragmentShader: atmoFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  halo.name = 'earthHalo'
  g.add(halo)

  g.position.set(0, -radius, 0)
  return g
}

/** 发射场所在的局部地表：和地球同球心的球冠，保证贴地不悬空 */
export function createLocalGround(radius = 420, capAngle = 0.05) {
  const geo = new THREE.SphereGeometry(radius + 0.02, 72, 22, 0, Math.PI * 2, 0, capAngle)
  const m = new THREE.MeshStandardMaterial({ color: 0x303239, roughness: 0.95, metalness: 0 })
  const mesh = new THREE.Mesh(geo, m)
  mesh.name = 'localGround'
  mesh.position.y = -radius
  mesh.receiveShadow = true
  return mesh
}
