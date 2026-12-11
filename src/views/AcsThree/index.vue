<template>
  <div class="asc-home-three-view" :class="{ 'is-night': isNight }" ref="threeWrap">
    <div class="home-view" ref="views"></div>
    <!-- 昼夜切换：右上角，一点下去天空、灯光、泛光一起换 -->
    <button
      v-show="!showLoading"
      class="day-night-btn"
      :class="{ 'is-night': isNight }"
      :title="isNight ? $t('acsThree.toDay') : $t('acsThree.toNight')"
      @click="toggleDayNight"
    >
      <span class="dn-icon">{{ isNight ? '☾' : '☀' }}</span>
      <span class="dn-text">{{ isNight ? $t('acsThree.nightMode') : $t('acsThree.dayMode') }}</span>
      <i class="dn-track"><i class="dn-knob" /></i>
    </button>
    <!-- 添加视角切换按钮 -->
    <!-- 视角 / 演示控制区 -->
    <div class="view-buttons-bottom" :class="{ isRoaming }" v-show="!showLoading">
      <div class="view-button">
        <el-button
        v-show="userInfo.trackDetailList && userInfo.trackDetailList.length > 0"
        :type="isRunPath ? 'primary' : ''"
        class="tech-btn"
        @click="runTrajectory"><span class="tech-btn-text">{{!isRunPath ? $t('acsThree.playTrack') : $t('acsThree.stopTrack')}}</span></el-button>
        <el-button
          v-show="userInfo.trackDetailList && userInfo.trackDetailList.length > 0 && isRunPath"
          :type="isRoaming ? 'primary' : ''"
          class="tech-btn"
          @click="onFollowing"><span class="tech-btn-text">{{!isRoaming ? $t('acsThree.startRoam') : $t('acsThree.stopRoam')}}</span></el-button>
      </div>
      <div class="view-button1">
        <div
          v-for="(item, index) in modelCameras"
          :key="item.key"
          class="custom-view-item"
          :class="{ 'active': viewIndex === index }"
          @click="switchToView(index)"
        >
          <!-- 视角座：刻度环 + 核心光点 + 房间名（编号去掉，名字直接进圈里） -->
          <div class="view-orb">
            <span class="view-orb-ring"></span>
            <span class="view-orb-core"></span>
            <span class="view-orb-name">{{ item.key === 'defualt' ? $t('acsThree.overview') : $t('acsThree.room', { room: item.key }) }}</span>
          </div>
        </div>
      </div>
    </div>
    <!-- 全局公共加载遮罩 -->
    <SceneLoading
      :visible="showLoading"
      :progress="progress"
      :title="$t('acsThree.loadingTitle')"
      brand="ACS · DIGITAL TWIN"
      status="$t('acsThree.loadingStatus')"
      theme="dark"
    />
  </div>
</template>

