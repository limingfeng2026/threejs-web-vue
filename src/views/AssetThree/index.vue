<template>
  <div class="asset-three-view">
    <div ref="views" class="asset-three-container"></div>

    <!-- 大屏看板：标题 + 左右数据卡，公共组件 -->
    <big-screen-hud
      :title="$t('assetThree.hud.title')"
      :subtitle="$t('assetThree.hud.subtitle')"
      :left-cards="hudLeftCards"
      :right-cards="hudRightCards"
      :status-items="hudStatus"
    />

    <!-- 区域点击后的列表卡片 -->
    <asset-list-card
      ref="assetCard"
      :visible="assetCardVisible"
      :title="assetCardTitle"
      :list="assetList"
      :theme-color="cardThemeColor"
      :side="cardSide"
      @close="closeAssetCard"
    />

    <!-- 选中区域：中心准星 + 连到卡片底部的引线（屏幕空间叠层，不遮挡交互） -->
    <svg v-show="linkVisible" class="region-link-layer">
      <path
        ref="linkPathEl"
        class="link-line"
        :stroke="linkColor"
        :style="{ '--lc': linkColor }"
      />
      <g ref="linkStarEl" :stroke="linkColor" :fill="linkColor">
        <circle class="link-ring" r="15" />
        <circle class="link-pulse" r="15" />
        <line x1="-23" y1="0" x2="-10" y2="0" />
        <line x1="10" y1="0" x2="23" y2="0" />
        <line x1="0" y1="-23" x2="0" y2="-10" />
        <line x1="0" y1="10" x2="0" y2="23" />
        <circle r="2.8" stroke="none" />
      </g>
      <circle ref="linkAnchorEl" class="link-anchor" r="3.4" :fill="linkColor" />
    </svg>

    <!-- 返回外景：只在内部场景显示 -->
    <transition name="back-fade">
      <button v-if="viewMode === 'inside'" type="button" class="back-btn" :title="$t('common.back')" @click="leaveInnerScene">
        <i class="back-arrow"></i>
        <span>{{ $t('common.back') }}</span>
      </button>
    </transition>

    <!-- 全屏按钮 -->
    <div class="fullscreen-btn-wrapper">
      <button
        type="button"
        class="fs-btn"
        :class="{ 'is-active': isFullscreen }"
        :title="isFullscreen ? $t('assetThree.exitFullscreen') : $t('assetThree.fullscreen')"
        @click="toggleFullscreen"
      >
        <i class="fs-corner tl"></i>
        <i class="fs-corner tr"></i>
        <i class="fs-corner bl"></i>
        <i class="fs-corner br"></i>
        <span class="fs-sweep"></span>
        <el-icon class="fs-icon"><FullScreen /></el-icon>
      </button>
    </div>

    <!-- 路径绘制工具：pathToolVisible 控制面板，pathLineVisible 控制路径线显示  && viewMode === 'inside' -->
    <div class="path-tool-wrapper" v-show="showPathTool">
      <el-button size="small" :type="pathToolVisible ? 'primary' : ''" @click="togglePathTool">{{ $t('assetThree.pathTool') }}</el-button>
      <div v-if="pathToolVisible" class="path-tool-panel">
        <div class="path-tool-tip">{{ $t('assetThree.pathTip') }}</div>
        <div class="path-tool-count"><i18n-t keypath="assetThree.pathCount" tag="span" scope="global"><template #n><b>{{ pathPointCount }}</b></template></i18n-t></div>
        <div class="path-tool-actions">
          <el-button size="small" :disabled="!pathPointCount" @click="pathToolUndo">{{ $t('assetThree.undo') }}</el-button>
          <el-button size="small" :disabled="!pathPointCount" @click="pathToolClear">{{ $t('assetThree.clear') }}</el-button>
          <el-button size="small" @click="togglePathLine">{{ pathLineVisible ? $t('assetThree.hideLine') : $t('assetThree.showLine') }}</el-button>
          <el-button size="small" type="primary" @click="pathToolExport">{{ $t('assetThree.exportJson') }}</el-button>
        </div>
      </div>
    </div>

    <!-- 左下角坐标面板：showCameraInfo 为 false 即隐藏 -->
    <div v-if="showCameraInfo && cameraInfo" class="cam-info">
      <pre>{{ cameraInfo }}</pre>
    </div>

    <!-- 加载遮罩（科技感，独立组件） -->
    <loading-overlay
      :visible="showLoading"
      :progress="progress"
      :title="$t('assetThree.loadingTitle')"
      :text="$t('assetThree.loadingText')"
    />
  </div>
</template>

<script>
import SceneView from '@/components/SceneView/index.js'
import * as THREE from 'three'
import { ElMessage } from 'element-plus'
import { applyFloorTileShader as attachFloorShader } from './shader'
import PathDrawTool from './PathDrawTool'
import RegionPlane from './RegionPlane'
import AssetListCard from './AssetListCard.vue'
import LoadingOverlay from './LoadingOverlay.vue'
// 大屏看板：公共组件，其他页面直接 import 就能复用
import BigScreenHud from '@/components/BigScreenHud/index.vue'
// 区域数据（点位 / shader 配置 / 资产）统一放 regionConfig.js
import { REGION_CONFIG } from './regionConfig'
// 程序化天空 / 环境贴图（渐变 + 云 + PMREM）统一放 environment.js
import { buildSkyEnvironment } from './environment'
// 外部初始场景（圆柱传送门），背景与环境贴图复用内层场景，不重建
import { createPortalScene, createSatelliteGround, createSatellitePatch, skyCube } from './outerScene'
import { buildStreetTrees } from './trees'

