# Three.js 场景集 · Vue 3 三维案例库

用 **Vue 3 + Three.js 原生 API** 搭建的一组可在线浏览的三维场景案例：智慧仓储、汽车材质、水务地图、球面地球、城市点位、门禁孪生、火箭发射、着色器特效……

每个场景都是一个独立可点开的页面，共用一个自封装的 `SceneView` 渲染入口，代码留在仓库里可直接复用。

## 在线预览

**站点地址：<https://limingfeng2026.github.io/threejs-web-vue/>**

部署在 GitHub Pages，使用 hash 路由（`https://limingfeng2026.github.io/threejs-web-vue/#/`）。GitHub Pages 没有 SPA 回退规则，刷新 `/city-map` 这类路径会 404，所以全站统一走 `#/`。

| 场景 | 直达链接 |
| --- | --- |
| 全部场景（首页） | <https://limingfeng2026.github.io/threejs-web-vue/#/> |
| 智慧仓储 3D 场景 | <https://limingfeng2026.github.io/threejs-web-vue/#/three-scene> |
| 汽车材质演示 | <https://limingfeng2026.github.io/threejs-web-vue/#/car-scene> |
| 深圳水务 3D 地图 | <https://limingfeng2026.github.io/threejs-web-vue/#/map-three> |
| 地球大屏可视化 | <https://limingfeng2026.github.io/threejs-web-vue/#/earth-scene> |
| 长沙城市点位 | <https://limingfeng2026.github.io/threejs-web-vue/#/city-map> |
| 门禁三维可视化 | <https://limingfeng2026.github.io/threejs-web-vue/#/acs-three> |
| 办公资产三维 | <https://limingfeng2026.github.io/threejs-web-vue/#/asset-three> |
| 火箭发射 · 地球轨道 | <https://limingfeng2026.github.io/threejs-web-vue/#/rocket-scene> |
| 着色器 · 蜂窝扫光 | <https://limingfeng2026.github.io/threejs-web-vue/#/fx-floor> |
| 着色器 · 楼体波前 | <https://limingfeng2026.github.io/threejs-web-vue/#/fx-building> |
| 关于（技术说明） | <https://limingfeng2026.github.io/threejs-web-vue/#/about> |

## 场景一览

首页按标签自动归档为三类：**场景与模型**、**地理与数据**、**着色器与粒子特效**。分类不写死在页面里，由项目的 `tags` 命中 `tagCategoryMap` 得出，新增场景只需要加一条数据。

### 场景与模型

- **智慧仓储 3D 场景**（`/three-scene`）：仓储园区三维可视化，GLB 模型加载、内外场景切换、地板反射与后期管线。
- **汽车材质演示**（`/car-scene`）：PBR 跑车材质，清漆车身、抛光轮毂、透射玻璃，配车轮滚动动画。
- **门禁三维可视化**（`/acs-three`）：办公楼 GLB + 门禁设备标签，刷卡开门动画与多视角切换。
- **办公资产三维**（`/asset-three`）：园区双塔外景飞入 19 层内景，GLB 楼体、卫星底图、周边白模、区域热区与资产列表联动。
- **火箭发射 · 地球轨道**（`/rocket-scene`）：长征二号 F 分级拆解，可点火升空、逐级分离，1:1 地球与实时轰鸣。

### 地理与数据

- **深圳水务 3D 地图**（`/map-three`）：地形 + GeoJSON 地块描边，点位扩散光环与区域标签。
- **地球大屏可视化**（`/earth-scene`）：双层球体地球大屏，大气辉光、城市光柱、飞线与卫星轨迹。
- **长沙城市点位**（`/city-map`）：Web Mercator 投影摆放长沙五处点位，汇聚飞线。

### 着色器与粒子特效

- **蜂窝扫光**（`/fx-floor`）：六边形蜂窝扫光、同心雷达波纹、直线扫描光带——同一张地面材质的三种距离场玩法。
- **楼体波前**（`/fx-building`）：整片楼群合并成一个 mesh，按自身高度做底→顶渐变，波前从中心逐层揭楼。

## 技术栈

