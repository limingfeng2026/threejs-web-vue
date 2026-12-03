import * as THREE from 'three'

/* =========================================================
   老家小楼场景 · 纯程序化几何（按实拍照片 1:1 复原）
   灰砖白框两层楼 + 四坡深瓦顶 + 白色罗马柱门廊 + 宝瓶栏杆
   黑色铁艺阳台栏杆 + 石基铁艺围墙 + 方门柱 + 白沙色轿车
   天空：蓝天 + 鱼鳞状高积云（自动漂移）
   ========================================================= */

const COL = {
  wall: 0xc6c4be,
  wallDark: 0xb4b2ac,
  trim: 0xf1efe8,
  roof: 0x43464b,
  roofRidge: 0x33363a,
  iron: 0x191b1e,
  glass: 0x394a58,
  stone: 0x9b998f,
  concrete: 0x9e9c96,
  grass: 0x505c45,
  mountain: 0x2e402b,
  tree: 0x2b3f2c,
  carBody: 0xeceef1,
}

/* ---------------- 程序化贴图 ---------------- */

function makeCanvas(size = 512) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return c
}

function wallTexture() {
  const c = makeCanvas(512)
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#c8c6c0'
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 26000; i++) {
    const g = 168 + Math.random() * 55
    ctx.fillStyle = `rgba(${g},${g},${g - 4},0.13)`
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.6, 1.6)
  }
  // 横向板缝：暗缝 + 下方一道亮边，做出板材立体感
  for (let y = 0; y < 512; y += 84) {
    ctx.fillStyle = 'rgba(150,147,140,0.34)'
    ctx.fillRect(0, y, 512, 3)
    ctx.fillStyle = 'rgba(236,233,225,0.30)'
    ctx.fillRect(0, y + 3, 512, 1.5)
  }
  // 板缝端点错缝
  for (let y = 0; y < 512; y += 84) {
    const x = 300 + ((y * 37) % 160)
    ctx.fillStyle = 'rgba(150,147,140,0.28)'
    ctx.fillRect(x, y, 2, 84)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function tileTexture() {
  const c = makeCanvas(512)
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#3e4249'
  ctx.fillRect(0, 0, 512, 512)
  for (let x = 0; x < 512; x += 26) {
    const grd = ctx.createLinearGradient(x, 0, x + 26, 0)
    grd.addColorStop(0, 'rgba(38,42,47,0.75)')
    grd.addColorStop(0.16, 'rgba(120,125,132,0.35)')
    grd.addColorStop(0.45, 'rgba(140,145,152,0.45)')
    grd.addColorStop(0.8, 'rgba(96,101,108,0.35)')
    grd.addColorStop(1, 'rgba(34,38,43,0.78)')
    ctx.fillStyle = grd
    ctx.fillRect(x, 0, 26, 512)
  }
  for (let y = 0; y < 512; y += 64) {
    ctx.fillStyle = 'rgba(30,34,39,0.35)'
    ctx.fillRect(0, y, 512, 3)
    ctx.fillStyle = 'rgba(130,134,140,0.14)'
    ctx.fillRect(0, y + 3, 512, 2)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function concreteTexture() {
  const c = makeCanvas(512)
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#98968f'
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 8000; i++) {
    const g = 148 + Math.random() * 55
    ctx.fillStyle = `rgba(${g},${g},${g - 6},0.18)`
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2.4, 2.4)
  }
  ctx.strokeStyle = 'rgba(120,118,110,0.5)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(0, 256)
  ctx.lineTo(512, 256)
  ctx.stroke()
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function stdMat(color, rough = 0.9, metal = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal })
}

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

/** 贴墙窗：白框 + 深色玻璃 + 白色中梃 */
function addWindow(x, y, z, w, h, opts = {}) {
  const g = new THREE.Group()
  const frameMat = stdMat(COL.trim, 0.84)
  const glassMat = new THREE.MeshStandardMaterial({
    color: opts.glass || COL.glass,
    roughness: 0.3,
    metalness: 0.35,
    emissive: new THREE.Color(0x1a2634),
    emissiveIntensity: 0.55,
  })
  const fw = 0.07
  g.add(box(w + 0.18, fw + 0.04, 0.07, frameMat, 0, h / 2 + 0.07, 0))
  g.add(box(w + 0.18, fw + 0.04, 0.07, frameMat, 0, -h / 2 - 0.07, 0))
  g.add(box(fw + 0.04, h + 0.18, 0.07, frameMat, -w / 2 - 0.06, 0, 0))
  g.add(box(fw + 0.04, h + 0.18, 0.07, frameMat, w / 2 + 0.06, 0, 0))
  g.add(box(w, h, 0.05, glassMat, 0, 0, 0.005))
  g.add(box(0.055, h, 0.06, frameMat, 0, 0, 0.022))
  g.add(box(w, 0.055, 0.06, frameMat, 0, h * 0.16, 0.022))
  g.position.set(x, y, z)
  return g
}

/* ---------------- 天空：蓝天 + 鱼鳞云层 ---------------- */