const MODEL_URL = '/source/glb/scene/2-19楼.glb'
// 外景三个模型：两栋楼 + 中轴广场地面，同一套坐标直接叠放
const OUTER_MODELS = [
  // { url: '/source/glb/scene/ground.glb', label: '地面' },
  { url: '/source/glb/scene/tower1.glb', label: '1栋' },
  { url: '/source/glb/scene/tower2.glb', label: '2栋' }
]
// 单栋微调（世界方向：dx 正为右、dz 正为前/相机方向），两侧对称就填 ±同一个数
const TOWER_SHIFT = {
  '1栋': { dx: -25, dz: -10 },
  '2栋': { dx: 10, dz: -6 }
}
// 外景落位机位（相机 + 目标点），楼体朝向也按它转正，改这里两处一起生效
const OUTSIDE_HOME = {
  x: -174.8,
  y: 89.4,
  z: 241.0,
  tx: -58.2,
  ty: 0,
  tz: -11.0
}
// 开场落点：在落位机位方向退 1.7 倍、再抬高，数值已离线算好写死
const OUTSIDE_START = { x: -297.2, y: 215.5, z: 409.7 }
// 外景相机裁剪与操作范围（distance 291.7 推出来的固定值）
const OUTSIDE_CAMERA = { near: 5.8, far: 5000, minDistance: 0.5, maxDistance: 583.4, panLimit: 1166.8 }
// 内景收回紧凑值
const INNER_CAMERA = { near: 0.5, far: 5000, minDistance: 1, maxDistance: 100, panLimit: 30 }
export default {
  name: 'AssetThree',
  components: { AssetListCard, LoadingOverlay, BigScreenHud },
  data() {
    return {
      progress: 0,
      showLoading: true,
      isFullscreen: false,
      pathToolVisible: false,
      pathLineVisible: true,
      pathPointCount: 0,
      assetCardVisible: false,
      assetCardTitle: '',
      assetList: [],
      cardThemeColor: '#5ef2ff',
      cardSide: 'left',
      activeRegionId: '',
      linkVisible: false,
      linkColor: '#5ef2ff',
      showPathTool: false,
      viewMode: 'outside',
      showCameraInfo: true,
      cameraInfo: ''
    }
  },
  created() {
    this.sceneView = null
    this.pathTool = null
    this.tower2 = null
    this.regionPlanes = []
    this.hoveredPlane = null
    this.outlineColorSaved = null
    this.floorUniforms = null
    this.coldEnvRT = null
    this.skyTex = null
    this.darkenedFloorMaterials = new Set()
    this.linkWorld = null
    this.frameTasks = []
    this.innerScene = null
    this.outerScene = null
    this.portal = null
    this.innerPose = null
    this.tower = null
    this.towerLabels = []
    this._switching = false
    this._switchTimer = null
  },
  mounted() {
    window.addEventListener('fullscreenchange', this.onFullscreenChange)
    this.initScene()
  },
  beforeUnmount() {
    window.removeEventListener('fullscreenchange', this.onFullscreenChange)
    if (this._switchTimer) {
      clearTimeout(this._switchTimer)
      this._switchTimer = null
    }
    if (this._outerProgressTimer) {
      clearInterval(this._outerProgressTimer)
      this._outerProgressTimer = null
    }
    if (this.sceneView) {
      // 停掉每帧任务的统一回调，别让销毁后的场景还在被引用
      this.sceneView.animateCallback = null
      this.frameTasks.length = 0
      this.floorUniforms = null
      if (this.coldEnvRT) {
        this.coldEnvRT.dispose()
        this.coldEnvRT = null
      }
      if (this.skyTex) {
        this.skyTex.dispose()
        this.skyTex = null
      }
      if (this.pathTool) {
        this.pathTool.destroy()
        this.pathTool = null
      }
      if (this.regionPlanes.length) {
        this.stopRegionLink()
        this.stopOutlinePulse()
        this.applyOutline([], null)
        this.regionPlanes.forEach((item) => item.plane.destroy())
        this.regionPlanes = []
      }
      if (this.outerScene) {
        this.outerScene.traverse((obj) => {
          if (!obj.isMesh) return
          if (obj.geometry) obj.geometry.dispose()
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
          mats.forEach((m) => {
            if (!m) return
            if (m.map) m.map.dispose()
            if (m.alphaMap) m.alphaMap.dispose()
            if (m.emissiveMap && m.emissiveMap !== m.map) m.emissiveMap.dispose()
            m.dispose()
          })
        })
        this.outerScene.environment = null
        this.outerScene.background = null
        this.outerScene = null
        this.portal = null
      }
      this.sceneView.clear()
      this.sceneView = null
    }
  },
  // 看板数据全部从 regionConfig 现算，改区域/资产不用动这里
  computed: {
    hudStats() {
      const all = REGION_CONFIG.flatMap((r) => r.assets || [])
      const total = all.length
      const inUse = all.filter((a) => a.status === '使用中').length

      const typeMap = new Map()
      all.forEach((a) => typeMap.set(a.name, (typeMap.get(a.name) || 0) + 1))
      const byType = [...typeMap]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, value]) => ({ name, value }))

      const byRegion = REGION_CONFIG.map((r) => ({ name: r.title, value: (r.assets || []).length }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 4)
      const peak = Math.max(...byRegion.map((d) => d.value), 1)

      return {
        regions: REGION_CONFIG.length,
        total,
        inUse,
        idle: total - inUse,
        rate: total ? (inUse / total) * 100 : 0,
        byType,
        byRegion,
        spark: byRegion.map((d) => Math.round((d.value / peak) * 100)),
      }
    },
    hudLeftCards() {
      const t = this.$t
      const s = this.hudStats
      return [
        {
          type: 'kpi',
          label: t('assetThree.hud.assets'),
          hint: t('assetThree.hud.live'),
          value: s.total,
          unit: t('assetThree.hud.piece'),
          spark: s.spark,
        },
        { type: 'bars', label: t('assetThree.hud.byType'), data: s.byType },
        {
          type: 'list',
          label: t('assetThree.hud.byRegion'),
          data: s.byRegion.map((d) => ({ name: d.name, value: d.value, tag: t('assetThree.hud.piece') })),
        },
      ]
    },
    hudRightCards() {
      const t = this.$t
      const s = this.hudStats
      return [
        {
          type: 'gauge',
          label: t('assetThree.hud.occupancy'),
          value: Number(s.rate.toFixed(1)),
          digits: 1,
          total: 100,
          unit: '%',
          note: t('assetThree.hud.occupancyNote'),
        },
        {
          type: 'kpi',
          label: t('assetThree.hud.idle'),
          value: s.idle,
          unit: t('assetThree.hud.piece'),
          spark: s.spark.slice().reverse(),
        },
        { type: 'bars', label: t('assetThree.hud.regionRank'), data: s.byRegion, max: Math.max(...s.byRegion.map((d) => d.value), 1) },
      ]
    },
    hudStatus() {
      const t = this.$t
      return [
        { label: t('assetThree.hud.online'), value: '3D', tone: 'ok' },
        { label: t('assetThree.hud.regionUnit'), value: this.hudStats.regions },
      ]
    },
  },
  methods: {
    // 往每帧任务表里注册/替换一个任务（同 key 只留一份，重复调用不会叠加）
    addFrameTask(key, fn) {
      const tasks = this.frameTasks
      for (let i = 0; i < tasks.length; i++) {
        if (tasks[i].key === key) {
          tasks[i].fn = fn
          return
        }
      }
      tasks.push({ key, fn })
    },
    removeFrameTask(key) {
      const tasks = this.frameTasks
      for (let i = tasks.length - 1; i >= 0; i--) {
        if (tasks[i].key === key) tasks.splice(i, 1)
      }
    },
    // 初始化三维场景（统一走 SceneView 组件，禁止自建渲染层）
    initScene() {
      this.sceneView = new SceneView(this.$refs.views, {
        mode: '',
        bgColor: 0x071014,
        environment: false,
        backgroundIntensity: 0.45,
        shadowMapEnabled: true,
        shadowMapType: THREE.VSMShadowMap,
        camera: { fov: 45, near: 0.5, far: 5000 },
        floor: { enabled: true, color: 0x46545f },
        floorReflection: { enabled: true, reflectGap: 0.01, reflectStrength: 0.2 },
        geo: { center: [112.87056, 28.231781] },
        fog: { enabled: true, color: 0x143455, near: 10, far: 200 },
        ambLight: { enabled: false },
        hemiLight: { enabled: false },
        dirLight: {
          enabled: true,
          color: 0xf0f5ff,
          intensity: 2.5,
          position: { x: 220, y: 200, z: 0 },
          shadowCameraNear: 1,
          shadowCameraFar: 600,
          shadowCameraLeft: -45,
          shadowCameraRight: 45,
          shadowCameraTop: 45,
          shadowCameraBottom: -45,
          shadowRadius: 1,
          shadowIntensity: 1,
          normalBias: 0.02,
          bias: -0.0001,
          shadowCameraMapSize: { width: 2048, height: 2048 },
        },
        control: {
          enabled: true,
          type: 'map',
          enableDamping: true,
          dampingFactor: 0.8,
          zoomSpeed: 2,
          minDistance: 1,
          maxDistance: 100,
          maxPolarAngle: Math.PI / 2,
          panLimit: { enabled: true, min: { x: -30, z: -30 }, max: { x: 30, z: 30 } }
        },
        postProcessing: {
          enabled: true,
          msaa: { enabled: true },
          gtao: {
            enabled: false,
            radius: 1.5,
            thickness: 1.5,
            samples: 24,
            denoiseRadius: 5,
            denoiseSamples: 12,
            blendIntensity: 1.0
          },
          bloom: { enabled: false },
          vignette: { enabled: true },
          outline: {
            enabled: true,
            // 1:1 描边遮罩，低于 1 会被放大出台阶
            resolutionScale: 1,
            edgeThickness: 0.5,
            edgeStrength: 2.0
          }
        }
      })

      // 相机初始位等模型加载完、楼体尺寸定了再摆（见 initPortalScene）
      this.sceneView.camera.position.set(0, 12, 40)
      this.sceneView.controls.target.set(0, 6, 0)
      this.sceneView.controls.update()

      this.buildColdBlueEnvironment()
      this.applyFloorTileShader()
      this.loadAssetModel()
      this.sceneView.animateCallback = (delta) => {
        const tasks = this.frameTasks
        for (let i = 0; i < tasks.length; i++) tasks[i].fn(delta)
      }

      if (this.showCameraInfo) {
        let acc = 0
        this.frameTasks.push({
          fn: (delta) => {
            acc += delta
            if (acc < 0.1) return
            acc = 0
            const c = this.sceneView.camera.position
            const t = this.sceneView.controls.target
            this.cameraInfo =
              `camera  ${c.x.toFixed(1)}  ${c.y.toFixed(1)}  ${c.z.toFixed(1)}\n` +
              `target  ${t.x.toFixed(1)}  ${t.y.toFixed(1)}  ${t.z.toFixed(1)}`
          }
        })
      }
      this.sceneView.start()
      this.pathTool = new PathDrawTool(this.sceneView, {
        onChange: (points) => {
          this.pathPointCount = points.length
        }
      })
    },
    // 渐变 + PMREM 预过滤在 environment.js，这里挂 IBL 并把背景换成 source 天空盒
    buildColdBlueEnvironment() {
      const env = buildSkyEnvironment(this.sceneView)
      this.coldEnvRT = env.environmentRT
      this.skyTex = skyCube()
      const scene = this.sceneView.scene
      scene.background = this.skyTex
      scene.backgroundIntensity = 1
    },
    // 加载遮罩期间预热内景：走完整后处理管线渲一帧，编译与贴图上传一次做完
    warmupInnerScene() {
      const view = this.sceneView
      const scene = this.innerScene
      const pose = this.innerPose
      if (!view || !scene || !pose) return
      const cam = view.camera
      const savedPos = cam.position.clone()
      const savedTarget = view.controls.target.clone()
      // 临时把相机搬到内景机位，保证视锥覆盖房间主体
      cam.position.copy(pose.position)
      view.controls.target.copy(pose.target)
      cam.lookAt(pose.target)
      cam.updateMatrixWorld(true)
      try {
        if (view.composer) view.composer.render()
        else view.renderer.render(scene, cam)
      } catch (e) {
      }
      cam.position.copy(savedPos)
      view.controls.target.copy(savedTarget)
      cam.lookAt(savedTarget)
      cam.updateMatrixWorld(true)
    },
    // 加载单个外景模型：进度由虚拟计时器统一给，这里只等解析结果
    loadOuterModel(url) {
      const view = this.sceneView
      return new Promise((resolve, reject) => {
        view.loadGLB(
          url,
          (gltf) => resolve(gltf.scene),
          undefined,
          (err) => reject(err)
        )
      })
    },
    // 外景三栋与内景模型同时开拉：只发起一次，进度用虚拟计时器（三栋各占 1/3）
    startOuterLoad() {
      if (this._outerLoadPromise) return this._outerLoadPromise
      const n = OUTER_MODELS.length
      const fracs = OUTER_MODELS.map(() => 0)
      const targets = OUTER_MODELS.map(() => 0.88)
      const stopTicker = () => {
        if (this._outerProgressTimer) {
          clearInterval(this._outerProgressTimer)
          this._outerProgressTimer = null
        }
      }
      stopTicker()
      this._outerProgressTimer = setInterval(() => {
        let sum = 0
        for (let i = 0; i < n; i++) {
          // 每 120ms 逼近目标，慢爬不会一眼到底；解析完成后目标变 1，几拍就补满
          fracs[i] += (targets[i] - fracs[i]) * 0.12
          sum += fracs[i]
        }
        const done = sum / n
        // 内景下载占 0~55，外景这一段只从 55 往上走，取大值保证不倒退
        this.progress = Math.max(this.progress, Math.min(99, 55 + done * 45))
      }, 120)
      this._outerLoadPromise = Promise.all(
        OUTER_MODELS.map((m, i) =>
          this.loadOuterModel(m.url).then((model) => {
            model.name = `outer_${m.label}`
            // 真正解析完成（Draco 解完、scene 建好）才放行剩下那 12%
            targets[i] = 1
            return model
          })
        )
      ).then((models) => {
        fracs.forEach((v, i) => { fracs[i] = 1 })
        stopTicker()
        this.progress = Math.max(this.progress, 99)
        return models
      })
      return this._outerLoadPromise
    },
    // 按模型实际尺寸建外景：三个模型合成一组，整体转正、下沉对齐 19 层
    async initPortalScene() {
      const view = this.sceneView
      this.innerScene = view.scene
      const modelGroup = new THREE.Group()
      modelGroup.name = 'outerModels'
      try {
        // 三栋在 loadAssetModel 里就已经开始下了，这里只是等它们就位
        const models = await this.startOuterLoad()
        models.forEach((model) => modelGroup.add(model))
      } catch (e) {
        this.finishLoading(e)
        return
      }
      // 外景用 SceneView 的兄弟场景：渲染器 / 背景 / 环境贴图 / 后处理全部复用（楼体尺寸已在 createPortalScene 里写死）
      const built = createPortalScene(modelGroup, {
        view,
        rotationY: 154,
        offsetX: -60,
        offsetZ: -20,
        shifts: [
          { name: '1栋', ...TOWER_SHIFT['1栋'] },
          { name: '2栋', ...TOWER_SHIFT['2栋'] }
        ]
      })
      // 点 2 栋任意位置就进内景，1 栋只做背景
      this.outerScene = built.scene
      this.portal = built.portal
      this.tower2 = modelGroup.getObjectByName('outer_2栋') || null
      // 楼顶标签：原始屋顶中心 + 单栋位移，楼挪多少标签跟多少
      const TOWER_LABEL_Y = 58.2
      const towerLabels = [
        { text: '芯城科技园1栋', base: [-104.9, -41.9], shift: TOWER_SHIFT['1栋'] },
        { text: '芯城科技园2栋', base: [-15.1, 2.0], shift: TOWER_SHIFT['2栋'] }
      ]
      // 3ds 是 CSS3D 精灵，DOM 的 px 直接当世界单位，按落位机位 291m 下约 110px 宽取 0.3
      const TOWER_LABEL_SCALE = 0.3
      towerLabels.forEach((t) => {
        const label = view.createText({
          element: t.text,
          className: 'tower-label',
          type: '3ds',
          position: {
            x: t.base[0] + (t.shift.dx || 0),
            y: TOWER_LABEL_Y,
            z: t.base[1] + (t.shift.dz || 0)
          }
        })
        if (!label) return
        label.scale.setScalar(TOWER_LABEL_SCALE)
        built.scene.add(label)
        this.towerLabels.push(label)
      })
      // 入口层中心已在世界 y = 0，路径工具只需要地面基准高度
      this.tower = { bottomY: built.bottomY }
      // 楼体事件先挂上，进内景时卸掉、退回外景再挂回
      this.bindPortalEvents()
      this.setTowerLabelsVisible(true)
      // 立即切到外景（不做过渡），相机先停在更远更高的空中，再缓缓落到机位
      view.switchScene({ scene: this.outerScene, camera: view.camera, transition: false })
      const home = this.outsidePose()
      // 开场先停在更高更远的固定落点，再缓落到机位
      view.camera.position.set(OUTSIDE_START.x, OUTSIDE_START.y, OUTSIDE_START.z)
      view.controls.target.copy(home.target)
      // 默认 far 装不下整栋楼，镜头远近与操作范围一起跟着机位放宽
      this.applyOutsideCameraRange()
      view.controls.update()
      view.flyTo(view.camera.position, [home.position], 2200, undefined, (t) => 1 - Math.pow(1 - t, 3))
      // 路径工具此时还在内景里，挂到外景去
      this.syncPathTool()
      this.finishLoading()
      // 遮罩真正画出去之后再铺地面，别跟入场那一帧抢
      const bottomY = built.bottomY
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          this.buildSatellite(bottomY)
        })
      })
    },
    // 进场后再铺地面：中心 z18 高清补丁先到位，z17 底图按圈往外长
    buildSatellite(bottomY) {
      const scene = this.outerScene
      if (!scene) return
      // 中心高清补丁：z18 一层盖住核心约 1.2km，脚下立刻有清晰影像
      createSatellitePatch(scene, {
        y: bottomY + 0.06,
        zoom: 18,
        cx: 213261,
        cy: 109628,
        half: 3,
        dir: 'lod18',
        file: 'l18.jpg'
      })
      // z16 底图铺远景（2m/px 够用），3×3 张大图、每张 4×4 块，覆盖约 ±1.6km 外圈
      createSatelliteGround(scene, {
        y: bottomY + 0.02,
        zoom: 16,
        cx: 53315,
        cy: 27407,
        r: 6,
        grp: 4,
        dir: 'ground16',
        fadeIn: 1800,
        fadeOut: 3000,
        stagger: 260
      })
      this.loadContextBuildings(bottomY)
    },
    // 周边建筑白模：OSM 轮廓挤出，和卫星地面同一套墨卡托坐标，不用再对位
    loadContextBuildings(bottomY) {
      if (this._contextLoaded) return
      this._contextLoaded = true
      // 三层合并去重版：cs_city_full 真实轮廓 + OSM 补位 + GBA AI 轮廓
      this.loadOuterModel('/source/glb/scene/context_real.glb')
        .then((model) => {
          if (!this.outerScene) return
          model.name = 'context-real'
          model.traverse((o) => {
            if (!o.isMesh) return
            o.castShadow = true
            o.receiveShadow = true
            // 环境反射压一档，白模才不会像塑料
            if (o.material) o.material.envMapIntensity = 0.45
          })
          this.outerScene.add(model)
        })
        .catch(() => {})
      // 街道条带：跟 OSM 楼体同一偏移，贴在地面上 0.22，不需要投影
      this.loadOuterModel('/source/glb/scene/streets.glb')
        .then((roads) => {
          if (!this.outerScene) return
          roads.name = 'streets'
          roads.traverse((o) => {
            if (!o.isMesh) return
            o.receiveShadow = true
            // 沥青和标线都半透明：关掉深度写入，否则重叠路段互相遮挡出斑块
            if (o.material && (o.material.name === 'asphalt' || o.material.name === 'roadMark')) {
              o.material.depthWrite = false
              o.renderOrder = 1
            }
          })
          this.outerScene.add(roads)
        })
        .catch(() => {})
      // 行道树：落位已离线算好（沿街道两侧、避楼避车道），这里只负责实例化
      fetch('/source/trees.json')
        .then((res) => res.json())
        .then((layout) => {
          if (!this.outerScene) return
          buildStreetTrees(this.outerScene, layout, bottomY + 0.1)
        })
        .catch(() => {})
    },
    // 相机远近 + 操作范围：外景、内景各一套写死的常量
    applyCameraRange(range) {
      const cam = this.sceneView.camera
      cam.near = range.near
      cam.far = range.far
      cam.updateProjectionMatrix()
      const ctl = this.sceneView.controls
      if (!ctl) return
      ctl.minDistance = range.minDistance
      ctl.maxDistance = range.maxDistance
      // 平移边界读的是 params，改这里才会被夹取逻辑认
      const pc = this.sceneView.params && this.sceneView.params.control
      if (pc && pc.panLimit) {
        const span = range.panLimit
        pc.panLimit = { enabled: true, min: { x: -span, z: -span }, max: { x: span, z: span } }
      }
      ctl.update()
    },
    applyOutsideCameraRange() {
      this.applyCameraRange(OUTSIDE_CAMERA)
    },
    applyInnerCameraRange() {
      this.applyCameraRange(INNER_CAMERA)
    },
    // 外景机位：设计给定的相机位与目标点
    outsidePose() {
      return {
        position: new THREE.Vector3(OUTSIDE_HOME.x, OUTSIDE_HOME.y, OUTSIDE_HOME.z),
        target: new THREE.Vector3(OUTSIDE_HOME.tx, OUTSIDE_HOME.ty, OUTSIDE_HOME.tz)
      }
    },
    // 相机位姿整体飞行：位置和目标点放进同一个补间，每帧只有这一处写相机
    flyCameraTo(view, toPosition, toTarget, duration, easing) {
      const cam = view.camera
      const ctl = view.controls
      const rig = {
        px: cam.position.x, py: cam.position.y, pz: cam.position.z,
        tx: ctl.target.x, ty: ctl.target.y, tz: ctl.target.z
      }
      const to = {
        px: toPosition.x, py: toPosition.y, pz: toPosition.z,
        tx: toTarget.x, ty: toTarget.y, tz: toTarget.z
      }
      return view.flyTo(rig, [to], duration, (r) => {
        cam.position.set(r.px, r.py, r.pz)
        ctl.target.set(r.tx, r.ty, r.tz)
        cam.lookAt(ctl.target)
      }, easing)
    },
    // 进入内部：相机从远处靠近 19 层入口 → 圆形过渡切内景 → 穿过入口落到全景位
    enterInnerScene() {
      if (this._switching || this.viewMode !== 'outside' || !this.innerPose || !this.tower) return
      this._switching = true
      const view = this.sceneView
      const pose = this.innerPose
      // 起手就卸掉楼体事件，飞入过程中不再白跑射线
      this.unbindPortalEvents()
      // 上一段飞行没走完就先掐掉，避免两段补间同时写相机
      view.stopFly()
      const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)
      const center = this.portalScreenUV()
      // 镜头一气呵成：位置和目标点同一条补间，中途换场景，全程不停顿
      this.flyCameraTo(view, pose.position, pose.target, 1600, easeInOut)
      // 飞到一半时开始圆形遮罩，遮罩收完刚好落位，两段时间重叠而不是前后串行
      this._switchTimer = setTimeout(() => {
        this._switchTimer = null
        // 进楼前收起楼顶标签，别让它在内景里挂着
        this.setTowerLabelsVisible(false)
        view.switchScene({
          scene: this.innerScene,
          camera: view.camera,
          // duration 单位是秒，别写成毫秒
          transition: { type: 4, duration: 0.5, center },
          onComplete: () => {
            // 回到内景，深度范围收回默认值，收回来的精度别浪费
            this.applyInnerCameraRange()
            if (this.pathTool) {
              // 切到内景：路径工具跟着换场景、换拾取目标
              this.syncPathTool('inside')
              this.pathTool.setVisible(this.pathLineVisible)
            }
            this.viewMode = 'inside'
            this._switching = false
          }
        })
      }, 800)
    },
    // 路径工具跟着场景走：外景只拾楼体，地面靠 planeY 兜底；内景拾资产模型
    syncPathTool(mode) {
      const tool = this.pathTool
      if (!tool) return
      const outside = (mode || this.viewMode) === 'outside'
      if (outside) {
        tool.attachTo(this.outerScene, this.portal ? [this.portal] : null, this.tower ? this.tower.bottomY : 0)
      } else {
        tool.attachTo(this.innerScene, this._innerPickMeshes || null, 0)
      }
    },
    // 2 栋挂 hover 描边与点击进入，1 栋只当背景
    bindPortalEvents() {
      const tower2 = this.tower2
      if (!tower2) return
      tower2.on('click', () => this.enterInnerScene())
      tower2.on(
        'hover',
        () => {
          this.setOutlineObject(tower2)
          this.setViewCursor('pointer')
        },
        () => {
          this.setOutlineObject(null)
          this.setViewCursor('')
        }
      )
    },
    // 卸入口事件：切内景后射线打不到楼体，点击和描边自然失效
    unbindPortalEvents() {
      if (this.tower2) this.tower2.offAll()
      this.setOutlineObject(null)
      this.setViewCursor('')
      if (this.sceneView && this.sceneView.objEvent) this.sceneView.objEvent.resetHover()
    },
    // 视图容器游标：hover 到可点楼体给 pointer，离开复位
    setViewCursor(cursor) {
      const el = this.$refs.views
      if (el) el.style.cursor = cursor
    },
    // 楼顶标签只在楼外有效：进内景收起，退回外景再放出
    setTowerLabelsVisible(visible) {
      this.towerLabels.forEach((label) => {
        label.visible = visible
        // CSS3D 的 DOM 由渲染器每帧重置 display，这里同步一份，切换瞬间不残留
        if (label.element) label.element.style.display = visible ? '' : 'none'
      })
    },
    // hover 高亮走 SceneView 的 OutlinePass，传对象即描边，传 null 即清空
    setOutlineObject(obj) {
      const view = this.sceneView
      if (!view) return
      if (obj) view.setOutlineObjects([obj])
      else view.clearOutline()
    },
    // 入口中心投影成屏幕 UV，给圆形过渡当圆心
    portalScreenUV() {
      const p = new THREE.Vector3(0, 0, 0).project(this.sceneView.camera)
      return { x: p.x * 0.5 + 0.5, y: p.y * 0.5 + 0.5 }
    },
    // 退出内景：与进入镜像的一整段镜头，中途换场景，全程只跑一次缓动不停顿
    leaveInnerScene() {
      if (this._switching || this.viewMode !== 'inside') return
      this._switching = true
      this.viewMode = 'outside'
      const view = this.sceneView
      const home = this.outsidePose()
      const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)
      const FLY = 2000
      // 一条直线从内景机位退到外景落位，位置与目标点同一条补间，只有一个写相机的人
      view.stopFly()
      this.flyCameraTo(view, home.position, home.target, FLY, easeInOut)
      this._switchTimer = setTimeout(() => {
        this._switchTimer = null
        view.switchScene({
          scene: this.outerScene,
          camera: view.camera,
          transition: { type: 5, duration: 0.5 },
          onComplete: () => {
            this.closeAssetCard()
            this.applyOutsideCameraRange()
            // 外景已回到画面，楼体事件重新挂回
            this.bindPortalEvents()
            this.setTowerLabelsVisible(true)
            this.syncPathTool('outside')
            this._switching = false
          }
        })
      }, 800)
    },
    // 地板砖 shader 已抽到同目录 shader.js：砖缝压暗 + 缝里加粗糙 + 砖缝流光扩散，雾走 three 自带 scene.fog
    applyFloorTileShader() {
      const floor = this.sceneView.floor
      if (!floor || !floor.material) return
      this.sceneView.addFloorReflection(floor)
      // 拿回 uniforms，流光靠 uFlowTime 推进，得每帧喂时间
      this.floorUniforms = attachFloorShader(floor.material)
      // 挂在统一任务表上，不再单独占一个 RAF
      this.addFrameTask('floorFlow', () => {
        if (this.floorUniforms) this.floorUniforms.uFlowTime.value = performance.now() / 1000
      })
    },
    // 加载门禁模型
    loadAssetModel() {
      // 内景和三栋楼同时开拉，别等内景解析完再排队下载
      this.startOuterLoad().catch(() => {})
      this.sceneView.loadGLB(
        MODEL_URL,
        (gltf) => {
          const model = gltf.scene
          model.updateWorldMatrix(true, true)
          const modelBox = new THREE.Box3().setFromObject(model)
          const modelCenter = modelBox.getCenter(new THREE.Vector3())
          model.position.set(-modelCenter.x, 0.1, -modelCenter.z)
          model.updateWorldMatrix(true, true)
          // 收集可拾取的网格，给路径工具用（隐藏的楼板不算）
          const pickMeshes = []
          model.traverse((child) => {
            // 楼板（louban）遮挡内部，隐藏后才能看到户型结构
            if (child.name === 'louban') {
              child.visible = false
              return
            }
            if (child.isMesh) {
              pickMeshes.push(child)
              child.castShadow = true
              child.receiveShadow = true
              // 材质统一走一个循环：玻璃替换 → 按名字赋 PBR → Material #99 自发光
              const materials = Array.isArray(child.material) ? child.material : [child.material]
              materials.forEach((mat, index) => {
                if (!mat) return

                // 1) 玻璃：换成半透明蓝玻璃，避免模型原贴图把内部挡住
                if (mat.name && mat.name.includes('boli')) {
                  const glass = this.createGlassMaterial()
                  if (Array.isArray(child.material)) child.material[index] = glass
                  else child.material = glass
                  return
                }

                // 2) Material #99 自发光：用材质自己的贴图当 emissiveMap，
                // 图案长在发光里；强度 0.85，再压一半环境反射避免一片高光
                if (mat.name === 'Material #99') {
                  if (mat.map) {
                    mat.emissive = new THREE.Color(0x9fd8ff)
                    mat.emissiveMap = mat.map
                  } else {
                    mat.emissive = new THREE.Color(mat.color ? mat.color.getHex() : 0x6fd3ff)
                  }
                  mat.emissiveIntensity = 0.85
                  mat.envMapIntensity = 0.45
                  mat.needsUpdate = true
                }
              })
            }
            if (child.name === '1907MEN') {
              child.traverse((itemChild) => {
                if (itemChild.isMesh) itemChild.material = this.createGlassMaterial()
              })
            }
            if(child.name === 'beijingqiang') { // 假设门对象名称为 'Door'
              child.visible = false
            }
            // 地板（dimian）叠 SceneView 自带的地板反射，并把砖面压暗一档，免得在暗背景里发灰发亮
            if (child.isMesh && (child.name.indexOf('dimian') !== -1 || child.name.indexOf('Line026') !== -1)) {
              this.sceneView.addFloorReflections(child)
              const floorMats = Array.isArray(child.material) ? child.material : [child.material]
              floorMats.forEach((m) => {
                if (!m || !m.color) return
                // 材质可能被多块地砖共享，用 Set 去重，避免同一材质被反复乘暗
                if (!this.darkenedFloorMaterials.has(m)) {
                  this.darkenedFloorMaterials.add(m)
                  m.color.multiplyScalar(0.45)
                  m.needsUpdate = true
                }
              })
            }
          })
          // 当前展示的可能是外景，模型必须挂回内层场景
          const inner = this.innerScene || this.sceneView.scene
          inner.add(model)

          // 模型网格交给路径工具当拾取目标（只打模型，不会误拾地面反射用的平面）
          this._innerPickMeshes = pickMeshes
          if (this.pathTool) this.pathTool.pickTargets = pickMeshes

          // 世界坐标下的最终包围盒（模型已居中、底面落在 y≈0），先算好进入内部时的落位
          const finalBox = new THREE.Box3().setFromObject(model)
          this.innerPose = this.computeCameraPose(finalBox)
          // 模型就位后再铺区域平面（点位是世界坐标）
          this.createRegionPlanes()
          // 趁加载遮罩还盖着，先把内景材质编好，首次进入不再现场编译
          this.warmupInnerScene()
          // 楼体尺寸要跟着模型走，所以等模型就位再建外景；loading 等楼体加载完再关
          this.initPortalScene().catch((e) => this.finishLoading(e))
        },
        (xhr, percent) => {
          // 内景下载占 0~55；外景计时器可能已经往上走了，取大值不倒退
          this.progress = Math.max(this.progress, (percent / 100) * 55)
        },
        () => this.finishLoading(new Error('门禁模型加载失败：' + MODEL_URL))
      )
    },
    // 加载终点只留这一处：停计时器、置 100、关遮罩，出错才弹提示
    finishLoading(error) {
      if (this._outerProgressTimer) {
        clearInterval(this._outerProgressTimer)
        this._outerProgressTimer = null
      }
      this.progress = 100
      this.showLoading = false
      if (error) {
        console.error('[assetThree] 加载失败', error)
        ElMessage.error(error.message || this.$t('assetThree.loadFail'))
      }
    },
    // 算出刚好装下整个模型的相机位姿（进入内部时用它落位，不直接飞）
    computeCameraPose(box) {
      const camera = this.sceneView && this.sceneView.camera
      if (!camera || !box) return null

      const size = box.getSize(new THREE.Vector3())
      // 视点略低于几何中心，俯视时模型不会整体沉到画面下半部
      const center = box.getCenter(new THREE.Vector3())
      center.y = box.min.y + size.y * 0.42

      // 俯视：相机站在 +Z 方向往 -Z 看，模型的边与屏幕平行
      const elevation = THREE.MathUtils.degToRad(55)
      const azimuth = Math.PI / 2
      const dir = new THREE.Vector3(
        Math.cos(elevation) * Math.cos(azimuth),
        Math.sin(elevation),
        Math.cos(elevation) * Math.sin(azimuth)
      ).normalize()

      // 精确框选：把 8 个角点投到相机的右/上轴，反解出刚好装下整个模型的距离
      // （比包围球紧凑得多，模型能撑满画面）
      const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize()
      const up = new THREE.Vector3().crossVectors(dir, right).normalize()
      const fov = (camera.fov * Math.PI) / 180
      const tanV = Math.tan(fov / 2)
      const tanH = tanV * camera.aspect
      let dist = 0
      for (let i = 0; i < 8; i++) {
        const p = new THREE.Vector3(
          i & 1 ? box.max.x : box.min.x,
          i & 2 ? box.max.y : box.min.y,
          i & 4 ? box.max.z : box.min.z
        ).sub(center)
        const along = p.dot(dir)
        dist = Math.max(
          dist,
          along + Math.abs(p.dot(right)) / tanH,
          along + Math.abs(p.dot(up)) / tanV
        )
      }
      dist *= 1.06 // 留 6% 边距
      const position = center.clone().addScaledVector(dir, dist)
      // 俯冲起点：同方向退远两倍多再抬高，落位不飘
      const start = center.clone().addScaledVector(dir, dist * 2.6)
      start.y = center.y + dist * 2.2
      return { position, start, target: center }
    },
    // 白青玻璃材质（去 transmission，只留 opacity + ior）
    createGlassMaterial() {
      return new THREE.MeshPhysicalMaterial({
        color: 0xeaf7f7,
        transparent: true,
        depthWrite: false,
        opacity: 0.25,
        roughness: 0.12,
        metalness: 0.0,
        ior: 1.5,
        name: 'boli'
      })
    },
    // ---------------- 区域平面 ----------------
    // 按 regionConfig.js 批量生成区域平面：点位 / shader 配置 / 资产数据都从配置里取
    createRegionPlanes() {
      if (!this.sceneView || this.regionPlanes.length) return
      this.regionPlanes = REGION_CONFIG.map((cfg) => {
        const plane = new RegionPlane(this.sceneView, {
          points: cfg.points,
          text: cfg.text,
          // shader 配置平铺到 options（颜色、边框、文字、扫光速度等）
          ...(cfg.style || {}),
          // 画路径时不抢点击；外景态也不响应（射线可能穿到内层区域）
          isPickDisabled: () => this.viewMode !== 'inside' || !!(this.pathTool && this.pathTool.enabled),
          // hover 描边：交给页面统一管（同一个 OutlinePass 只能描一组对象）
          onHover: (hovered, plane) => {
            if (this.viewMode !== 'inside') return
            this.onRegionHover(hovered, plane)
          },
          onSelect: () => {
            if (this.viewMode !== 'inside') return
            this.selectRegion(cfg)
          }
        })
        // RegionPlane 默认挂到当前场景，这里可能正停在外景，统一拉回内层
        if (this.innerScene && plane.mesh.parent !== this.innerScene) this.innerScene.add(plane.mesh)
        return { cfg, plane }
      })
    },
    // hover 描边：有选中区域时，hover 不抢描边（选中优先）
    onRegionHover(hovered, plane) {
      if (!this.sceneView) return
      if (this.activeRegionId) return
      if (hovered) {
        this.hoveredPlane = plane
        this.applyOutline([plane.mesh], plane.options.borderColor)
      } else if (this.hoveredPlane === plane) {
        this.hoveredPlane = null
        this.applyOutline([], null)
      }
    },
    // 走 SceneView 的 OutlinePass：先按区域色换描边颜色，再设置对象
    applyOutline(meshes, color) {
      const pass = this.sceneView && this.sceneView.outlinePass
      if (!pass) return
      if (color) {
        // 首次改色前备份全局配置，清空描边时还原
        if (!this.outlineColorSaved) {
          this.outlineColorSaved = {
            visible: pass.visibleEdgeColor.clone(),
            hidden: pass.hiddenEdgeColor.clone()
          }
        }
        pass.visibleEdgeColor.set(color)
        pass.hiddenEdgeColor.set(color)
      }
      if (meshes && meshes.length) {
        this.sceneView.setOutlineObjects(meshes)
      } else {
        this.sceneView.clearOutline()
        if (this.outlineColorSaved) {
          pass.visibleEdgeColor.copy(this.outlineColorSaved.visible)
          pass.hiddenEdgeColor.copy(this.outlineColorSaved.hidden)
        }
      }
    },
    // 选中呼吸用 OutlinePass 自带的脉冲，不再自己开 RAF 改 edgeStrength
    // pulsePeriod 2.07 ≈ 1.3 秒一个来回
    startOutlinePulse() {
      const pass = this.sceneView && this.sceneView.outlinePass
      if (!pass) return
      pass.pulsePeriod = 2.07
    },
    stopOutlinePulse() {
      const pass = this.sceneView && this.sceneView.outlinePass
      // 归零即关闭脉冲；描边强度和发光本来就没被改过，不需要还原
      if (pass) pass.pulsePeriod = 0
    },
    // 选中区域：只保留当前区域的扫光，其余停掉
    selectRegion(cfg) {
      // 再点一次同一个区域 = 取消选中（收卡片、灭描边、停扫光）
      if (this.activeRegionId === cfg.id) {
        this.closeAssetCard()
        return
      }
      this.activeRegionId = cfg.id
      this.regionPlanes.forEach((item) => {
        const isActive = item.cfg.id === cfg.id
        // 选中描边只亮当前区域
        item.plane.setSelected(isActive)
        if (!isActive) item.plane.stopRipple()
      })
      // 选中后描边常亮并呼吸
      const active = this.regionPlanes.find((item) => item.cfg.id === cfg.id)
      this.hoveredPlane = null
      if (active) {
        // 扫光由页面在选中时启动（取消选中时就不会闪一下）
        active.plane.startRipple(0.5, 0.5, true)
        this.applyOutline([active.plane.mesh], (cfg.style && cfg.style.borderColor) || active.plane.options.borderColor)
        this.startOutlinePulse()
      }
      this.assetCardTitle = cfg.title
      this.assetList = cfg.assets || []
      // 卡片整体色调跟着区域走（用 edgeColor，比近白的 borderColor 有色彩辨识度）
      this.cardThemeColor = (cfg.style && cfg.style.edgeColor) || '#5ef2ff'
      // 区域中心落在屏幕左半边 → 卡片贴左，否则贴右
      if (active) this.cardSide = this.computeCardSide(active.plane) 
      this.assetCardVisible = true
      // 中心准星 + 连到卡片侧边的引线
      this.startRegionLink(active ? active.plane : null)
    },
    // 区域中心投影到屏幕，按左右半边决定卡片贴边方向
    computeCardSide(plane) {
      if (!plane || !plane.center || !this.sceneView || !this.$refs.views) return 'left'
      const rect = this.$refs.views.getBoundingClientRect()
      if (!rect.width) return 'left'
      const p = plane.center.clone().project(this.sceneView.camera)
      const sx = (p.x * 0.5 + 0.5) * rect.width
      return sx < rect.width / 2 ? 'left' : 'right'
    },
    // 选中区域：中心准星 + 连到卡片底部的引线
    startRegionLink(plane) {
      if (!plane || !plane.center) return
      this.stopRegionLink(false)
      this.linkWorld = plane.center.clone()
      this.linkColor = (plane.options && plane.options.borderColor) || '#5ef2ff'
      // 先不显示：等第一帧算准坐标（卡片已落位）再现，避免准星从左上角闪一下
      this.linkVisible = false
      this._linkPrev = null
      this._linkLastAt = 0
      this._linkRect = null
      this._linkRectAt = 0
      this._cardSize = null
      this._cardSizeAt = 0
      // 不会再出现引线比画面慢一帧的抖动，也不会多开一个 RAF 循环
      this.addFrameTask('regionLink', () => {
        // 30fps 足够跟手，省一半的 SVG 重绘
        const now = performance.now()
        if (!this._linkLastAt || now - this._linkLastAt >= 60) {
          this._linkLastAt = now
          this.updateRegionLink()
        }
      })
    },
    stopRegionLink(hide = true) {
      this.removeFrameTask('regionLink')
      if (hide) {
        this.linkVisible = false
        this.linkWorld = null
      }
    },
    // 每帧：区域中心投到屏幕，卡片靠内那侧的边中点当终点，中间画一条曲线。
    // 全程直接改 SVG 属性，不碰 Vue 响应式数据——旋转相机时每帧触发组件 patch 是卡顿的主因
    updateRegionLink() {
      if (!this.sceneView || !this.linkWorld) return
      const container = this.$refs.views
      if (!container) return
      // 容器尺寸基本不变，300ms 取一次就够；用 clientWidth/Height 而不是 getBoundingClientRect，
      // 后者还要带上滚动偏移和 transform 一起算
      const now = performance.now()
      let rect = this._linkRect
      if (!rect || now - this._linkRectAt > 300) {
        rect = { width: container.clientWidth, height: container.clientHeight }
        this._linkRect = rect
        this._linkRectAt = now
      }
      if (!rect.width || !rect.height) return

      const p = this.linkWorld.clone().project(this.sceneView.camera)
      const sx = (p.x * 0.5 + 0.5) * rect.width
      const sy = (-p.y * 0.5 + 0.5) * rect.height

      // 卡片还没挂到 DOM 上就先别画，等下一帧拿到真实位置
      const cardCmp = this.$refs.assetCard
      if (!cardCmp || !cardCmp.$el || !cardCmp.visible) return
      // 卡片尺寸 300ms 取一次就够了（翻页/搜索会改高度），别每帧读 offsetHeight：
      // 前面刚写过 SVG 属性，布局是脏的，这时读几何会强制同步 flush 一次 layout，这才是卡顿主因
      if (!this._cardSize || now - this._cardSizeAt > 300) {
        this._cardSize = { w: cardCmp.$el.offsetWidth, h: cardCmp.$el.offsetHeight }
        this._cardSizeAt = now
      }
      const cw = this._cardSize.w
      const ch = this._cardSize.h
      if (!cw || !ch) return
      // 卡片的 left/top 就是它自己的 pos（相对容器绝对定位），
      // 直接读这个数值比 getBoundingClientRect 便宜得多，拖动时也是实时的
      const cpos = cardCmp.pos || { x: 24, y: 24 }
      // 卡片贴左 → 连它的右边中点；贴右 → 连左边中点
      const ex = this.cardSide === 'right' ? cpos.x : cpos.x + cw
      const ey = cpos.y + ch / 2

      // 差量小于半像素就不动；上次坐标存在实例字段里，不参与响应式
      const prev = this._linkPrev
      const moved = prev
        ? Math.abs(prev.sx - sx) + Math.abs(prev.sy - sy) + Math.abs(prev.ex - ex) + Math.abs(prev.ey - ey)
        : Infinity
      if (moved < 0.5) {
        if (!this.linkVisible) this.linkVisible = true
        return
      }
      this._linkPrev = { sx, sy, ex, ey }

      const dx = ex - sx
      const dy = ey - sy
      // 起点竖着离开准星，终点横着插进卡片侧边
      const c1y = sy + dy * 0.55
      const c2x = ex - dx * 0.45
      const d = `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${sx.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${ey.toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`

      const pathEl = this.$refs.linkPathEl
      if (pathEl) pathEl.setAttribute('d', d)
      const starEl = this.$refs.linkStarEl
      if (starEl) starEl.setAttribute('transform', `translate(${sx.toFixed(1)} ${sy.toFixed(1)})`)
      const anchorEl = this.$refs.linkAnchorEl
      if (anchorEl) {
        anchorEl.setAttribute('cx', ex.toFixed(1))
        anchorEl.setAttribute('cy', ey.toFixed(1))
      }

      // 坐标齐了才把准星和引线显示出来
      if (!this.linkVisible) this.linkVisible = true
    },
    closeAssetCard() {
      this.assetCardVisible = false
      this.stopRegionLink()
      this.activeRegionId = ''
      this.hoveredPlane = null
      this.stopOutlinePulse()
      this.applyOutline([], null)
      // 取消选中，所有区域扫光都停下
      this.regionPlanes.forEach((item) => {
        item.plane.stopRipple()
        item.plane.setSelected(false)
      })
    },
    // ---------------- 路径绘制工具 ----------------
    // 代码里也可以直接调：this.pathTool.enable() / setVisible(false) / getPath2D()
    togglePathTool() {
      this.pathToolVisible = !this.pathToolVisible
      if (!this.pathTool) return
      if (this.pathToolVisible) this.pathTool.enable()
      else this.pathTool.disable()
    },
    togglePathLine() {
      this.pathLineVisible = !this.pathLineVisible
      if (this.pathTool) this.pathTool.setVisible(this.pathLineVisible)
    },
    pathToolUndo() {
      if (this.pathTool) this.pathTool.undo()
    },
    pathToolClear() {
      if (this.pathTool) this.pathTool.clear()
    },
    // 导出并打印三维点位 JSON 字符串
    pathToolExport() {
      if (!this.pathTool) return []
      const path = this.pathTool.printJSON()
      if (!path.length) ElMessage.warning(this.$t('assetThree.pathEmpty'))
      else ElMessage.success(this.$t('assetThree.pathExported', { n: path.length }))
      return path
    },
    // 全屏切换
    toggleFullscreen() {
      if (!document.fullscreenElement) {
        this.$el.requestFullscreen()
      } else {
        document.exitFullscreen()
      }
      this.isFullscreen = !this.isFullscreen
    },
    onFullscreenChange() {
      this.isFullscreen = !!document.fullscreenElement
      this.$nextTick(() => {
        if (this.sceneView) this.sceneView.resizeView()
      })
    }
  }
}
</script>

