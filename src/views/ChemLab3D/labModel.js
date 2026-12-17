/**
 * 化学实验室数据层
 * 器材清单与 Blender 导出的 GLB（public/models/lab-app）对应。
 */

const INSTS = [
  { id: 'alcohol-lamp', name: '酒精灯', en: 'Alcohol Lamp', cat: 'heat', mat: 'glass' },
  { id: 'test-tube', name: '试管', en: 'Test Tube', cat: 'vessel', mat: 'glass' },
  { id: 'side-arm-tube', name: '具支试管', en: 'Side-arm Tube', cat: 'vessel', mat: 'glass' },
  { id: 'beaker', name: '烧杯', en: 'Beaker', cat: 'vessel', mat: 'glass' },
  { id: 'erlenmeyer', name: '锥形瓶', en: 'Erlenmeyer Flask', cat: 'vessel', mat: 'glass' },
  { id: 'filter-flask', name: '吸滤瓶', en: 'Suction Flask', cat: 'sep', mat: 'glass' },
  { id: 'rbf', name: '圆底烧瓶', en: 'Round-bottom Flask', cat: 'vessel', mat: 'glass' },
  { id: 'fbf', name: '平底烧瓶', en: 'Flat-bottom Flask', cat: 'vessel', mat: 'glass' },
  { id: 'dist-flask', name: '蒸馏烧瓶', en: 'Distillation Flask', cat: 'vessel', mat: 'glass' },
  { id: 'two-neck', name: '双颈烧瓶', en: 'Two-neck Flask', cat: 'vessel', mat: 'glass' },
  { id: 'three-neck', name: '三颈烧瓶', en: 'Three-neck Flask', cat: 'vessel', mat: 'glass' },
  { id: 'evap-dish', name: '蒸发皿', en: 'Evaporating Dish', cat: 'vessel', mat: 'porcelain' },
  { id: 'watch-glass', name: '表面皿', en: 'Watch Glass', cat: 'vessel', mat: 'glass' },
  { id: 'crucible', name: '坩埚', en: 'Crucible', cat: 'vessel', mat: 'porcelain' },
  { id: 'mortar', name: '研钵', en: 'Mortar', cat: 'tool', mat: 'porcelain' },
  { id: 'cylinder', name: '量筒', en: 'Cylinder', cat: 'measure', mat: 'glass' },
  { id: 'vol-flask', name: '容量瓶', en: 'Volumetric Flask', cat: 'measure', mat: 'glass' },
  { id: 'wide-bottle', name: '广口瓶', en: 'Wide-mouth Bottle', cat: 'vessel', mat: 'glass' },
  { id: 'narrow-bottle', name: '细口瓶', en: 'Narrow-mouth Bottle', cat: 'vessel', mat: 'glass' },
  { id: 'dropper', name: '胶头滴管', en: 'Dropper', cat: 'tool', mat: 'glass' },
  { id: 'drop-bottle', name: '滴瓶', en: 'Dropping Bottle', cat: 'tool', mat: 'glass' },
  { id: 'thermometer', name: '温度计', en: 'Thermometer', cat: 'measure', mat: 'glass' },
  { id: 'dry-tube', name: '球形干燥管', en: 'Drying Tube', cat: 'connect', mat: 'glass' },
  { id: 'u-tube', name: 'U形管', en: 'U-tube', cat: 'connect', mat: 'glass' },
  { id: 'bulb-bubble', name: '多孔球泡', en: 'Bulb Bubble', cat: 'connect', mat: 'glass' },
  { id: 'pipette', name: '移液管', en: 'Pipette', cat: 'measure', mat: 'glass' },
  { id: 'acid-burette', name: '酸式滴定管', en: 'Acid Burette', cat: 'measure', mat: 'glass' },
  { id: 'base-burette', name: '碱式滴定管', en: 'Base Burette', cat: 'measure', mat: 'glass' },
  { id: 'kipp', name: '启普发生器', en: "Kipp's Apparatus", cat: 'vessel', mat: 'glass' },
  { id: 'desiccator', name: '干燥器', en: 'Desiccator', cat: 'sep', mat: 'glass' },
  { id: 'funnel', name: '漏斗', en: 'Funnel', cat: 'sep', mat: 'glass' },
  { id: 'long-funnel', name: '长颈漏斗', en: 'Long-neck Funnel', cat: 'sep', mat: 'glass' },
  { id: 'pear-sep', name: '梨形分液漏斗', en: 'Pear Sep Funnel', cat: 'sep', mat: 'glass' },
  { id: 'ball-sep', name: '球形分液漏斗', en: 'Ball Sep Funnel', cat: 'sep', mat: 'glass' },
  { id: 'equal-funnel', name: '恒压滴液漏斗', en: 'Pressure Equalizing Funnel', cat: 'sep', mat: 'glass' },
  { id: 'buechner', name: '布氏漏斗', en: 'Büchner Funnel', cat: 'sep', mat: 'porcelain' },
  { id: 'jacket-funnel', name: '保温漏斗', en: 'Jacket Funnel', cat: 'sep', mat: 'glass' },
  { id: 'air-cond', name: '空气冷凝管', en: 'Air Condenser', cat: 'connect', mat: 'glass' },
  { id: 'straight-cond', name: '直形冷凝管', en: 'Straight Condenser', cat: 'connect', mat: 'glass' },
  { id: 'bulb-cond', name: '球形冷凝管', en: 'Bulb Condenser', cat: 'connect', mat: 'glass' },
  { id: 'coil-cond', name: '蛇形冷凝管', en: 'Coil Condenser', cat: 'connect', mat: 'glass' },
  { id: 'adapter', name: '牛角管', en: 'Receiver Adapter', cat: 'connect', mat: 'glass' },
  { id: 'tube-clamp', name: '试管夹', en: 'Test Tube Clamp', cat: 'support', mat: 'wood' },
  { id: 'tube-rack', name: '试管架', en: 'Test Tube Rack', cat: 'support', mat: 'wood' },
  { id: 'iron-stand', name: '铁架台', en: 'Iron Stand', cat: 'support', mat: 'iron' },
  { id: 'hard-tube', name: '硬质玻璃管', en: 'Hard Glass Tube', cat: 'vessel', mat: 'glass' },
  { id: 'clay-triangle', name: '泥三角', en: 'Clay Triangle', cat: 'support', mat: 'clay' },
  { id: 'tripod', name: '三脚架', en: 'Tripod', cat: 'support', mat: 'iron' },
  { id: 'crucible-tongs', name: '坩埚钳', en: 'Crucible Tongs', cat: 'tool', mat: 'iron' },
];
const INST_MAP = Object.fromEntries(INSTS.map((i) => [i.id, i]));
const CAT_LABEL = {
  support: '支撑固定', heat: '加热', vessel: '容器', sep: '分离/过滤', connect: '连接/导气', measure: '测量', tool: '工具',
};

