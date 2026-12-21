import { createRouter, createWebHashHistory } from 'vue-router'
import { i18n } from '@/i18n'

const routes = [
  {
    path: '/',
    name: 'ProjectList',
    component: () => import('@/views/ProjectList.vue'),
    meta: { titleKey: 'nav.all' },
  },
  {
    path: '/three-scene',
    name: 'ThreeScene',
    component: () => import('@/views/ThreeScene.vue'),
    meta: { titleKey: 'nav.threeScene', scene: true },
  },
  {
    path: '/car-scene',
    name: 'CarScene',
    component: () => import('@/views/CarScene.vue'),
    meta: { titleKey: 'nav.carScene', scene: true },
  },
  {
    path: '/map-three',
    name: 'MapThree',
    component: () => import('@/views/MapThree/index.vue'),
    meta: { titleKey: 'nav.mapThree', scene: true },
  },
  {
    path: '/earth-scene',
    name: 'EarthScene',
    component: () => import('@/views/EarthScene/index.vue'),
    meta: { titleKey: 'nav.earthScene', scene: true },
  },
  {
    path: '/city-map',
    name: 'CityMap',
    component: () => import('@/views/CityMap/index.vue'),
    meta: { titleKey: 'nav.cityMap', scene: true },
  },
  {
    path: '/rocket-scene',
    name: 'RocketScene',
    component: () => import('@/views/RocketScene/index.vue'),
    meta: { titleKey: 'projects.rocketScene.title', scene: true },
  },
  {
    path: '/acs-three',
    name: 'AcsThree',
    component: () => import('@/views/AcsThree/index.vue'),
    meta: { titleKey: 'nav.acsThree', scene: true },
  },
  {
    path: '/asset-three',
    name: 'AssetThree',
    component: () => import('@/views/AssetThree/index.vue'),
    meta: { titleKey: 'projects.assetThree.title', scene: true },
  },
  {
    path: '/fx-floor',
    name: 'FxFloor',
    component: () => import('@/views/FxFloor/index.vue'),
    meta: { titleKey: 'projects.fxFloor.title', scene: true },
  },
  {
    path: '/fx-building',
    name: 'FxBuilding',
    component: () => import('@/views/FxBuilding/index.vue'),
    meta: { titleKey: 'projects.fxBuilding.title', scene: true },
  },
  {
    path: '/boids',
    name: 'BoidsFlock',
    component: () => import('@/views/Boids/index.vue'),
    meta: { titleKey: 'boids.title', scene: true },
  },
  {
    path: '/chemo',
    name: 'ChemoStigmergy',
    component: () => import('@/views/Chemo/index.vue'),
    meta: { titleKey: 'chemo.title', scene: true },
  },
  {
    path: '/clusters',
    name: 'ThresholdClusters',
    component: () => import('@/views/Clusters/index.vue'),
    meta: { titleKey: 'clusters.title', scene: true },
  },
  {
    path: '/automata',
    name: 'ExcitableAutomata',
    component: () => import('@/views/Automata/index.vue'),
    meta: { titleKey: 'automata.title', scene: true },
  },
  {
    path: '/granular',
    name: 'GranularCollapse',
    component: () => import('@/views/Granular/index.vue'),
    meta: { titleKey: 'granular.title', scene: true },
  },
  {
    path: '/species',
    name: 'TwoSpeciesSeparation',
    component: () => import('@/views/Species/index.vue'),
    meta: { titleKey: 'species.title', scene: true },
  },
  {
    path: '/neuron',
    name: 'NeuronCritical',
    component: () => import('@/views/Neuron/index.vue'),
    meta: { titleKey: 'neuron.title', scene: true },
  },
  {
    path: '/reaction',
    name: 'ReactionDiffusion',
    component: () => import('@/views/Reaction/index.vue'),
    meta: { titleKey: 'reaction.title', scene: true },
  },
  {
    path: '/slime',
    name: 'PhysarumNetwork',
    component: () => import('@/views/Slime/index.vue'),
    meta: { titleKey: 'slime.title', scene: true },
  },
  {
    path: '/chem-lab',
    name: 'ChemLab3D',
    component: () => import('@/views/ChemLab3D/index.vue'),
    meta: { titleKey: 'chemLab3d.title', scene: true },
  },
  {
    path: '/about',
    name: 'About',
    component: () => import('@/views/About.vue'),
    meta: { titleKey: 'common.about' },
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

// 页面标题：路由 meta 存 i18n 键，显示时再翻译，切语言也能跟着变
export function syncDocumentTitle(to) {
  const { t } = i18n.global
  const name = to?.meta?.titleKey ? t(to.meta.titleKey) : ''
  document.title = name ? `${name} - ${t('common.appName')}` : t('common.appName')
}

router.beforeEach((to, _from, next) => {
  syncDocumentTitle(to)
  next()
})

export default router