<style lang="scss" scoped>
.asset-three-view {
  position: relative;
  width: 100%;
  height: 100vh;
  overflow: hidden;
  background: #0b1220;
}

.asset-three-container {
  width: 100%;
  height: 100%;
}

/* 全屏按钮：和资产卡片同一套玻璃质感 + 冷蓝 主色，只留四角细角标做科技感，不再挂旋转虚线环 */
.back-btn {
  position: absolute;
  top: 84px;
  left: 16px;
  z-index: 2;
  display: flex;
  gap: 6px;
  align-items: center;
  height: 36px;
  padding: 0 14px;
  font-size: 13px;
  color: #9fd6e6;
  cursor: pointer;
  background: linear-gradient(180deg, rgba(94, 185, 212, 0.1), rgba(9, 15, 26, 0.82) 70%);
  border: 1px solid rgba(94, 185, 212, 0.24);
  border-radius: 6px;
  outline: none;
  transition: color 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease, transform 0.2s ease;
}

.back-btn:hover {
  color: #d8f4ff;
  border-color: rgba(94, 185, 212, 0.5);
  box-shadow: 0 0 14px rgba(94, 185, 212, 0.22);
  transform: translateX(-1px);
}

/* 左下角坐标面板：不挡操作，纯读数 */
.cam-info {
  position: absolute;
  left: 16px;
  bottom: 16px;
  z-index: 2;
  padding: 7px 12px;
  color: #9fd6e6;
  background: linear-gradient(180deg, rgba(94, 185, 212, 0.08), rgba(9, 15, 26, 0.8) 70%);
  border: 1px solid rgba(94, 185, 212, 0.22);
  border-radius: 6px;
}

