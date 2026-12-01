<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import * as THREE from 'three'
import TWEEN from '@tweenjs/tween.js'
import SceneView from '@/components/SceneView/index.js'
import { createDetectiveKidModel } from './model.js'

const container = ref(null)

let sceneView = null
let scene = null
let camera = null
let model = null

// 视角预设：只切相机位，不做任何自转
const viewTarget = new THREE.Vector3(0, 1.72, 0)

const VIEWS = [
  { key: 'front', label: '正面', pos: { x: 0.15, y: 2.05, z: 8.6 } },
  { key: 'quarter', label: '3/4', pos: { x: 5.4, y: 2.35, z: 6.6 } },
  { key: 'side', label: '侧面', pos: { x: 8.6, y: 2.1, z: 0.3 } },
  { key: 'rear', label: '背面', pos: { x: 0.1, y: 2.15, z: -8.6 } },
]
const activeView = ref('front')

const setView = (v) => {
  if (!sceneView || !camera) return
  activeView.value = v.key
  sceneView.thingAnimate(camera.position, v.pos, 900, null, TWEEN.Easing.Cubic.InOut)
}

onMounted(() => {
  sceneView = new SceneView(container.value, {
    mode: '',
    bgColor: 0x0d1014,
    environment: true,
    environmentIntensity: 0.62,
    shadowMapEnabled: true,
    floor: { enabled: true, color: 0x14171c, width: 240, height: 240, roughness: 0.96 },
    floorReflection: { enabled: false },
    fog: { enabled: false },
    hemiLight: { enabled: true, skyColor: 0x93aac9, groundColor: 0x2b2218, intensity: 0.4 },
    ambLight: { enabled: true, color: 0xffffff, intensity: 0.15 },
    dirLight: {
      enabled: true,
      color: 0xfff2dd,
      intensity: 5.4,
      position: { x: 3.4, y: 6.4, z: 4.8 },
      castShadow: true,
      shadowCameraLeft: -5,
      shadowCameraRight: 5,
      shadowCameraTop: 5,
      shadowCameraBottom: -5,
      shadowCameraNear: 0.5,
      shadowCameraFar: 40,
      shadowRadius: 2.6,
      shadowCameraMapSize: { width: 2048, height: 2048 },
      normalBias: 0.015,
      bias: -0.0003,
    },
    control: {
      type: 'orbit',
      enableDamping: true,
      dampingFactor: 0.075,
      minDistance: 4.4,
      maxDistance: 16,
      // 极性角不做限制：上下随便转到顶，不再在半球边界卡住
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

  // 背景改纯色棚拍：HDR 天空会把人物丢进户外，反光也偏蓝
  scene.background = new THREE.Color(0x0d1014)

  // 三点布光：主光（暖）+ 侧补光（冷）+ 背后轮廓光；光比拉开才有体积，不然全平
  const fill = new THREE.DirectionalLight(0xa8c4e6, 1.5)
  fill.position.set(-4.2, 2.6, 3.6)
  scene.add(fill)

  const rim = new THREE.DirectionalLight(0xffe9c6, 2.4)
  rim.position.set(-1.8, 4.6, -4.6)
  scene.add(rim)

  model = createDetectiveKidModel()
  scene.add(model)

  // 长焦视角：fov 34 比默认广角更贴近人像镜头，头不会鼓成气球
  camera.fov = 34
  camera.position.set(VIEWS[0].pos.x, VIEWS[0].pos.y, VIEWS[0].pos.z)
  camera.updateProjectionMatrix()

  if (sceneView.controls) {
    sceneView.controls.target.copy(viewTarget)
    sceneView.controls.rotateSpeed = 0.6
    sceneView.controls.zoomSpeed = 0.55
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
  <div class="character-scene">
    <div ref="container" class="stage"></div>

    <aside class="info-card">
      <h3 class="info-title">侦探男孩</h3>
      <p class="info-sub">参考图 → 程序化 Three.js 模型</p>
      <div class="info-tags">
        <span>chibi 2.6 头身</span>
        <span>纯代码几何</span>
        <span>三视图参考</span>
      </div>
      <ul class="info-list">
        <li>体块：头 / 帽 / 风衣 / 四肢 / 鞋 六组宏观件</li>
        <li>标识件：毡帽帽冠与帽带、双排扣、腰带、蓝帆布鞋白鞋头</li>
        <li>单图盲区：手指做成连体手套，鞋底保持平整</li>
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

    <div class="hint">左键旋转 · 滚轮缩放</div>
  </div>
</template>

<style lang="scss" scoped>
.character-scene {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: radial-gradient(circle at 50% 40%, #171c24 0%, #0a0d11 62%, #05070a 100%);

  .stage {
    width: 100%;
    height: 100%;
  }

  .info-card {
    position: absolute;
    left: 20px;
    top: 20px;
    width: 268px;
    padding: 16px 18px;
    border-radius: 14px;
    background: rgba(16, 20, 26, 0.72);
    border: 1px solid rgba(122, 168, 214, 0.18);
    backdrop-filter: blur(8px);
    color: #d8e2ee;
    pointer-events: none;
  }

  .info-title {
    font-size: 17px;
    font-weight: 600;
    letter-spacing: 0.5px;
    color: #eef5ff;
  }

  .info-sub {
    margin-top: 4px;
    font-size: 12px;
    color: #8fa4bb;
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
      color: #a9c8e6;
      background: rgba(96, 148, 196, 0.14);
      border: 1px solid rgba(96, 148, 196, 0.22);
    }
  }

  .info-list {
    font-size: 11.5px;
    line-height: 1.75;
    color: #9aaec4;
    padding-left: 14px;
    list-style: disc;

    li::marker {
      color: #4f7ea8;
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
    min-width: 52px;
    height: 32px;
    padding: 0 12px;
    border-radius: 9px;
    font-size: 12px;
    color: #b7cbe0;
    background: rgba(20, 26, 34, 0.78);
    border: 1px solid rgba(122, 168, 214, 0.22);
    cursor: pointer;
    transition: all 0.18s ease;

    &:hover {
      color: #e8f2ff;
      border-color: rgba(122, 168, 214, 0.5);
    }

    &.active {
      color: #eaf6ff;
      background: rgba(64, 120, 172, 0.5);
      border-color: rgba(140, 196, 246, 0.6);
    }

    &.ghost {
      min-width: 76px;
      opacity: 0.76;
    }
  }

  .hint {
    position: absolute;
    left: 20px;
    bottom: 22px;
    font-size: 11px;
    color: #5f7791;
    letter-spacing: 0.4px;
  }
}

@media (max-width: 768px) {
  .character-scene {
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