| 层次 | 选型 |
| --- | --- |
| 框架 | Vue 3.5，全部 `<script setup>` 组合式 API |
| 构建 | Vite 8（开发期按需编译、热更新） |
| UI | Element Plus 2.14 + `@element-plus/icons-vue`，全量引入、图标全局注册 |
| 路由 | Vue Router 4，`createWebHashHistory()` + 路由 meta 驱动页面标题 |
| 三维 | Three.js **r187 原生 API**，无二次封装库 |
| 动画 | `@tweenjs/tween.js`（相机与数值补间） |
| 植被 | `@dgreenheck/ez-tree`（程序化树木） |
| 样式 | SCSS，支持明／暗双主题 |
| 国际化 | vue-i18n 11，简中 / English / 繁體中文三语 |

## 目录结构

```
vue3-element-app/
├── index.html
├── vite.config.js                 # @ 别名、SCSS 全局变量注入、dev 端口 8025
├── package.json
├── scripts/
│   ├── deploy-pages.ps1           # 一键构建并强推 gh-pages（孤儿分支单提交）
│   ├── download-changsha-tiles.mjs
│   └── prep-changsha-geojson.mjs
├── public/
│   ├── 3d/                        # GLB / HDR / 地球贴图 / Draco 解码器 / 天空盒
│   ├── glb/                       # 建筑与设备模型
│   ├── source/                    # 未压缩源资源
│   ├── thumbnails/                # 首页场景缩略图
│   ├── tiles-ofm/  tiles-sat/     # 离线地图瓦片（OSM 风格 / 卫星）
│   └── favicon.svg
└── src/
    ├── main.js                    # 入口：Router / i18n / Element Plus / 图标 / 子路径修正
    ├── App.vue                    # 外壳：顶部导航、语言切换、主题切换、router-view
    ├── router/index.js            # 路由表 + 标题守卫
    ├── config/
    │   ├── projects.js            # 场景清单、标签 → 分类映射（单向数据源）
    │   └── menus.js               # 左侧分类菜单
    ├── components/
    │   ├── SceneView/             # 统一三维渲染入口（见下节）
    │   ├── CategoryMenu/
    │   ├── SceneLoading/
    │   └── VirtualScroll/
    ├── composables/               # useTheme / useResponsive / useSidebar / useNavDrawer / useProjectView
    ├── i18n/
    │   ├── index.js               # 语言清单、本地缓存、setLocale
    │   └── locales/{zh-CN,en-US,zh-TW}/{index.js,views.js}
    ├── views/                     # 场景页，一场景一目录
    ├── styles/                    # variables.scss + index.scss
    ├── utils/basePath.js          # GitHub Pages 子路径前缀修正
    └── assets/
```

## 快速开始

环境要求：Node.js 18+（Vite 8 需要较新的 Node）。

```bash
# 安装依赖
npm install

# 启动开发服务器（默认 http://localhost:8025，自动打开浏览器）
npm run dev

# 生产构建
npm run build

# 预览构建产物
npm run preview
```

`vite.config.js` 中 `server.port = 8025`、`server.open = true`，本地起服务即为 8025 端口并自动开页。

## 构建与部署

发布走 `scripts/deploy-pages.ps1`：

```powershell
pwsh -File scripts/deploy-pages.ps1
```

脚本做的事：

1. `npm run build:pages` —— 即 `vite build --base=/threejs-web-vue/`，保证资源引用带上仓库子路径；
2. 删除并重建 `../_ghpages` 工作树；
3. 强制把 `gh-pages` 重建为**孤儿分支 + 单提交**，拷入 `dist` 并补 `.nojekyll`；
4. `git push -f origin gh-pages`。

构建产物不进 `main` 历史，每发一版仓库里不会多囤一份几百 MB 的 `dist`。

### 子路径资源为什么不会 404

部署在 `/<repo>/` 子路径下，`public` 里那些 `/3d/...`、`/tiles-...` 的根绝对路径本来会 404。`src/utils/basePath.js` 的 `fixUrl()` 统一补站点前缀，并在 `main.js` 里挂两处：

