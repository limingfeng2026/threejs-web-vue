<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import * as THREE from 'three'
import TWEEN from '@tweenjs/tween.js'
import SceneView from '@/components/SceneView/index.js'
import { createTempleModel } from './model.js'

const container = ref(null)

let sceneView = null
let scene = null
let camera = null
let model = null

// 建筑比人物大得多，注视点要抬到屋身中段，否则整座庙会贴在画面底部
const viewTarget = new THREE.Vector3(0, 4.6, 0)

const VIEWS = [
  { key: 'quarter', label: '3/4', pos: { x: 17, y: 11.5, z: 20 } },
  { key: 'front', label: '正视', pos: { x: 0, y: 7.2, z: 27 } },
  { key: 'side', label: '侧视', pos: { x: 26, y: 6.4, z: 0.5 } },
  { key: 'top', label: '俯视', pos: { x: 0.4, y: 27, z: 6 } },
]
const activeView = ref('quarter')

const setView = (v) => {
  if (!sceneView || !camera) return
  activeView.value = v.key
  sceneView.thingAnimate(camera.position, v.pos, 850, null, TWEEN.Easing.Cubic.InOut)
}

onMounted(() => {
  sceneView = new SceneView(container.value, {
    mode: '',
    bgColor: 0xe7e1d5,
    environment: true,
    environmentIntensity: 0.45,
    shadowMapEnabled: true,
    floor: { enabled: true, color: 0xd8d0c0, width: 260, height: 260, roughness: 0.94 },
    floorReflection: { enabled: false },
    fog: { enabled: false },
    hemiLight: { enabled: true, skyColor: 0xe6edf6, groundColor: 0xbcab90, intensity: 0.7 },
    ambLight: { enabled: true, color: 0xffffff, intensity: 0.18 },
    dirLight: {
      enabled: true,
      color: 0xfff0d6,
      intensity: 5.2,
      position: { x: 13, y: 17, z: 11 },
      castShadow: true,
      shadowCameraLeft: -26,
      shadowCameraRight: 26,
      shadowCameraTop: 26,
      shadowCameraBottom: -26,
      shadowCameraNear: 1,
      shadowCameraFar: 90,
      shadowRadius: 3.2,
      shadowCameraMapSize: { width: 2048, height: 2048 },
      normalBias: 0.03,
      bias: -0.0006,
    },
    control: {
      type: 'orbit',
      enableDamping: true,
      dampingFactor: 0.07,
      minDistance: 12,
      maxDistance: 70,
      // 不做极性角限制，俯视绕到顶也不卡
      minPolarAngle: 0,
      maxPolarAngle: Math.PI,
      enablePan: true,
    },
    postProcessing: {
      enabled: true,
      bloom: { enabled: false },
      gtao: { enabled: false },
      vignette: { enabled: true },
    },
  })

  scene = sceneView.scene
  camera = sceneView.camera

  // 参考图是米色纸面上的图纸；场景也走"纸上建筑"的浅色棚拍，别用深空蓝
  scene.background = new THREE.Color(0xe7e1d5)

  // 侧后方补一盏冷光，把屋顶右坡从阴影里拉回来
  const fill = new THREE.DirectionalLight(0xbcd3ec, 1.6)
  fill.position.set(-14, 9, -10)
  scene.add(fill)

  model = createTempleModel()
  scene.add(model)

  camera.fov = 36
  camera.position.set(VIEWS[0].pos.x, VIEWS[0].pos.y, VIEWS[0].pos.z)
  camera.updateProjectionMatrix()

  if (sceneView.controls) {
    sceneView.controls.target.copy(viewTarget)
    sceneView.controls.rotateSpeed = 0.55
    sceneView.controls.zoomSpeed = 0.6
    sceneView.controls.update()
  }
  camera.lookAt(viewTarget)

  sceneView.start()
})

