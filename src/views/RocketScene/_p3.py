import io

p = r"D:\myTest\vue3-element-app\src\views\RocketScene\model.js"
s = open(p, encoding="utf-8").read()

# ---------- 1. 火焰：粉橙羽流（多加一层花瓣锥，蓬松感） ----------
old_colors = """  const matOuter = flameMaterial(0xffd9a0, 0xff7a1a, 0.85)
  const matCore = flameMaterial(0xffffff, 0xffe8b0, 1.0)
  const matRoot = flameMaterial(0xbfe6ff, 0x4fa8ff, 0.75)

  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.6, 3.6, 28, 1, true), matOuter)
  outer.rotation.x = Math.PI
  outer.position.y = -1.9
  g.add(outer)

  const core = new THREE.Mesh(new THREE.ConeGeometry(0.34, 2.5, 24, 1, true), matCore)
  core.rotation.x = Math.PI
  core.position.y = -1.3
  g.add(core)

  const root = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.9, 24, 1, true), matRoot)
  root.rotation.x = Math.PI
  root.position.y = -0.45
  g.add(root)"""

new_colors = """  // 参考照片的尾焰是粉橙色羽流：白核 + 粉橙羽瓣 + 冷调根部
  const matOuter = flameMaterial(0xffd7ae, 0xff7d3a, 0.62)
  const matPetal = flameMaterial(0xffc79a, 0xff5b1c, 0.85)
  const matCore = flameMaterial(0xfff6ea, 0xffcf9a, 1.0)
  const matRoot = flameMaterial(0xcfe0ff, 0x6c9bd6, 0.45)

  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.8, 3.5, 28, 1, true), matOuter)
  outer.rotation.x = Math.PI
  outer.position.y = -1.85
  g.add(outer)

  // 12 片羽瓣：绕轴排布并外张，让焰流有“花瓣/羽流”的蓬松边缘
  const petalGroup = new THREE.Group()
  const petalGeo = new THREE.ConeGeometry(0.17, 2.9, 8, 1, true)
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * 2 * i) / 12 + 0.1
    const petal = new THREE.Mesh(petalGeo, matPetal)
    petal.position.set(Math.cos(a) * 0.28, -1.55, Math.sin(a) * 0.28)
    petal.rotation.x = Math.PI + Math.sin(a) * 0.26
    petal.rotation.z = -Math.cos(a) * 0.26
    petalGroup.add(petal)
  }
  g.add(petalGroup)

  const core = new THREE.Mesh(new THREE.ConeGeometry(0.3, 2.3, 24, 1, true), matCore)
  core.rotation.x = Math.PI
  core.position.y = -1.2
  g.add(core)

  const root = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.75, 24, 1, true), matRoot)
  root.rotation.x = Math.PI
  root.position.y = -0.4
  g.add(root)"""

assert old_colors in s
s = s.replace(old_colors, new_colors)

# 恢复烟点数量
s = s.replace("  // 烟点：沿尾焰方向的点精灵，向上飘（相对火箭向下，实际看着像拖尾）\n  const COUNT = 1",
              "  // 焰口的小火点：贴着一束焰流往上跳，增加颗粒感\n  const COUNT = 220")

# setPower / tick / materials 加 matPetal
s = s.replace("""  g.userData.materials = [matOuter, matCore, matRoot, puffMat]
  g.userData.setPower = (p) => {
    matOuter.uniforms.uPower.value = 0.68 * p""",
              """  g.userData.materials = [matOuter, matPetal, matCore, matRoot, puffMat]
  g.userData.petalGroup = petalGroup
  g.userData.setPower = (p) => {
    matOuter.uniforms.uPower.value = 0.6 * p
    matPetal.uniforms.uPower.value = 0.75 * p""")

s = s.replace("""  g.userData.tick = (t) => {
    matOuter.uniforms.uTime.value = t""",
              """  g.userData.tick = (t) => {
    matOuter.uniforms.uTime.value = t
    matPetal.uniforms.uTime.value = t + 0.4
    // 羽瓣组缓慢自转，焰流才会“抖”，不然像一块硬锥
    if (petalGroup) {
      petalGroup.rotation.y = Math.sin(t * 1.6) * 0.35
      const breathe = 1 + Math.sin(t * 9.0) * 0.05
      petalGroup.scale.set(breathe, 1, breathe)
    }""")

