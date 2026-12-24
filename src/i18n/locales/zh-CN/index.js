import views from './views'

// 外壳文案：导航、分类、项目、关于页；案例页文案在 views.js
export default {
  common: {
    appName: 'Three.js 场景集',
    search: '搜索项目 / 标签',
    about: '关于',
    themeToDark: '切换到深色',
    themeToLight: '切换到浅色',
    language: '切换语言',
    back: '返回',
    copy: '复制',
    copied: '已复制',
    collapse: '收起说明',
    expand: '展开说明'
  },
  nav: {
    all: '全部场景',
    threeScene: '3D 场景',
    carScene: '汽车演示',
    mapThree: '水务地图',
    earthScene: '地球大屏',
    cityMap: '长沙点位',
    acsThree: '门禁孪生',
    about: '关于',
    warehouse: '仓库管理',
    monitor: '设备监控',
    alarm: '告警中心',
    setting: '系统设置'
  },
  categories: {
    scene: { title: '场景与模型', en: 'Scene & Model', desc: '场景搭建、GLB/OBJ 模型加载、材质光照与相机控制' },
    library: { title: '模型库', en: 'Model Library', desc: '外部模型接入与体积压缩：几何走 Draco、纹理走 WebP，面数一点不动，体积砍九成' },
    geo: { title: '地理与数据', en: 'Geo & Data', desc: '墨卡托投影、经纬度换算、点位与飞线可视化' },
    fx: { title: '着色器与粒子特效', en: 'Shader & Particles', desc: '距离场、扫光、粒子与后期，单个效果独立成案例' }
  },
  projects: {
    threeScene: {
      title: '智慧仓储 3D 场景',
      desc: '仓储园区三维可视化：模型加载、内外场景切换、地板反射与后期管线。',
    },
    carScene: {
      title: '汽车材质演示',
      desc: 'PBR 跑车材质：清漆车身、抛光轮毂、透射玻璃与车轮滚动动画。',
    },
    mapThree: {
      title: '深圳水务 3D 地图',
      desc: '地形 + GeoJSON 地块描边，点位扩散光环与区域标签。',
    },
    cityMap: {
      title: '长沙城市点位',
      desc: 'Web Mercator 投影摆放长沙五处点位，汇聚飞线。',
    },
    earthScene: {
      title: '地球大屏可视化',
      desc: '双层球体地球大屏：大气辉光、城市光柱、飞线与卫星轨迹。',
    },
    acsThree: {
      title: '门禁三维可视化',
      desc: '办公楼 GLB + 门禁设备标签、刷卡开门动画与多视角切换。',
    },
    assetThree: {
      title: '办公资产三维',
      desc: '园区双塔外景 → 飞入 19 层内景：GLB 楼体、卫星底图、周边白模、区域热区与资产列表联动。',
    },
    rocketScene: {
      title: '火箭发射 · 地球轨道',
      desc: '长征二号 F 分级拆解，可点火升空、逐级分离，1:1 地球与实时轰鸣。',
    },
    fxFloor: {
      title: '着色器 · 蜂窝扫光',
      desc: '六边形蜂窝扫光、同心雷达波纹与直线扫描光带：同一张地面材质的三种距离场玩法。',
    },
    fxBuilding: {
      title: '着色器 · 楼体波前',
      desc: '整片楼群合并成一个 mesh：按自身高度做底→顶渐变，波前从中心逐层揭楼。',
    },
    inkLandscape: {
      title: '秋江小景',
      desc: '浅绛山水，墨色淡雅：远山层层退淡，江面大面积留白，近岸白墙黑瓦、秋树橙红，一叶乌篷船停在水上。',
    },
    inkOrange: {
      title: '水墨橘子洲',
      desc: '照着长沙湘江卫星图建的山水：河道 S 弯、洲身狭长，西岸岳麓叠嶂，峡口远山没入云气。',
    },
    modelLibrary: {
      title: '模型库 · 展台',
      desc: '两千多万个三角面压到 6MB 的展示页：几何用 Draco、纹理用 WebP，模型细节一根不删，自动取景缓慢自转。',
    },
    chemLab: {
      title: '3D 化学实验室',
      desc: 'Blender 静态实验室、可拖拽器材、重力破碎、粒子火焰与试剂反应。',
    },
    boids: {
      title: '粒子涌现 · Boid 集群',
      desc: '8192 个粒子全部跑在 WebGPU 计算着色器上，只守对齐、凝聚、分离三条局部规则，没有队长，群里自己长出盘旋与分流。',
    },
    chemo: {
      title: '粒子趋于信息素 · 蚂蚁建路',
      desc: '4096 只蚂蚁互相看不见，只对地上残留的信息素做出反应：叼着食物的一路加重痕迹，空手的顺着痕迹找食。没有全局规划，主干道自己长出来。',
    },
    clusters: {
      title: '粒子涌现 · 距离阈值分化',
      desc: '每个粒子只做一件事：太近就推，稍远就拉，更远就当没看见。没人下命令排队，它们自己站成了六边形点阵和条带。'
    },
    automata: {
      title: '粒子涌现 · 可激发介质波纹',
      desc: '一万六千个格子只和四个邻居通气，反应完要休息一阵才能再次被点燃。靶波、螺旋波、互撞熄灭的波对，全是自己长出来的。'
    },
    slime: {
      title: '粒子涌现 · 黏菌铺路',
      desc: '九千个粒子只看前方三个方向的气味，主干道被踩得越来越粗，绕远的小路自己消失——没有一张地图。'
    }
  },
  tags: {
    sceneBuild: '场景搭建',
    glbModel: 'glb模型加载',
    modelLoad: '模型加载',
    warehouse: '智慧仓储',
    pbr: 'PBR 材质',
    shaderColor: 'shader换色',
    material: '材质',
    lighting: '光照',
    accessTwin: '门禁孪生',
    asset: '资产管理',
    trackDemo: '轨迹演示',
    gradeSplit: '分级拆解',
    flame: '尾焰特效',
    map: '地图',
    geoJson: 'GeoJSON',
    latLng: '经纬度换算',
    mercator: '墨卡托投影',
    mapTiles: '地图瓦片',
    marker: '点位标注',
    flyLine: '飞线',
    globe: '球面地球',
    lightPillar: '光柱',
    earth: '地球',
    floorSweep: '地板扫光',
    hexGrid: '六边形网格',
    ripple: '波纹扩散',
    scanBand: '扫描光带',
    distanceField: '距离场',
    gradient: '楼体渐变',
    wavefront: '波前揭示',
    emergent: '涌现行为',
    inkArt: '水墨山水',
    modelLibrary: '模型库',
    particle: '粒子系统'
  },
  projectList: {
    title: '全部场景',
    subtitle: '共 {count} 个场景，按 Three.js 分类归档；点击卡片在新页面打开。',
    empty: '没有匹配「{kw}」的场景，换个关键词试试',
    enter: '进入 →'
  },
  categoryMenu: {
    tip: '共 {count} 个场景，持续增加中'
  },
  about: {
    heroTitle: 'Three.js 场景集',
    heroSub:
      '用 Vue 3 + Three.js 原生 API 搭的一组三维场景：仓储园区、汽车材质、水务地图、球面地球、城市点位、门禁孪生、运载火箭……场景还在持续增加。下面写的是这套东西真正用了什么、各自负责哪一段。',
    stack: [
      {
        title: '框架与界面',
        items: [
          {
            name: 'Vue 3.5 · 组合式 API',
            desc: '全部页面使用 <script setup> 与 ref / computed / watch，逻辑按功能块拆 dispatch，不搞 Options API 混写。'
          },
          {
            name: 'Element Plus 2.14 + 图标库',
            desc: '卡片、菜单、抽屉、标签等基础组件；主题色、圆角、间距全部由 SCSS 变量与 CSS 变量接管，不直接改组件内部样式。'
          },
          {
            name: 'Vue Router 4 · hash 模式',
            desc: 'GitHub Pages 没有 SPA 回退规则，直接刷新 /city-map 会 404，所以统一走 #/ 哈希路由；场景页的路由 meta 带 scene 标记，用来整屏渲染、隐藏 header。'
          }
        ]
      },
      {
        title: '三维渲染',
        items: [
          {
            name: 'Three.js r187（原生 API）',
            desc: '几何体、PBR 材质、着色器、后期通道全部用 three 原生接口搭，没有套用任何二次封装库，版本锁在 0.187。'
          },
          {
            name: 'SceneView（项目内自封装）',
            desc: '统一 renderer、场景切换、后期管线、地板反射、文本图层与经纬度投影；七个场景共用同一个入口，页面里不允许自建 renderer 和渲染循环。'
          },
          {
            name: '后期处理链路',
            desc: 'EffectComposer 依次串 Render → GTAO → Bloom → SMAA → Vignette → Film → Bokeh → Outline → Output；GTAO 半径是世界单位，按场景尺度单独配。'
          },
          {
            name: 'GLSL 着色器与程序化资产',
            desc: '尾焰羽流、大气辉光与菲涅尔边缘、天穹、沥青路面、云朵精灵都写着色器；火箭编号、国旗、云贴图用 Canvas 现画，不依赖外部图片素材。'
          },
          {
            name: '模型与交互',
            desc: 'GLTF / GLB / OBJ 加载与 Draco 兼容、TWEEN 相机与数值补间、OrbitControls、射线拾取 + 描边高亮、CSS2D 文字标注。'
          }
        ]
      },
      {
        title: '工程化与性能',
        items: [
          {
            name: 'Vite 8',
            desc: '开发期按需编译、热更新；build:pages 用 --base=/threejs-web-vue/ 打子目录包，直接推到 GitHub Pages。'
          },
          {
            name: 'SCSS 分层',
            desc: '变量、主题（明/暗）、组件样式分文件组织，scoped 样式 + :deep 处理 Element Plus 内部节点，避免全局污染。'
          },
          {
            name: '性能取舍',
            desc: '像素比上限 2、阴影贴图按场景分档、GTAO 关掉即不占显存、远景用近裁面自适应换深度精度、精灵替代交叉面片降 drawcall。'
          },
          {
            name: 'Web Audio 实时合成',
            desc: '点火轰鸣、火焰咆哮全部用振荡器 + 噪声现合成，按观测距离衰减到静音，一个音频文件都不加载。'
          }
        ]
      }
    ]
  },
  ...views
}
