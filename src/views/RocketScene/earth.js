/**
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
`

/** 大气辉光：沿用 EarthScene 的 earthGlow 那一套（BackSide 球壳 + Fresnel 幂函数），
 *  intensity = pow(clamp(c - N·V, 0, 1), p) * uIntensity，只在球壳"远侧那半边"发光，
 *  被地球本体挡住，于是露出一圈从球缘往外淡出的冷蓝。
 *  和 EarthScene 的差别只在参数：壳收窄到 1.14 倍半径（EarthScene 是 1.48）、p 调大、
 *  颜色更饱和 —— 要的是参考实拍那种"贴着球缘的一条亮蓝，往外迅速沉进黑"。
 */
const glowVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  void main() {
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const glowFrag = /* glsl */ `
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
`

/** 云层：clouds.jpg 是灰白位图（白=云厚、黑=晴空，没有 alpha 通道），
 *  所以用亮度当透明度，再用 smoothstep 压掉薄雾，只留下块状云系；
 *  受光面亮、晨昏线外压暗，跟地球本体共用同一个太阳方向。 */
const cloudVert = /* glsl */ `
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
`

const cloudFrag = /* glsl */ `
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
  map.anisotropy = 16
  // 保留 mipmap（关掉会在整球全景时出现随机黑块走样），靠三线性 + 16x 各向异性把清晰度捞回来
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.magFilter = THREE.LinearFilter
  map.generateMipmaps = true

  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 160, 120),
    new THREE.ShaderMaterial({
      uniforms: { uSun: { value: SUN_DIR.clone() }, uMap: { value: map } },
      vertexShader: earthVert,
      fragmentShader: earthFrag,
      // 球面往深度缓冲里让一步：云壳、经纬网、国界线、发射场球冠这些"贴在球面上"的层，
      // 间距只有几十公里甚至 0.02，相机一退远就小于深度精度，会被本体抢像素（叠面闪烁）。
      // 给本体加 1 个深度单位的偏移，任何距离下这些层都稳定地画在球面前面。
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    }),
  )
  earth.name = 'earthBody'

  // 让贴图上的酒泉（100.2954E, 40.9606N）正好落在球顶 = 场景原点，
  // 这样发射场就真的站在它自己的经纬度上（赤道仍然保持水平，不歪球）。
  // 做法：先把经度转到位（绕 Y），再把纬度抬到正上方（绕 X）。
  // 注意绕 X 要转的就是 theta（该点与球顶的夹角 = 余纬），
  // 之前写成 -(π/2 - theta) 只转了 40.96°，酒泉就被甩到外蒙古以北去了。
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
  const qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -theta)
  g.quaternion.copy(qx).multiply(qy)
  g.add(earth)

  // 大气云层：贴 public/3d/earth/clouds.jpg，壳挂在球外 1.008 倍半径（约 50 km 高度），
  // 比地表贴图明显高一层，既不会抢深度，也不会把大陆糊住（云只按亮度盖一层薄纱）
  const cloudMap = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}3d/earth/clouds.jpg`)
  cloudMap.colorSpace = THREE.SRGBColorSpace
  cloudMap.anisotropy = 16
  cloudMap.minFilter = THREE.LinearMipmapLinearFilter
  cloudMap.magFilter = THREE.LinearFilter
  cloudMap.generateMipmaps = true
  const clouds = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.008, 128, 96),
    new THREE.ShaderMaterial({
      uniforms: {
        uCloud: { value: cloudMap },
        uSun: { value: SUN_DIR.clone() },
        uOpacity: { value: 0.62 },
        uFresPow: { value: 2.7 },
      },
      vertexShader: cloudVert,
      fragmentShader: cloudFrag,
      transparent: true,
      depthWrite: false,
    }),
  )
  clouds.name = 'earthClouds'
  clouds.renderOrder = 2
  g.add(clouds)

  // 大气层：真实厚度 100 km 的球壳，负责紧贴球缘那一圈锐利的蓝白光
  const atmo = new THREE.Mesh(
    new THREE.SphereGeometry(radius + atmoAlt/2, 128, 96),
    new THREE.ShaderMaterial({
      uniforms: {
        uSun: { value: SUN_DIR.clone() },
        uPow: { value: 6.1 },
        uStrength: { value: 2.30 },
        uTint: { value: new THREE.Color(0.14, 0.42, 0.98) },
      },
      vertexShader: atmoVert,
      fragmentShader: atmoFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  atmo.name = 'earthAtmosphere'
  g.add(atmo)

  // 大气辉光：EarthScene earthGlow 的同一套壳与公式，参数按"贴边亮蓝带"重新配。
  // BackSide 只画远侧那半边，被球体挡住，露出来的就是球缘外侧那一圈；
  // 壳收窄到 1.14 倍半径（EarthScene 是 1.48），p 从 2.4 提到 3.2，
  // 于是亮度从球缘迅速衰减到黑，不再是一大团雾
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.08, 128, 96),
    new THREE.ShaderMaterial({
      uniforms: {
        glowColor: { value: new THREE.Color(0.14, 0.42, 0.98) },
        c: { value: 0.5 },
        p: { value: 8 },
        uIntensity: { value: 2.4 },
        uOpacity: { value: 1 },
      },
      vertexShader: glowVertexShader,
      fragmentShader: glowFrag,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  halo.name = 'earthHalo'
  halo.renderOrder = 5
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
