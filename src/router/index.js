import { createRouter, createWebHashHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    name: 'ProjectList',
    component: () => import('@/views/ProjectList.vue'),
    meta: { title: '项目列表' },
  },
  {
    path: '/three-scene',
    name: 'ThreeScene',
    component: () => import('@/views/ThreeScene.vue'),
    meta: { title: '智慧仓储 3D 场景', scene: true },
  },
  {
    path: '/car-scene',
    name: 'CarScene',
    component: () => import('@/views/CarScene.vue'),
    meta: { title: '汽车材质演示', scene: true },
  },
  {
    path: '/map-three',
    name: 'MapThree',
    component: () => import('@/views/MapThree/index.vue'),
    meta: { title: '水务 3D 地图', scene: true },
  },
  {
    path: '/earth-scene',
    name: 'EarthScene',
    component: () => import('@/views/EarthScene/index.vue'),
    meta: { title: '地球大屏可视化', scene: true },
  },
  {
    path: '/city-map',
    name: 'CityMap',
    component: () => import('@/views/CityMap/index.vue'),
    meta: { title: '长沙城市点位', scene: true },
  },
  {
    path: '/rocket-scene',
    name: 'RocketScene',
    component: () => import('@/views/RocketScene/index.vue'),
    meta: { title: '神舟飞船 · 运载火箭发射', scene: true },
  },
  {
    path: '/acs-three',
    name: 'AcsThree',
    component: () => import('@/views/AcsThree/index.vue'),
    meta: { title: '门禁三维数字孪生', scene: true },
  },
  {
    path: '/asset-three',
    name: 'AssetThree',
    component: () => import('@/views/AssetThree/index.vue'),
    meta: { title: '办公资产三维', scene: true },
  },
  {
    path: '/fx-floor',
    name: 'FxFloor',
    component: () => import('@/views/FxFloor/index.vue'),
    meta: { title: '地板 Shader 三连', scene: true },
  },
  {
    path: '/fx-building',
    name: 'FxBuilding',
    component: () => import('@/views/FxBuilding/index.vue'),
    meta: { title: '楼体渐变 · 波前揭示', scene: true },
  },
  {
    path: '/about',
    name: 'About',
    component: () => import('@/views/About.vue'),
    meta: { title: '关于' },
  },
  {
    // 兜底重定向
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

// GitHub Pages 没有 SPA 回退规则，刷新 /city-map 这种路径会 404，所以用 hash 路由
const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

// 全局前置守卫：设置页面标题
router.beforeEach((to, _from, next) => {
  document.title = to.meta.title ? `${to.meta.title} - Three.js 场景集` : 'Three.js 场景集'
  next()
})

export default router