<script>
  import { markRaw } from 'vue'
  import * as THREE from 'three'
  import { createHoloPersonMaterial } from './shaders/holoPerson'
  import { createGroundHexMaterial } from './shaders/groundHexGrid'
  import SceneView from '@/components/SceneView/index.js'   // 场景统一由组件库装配
  import SceneLoading from '@/components/SceneLoading/index.vue'   // 全局公共加载遮罩
  import TWEEN from '@tweenjs/tween.js'
  // 轨迹带已改用 SceneView.ribbonGeometry，不再依赖 three.path
  let sceneView;   // SceneView 实例：渲染循环 / 控制器 / 文本层都归它管
  let scene;
  let camera;
  let controler;   // = sceneView.controls（MapControls），业务里只做开关与 target
  let mixer; // 动画
  let roamingPerson = null; // 正在走的人物：漫游相机每帧贴着他
  let roofObject; // 存储楼顶对象
  const roofHeight = 40; // 假设楼顶高度为 40，根据实际情况修改
  const roomLineData = {
    "1901.1902": [],
    "1901.1904": [[132,0,-92], [126,0,-7]],
    "1901.1905": [[-141,0,-94], [-143,0,75]],
    "1901.1906": [[123,0,-93], [132,0,-89], [130,0,55]],
    "1901.1907": [[-47,0,-91], [-36,0,-83], [-36,0,34]],
    "1902.1904": [[132,0,-92], [126,0,-7]],
    "1902.1905": [[-140,0,-94],[-140,0,71]],
    "1902.1906": [[122,0,-94], [132,0,-89], [132,0,62]],
    "1902.1907": [[-36,0,-83], [-36,0,54]],
    "1904.1905": [[124,0,57],[-129,0,72]],
    "1904.1906": [[124,0,57]],
    "1904.1907": [[124,0,57],[-0,0,65]],
    "1905.1906": [[-129,0,68],[-126,0,68], [118,0,72]],
    "1905.1907": [[-132,0,66], [-55,0,66]],
    "1906.1907": [[111,0,70], [-36,0,66]]
  };
  const textureLoader = new THREE.TextureLoader();
  const BASE = import.meta.env.BASE_URL   // 站点部署在子目录时，资源路径必须带 base
  const SCENE_GLB_SIZE = 1358912; // scene_opt.glb 字节数，用于加载进度
  // 光照的唯一来源：SceneView 初始化与昼夜切换都从这里取值
  // 以前两处各写一套数字，切回白天就会漂移成另一组颜色
  // 这里的值以 init() 里 SceneView 初始化的配置为准：环境光压低、主光白色提亮，半球光只做墙面反光
  const DAY_LIGHT = {
    ambColor: 0x3c5265,      // 环境光：冷蓝灰
    ambIntensity: 0.8,
    dirColor: 0xffffff,      // 主光：白色，负责明暗对比
    dirIntensity: 2.5,
    fillColor: 0x8fc4e8,     // 对称补光：冷青，拉背光面
    fillIntensity: 0.35,
    hemiSky: 0xc6e9f5,       // 半球光天光：冷青
    hemiGround: 0x2c4353,    // 半球光地面反光：暗青
    hemiIntensity: 2.0,
  }
  // 背景色：取消实体底板后，背景色就是"地面以外的一切"，所以白天也压成深青
  // —— 浅底上加法混合的青色线会被吃干净，蜂窝等于隐形
  const DAY_BG_COLOR = 0x0e2632
  const NIGHT_BG_COLOR = 0x071018
  // 蜂窝地板：取消了实体底板，网格层自己当地面用；昼夜只改线色和透明度
  const GROUND_GRID_COLOR_DAY = 0x6ce8ff
  const GROUND_GRID_COLOR_NIGHT = 0x4a8fa4   // 夜里只留一层暗青线，亮的是扫光，不是网格本身
  const GROUND_GRID_OPACITY_DAY = 0.28
  const GROUND_GRID_OPACITY_NIGHT = 0.6
  const GROUND_GRID_SCALE = 32          // 单个六边形的半径（世界单位），越小越密
  const GROUND_GRID_LINE_WIDTH = 0.5   // 格线宽度（世界单位），细线靠 fwidth 抗锯齿兜住
  // 蜂窝地板的扫光：结构照搬 CityMap 那套 —— 一个半径不断向外推的光带，扫完歇一会儿再来
  const GROUND_SWEEP_COLOR = 0x7dffd8   // 冷青绿
  const GROUND_SWEEP_WIDTH = 32         // 光带宽度（世界单位），太窄会一闪而过像闪烁
  const GROUND_SCALE = 4        // 底板长宽 = 模型包围盒的 3 倍
  const SPRITE_LABEL_SCALE = 0.055   // 世界尺寸系数：13px 卡片 × 0.055 ≈ 原来的 30px × 0.03
  // HTML-in-Canvas 探测：只有 WebGL 上下文带 texElementImage2D 时，three 才能把真实 DOM 传成纹理
  // （Chrome 需在 chrome://flags/#canvas-draw-element 打开；没开就老老实实走 foreignObject 位图）
  const htmlTextureSupported = () => {
    try {
      const gl = sceneView && sceneView.renderer ? sceneView.renderer.getContext() : null
      return !!gl && typeof gl.texElementImage2D === 'function' && typeof THREE.HTMLTexture === 'function'
    } catch (e) {
      return false
    }
  }
  const NIGHT_LIGHT = {
    ambColor: 0x404040,
    ambIntensity: 2.4,
    dirColor: 0x6f9cff,      // 月光：偏冷
    dirIntensity: 0.3,
    fillColor: 0x1b2c42,
    fillIntensity: 0.18,
    hemiSky: 0x12293d,       // 夜里的天光只剩一层深蓝
    hemiGround: 0x060b12,
    hemiIntensity: 1.2,
  }
  const arrowTexture = textureLoader.load(BASE + 'glb/arrow.svg', (texture) => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(18, 1);
    texture.needsUpdate = true;
  })
  export default {
    name: 'scs-home',
    components: { SceneLoading },
    data() {
      return {
        views: null,
        isNight: false, // 昼夜状态：右上角按钮切换，天空/灯光/泛光一起换
        animateId: null,
        rooms: ['1901', '1902', '1904', '1905', '1906', '1907'], // 用于存储房间对象
        activeDoorIndex: [], // 用于存储当前激活的门的索引
        scenePersons: [],
        trajectoryLine: markRaw(new THREE.Group()), // 用于存储轨迹线
        doorDeviceGroup: markRaw(new THREE.Group()), // 用于存储门设备
        // 用于存储开门动画
        actions: { 
          1901: null,
          1902: null,
          1907: null
        },
        // 用于存储人物移动位置
        personObject: {
          1901: {
            startP: {x: -64, y: 0, z: -95},
            endP: {x: -65, y: 0, z: -140},
            doorDeviceP: {x: -65, y: 19.6, z: -108},
            offset: {x: '-40%', y: 0},
            psersonList: [],
          },
          1902: {
            startP: {x: -27, y: 0, z: -95},
            endP: {x: -25, y: 0, z: -140},
            doorDeviceP: {x: -27, y: 19.6, z: -108},
            offset: {x: '40%', y: 0},
            psersonList: [],
          },
          1904: {
            startP: {x:125, y:0, z:-18},
            endP: {x: 187, y: 0, z: -18},
            doorDeviceP: {x: 141, y: 19.6, z: -20},
            psersonList: [],
          },
          1905: {
            startP: {x: -149, y: 0, z: 72},
            endP: {x: -173, y: 0, z: 73},
            doorDeviceP: {x: -153, y: 19.6, z: 71},
            offset: {x: '-10%', y: 0},
            psersonList: [],
          },
          1906: {
            startP: {x: 132, y: 0, z: 62},
            endP: {x: 172, y: 0, z: 63},
            doorDeviceP: {x: 141, y: 19.6, z: 61},
            psersonList: [],
          },
          1907: {
            startP: {x: -36, y: 0, z: 66},
            endP: {x: -35, y: 0, z: 100},
            doorDeviceP: {x: -36, y: 19.6, z: 79},
            offset: {x: '10%', y: 0},
            psersonList: [],
          }
        },
        // 用于存储房间的门禁闪灯
        flashingSpheres:{
          1901: [],
          1907: []
        },
        viewIndex: 0,
        // 用于存储相机视角
        modelCameras: [
          {
          key: 'defualt',
          name: '俯视图',
          time: 1500,
          position: { x: 0, y: 600, z: 90 },
          target: { x: 0, y: 0, z: 0 }
        },
        { 
          key: '1901',
          name: '1901室',
          time: 1000,
          position: { x: -41.5, y: 8, z: -143 + 60},
          target: {x: -60, y: 10, z: -168 + 60}
        },{ 
          key: '1902',
          name: '1902室',
          time: 1000,
          position: { x: -43, y: 8, z: -138 + 60},
          target: {x: -28, y: 8, z: -168 + 60}
        },{ 
          key: '1904',
          name: '1904室',
          time: 1000,
          position: { x: 123, y: 15, z: -57},
          target: {x: 143, y: 8, z: -20}
        },{ 
          key: '1905',
          name: '1905室',
          time: 1000,
          position: { x: -112, y: 8, z: 69},
          target: {x: -153, y: 8, z: 69}
        },{ 
          key: '1906',
          name: '1906室',
          time: 1000,
          position: {x: 104, y: 8, z: 76},
          target: {x: 141, y: 8, z: 60}
        },{
          key: '1907',
          name: '1907室',
          time: 1000,
          position: { x: -36, y: 10, z: 30},
          target: { x: -36, y: 10, z: 20 + 60}
        }],
        closeTimer: null, // 用于控制是否正在行走
        resetTimer: null, // 用于控制是否正在重置
        closeDelay: 3000, // 门关闭延迟时间，单位为毫秒
        personMan: null,
        personWoman: null,
        groundGrid: null, // 蜂窝网格层（现在它就是地板本身）
        daySky: null, // 白天用的天空盒贴图（CubeTexture，加载完成后才赋值）
        dayFogColor: null, // 从天空盒地平线采样出来的白天雾色，保证雾=背景
        cameraOffset: { x: 0, y: 18, z: -16 }, // 相机偏移量
        cameraTargetOffset: { x: 0, y: 10, z: 30 }, // 相机目标点
        // 新增漫游相机相关属性
        isRunPath: false,
        roamingCamera: null,
        isRoaming: false,
        progress: 0, //模型加载进度
        showLoading: false,
        userInfo: {
			"abnormalNum":null,
			"begTime":null,
			"departureTime":null,
			"deptName":"研发部门",
			"endTime":null,
			"normalNum":null,
			"readerCode":"",
			"readerName":"",
			"sex":"1",
			"trackDetailList":[
				{
					"departureTime":null,
					"readerCode":"QAYX-01",
					"readerId":"1551952907281244161",
					"readerName":"1901办公室",
					"visitTime":"2024-12-02 11:27:37",
					"visitorId":"179"
				},
				{
					"departureTime":"2025-04-28 16:21:38",
					"readerCode":"QAYX-02",
					"readerId":"1551953102450597890",
					"readerName":"1907办公室",
					"visitTime":"2024-12-02 10:50:12",
					"visitorId":"179"
				},
				{
					"departureTime":"2025-04-29 14:49:28",
					"readerCode":"QAYX-03",
					"readerId":"1551953362082209793",
					"readerName":"1905办公室",
					"visitTime":"2024-12-02 08:42:22",
					"visitorId":"179"
				},
				{
					"departureTime":"2025-04-29 13:27:33",
					"readerCode":"QAYX-06",
					"readerId":"1598559137922301953",
					"readerName":"1902办公室",
					"visitTime":"2024-12-02 11:24:49",
					"visitorId":"179"
				},
				{
					"departureTime":"2025-04-25 15:44:27",
					"readerCode":"QAYX-07",
					"readerId":"1598559794058248194",
					"readerName":"1906办公室",
					"visitTime":"2024-12-16 15:37:49",
					"visitorId":"179"
				}
			],
			"visitTime":null,
			"visitorId":"",
			"visitorName":"李sir",
			"visitorOrg":"",
			"visitorType":0
		}
      }
    },
    watch: {
      userInfo: {
        handler() {
          // 先清空之前的路径
          this.isRunPath = false;
          this.isRoaming = false;
          this.resetTrajectory();
          this.drawTrajectoryLine()
        },
        deep: true
      } 
    },
    methods: {
      // 场景初始化：统一交给 SceneView 装配（不再页面手写 renderer/scene/controls）
      init() {
        this.views = this.$refs.views
        sceneView = new SceneView(this.views, {
          mode: '',
          bgColor: 0xffffff,              // 与原页面同色
          environment: false,
          shadowMapEnabled: true,         // 原页面虽开 shadowMap，但材质未开 receiveShadow，无可见阴影，这里保持一致
          fontUrl: '',                    // 本项目不内置 typeface，避免无谓 404
          dracoPath: BASE + '3d/draco/',
          floor: { enabled: false },
          floorReflection: { enabled: false },
          fog: { enabled: true, near: 160, far: 1200, color: 0x2f7f8f },
          // 半球光负责“墙面反光”：天光冷青、地面反光暗青，白墙被压成青灰，背光面也不会死黑
          hemiLight: { enabled: true, skyColor: DAY_LIGHT.hemiSky, groundColor: DAY_LIGHT.hemiGround, intensity: DAY_LIGHT.hemiIntensity },
          // 环境光压到冷蓝灰、强度收得很低，阴影区域才不会被人造环境光填平
          ambLight: { enabled: true, color: DAY_LIGHT.ambColor, intensity: DAY_LIGHT.ambIntensity },   // r187 物理光照单位，原 r140 的 2 需放大约 π 倍
          dirLight: {
            enabled: true,
            // 主光颜色与强度都从 DAY_LIGHT 取，昼夜切换后的白天值与这里完全一致
            color: DAY_LIGHT.dirColor,
            intensity: DAY_LIGHT.dirIntensity,
            // 压低了高度：原来 y=850 几乎是垂直顶光，阴影全缩在物体脚下；现在斜射才有可看的地面投影
            position: { x: -110, y: 320, z: 220 },
            castShadow: true,
            // 正投影相机范围按楼体尺寸给（楼约 ±200），near/far 必须是正数
            shadowCameraLeft: -350,
            shadowCameraRight: 350,
            shadowCameraTop: 350,
            shadowCameraBottom: -350,
            shadowCameraNear: 1,
            shadowCameraFar: 1200,
            shadowCameraMapSize: { width: 2048, height: 2048 },
            bias: -0.0002,
            normalBias: 0.5,
            shadowRadius: 1.5,
            shadowIntensity: 1,          // 1 = 阴影吃到全黑程度，配合压暗的环境光才有实感
          },
          control: {
            enabled: true,
            enableDamping: true,
            dampingFactor: 0.8,
            zoomSpeed: 1.5,
            minDistance: 20,
            maxDistance: 1000,
          },
          postProcessing: {
            // 这个开关必须为 true：RendererFactory 只在创建时 pp.bloom.enabled 为 true 才把
            // UnrealBloomPass 装配进 composer（addPass 是一次性的）。传 false 的话
            // sceneView.bloomPass 直接是 null，运行期再怎么赋值都开不出来
            enabled: true,
            output: { toneMapping: THREE.NoToneMapping, toneMappingExposure: 1 }, // 原页面 r140 不做色调映射，组件默认 ACES 会把灰阶压暗
            // 装配进来但先不参与渲染：初始 strength 0 + 创建后 enabled=false，白天整条 pass 跳过
            bloom: { enabled: true, strength: 0, radius: 0.35, threshold: 0.78 },
            smaa: { enabled: true },
            // 暗角：背景现在不透明（scene.background 有底色），vignette 能实打实压暗四角
            vignette: { enabled: true, darkness: 0.75, offset: 1.6 },
            gtao: { enabled: false },
            film: { enabled: false },
            bokeh: { enabled: false },
            outline: { enabled: false },
          },
        })
        scene = sceneView.scene
        camera = sceneView.camera
        camera.fov = 45                 // 原页面 45°，组件默认 50°
        camera.updateProjectionMatrix()
        camera.position.copy(this.modelCameras[this.viewIndex].position)
        controler = sceneView.controls

        // 文本层默认 z 100/200，会让标签盖住按钮与加载遮罩，这里压回原页面的 1/2
        if (sceneView.textLayer) {
          sceneView.textLayer.render2d.domElement.style.zIndex = 2
          sceneView.textLayer.render3d.domElement.style.zIndex = 1
        }

        // 原页面第二盏平行光（对称补光），组件只给一盏，这里补上
        // 补光用冷青，把背光面拉成冷色调，避免整片灰白；颜色/强度同样取自 DAY_LIGHT
        const fillLight = new THREE.DirectionalLight(DAY_LIGHT.fillColor, DAY_LIGHT.fillIntensity)
        // 与主光严格对称，两个方向的光才是一套（主光是 (-110,320,220)）
        fillLight.position.set(110, 320, -220)
        scene.add(fillLight)
        this.fillLight = fillLight

        // 白天不需要泛光（管线里本来就关了），留着这句兜底
        if (sceneView.bloomPass) sceneView.bloomPass.enabled = false

        // 白天背景用天空盒：项目自带的 BlueSky 六面图（public/3d/BlueSky）
        // 贴图是异步加载的，没到之前先用底色兜着，加载完再替换（切到夜间则不动）
        scene.background = new THREE.Color(DAY_BG_COLOR)
        const skyBase = BASE + '3d/BlueSky/'
        const skyNames = ['posx', 'negx', 'posy', 'negy', 'posz', 'negz']
        new THREE.CubeTextureLoader().load(skyNames.map((n) => skyBase + n + '.jpg'), (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace
          this.daySky = markRaw(tex)
          if (!this.isNight) scene.background = tex
          // 白天的雾要和背景一个色：从侧面图的地平线区域采一个平均色当雾色，
          // 这样远处楼体是“融进天空”而不是蒙一层别的颜色（采样失败就沿用 0x2f7f8f 兜底）
          const img = tex.images && tex.images[4]
          if (img) {
            try {
              const cv = document.createElement('canvas')
              cv.width = img.width
              cv.height = img.height
              const ctx = cv.getContext('2d')
              ctx.drawImage(img, 0, 0)
              const y0 = Math.floor(img.height * 0.68)
              const px = ctx.getImageData(0, y0, img.width, img.height - y0).data
              let r = 0, g = 0, b = 0, n = 0
              for (let i = 0; i < px.length; i += 4 * 13) {
                r += px[i]; g += px[i + 1]; b += px[i + 2]; n++
              }
              if (n) {
                const fogC = new THREE.Color().setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace)
                this.dayFogColor = markRaw(fogC)
                if (!this.isNight && scene.fog) scene.fog.color.copy(fogC)
              }
            } catch (e) {
              // 取不到就算了，config 里 0x2f7f8f 继续兜底
            }
          }
        })

        // 漫游相机
        this.roamingCamera = markRaw(new THREE.PerspectiveCamera(45, this.views.clientWidth / this.views.clientHeight, 1, 5000))

        // 每帧业务回调交给组件驱动，start() 后自动跑
        sceneView.animateCallback = (delta) => this.animationStep(delta)
        sceneView.start()
      },
      // 昼夜切换入口（右上角按钮）
      toggleDayNight() {
        this.applyDayNight(!this.isNight)
      },
      // 一次把背景色 / 环境光 / 主光 / 补光 / 半球光同时换过去，平滑过渡 0.7s
      applyDayNight(night, animate = true) {
        this.isNight = night
        if (!sceneView || !sceneView.ambLight) return
        // 夜里人物换成全息网格，白天还原实体材质
        this.applyPersonHolo(night)
        // 背景：白天走天空盒、夜间走纯色。贴图没法做颜色插值，这里直接切，灯光照旧平滑过渡
        scene.background = night ? new THREE.Color(NIGHT_BG_COLOR) : this.daySky || new THREE.Color(DAY_BG_COLOR)
        // 雾色：白天跟背景（天空盒地平线）同一个色，夜里压到近黑青
        if (scene.fog) {
          if (night) scene.fog.color.set(0x0b1e26)
          else if (this.dayFogColor) scene.fog.color.copy(this.dayFogColor)
          else scene.fog.color.set(0x2f7f8f)
        }
        const amb = sceneView.ambLight
        const dir = sceneView.dirLight
        const fill = this.fillLight
        const bloom = sceneView.bloomPass
        const hemi = sceneView.hemisphereLight

        const from = {
          ambC: amb.color.clone(),
          ambI: amb.intensity,
          dirC: dir.color.clone(),
          dirI: dir.intensity,
          fillC: fill ? fill.color.clone() : new THREE.Color(DAY_LIGHT.fillColor),
          fillI: fill ? fill.intensity : 0,
          hemiSkyC: hemi ? hemi.color.clone() : new THREE.Color(DAY_LIGHT.hemiSky),
          hemiGroundC: hemi ? hemi.groundColor.clone() : new THREE.Color(DAY_LIGHT.hemiGround),
          hemiI: hemi ? hemi.intensity : 0,
          gridC: this.groundGrid ? this.groundGrid.material.uniforms.uColor.value.clone() : new THREE.Color(GROUND_GRID_COLOR_DAY),
          gridO: this.groundGrid ? this.groundGrid.material.uniforms.uOpacity.value : GROUND_GRID_OPACITY_DAY,
          bloomI: bloom ? bloom.strength : 0,
        }
        // 目标值全部走常量：白天 = 初始化那套，晚上 = NIGHT_LIGHT，避免两处写死后切回来走样
        const to = night
          ? {
              ambC: new THREE.Color(NIGHT_LIGHT.ambColor),
              ambI: NIGHT_LIGHT.ambIntensity,
              dirC: new THREE.Color(NIGHT_LIGHT.dirColor),
              dirI: NIGHT_LIGHT.dirIntensity,
              fillC: new THREE.Color(NIGHT_LIGHT.fillColor),
              fillI: NIGHT_LIGHT.fillIntensity,
              hemiSkyC: new THREE.Color(NIGHT_LIGHT.hemiSky),
              hemiGroundC: new THREE.Color(NIGHT_LIGHT.hemiGround),
              hemiI: NIGHT_LIGHT.hemiIntensity,
              gridC: new THREE.Color(GROUND_GRID_COLOR_NIGHT),
              gridO: GROUND_GRID_OPACITY_NIGHT,
              bloomI: 0.55,                          // 只让真正的亮面（标签、屏幕、窗外）晕光
            }
          : {
              ambC: new THREE.Color(DAY_LIGHT.ambColor),
              ambI: DAY_LIGHT.ambIntensity,
              dirC: new THREE.Color(DAY_LIGHT.dirColor),
              dirI: DAY_LIGHT.dirIntensity,
              fillC: new THREE.Color(DAY_LIGHT.fillColor),
              fillI: DAY_LIGHT.fillIntensity,
              hemiSkyC: new THREE.Color(DAY_LIGHT.hemiSky),
              hemiGroundC: new THREE.Color(DAY_LIGHT.hemiGround),
              hemiI: DAY_LIGHT.hemiIntensity,
              gridC: new THREE.Color(GROUND_GRID_COLOR_DAY),
              gridO: GROUND_GRID_OPACITY_DAY,
              bloomI: 0,
            }
        // 泛光只在夜里参与渲染，白天整条 pass 跳过，保证白天的像素与原来一致
        // 阈值必须高：这栋楼是灰白大块面，阈值一低整屏都会泛白糊成一团
        if (bloom) {
          bloom.enabled = night
          bloom.threshold = night ? 0.78 : 0.2
          bloom.radius = night ? 0.35 : 0.45
        }
        // 阴影只在白天开：夜里主光是月光、强度 0.28，投影出来只会是一片脏灰，还白吃一张贴图的开销
        const renderer = sceneView.renderer
        if (renderer) {
          renderer.shadowMap.enabled = !night
          renderer.shadowMap.needsUpdate = true
        }
        if (dir) {
          dir.castShadow = !night
          dir.shadow.needsUpdate = true
        }

        const tw = { t: 0 }
        new TWEEN.Tween(tw, true) // 第二个参数 true = 加入主组，否则 TWEEN.update 永远推不动它
          .to({ t: 1 }, animate ? 700 : 1)
          .easing(TWEEN.Easing.Quadratic.InOut)
          .onUpdate(() => {
            const t = tw.t
            amb.color.copy(from.ambC).lerp(to.ambC, t)
            amb.intensity = from.ambI + (to.ambI - from.ambI) * t
            dir.color.copy(from.dirC).lerp(to.dirC, t)
            dir.intensity = from.dirI + (to.dirI - from.dirI) * t
            if (fill) {
              fill.color.copy(from.fillC).lerp(to.fillC, t)
              fill.intensity = from.fillI + (to.fillI - from.fillI) * t
            }
            if (bloom) bloom.strength = from.bloomI + (to.bloomI - from.bloomI) * t
            if (hemi) {
              hemi.color.copy(from.hemiSkyC).lerp(to.hemiSkyC, t)
              hemi.groundColor.copy(from.hemiGroundC).lerp(to.hemiGroundC, t)
              hemi.intensity = from.hemiI + (to.hemiI - from.hemiI) * t
            }
            // 蜂窝网格跟着昼夜换亮度和透明度
            if (this.groundGrid) {
              const u = this.groundGrid.material.uniforms
              u.uColor.value.copy(from.gridC).lerp(to.gridC, t)
              u.uOpacity.value = from.gridO + (to.gridO - from.gridO) * t
            }
          })
          // 位图 sprite 不能靠 CSS 过渡，灯光过渡结束时统一重建一次昼夜配色
          .onComplete(() => this.refreshSpriteLabels(night))
          .start()
      },
      // 创建文本
      createText(model, className, text, position, type='2d', offset) {
        let element = document.createElement('div')
        let style = ''
        if(offset) {
          style = `transform: translate(${offset.x}, ${offset.y});`
        }
        element.innerHTML = `<div class="${className}" style="${style}"><span class="text-element">${text}</span></div>`
        // 文本层统一由 SceneView 的 TextLayer 创建（2d / 3ds / 3d 同款 DOM 结构）
        const cssText = sceneView.createText({
          element: element.firstElementChild,
          type,
          position,
        })
        if (!cssText) return
        if (type === '3ds') cssText.scale.set(0.1, 0.1, 0.1)
        cssText.name = `${text}_label`
        model.add(cssText)
      },
      createPointGeo() {
        for(let key in this.personObject) {
          let { doorDeviceP, offset } = this.personObject[key]
          this.createText(this.doorDeviceGroup, 'point-text', this.$t('acsThree.rfid', { room: key }), doorDeviceP, '2d', offset)
        }
        scene.add(this.doorDeviceGroup)
      },
      // 加载 GLB 模型的方法（走 SceneView 的 loaderHub，Draco 已按 dracoPath 配置）
      loadGLBModel(filePath, showLoading) {
        return new Promise((resolve, reject) => {
          sceneView.loadGLB(
            filePath,
            (gltf) => resolve(gltf),
            (xhr) => {
              if (showLoading) {
                this.progress = Math.floor(xhr.loaded / SCENE_GLB_SIZE * 100)
              }
            },
            (error) => {
              console.error('An error happened', error)
              reject(error)
            }
          )
        })
      },
      // 处理房间模型
      handerRooms(gltf) {
        let model = gltf.scene;
        model.position.set(1720, 0, -320);
        model.scale.set(10, 10, 10);
        scene.add(model);

        // 平移限制：拿房间模型的世界包围盒去夹 controls.target 的 x/z，
        // 拖到模型外面就会被边界推回，避免把整栋楼拖出屏幕只剩一片背景
        model.updateMatrixWorld(true)
        const modelBox = new THREE.Box3().setFromObject(model)
        const panPadding = 100        // 留一点余量，目标点能稍微探出楼体边缘，手感不硬
        sceneView.params.control.panLimit = {
          enabled: true,
          min: { x: modelBox.min.x - panPadding, z: modelBox.min.z - panPadding },
          max: { x: modelBox.max.x + panPadding, z: modelBox.max.z + panPadding },
        }

        // 蜂窝地板：不再铺实体底板，只保留这一张带 shader 的透明平面当"地板"
        // 平面尺寸仍按模型包围盒放大 3 倍，漫游拉远时网格能一直铺到视野边缘
        {
          const sizeX = (modelBox.max.x - modelBox.min.x) * GROUND_SCALE
          const sizeZ = (modelBox.max.z - modelBox.min.z) * GROUND_SCALE
          const gridGeo = new THREE.PlaneGeometry(sizeX, sizeZ)
          const cx = (modelBox.min.x + modelBox.max.x) / 2
          const cz = (modelBox.min.z + modelBox.max.z) / 2
          // 网格从楼体附近开始淡出、越往外越实：不然楼内缝隙里也会透出蜂窝，看着像地上贴了墙纸
          const radius = Math.max(modelBox.max.x - modelBox.min.x, modelBox.max.z - modelBox.min.z) / 2
          const gridMat = createGroundHexMaterial({
            color: GROUND_GRID_COLOR_DAY,
            scale: GROUND_GRID_SCALE,
            opacity: GROUND_GRID_OPACITY_DAY,
            lineWidth: GROUND_GRID_LINE_WIDTH,
            center: { x: cx, y: cz },
            inner: radius * 0.95,
            outer: radius * 1.75,
            sweepMaxR: Math.hypot(sizeX, sizeZ) / 2,
            sweepWidth: GROUND_SWEEP_WIDTH,
            sweepColor: GROUND_SWEEP_COLOR,
            sweepOn: 1,
          })
          const grid = new THREE.Mesh(gridGeo, gridMat)
          grid.rotation.x = -Math.PI / 2
          // 没有底板了，网格自己就是地面：落在模型最低点下方一点，避免和模型自带地砖打架
          grid.position.set(cx, -0.1, cz)
          grid.renderOrder = 1
          grid.name = 'acs_ground_grid'
          scene.add(grid)
          this.groundGrid = markRaw(grid)
        }
        // 阴影：家具/隔断把影子投到地砖上，地砖自己接收；玻璃这类透明材质只接收不投射，避免出现黑块
        model.traverse((obj) => {
          if (!obj.isMesh) return
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
          const hasTransparent = mats.some((m) => m && m.transparent)
          obj.receiveShadow = true
          obj.castShadow = !hasTransparent
        })
        // 开门动画收集
        if (gltf.animations && gltf.animations.length > 0) {
          mixer = new THREE.AnimationMixer(model);
          let animationClip = gltf.animations[0]
          let trackObj = { 1901: [], 1907: [] }
          animationClip.tracks.forEach((track) => {
            if(track.name.includes('对象001') || track.name.includes('Rectangle017')) {
              trackObj[1901].push(track)
            }
            if(track.name.includes('youmen') || track.name.includes('zuomen')) {
              trackObj[1907].push(track)
            }
          })
          for(let key in trackObj) {
            const singleTrackClip = new THREE.AnimationClip(
              `${animationClip.name}_track_${key}`, // 新剪辑的名称
              -1, // 持续时间，-1 表示自动计算
              trackObj[key] // 只包含当前 track
            ); 
            // 创建动画动作
            this.actions[key] = markRaw(mixer.clipAction(singleTrackClip));
            // 设置动画不循环
            this.actions[key].setLoop(THREE.LoopOnce);
            this.actions[key].clampWhenFinished = true;
          }
        }

        model.on('click', (g, m, p) => {
          let { x, y, z } = {x: Math.round(p.x), y: Math.round(p.y), z: Math.round(p.z)};
          console.debug('点击',m, camera.position, JSON.stringify([x,0,z]), { x, y: 0, z });
        });
        // 蓝色玻璃材质
        const glassMaterial = new THREE.MeshPhysicalMaterial({
          color: 0x66a3ff,
          transparent: true,
          depthWrite: false,
          opacity: 0.4,
          roughness: 0.2,
          metalness: 0.0,
          transmission: 0.8,
          ior: 1.8,
          name: 'boli'
        });
        model.traverse((child) => {
          // 查找所有包含 'boli' 的材质并替换为蓝色玻璃材质
          if (child.isMesh) {
            if (Array.isArray(child.material)) {
              child.material = child.material.map((mat) => {
                if (mat.name && mat.name.includes('boli')) {
                  return glassMaterial;
                }
                return mat;
              });
            } else if (child.material.name && child.material.name.includes('boli')) {
              child.material = glassMaterial;
            }
          }
          if (child.name === '1907MEN') {
            child.traverse((itemChild) => {
              if (itemChild.isMesh) {
                itemChild.material = glassMaterial;
              }
            });
          }
            // 找到名称为 diantikousuoyoushuzi 设置为金属材质
          if (child.isMesh && (child.name.includes('文本') || child.name.includes('Text'))) {
            child.material = new THREE.MeshStandardMaterial({
              color: 0xeeeeee, // 白色,
              roughness: 0.3, // 粗糙度
              metalness: 0.6 // 金属度
            });
          }
          // 收集需要闪烁的球体
          if (child.name.includes('检验机')) {
            let key = child.name == '检验机'? '1901' : '1907'
            child.children.forEach((itemChild) => {
              if (itemChild.isMesh && itemChild.name.includes('Sphere')) {
                // 保存需要闪烁的球体
                this.flashingSpheres[key].push(markRaw(itemChild));
                // 初始化材质
                itemChild.material = new THREE.MeshBasicMaterial({
                  color: 0xff0000,
                  transparent: true,
                  depthWrite: false, // 关闭深度写入
                  opacity: 0.8 // 初始透明度设为 1
                });
                itemChild.material.color.multiplyScalar(0.1);
                // 为球体创建点光源
                const pointLight = new THREE.PointLight(0xff0000, 0, 10); // 颜色、初始强度、距离
                // 创建一个临时的 Vector3 对象来存储世界位置
                const worldPosition = new THREE.Vector3();
                // 获取小球在世界坐标系中的位置
                itemChild.getWorldPosition(worldPosition);
                // 设置点光源的位置为小球的世界位置
                pointLight.position.copy(worldPosition); 
                pointLight.position.y -= 0.1; 
                itemChild.add(pointLight); // 将光源添加到球体上
                scene.add(pointLight); // 将光源添加到场景中
                // 保存光源到球体对象上，方便后续访问
                itemChild.pointLight = pointLight;
              }
            });
          }
          // 查找楼顶对象，根据实际模型中楼顶的名称修改
          if (child.name === 'louban') { // 假设楼顶对象名称为 'Roof'
            roofObject = child;
          }
          if(child.name === 'beijingqiang') { // 假设门对象名称为 'Door'
            child.visible = false
          }
        });
        console.log(model)
      },
      // 处理男性人物模型
      handerPersonMan(gltf) {
        let model = gltf.scene
        model.position.set(0, 7, 0);
        model.scale.set(6.6, 6.6, 6.6);
        model.rotation.set(0, -Math.PI / 2, 0);
        // 人物只投影不受影：白天脚下才有影子立得住，自身不接收可避免身体上的脏阴影
        model.traverse((obj) => {
          if (!obj.isMesh) return
          obj.castShadow = true
          obj.receiveShadow = false
        })
        let group = new THREE.Group();
        group.add(model);
         // 过滤掉位置轨道，使人物原地动画
        if (gltf.animations && gltf.animations.length > 0) {
          const animations = gltf.animations.map(animation => {
            const newTracks = animation.tracks.filter(track => {
              return !track.name.endsWith('.position'); 
            });
            return new THREE.AnimationClip(animation.name, animation.duration, newTracks);
          });
          group.animations = animations;
        }
        this.personMan = markRaw(group)
      },
      // 处理女男性人物模型
      handerPersonWoman(gltf) {
        let model = gltf.scene
        model.position.set(0, 1.2, 0);
        model.scale.set(7, 7, 7);
        // 同男性：白天投影，自身不接收
        model.traverse((obj) => {
          if (!obj.isMesh) return
          obj.castShadow = true
          obj.receiveShadow = false
        })
        let group = new THREE.Group();
        group.animations = gltf.animations;
        group.add(model);
        this.personWoman = markRaw(group)
      },
      // 夜间把人物换成全息网格材质，白天还原成模型自带材质
      // 开的时候先把原来的材质记进 userData.solidMaterial，切回来才有东西可还原
      applyPersonHolo(on) {
        const roots = [this.personMan, this.personWoman, ...this.scenePersons]
        roots.forEach((root) => {
          if (!root) return
          // 扫光起止高度取“模型空间”的包围盒（各 mesh 绑定姿势 bbox 的并集）：
          // 这套坐标和 shader 里的 vModelY 完全同一空间，缩放、位置、mesh 拆分都不影响
          if (on && !root.userData.holoMat) {
            const box = new THREE.Box3()
            root.traverse((obj) => {
              if (!obj.isMesh || !obj.geometry) return
              if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox()
              box.union(obj.geometry.boundingBox)
            })
            const mat = createHoloPersonMaterial()
            if (box.max.y > box.min.y) {
              mat.uniforms.uYMin.value = box.min.y
              mat.uniforms.uYMax.value = box.max.y
            }
            root.userData.holoMat = markRaw(mat)
          }
          root.traverse((obj) => {
            if (!obj.isMesh) return
            if (on) {
              if (!obj.userData.solidMaterial) obj.userData.solidMaterial = obj.material
              // 人物的 mesh 可能是多材质（glb 按几何分组切了多个 material group），
              // 直接赋单个材质会让 groups 的材质索引越界，渲染出来就是人物整个不见
              obj.material = Array.isArray(obj.userData.solidMaterial)
                ? obj.userData.solidMaterial.map(() => root.userData.holoMat)
                : root.userData.holoMat
              // depthTest 已在材质里关掉，这里再抬渲染顺序 + 关视锥剔除：
              // 顺序 10 保证全息层压在场景最上面；关剔除避免人物走到画面边缘时整块被剔掉
              obj.renderOrder = 10
              obj.frustumCulled = false
            } else if (obj.userData.solidMaterial) {
              obj.material = obj.userData.solidMaterial
              delete obj.userData.solidMaterial
              obj.renderOrder = 0
              obj.frustumCulled = true
            }
          })
        })
      },
      // 场景自适应（画布 / 文本层尺寸都由组件统一处理）
      resizeView() {
        if (!sceneView) return
        sceneView.resizeView()
        const w = this.views.clientWidth
        const h = this.views.clientHeight
        if (this.roamingCamera && h > 0) {
          this.roamingCamera.aspect = w / h
          this.roamingCamera.updateProjectionMatrix()
        }
      },
      // 场景销毁
      sceneClear() {
        window.removeEventListener('resize', this.resizeView)
        this.personMan = null
        this.personWoman = null
        this.groundGrid = null
        this.activeDoorIndex = []
        this.actions = {}
        if (this.closeTimer) clearTimeout(this.closeTimer)
        if (this.resetTimer) clearTimeout(this.resetTimer)
        if (sceneView) {
          sceneView.animateCallback = null
          sceneView.clear()
          sceneView = null
        }
        scene = null
        camera = null
        controler = null
      },
      // tween动画
      thingAnimate(start, end, duration) {
        let d = duration;
        if(!duration) {
          d = start.distanceTo(end)
          d = Math.floor(d)*2.5
          d = d < 1500 ? 1500 : d
          d = d < 800 ? 800 : d
        }
        // v25 的 Tween(object, group) 必须显式加入组（true = 主组），否则 TWEEN.update 永不推进
        let tween = new TWEEN.Tween(start, true)
            .to(end, d)
            .easing(TWEEN.Easing.Cubic.Out)
            .repeat(0)
            .start()
            console.log(start)
        return new Promise((resolve) => {
          tween.onComplete(() => {
            resolve(tween) 
          })
        })
      },
      // 门禁闪烁
      onFlashLight(state) {
        const time = Date.now() * 0.001; // 获取当前时间
        let lightSperes = []
        this.activeDoorIndex.forEach((key) => {
          // 闪灯条件是门开了，还有人员在门附近
          if(this.personObject[key].psersonList.length > 0){
            lightSperes = lightSperes.concat(this.flashingSpheres[key])
          }
        })
        lightSperes.forEach((sphere) => {
          const newOpacity = state == 1 ? Math.abs(Math.sin(time)) : 1; // 使用正弦函数计算透明度
          sphere.material.opacity = newOpacity;
          if (state !== 1) {
            // 降低颜色强度
            sphere.material.color.multiplyScalar(0.1);
          } else {
            // 恢复原始颜色
            sphere.material.color.setHex(0xff0000); 
          }
          sphere.material.needsUpdate = true; // 标记材质需要更新
          // 动态调整灯光强度
          if (sphere.pointLight) {
            sphere.pointLight.intensity = state == 1 ?  newOpacity * 2 : 0; // 调整灯光强度
          }
        });
      },
      // 打开门，key为门的索引
      openDoor(key) {
        if(this.actions[key]) {
          if(!this.activeDoorIndex.includes(key)) this.activeDoorIndex.push(key);
            const roomAction = this.actions[key];
            // 开门动画时间
            const clipDuration = roomAction.getClip().duration;
            const delayDuration = this.closeDelay; // 延迟时间
            // 关门
            if (roomAction && roomAction.time == 0) {
              roomAction.timeScale = 1;
              roomAction.reset();
              roomAction.play();
              this.closeTimer = setTimeout(() => {
                this.closeDoor(key)
              }, clipDuration * 1000 + delayDuration);
            }else if(roomAction.time == 4){
              //门已打开，等待关门
              if(this.closeTimer) clearTimeout(this.closeTimer)
              this.closeTimer = setTimeout(() => {
                this.closeDoor(key)
              }, delayDuration);
            }else if(roomAction.timeScale === -1) {
              // 门正在关闭，来人重新打开
              roomAction.timeScale = 1;
              const remainingTime = clipDuration - roomAction.time;
              if(this.closeTimer) {
                clearTimeout(this.closeTimer)
                clearTimeout(this.resetTimer)
                this.resetTimer = null
              }
              this.closeTimer = setTimeout(() => {
                this.closeDoor(key)
              }, delayDuration + remainingTime * 1000);
            }
        }
      },
      // 关门重置参数
      closeDoor(key) {
        const roomAction = this.actions[key];
        const clipDuration = roomAction.getClip().duration;
        roomAction.reset();
        roomAction.timeScale = -1; // 设置时间缩放为负数，实现反向播放
        roomAction.time = clipDuration;
        roomAction.play();
        if (roomAction && roomAction.time == clipDuration) {
          roomAction.reset();
          roomAction.timeScale = -1; // 设置时间缩放为负数，实现反向播放
          roomAction.time = clipDuration;
          roomAction.play();
          this.resetTimer = setTimeout(() => {
            roomAction.timeScale = 1;
            roomAction.time = 0;
            this.activeDoorIndex.splice(this.activeDoorIndex.findIndex(val => val == key), 1);
          }, clipDuration * 1000);
        }
      },
      // 运行轨迹动画
      async runTrajectory() {
        this.isRunPath = !this.isRunPath;
        if(!this.isRunPath) {
          this.isRoaming = false;
          controler.enabled = true
          this.resetTrajectory()
          this.drawTrajectoryLine()
          return
        }
        this.resetTrajectory()
        let sex = this.userInfo.sex === 'man' ? 'man' : 'woman'   // 归一化：'1' 等旧字段值按女模（与原 person 选择逻辑一致）
        let person = sex == 'man' ? this.personMan : this.personWoman
        // 夜间演示时材质已经是全息 shader，直接 clone 会把 shader 存成“原材质”，
        // 切回白天就还原不回模型贴图了——所以先还原成实体材质再克隆
        if (this.isNight) this.applyPersonHolo(false)
        // 克隆材质并设置可透明
        person.traverse((child) => {
          if (child.isMesh) {
            if (Array.isArray(child.material)) {
              child.material = child.material.map((mat) => {
                const clonedMat = mat.clone();
                clonedMat.transparent = true;
                clonedMat.depthWrite = true;
                return clonedMat;
              });
            } else {
              const clonedMat = child.material.clone();
              clonedMat.transparent = true;
              clonedMat.depthWrite = true;
              child.material = clonedMat;
            }
          }
        });
        this.scenePersons.push(markRaw(person))
        // 为每个克隆人物创建独立的动画混合器
        const personMixer = new THREE.AnimationMixer(person);
        let personWalkAction;
        if (person.animations && person.animations.length > 0) {
          let animationClip = person.animations[0].clone(true);
          // 创建动画动作
          personWalkAction = personMixer.clipAction(animationClip);
          // 设置循环播放
          personWalkAction.setLoop(THREE.LoopRepeat);
        }
        this.createText(person, `asc-${sex}-name`, this.userInfo.visitorName, {x: 0, y: 52, z: 0});
        person.name = this.userInfo.visitorName
        scene.add(person);
        // 克隆完再套回全息材质（夜间演示时人物一进场就是网格状态）
        if (this.isNight) this.applyPersonHolo(true)
        person.mixer = personMixer;
        person.personWalkAction = personWalkAction
        if(personWalkAction) {
          personWalkAction.reset();
          personWalkAction.play();
        }
        this.runPathAnimation(person);
        await this.switchToView(0)
      },
      // 相机跟随
      onFollowing() {
        this.isRoaming = !this.isRoaming; 
        // 根据相机跟随状态设置控制器是否可用
        if (controler) {
          controler.enabled = !this.isRoaming;
        }
        if(!this.isRoaming) {
          this.switchToView(0)
        }
      },
      // 漫游相机每帧贴住正在走的人物（人物停住时镜头也停在他身后，不会留在上一个机位）
      updateRoamingCamera() {
        const cam = this.roamingCamera
        const person = roamingPerson
        if (!cam || !person) return
        const { y, z } = this.cameraOffset
        const dir = new THREE.Vector3()
        person.getWorldDirection(dir)
        // 退到人物背后 z（z 为负值），再抬高 y
        cam.position.copy(person.position).addScaledVector(dir, z)
        cam.position.y += y
        // 看向人物前方 cameraTargetOffset.z 处，高度取 cameraTargetOffset.y
        const lookAtPoint = new THREE.Vector3().copy(person.position)
        lookAtPoint.addScaledVector(dir, this.cameraTargetOffset.z)
        lookAtPoint.y = this.cameraTargetOffset.y
        cam.lookAt(lookAtPoint)
      },
      // 重置轨迹
      resetTrajectory() {
        TWEEN.removeAll()
        // 清空人物
        this.scenePersons.forEach((person) => {
          if (person.mixer) {
            person.mixer.stopAllAction();
          }
          const nameLabel = person.getObjectByName(`${person.name}_label`);
          if (nameLabel) {
            person.remove(nameLabel);
          }
          scene.remove(person);
        });
        this.scenePersons = [];
        // 清空轨迹
        scene.remove(this.trajectoryLine);
        this.trajectoryLine.children = [];
        this.trajectoryLine = markRaw(new THREE.Group());
        scene.add(this.trajectoryLine)
        // 清空闪烁
        for (let key in this.personObject) {
          if(this.personObject[key].psersonList.length == 1) {
            this.personObject[key].psersonList = []
          }
        }
        // 关闭闪灯
        this.onFlashLight(0);
        controler.enabled = true
      },
      // 人物路径
      async runPathAnimation(person) {
        let duration = 2000;
        let path = this.getMovePath()
        roamingPerson = person
        for (let i = 0; i < path.length; i++) {
          const item = path[i];
          const nextItem = path[i + 1];
          let currentItem = this.personObject[item.key];
          if (i === 0) {
            currentItem.psersonList.push(markRaw(person));
            console.debug(`开始从房间${item.key}进入`)
            this.$emit('enterRoom', item)
            this.openDoor(item.key)
            this.createRoomPaths(null,item.key)
            await this.moveLineToPerson(person, item.start, item.end, duration)
            console.debug(`开始从房间${item.key}出来`)
            this.greyLastPath()
            this.createRoomPaths(item.key, nextItem.key)
            this.fadeOutCharacter(duration, person, true)
            this.openDoor(item.key)
            await this.moveLineToPerson(person, item.end, item.start)
            this.onFlashLight(0)
            currentItem.psersonList = []
          } else {
            const prevItem = path[i - 1];
            const prevRoomKey = prevItem.key;
            const currentRoomKey = item.key;
            const keyAB = `${prevRoomKey}.${currentRoomKey}`;
            const keyBA = `${currentRoomKey}.${prevRoomKey}`;
            let intermediatePoints = [];
            if (roomLineData[keyAB]) {
              intermediatePoints = roomLineData[keyAB];
            } else if (roomLineData[keyBA]) {
              intermediatePoints = [...roomLineData[keyBA]].reverse();
            }
            const prevEnd = this.personObject[prevItem.key].startP;
            console.debug(`从房间${prevItem.key}到房间${item.key}`)
            //开始从上一个房间走到当前房间
            let lastPosition = prevEnd;
            for (const point of intermediatePoints) {
              const targetPoint = new THREE.Vector3(point[0], point[1], point[2]);
              await this.moveLineToPerson(person, lastPosition, targetPoint);
              lastPosition = targetPoint;
            }
            await this.moveLineToPerson(person, lastPosition, item.start)
            console.debug(`到达房间${item.key}房间门口`)
            currentItem.psersonList.push(markRaw(person));
            this.$emit('enterRoom', item)
            //开始进入房间
            this.openDoor(item.key)
            await this.moveLineToPerson(person, item.start, item.end, duration)
            console.debug(`进入到房间${item.key}完成`)
            //开始从房间出来
            this.openDoor(item.key)
            this.greyLastPath()
            if(nextItem) {
              this.createRoomPaths(item.key, nextItem.key)
            }
            if(i !== path.length - 1 || item.departureTime) {
              if(i == path.length - 1) this.createRoomPaths(item.key)
              this.fadeOutCharacter(duration, person, true)
              await this.moveLineToPerson(person, item.end, item.start)
              console.debug(`从房间${item.key}出来`)
            }
            // 演示结束, 重置
            if(i == path.length - 1) {
              this.isRunPath = false
              this.isRoaming = false
              this.resetTrajectory()
              this.drawTrajectoryLine()
            }
            this.onFlashLight(0)
            currentItem.psersonList = [];
          }
        }
      },
      // 获取移动路径
      getMovePath() {
        let path = [], isStart = true
        let trackDetailList = JSON.parse(JSON.stringify(this.userInfo.trackDetailList || []))
        trackDetailList.forEach(item => {
          let roomCode = parseInt(item.readerName)
          // if(roomCode != 1901 && roomCode != 1907) return
          path.push({
            ...item,
            key: roomCode,
            isStart,
            start: this.personObject[roomCode].startP,
            end: this.personObject[roomCode].endP
          })
          isStart = false
        })
        return path
      },
      // 绘制轨迹线
      drawTrajectoryLine() {
        const paths = this.getMovePath();
        for (let i = 0; i < paths.length - 1; i++) {
          const startKey = paths[i].key;
          const endKey = paths[i + 1].key;
          this.createRoomPaths(startKey, endKey);
        }
      },
      // 轨迹线变灰（历史路径退成暗青灰，别用纯灰，纯灰在冷色场景里发脏）
      greyLastPath() {
        let index = this.trajectoryLine.children.length - 1;
        let line = this.trajectoryLine.children[index]
        this.thingAnimate(line.material.color, new THREE.Color(0x3f6b73), 500)
      },
      // 创建房间路径线
      createRoomPaths(startKey, endKey) {
        let len = this.trajectoryLine.children.length;
        // 轨迹色走场景主色系的冷青（贴图 arrow.svg 本身是白色，颜色全由这里染）
        // 原来的 0x00ee00 纯绿在灰白楼体上又抢眼又割裂，和界面那套冷青对不上
        const material = new THREE.MeshBasicMaterial({
          color: new THREE.Color('#45e6e2'),
          map: arrowTexture,
          transparent: true,
          opacity: 0.9,
          depthWrite: false
        });
        const points = [];
        const tanslateY = 1.8 + len * 0.3;
        if(startKey && endKey) {
          let key = `${startKey}.${endKey}`;
          const roomLine = roomLineData[key] || [...roomLineData[`${endKey}.${startKey}`]].reverse();
          const roomA = this.personObject[startKey];
          const roomB = this.personObject[endKey];
          points.push(new THREE.Vector3(roomA.endP.x, roomA.endP.y + tanslateY, roomA.endP.z));
          points.push(new THREE.Vector3(roomA.startP.x, roomA.startP.y + tanslateY, roomA.startP.z));
          roomLine.forEach((point) => {
            points.push(new THREE.Vector3(point[0], point[1] + tanslateY, point[2]));
          })
          points.push(new THREE.Vector3(roomB.startP.x, roomB.startP.y + tanslateY, roomB.startP.z));
          points.push(new THREE.Vector3(roomB.endP.x, roomB.endP.y + tanslateY, roomB.endP.z));
        }else if(startKey) {
          const roomA = this.personObject[startKey];
          points.push(new THREE.Vector3(roomA.endP.x, roomA.endP.y + tanslateY, roomA.endP.z));
          points.push(new THREE.Vector3(roomA.startP.x, roomA.startP.y + tanslateY, roomA.startP.z));
        }else if(endKey) {
          const roomB = this.personObject[endKey];
          points.push(new THREE.Vector3(roomB.startP.x, roomB.startP.y + tanslateY, roomB.startP.z));
          points.push(new THREE.Vector3(roomB.endP.x, roomB.endP.y + tanslateY, roomB.endP.z));
        }
        // 轨迹带改用公共的 ribbonGeometry（带宽度的平面线），替掉 three.path 的 PathPointList + PathGeometry：
        // 高度传 null 表示沿用每个点自己的 y；tension 0.1 让转角只留一点圆角，带宽不会在直角处被挤没
        const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.05)
        const samples = curve.getPoints(Math.max(60, Math.round(curve.getLength() / 1.5)))
        const geometry = sceneView.ribbonGeometry(samples, 5, false, null)
        if (!geometry) return
        const line = new THREE.Mesh(geometry, material);
      
        line.name = `line_${startKey}`;
        this.trajectoryLine.add(line)
      },
      // 人物移动设置
      moveLineToPerson(person, start, end, duration) {
        return new Promise((resolve) => {
          const targetPosition = new THREE.Vector3(end.x, end.y, end.z) ;
          const startPosition = new THREE.Vector3(start.x, start.y, start.z);
          person.position.copy(startPosition)   // three r150+ 中 position 为只读访问器，需 copy
          const speed = 0.008; 
          const distance = startPosition.distanceTo(targetPosition);
          const moveDuration = distance / speed;

          const direction = new THREE.Vector3().subVectors(targetPosition, startPosition).normalize();
          // 计算目标旋转角度，考虑人物默认朝向 Z 轴正方向
          let targetRotationY = Math.atan2(direction.x, direction.z);
          // 将弧度差转换为角度
          const angleDifference = (person.rotation.y - targetRotationY)
          if(Math.abs(angleDifference) > Math.PI) {
            let unit = angleDifference > 0 ? -1 : 1;
            targetRotationY -= unit * (Math.PI * 2); // 小角度旋转
          }
          // 根据旋转角度动态计算旋转时间，这里设置每弧度旋转时间为 500 毫秒
          let rotationTime = Math.floor(Math.abs(angleDifference) * 500);
          if(Math.abs(angleDifference) ==  Math.PI) {
            rotationTime = 0
          }
          // 使用 TWEEN 动画让人物旋转
          new TWEEN.Tween(person.rotation, true)
            .to({ y: targetRotationY }, rotationTime) //人物旋转动画
            .easing(TWEEN.Easing.Cubic.Out)
            .start();
          // 使用 TWEEN 动画让人物移动，并在移动过程中更新人物朝向
          new TWEEN.Tween(person.position, true)
            .to(targetPosition, moveDuration)
            .easing(TWEEN.Easing.Linear.None)
            .onUpdate(() => {
                // 更新漫游相机的位置和朝向
                if (this.isRoaming) {
                  let { y, z } = this.cameraOffset;
                  // 获取人物当前朝向的向量
                  const personDirection = new THREE.Vector3();
                  person.getWorldDirection(personDirection);
                  // 计算相机的偏移向量，让相机在人物背后偏移 -30
                  const offsetVector = personDirection.clone().multiplyScalar(z);
                  // 设置相机的位置，在人物位置基础上加上偏移向量，同时在 y 轴上做一定偏移
                  this.roamingCamera.position.copy(person.position).add(offsetVector);
                  this.roamingCamera.position.y += y; // 保持 y 轴的偏移

                  // 计算人物当前朝向的向量
                  const lookAtDirection = new THREE.Vector3();
                  person.getWorldDirection(lookAtDirection);
                  // 沿着人物朝向的向量延伸 x 个单位
                  let lookAtPoint = new THREE.Vector3();
                  lookAtPoint.copy(person.position).add(lookAtDirection.multiplyScalar(this.cameraTargetOffset.z));
                  lookAtPoint.y = this.cameraTargetOffset.y;
                  // 让漫游相机看向计算出的目标点
                  this.roamingCamera.lookAt(lookAtPoint);
                }
            })
            .onComplete(() => {
              resolve()
            })
            .start();
          if(duration) {
            setTimeout(() => {
              this.fadeOutCharacter(duration, person, false)
            }, moveDuration - duration);
          }
       })
      },
      // 人物消失动画
      fadeOutCharacter(fadeDuration, person, show) {
        const initialOpacity = show ? 0 : 1;
        const finalOpacity = show ? 1 : 0;
        // 遍历人物的所有网格并创建透明度动画
        person.traverse((child) => {
          if (child.isMesh || child.isCSS2DObject) {
            new TWEEN.Tween({ opacity: initialOpacity }, true)
              .to({ opacity: finalOpacity }, fadeDuration)
              .onUpdate(({ opacity }) => {
                if(child.material ||  child.element) {
                  if (child.isMesh) {
                    child.material.opacity = opacity; 
                  }else{
                    child.element.style.opacity = opacity;
                  }
                }
              })
              .start();
          }
        });
      },
      // 视角切换
      async switchToView(index) {
          if (this.viewIndex === index) return
          const prevIndex = this.viewIndex
          this.viewIndex = index
          const viewCamera = this.modelCameras[index]
          const homeCamera = this.modelCameras[0]
          // 上一次视角动画还没跑完就先掐断，避免两条补间同时写相机位置
          sceneView.stopFly(camera.position)
          const fly = (pos, target) => {
            controler.target.copy(target)
            return sceneView.flyTo(
              camera.position,
              [new THREE.Vector3(pos.x, pos.y, pos.z)],
              2500,
              null,
              TWEEN.Easing.Cubic.Out
            )
          }
          // 点“俯视图”：从当前位置平滑飞回初始机位
          if (index === 0) {
            await fly(homeCamera.position, homeCamera.target)
            return
          }
          // 从另一个房间切过来：先硬切回初始机位再俯冲，避免房间之间直线穿墙
          if (prevIndex !== 0) {
            controler.target.copy(homeCamera.target)
            camera.position.copy({ x: homeCamera.position.x, y: homeCamera.position.y, z: homeCamera.position.z })
            controler.update()
          }
          // 目标点先切过去：飞行期间每帧都会 lookAt 控制器 target，视线不会先飞后转
          await fly(viewCamera.position, viewCamera.target)
      },
      // 根据相机高度控制楼顶显示和隐藏
      async onChangeByDistance(renderCamera) {
        let textPostion = (renderCamera.position.y > roofHeight + 32) ? 52 : 14;
        let roomTopShow = renderCamera.position.y < roofHeight 
        this.scenePersons.forEach(person => {
          const nameLabel = person.getObjectByName(`${person.name}_label`);
          nameLabel.position.y = textPostion;
        })
        if(roofObject) {
          // 显示楼顶时加上延迟，解决进入时闪烁
          if(!roofObject.visible) await new Promise((resolve) => { setTimeout(() => resolve(), 100)})
          roofObject.visible = roomTopShow
        }
        // 根据相机高度切换 sprite 和 CSS2DObject
        // 没有 HTMLTexture 时不再造位图 sprite，门牌就靠 CSS2D 一直显示，避免位图与 DOM 两套样式并存
        this.doorDeviceGroup.children.forEach(child => {
          if (child.isSprite) {
            child.visible = this.htmlTextureEnabled && roomTopShow;
          } else if (child.isCSS2DObject) {
            child.visible = this.htmlTextureEnabled ? renderCamera.position.y >= roofHeight : true;
          }
        });
      },
      // 使用精灵材质设置门禁文本信息（HTMLTexture 可用才造 sprite，否则只用 CSS2D 那套标签）
      createDoorTextWithSprite() {
        // 一次性探测，onChangeByDistance 每帧直接读它，别反复拿 WebGL 上下文
        this.htmlTextureEnabled = htmlTextureSupported()
        if (this.htmlTextureEnabled) {
          for (let key in this.personObject) {
            const { doorDeviceP } = this.personObject[key];
            const text = this.$t('acsThree.rfid', { room: key });
            const sprite = this.createTextSprite(text);
            sprite.position.copy(doorDeviceP);
            // 将精灵添加到门设备组
            this.doorDeviceGroup.add(sprite); 
          }
        }
        // 将门设备组添加到场景（CSS2D 标签就在这个组里，不管走不走 sprite 都要 add）
        scene.add(this.doorDeviceGroup); 
      },
      // 创建文本精灵：内容走 HTML 渲染，不再手画圆角/渐变/红点
      createTextSprite(text) {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
          transparent: true,
          depthWrite: false,
          depthTest: false,
        }))
        sprite.visible = false
        sprite.userData.labelText = text
        sprite.userData.distanceThreshold = 50
        // 近距离不参与深度测试，避免被门框吃掉；缩放按位图像素尺寸换算
        sprite.updateScale = (cam) => {
          const distance = cam.position.distanceTo(sprite.position)
          sprite.material.depthTest = distance >= sprite.userData.distanceThreshold
          const pixelW = sprite.userData.pixelW || 140
          const pixelH = sprite.userData.pixelH || 40
          sprite.scale.set(pixelW * SPRITE_LABEL_SCALE, pixelH * SPRITE_LABEL_SCALE, 1)
        }
        this.renderSpriteLabel(sprite, this.isNight)
        return sprite
      },
      // 把 HTML 卡片画成 sprite 纹理：HTML → SVG <foreignObject> → canvas，
      // 圆角、渐变、描边、伪元素点全由浏览器排版，省掉 canvas 手绘那套
      renderSpriteLabel(sprite, night) {
        const text = sprite.userData.labelText
        if (!text || !this.views) return
        // 1. 借页面里真实的 .point-text 量尺寸（昼夜只差颜色，尺寸一致）
        const probe = document.createElement('div')
        probe.className = 'point-text'
        probe.textContent = text
        probe.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;pointer-events:none;white-space:nowrap'
        this.views.appendChild(probe)
        // 亚像素尺寸：文字宽度常带小数，向上取整会把最右/最下的 1px 描边连同斜切角一起吃掉
        const rect = probe.getBoundingClientRect()
        const w = rect.width
        const h = rect.height
        this.views.removeChild(probe)
        if (!w || !h) return

        // 浏览器开了 HTML-in-Canvas 就优先走"真实 DOM 当纹理"，配色与切角天然一致
        if (htmlTextureSupported()) {
          this.bindHtmlTexture(sprite, text)
        }
      },
      // 直接把页面上的 .point-text 元素交给 three 当纹理（HTML-in-Canvas 路径）
      bindHtmlTexture(sprite, text) {
        const el = document.createElement('div')
        el.className = 'point-text'      // 复用同一套 CSS：昼夜只是容器上的 .is-night，元素自己会重绘
        el.textContent = text
        el.style.cssText = 'position:absolute;left:0;top:0;margin:0;pointer-events:none;white-space:nowrap'
        this.views.appendChild(el)
        const w = el.offsetWidth
        const h = el.offsetHeight
        const tex = new THREE.HTMLTexture(el)
        tex.colorSpace = THREE.SRGBColorSpace
        if (sprite.material.map) sprite.material.map.dispose()
        sprite.material.map = tex
        sprite.material.needsUpdate = true
        sprite.userData.htmlEl = el
        sprite.userData.pixelW = w
        sprite.userData.pixelH = h
        sprite.updateScale(sceneView.camera)
      },
      // 昼夜切换后刷新一遍 sprite 纹理：位图要重建，HTMLTexture 只需让浏览器重绘一次
      refreshSpriteLabels(night) {
        this.doorDeviceGroup.children.forEach((child) => {
          if (!child.isSprite) return
          if (child.userData.htmlEl) {
            if (child.material.map) child.material.map.needsUpdate = true
            const canvas = sceneView && sceneView.renderer ? sceneView.renderer.domElement : null
            if (canvas && canvas.requestPaint) canvas.requestPaint()
            return
          }
          this.renderSpriteLabel(child, night)
        })
      },
      // 每帧业务逻辑（由 SceneView.animateCallback 驱动，渲染本身由组件完成）
      animationStep(delta) {
        // 漫游时把组件相机切到漫游相机，让渲染与文本层都跟着走
        const renderCamera = this.isRoaming ? this.roamingCamera : camera
        if (sceneView.camera !== renderCamera) sceneView.setCamera(renderCamera)
        // 漫游时每帧跟随人物（不依赖移动 tween，人物站着也别让镜头僵在原地）
        if (this.isRoaming) {
          this.updateRoamingCamera()
        }

        // 更新动画混合器
        if (mixer) {
          mixer.update(delta)
        }
        // 更新每个克隆人物的动画混合器
        this.scenePersons.forEach(person => {
          if (person.mixer) {
            person.mixer.update(delta)
          }
        })
        if (arrowTexture) {
          arrowTexture.offset.x -= 0.03
        }
        // 蜂窝地板的时间轴：扫光的半径推进全靠它，传不进去就整片静止
        if (this.groundGrid) {
          this.groundGrid.material.uniforms.uTime.value += delta
        }
        // 夜间人物的全息网格也在动：烧光的时间轴靠这个 uTime 往下滚
        // 每个 root 一份材质，所以得逐个推进，不能只推一个
        ;[this.personMan, this.personWoman, ...this.scenePersons].forEach((root) => {
          const mat = root && root.userData.holoMat
          if (mat) mat.uniforms.uTime.value += delta
        })
        // 实现闪烁效果
        this.onFlashLight(1)
        // 检查相机高度并控制楼顶显示和隐藏
        this.onChangeByDistance(renderCamera)
        // 更新所有 Sprite 的缩放
        this.doorDeviceGroup.children.forEach(child => {
          if (child.isSprite && child.updateScale) {
            child.updateScale(renderCamera)
          }
        })
      }
    },
    async mounted() {
      this.init()
      this.$nextTick(() => this.resizeView())
      // 调用加载 GLB 模型的方法，替换为实际的文件路径
      this.showLoading = true
      this.loadGLBModel(BASE + 'glb/scene/scene_opt.glb', true).then((gltf) => {
        setTimeout(() => {
          this.handerRooms(gltf)
          this.createPointGeo()
          // 使用精灵材质设置门禁文本信息
          this.createDoorTextWithSprite(); 
          // 先清空之前的路径
          this.isRunPath = false;
          this.isRoaming = false;
          this.resetTrajectory();
          this.drawTrajectoryLine()

          this.resizeView()   // 容器布局完成后校正画布尺寸
          this.showLoading = false
        }, 300)
      }) 
      // 加载女人物模型
      this.loadGLBModel(BASE + 'glb/woman.glb').then((gltf) => {
        this.handerPersonWoman(gltf)
      })
      // 加载男性人物模型
      this.loadGLBModel(BASE + 'glb/man.glb').then((gltf) => {
        this.handerPersonMan(gltf) 
      })
      window.addEventListener('resize', this.resizeView)
    },
    beforeUnmount() {
      this.sceneClear()
    }
  }
