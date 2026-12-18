// 各案例页文案：按页面名分组，键名与页面内 t('xxx.yyy') 对应
export default {
  chemLab3d: {
    loadingModel: '正在加载器材模型 {n}/{total}',
    title: '3D 化学实验室',
    subtitle: '器材柜 → 实验台 → 投料反应',
    searchApparatus: '搜索器材：烧瓶 / 冷凝管 / 铁架台',
    resetView: '重置视角',
    remove: '移出实验台',
    cancel: '取消选择',
    reagentTitle: '试剂药品柜',
    reagentDesc: '拖到容器上就加进去，烧杯、试管、烧瓶装得最多',
    searchReagent: '搜索试剂：盐酸 / 石蕊 / 锌粒',
    noReagent: '没有匹配的试剂',
    catAll: '全部',
    selectedOne: '已选 {a}',
    dropOut: '把器材放到台面上才会留住',
    dropped: '已放上实验台：{name}',
    broken: '{name} 从高处摔碎了',
    notVessel: '{name} 不是容器，倒不进去',
    full: '已经装到上限，先倒掉一些',
    added: '已把 {rg} 加入 {name}',
    dragTip: '把 {name} 拖到容器上',
    missVessel: '没落到容器上：拖到烧杯、试管、烧瓶上试试'
  },
  sceneLoading: {
    title: '场景加载中',
    status: '正在准备渲染资源'
  },
  threeScene: {
    loadingTitle: '场景资源载入',
    loadingStatus: '正在加载模型与贴图 · 场景预编译中'
  },
  carScene: {
    loadingTitle: '整车模型载入',
    loadingStatus: '正在加载模型资源 · 车漆材质与光照校准中',
    body: '车身',
    background: '背景',
    driveStart: '启动汽车',
    driveStop: '停止汽车',
    colors: {
      lavaRed: '熔岩红',
      pearlWhite: '珍珠白',
      obsidian: '曜石黑',
      silver: '金属银',
      spaceGray: '深空灰',
      glacierBlue: '冰川蓝',
      sapphire: '宝石蓝',
      emerald: '翡翠绿',
      lemon: '柠檬黄',
      orange: '活力橙',
      titanium: '钛金',
      neonCyan: '霓虹青'
    },
    bgColors: {
      coolBlue: '冷蓝',
      deepGray: '深灰'
    }
  },
  fxFloor: {
    title: '地板 Shader 三连',
    collapse: '收起说明',
    expand: '展开说明',
    docSub:
      '一张透明平面 + 一个 <code>ShaderMaterial</code>，用距离场做出三种地面效果。切换模式只改 <code>uMode</code>，网格、光带、配色都是 uniform。',
    docPoint1:
      '<b>六边形距离场</b>：两次 <code>mod</code> 取最近格心，<code>hexDist</code> 贴格边画线，<code>fwidth</code> 让线宽在远近视野下都约 1 像素。',
    docPoint2:
      '<b>光带用半径算</b>：蜂窝扫光是“环”，扫描光带是“直带”，两者都靠 <code>smoothstep</code> 切一刀，再用 HDR 倍率提亮。',
    docPoint3:
      '<b>加法混合</b>：光是在暗底上叠加，不是盖半透明色；雾因此只压 alpha，否则远处会被雾色刷亮。',
    docPoint4:
      '<b>世界坐标</b>：距离场取 <code>position</code> 的世界 xz，平面挪动/旋转时纹理不会跟着跑。',
    uniformTitle: '着色器 uniform',
    speed: '速度',
    hexSize: '六边形边长',
    lineWidth: '线宽',
    honeyOpacity: '蜂窝透明度',
    bandWidth: '扫光宽度',
    gridColor: '网格颜色',
    bandColor: '光带颜色',
    bloomTitle: '后期 · 辉光通道',
    bloomHint:
      '关掉就等于把 <code>UnrealBloomPass.enabled</code> 置 false，场景直接走 SMAA + 暗角，不再叠辉光。',
    strength: '强度',
    radius: '半径',
    threshold: '阈值',
    codeHint: '完整 JS 代码，复制到项目即可运行；数值随上面的滑杆同步',
    promptHint: '只描述这段 shader 怎么写，可直接喂给 AI 复用',
    tabs: { param: '参数', glsl: '着色器代码', prompt: 'AI 提示词' },
    modes: {
      hex: {
        title: '蜂窝扫光',
        en: 'Hex Sweep',
        tip: '六边形距离场画格边，光带按半径从中心推到边界，经过的线自动加宽提亮。'
      },
      radar: {
        title: '雷达波纹',
        en: 'Radar Rings',
        tip: '同心圆按 26 单位周期外扩，锯齿相位做出带尾巴的波峰，网格线同时压暗当底。'
      },
      scan: {
        title: '扫描光带',
        en: 'Scan Band',
        tip: '一条直带沿 X 轴往返推进，带内网格线被 HDR 提亮，像一道探照灯扫过地板。'
      }
    }
  },
  fxBuilding: {
    title: '楼体渐变 · 波前揭楼',
    docSub:
      '一整片楼群合并成一个 mesh，只挂一个 <code>ShaderMaterial</code>。进场先做一次“从无到有”的揭楼，播完接上常驻的扫光与上升流光，不再循环倒放。',
    docPoint1:
      '<b>自身高度归一化</b>：顶点着色器用 <code>aBuildH</code> 把 <code>position.y</code> 压到 0~1，矮楼高楼渐变比例一致。',
    docPoint2:
      '<b>一次性揭示</b>：<code>uReveal</code> 只从 0 走到 1，半径外 alpha 归零；到 1 后置 <code>uWaveOn = 0</code>，停在全显状态。',
    docPoint3:
      '<b>扫光 + 上升</b>：扫光是世界 XZ 半径上的亮带，用世界法线只点亮迎光面团；上升是每栋楼自身高度上的高斯光带。',
    docPoint4:
      '<b>单 draw call</b>：楼体几何在 CPU 侧合并，每栋楼只多写几个 attribute，几千栋也不掉帧。',
    gradTitle: '渐变与形体',
    gradPow: '渐变曲线',
    topEdge: '楼顶亮边',
    heightScale: '楼高倍率',
    bottomColor: '楼底颜色',
    topColor: '楼顶颜色',
    waveTitle: '波前揭示（只播一次）',
    replay: '重播',
    waveHint: '进场自动播一次；点「重播」再看一遍。播完不会自己再来。',
    revealDur: '揭示时长',
    waveBand: '波前柔边',
    waveGlow: '波前光环',
    waveColor: '波前光色',
    sweepTitle: '扫光 + 上升流光',
    sweepSpeed: '扫光速度',
    sweepWidth: '扫光宽度',
    sweepIntensity: '扫光强度',
    sweepColor: '扫光颜色',
    riseSpeed: '上升速度',
    riseWidth: '光带宽度',
    riseIntensity: '流光强度',
    riseColor: '流光颜色',
    bloomTitle: '后期 · 辉光通道',
    bloomHint:
      '关掉就是 <code>UnrealBloomPass.enabled = false</code>，波前与流光的亮边会明显变硬。',
    strength: '强度',
    radius: '半径',
    threshold: '阈值',
    codeHint: '完整 JS 代码，复制到项目即可运行；数值随上面的滑杆同步',
    promptHint: '只描述这段 shader 怎么写，可直接喂给 AI 复用',
    tabs: { param: '参数', glsl: '着色器代码', prompt: 'AI 提示词' }
  },
  mapThree: {
    loadingTitle: '园区场景载入',
    loadingStatus: '正在加载模型资源 · 点位与特效初始化',
    types: { plant: '水厂', quality: '水质净化厂', pump: '泵站' },
    areas: {
      baoan: '宝安区',
      guangming: '光明区',
      longhua: '龙华区',
      longgang: '龙岗区',
      pingshan: '坪山区',
      dapeng: '大鹏新区',
      nanshan: '南山区',
      futian: '福田区',
      luohu: '罗湖区',
      yantian: '盐田区'
    },
    metrics: {
      supply: '今日供水量',
      turbidity: '出厂浊度',
      chlorine: '出厂余氯',
      ph: 'pH 值',
      treated: '今日处理量',
      cod: '出水 COD',
      ammonia: '出水氨氮',
      outflow: '出水流量',
      current: '运行电流',
      pressure: '出口压力',
      lifted: '累计提升量',
      status: '设备状态',
      normal: '正常'
    }
  },
  earthScene: {
    tabIn: '进站',
    tabOut: '出站',
    colNo: '航班号',
    colFrom: '出发站',
    colTo: '目的站',
    colDepart: '起飞',
    colArrive: '抵达',
    empty: '暂无航班',
    themes: { 'cyan-green': '冰青绿', 'cyan-blue': '冰青蓝', purple: '科技紫', amber: '琥珀橙' }
  },
  acsThree: {
    toDay: '切回白天',
    toNight: '切到黑夜',
    dayMode: '白天模式',
    nightMode: '夜间模式',
    playTrack: '轨迹演示',
    stopTrack: '取消演示',
    startRoam: '开启漫游',
    stopRoam: '关闭漫游',
    overview: '俯视图',
    room: '{room}室',
    rfid: '{room}室 RFID设备',
    loadingTitle: '门禁三维数字孪生',
    loadingStatus: '正在加载门禁场景资源'
  },
  cityMap: {
    loadingTitle: '长沙城市模型载入',
    loadingStatus: '正在加载瓦片底图 · 楼体与地铁线路构建中',
    headerTitle: '长沙 TOP10 景点',
    headerSub: '热度排名 · 实景缩略图 · 评级/评分/票价 · 汇聚飞线',
    darkBg: '深色背景',
    satBg: '卫星背景',
    score: '{n} 分',
    comments: '{n} 条评论',
    features: '景点特色',
    plays: '好玩项目',
    foods: '美食推荐',
    addr: '地址：{addr}',
    metroTitle: '地铁线路'
  },
  assetThree: {
    fullscreen: '全屏',
    exitFullscreen: '退出全屏',
    pathTool: '路径工具',
    pathTip: '左键点击拾取点位，拖拽是旋转视角',
    pathCount: '已拾取 {n} 个点',
    undo: '撤销',
    clear: '清空',
    hideLine: '隐藏线',
    showLine: '显示线',
    exportJson: '导出JSON',
    loadingTitle: '资产管理',
    loadingText: '正在加载模型',
    loadFail: '场景加载失败',
    pathEmpty: '还没有拾取任何点位',
    pathExported: '已导出 {n} 个点，JSON 已打印到控制台',
    hud: {
      title: '办公资产三维总览',
      subtitle: 'ASSET DIGITAL TWIN · 19F',
      live: '实时',
      assets: '资产总数',
      piece: '件',
      idle: '闲置资产',
      occupancy: '在役率',
      occupancyNote: '在用 / 总数',
      byType: '按资产类型',
      byRegion: '区域资产分布',
      regionRank: '区域资产排行',
      online: '在线',
      regionUnit: '管控区域'
    }
  },
  assetList: {
    searchPlaceholder: '搜索编号 / 名称 / 使用人员',
    code: '资产编号',
    user: '使用人员',
    empty: '该区域暂无资产',
    emptySearch: '没有匹配的资产'
  },
  rocketScene: {
    title: '神舟飞船 · 运载火箭',
    sub: '分级拆解 · 点火升空 · 尾焰',
    tagStage1: '芯一级',
    tagBoosters: '四助推',
    tagFairing: '整流罩',
    tagTower: '逃逸塔',
    altitude: '高度',
    overview: '全景',
    overviewOn: '全景中',
    sound: '🔊 音效',
    muted: '🔇 静音',
    scaleTitle: '比例尺度',
    earthDia: '地球直径',
    sceneUnit: '场景单位',
    rocketLen: '火箭全长',
    scaleRatio: '尺度比',
    times: '21.9 万倍',
    scaleNote: '地球按 1:1 真实尺寸，箭体放大以便观看',
    launchCenter: '火箭发射中心',
    ignite: '点火',
    reset: '复位',
    hintOverview: '全景：左键拖动绕南北极轴转 · 滚轮缩放 · 俯仰有上限，翻不到南极 · 切视角走飞行动画',
    hintClose: '近景：左键拖动绕火箭环视 · 滚轮缩放 · 点火后相机自动跟拍，点「复位」或「全景」回到初始',
    timelineErr: '时间轴：{msg}',
    markers: {
      liftoff: '起飞',
      tower: '逃逸塔',
      booster: '助推',
      stage1: '一级',
      fairing: '整流罩',
      seco: '关机',
      orbit: '入轨'
    },
    stages: {
      idle: '待发射',
      ignite: '点火 · 推力建立',
      flight1: '一级飞行',
      flightAlt: '起飞 · 一级飞行 · {alt} km',
      afterTower: '逃逸塔分离后',
      towerSep: '逃逸塔分离 · {alt} km',
      afterBooster: '助推器分离后',
      boosterSep: '助推器分离 · {alt} km',
      afterStage1: '一级分离后 · 二级点火',
      stage1Sep: '一级分离 · 二级点火 · {alt} km',
      afterFairing: '整流罩分离后 · 二级飞行',
      fairingSep: '整流罩分离 · {alt} km',
      seco: '二级关机',
      sepOrbit: '船箭分离 · 入轨 {a} km（随后变轨爬升到 {b} km）',
      sepDeploy: '船箭分离 · 太阳翼展开中',
      onOrbit: '在轨飞行',
      onOrbitDeploy: '在轨飞行 · 太阳翼展开'
    }
  }
}