/** 能盛液的容器（液体按模型自身包围盒贴进去） */
const VESSEL_IDS = new Set([
  'test-tube', 'side-arm-tube', 'beaker', 'erlenmeyer', 'filter-flask', 'rbf', 'fbf', 'dist-flask',
  'two-neck', 'three-neck', 'evap-dish', 'crucible', 'wide-bottle', 'narrow-bottle', 'kipp', 'hard-tube',
]);

/** 带火焰的加热器，火焰粒子在 three.js 里生成，不在 GLB 里 */
const FLAME_IDS = new Set(['alcohol-lamp']);

/**
 * 真实尺寸：每件取中学实验室常见规格的“最大外包尺寸”（米）。
 * 依据 GB/T 15724 烧杯、容量瓶/锥形瓶商品规格及教学仪器采购参数：
 * 250mL 烧杯 Ø70×95、250mL 锥形瓶 Ø85×145、250mL 容量瓶 Ø80×220、
 * 三脚架环内径75/高150、铁架台杆长≥640、150mL 酒精灯等。
 * 细长/横置件取长度，其余取高度，运行时按包围盒最长边归一化。
 */
const REAL_SIZE = {
  'alcohol-lamp': 0.11,
  'test-tube': 0.18,
  'side-arm-tube': 0.18,
  beaker: 0.095,
  erlenmeyer: 0.145,
  'filter-flask': 0.195,
  rbf: 0.175,
  fbf: 0.17,
  'dist-flask': 0.2,
  'two-neck': 0.18,
  'three-neck': 0.19,
  'evap-dish': 0.1,
  'watch-glass': 0.08,
  crucible: 0.05,
  mortar: 0.16,
  cylinder: 0.25,
  'vol-flask': 0.22,
  'wide-bottle': 0.16,
  'narrow-bottle': 0.18,
  dropper: 0.12,
  'drop-bottle': 0.09,
  thermometer: 0.28,
  'dry-tube': 0.15,
  'u-tube': 0.13,
  'bulb-bubble': 0.14,
  pipette: 0.32,
  'acid-burette': 0.72,
  'base-burette': 0.72,
  kipp: 0.42,
  desiccator: 0.28,
  funnel: 0.15,
  'long-funnel': 0.3,
  'pear-sep': 0.3,
  'ball-sep': 0.28,
  'equal-funnel': 0.3,
  buechner: 0.11,
  'jacket-funnel': 0.17,
  'air-cond': 0.36,
  'straight-cond': 0.4,
  'bulb-cond': 0.4,
  'coil-cond': 0.4,
  adapter: 0.15,
  'tube-clamp': 0.16,
  'tube-rack': 0.2,
  'iron-stand': 0.64,
  'hard-tube': 0.25,
  'clay-triangle': 0.13,
  tripod: 0.15,
  'crucible-tongs': 0.25,
};

