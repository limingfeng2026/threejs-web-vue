// 站内导航菜单（桌面侧边栏与移动端抽屉共用）
// title 换成 i18n 键，渲染时再翻译，切语言不用重算这份数据
export const navMenus = [
  { index: '/', key: 'nav.all', icon: 'HomeFilled' },
  { index: '/three-scene', key: 'nav.threeScene', icon: 'Box' },
  { index: '/car-scene', key: 'nav.carScene', icon: 'Van' },
  { index: '/map-three', key: 'nav.mapThree', icon: 'MapLocation' },
  { index: '/earth-scene', key: 'nav.earthScene', icon: 'Sunny' },
  { index: '/city-map', key: 'nav.cityMap', icon: 'Place' },
  { index: '/acs-three', key: 'nav.acsThree', icon: 'Lock' },
  { index: '/about', key: 'nav.about', icon: 'InfoFilled' },
]

// 业务占位菜单（暂不绑定路由）
export const placeholderMenus = [
  { index: 'ph-warehouse', key: 'nav.warehouse', icon: 'List' },
  { index: 'ph-monitor', key: 'nav.monitor', icon: 'Monitor' },
  { index: 'ph-alarm', key: 'nav.alarm', icon: 'Bell' },
  { index: 'ph-setting', key: 'nav.setting', icon: 'Setting' },
]