.cam-info pre {
  margin: 0;
  font-family: Consolas, Menlo, monospace;
  font-size: 12px;
  line-height: 1.5;
  white-space: pre;
}

.back-arrow {
  width: 8px;
  height: 8px;
  border-left: 1px solid currentColor;
  border-bottom: 1px solid currentColor;
  transform: rotate(45deg);
}

.back-fade-enter-active,
.back-fade-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}

.back-fade-enter,
.back-fade-leave-to {
  opacity: 0;
  transform: translateX(-8px);
}

.fullscreen-btn-wrapper {
  position: absolute;
  top: 84px;
  right: 16px;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
}

.fs-btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  overflow: hidden;
  color: #9fd6e6;
  cursor: pointer;
  background: linear-gradient(180deg, rgba(94, 185, 212, 0.1), rgba(9, 15, 26, 0.82) 70%);
  border: 1px solid rgba(94, 185, 212, 0.24);
  border-radius: 6px;
  outline: none;
  transition: color 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease, transform 0.2s ease;

  // 顶边一条渐隐亮线，和卡片顶边灯带呼应
  &::before {
    position: absolute;
    top: 0;
    left: 8%;
    width: 84%;
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(168, 226, 242, 0.7), transparent);
    content: '';
  }

  // 四角细角标：平时很淡，hover 时才伸出来
  .fs-corner {
    position: absolute;
    width: 6px;
    height: 6px;
    border: 0 solid #a8e2f2;
    opacity: 0.32;
    transition: width 0.25s ease, height 0.25s ease, opacity 0.25s ease;
  }

  .fs-corner.tl {
    top: 3px;
    left: 3px;
    border-top-width: 1px;
    border-left-width: 1px;
  }

  .fs-corner.tr {
    top: 3px;
    right: 3px;
    border-top-width: 1px;
    border-right-width: 1px;
  }

  .fs-corner.bl {
    bottom: 3px;
    left: 3px;
    border-bottom-width: 1px;
    border-left-width: 1px;
  }

  .fs-corner.br {
    right: 3px;
    bottom: 3px;
    border-right-width: 1px;
    border-bottom-width: 1px;
  }

  // 斜向高光，hover 时从左下扫到右上
  .fs-sweep {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    background: linear-gradient(115deg, transparent 34%, rgba(200, 238, 250, 0.26) 50%, transparent 66%);
    transform: translateX(-120%);
    transition: transform 0.7s ease;
  }

  &:hover {
    color: #eaf8ff;
    border-color: rgba(94, 185, 212, 0.6);
    box-shadow: inset 0 0 12px rgba(94, 185, 212, 0.18), 0 0 14px rgba(94, 185, 212, 0.3);

    .fs-corner {
      width: 9px;
      height: 9px;
      opacity: 0.9;
    }

    .fs-sweep {
      transform: translateX(120%);
    }
  }

  &:active {
    box-shadow: inset 0 0 14px rgba(94, 185, 212, 0.32), 0 0 8px rgba(94, 185, 212, 0.22);
    transform: scale(0.95);
  }

  // 已全屏：常亮，兼作状态指示
  &.is-active {
    color: #eaf8ff;
    border-color: rgba(94, 185, 212, 0.55);
    box-shadow: inset 0 0 12px rgba(94, 185, 212, 0.22), 0 0 12px rgba(94, 185, 212, 0.28);

    .fs-corner {
      opacity: 0.75;
    }
  }
}