/** 可贴名称标签的器件：有平整/微弧正面、标签不会小到糊掉 */
const STICKER_IDS = new Set([
  'beaker', 'erlenmeyer', 'filter-flask', 'rbf', 'fbf', 'dist-flask',
  'two-neck', 'three-neck', 'cylinder', 'vol-flask', 'wide-bottle',
  'narrow-bottle', 'drop-bottle', 'kipp', 'desiccator', 'pear-sep',
  'ball-sep', 'equal-funnel', 'buechner',
]);

/**
 * 贴纸锚点微调（相对自身包围盒的比例）：
 * y 高度位置、zr 贴在多深的前表面（弧面小于 1 避免悬空）、w 占宽度比例、mw 最大纸宽（米）
 */
const STICKER_CFG = {
  beaker: { y: 0.42, zr: 0.82, w: 0.62, mw: 0.052 },
  erlenmeyer: { y: 0.4, zr: 0.72, w: 0.66, mw: 0.05 },
  'filter-flask': { y: 0.42, zr: 0.78, w: 0.6, mw: 0.052 },
  rbf: { y: 0.4, zr: 0.7, w: 0.58, mw: 0.05 },
  fbf: { y: 0.4, zr: 0.72, w: 0.58, mw: 0.05 },
  'dist-flask': { y: 0.42, zr: 0.72, w: 0.56, mw: 0.048 },
  'two-neck': { y: 0.4, zr: 0.7, w: 0.56, mw: 0.048 },
  'three-neck': { y: 0.4, zr: 0.7, w: 0.56, mw: 0.048 },
  cylinder: { y: 0.55, zr: 0.9, w: 0.9, mw: 0.034 },
  'vol-flask': { y: 0.42, zr: 0.78, w: 0.62, mw: 0.046 },
  'wide-bottle': { y: 0.5, zr: 0.86, w: 0.72, mw: 0.052 },
  'narrow-bottle': { y: 0.5, zr: 0.86, w: 0.72, mw: 0.05 },
  'drop-bottle': { y: 0.46, zr: 0.84, w: 0.7, mw: 0.034 },
  kipp: { y: 0.45, zr: 0.8, w: 0.5, mw: 0.05 },
  desiccator: { y: 0.45, zr: 0.82, w: 0.5, mw: 0.052 },
  'pear-sep': { y: 0.42, zr: 0.72, w: 0.62, mw: 0.046 },
  'ball-sep': { y: 0.42, zr: 0.72, w: 0.62, mw: 0.046 },
  'equal-funnel': { y: 0.42, zr: 0.72, w: 0.6, mw: 0.044 },
  buechner: { y: 0.4, zr: 0.8, w: 0.6, mw: 0.044 },
};

/** 模型地址：跟随 vite base，Pages 部署也能取到 */
const MODEL_BASE = `${import.meta.env.BASE_URL}models/lab-app/`;
const MODEL_URL = (id) => `${MODEL_BASE}${id}.glb`;

