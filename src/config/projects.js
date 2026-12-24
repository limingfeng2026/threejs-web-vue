// 项目数据 + 分类：分类**由项目标签决定**，列表页分组、左侧菜单、搜索都从这一份数据出发
// 文案不写死在这里：标题 / 描述 / 标签 / 分类名都存 i18n 键，渲染时再翻译

const thumb = (name) => `${import.meta.env.BASE_URL}thumbnails/${name}`

export const projectCategories = [
  { id: 'scene', icon: 'Box' },
  { id: 'geo', icon: 'MapLocation' },
  { id: 'fx', icon: 'Lightning' },
  { id: 'library', icon: 'Collection' },
]

// 标签 → 分类：一个标签固定归一个分类，
// 项目按 tags 顺序取第一个能命中的标签所属分类，都没命中时兜底到第一个分类。
export const tagCategoryMap = {
  // 模型库
  modelLibrary: 'library',
  // 场景与模型
  sceneBuild: 'scene',
  inkArt: 'scene',
  glbModel: 'scene',
  modelLoad: 'scene',
  warehouse: 'scene',
  pbr: 'scene',
  shaderColor: 'scene',
  material: 'scene',
  lighting: 'scene',
  accessTwin: 'scene',
  asset: 'scene',
  trackDemo: 'scene',
  gradeSplit: 'scene',
  flame: 'scene',
  // 地理与数据
  map: 'geo',
  geoJson: 'geo',
  latLng: 'geo',
  mercator: 'geo',
  mapTiles: 'geo',
  marker: 'geo',
  flyLine: 'geo',
  globe: 'geo',
  lightPillar: 'geo',
  earth: 'geo',
  // 着色器与粒子特效
  floorSweep: 'fx',
  hexGrid: 'fx',
  ripple: 'fx',
  scanBand: 'fx',
  distanceField: 'fx',
  gradient: 'fx',
  wavefront: 'fx',
  emergent: 'fx',
  particle: 'fx',
}

export const projectList = [
  {
    path: '/three-scene',
    key: 'threeScene',
    tags: ['glbModel', 'warehouse'],
    thumbnail: thumb('three-scene.jpg'),
  },
  {
    path: '/car-scene',
    key: 'carScene',
    tags: ['pbr', 'shaderColor'],
    thumbnail: thumb('car-scene.jpg'),
  },
  {
    path: '/map-three',
    key: 'mapThree',
    tags: ['map', 'geoJson', 'latLng'],
    thumbnail: thumb('map-three.jpg'),
  },
  {
    path: '/city-map',
    key: 'cityMap',
    tags: ['mercator', 'marker', 'flyLine', 'mapTiles'],
    thumbnail: thumb('city-map.jpg'),
  },
  {
    path: '/earth-scene',
    key: 'earthScene',
    tags: ['globe', 'lightPillar', 'flyLine', 'latLng'],
    thumbnail: thumb('earth-scene.jpg'),
  },
  {
    path: '/acs-three',
    key: 'acsThree',
    tags: ['accessTwin', 'trackDemo'],
    thumbnail: thumb('acs-three.jpg'),
  },
  {
    path: '/asset-three',
    key: 'assetThree',
    tags: ['glbModel', 'asset', 'sceneBuild'],
    thumbnail: thumb('asset-three.jpg'),
  },
  {
    path: '/rocket-scene',
    key: 'rocketScene',
    tags: ['earth', 'latLng', 'gradeSplit', 'flame'],
    thumbnail: thumb('rocket-scene.jpg'),
  },
  {
    path: '/fx-floor',
    key: 'fxFloor',
    tags: ['floorSweep', 'hexGrid', 'ripple'],
    thumbnail: thumb('fx-floor.jpg'),
  },
  {
    path: '/fx-building',
    key: 'fxBuilding',
    tags: ['gradient', 'wavefront', 'distanceField'],
    thumbnail: thumb('fx-building.jpg'),
  },
  {
    path: '/ink-landscape',
    key: 'inkLandscape',
    tags: ['inkArt', 'glbModel'],
    thumbnail: thumb('ink-landscape.jpg'),
  },
  {
    path: '/ink-orange',
    key: 'inkOrange',
    tags: ['inkArt', 'glbModel'],
    thumbnail: thumb('ink-orange.jpg'),
  },
  {
    path: '/chem-lab',
    key: 'chemLab',
    tags: ['glbModel', 'sceneBuild', 'flame'],
    thumbnail: thumb('chem-lab.jpg'),
  },
  {
    path: '/boids',
    key: 'boids',
    tags: ['emergent', 'particle'],
    thumbnail: thumb('boids.jpg'),
  },
  {
    path: '/chemo',
    key: 'chemo',
    tags: ['emergent', 'particle'],
    thumbnail: thumb('chemo.jpg'),
  },
  {
    path: '/clusters',
    key: 'clusters',
    tags: ['emergent', 'particle'],
    thumbnail: thumb('clusters.jpg'),
  },
  {
    path: '/automata',
    key: 'automata',
    tags: ['emergent', 'particle'],
    thumbnail: thumb('automata.jpg'),
  },
  {
    path: '/slime',
    key: 'slime',
    tags: ['emergent', 'particle'],
    thumbnail: thumb('slime.jpg'),
  },
  {
    path: '/model-library',
    key: 'modelLibrary',
    tags: ['modelLibrary', 'glbModel'],
    thumbnail: thumb('model-library.jpg'),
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
