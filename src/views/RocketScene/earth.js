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

  void main() {
    vPos = normalize(position);
    vNrm = normalize(mat3(modelMatrix) * normal);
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

  uniform vec3 uSun;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float vnoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec3(1.0, 0.0, 0.0));
    float c = hash(i + vec3(0.0, 1.0, 0.0));
    float d = hash(i + vec3(1.0, 1.0, 0.0));
    float e = hash(i + vec3(0.0, 0.0, 1.0));
    float f1 = hash(i + vec3(1.0, 0.0, 1.0));
    float g1 = hash(i + vec3(0.0, 1.0, 1.0));
    float h1 = hash(i + vec3(1.0, 1.0, 1.0));
    float x1 = mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    float x2 = mix(mix(e, f1, f.x), mix(g1, h1, f.x), f.y);
    return mix(x1, x2, f.z);
  }

  float fbm(vec3 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      s += a * vnoise(p);
      p *= 2.03;
      a *= 0.5;
    }
    return s;
  }

  void main() {
    vec3 p = normalize(vPos);

    // 海陆：低频噪声过阈值当陆地
    float h = fbm(p * 2.3 + vec3(1.7, 4.1, 2.9));
    float land = smoothstep(0.50, 0.56, h);
    vec3 ocean = mix(vec3(0.010, 0.036, 0.098), vec3(0.038, 0.135, 0.235), smoothstep(0.25, 0.54, h));
    float dry = fbm(p * 6.0 + vec3(7.0, 2.0, 5.0));
    vec3 landCol = mix(vec3(0.070, 0.115, 0.078), vec3(0.250, 0.215, 0.140), smoothstep(0.40, 0.74, dry));
    vec3 base = mix(ocean, landCol, land);

    // 两极冰盖，别做成突兀的白帽子
    float ice = smoothstep(0.78, 0.92, abs(p.y));
    base = mix(base, vec3(0.72, 0.79, 0.86), ice * 0.92);

    // 薄云：别糊满，留出通透感
    float cl = fbm(p * 5.2 + vec3(9.3, 1.1, 6.7));
    float ca = smoothstep(0.53, 0.80, cl) * 0.32;
    base = mix(base, vec3(0.78, 0.85, 0.92), ca);

    // 简单漫反射：太阳方向给亮面，夜面压到很暗
    float ndl = max(dot(normalize(vNrm), uSun), 0.0);
    vec3 col = base * (0.045 + 0.95 * ndl);

    // 大气边缘：贴着球缘一圈冷蓝，别做成一圈发光描边
    float rim = pow(1.0 - clamp(dot(normalize(vNrm), normalize(vEye)), 0.0, 1.0), 3.0);
    col += vec3(0.20, 0.46, 0.88) * rim * 0.70 * (0.12 + 0.88 * ndl);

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

  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 160, 120),
    new THREE.ShaderMaterial({
      uniforms: { uSun: { value: SUN_DIR.clone() } },
      vertexShader: earthVert,
      fragmentShader: earthFrag,
    }),
  )
  earth.name = 'earthBody'
  // 把海陆纹理转个角度：发射场正下方别正好落在极冠白冰上，免得整颗球一片灰白
  earth.rotation.set(0.34, 0.92, 1.15)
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