const RULES = [
  ['tripod', 'clay-triangle', '三脚架 + 泥三角', '泥三角托坩埚或蒸发皿'],
  ['clay-triangle', 'crucible', '泥三角 + 坩埚', '坩埚坐在泥三角中央受热才稳'],
  ['tripod', 'evap-dish', '三脚架 + 蒸发皿', '蒸发皿可直接加热，不用垫石棉网'],
  ['tripod', 'crucible', '三脚架 + 坩埚', ''],
  ['alcohol-lamp', 'test-tube', '酒精灯 + 试管', '试管可直接加热，先预热管底'],
  ['alcohol-lamp', 'hard-tube', '酒精灯 + 硬质玻璃管', '加热时管口略向下倾斜'],
  ['alcohol-lamp', 'crucible', '酒精灯 + 坩埚', '坩埚要用泥三角架起再加热'],
  ['iron-stand', 'pear-sep', '铁架台固定分液漏斗', '分液漏斗上口要留通气'],
  ['iron-stand', 'rbf', '铁架台 + 圆底烧瓶', '夹瓶颈上部，不能夹球体'],
  ['iron-stand', 'straight-cond', '铁架台夹冷凝管', '夹中段偏上，别夹磨口'],
  ['tube-clamp', 'test-tube', '试管夹夹持试管', '夹在距管口 1/3 处'],
  ['dist-flask', 'thermometer', '蒸馏烧瓶插温度计', '水银球与支管口齐平'],
  ['dist-flask', 'straight-cond', '蒸馏烧瓶 + 冷凝管', '冷凝水低进高出，先通水后加热'],
  ['straight-cond', 'adapter', '冷凝管 + 牛角管', '接引管把馏出液导入接收瓶'],
  ['adapter', 'erlenmeyer', '牛角管 + 锥形瓶', '常压蒸馏用锥形瓶接收'],
  ['adapter', 'rbf', '牛角管 + 圆底烧瓶', '减压蒸馏用圆底烧瓶接收'],
  ['rbf', 'bulb-cond', '圆底烧瓶 + 球形冷凝管', '回流装置，先通水后加热'],
  ['rbf', 'coil-cond', '圆底烧瓶 + 蛇形冷凝管', '低沸点溶剂用蛇形冷凝管'],
  ['two-neck', 'thermometer', '双颈烧瓶插温度计', ''],
  ['three-neck', 'equal-funnel', '三颈烧瓶 + 恒压滴液漏斗', '中口搅拌，侧口加料与回流'],
  ['two-neck', 'equal-funnel', '双颈烧瓶 + 恒压滴液漏斗', ''],
  ['buechner', 'filter-flask', '布氏漏斗 + 吸滤瓶', '中间加橡皮垫圈'],
  ['pear-sep', 'beaker', '梨形分液漏斗 + 烧杯', '下口紧靠烧杯内壁'],
  ['funnel', 'beaker', '漏斗 + 烧杯', '一贴二低三靠'],
  ['funnel', 'filter-flask', '漏斗 + 吸滤瓶', ''],
  ['u-tube', 'dry-tube', 'U形管 + 球形干燥管', '串联干燥气体'],
  ['kipp', 'dry-tube', '启普发生器 + 干燥管', '随开随用，气体先干燥'],
  ['mortar', 'evap-dish', '研钵研磨后转入蒸发皿', ''],
  ['dropper', 'test-tube', '胶头滴管向试管滴液', '滴管不能伸入试管内'],
  ['drop-bottle', 'test-tube', '滴瓶滴加试剂', '滴管专用，不可交叉使用'],
  ['thermometer', 'beaker', '温度计测水温', '水银球浸入液体不碰壁'],
  ['vol-flask', 'beaker', '容量瓶定容', '加水至刻度线，凹液面最低处相切'],
  ['cylinder', 'beaker', '量筒量取后倒入烧杯', '读数视线与凹液面最低处平齐'],
  ['acid-burette', 'erlenmeyer', '酸式滴定管滴定锥形瓶', '尖嘴伸入瓶口下方'],
  ['base-burette', 'erlenmeyer', '碱式滴定管滴定锥形瓶', ''],
  ['pipette', 'vol-flask', '移液管移取后转入容量瓶', ''],
  ['air-cond', 'dist-flask', '空气冷凝管接蒸馏烧瓶', '高沸点物质用空气冷凝'],
  ['desiccator', 'crucible', '干燥器冷却坩埚', '热坩埚不能立刻盖严'],
  ['jacket-funnel', 'beaker', '保温漏斗过滤', '保温过滤防晶体析出'],
  ['wide-bottle', 'narrow-bottle', '广口瓶存固体，细口瓶存液体', ''],
  ['tube-rack', 'test-tube', '试管架放置试管', ''],
  ['crucible-tongs', 'crucible', '坩埚钳夹取坩埚', '夹取时夹住坩埚上沿'],
  ['watch-glass', 'evap-dish', '表面皿盖蒸发皿', ''],
  ['bulb-bubble', 'dry-tube', '多孔球泡 + 干燥管', '气体分散后更易干燥'],
  ['three-neck', 'thermometer', '三颈烧瓶插温度计', ''],
  ['side-arm-tube', 'dry-tube', '具支试管 + 干燥管', '支管接干燥管导出气体'],
  ['two-neck', 'bulb-cond', '双颈烧瓶 + 球形冷凝管', '回流冷凝'],
];
const RULE_MAP = {};
RULES.forEach((r) => {
  RULE_MAP[[r[0], r[1]].sort().join('|')] = r;
});

