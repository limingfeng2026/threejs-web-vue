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

/** 球缘亮带：FrontSide 球壳 + 视线夹角 Fresnel。
 *  N·V 在球轮廓处趋近 0、球心方向趋近 1，所以 pow(1 - N·V, uPow) 天然是一条"咬住边缘"的亮带，
 *  uPow 越大带子越窄。这层只负责发光，不透明贴图该多清楚还是多清楚。
 */
const rimFrag = /* glsl */ `
  precision highp float;
  varying vec3 vNrm;
  varying vec3 vEye;
  uniform vec3 uTint;
  uniform float uPow;
  uniform float uStrength;
  uniform float uOpacity;

  void main() {
    float ndv = clamp(dot(normalize(vNrm), normalize(vEye)), 0.0, 1.0);
    float rim = pow(1.0 - ndv, uPow);
    // 颜色只给色相，亮度全交给 alpha：要是把 rim 也乘进颜色，等于 rim²，
    // 亮带会被压成一条细缝、还发灰 —— 参考实拍那条饱和的亮蓝边就出不来
    gl_FragColor = vec4(uTint * uStrength, rim * uOpacity);
  }
`
const rimVert = atmoVert

/** 云层：clouds.jpg 是灰白位图（白=云厚、黑=晴空，没有 alpha 通道），
 *  所以用亮度当透明度，再用 smoothstep 压掉薄雾，只留下块状云系；
 *  受光面亮、晨昏线外压暗，跟地球本体共用同一个太阳方向。 */
const cloudVert = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNrm;
  void main() {
    vUv = uv;
    vNrm = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }
`

const cloudFrag = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  varying vec3 vNrm;
  uniform sampler2D uCloud;
  uniform vec3 uSun;
  uniform float uOpacity;

  void main() {
    vec3 c = texture2D(uCloud, vUv).rgb;
    float dens = max(c.r, max(c.g, c.b));
    // 0.30 以下当晴空、0.92 以上当厚云：中间给一段柔坡，云的边缘才不硬
    float a = smoothstep(0.30, 0.92, dens);
    float lit = clamp(dot(normalize(vNrm), uSun) * 0.85 + 0.32, 0.0, 1.0);
    vec3 col = vec3(0.97, 0.985, 1.0) * (0.30 + 0.70 * lit);
    gl_FragColor = vec4(col, a * uOpacity * (0.45 + 0.55 * lit));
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
    new THREE.SphereGeometry(radius + atmoAlt, 128, 96),
    new THREE.ShaderMaterial({
      uniforms: {
        uSun: { value: SUN_DIR.clone() },
        uPow: { value: 3.1 },
        uStrength: { value: 1.30 },
        uTint: { value: new THREE.Color(0.40, 0.80, 1.0) },
      },
      vertexShader: atmoVert,
      fragmentShader: atmoFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  atmo.name = 'earthAtmosphere'
  // g.add(atmo)

  // 大气辉光：照参考实拍（NASA 蓝边地球）做成"贴着球缘的一条亮蓝带 + 外侧薄雾"。
  // 用 FrontSide 壳，fragment 里按 pow(1 - N·V) 出边：壳上越靠近球轮廓 N·V 越小，
  // 所以亮带死死咬住球缘、往外柔柔淡出，内侧只罩一层极淡的蓝（不会把贴图糊死）
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.045, 128, 96),
    new THREE.ShaderMaterial({
      uniforms: {
        uTint: { value: new THREE.Color(0.16, 0.45, 0.95) },
        uPow: { value: 2.6 },
        uStrength: { value: 0.5 },
        uOpacity: { value: 0.45 },
      },
      vertexShader: rimVert,
      fragmentShader: rimFrag,
      side: THREE.FrontSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  halo.name = 'earthHalo'
  halo.renderOrder = 5

  // 内芯：再贴球一层，细而亮的一条高光线 —— 边缘"发亮"的观感主要来自它
  const haloCore = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.014, 128, 96),
    new THREE.ShaderMaterial({
      uniforms: {
        uTint: { value: new THREE.Color(0.46, 0.78, 1.0) },
        uPow: { value: 7.0 },
        uStrength: { value: 1.5 },
        uOpacity: { value: 0.9 },
      },
      vertexShader: rimVert,
      fragmentShader: rimFrag,
      side: THREE.FrontSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  haloCore.name = 'earthHaloCore'
  haloCore.renderOrder = 6
  halo.add(haloCore)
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
