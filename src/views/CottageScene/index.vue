<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import * as THREE from 'three'
import SceneView from '@/components/SceneView/index.js'
import { createSky, createCottageWorld, createClouds } from './model.js'

const container = ref(null)

let sceneView = null
let scene = null
let camera = null
let controls = null
let sky = null
let clouds = null

const errText = ref('')
let elapsed = 0

// 参考图是手机仰拍：房子压在下三分之一，天空占大半
const CAM_START = { x: 3.0, y: 6.2, z: 25.5 }
const VIEW_TARGET = new THREE.Vector3(1.0, 5.4, 0)

onMounted(() => {
  sceneView = new SceneView(container.value, {
    mode: '',
    bgColor: 0xa9c3dd,
    environment: false,
    shadowMapEnabled: true,
    floor: { enabled: false },
    floorReflection: { enabled: false },
    hemiLight: { enabled: true, skyColor: 0xc4d9f2, groundColor: 0x7b7365, intensity: 0.95 },
    ambLight: { enabled: true, color: 0xe3ecf7, intensity: 0.36 },
    dirLight: {
      enabled: true,
      color: 0xfff4e3,
      intensity: 2.35,
      position: { x: 11, y: 17, z: 15 },
      castShadow: true,
      shadowCameraLeft: -34,
      shadowCameraRight: 34,
      shadowCameraTop: 40,
      shadowCameraBottom: -12,
      shadowCameraNear: 1,
      shadowCameraFar: 120,
      shadowRadius: 3,
      shadowCameraMapSize: { width: 2048, height: 2048 },
      normalBias: 0.04,
      bias: -0.0008,
    },
    control: {
      type: 'orbit',
      enableDamping: true,
      dampingFactor: 0.08,
      minDistance: 4,
      maxDistance: 260,
      minPolarAngle: 0,
      maxPolarAngle: Math.PI,
      enablePan: true,
      autoRotate: false,
    },
    postProcessing: {
      enabled: true,
      bloom: { enabled: false },
      gtao: { enabled: false },
      vignette: { enabled: true },
    },
  })

  if (sceneView.renderer) sceneView.renderer.toneMappingExposure = 1.0
  scene = sceneView.scene
  camera = sceneView.camera
  controls = sceneView.controls
  // 天空由天穹 shader 提供，背景色只做兜底
  scene.background = new THREE.Color(0xa9c3dd)

  sky = createSky()
  sky.renderOrder = -1
  scene.add(sky)

  // 三面片云朵：站在院子仰头能看到几团积云，缓慢横向漂移
  clouds = createClouds()
  scene.add(clouds)

  const world = createCottageWorld()
  scene.add(world)

  // 正面补光：太阳在屋后逆光，正立面靠这点天光看着不闷
  const fill = new THREE.DirectionalLight(0xdde9ff, 0.7)
  fill.position.set(3, 7, 24)
  scene.add(fill)

  camera.fov = 46
  camera.position.set(CAM_START.x, CAM_START.y, CAM_START.z)
  camera.updateProjectionMatrix()

  controls.target.copy(VIEW_TARGET)
  controls.rotateSpeed = 0.5
  controls.zoomSpeed = 0.6
  controls.enablePan = true
  controls.minPolarAngle = 0
  controls.maxPolarAngle = Math.PI
  controls.update()

  sceneView.animateCallback = (dt) => {
    try {
      const step = Math.min(dt || 0, 0.05)
      elapsed += step
      if (sky) {
        sky.material.uniforms.uTime.value = elapsed
        sky.position.copy(camera.position)
      }
      // 云朵：横向缓慢往返漂移（不是单向跑掉），shader 里的絮边也在轻微生长
      if (clouds) {
        clouds.children.forEach((puff) => {
          const u = puff.userData
          puff.position.x = u.baseX + Math.sin(elapsed * 0.03 + u.phase) * 7 + elapsed * u.speed * 0.25
          puff.children.forEach((m) => {
            m.material.uniforms.uTime.value = elapsed
            m.material.uniforms.uCenter.value.copy(puff.position)
          })
        })
      }
    } catch (e) {
      errText.value = e && e.message ? e.message : String(e)
      console.error(e)
    }
  }

  sceneView.start()
})

onUnmounted(() => {
  if (sceneView) {
    sceneView.clear()
    sceneView = null
  }
  scene = camera = controls = sky = clouds = null
})
</script>

<template>
  <div class="cottage-scene">
    <div ref="container" class="stage"></div>

    <aside class="tag">
      <span class="dot"></span>
      老家小楼 · 实景还原
      <em>云层自动漂移</em>
    </aside>

    <div class="hint">拖拽环视 · 滚轮缩放 · 右键平移</div>

    <div v-if="errText" class="err-bar">{{ errText }}</div>
  </div>
</template>

<style lang="scss" scoped>
.cottage-scene {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #a9c3dd;

  .stage {
    width: 100%;
    height: 100%;
  }

  .tag {
    position: absolute;
    left: 18px;
    top: 16px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 13px;
    border-radius: 999px;
    font-size: 12.5px;
    color: #f2f6fb;
    letter-spacing: 0.5px;
    background: rgba(16, 26, 38, 0.42);
    border: 1px solid rgba(255, 255, 255, 0.16);
    backdrop-filter: blur(8px);
    pointer-events: none;

    .dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #7ec8ff;
      box-shadow: 0 0 8px rgba(126, 200, 255, 0.8);
    }

    em {
      font-style: normal;
      font-size: 11px;
      color: #9fb6cd;
    }
  }

  .hint {
    position: absolute;
    left: 20px;
    bottom: 18px;
    font-size: 11px;
    color: rgba(255, 255, 255, 0.62);
    letter-spacing: 0.4px;
    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
  }

  .err-bar {
    position: absolute;
    left: 50%;
    top: 14px;
    transform: translateX(-50%);
    max-width: 80%;
    padding: 6px 12px;
    border-radius: 8px;
    font-size: 12px;
    color: #ffd7d7;
    background: rgba(110, 20, 20, 0.85);
    border: 1px solid rgba(255, 120, 120, 0.5);
  }
}

@media (max-width: 768px) {
  .cottage-scene {
    .hint {
      display: none;
    }
  }
}
</style>