const BLOCKS = [
  ['alcohol-lamp', 'beaker', '烧杯不能直接架在酒精灯上，中间必须垫石棉网。'],
  ['alcohol-lamp', 'erlenmeyer', '锥形瓶直接被火焰烧会局部受热炸裂，需垫石棉网。'],
  ['alcohol-lamp', 'evap-dish', '蒸发皿要架在泥三角或三脚架上，不能压在灯焰上。'],
  ['iron-stand', 'tripod', '铁架台和三脚架都是支撑主体，重复了。'],
  ['tube-clamp', 'iron-stand', '试管夹是手持工具，不往铁架台上装。'],
  ['cylinder', 'beaker', '量筒只能量体积，不能当容器用，也不能加热。'],
  ['crucible-tongs', 'test-tube', '坩埚钳夹坩埚用的，夹试管容易夹碎。'],
  ['mortar', 'beaker', '研钵是研磨工具，不参与组装装置。'],
  ['vol-flask', 'rbf', '容量瓶只用于定容，不拿来当反应器。'],
  ['thermometer', 'iron-stand', '温度计靠橡皮塞或蒸馏头固定，不用铁架台硬夹。'],
  ['tube-rack', 'beaker', '试管架只放试管，装不了别的容器。'],
];
const BLOCK_MAP = {};
BLOCKS.forEach((b) => { BLOCK_MAP[[b[0], b[1]].sort().join('|')] = b[2]; });