onUnmounted(() => {
  TWEEN.removeAll()
  if (sceneView) {
    sceneView.clear()
    sceneView = null
  }
  scene = null
  camera = null
  model = null
})
</script>

<template>
  <div class="house-scene">
    <div ref="container" class="stage"></div>

    <aside class="info-card">
      <h3 class="info-title">广仁王庙大殿</h3>
      <p class="info-sub">建筑三视图 → 程序化 Three.js 模型</p>
      <div class="info-tags">
        <span>唐代木构</span>
        <span>单檐悬山</span>
        <span>飞檐起翘</span>
      </div>
      <ul class="info-list">
        <li>体块：台基 / 墙身 / 铺作层 / 双坡屋面 / 正脊</li>
        <li>标识件：鸱吻、板门门簪、直棂窗、博风板、瓦垄</li>
        <li>单图盲区：瓦当纹样与内部梁架不可见，未虚构</li>
      </ul>
    </aside>

    <div class="view-bar">
      <button
        v-for="v in VIEWS"
        :key="v.key"
        class="view-btn"
        :class="{ active: activeView === v.key }"
        @click="setView(v)"
      >
        {{ v.label }}
      </button>
    </div>

    <div class="hint">左键旋转 · 右键平移 · 滚轮缩放</div>
  </div>
</template>

<style lang="scss" scoped>
.house-scene {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #e7e1d5;

  .stage {
    width: 100%;
    height: 100%;
  }

  .info-card {
    position: absolute;
    left: 20px;
    top: 20px;
    width: 262px;
    padding: 16px 18px;
    border-radius: 14px;
    background: rgba(252, 250, 245, 0.82);
    border: 1px solid rgba(120, 96, 66, 0.2);
    box-shadow: 0 8px 24px rgba(84, 66, 44, 0.12);
    backdrop-filter: blur(8px);
    color: #3b3227;
    pointer-events: none;
  }

  .info-title {
    font-size: 17px;
    font-weight: 600;
    letter-spacing: 1px;
    color: #2f2619;
  }

  .info-sub {
    margin-top: 4px;
    font-size: 12px;
    color: #7d6c56;
  }

  .info-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 10px 0 12px;

    span {
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 999px;
      color: #7a4a34;
      background: rgba(176, 116, 60, 0.12);
      border: 1px solid rgba(176, 116, 60, 0.22);
    }
  }

  .info-list {
    font-size: 11.5px;
    line-height: 1.75;
    color: #6c5c47;
    padding-left: 14px;
    list-style: disc;

    li::marker {
      color: #a8784e;
    }
  }

  .view-bar {
    position: absolute;
    right: 20px;
    bottom: 22px;
    display: flex;
    gap: 8px;
  }

  .view-btn {
    min-width: 54px;
    height: 32px;
    padding: 0 12px;
    border-radius: 9px;
    font-size: 12px;
    color: #4c4030;
    background: rgba(252, 250, 245, 0.86);
    border: 1px solid rgba(120, 96, 66, 0.24);
    cursor: pointer;
    transition: all 0.18s ease;

    &:hover {
      color: #2f2619;
      border-color: rgba(120, 96, 66, 0.5);
    }

    &.active {
      color: #fff9ef;
      background: rgba(150, 80, 58, 0.85);
      border-color: rgba(120, 60, 40, 0.9);
    }
  }

  .hint {
    position: absolute;
    left: 20px;
    bottom: 22px;
    font-size: 11px;
    color: #8b7a63;
    letter-spacing: 0.4px;
  }
}

@media (max-width: 768px) {
  .house-scene {
    .info-card {
      width: calc(100% - 24px);
      left: 12px;
      top: 12px;
      padding: 12px 14px;
    }

    .info-list {
      display: none;
    }

    .view-bar {
      right: 12px;
      bottom: 14px;
      flex-wrap: wrap;
      justify-content: flex-end;
    }

    .hint {
      display: none;
    }
  }
}
</style>