export function createSky() {
  const geo = new THREE.SphereGeometry(900, 64, 48)
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.45, 0.34, 0.82).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform float uTime;
      uniform vec3 uSunDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = p * 2.04 + 11.3;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float up = d.y;

        // ---- 底色：顶部深蓝，靠近地平线转亮灰蓝 ----
        vec3 zen = vec3(0.09, 0.28, 0.60);
        vec3 mid = vec3(0.26, 0.48, 0.76);
        vec3 low = vec3(0.46, 0.63, 0.81);
        vec3 skyCol = mix(low, mid, smoothstep(-0.02, 0.10, up));
        skyCol = mix(skyCol, zen, smoothstep(0.12, 0.86, up));

        // 太阳方向暖辉
        float sunAmt = pow(max(dot(d, uSunDir), 0.0), 8.0);
        skyCol += vec3(1.0, 0.78, 0.55) * sunAmt * 0.4;

        // ---- 云：仰角投影，越靠近地平线越密 ----
        float elev = max(up, 0.01);
        vec2 cp = d.xz / (elev + 0.14);
        // 云带斜向拉伸：照片里的鱼鳞云是斜的
        cp = mat2(0.94, -0.34, 0.34, 0.94) * cp;
        cp *= vec2(3.4, 5.0);

        float t1 = uTime * 0.020;
        float t2 = uTime * 0.060;

        // 大尺度云区
        vec2 w1 = vec2(fbm(cp * 0.62 + vec2(t1 * 0.8, t1 * 0.1)),
                       fbm(cp * 0.62 + vec2(-t1 * 0.6, t1 * 0.22) + 7.3));
        float base = fbm(cp * 0.78 + w1 * 1.9 + vec2(t1, 0.0));

        // 小尺度：鱼鳞状成组云块
        vec2 w2 = vec2(fbm(cp * 1.8 + vec2(t2, -t2 * 0.35)),
                       fbm(cp * 1.8 + vec2(-t2 * 0.6, t2) + 3.7));
        float detail = fbm(cp * 2.6 + w2 * 1.3 + vec2(t2 * 1.5, -t2 * 0.6));

        float cell = noise(cp * 4.6 + vec2(t2 * 1.6, -t2 * 0.8));
        float field = base * 0.5 + detail * 0.58 + cell * 0.34;
        float thr = 0.78 - 0.12 * smoothstep(0.04, 0.72, up);
        float mask = smoothstep(thr, thr + 0.13, field);

        float lum = smoothstep(thr, thr + 0.40, field);
        vec3 cloudDark = vec3(0.62, 0.70, 0.80);
        vec3 cloudLit  = vec3(1.0, 0.99, 0.965);
        vec3 cloudCol  = mix(cloudDark, cloudLit, lum);
        float sunEdge = pow(max(dot(d, uSunDir), 0.0), 4.0);
        cloudCol += vec3(1.0, 0.85, 0.66) * sunEdge * 0.22;

        float alpha = clamp(mask * (0.9 + 0.1 * lum), 0.0, 1.0);
        alpha *= smoothstep(-0.005, 0.06, up);

        vec3 col = mix(skyCol, cloudCol, alpha);

        // 地平线薄雾，和远山衔接
        col = mix(vec3(0.76, 0.80, 0.82), col, smoothstep(-0.03, 0.10, up));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
  const s = new THREE.Mesh(geo, mat)
  s.name = 'sky'
  s.frustumCulled = false
  return s
}

/* ---------------- 天空里的云朵：三片交叉面片 + 程序化 shader ---------------- */

const cloudVert = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWPos;
  varying vec3 vNrm;
  void main() {
    vUv = uv;
    vNrm = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

/** 一朵云 = 三片绕 Y 轴 60° 均分交叉的平面，共用同一套 shader。
 *  每片单独看都是一团带絮边的圆鼓包，三片交叉之后，任何水平角度看过去
 *  总有一片接近正面、另两片贡献侧向轮廓 —— 这就是"三面片立体云"的老办法。
 *  受光方向按世界坐标里的云心算，所以三片的亮边在同一侧，不会各亮各的。 */
const cloudFrag = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  varying vec3 vWPos;
  varying vec3 vNrm;
  uniform float uSeed;
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uSunDir;
  uniform vec3 uCenter;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
  }
  float fbm2(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = p * 2.03 + 7.1;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;      // 归一化到 -1..1
    float t = uTime;

    // ---- 轮廓：按极角给半径加起伏，做出三四个鼓包 ----
    float ang = atan(p.y, p.x);
    float wob = fbm2(vec2(ang * 1.9 + uSeed * 7.0, uSeed * 3.0 + t * 0.03));
    float rad = 0.60 + 0.20 * wob;
    // 底部收一点、顶部留一点蓬松，才像积云不是圆球
    rad *= p.y < 0.0 ? 0.90 : 1.02;
    // 边缘再用噪声揉碎，不然外圈是个平滑的圆
    float edge = fbm2(p * 3.2 + vec2(uSeed * 5.0, -t * 0.04));
    float d = rad - length(p) + (edge - 0.5) * 0.22;
    float alpha = smoothstep(0.0, 0.14, d);
    // 内部密度：让云不是一块实心白，边缘透出薄雾
    float dens = fbm2(p * 4.0 + vec2(uSeed * 9.0, t * 0.03));
    alpha *= 0.55 + 0.45 * smoothstep(0.22, 0.78, dens + d * 1.1);
    alpha = clamp(alpha, 0.0, 1.0) * uOpacity;
    // 侧视淡出：一片几乎被看到"侧面"时，它在屏幕上只剩一条竖白线。
    // 这里按面法线和视线夹角压掉它 —— 任一角度总有一片接近正面，
    // 三片交界处也不会有那道穿帮的窄条
    vec3 viewDir = normalize(cameraPosition - vWPos);
    float facing = abs(dot(normalize(vNrm), viewDir));
    alpha *= smoothstep(0.18, 0.55, facing);
    if (alpha < 0.012) discard;

    // ---- 明暗：顶白、底沉成灰蓝，板结的云底才有高度感 ----
    float up = clamp(0.5 - p.y * 0.5, 0.0, 1.0);
    float lit = smoothstep(0.12, 0.92, up + 0.12 * dens);
    vec3 col = mix(vec3(0.60, 0.67, 0.78), vec3(1.0, 0.995, 0.975), lit);

    // ---- 向阳侧暖边：按云心到世界位置的水平方向算，三片一致 ----
    vec3 sunFlat = normalize(vec3(uSunDir.x, 0.0, uSunDir.z));
    vec3 radial = vec3(vWPos.x - uCenter.x, 0.0, vWPos.z - uCenter.z);
    float side = dot(normalize(radial + vec3(1e-4, 0.0, 0.0)), sunFlat) * 0.5 + 0.5;
    col += vec3(1.0, 0.73, 0.46) * pow(side, 4.0) * 0.22;

    gl_FragColor = vec4(col, alpha);
  }