const REAGENTS = [
  { id: 'hcl', name: '盐酸', f: 'HCl', cat: '酸', c: 0xdfeaf5 },
  { id: 'h2so4d', name: '稀硫酸', f: 'H₂SO₄', cat: '酸', c: 0xe6f3fb },
  { id: 'h2so4c', name: '浓硫酸', f: 'H₂SO₄', cat: '酸', c: 0xf3e6c4 },
  { id: 'hno3', name: '硝酸', f: 'HNO₃', cat: '酸', c: 0xf7ecc6 },
  { id: 'hac', name: '醋酸', f: 'CH₃COOH', cat: '酸', c: 0xf6f2e6 },
  { id: 'naoh', name: '氢氧化钠溶液', f: 'NaOH', cat: '碱', c: 0xe4ebf4 },
  { id: 'caoh2', name: '石灰水', f: 'Ca(OH)₂', cat: '碱', c: 0xeef4ee },
  { id: 'nh3h2o', name: '氨水', f: 'NH₃·H₂O', cat: '碱', c: 0xeaf6ec },
  { id: 'nacl', name: '氯化钠', f: 'NaCl', cat: '盐', c: 0xf6f8fa },
  { id: 'cuso4', name: '硫酸铜溶液', f: 'CuSO₄', cat: '盐', c: 0x2fa8e0 },
  { id: 'na2co3', name: '碳酸钠溶液', f: 'Na₂CO₃', cat: '盐', c: 0xeaf0f6 },
  { id: 'caco3', name: '大理石', f: 'CaCO₃', cat: '盐', c: 0xdedbd8 },
  { id: 'fecl3', name: '氯化铁溶液', f: 'FeCl₃', cat: '盐', c: 0xa8560f },
  { id: 'kmno4', name: '高锰酸钾', f: 'KMnO₄', cat: '盐', c: 0x7b1fa2 },
  { id: 'ki', name: '碘化钾溶液', f: 'KI', cat: '盐', c: 0xeef3f7 },
  { id: 'agno3', name: '硝酸银溶液', f: 'AgNO₃', cat: '盐', c: 0xf1f2f3 },
  { id: 'litmus', name: '紫色石蕊试液', f: '指示剂', cat: '指示剂', c: 0x9c4dcc },
  { id: 'phenol', name: '无色酚酞试液', f: '指示剂', cat: '指示剂', c: 0xf7c6e0 },
  { id: 'zn', name: '锌粒', f: 'Zn', cat: '单质/氧化物', c: 0x9199a4 },
  { id: 'fe', name: '铁粉', f: 'Fe', cat: '单质/氧化物', c: 0x6b7280 },
  { id: 'mg', name: '镁条', f: 'Mg', cat: '单质/氧化物', c: 0xcfcfd6 },
  { id: 'cu', name: '铜片', f: 'Cu', cat: '单质/氧化物', c: 0xbc6b36 },
  { id: 's', name: '硫粉', f: 'S', cat: '单质/氧化物', c: 0xe0c020 },
  { id: 'c', name: '木炭', f: 'C', cat: '单质/氧化物', c: 0x39393f },
  { id: 'cuo', name: '氧化铜', f: 'CuO', cat: '单质/氧化物', c: 0x22262c },
  { id: 'mno2', name: '二氧化锰', f: 'MnO₂', cat: '单质/氧化物', c: 0x2f3a45 },
  { id: 'etoh', name: '乙醇', f: 'C₂H₅OH', cat: '有机', c: 0xf2f6f9 },
  { id: 'h2o2', name: '双氧水', f: 'H₂O₂', cat: '其他', c: 0xd6f0f4 },
  { id: 'h2o', name: '蒸馏水', f: 'H₂O', cat: '其他', c: 0xd8e8f6 },
  { id: 'zeolite', name: '沸石', f: '防暴沸', cat: '其他', c: 0xcfcac6 },
];
const RG_MAP = Object.fromEntries(REAGENTS.map((r) => [r.id, r]));

const REACTIONS = [
  ['hcl', 'caco3', '产生大量气泡，大理石逐渐溶解 —— CO₂ 生成'],
  ['hcl', 'zn', '锌粒表面持续冒气泡 —— H₂ 生成'],
  ['hcl', 'naoh', '无明显外观变化，但明显放热 —— 中和反应'],
  ['hcl', 'caoh2', '放热，溶液略显浑浊后澄清'],
  ['h2so4d', 'zn', '气泡较缓和 —— 制 H₂'],
  ['litmus', 'hcl', '紫色石蕊变红 —— 溶液显酸性'],
  ['litmus', 'h2so4d', '紫色石蕊变红'],
  ['litmus', 'hac', '紫色石蕊变红'],
  ['litmus', 'naoh', '紫色石蕊变蓝 —— 溶液显碱性'],
  ['phenol', 'naoh', '无色酚酞变红 —— 溶液显碱性'],
  ['phenol', 'caoh2', '无色酚酞变红'],
  ['cuso4', 'naoh', '出现蓝色絮状沉淀 —— Cu(OH)₂'],
  ['cuso4', 'fe', '铁粉表面析出红色铜 —— 置换反应'],
  ['agno3', 'nacl', '立即出现白色沉淀 —— AgCl'],
  ['kmno4', 'h2o2', '迅速放出气体，紫色渐褪 —— O₂'],
  ['mno2', 'h2o2', '剧烈冒泡，瓶壁发热 —— 催化分解出 O₂'],
  ['na2co3', 'hcl', '剧烈起泡 —— CO₂ 生成'],
];
const REACTION_MAP = {};
REACTIONS.forEach((r) => { REACTION_MAP[[r[0], r[1]].sort().join('|')] = r[2]; });

export {
  INSTS, INST_MAP, CAT_LABEL, VESSEL_IDS, FLAME_IDS, REAL_SIZE, STICKER_IDS, STICKER_CFG, MODEL_URL,
  RULES, RULE_MAP, BLOCKS, BLOCK_MAP, REAGENTS, RG_MAP, REACTIONS, REACTION_MAP,
};