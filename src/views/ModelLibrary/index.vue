<template>
  <div class="ml-stage">
    <div ref="container" class="ml-canvas"></div>

    <header class="ml-head">
      <p class="eyebrow">MODEL LIBRARY · GLB SHOWCASE</p>
      <h1>{{ t('modelLibrary.title') }}</h1>
      <p class="ml-meta">{{ t('modelLibrary.meta') }}</p>
    </header>

    <p class="ml-tip">{{ t('modelLibrary.hint') }}</p>

    <transition name="fade">
      <div v-if="loading" class="ml-loading">
        <span class="ring"></span>
        <em>{{ t('modelLibrary.loading') }} {{ progress }}%</em>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import * as THREE from 'three'
import SceneView from '@/components/SceneView/index.js'

const { t } = useI18n()

const container = ref(null)
const loading = ref(true)
const progress = ref(0)

let sceneView = null
let alive = true

const MODEL_URL = `${import.meta.env.BASE_URL}models/model-library/library-model-01.glb`

const options = {
  bgColor: 0x1b1f27,
  environment: false,
  shadowMapEnabled: true,
  camera: { fov: 35, near: 0.1, far: 1000 },
  floor: { enabled: false },
  ambLight: { enabled: true, color: 0xc9d4e0, intensity: 0.65 },
  hemiLight: { enabled: true, intensity: 0.55 },
  dirLight: { enabled: true, color: 0xffffff, intensity: 2.6, position: new THREE.Vector3(6, 9, 7) },
  fog: { enabled: false },
  control: {
    type: 'orbit',
    enabled: true,
    enableDamping: true,
    dampingFactor: 0.18,
    autoRotate: false,
    autoRotateSpeed: 0.55,
    minDistance: 0.1,
    maxDistance: 400,
  },
  renderer: { antialias: true },
  postProcessing: {
    enabled: true,
    smaa: { enabled: true },
    gtao: { enabled: false },
    bloom: { enabled: true, strength: 0.22, radius: 0.4, threshold: 1.05 },
  },
}

onMounted(() => {
  sceneView = new SceneView(container.value, options)
  const { camera, controls } = sceneView

  // 载入后按包围盒自动取景，任意尺寸模型都能完整入镜
  const fitModel = (root) => {
    const box = new THREE.Box3().setFromObject(root)
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())
    const maxSide = Math.max(size.x, size.y, size.z) || 1
    root.position.x -= center.x
    root.position.z -= center.z
    root.position.y -= box.min.y

    const radius = maxSide * 0.5
    const fov = (camera.fov * Math.PI) / 180
    const dist = (radius / Math.sin(fov / 2)) * 1.35
    camera.near = Math.max(0.01, dist / 800)
    camera.far = dist * 24
    camera.updateProjectionMatrix()
    camera.position.set(dist * 0.68, dist * 0.44, dist * 0.68)
    controls.target.set(0, size.y * 0.46, 0)
    controls.minDistance = dist * 0.3
    controls.maxDistance = dist * 4
    controls.update()

    // 圆形展台：模型已落到 y=0，展台顶面也定在 y=0
    const pRadius = Math.max(size.x, size.z) * 0.62
    const thick = Math.max(size.y * 0.05, maxSide * 0.01)
    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(pRadius, pRadius * 0.96, thick, 72),
      new THREE.MeshStandardMaterial({ color: 0x3a4150, metalness: 0.42, roughness: 0.26 })
    )
    platform.name = 'ml_platform'
    platform.position.y = -thick / 2
    platform.receiveShadow = true
    sceneView.scene.add(platform)

    // 展台顶面叠一层圆形反射，跟随展台尺寸自动裁圆
    sceneView.addFloorReflection(platform, {
      shape: 'circle',
      color: 0xa9c0dd,
      reflectStrength: 1.0,
      fresnelPower: 0.7,
      blur: 0.35,
      edgeFade: 0.18,
      textureSize: 768,
      reflectGap: Math.max(pRadius * 0.002, 0.001),
    })


  }

  sceneView.loadGLB(
    MODEL_URL,
    (gltf) => {
      if (!alive) return
      const root = gltf.scene
      root.traverse((obj) => {
        if (!obj.isMesh) return
        obj.castShadow = true
        obj.receiveShadow = true
        obj.frustumCulled = false
        if (obj.material?.map) obj.material.map.anisotropy = 8
      })
      sceneView.scene.add(root)
      fitModel(root)
      loading.value = false
    },
    (xhr, p) => {
      progress.value = p
    },
    () => {
      if (alive) loading.value = false
    }
  )

  sceneView.start()
})

onBeforeUnmount(() => {
  alive = false
  if (sceneView) {
    sceneView.clear()
    sceneView = null
  }
})
</script>

<style scoped>
.ml-stage {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: #14171e;
}
.ml-canvas {
  position: absolute;
  inset: 0;
}
.ml-head {
  position: absolute;
  top: 28px;
  left: 34px;
  z-index: 2;
  pointer-events: none;
}
.eyebrow {
  margin: 0 0 6px;
  font-size: 11px;
  letter-spacing: 0.24em;
  color: #6f7a8c;
  text-transform: uppercase;
}
.ml-head h1 {
  margin: 0;
  font-size: 26px;
  font-weight: 500;
  letter-spacing: 0.12em;
  color: #e8edf5;
}
.ml-meta {
  margin: 10px 0 0;
  max-width: 420px;
  font-size: 12px;
  line-height: 1.7;
  color: #8b95a6;
}
.ml-tip {
  position: absolute;
  right: 28px;
  bottom: 22px;
  z-index: 2;
  margin: 0;
  font-size: 11px;
  letter-spacing: 0.12em;
  color: #5a6577;
  pointer-events: none;
}
.ml-loading {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  background: #14171e;
}
.ml-loading em {
  font-style: normal;
  font-size: 12px;
  letter-spacing: 0.2em;
  color: #7b8698;
}
.ring {
  width: 34px;
  height: 34px;
  border: 2px solid rgba(140, 160, 190, 0.2);
  border-top-color: #93a6c0;
  border-radius: 50%;
  animation: spin 0.9s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.fade-leave-active {
  transition: opacity 0.45s ease;
}
.fade-leave-to {
  opacity: 0;
}
</style>