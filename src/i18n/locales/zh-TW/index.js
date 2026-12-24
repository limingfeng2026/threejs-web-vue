import views from './views'

export default {
  common: {
    appName: 'Three.js 場景集',
    search: '搜尋專案 / 標籤',
    about: '關於',
    themeToDark: '切換到深色',
    themeToLight: '切換到淺色',
    language: '切換語言',
    back: '返回',
    copy: '複製',
    copied: '已複製',
    collapse: '收起說明',
    expand: '展開說明'
  },
  nav: {
    all: '全部場景',
    threeScene: '3D 場景',
    carScene: '汽車演示',
    mapThree: '水務地圖',
    earthScene: '地球大屏',
    cityMap: '長沙點位',
    acsThree: '門禁孿生',
    about: '關於',
    warehouse: '倉庫管理',
    monitor: '設備監控',
    alarm: '告警中心',
    setting: '系統設定'
  },
  categories: {
    scene: { title: '場景與模型', en: 'Scene & Model', desc: '場景搭建、GLB/OBJ 模型載入、材質光照與相機控制' },
    library: { title: '模型庫', en: 'Model Library', desc: '外部模型接入與體積壓縮：幾何走 Draco、紋理走 WebP，面數一點不動，體積砍九成' },
    geo: { title: '地理與數據', en: 'Geo & Data', desc: '墨卡托投影、經緯度換算、點位與飛線可視化' },
    fx: { title: '著色器與粒子特效', en: 'Shader & Particles', desc: '距離場、掃光、粒子與後期，單個效果獨立成案例' }
  },
  projects: {
    threeScene: {
      title: '智慧倉儲 3D 場景',
      desc: '倉儲園區三維可視化：模型載入、內外場景切換、地板反射與後期管線。',
    },
    carScene: {
      title: '汽車材質演示',
      desc: 'PBR 跑車材質：清漆車身、拋光輪轂、透射玻璃與車輪滾動動畫。',
    },
    mapThree: {
      title: '深圳水務 3D 地圖',
      desc: '地形 + GeoJSON 地塊描邊，點位擴散光環與區域標籤。',
    },
    cityMap: {
      title: '長沙城市點位',
      desc: 'Web Mercator 投影擺放長沙五處點位，匯聚飛線。',
    },
    earthScene: {
      title: '地球大屏可視化',
      desc: '雙層球體地球大屏：大氣輝光、城市光柱、飛線與衛星軌跡。',
    },
    acsThree: {
      title: '門禁三維可視化',
      desc: '辦公樓 GLB + 門禁設備標籤、刷卡開門動畫與多視角切換。',
    },
    assetThree: {
      title: '辦公資產三維',
      desc: '園區雙塔外景 → 飛入 19 層內景：GLB 樓體、衛星底圖、周邊白模、區域熱區與資產列表聯動。',
    },
    rocketScene: {
      title: '火箭發射 · 地球軌道',
      desc: '長征二號 F 分級拆解，可點火升空、逐級分離，1:1 地球與實時轟鳴。',
    },
    fxFloor: {
      title: '著色器 · 蜂巢掃光',
      desc: '六邊形蜂巢掃光、同心雷達波紋與直線掃描光帶：同一張地面材質的三種距離場玩法。',
    },
    fxBuilding: {
      title: '著色器 · 樓體波前',
      desc: '整片樓群合併成一個 mesh：按自身高度做底→頂漸變，波前從中心逐層揭樓。',
    },
    inkLandscape: {
      title: '秋江小景',
      desc: '淺絳山水，墨色淡雅：遠山層層退淡，江面大面積留白，近岸白牆黑瓦、秋樹橙紅，一葉烏篷船停在水上。',
    },
    inkOrange: {
      title: '水墨橘子洲',
      desc: '照著長沙湘江衛星圖建的山水：河道 S 彎、洲身狹長，西岸岳麓疊嶂，峽口遠山沒入雲氣。',
    },
    modelLibrary: {
      title: '模型庫 · 展台',
      desc: '兩千萬個三角面壓到 6MB 的展示頁：幾何用 Draco、紋理用 WebP，模型細節一根不刪，自動取景緩慢自轉。',
    },
    chemLab: {
      title: '3D 化學實驗室',
      desc: '50 件 Blender 器材、物理重力、粒子火焰，從器材櫃拖到檯面組裝裝置。',
    },
    boids: {
      title: '粒子湧現 · Boid 集群',
      desc: '8192 個粒子全部跑在 WebGPU 計算著色器上，只守對齊、凝聚、分離三條局部規則，沒有隊長，群裡自己長出盤旋與分流。',
    },
    chemo: {
      title: '粒子趨於資訊素 · 螞蟻建路',
      desc: '4096 隻螞蟻互相看不見，只對地上殘留的資訊素做出反應：叼著食物的一路加重痕跡，空手的順著痕跡找食。沒有全域規劃，主幹道自己長出來。',
    },
    clusters: {
      title: '粒子湧現 · 距離閾值分化',
      desc: '每個粒子只做一件事：太近就推、稍遠就拉、更遠就當沒看見。沒有人下令排隊，它們自己站成六邊形點陣與條帶。'
    },
    automata: {
      title: '粒子湧現 · 可激發介質波紋',
      desc: '一萬六千個格子只和四個鄰居通氣，反應完要歇一陣才能再被點燃。靶波、螺旋波、互撞熄滅的波對，全是自己長出來的。'
    },
    slime: {
      title: '粒子湧現 · 黏菌鋪路',
      desc: '九千個粒子只看前方三個方向的氣味，主幹道被踩得越來越粗，繞遠的小路自己消失——沒有一張地圖。'
    }
  },
  tags: {
    sceneBuild: '場景搭建',
    glbModel: 'glb模型載入',
    modelLoad: '模型載入',
    warehouse: '智慧倉儲',
    pbr: 'PBR 材質',
    shaderColor: 'shader換色',
    material: '材質',
    lighting: '光照',
    accessTwin: '門禁孿生',
    asset: '資產管理',
    trackDemo: '軌跡演示',
    gradeSplit: '分級拆解',
    flame: '尾焰特效',
    map: '地圖',
    geoJson: 'GeoJSON',
    latLng: '經緯度換算',
    mercator: '墨卡托投影',
    mapTiles: '地圖圖磚',
    marker: '點位標註',
    flyLine: '飛線',
    globe: '球面地球',
    lightPillar: '光柱',
    earth: '地球',
    floorSweep: '地板掃光',
    hexGrid: '六邊形網格',
    ripple: '波紋擴散',
    scanBand: '掃描光帶',
    distanceField: '距離場',
    gradient: '樓體漸變',
    wavefront: '波前揭示',
    emergent: '湧現行為',
    inkArt: '水墨山水',
    modelLibrary: '模型库',
    particle: '粒子系統'
  },
  projectList: {
    title: '全部場景',
    subtitle: '共 {count} 個場景，按 Three.js 分類歸檔；點擊卡片在新頁面打開。',
    empty: '沒有匹配「{kw}」的場景，換個關鍵詞試試',
    enter: '進入 →'
  },
  categoryMenu: {
    tip: '共 {count} 個場景，持續增加中'
  },
  about: {
    heroTitle: 'Three.js 場景集',
    heroSub:
      '用 Vue 3 + Three.js 原生 API 搭的一組三維場景：倉儲園區、汽車材質、水務地圖、球面地球、城市點位、門禁孿生、運載火箭……場景還在持續增加。下面寫的是這套東西真正用了什麼、各自負責哪一段。',
    stack: [
      {
        title: '框架與介面',
        items: [
          {
            name: 'Vue 3.5 · 組合式 API',
            desc: '全部頁面使用 <script setup> 與 ref / computed / watch，邏輯按功能塊拆分，不混寫 Options API。'
          },
          {
            name: 'Element Plus 2.14 + 圖示庫',
            desc: '卡片、選單、抽屜、標籤等基礎元件；主題色、圓角、間距全部由 SCSS 變數與 CSS 變數接管，不直接改元件內部樣式。'
          },
          {
            name: 'Vue Router 4 · hash 模式',
            desc: 'GitHub Pages 沒有 SPA 回退規則，直接重新整理 /city-map 會 404，所以統一走 #/ 雜湊路由；場景頁的路由 meta 帶 scene 標記，用來整屏渲染、隱藏 header。'
          }
        ]
      },
      {
        title: '三維渲染',
        items: [
          {
            name: 'Three.js r187（原生 API）',
            desc: '幾何體、PBR 材質、著色器、後期通道全部用 three 原生介面搭，沒有套用任何二次封裝庫，版本鎖在 0.187。'
          },
          {
            name: 'SceneView（專案內自封裝）',
            desc: '統一 renderer、場景切換、後期管線、地板反射、文字圖層與經緯度投影；七個場景共用同一個入口，頁面裡不允許自建 renderer 和渲染迴圈。'
          },
          {
            name: '後期處理鏈路',
            desc: 'EffectComposer 依次串 Render → GTAO → Bloom → SMAA → Vignette → Film → Bokeh → Outline → Output；GTAO 半徑是世界單位，按場景尺度單獨配。'
          },
          {
            name: 'GLSL 著色器與程序化資產',
            desc: '尾焰羽流、大氣輝光與菲涅爾邊緣、天穹、瀝青路面、雲朵精靈都寫著色器；火箭編號、國旗、雲貼圖用 Canvas 現畫，不依賴外部圖片素材。'
          },
          {
            name: '模型與互動',
            desc: 'GLTF / GLB / OBJ 載入與 Draco 相容、TWEEN 相機與數值補間、OrbitControls、射線拾取 + 描邊高亮、CSS2D 文字標註。'
          }
        ]
      },
      {
        title: '工程化與效能',
        items: [
          {
            name: 'Vite 8',
            desc: '開發期按需編譯、熱更新；build:pages 用 --base=/threejs-web-vue/ 打子目錄包，直接推到 GitHub Pages。'
          },
          {
            name: 'SCSS 分層',
            desc: '變數、主題（明/暗）、元件樣式分檔案組織，scoped 樣式 + :deep 處理 Element Plus 內部節點，避免全域污染。'
          },
          {
            name: '效能取捨',
            desc: '像素比上限 2、陰影貼圖按場景分檔、GTAO 關掉即不佔顯存、遠景用近裁面自適應換深度精度、精靈替代交叉面片降 drawcall。'
          },
          {
            name: 'Web Audio 即時合成',
            desc: '點火轟鳴、火焰咆哮全部用振盪器 + 噪聲現合成，按觀測距離衰減到靜音，一個音訊檔案都不載入。'
          }
        ]
      }
    ]
  },
  ...views
}
