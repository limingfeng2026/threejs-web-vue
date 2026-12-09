// 项目数据 + 分类：分类**由项目标签决定**，列表页分组、左侧菜单、搜索都从这一份数据出发
// 目前三大类：场景与模型 / 地理与数据 / 着色器与粒子特效
// 新增项目时只要写 tags，系统会按标签自动归到对应分类（标签按顺序取第一个命中的）
// 想改某个标签的归属，只动下面的 tagCategoryMap，不用碰项目本身

const thumb = (name) => `${import.meta.env.BASE_URL}thumbnails/${name}`

export const projectCategories = [
  {
    id: 'scene',
    title: '场景与模型',
    en: 'Scene & Model',
    icon: 'Box',
    desc: '场景搭建、GLB/OBJ 模型加载、材质光照与相机控制',
  },
  {
    id: 'geo',
    title: '地理与数据',
    en: 'Geo & Data',
    icon: 'MapLocation',
    desc: '墨卡托投影、经纬度换算、点位与飞线可视化',
  },
  {
    id: 'fx',
    title: '着色器与粒子特效',
    en: 'Shader & Particles',
    icon: 'Lightning',
    desc: '距离场、扫光、粒子与后期，单个效果独立成案例',
  },
]

// 标签 → 分类：分类的主要依据。一个标签固定归一个分类，
// 项目按 tags 顺序取第一个能命中的标签所属分类，都没命中时兜底到第一个分类。
export const tagCategoryMap = {
  // 场景与模型
  场景搭建: 'scene',
  'glb模型加载': 'scene',
  模型加载: 'scene',
  智慧仓储: 'scene',
  'PBR 材质': 'scene',
  shader换色: 'scene',
  材质: 'scene',
  光照: 'scene',
  门禁孪生: 'scene',
  资产管理: 'scene',
  轨迹演示: 'scene',
  分级拆解: 'scene',
  尾焰特效: 'scene',
  // 地理与数据
  地图: 'geo',
  GeoJSON: 'geo',
  经纬度换算: 'geo',
  墨卡托投影: 'geo',
  地图瓦片: 'geo',
  点位标注: 'geo',
  飞线: 'geo',
  球面地球: 'geo',
  光柱: 'geo',
  地球: 'geo',
  // 着色器与粒子特效
  地板扫光: 'fx',
  六边形网格: 'fx',
  波纹扩散: 'fx',
  扫描光带: 'fx',
  距离场: 'fx',
  楼体渐变: 'fx',
  波前揭示: 'fx',
}

export const projectList = [
  {
    path: '/three-scene',
    title: '智慧仓储 3D 场景',
    description: '仓储园区三维可视化：模型加载、内外场景切换、地板反射与后期管线。',
    tags: ['glb模型加载', '智慧仓储'],
    thumbnail: thumb('three-scene.jpg'),
  },
  {
    path: '/car-scene',
    title: '汽车材质演示',
    description: 'PBR 跑车材质：清漆车身、抛光轮毂、透射玻璃与车轮滚动动画。',
    tags: ['PBR 材质', 'shader换色'],
    thumbnail: thumb('car-scene.jpg'),
  },
  {
    path: '/map-three',
    title: '深圳水务 3D 地图',
    description: '地形 + GeoJSON 地块描边，点位扩散光环与区域标签。',
    tags: ['地图', 'GeoJSON', '经纬度换算'],
    thumbnail: thumb('map-three.jpg'),
  },
  {
    path: '/city-map',
    title: '长沙城市点位',
    description: 'Web Mercator 投影摆放长沙五处点位，汇聚飞线。',
    tags: ['墨卡托投影', '点位标注', '飞线', '地图瓦片'],
    thumbnail: thumb('city-map.jpg'),
  },
  {
    path: '/earth-scene',
    title: '地球大屏可视化',
    description: '双层球体地球大屏：大气辉光、城市光柱、飞线与卫星轨迹。',
    tags: ['球面地球', '光柱', '飞线', '经纬度换算'],
    thumbnail: thumb('earth-scene.jpg'),
  },
  {
    path: '/acs-three',
    title: '门禁三维可视化',
    description: '办公楼 GLB + 门禁设备标签、刷卡开门动画与多视角切换。',
    tags: ['门禁孪生', '轨迹演示'],
    thumbnail: thumb('acs-three.jpg'),
  },
  {
    path: '/asset-three',
    title: '办公资产三维',
    description: '园区双塔外景 → 飞入 19 层内景：GLB 楼体、卫星底图、周边白模、区域热区与资产列表联动。',
    tags: ['glb模型加载', '资产管理', '场景搭建'],
    thumbnail: thumb('asset-three.jpg'),
  },
  {
    path: '/rocket-scene',
    title: '火箭发射 · 地球轨道',
    description: '长征二号 F 分级拆解，可点火升空、逐级分离，1:1 地球与实时轰鸣。',
    tags: ['地球', '经纬度换算', '分级拆解', '尾焰特效'],
    thumbnail: thumb('rocket-scene.jpg'),
  },
  {
    path: '/fx-floor',
    title: '着色器 · 蜂窝扫光',
    description: '六边形蜂窝扫光、同心雷达波纹与直线扫描光带：同一张地面材质的三种距离场玩法。',
    tags: ['地板扫光', '六边形网格', '波纹扩散'],
    thumbnail: thumb('fx-floor.jpg'),
  },
  {
    path: '/fx-building',
    title: '着色器 · 楼体波前',
    description: '整片楼群合并成一个 mesh：按自身高度做底→顶渐变，波前从中心逐层揭楼。',
    tags: ['楼体渐变', '波前揭示', '距离场'],
    thumbnail: thumb('fx-building.jpg'),
  },
]

// 项目的归属分类：由 tags 推导，不从项目上手写
export function getProjectCategory(p) {
  for (const tag of p.tags || []) {
    const id = tagCategoryMap[tag]
    if (id) return id
  }
  return projectCategories[0].id
}