`

export function createClouds() {
  const g = new THREE.Group()
  g.name = 'clouds'

  // 位置与尺寸按"相机在 (3, 6.2, 25.5) 朝屋里看"摆：全部落在视野上半部，
  // 不挡房子，也不近到能看穿面片的厚度
  const spots = [
    { x: -88, y: 62, z: -215, w: 78, h: 44, op: 0.95 },
    { x: 42, y: 76, z: -258, w: 96, h: 52, op: 0.92 },
    { x: -18, y: 48, z: -158, w: 56, h: 32, op: 0.86 },
    { x: 128, y: 86, z: -238, w: 88, h: 48, op: 0.9 },
    { x: -148, y: 96, z: -300, w: 102, h: 56, op: 0.88 },
    { x: 168, y: 58, z: -178, w: 64, h: 36, op: 0.8 },
    { x: 20, y: 112, z: -330, w: 110, h: 60, op: 0.85 },
  ]
  const sunDir = new THREE.Vector3(0.45, 0.34, 0.82).normalize()

  spots.forEach((s, i) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uSeed: { value: 0.37 + i * 0.43 },
        uTime: { value: 0 },
        uOpacity: { value: s.op },
        uSunDir: { value: sunDir.clone() },
        uCenter: { value: new THREE.Vector3(s.x, s.y, s.z) },
      },
      vertexShader: cloudVert,
      fragmentShader: cloudFrag,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const puff = new THREE.Group()
    puff.name = `cloudPuff_${i}`
    puff.position.set(s.x, s.y, s.z)
    puff.userData = { baseX: s.x, speed: 0.5 + (i % 3) * 0.4, phase: i * 1.7 }
    // 三片 60° 均分交叉：任何水平方向都有一片接近正面
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), mat)
      m.rotation.y = (Math.PI / 3) * k
      m.renderOrder = 4
      puff.add(m)
    }
    g.add(puff)
  })

  return g
}

/* ---------------- 尺寸 ---------------- */

const W = 11.0
const D = 8.6
const H1 = 3.3
const H2 = 3.0
const WALL_H = H1 + H2
const EAVE = 0.7
const RISE = 3.0

/* ---------------- 四坡屋顶 ---------------- */

function buildHipRoof(w, d, rise, eave = 0.5) {
  const g = new THREE.Group()
  const hw = w / 2 + eave
  const hd = d / 2 + eave
  const ridgeHalf = Math.max(0.25, hw - hd)

  const tex = tileTexture()
  tex.repeat.set(4.6, 2.2)
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex,
    roughness: 0.88,
    metalness: 0.03,
    side: THREE.DoubleSide,
  })

  function face(verts, uvs) {
    // 首三角法线 y 分量：为负说明绕序反了，整体翻转
    const e1x = verts[3] - verts[0]
    const e1z = verts[5] - verts[2]
    const e2x = verts[6] - verts[0]
    const e2z = verts[8] - verts[2]
    const ny = e1z * e2x - e1x * e2z
    if (ny < 0) {
      const v2 = []
      const u2 = []
      for (let i = 0; i < verts.length; i += 9) {
        v2.push(verts[i], verts[i + 1], verts[i + 2], verts[i + 6], verts[i + 7], verts[i + 8], verts[i + 3], verts[i + 4], verts[i + 5])
        u2.push(uvs[i / 3 * 2], uvs[i / 3 * 2 + 1], uvs[i / 3 * 2 + 4], uvs[i / 3 * 2 + 5], uvs[i / 3 * 2 + 2], uvs[i / 3 * 2 + 3])
      }
      verts = v2
      uvs = u2
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geo.computeVertexNormals()
    // 强制屋面法线朝上，避免背光整片发黑
    const na = geo.attributes.normal.array
    for (let i = 1; i < na.length; i += 3) {
      if (na[i] < 0) {
        na[i - 1] = -na[i - 1]
        na[i] = -na[i]
        na[i + 1] = -na[i + 1]
      }
    }
    geo.attributes.normal.needsUpdate = true
    const m = new THREE.Mesh(geo, roofMat)
    m.castShadow = true
    m.receiveShadow = false
    g.add(m)
  }

  const y1 = rise
  face(
    [-hw, 0, hd, hw, 0, hd, ridgeHalf, y1, 0, -hw, 0, hd, ridgeHalf, y1, 0, -ridgeHalf, y1, 0],
    [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1],
  )
  face(
    [hw, 0, -hd, -hw, 0, -hd, -ridgeHalf, y1, 0, hw, 0, -hd, -ridgeHalf, y1, 0, ridgeHalf, y1, 0],
    [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1],
  )
  face([-hw, 0, -hd, -hw, 0, hd, -ridgeHalf, y1, 0], [0, 0, 1, 0, 1, 1])
  face([hw, 0, hd, hw, 0, -hd, ridgeHalf, y1, 0], [0, 0, 1, 0, 1, 1])

  const ridgeMat = stdMat(COL.roofRidge, 0.8)
  g.add(box(ridgeHalf * 2 + 0.26, 0.26, 0.4, ridgeMat, 0, y1 + 0.11, 0))
  ;[-1, 1].forEach((sd) => {
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.32, 6), ridgeMat)
    t.position.set(sd * (ridgeHalf + 0.26), y1 + 0.24, 0)
    t.rotation.z = -sd * 0.5
    g.add(t)
  })

  // 檐口：深色封边 + 白色檐线
  const edge = stdMat(0x2f3235, 0.9)
  const eaveTrim = stdMat(0xe4e1d8, 0.85)
  g.add(box(w + eave * 2 + 0.14, 0.1, 0.1, eaveTrim, 0, 0.05, hd))
  g.add(box(w + eave * 2 + 0.14, 0.1, 0.1, eaveTrim, 0, 0.05, -hd))
  g.add(box(0.1, 0.1, d + eave * 2 + 0.14, eaveTrim, -hw, 0.05, 0))
  g.add(box(0.1, 0.1, d + eave * 2 + 0.14, eaveTrim, hw, 0.05, 0))
  g.add(box(w + eave * 2 + 0.1, 0.22, 0.14, edge, 0, -0.07, hd))
  g.add(box(w + eave * 2 + 0.1, 0.22, 0.14, edge, 0, -0.07, -hd))
  g.add(box(0.14, 0.22, d + eave * 2 + 0.1, edge, -hw, -0.07, 0))
  g.add(box(0.14, 0.22, d + eave * 2 + 0.1, edge, hw, -0.07, 0))
  return g
}

/* ---------------- 栏杆 ---------------- */

function ironRailing(length, height = 0.95) {
  const g = new THREE.Group()
  const mat = stdMat(COL.iron, 0.5, 0.6)
  const count = Math.floor(length / 0.115)
  const geo = new THREE.CylinderGeometry(0.014, 0.014, height - 0.16, 6)
  const inst = new THREE.InstancedMesh(geo, mat, count)
  inst.castShadow = true
  const m4 = new THREE.Object3D()
  for (let i = 0; i < count; i++) {
    m4.position.set((i + 0.5) / count * length - length / 2, height / 2 - 0.02, 0)
    m4.updateMatrix()
    inst.setMatrixAt(i, m4.matrix)
  }
  g.add(inst)
  g.add(box(length, 0.06, 0.05, mat, 0, 0.05, 0))
  g.add(box(length, 0.05, 0.05, mat, 0, height - 0.1, 0))
  g.add(box(length + 0.1, 0.075, 0.1, mat, 0, height + 0.01, 0))
  const posts = Math.max(2, Math.round(length / 1.9) + 1)
  for (let i = 0; i < posts; i++) {
    const x = -length / 2 + (length / (posts - 1)) * i
    g.add(box(0.075, height + 0.16, 0.075, mat, x, (height + 0.16) / 2, 0))
  }
  return g
}

function balusterRailing(length, height = 0.62) {
  const g = new THREE.Group()
  const mat = stdMat(COL.trim, 0.8)
  g.add(box(length, 0.1, 0.16, mat, 0, 0.05, 0))
  g.add(box(length, 0.08, 0.22, mat, 0, height, 0))

  const profile = []
  for (let i = 0; i <= 8; i++) {
    const t = i / 8
    const r = 0.03 + Math.sin(t * Math.PI) * 0.048
    profile.push(new THREE.Vector2(Math.max(0.014, r), (t - 0.5) * (height - 0.2)))
  }
  const balGeo = new THREE.LatheGeometry(profile, 8)
  const count = Math.floor(length / 0.2)
  const inst = new THREE.InstancedMesh(balGeo, mat, count)
  inst.castShadow = true
  const o = new THREE.Object3D()
  for (let i = 0; i < count; i++) {
    o.position.set((i + 0.5) / count * length - length / 2, (height - 0.16) / 2 + 0.06, 0)
    o.updateMatrix()
    inst.setMatrixAt(i, o.matrix)
  }
  g.add(inst)
  return g
}

function column(height, r = 0.18) {
  const g = new THREE.Group()
  const mat = stdMat(COL.trim, 0.78)
  g.add(box(0.44, 0.16, 0.44, mat, 0, 0.08, 0))
  g.add(box(0.36, 0.1, 0.36, mat, 0, 0.21, 0))
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.93, r, height - 0.62, 18), mat)
  shaft.position.y = 0.26 + (height - 0.62) / 2
  shaft.castShadow = true
  g.add(shaft)
  g.add(box(0.42, 0.22, 0.42, mat, 0, height - 0.28, 0))
  g.add(box(0.48, 0.075, 0.48, mat, 0, height - 0.12, 0))
  return g
}

/* ---------------- 主楼 ---------------- */

export function createHouse() {
  const root = new THREE.Group()
  root.name = 'house'

  const BASE = 0.6 // 石砌基座高

  const wallTex = wallTexture()
  wallTex.repeat.set(2.2, 2.0)
  const wallMat = new THREE.MeshStandardMaterial({
    color: COL.wall,
    map: wallTex,
    roughness: 0.93,
    metalness: 0.01,
  })
  const trimMat = stdMat(COL.trim, 0.8)

  // ---------- 石砌基座（图纸底部深灰石基） ----------
  const baseMat = stdMat(0x8d8a82, 0.96)
  root.add(box(W + 0.55, BASE, D + 0.55, baseMat, 0, BASE / 2, 0))
  const seamMat = stdMat(0x7a776f, 0.95)
  for (let i = -4; i <= 4; i++) {
    root.add(box(0.035, BASE, 0.03, seamMat, i * 1.22, BASE / 2, D / 2 + 0.27))
  }
  root.add(box(W + 0.7, 0.09, D + 0.7, stdMat(0xb0ada5, 0.9), 0, BASE - 0.05, 0))

  // ---------- 墙身 ----------
  const body = box(W, WALL_H, D, wallMat, 0, BASE + WALL_H / 2, 0)
  root.add(body)

  // 腰线：一层顶 + 檐下
  root.add(box(W + 0.12, 0.15, D + 0.12, trimMat, 0, BASE + H1, 0))
  root.add(box(W + 0.12, 0.17, D + 0.12, trimMat, 0, BASE + WALL_H - 0.42, 0))

  // 立面竖向白框（图纸里的白色竖线）
  const fz = D / 2 + 0.02
  ;[-W / 2 + 0.28, W / 2 - 0.28].forEach((x) => {
    root.add(box(0.12, WALL_H, 0.06, trimMat, x, BASE + WALL_H / 2, fz))
  })

  // ---------- 二层阳台（居中偏右，通长黑栏杆） ----------
  const balcW = 6.8
  const balcD = 1.7
  const balcX = 1.35
  const balcZ = D / 2 + balcD / 2 - 0.12
  const balc = new THREE.Group()
  balc.add(box(balcW, 0.22, balcD, stdMat(0xe9e7e0, 0.85), 0, BASE + H1 + 0.11, 0))
  balc.add(box(balcW + 0.16, 0.14, 0.16, trimMat, 0, BASE + H1 - 0.05, balcD / 2))
  // 阳台挑梁（白块托架）
  for (let i = 0; i < 7; i++) {
    const x = -balcW / 2 + 0.5 + i * (balcW - 1.0) / 6
    balc.add(box(0.2, 0.34, 0.34, trimMat, x, BASE + H1 - 0.16, balcD / 2 - 0.16))
  }
  const rf = ironRailing(balcW, 0.95)
  rf.position.set(0, BASE + H1 + 0.22, balcD / 2 - 0.06)
  balc.add(rf)
  const rsL = ironRailing(balcD, 0.95)
  rsL.rotation.y = Math.PI / 2
  rsL.position.set(-balcW / 2 + 0.06, BASE + H1 + 0.22, 0)
  balc.add(rsL)
  const rsR = ironRailing(balcD, 0.95)
  rsR.rotation.y = Math.PI / 2
  rsR.position.set(balcW / 2 - 0.06, BASE + H1 + 0.22, 0)
  balc.add(rsR)
  balc.position.set(balcX, 0, balcZ)
  root.add(balc)

  // ---------- 一层门廊：三根白柱 + 右侧宝瓶栏杆 ----------
  const porch = new THREE.Group()
  const colH = H1 - 0.12
  const frontZ = balcD / 2 - 0.22
  const colXs = [-2.1, 0.0, 2.3]
  colXs.forEach((x) => {
    const c = column(colH, 0.19)
    c.position.set(x - balcX, BASE, frontZ)
    porch.add(c)
  })
  // 中柱到右柱之间的白色宝瓶栏杆（图纸右下）
  const balRail = balusterRailing(2.0, 0.66)
  balRail.position.set((0.0 + 2.3) / 2 - balcX, BASE, frontZ)
  porch.add(balRail)
  // 右侧窗前的宝瓶栏杆（外延一段）
  const balRail2 = balusterRailing(1.7, 0.66)
  balRail2.position.set(2.3 + 1.05 - balcX, BASE, frontZ + 0.02)
  porch.add(balRail2)
  // 门廊地面与台阶
  porch.add(box(5.4, 0.14, balcD - 0.15, stdMat(0xb5b3ac, 0.92), 0.2 - balcX, BASE + 0.02, 0.2))
  porch.add(box(2.9, 0.16, 0.42, stdMat(0xaeaca5, 0.92), -0.6 - balcX, BASE - 0.08, frontZ + 0.32))
  porch.add(box(3.1, 0.16, 0.42, stdMat(0xa3a19a, 0.92), -0.6 - balcX, BASE - 0.24, frontZ + 0.68))

  porch.position.set(balcX, 0, balcZ)
  root.add(porch)

  // ---------- 窗与门 ----------
  // 一层：左大窗 / 中间双开门 / 右窗
  root.add(addWindow(-3.75, BASE + 2.05, fz + 0.04, 2.05, 1.95))
  root.add(addWindow(-0.55, BASE + 1.92, fz + 0.04, 1.85, 2.42, { glass: 0x20262b }))
  root.add(addWindow(3.35, BASE + 2.0, fz + 0.04, 1.85, 1.9))

  // 二层：左窗 / 阳台后门 / 右侧窄窗
  root.add(addWindow(-3.75, BASE + H1 + 1.55, fz + 0.04, 1.95, 1.78))
  root.add(addWindow(0.2, BASE + H1 + 1.5, fz + 0.04, 1.62, 1.95, { glass: 0x252b31 }))
  root.add(addWindow(3.55, BASE + H1 + 1.55, fz + 0.04, 1.15, 1.72))

  // 侧窗
  const sw = addWindow(0, 0, 0, 1.55, 1.6)
  sw.rotation.y = -Math.PI / 2
  sw.position.set(-W / 2 - 0.04, BASE + 2.0, 1.3)
  root.add(sw)
  const sw2 = addWindow(0, 0, 0, 1.3, 1.5)
  sw2.rotation.y = -Math.PI / 2
  sw2.position.set(-W / 2 - 0.04, BASE + H1 + 1.55, 1.3)
  root.add(sw2)
  root.add(addWindow(0, BASE + 2.0, -D / 2 - 0.04, 2.0, 1.8))

  // ---------- 屋顶：两段错落四坡（图纸主脊偏左 + 右侧低副屋面） ----------
  const roofMain = buildHipRoof(11.6, 8.0, 2.02)
  roofMain.position.set(-0.35, BASE + WALL_H, 0)
  root.add(roofMain)

  const roofSide = buildHipRoof(5.0, 4.6, 1.45, 0.5)
  roofSide.position.set(3.35, BASE + WALL_H + 0.03, 1.55)
  root.add(roofSide)

  // ---------- 屋面太阳能热水器 ----------
  const solar = new THREE.Group()
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 1.65, 12), stdMat(0xeef0ee, 0.55))
  barrel.rotation.z = Math.PI / 2
  barrel.position.y = 0.72
  barrel.castShadow = true
  solar.add(barrel)
  const legMat = stdMat(0x8d9093, 0.55, 0.45)
  ;[-0.6, 0.6].forEach((x) => {
    solar.add(box(0.05, 0.72, 0.05, legMat, x, 0.36, -0.2))
    solar.add(box(0.05, 0.72, 0.05, legMat, x, 0.36, 0.2))
  })
  solar.position.set(3.0, BASE + WALL_H + 0.95, 2.2)
  solar.rotation.set(-0.5, 0.05, 0)
  root.add(solar)

  root.add(createNeighborHouse())
  return root
}

/** 左侧邻栋 */
function createNeighborHouse() {
  const g = new THREE.Group()
  const w = 7.0
  const d = 7.4
  const h = 5.9
  const nbTex = wallTexture()
  nbTex.repeat.set(1.7, 1.5)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xb4b2ab, map: nbTex, roughness: 0.93 })
  const trim = stdMat(COL.trim, 0.82)
  g.add(box(w, h, d, wallMat, 0, h / 2, 0))
  g.add(box(w + 0.08, 0.14, d + 0.08, trim, 0, 2.85, 0))

  const roofMat = stdMat(0x3b3e43, 0.9)
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4), roofMat)
  cone.rotation.y = Math.PI / 4
  cone.scale.set((w + 1.2) / 1.414, 1.75, (d + 1.2) / 1.414)
  cone.position.y = h + 0.86
  cone.castShadow = true
  g.add(cone)

  g.add(addWindow(-1.8, 1.8, d / 2 + 0.04, 1.4, 1.5, { glass: 0x242a30 }))
  g.add(addWindow(1.5, 1.8, d / 2 + 0.04, 1.4, 1.5, { glass: 0x242a30 }))
  g.add(addWindow(0, 4.25, d / 2 + 0.04, 1.9, 1.4))

  g.add(box(3.3, 0.14, 1.4, stdMat(0xd8d6cf, 0.9), -0.6, 2.92, d / 2 + 0.55))
  const r = ironRailing(3.3, 0.85)
  r.position.set(-0.6, 2.99, d / 2 + 1.2)
  g.add(r)

  g.position.set(-13.4, 0, -1.4)
  g.rotation.y = 0.07
  return g
}

/* ---------------- 围墙 / 院门 / 院子 ---------------- */

export function createYard() {
  const g = new THREE.Group()
  g.name = 'yard'

  const railZ = 11.2
  const houseFront = D / 2

  const floorTex = concreteTexture()
  floorTex.repeat.set(7, 5)
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 21),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: floorTex, roughness: 0.94 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, 0.02, railZ / 2 + 2.2)
  floor.receiveShadow = true
  g.add(floor)

  g.add(box(13.6, 0.18, 1.3, stdMat(0xb9b7b0, 0.9), 0, 0.09, houseFront + 0.4))

  // ---------------- 铁艺围墙 ----------------
  const fenceH = 1.55
  const baseMat = stdMat(0x8a877f, 0.95)
  const ironMat = stdMat(COL.iron, 0.5, 0.6)

  // 石基（中间留门口）
  g.add(box(15.6, 0.5, 0.44, baseMat, -10.4, 0.25, railZ))
  g.add(box(8.4, 0.5, 0.44, baseMat, 8.0, 0.25, railZ))
  g.add(box(15.6, 0.1, 0.52, stdMat(0xb2b0a6, 0.9), -10.4, 0.56, railZ))
  g.add(box(8.4, 0.1, 0.52, stdMat(0xb2b0a6, 0.9), 8.0, 0.56, railZ))

  function fenceSeg(width, cx) {
    const fg = new THREE.Group()
    const count = Math.floor(width / 0.175)
    const barGeo = new THREE.CylinderGeometry(0.011, 0.011, fenceH, 6)
    const inst = new THREE.InstancedMesh(barGeo, ironMat, count)
    inst.castShadow = true
    const o = new THREE.Object3D()
    for (let i = 0; i < count; i++) {
      o.position.set(-width / 2 + (i + 0.5) / count * width, fenceH / 2 + 0.5, 0)
      o.updateMatrix()
      inst.setMatrixAt(i, o.matrix)
    }
    fg.add(inst)
    fg.add(box(width, 0.06, 0.06, ironMat, 0, 0.74, 0))
    fg.add(box(width, 0.05, 0.06, ironMat, 0, fenceH + 0.42, 0))
    const tipGeo = new THREE.ConeGeometry(0.016, 0.14, 5)
    const tips = new THREE.InstancedMesh(tipGeo, ironMat, count)
    for (let i = 0; i < count; i++) {
      o.position.set(-width / 2 + (i + 0.5) / count * width, fenceH + 0.56, 0)
      o.updateMatrix()
      tips.setMatrixAt(i, o.matrix)
    }
    fg.add(tips)
    fg.position.set(cx, 0, railZ)
    return fg
  }
  g.add(fenceSeg(15.6, -10.4))
  g.add(fenceSeg(8.4, 8.0))

  // ---------------- 门柱 ----------------
  const pillarMat = stdMat(0xa4a29c, 0.9)
  function pillar(x) {
    const p = new THREE.Group()
    p.add(box(0.8, 2.5, 0.8, pillarMat, 0, 1.25, 0))
    p.add(box(0.86, 0.16, 0.86, stdMat(0xbab8b0, 0.88), 0, 0.58, 0))
    p.add(box(0.86, 0.16, 0.86, stdMat(0xbab8b0, 0.88), 0, 1.88, 0))
    p.add(box(1.0, 0.14, 1.0, stdMat(0xeceadf, 0.85), 0, 2.57, 0))
    p.add(box(0.88, 0.14, 0.88, stdMat(0xeceadf, 0.85), 0, 2.71, 0))
    p.add(box(0.76, 0.1, 0.76, stdMat(0xf3f1ea, 0.85), 0, 2.83, 0))
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), stdMat(0xf8f5e8, 0.35))
    lamp.position.y = 2.98
    p.add(lamp)
    p.position.x = x
    return p
  }
  g.add(pillar(-1.15), pillar(2.35))

  // ---------------- 铁门 ----------------
  const gate = new THREE.Group()
  const gw = 3.1
  const gateIron = stdMat(0x1a1c1f, 0.45, 0.65)
  gate.add(box(gw, 0.08, 0.09, gateIron, 0, 1.3, 0))
  gate.add(box(gw, 0.08, 0.09, gateIron, 0, 0.7, 0))
  const gcount = Math.floor(gw / 0.155)
  const gbar = new THREE.CylinderGeometry(0.013, 0.013, 1.45, 6)
  const ginst = new THREE.InstancedMesh(gbar, gateIron, gcount)
  const o2 = new THREE.Object3D()
  for (let i = 0; i < gcount; i++) {
    o2.position.set(-gw / 2 + (i + 0.5) / gcount * gw, 0.92, 0)
    o2.updateMatrix()
    ginst.setMatrixAt(i, o2.matrix)
  }
  gate.add(ginst)
  for (let i = 0; i < 2; i++) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.025, 5, 16, Math.PI), gateIron)
    arc.position.set(-0.7 + i * 1.4, 1.38, 0)
    gate.add(arc)
  }
  gate.position.set(0.6, 0, railZ)
  g.add(gate)

  g.add(createCar(4.9, 9.9, -0.24))
  return g
}

function createCar(x, z, rotY) {
  const g = new THREE.Group()
  const bodyMat = stdMat(COL.carBody, 0.32, 0.4)
  const glassMat = stdMat(0x2e3c49, 0.22, 0.55)
  const tireMat = stdMat(0x191b1d, 0.85)

  g.add(box(1.76, 0.6, 4.3, bodyMat, 0, 0.6, 0))
  g.add(box(1.58, 0.5, 2.25, bodyMat, 0, 1.12, -0.18))
  g.add(box(1.5, 0.36, 2.16, glassMat, 0, 1.15, -0.18))
  g.add(box(1.72, 0.18, 1.0, bodyMat, 0, 0.88, 1.6))
  const wheelGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.22, 14)
  ;[
    [-0.82, 0.34, 1.45],
    [0.82, 0.34, 1.45],
    [-0.82, 0.34, -1.45],
    [0.82, 0.34, -1.45],
  ].forEach(([wx, wy, wz]) => {
    const wheel = new THREE.Mesh(wheelGeo, tireMat)
    wheel.rotation.z = Math.PI / 2
    wheel.position.set(wx, wy, wz)
    wheel.castShadow = true
    g.add(wheel)
  })
  const lamp = stdMat(0xf2ecda, 0.3)
  g.add(box(0.34, 0.14, 0.1, lamp, -0.55, 0.76, 2.16))
  g.add(box(0.34, 0.14, 0.1, lamp, 0.55, 0.76, 2.16))
  g.scale.setScalar(0.82)
  g.position.set(x, 0, z)
  g.rotation.y = rotY
  return g
}

/* ---------------- 地形 / 远山 / 树 / 电线 ---------------- */

export function createTerrain() {
  const g = new THREE.Group()
  g.name = 'terrain'

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(700, 64),
    new THREE.MeshStandardMaterial({ color: COL.grass, roughness: 0.98 }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.04
  ground.receiveShadow = true
  g.add(ground)

  // 左侧村道
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(5.0, 46),
    new THREE.MeshStandardMaterial({ color: 0x93918a, roughness: 0.97 }),
  )
  road.rotation.x = -Math.PI / 2
  road.rotation.z = 0.02
  road.position.set(-18.0, 0.01, 2)
  road.receiveShadow = true
  g.add(road)

  // 远山：房子身后与两侧
  const mtnMat = new THREE.MeshStandardMaterial({ color: COL.mountain, roughness: 1, flatShading: true })
  const hills = [
    [18, -72, 52, 7.4, 38],
    [-38, -64, 46, 6.2, 34],
    [56, -58, 48, 8.2, 34],
    [-70, -78, 60, 8, 48],
    [4, -120, 88, 12.5, 68],
    [84, -100, 60, 9, 42],
  ]
  hills.forEach(([x, z, sx, sy, sz]) => {
    const hg = new THREE.SphereGeometry(1, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2)
    const pos = hg.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i)
      const py = pos.getY(i)
      const pz = pos.getZ(i)
      const n =
        Math.sin(px * 3.1 + pz * 2.2) * 0.055 +
        Math.sin(px * 7.4 - pz * 5.6) * 0.028 +
        Math.cos(pz * 9.1 + px * 4.3) * 0.018
      const k = 1 + n * (1 - Math.max(0, py))
      pos.setXYZ(i, px * k, py * (1 + n * 0.85), pz * k)
    }
    hg.computeVertexNormals()
    const h = new THREE.Mesh(hg, mtnMat)
    h.scale.set(sx, sy, sz)
    h.position.set(x, -1, z)
    g.add(h)
  })

  const treeMat = new THREE.MeshStandardMaterial({ color: COL.tree, roughness: 1, flatShading: true })
  const treeGeo = new THREE.SphereGeometry(1, 8, 6)
  const coneGeo = new THREE.ConeGeometry(1, 2.4, 7)

  function scatter(centerX, centerZ, spreadX, spreadZ, count, scale = 1) {
    for (let i = 0; i < count; i++) {
      const x = centerX + (Math.random() - 0.5) * spreadX
      const z = centerZ + (Math.random() - 0.5) * spreadZ
      const s = (1.7 + Math.random() * 1.5) * scale
      const cone = Math.random() > 0.4
      const m = new THREE.Mesh(cone ? coneGeo : treeGeo, treeMat)
      m.position.set(x, s * (cone ? 1.2 : 0.72), z)
      m.scale.set(s * 0.55, s * (cone ? 1.0 : 0.7), s * 0.55)
      m.rotation.y = Math.random() * Math.PI
      g.add(m)
    }
  }
  scatter(16, -50, 46, 34, 96)
  scatter(-34, -42, 36, 28, 64)
  scatter(4, -96, 66, 30, 40)
  scatter(48, -32, 38, 26, 52)
  scatter(60, -20, 20, 16, 16)
  scatter(-26, 16, 8, 10, 4, 0.7)
  scatter(26, 20, 8, 10, 4, 0.7)

  // 空中电线（照片里横过天空的黑色细线）
  const wireMat = stdMat(0x1b1d20, 0.8)
  function wire(y, sag, z, tilt) {
    const pts = []
    for (let i = 0; i <= 24; i++) {
      const t = i / 24
      const x = -60 + t * 120
      pts.push(new THREE.Vector3(x, y - sag * Math.sin(t * Math.PI) + tilt * x * 0.02, z))
    }
    const curve = new THREE.CatmullRomCurve3(pts)
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.018, 5, false), wireMat)
    tube.castShadow = false
    g.add(tube)
  }
  wire(11.2, 0.9, 9.5, 1.0)
  wire(10.4, 0.7, 10.5, 1.6)
  wire(12.0, 1.1, 8.6, 0.4)

  return g
}

/* ---------------- 统一入口 ---------------- */

export function createCottageWorld() {
  const root = new THREE.Group()
  root.name = 'cottage-world'
  root.add(createTerrain())
  root.add(createYard())
  root.add(createHouse())
  return root
}