</script>

<style lang="scss" scoped>
.asc-home-three-view {
  width: 100%;
  height: 100%;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
  position: relative;
  background: #C7FFFF;
  transition: background 0.7s ease;
  &.is-night {
    /* 画布外的兜底底色也跟着压暗，避免切换瞬间边缘闪一块亮青 */
    background: #071018;
  }
  border: none;
  .home-view {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
  }
  /* 昼夜切换：右上角悬浮胶囊，深色玻璃 + 青边，与页内 HUD 同一套语言 */
  .day-night-btn {
    position: absolute;
    top: 18px;
    right: 22px;
    z-index: 12;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 34px;
    padding: 0 12px;
    cursor: pointer;
    color: #eaf9ff;
    font-size: 12px;
    letter-spacing: 1px;
    border-radius: 18px;
    border: 1px solid rgba(79, 209, 255, 0.55);
    background: linear-gradient(180deg, rgba(10, 32, 50, 0.86) 0%, rgba(5, 15, 26, 0.92) 100%);
    box-shadow: 0 0 14px -6px rgba(79, 209, 255, 0.9), inset 0 0 12px -8px rgba(124, 247, 196, 0.9);
    backdrop-filter: blur(4px);
    transition: border-color 0.35s ease, box-shadow 0.35s ease;
  }
  .day-night-btn:hover {
    border-color: rgba(124, 247, 196, 0.95);
    box-shadow: 0 0 18px -4px rgba(124, 247, 196, 0.95), inset 0 0 14px -6px rgba(79, 209, 255, 0.9);
  }
  .day-night-btn.is-night {
    color: #cfe4ff;
    border-color: rgba(122, 167, 255, 0.7);
  }
  .dn-icon {
    font-size: 14px;
    line-height: 1;
  }
  .dn-text {
    white-space: nowrap;
  }
  /* 小滑轨：左亮右暗，指示当前是白天还是夜里 */
  .dn-track {
    position: relative;
    display: inline-block;
    width: 26px;
    height: 14px;
    border-radius: 7px;
    background: linear-gradient(90deg, rgba(79, 209, 255, 0.85), rgba(122, 167, 255, 0.5));
    box-shadow: inset 0 0 6px -3px rgba(0, 0, 0, 0.9);
  }
  .dn-knob {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: #eaf9ff;
    box-shadow: 0 0 6px rgba(124, 247, 196, 0.9);
    transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
  }
  .is-night .dn-knob {
    transform: translateX(12px);
  }
  .view-buttons {
    position: absolute;
    top: 32px;
    right: 40px;
    z-index: 10;
    width: 120px;
    height: 40px;
    line-height: 40px;
    cursor: pointer;
  }
  .view-buttons-bottom {
    width: 100%;
    position: absolute;
    left: 0;
    bottom: 0;
    z-index: 9;
    pointer-events: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 14px 0 12px;
    background: linear-gradient(to top, rgba(3, 10, 18, 0.72) 0%, rgba(3, 10, 18, 0.22) 62%, transparent 100%);
    transition: 0.8s ease-in;
    transform: translateY(0);
    &::before {
      content: '';
      position: absolute;
      left: 12%;
      right: 12%;
      top: 0;
      height: 1px;
      background: linear-gradient(90deg, transparent, rgba(79, 209, 255, 0.55), rgba(124, 247, 196, 0.4), rgba(79, 209, 255, 0.55), transparent);
    }
    &.isRoaming {
      transform: translateY(60px);
      transition: 0.8s ease-out;
    }
    .view-button {
      display: flex;
      align-items: center;
      gap: 10px;
      pointer-events: auto;
    }
    // 切角科技按钮：深空底 + 青色细边 + 扫光 + 内发光
    ::v-deep .tech-btn.el-button {
      position: relative;
      overflow: hidden;
      width: 112px;
      height: 34px;
      margin: 0;
      padding: 0 10px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #cfeaff;
      font-size: 13px;
      font-weight: 600;
      letter-spacing: 2px;
      background: linear-gradient(180deg, rgba(10, 32, 50, 0.94) 0%, rgba(5, 15, 26, 0.94) 100%);
      border: 1px solid rgba(79, 209, 255, 0.34);
      border-radius: 2px;
      clip-path: polygon(9px 0, 100% 0, 100% calc(100% - 9px), calc(100% - 9px) 100%, 0 100%, 0 9px);
      box-shadow: inset 0 0 12px rgba(79, 209, 255, 0.12), 0 6px 16px rgba(0, 0, 0, 0.42);
      transition: color 0.25s, border-color 0.25s, box-shadow 0.25s;
      &::before {
        content: '';
        position: absolute;
        left: 0;
        top: 0;
        width: 100%;
        height: 1px;
        background: linear-gradient(90deg, transparent, rgba(79, 209, 255, 0.9), transparent);
        opacity: 0.7;
      }
      &::after {
        content: '';
        position: absolute;
        top: 0;
        left: -65%;
        width: 42%;
        height: 100%;
        background: linear-gradient(90deg, transparent, rgba(124, 247, 196, 0.32), transparent);
        transform: skewX(-20deg);
        animation: techSweep 3.6s ease-in-out infinite;
      }
      &:hover {
        color: #eafcff;
        border-color: rgba(124, 247, 196, 0.6);
        background: linear-gradient(180deg, rgba(14, 44, 64, 0.96) 0%, rgba(6, 20, 32, 0.96) 100%);
        box-shadow: inset 0 0 16px rgba(79, 209, 255, 0.24), 0 0 18px rgba(79, 209, 255, 0.3);
      }
      &.el-button--primary {
        color: #eafff7;
        border-color: rgba(124, 247, 196, 0.72);
        background: linear-gradient(180deg, rgba(10, 52, 50, 0.96) 0%, rgba(6, 24, 28, 0.96) 100%);
        box-shadow: inset 0 0 16px rgba(124, 247, 196, 0.22), 0 0 18px rgba(124, 247, 196, 0.35);
        &:hover {
          background: linear-gradient(180deg, rgba(12, 64, 60, 0.97) 0%, rgba(7, 30, 34, 0.97) 100%);
          box-shadow: inset 0 0 18px rgba(124, 247, 196, 0.3), 0 0 22px rgba(124, 247, 196, 0.45);
        }
      }
      .tech-btn-text {
        position: relative;
        z-index: 2;
      }
    }
    .view-button1 {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: center;
      gap: 18px;
      padding: 0 12px;
      pointer-events: none;
      .custom-view-item {
        pointer-events: auto;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        cursor: pointer;
        user-select: none;
        transition: transform 0.25s ease;
        &:hover {
          transform: translateY(-3px);
        }
        &.active {
          .view-orb {
            border-color: rgba(124, 247, 196, 0.85);
            box-shadow: inset 0 0 20px rgba(124, 247, 196, 0.35), 0 0 24px rgba(124, 247, 196, 0.45);
            animation: orbPulse 1.8s ease-in-out infinite;
          }
          .view-orb-ring {
            border-color: rgba(124, 247, 196, 0.5);
          }
          .view-orb-name {
            color: #eafff7;
            text-shadow: 0 0 12px rgba(124, 247, 196, 0.8);
          }
        }
      }
      // 视角座：环形刻度 + 核心光点 + 房间名（去掉编号后整体收小一圈）
      .view-orb {
        position: relative;
        width: 46px;
        height: 46px;
        display: grid;
        place-items: center;
        border-radius: 50%;
        background: radial-gradient(circle at 50% 42%, rgba(22, 72, 102, 0.95) 0%, rgba(5, 16, 26, 0.96) 72%);
        border: 1px solid rgba(79, 209, 255, 0.3);
        box-shadow: inset 0 0 14px rgba(79, 209, 255, 0.16), 0 8px 18px rgba(0, 0, 0, 0.4);
        transition: border-color 0.25s, box-shadow 0.25s;
      }
      .view-orb-ring {
        position: absolute;
        inset: 3px;
        border-radius: 50%;
        border: 1px dashed rgba(79, 209, 255, 0.28);
        animation: orbSpin 14s linear infinite;
      }
      .view-orb-core {
        position: absolute;
        inset: 10px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(79, 209, 255, 0.4) 0%, rgba(79, 209, 255, 0) 70%);
      }
      .view-orb-name {
        position: relative;
        z-index: 2;
        max-width: calc(100% - 8px);
        font-size: 10px;
        line-height: 12px;
        letter-spacing: 0;
        color: #8fd8ff;
        text-align: center;
        text-shadow: 0 0 10px rgba(79, 209, 255, 0.6);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
  }
  // 移动端：缩小视角切换按钮，避免溢出与贴边裁切
  @media (max-width: 768px) {
    .view-buttons-bottom {
      bottom: 0;
      gap: 8px;
      padding: 10px 4px calc(8px + env(safe-area-inset-bottom, 0px));
      box-sizing: border-box;
      &.isRoaming {
        transform: translateY(44px);
      }
      ::v-deep .tech-btn.el-button {
        width: 88px;
        height: 28px;
        padding: 0 6px;
        font-size: 12px;
        letter-spacing: 1px;
      }
      .view-button {
        gap: 8px;
      }
      .view-button1 {
        flex-wrap: nowrap;
        gap: 6px;
        padding: 0;
        .view-orb {
          width: 36px;
          height: 36px;
        }
        .view-orb-ring {
          inset: 3px;
        }
        .view-orb-core {
          inset: 8px;
        }
        .view-orb-name {
          max-width: calc(100% - 6px);
          font-size: 9px;
          line-height: 11px;
        }
      }
    }
  }
}
// 按钮扫光 / 视角座旋转 / 选中脉冲
@keyframes techSweep {
  0% {
    left: -65%;
  }
  55%,
  100% {
    left: 105%;
  }
}
@keyframes orbSpin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
@keyframes orbPulse {
  0%,
  100% {
    box-shadow: inset 0 0 18px rgba(124, 247, 196, 0.28), 0 0 18px rgba(124, 247, 196, 0.35);
  }
  50% {
    box-shadow: inset 0 0 26px rgba(124, 247, 196, 0.45), 0 0 30px rgba(124, 247, 196, 0.6);
  }
}
</style>
<style lang="scss">
  /* 人物铭牌：只改“造型语言”，底色仍是原来的男蓝女红，色调一个没动 */
  .asc-man-name,
  .asc-woman-name {
    --tag-glow: rgba(47, 184, 255, 0.6);
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 1px;
    padding: 3px 12px 5px 16px;
    color: #f4fcff;
    font-family: 'Consolas', 'Microsoft YaHei', monospace;
    font-size: 12px;
    line-height: 1.2;
    letter-spacing: 1.4px;
    overflow: hidden;
    border: 1px solid rgba(255, 255, 255, 0.34);
    border-left: 2px solid #ffffff;
    border-bottom: 1px solid rgba(255, 255, 255, 0.45);
    border-radius: 2px;
    /* 右下切角：仪表铭牌的斜切收边 */
    clip-path: polygon(0 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%);
    box-shadow:
      0 0 10px var(--tag-glow),
      0 2px 10px rgba(0, 0, 0, 0.55),
      inset 0 0 10px rgba(255, 255, 255, 0.16);
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.75), 0 0 6px rgba(255, 255, 255, 0.4);
    /* 左侧信号条：一截发光竖条，做呼吸灯 */
    &::before {
      content: "";
      position: absolute;
      left: 5px;
      top: 50%;
      width: 3px;
      height: 6px;
      margin-top: -3px;
      background: #ffffff;
      animation: tag-signal 1.6s ease-in-out infinite;
    }
    /* 扫描光带：一条 40% 宽的柔光从左扫到右，循环 */
    &::after {
      content: "";
      position: absolute;
      top: 0;
      bottom: 0;
      width: 42%;
      left: -45%;
      background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.42), transparent);
      animation: tag-scan 2.4s linear infinite;
      pointer-events: none;
    }
  }
  .asc-man-name {
    background: linear-gradient(100deg, rgba(21, 96, 158, 0.98) 0%, #2fb8ff 50%, rgba(109, 205, 255, 0.94) 100%);
  }
  .asc-woman-name {
    --tag-glow: rgba(245, 108, 108, 0.6);
    background: linear-gradient(100deg, rgba(168, 54, 54, 0.98) 0%, #f56c6c 50%, rgba(255, 150, 150, 0.94) 100%);
  }
  /* 第二行身份角标：小号字 + 慢呼吸，和上面名字拉开层级 */
  @keyframes tag-signal {
    0%, 100% { opacity: 0.5; box-shadow: 0 0 4px #ffffff; }
    50% { opacity: 1; box-shadow: 0 0 10px #ffffff, 0 0 16px var(--tag-glow); }
  }
  @keyframes tag-scan {
    0% { left: -45%; }
    100% { left: 105%; }
  }
  /* point-text 样式统一放在下方非 scoped 块：标签是 SceneView 动态建的 DOM，不带 scoped 标记 */
</style>

<!-- CSS3D 标签（.point-text）是 SceneView 动态建的 DOM，不带 scoped 的 data-v 标记，
     样式只能写在这块非 scoped 里；昼夜两套配色都靠 .is-night 切换 -->
<style lang="scss">
.asc-home-three-view {
  .point-text {
    position: relative;
    padding: 4px 14px 4px 18px;
    border-radius: 3px;
    font-family: 'Consolas', 'Microsoft YaHei', monospace;
    font-size: 13px;
    letter-spacing: 0.6px;
    color: #eafdff;
    /* 深青玻璃底：浅色地板上压得住，比原来半透明的青绿更有数据面板感 */
    background: linear-gradient(100deg, rgba(8, 38, 50, 0.97) 0%, rgba(11, 58, 74, 0.95) 55%, rgba(14, 80, 96, 0.92) 100%);
    border: 1px solid rgba(86, 232, 255, 0.5);
    border-left: 2px solid #5ce9ff;
    box-shadow:
      0 2px 12px rgba(5, 34, 46, 0.5),
      inset 0 0 12px rgba(72, 222, 255, 0.16);
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9), 0 0 8px rgba(92, 233, 255, 0.35);
    /* 右下角切一刀，做出仪表标签的斜角 */
    clip-path: polygon(0 0, 100% 0, 100% calc(100% - 7px), calc(100% - 7px) 100%, 0 100%);
    transition: background 0.7s ease, border-color 0.7s ease, color 0.7s ease, box-shadow 0.7s ease, filter 0.7s ease;
    /* 左侧信号点：冷青实心点 + 外发光 */
    &::before {
      content: "";
      position: absolute;
      left: 7px;
      top: 50%;
      width: 5px;
      height: 5px;
      margin-top: -2.5px;
      border-radius: 50%;
      background: #6ff2ff;
      box-shadow: 0 0 6px rgba(111, 242, 255, 0.9);
    }
    /* 右侧竖线：一条渐隐光带，收住卡片右边界 */
    &::after {
      content: "";
      position: absolute;
      right: 8px;
      top: 6px;
      bottom: 6px;
      width: 1px;
      background: linear-gradient(to bottom, rgba(92, 233, 255, 0), rgba(92, 233, 255, 0.9), rgba(92, 233, 255, 0));
    }
  }
  /* 夜间：整张卡片转暗色系，只留冷青描边和文字辉光 */
  &.is-night .point-text {
    color: #9ff2ff;
    background: linear-gradient(100deg, rgba(4, 12, 20, 0.99) 0%, rgba(6, 20, 32, 0.97) 60%, rgba(8, 30, 44, 0.95) 100%);
    border-color: rgba(70, 210, 255, 0.35);
    border-left-color: #38d6ff;
    box-shadow:
      0 0 14px rgba(30, 160, 220, 0.28),
      inset 0 0 14px rgba(40, 180, 240, 0.12);
    text-shadow: 0 0 10px rgba(92, 233, 255, 0.85);
    /* 让 RFID 标签成为夜色里的亮点 */
    filter: drop-shadow(0 0 6px rgba(69, 230, 226, 0.95)) drop-shadow(0 0 16px rgba(69, 230, 226, 0.5));
  }
}
</style>