# ---------- 2. 追加烟雾系统 ----------
smoke_code = '''

// ==================== 烟：起飞浓烟（台面积烟 + 拖尾烟柱） ====================

/**
 * 拖尾烟柱：粒子在世界空间里留下，火箭爬升后形成一条长烟柱。
 * 每帧从箭尾位置发射若干粒子，粒子自己老化、膨胀、缓慢上浮。
 */
export function createSmokeTrail() {
  const COUNT = 900
  const MAX_LIFE = 4.2
  const pos = new Float32Array(COUNT * 3)
  const vel = new Float32Array(COUNT * 3)
  const life = new Float32Array(COUNT) // 剩余寿命（秒），<=0 表示未激活
  const ageAttr = new Float32Array(COUNT)
  for (let i = 0; i < COUNT; i++) {
    pos[i * 3 + 1] = -999
    ageAttr[i] = 2
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aAge', new THREE.BufferAttribute(ageAttr, 1))

  const mat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aAge;
      varying float vA;
      varying float vAge;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float grow = 0.5 + aAge * 1.8;
        gl_PointSize = (34.0 * grow) * (380.0 / -mv.z);
        vAge = aAge;
        vA = (1.0 - smoothstep(0.0, 1.0, aAge)) * 0.5;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vA;
      varying float vAge;
      uniform float uOpacity;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float soft = smoothstep(0.5, 0.12, d);
        // 新烟偏白，老烟偏灰
        vec3 c = mix(vec3(0.98, 0.96, 0.93), vec3(0.72, 0.74, 0.78), vAge);
        gl_FragColor = vec4(c, soft * vA * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  })

  const points = new THREE.Points(geo, mat)
  points.frustumCulled = false
  points.name = 'smokeTrail'

  let cursor = 0
  const api = {
    object: points,
    /** 在箭尾位置喷一撮烟 */
    emit(origin, count = 8, spread = 0.42) {
      for (let k = 0; k < count; k++) {
        const i = cursor % COUNT
        cursor++
        const a = Math.random() * Math.PI * 2
        const r = Math.random() * spread
        pos[i * 3] = origin.x + Math.cos(a) * r
        pos[i * 3 + 1] = origin.y + (Math.random() - 0.3) * 0.5
        pos[i * 3 + 2] = origin.z + Math.sin(a) * r
        vel[i * 3] = Math.cos(a) * (0.3 + Math.random() * 0.8)
        vel[i * 3 + 1] = 0.2 + Math.random() * 0.5
        vel[i * 3 + 2] = Math.sin(a) * (0.3 + Math.random() * 0.8)
        life[i] = MAX_LIFE * (0.6 + Math.random() * 0.5)
        ageAttr[i] = 0
      }
      geo.getAttribute('aAge').needsUpdate = true
    },
    update(dt) {
      const damp = Math.exp(-dt * 0.9)
      for (let i = 0; i < COUNT; i++) {
        if (life[i] <= 0) continue
        life[i] -= dt
        if (life[i] <= 0) {
          ageAttr[i] = 2
          pos[i * 3 + 1] = -999
          continue
        }
        pos[i * 3] += vel[i * 3] * dt
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt
        pos[i * 3 + 2] += vel[i * 3 + 2] * dt
        vel[i * 3] *= damp
        vel[i * 3 + 2] *= damp
        vel[i * 3 + 1] += 0.25 * dt
        ageAttr[i] = 1 - life[i] / MAX_LIFE
      }
      geo.getAttribute('position').needsUpdate = true
      geo.getAttribute('aAge').needsUpdate = true
    },
    reset() {
      for (let i = 0; i < COUNT; i++) {
        life[i] = 0
        ageAttr[i] = 2
        pos[i * 3 + 1] = -999
      }
      geo.getAttribute('position').needsUpdate = true
      geo.getAttribute('aAge').needsUpdate = true
    },
  }
  return api
}

/**
 * 台面积烟：发射台周围贴地滚开的一层浓烟，点火后慢慢膨胀变淡。
 */
export function createGroundSmoke() {
  const COUNT = 320
  const pos = new Float32Array(COUNT * 3)
  const seed = new Float32Array(COUNT)
  for (let i = 0; i < COUNT; i++) {
    const a = Math.random() * Math.PI * 2
    const r = 1.6 + Math.random() * 6.4
    pos[i * 3] = Math.cos(a) * r
    pos[i * 3 + 1] = 0.2 + Math.random() * 1.6
    pos[i * 3 + 2] = Math.sin(a) * r
    seed[i] = Math.random()
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))

  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSpread: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uSpread;
      varying float vA;
      void main() {
        vec3 p = position;
        p.xz *= 1.0 + uSpread * 0.9;
        p.y += sin(uTime * 0.7 + aSeed * 6.28) * 0.4 + uSpread * 1.2;
        vA = uAlpha;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (70.0 + 90.0 * aSeed) * (400.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vA;
      uniform float uAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float soft = smoothstep(0.5, 0.1, d);
        gl_FragColor = vec4(0.93, 0.92, 0.90, soft * vA);
      }
    `,
    transparent: true,
    depthWrite: false,
  })

  const points = new THREE.Points(geo, mat)
  points.frustumCulled = false
  points.name = 'groundSmoke'

  const api = {
    object: points,
    set({ alpha, spread, time }) {
      if (alpha !== undefined) mat.uniforms.uAlpha.value = alpha
      if (spread !== undefined) mat.uniforms.uSpread.value = spread
      if (time !== undefined) mat.uniforms.uTime.value = time
    },
  }
  return api
}
'''

s = s.replace("// ==================== 出口 ====================", smoke_code + "\n// ==================== 出口 ====================")

open(p, "w", encoding="utf-8").write(s)
print("patched flame + smoke")

