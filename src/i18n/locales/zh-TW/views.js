// 各案例頁文案
export default {
  chemLab3d: {
    loadingModel: '正在載入器材模型 {n}/{total}',
    title: '3D 化学实验室',
    subtitle: '器材柜 → 實驗台 → 投料反應',
    searchApparatus: '搜索器材：烧瓶 / 冷凝管 / 铁架台',
    resetView: '重置视角',
    remove: '移出實驗台',
    cancel: '取消選擇',
    reagentTitle: '試劑藥品櫃',
    reagentDesc: '拖到容器上就加进去，烧杯、试管、烧瓶装得最多',
    searchReagent: '搜索試劑：盐酸 / 石蕊 / 锌粒',
    noReagent: '沒有匹配的試劑',
    catAll: '全部',
    selectedOne: '已選 {a}',
    dropOut: '把器材放到檯面上才會留住',
    dropped: '已放上實驗檯：{name}',
    broken: '{name} 從高處摔碎了',
    notVessel: '{name} 不是容器，倒不進去',
    full: '已經裝到上限，先倒掉一些',
    added: '已把 {rg} 加入 {name}',
    dragTip: '把 {name} 拖到容器上',
    missVessel: '沒落到容器上：拖到烧杯、试管、烧瓶上试试'
  },
  sceneLoading: {
    title: '場景載入中',
    status: '正在準備渲染資源'
  },
  threeScene: {
    loadingTitle: '場景資源載入',
    loadingStatus: '正在載入模型與貼圖 · 場景預編譯中'
  },
  carScene: {
    loadingTitle: '整車模型載入',
    loadingStatus: '正在載入模型資源 · 車漆材質與光照校準中',
    body: '車身',
    background: '背景',
    driveStart: '啟動汽車',
    driveStop: '停止汽車',
    colors: {
      lavaRed: '熔岩紅',
      pearlWhite: '珍珠白',
      obsidian: '曜石黑',
      silver: '金屬銀',
      spaceGray: '深空灰',
      glacierBlue: '冰川藍',
      sapphire: '寶石藍',
      emerald: '翡翠綠',
      lemon: '檸檬黃',
      orange: '活力橙',
      titanium: '鈦金',
      neonCyan: '霓虹青'
    },
    bgColors: {
      coolBlue: '冷藍',
      deepGray: '深灰'
    }
  },
  fxFloor: {
    title: '地板 Shader 三連',
    collapse: '收起說明',
    expand: '展開說明',
    docSub:
      '一張透明平面 + 一個 <code>ShaderMaterial</code>，用距離場做出三種地面效果。切換模式只改 <code>uMode</code>，網格、光帶、配色都是 uniform。',
    docPoint1:
      '<b>六邊形距離場</b>：兩次 <code>mod</code> 取最近格心，<code>hexDist</code> 貼格邊畫線，<code>fwidth</code> 讓線寬在遠近視野下都約 1 像素。',
    docPoint2:
      '<b>光帶用半徑算</b>：蜂巢掃光是「環」，掃描光帶是「直帶」，兩者都靠 <code>smoothstep</code> 切一刀，再用 HDR 倍率提亮。',
    docPoint3:
      '<b>加法混合</b>：光是在暗底上疊加，不是蓋半透明色；霧因此只壓 alpha，否則遠處會被霧色刷亮。',
    docPoint4:
      '<b>世界座標</b>：距離場取 <code>position</code> 的世界 xz，平面挪動/旋轉時紋理不會跟著跑。',
    uniformTitle: '著色器 uniform',
    speed: '速度',
    hexSize: '六邊形邊長',
    lineWidth: '線寬',
    honeyOpacity: '蜂巢透明度',
    bandWidth: '掃光寬度',
    gridColor: '網格顏色',
    bandColor: '光帶顏色',
    bloomTitle: '後期 · 輝光通道',
    bloomHint:
      '關掉就等於把 <code>UnrealBloomPass.enabled</code> 設為 false，場景直接走 SMAA + 暗角，不再疊輝光。',
    strength: '強度',
    radius: '半徑',
    threshold: '閾值',
    codeHint: '完整 JS 程式碼，複製到專案即可執行；數值隨上面的滑桿同步',
    promptHint: '只描述這段 shader 怎麼寫，可直接餵給 AI 重用',
    tabs: { param: '參數', glsl: '著色器程式碼', prompt: 'AI 提示詞' },
    modes: {
      hex: {
        title: '蜂巢掃光',
        en: 'Hex Sweep',
        tip: '六邊形距離場畫格邊，光帶按半徑從中心推到邊界，經過的線自動加寬提亮。'
      },
      radar: {
        title: '雷達波紋',
        en: 'Radar Rings',
        tip: '同心圓按 26 單位週期外擴，鋸齒相位做出帶尾巴的波峰，網格線同時壓暗當底。'
      },
      scan: {
        title: '掃描光帶',
        en: 'Scan Band',
        tip: '一條直帶沿 X 軸往返推進，帶內網格線被 HDR 提亮，像一道探照燈掃過地板。'
      }
    }
  },
  fxBuilding: {
    title: '樓體漸變 · 波前揭樓',
    docSub:
      '一整片樓群合併成一個 mesh，只掛一個 <code>ShaderMaterial</code>。進場先做一次「從無到有」的揭樓，播完接上常駐的掃光與上升流光，不再循環倒放。',
    docPoint1:
      '<b>自身高度歸一化</b>：頂點著色器用 <code>aBuildH</code> 把 <code>position.y</code> 壓到 0~1，矮樓高樓漸變比例一致。',
    docPoint2:
      '<b>一次性揭示</b>：<code>uReveal</code> 只從 0 走到 1，半徑外 alpha 歸零；到 1 後設 <code>uWaveOn = 0</code>，停在全顯狀態。',
    docPoint3:
      '<b>掃光 + 上升</b>：掃光在世界 XZ 半徑上的亮帶，用世界法線只點亮迎光面團；上升是每棟樓自身高度上的高斯光帶。',
    docPoint4:
      '<b>單 draw call</b>：樓體幾何在 CPU 側合併，每棟樓只多寫幾個 attribute，幾千棟也不掉幀。',
    gradTitle: '漸變與形體',
    gradPow: '漸變曲線',
    topEdge: '樓頂亮邊',
    heightScale: '樓高倍率',
    bottomColor: '樓底顏色',
    topColor: '樓頂顏色',
    waveTitle: '波前揭示（只播一次）',
    replay: '重播',
    waveHint: '進場自動播一次；點「重播」再看一遍。播完不會自己再來。',
    revealDur: '揭示時長',
    waveBand: '波前柔邊',
    waveGlow: '波前光環',
    waveColor: '波前光色',
    sweepTitle: '掃光 + 上升流光',
    sweepSpeed: '掃光速度',
    sweepWidth: '掃光寬度',
    sweepIntensity: '掃光強度',
    sweepColor: '掃光顏色',
    riseSpeed: '上升速度',
    riseWidth: '光帶寬度',
    riseIntensity: '流光強度',
    riseColor: '流光顏色',
    bloomTitle: '後期 · 輝光通道',
    bloomHint:
      '關掉就是 <code>UnrealBloomPass.enabled = false</code>，波前與流光的亮邊會明顯變硬。',
    strength: '強度',
    radius: '半徑',
    threshold: '閾值',
    codeHint: '完整 JS 程式碼，複製到專案即可執行；數值隨上面的滑桿同步',
    promptHint: '只描述這段 shader 怎麼寫，可直接餵給 AI 重用',
    tabs: { param: '參數', glsl: '著色器程式碼', prompt: 'AI 提示詞' }
  },
  mapThree: {
    loadingTitle: '園區場景載入',
    loadingStatus: '正在載入模型資源 · 點位與特效初始化',
    types: { plant: '水廠', quality: '水質淨化廠', pump: '泵站' },
    areas: {
      baoan: '寶安區',
      guangming: '光明區',
      longhua: '龍華區',
      longgang: '龍崗區',
      pingshan: '坪山區',
      dapeng: '大鵬新區',
      nanshan: '南山區',
      futian: '福田區',
      luohu: '羅湖區',
      yantian: '鹽田區'
    },
    metrics: {
      supply: '今日供水量',
      turbidity: '出廠濁度',
      chlorine: '出廠餘氯',
      ph: 'pH 值',
      treated: '今日處理量',
      cod: '出水 COD',
      ammonia: '出水氨氮',
      outflow: '出水流量',
      current: '運行電流',
      pressure: '出口壓力',
      lifted: '累計提升量',
      status: '設備狀態',
      normal: '正常'
    }
  },
  earthScene: {
    tabIn: '進站',
    tabOut: '出站',
    colNo: '航班號',
    colFrom: '出發站',
    colTo: '目的站',
    colDepart: '起飛',
    colArrive: '抵達',
    empty: '暫無航班',
    themes: { 'cyan-green': '冰青綠', 'cyan-blue': '冰青藍', purple: '科技紫', amber: '琥珀橙' }
  },
  acsThree: {
    toDay: '切回白天',
    toNight: '切到黑夜',
    dayMode: '白天模式',
    nightMode: '夜間模式',
    playTrack: '軌跡演示',
    stopTrack: '取消演示',
    startRoam: '開啟漫遊',
    stopRoam: '關閉漫遊',
    overview: '俯視圖',
    room: '{room}室',
    rfid: '{room}室 RFID設備',
    loadingTitle: '門禁三維數位孿生',
    loadingStatus: '正在載入門禁場景資源'
  },
  cityMap: {
    loadingTitle: '長沙城市模型載入',
    loadingStatus: '正在載入瓦片底圖 · 樓體與地鐵線路建置中',
    headerTitle: '長沙 TOP10 景點',
    headerSub: '熱度排名 · 實景縮圖 · 評級/評分/票價 · 匯聚飛線',
    darkBg: '深色背景',
    satBg: '衛星背景',
    score: '{n} 分',
    comments: '{n} 則評論',
    features: '景點特色',
    plays: '好玩項目',
    foods: '美食推薦',
    addr: '地址：{addr}',
    metroTitle: '地鐵線路'
  },
  assetThree: {
    fullscreen: '全螢幕',
    exitFullscreen: '退出全螢幕',
    pathTool: '路徑工具',
    pathTip: '左鍵點擊拾取點位，拖曳是旋轉視角',
    pathCount: '已拾取 {n} 個點',
    undo: '復原',
    clear: '清空',
    hideLine: '隱藏線',
    showLine: '顯示線',
    exportJson: '匯出JSON',
    loadingTitle: '資產管理',
    loadingText: '正在載入模型',
    loadFail: '場景載入失敗',
    pathEmpty: '還沒有拾取任何點位',
    pathExported: '已匯出 {n} 個點，JSON 已列印到主控台',
    hud: {
      title: '辦公資產三維總覽',
      subtitle: 'ASSET DIGITAL TWIN · 19F',
      live: '即時',
      assets: '資產總數',
      piece: '件',
      idle: '閒置資產',
      occupancy: '在役率',
      occupancyNote: '在用 / 總數',
      byType: '按資產類型',
      byRegion: '區域資產分布',
      regionRank: '區域資產排行',
      online: '線上',
      regionUnit: '管控區域'
    }
  },
  assetList: {
    searchPlaceholder: '搜尋編號 / 名稱 / 使用人員',
    code: '資產編號',
    user: '使用人員',
    empty: '該區域暫無資產',
    emptySearch: '沒有符合的資產'
  },
  rocketScene: {
    title: '神舟飛船 · 運載火箭',
    sub: '分級拆解 · 點火升空 · 尾焰',
    tagStage1: '芯一級',
    tagBoosters: '四助推',
    tagFairing: '整流罩',
    tagTower: '逃逸塔',
    altitude: '高度',
    overview: '全景',
    overviewOn: '全景中',
    sound: '🔊 音效',
    muted: '🔇 靜音',
    scaleTitle: '比例尺度',
    earthDia: '地球直徑',
    sceneUnit: '場景單位',
    rocketLen: '火箭全長',
    scaleRatio: '尺度比',
    times: '21.9 萬倍',
    scaleNote: '地球按 1:1 真實尺寸，箭體放大以便觀看',
    launchCenter: '火箭發射中心',
    ignite: '點火',
    reset: '復位',
    hintOverview: '全景：左鍵拖曳繞南北極軸轉 · 滾輪縮放 · 俯仰有上限，翻不到南極 · 切視角走飛行動畫',
    hintClose: '近景：左鍵拖曳繞火箭環視 · 滾輪縮放 · 點火後相機自動跟拍，點「復位」或「全景」回到初始',
    timelineErr: '時間軸：{msg}',
    markers: {
      liftoff: '起飛',
      tower: '逃逸塔',
      booster: '助推',
      stage1: '一級',
      fairing: '整流罩',
      seco: '關機',
      orbit: '入軌'
    },
    stages: {
      idle: '待發射',
      ignite: '點火 · 推力建立',
      flight1: '一級飛行',
      flightAlt: '起飛 · 一級飛行 · {alt} km',
      afterTower: '逃逸塔分離後',
      towerSep: '逃逸塔分離 · {alt} km',
      afterBooster: '助推器分離後',
      boosterSep: '助推器分離 · {alt} km',
      afterStage1: '一級分離後 · 二級點火',
      stage1Sep: '一級分離 · 二級點火 · {alt} km',
      afterFairing: '整流罩分離後 · 二級飛行',
      fairingSep: '整流罩分離 · {alt} km',
      seco: '二級關機',
      sepOrbit: '船箭分離 · 入軌 {a} km（隨後變軌爬升到 {b} km）',
      sepDeploy: '船箭分離 · 太陽翼展開中',
      onOrbit: '在軌飛行',
      onOrbitDeploy: '在軌飛行 · 太陽翼展開'
    }
  }
}