- `THREE.DefaultLoadingManager.setURLModifier(fixUrl)` —— 覆盖 glb / fbx / hdr / 贴图 / 瓦片所有 loader；
- 包装 `window.fetch` —— 覆盖页面里直接拉取的 json / 瓦片数据。

本地 dev 时 `BASE_URL` 是 `/`，`fixUrl` 走恒等，行为完全不变。

## SceneView：统一的三维渲染入口

`src/components/SceneView/` 是项目内自封装组件，**所有场景必须用它搭建**，页面里不允许自建 renderer 和渲染循环。它负责：

- renderer 创建与像素比上限、场景切换、尺寸自适应；
- 后期处理链路：`Render → GTAO → Bloom → SMAA → Vignette → Film → Bokeh → Outline → Output`，GTAO 半径是世界单位，按场景尺度单独配；
- 地板反射、文本图层（CSS2D）、经纬度投影；
- 加载器与资源 hub、对象拾取与事件、场景过渡动画。

内部结构：

```
SceneView/
├── index.js / config.js / index.d.ts   # 入口、默认配置、类型声明
├── core/RendererFactory.js             # renderer 与后期通道
├── core/SceneSwitcher.js               # 场景切换
├── core/LoaderHub.js                   # 模型/贴图加载
├── core/FloorReflection.js             # 地板反射
├── core/TextLayer.js                   # CSS2D 文字层
├── core/DevTools.js                    # 调试面板
├── utils/FresnelMaterial.js            # 菲涅尔材质
├── utils/object3DEvent.js              # 拾取事件
├── utils/sceneTransition.js            # 过渡动画
└── .skills/scene-view-conventions/     # 组件使用约定（含 options 参考、场景范式、样式规则）
```

新增场景前，先读 `SceneView/.skills/scene-view-conventions/SKILL.md` 与 `references/options-reference.md`，避免绕开组件重复造轮子。

## 界面与交互

- **首页项目列表**：卡片 + 标签检索，按分类分组，支持关键词过滤，点击进入场景页。
- **导航栏**：左侧分类抽屉、中间搜索、右侧「关于 / 主题 / 语言」三颗玻璃风按钮，间距统一 8px、边框与淡底色成套。
- **主题**：明／暗双主题，基于 CSS 变量切换，Element Plus 深色变量随主题生效。
- **语言**：简中 / English / 繁體中文，`localStorage` 记忆选择，切换时同步 `<html lang>` 与页面标题。
- **场景页**：路由 meta 带 `scene: true`，整屏渲染并隐藏 header，返回按钮回到列表页。

## 性能取舍

- 像素比上限 2，避免高分屏白白多算像素；
- 阴影贴图按场景尺度分档；
- GTAO 关掉即不占显存；
- 远景使用近裁面自适应换取深度精度；
- 树木、云朵等用精灵替代交叉面片，降低 drawcall（大乔木按 24m 间距抽稀）；
- 火箭点火轰鸣、火焰咆哮由 Web Audio 振荡器 + 噪声实时合成，按观测距离衰减，一个音频文件都不加载。

## 常见问题

**刷新页面白屏或 404？** 必须带 `#/` 访问，例如 `.../threejs-web-vue/#/city-map`。直接访问子路径在 GitHub Pages 上不会回退到 `index.html`。

**本地开发正常，线上模型 404？** 检查资源路径是否以 `/` 开头但漏了 `fixUrl`（例如自行 `new TextureLoader().load()` 时的手写路径，绕过了 `DefaultLoadingManager`），或走 `fetch` 时用的是原始 `window.fetch` 引用而非包装后的版本。

**地图瓦片空白？** `public/tiles-ofm`、`public/tiles-sat` 是离线瓦片，需随构建一起发布；重新准备瓦片用 `scripts/download-changsha-tiles.mjs`。

## 后续可扩展

- Element Plus 按需导入（`unplugin-vue-components` + `unplugin-auto-import`）压缩产物体积；
- 大模型资源转 Draco / KTX2 进一步瘦身；
- 引入 Pinia 统一场景状态；
- 增加 ESLint / Prettier 与提交前检查；
- 场景清单接入配置化 CMS，减少改代码发版。

## License

个人学习与实践项目，示例模型与贴图仅用于技术演示，请勿商用。