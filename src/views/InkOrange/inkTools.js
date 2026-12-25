// 页脚水墨工具条配置：设色（古称「设色/敷色」）+ 四季
export const TOOLS = [
  { id: 'color', key: 'toolColor', dot: 'linear-gradient(135deg, #c1462f 0%, #d2a13c 48%, #3f7f6a 100%)' },
  { id: 'spring', key: 'toolSpring', dot: 'linear-gradient(135deg, #6f9c74, #b3cba6)' },
  { id: 'summer', key: 'toolSummer', dot: 'linear-gradient(135deg, #d8963f, #eec671)' },
  { id: 'autumn', key: 'toolAutumn', dot: 'linear-gradient(135deg, #b8632f, #dca851)' },
  { id: 'winter', key: 'toolWinter', dot: 'linear-gradient(135deg, #8fa3ad, #dfe6e7)' },
]

// 后续各效果模块统一按 id 注册，本步只占位
export const TOOL_HANDLERS = {}

// 设色是独立开关，四季之间互斥，两者可以同时生效
export const TOOL_GROUP = {
  color: 'paint',
  spring: 'season',
  summer: 'season',
  autumn: 'season',
  winter: 'season',
}