.fs-icon {
  position: relative;
  width: 15px;
  height: 15px;
  color: currentColor;
  fill: currentColor;
}

.path-tool-wrapper {
  position: absolute;
  top: 88px;
  right: 76px;
  z-index: 10;
  text-align: right;
}

/* 选中区域：准星 + 引线（纯屏幕空间，不参与拾取） */
.region-link-layer {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 9;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

/* 引线：一条 path 搞定。不用 SVG filter / drop-shadow——这条 path 每帧都在改 d，
   滤镜会让浏览器每帧重算一次高斯。
   流光用「长度递减的多段 dash」拼出一条彗尾：44 → 30 → 18 → 8，
   眼睛会先看到前面那截长光、再看后面几粒碎光，就有了"追着往卡片跑"的方向感。
   全部还是同一个 stroke，仍然是每个像素只画一次，开销和单段虚线完全一样 */
.link-line {
  fill: none;
  stroke-width: 2.6;
  stroke-linecap: round;
  // 段长依次递减 + 等距间隔（8 段共 89px = 一个完整周期）
  stroke-dasharray: 26 8 16 8 10 8 5 8;
  stroke-opacity: 0.95;
  animation: link-flow 0.95s linear infinite;
}

/* offset 走满一个周期（26+8+16+8+10+8+5+8 = 89）图案就和起点重合，循环处无缝 */
@keyframes link-flow {
  to {
    stroke-dashoffset: -89;
  }
}

/* 准星：外圈慢转的虚线环 + 十字刻度 + 向外的脉冲波 */
.link-ring {
  fill: none;
  stroke-width: 1;
  stroke-dasharray: 5 5;
  opacity: 0.85;
  transform-box: fill-box;
  transform-origin: center;
  animation: link-spin 6s linear infinite;
}

.link-pulse {
  fill: none;
  stroke-width: 1.2;
  transform-box: fill-box;
  transform-origin: center;
  animation: link-pulse 2s ease-out infinite;
}

.link-anchor {
  opacity: 0.9;
  animation: link-breathe 1.8s ease-in-out infinite;
}

@keyframes link-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes link-pulse {
  0% {
    opacity: 0.85;
    transform: scale(1);
  }

  100% {
    opacity: 0;
    transform: scale(2.1);
  }
}

@keyframes link-breathe {
  0%,
  100% {
    opacity: 0.45;
  }

  50% {
    opacity: 1;
  }
}

.path-tool-panel {
  width: 236px;
  margin-top: 8px;
  padding: 12px;
  text-align: left;
  background: rgba(11, 18, 32, 0.86);
  border: 1px solid rgba(94, 185, 212, 0.32);
  border-radius: 4px;

  .path-tool-tip {
    font-size: 12px;
    line-height: 1.5;
    color: #8aa2b8;
  }

  .path-tool-count {
    margin: 8px 0;
    font-size: 12px;
    color: #c8d6e2;

    b {
      color: #09cfcc;
    }
  }

  .path-tool-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;

    .el-button {
      margin-left: 0;
    }
  }
}
</style>

<style>
/* createText 的 CSS3D 标签由 JS 挂载，拿不到 scoped 的 data-v 属性，这里单独放全局块 */
.tower-label {
  padding: 4px 10px;
  font-size: 13px;
  font-weight: 400;
  letter-spacing: 0.5px;
  color: #ffffff;
  background: rgba(6, 22, 36, 0.8);
  border: 1px solid rgba(127, 233, 255, 0.6);
  /* 黑色描边压住浅色底图，远处的字才不糊；0.5px 防止细中文字被描边吃掉 */
  -webkit-text-stroke: 0.5px rgba(0, 0, 0, 0.9);
  paint-order: stroke fill;
  white-space: nowrap;
  pointer-events: none;
}
</style>
