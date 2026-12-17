/**
 * 化学实验仪器清单：按参考图顺序排列
 * mat: 材质键，对应 builders.js 里的材质表
 * note: 材质说明（用于标签卡片展示）
 */
export const LAB_APPARATUS = [
  { id: 'alcohol-lamp', type: 'lamp', zh: '酒精灯', en: 'Alcohol Lamp', mat: 'glass', note: '硬质玻璃灯体，棉线灯芯，陶瓷灯座' },
  { id: 'blast-lamp', type: 'blowtorch', zh: '酒精喷灯', en: 'Blow Torch', mat: 'brass', note: '铜制灯体，金属喷嘴与空气调节管' },
  { id: 'test-tube', type: 'tube', zh: '试管', en: 'Test Tube', mat: 'glass', note: '硬质玻璃，可直接加热，耐骤冷骤热差' },
  { id: 'side-arm-tube', type: 'sideTube', zh: '具支试管', en: 'Side-arm Test Tube', mat: 'glass', note: '硬质玻璃，侧壁带导气管' },
  { id: 'beaker', type: 'beaker', zh: '烧杯', en: 'Beaker', mat: 'glass', note: '硬质玻璃，带倾倒嘴，不能直接强火加热' },
  { id: 'erlenmeyer', type: 'erlenmeyer', zh: '锥形瓶', en: 'Erlenmeyer Flask', mat: 'glass', note: '硬质玻璃，窄口锥底，利于振荡防溅' },
  { id: 'filter-flask', type: 'filterFlask', zh: '吸滤瓶', en: 'Suction Flask', mat: 'glass', note: '厚壁玻璃，能耐负压，侧壁抽气嘴' },
  { id: 'rbf', type: 'rbf', zh: '圆底烧瓶', en: 'Round-bottom Flask', mat: 'glass', note: '硬质玻璃，圆底受热均匀' },
  { id: 'fbf', type: 'fbf', zh: '平底烧瓶', en: 'Flat-bottom Flask', mat: 'glass', note: '硬质玻璃，平底可直立放置' },
  { id: 'dist-flask', type: 'distFlask', zh: '蒸馏烧瓶', en: 'Distillation Flask', mat: 'glass', note: '硬质玻璃，颈侧带蒸馏支管' },

  { id: 'two-neck', type: 'twoNeck', zh: '双颈烧瓶', en: 'Two-neck Flask', mat: 'glass', note: '硬质玻璃，双颈可分别加料与接气' },
  { id: 'three-neck', type: 'threeNeck', zh: '三颈烧瓶', en: 'Three-neck Flask', mat: 'glass', note: '硬质玻璃，三颈对称布置' },
  { id: 'evap-dish', type: 'evapDish', zh: '蒸发皿', en: 'Evaporating Dish', mat: 'porcelain', note: '瓷质，耐高温，不耐骤冷' },
  { id: 'watch-glass', type: 'watchGlass', zh: '表面皿', en: 'Watch Glass', mat: 'glass', note: '薄玻璃浅弧皿，作盖或观察液滴' },
  { id: 'crucible', type: 'crucible', zh: '坩埚', en: 'Crucible', mat: 'porcelain', note: '瓷质，置于泥三角上强热灼烧' },
  { id: 'mortar', type: 'mortar', zh: '研钵', en: 'Mortar & Pestle', mat: 'porcelain', note: '瓷质（也有玛瑙/玻璃），研磨固体' },
  { id: 'cylinder', type: 'cylinder', zh: '量筒', en: 'Graduated Cylinder', mat: 'glass', note: '硬质玻璃，带底座与刻度线' },
  { id: 'vol-flask', type: 'volFlask', zh: '容量瓶', en: 'Volumetric Flask', mat: 'glass', note: '硬质玻璃，梨形瓶身长颈刻度线' },
  { id: 'wide-bottle', type: 'wideBottle', zh: '广口瓶', en: 'Wide-mouth Bottle', mat: 'glass', note: '玻璃磨口塞，存放固体试剂' },
  { id: 'narrow-bottle', type: 'narrowBottle', zh: '细口瓶', en: 'Narrow-mouth Bottle', mat: 'glass', note: '玻璃磨口塞，存放液体试剂' },

  { id: 'dropper', type: 'dropper', zh: '胶头滴管', en: 'Rubber Dropper', mat: 'glass', note: '玻璃细管配橡胶胶头' },
  { id: 'drop-bottle', type: 'dropBottle', zh: '滴瓶', en: 'Dropping Bottle', mat: 'glass', note: '玻璃瓶配滴管胶塞与橡胶头' },
  { id: 'thermometer', type: 'thermometer', zh: '温度计', en: 'Thermometer', mat: 'glass', note: '玻璃管，内装酒精或水银液柱' },
  { id: 'dry-tube', type: 'dryTube', zh: '球形干燥管', en: 'Bulb Drying Tube', mat: 'glass', note: '硬质玻璃，中段球形干燥剂仓' },
  { id: 'u-tube', type: 'uTube', zh: 'U形管', en: 'U-tube', mat: 'glass', note: '硬质玻璃弯管，可装干燥剂或液位' },
  { id: 'bulb-bubble', type: 'bulbBubble', zh: '多孔球泡', en: 'Multi-hole Bulb', mat: 'glass', note: '玻璃球泡，侧壁多孔通气' },
  { id: 'pipette', type: 'pipette', zh: '移液管', en: 'Transfer Pipette', mat: 'glass', note: '硬质玻璃，中段膨大的定容移液管' },
  { id: 'acid-burette', type: 'acidBurette', zh: '酸式滴定管', en: 'Acid Burette', mat: 'glass', note: '玻璃管配玻璃活塞，装酸性/氧化性液' },
  { id: 'base-burette', type: 'baseBurette', zh: '碱式滴定管', en: 'Base Burette', mat: 'glass', note: '玻璃管接橡胶管与玻璃珠，装碱性液' },
  { id: 'kipp', type: 'kipp', zh: '启普发生器', en: "Kipp's Apparatus", mat: 'glass', note: '硬质玻璃，三层球结构，随开随用随关随停' },

  { id: 'desiccator', type: 'desiccator', zh: '干燥器', en: 'Desiccator', mat: 'glass', note: '玻璃盖缸内置瓷板，下置干燥剂' },
  { id: 'funnel', type: 'funnel', zh: '漏斗', en: 'Funnel', mat: 'glass', note: '硬质玻璃，锥斗短颈' },
  { id: 'long-funnel', type: 'longFunnel', zh: '长颈漏斗', en: 'Long-neck Funnel', mat: 'glass', note: '硬质玻璃，长颈插入液面下液封' },
  { id: 'pear-sep', type: 'pearSep', zh: '梨形分液漏斗', en: 'Pear Sep Funnel', mat: 'glass', note: '梨形玻璃斗，配磨口塞与活塞' },
  { id: 'ball-sep', type: 'ballSep', zh: '球形分液漏斗', en: 'Ball Sep Funnel', mat: 'glass', note: '球形玻璃斗，加料或萃取分液' },
  { id: 'equal-funnel', type: 'equalFunnel', zh: '恒压滴液漏斗', en: 'Pressure Equalizing Funnel', mat: 'glass', note: '筒形斗身带回压平衡侧管与活塞' },
  { id: 'buechner', type: 'buechner', zh: '布氏漏斗', en: 'Büchner Funnel', mat: 'porcelain', note: '瓷质（或塑料），平底多孔抽滤' },
  { id: 'jacket-funnel', type: 'jacketFunnel', zh: '保温漏斗', en: 'Jacket Funnel', mat: 'glass', note: '双层夹套玻璃斗，保温过滤晶体' },
  { id: 'air-cond', type: 'airCond', zh: '空气冷凝管', en: 'Air Condenser', mat: 'glass', note: '单支粗玻璃管，靠空气冷凝高沸点蒸汽' },
  { id: 'straight-cond', type: 'straightCond', zh: '直形冷凝管', en: 'Straight Condenser', mat: 'glass', note: '内外双层玻璃管，下口进水上口出水' },

  { id: 'bulb-cond', type: 'bulbCond', zh: '球形冷凝管', en: 'Bulb Condenser', mat: 'glass', note: '内管连串球泡，增大冷凝面积' },
  { id: 'coil-cond', type: 'coilCond', zh: '蛇形冷凝管', en: 'Coil Condenser', mat: 'glass', note: '内管蛇形盘旋，冷凝低沸点蒸汽' },
  { id: 'adapter', type: 'adapter', zh: '牛角管（尾接管）', en: 'Receiver Adapter', mat: 'glass', note: '弯曲玻璃接液管，连接冷凝管与接收瓶' },
  { id: 'tube-clamp', type: 'tubeClamp', zh: '试管夹', en: 'Test Tube Clamp', mat: 'wood', note: '木/竹质夹持夹，夹在距管口 1/3 处' },
  { id: 'tube-rack', type: 'tubeRack', zh: '试管架', en: 'Test Tube Rack', mat: 'wood', note: '木/塑料架，双列插孔与立柱' },
  { id: 'iron-stand', type: 'ironStand', zh: '铁架台', en: 'Iron Stand', mat: 'iron', note: '铁制底座与竖杆，配铁夹铁环固定装置' },
  { id: 'hard-tube', type: 'hardTube', zh: '硬质玻璃管', en: 'Hard Glass Tube', mat: 'glass', note: '直形厚壁玻璃管，气体反应加热用' },
  { id: 'clay-triangle', type: 'clayTriangle', zh: '泥三角', en: 'Clay Triangle', mat: 'clay', note: '铁丝缠绕陶土管，承托坩埚加热' },
  { id: 'tripod', type: 'tripod', zh: '三脚架', en: 'Tripod', mat: 'iron', note: '铁制圆环与三腿，承托坩埚/蒸发皿' },
  { id: 'crucible-tongs', type: 'crucibleTongs', zh: '坩埚钳', en: 'Crucible Tongs', mat: 'iron', note: '钢制/铁制夹持钳，取放热坩埚' },
]

// 网格排布：每行 10 件，共 5 行
export const GRID = { cols: 10, rows: 5, gapX: 15, gapZ: 16 }
