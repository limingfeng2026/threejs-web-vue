/**
 * 区域平面配置
 *
 * 每项 = 一个区域，字段说明：
 *  - id          唯一标识
 *  - title       点击后在左侧卡片显示的标题
 *  - points      构成平面的三维点 [[x, y, z], ...]，按顺序连接，至少 3 个，
 *                最后一个点不用重复首点（内部自动闭合）
 *  - text        canvas 文字，数组形式第一行大、第二行小；传 '' 表示不写字
 *  - style       直接透传给 RegionPlane 的 shader 配置，字段全部可选：
 *                edgeColor     渐变（边缘）颜色
 *                borderColor   边框线颜色
 *                textColor     文字颜色
 *                fadeWidth     边缘 → 中心的衰减距离（米）
 *                borderWidth   边框线宽（米）
 *                textSize      文字缩放，>1 变大
 *                fillAlpha     内部基础底色透明度
 *                edgeAlpha     边缘叠加透明度
 *                textAlpha     文字透明度
 *                rippleWidth   扫光波带宽度
 *                rippleDuration 扫光一圈时长（毫秒），越大越慢
 *  - assets      点击后卡片里的资产列表 [{ code, name, status, user }]
 *
 * 加一个区域就在这里追加一项，页面会自动生成对应的平面和点击逻辑。
 */
export const REGION_CONFIG = [
  {
    id: 'region-a',
    title: '1902 实验室',
    points: [
      [-3.955,3.6,-21.6],
      [11.272,3.6,-21.543],
      [11.282,3.6,-9.831],
      [-3.983,3.6,-9.756]
    ],
    text: ['1902', '实验室区域'],
    style: {
      // 冷青：全楼的主色，跟场景冷蓝环境光同源，压场用
      edgeColor: '#5eb9d4',
      borderColor: '#c8e6ef',
      textColor: '#ffffff',
      fadeWidth: 2.0,
      borderWidth: 0.12,
      textSize: 1.5,
      fillAlpha: 0.06,
      edgeAlpha: 0.36,
      textAlpha: 1.0,
      rippleWidth: 0.06,
      rippleDuration: 2600
    },
    assets: [
      { code: 'IT-1902-01', name: '台式电脑', status: '使用中', user: '张世杰' },
      { code: 'IT-1902-02', name: '笔记本', status: '使用中', user: '李慕白' },
      { code: 'IT-1902-03', name: '办公椅', status: '空闲', user: '未分配' },
      { code: 'IT-1902-04', name: '办公桌', status: '使用中', user: '王沪生' },
      
      { code: 'IT-1902-01', name: '台式电脑', status: '使用中', user: '张世杰' },
      { code: 'IT-1902-02', name: '笔记本', status: '使用中', user: '李慕白' },
      { code: 'IT-1902-03', name: '办公椅', status: '空闲', user: '未分配' },
      { code: 'IT-1902-04', name: '办公桌', status: '使用中', user: '王沪生' },
      
      { code: 'IT-1902-01', name: '台式电脑', status: '使用中', user: '张世杰' },
      { code: 'IT-1902-02', name: '笔记本', status: '使用中', user: '李慕白' },
      { code: 'IT-1902-03', name: '办公椅', status: '空闲', user: '未分配' },
      { code: 'IT-1902-04', name: '办公桌', status: '使用中', user: '王沪生' },
      
      { code: 'IT-1902-01', name: '台式电脑', status: '使用中', user: '张世杰' },
      { code: 'IT-1902-02', name: '笔记本', status: '使用中', user: '李慕白' },
      { code: 'IT-1902-03', name: '办公椅', status: '空闲', user: '未分配' },
      { code: 'IT-1902-04', name: '办公桌', status: '使用中', user: '王沪生' }
    ]
  },
  {
    id: 'region-1901',
    title: '1901 办公室',
    // L 形区域，10 个点依次连线
    points: [
      [-4.256, 3.6, -9.757],
      [-4.262, 3.6, -21.572],
      [-24.01, 3.6, -21.559],
      [-24.016, 3.6, -18.718],
      [-24.028, 3.6, -18.581],
      [-25.628, 3.6, -18.586],
      [-25.63, 3.6, -16.113],
      [-25.623, 3.6, -9.762],
      [-16.498, 3.6, -9.774],
      [-10.925, 3.6, -9.772]
    ],
    text: ['1901', '办公室区域'],
    style: {
      // 琥珀：暖色里最沉的一档，跟 1908 的香槟金对角呼应，但明度更低
      edgeColor: '#d7a370',
      borderColor: '#efdbc8',
      textColor: '#ffffff',
      fadeWidth: 2.0,
      borderWidth: 0.12,
      textSize: 1.5,
      fillAlpha: 0.06,
      edgeAlpha: 0.36,
      textAlpha: 1.0,
      rippleWidth: 0.06,
      rippleDuration: 2800
    },
    assets: [
      { code: 'IT-1901-01', name: '台式电脑', status: '使用中', user: '陈默' },
      { code: 'IT-1901-02', name: '笔记本', status: '使用中', user: '陈默' },
      { code: 'IT-1901-03', name: '办公椅', status: '使用中', user: '林一舟' },
      { code: 'IT-1901-04', name: '办公桌', status: '空闲', user: '未分配' },
      { code: 'IT-1901-05', name: '笔记本', status: '空闲', user: '未分配' }
    ]
  },
  {
    id: 'region-1905',
    title: '1905 办公室',
    points: [
      [-14.64,3.6,9.262],
      [-14.63, 3.6, 0.127],
      [-25.627, 3.6, 0.124],
      [-25.623, 3.6, 9.252]
    ],
    text: ['1905', '办公室区域'],
    style: {
      // 靛蓝：比 1902 的冷青深一度、偏紫，两块蓝色不撞
      edgeColor: '#7b90d5',
      borderColor: '#c8d1ef',
      textColor: '#ffffff',
      fadeWidth: 2.0,
      borderWidth: 0.12,
      textSize: 1.5,
      fillAlpha: 0.06,
      edgeAlpha: 0.36,
      textAlpha: 1.0,
      rippleWidth: 0.06,
      rippleDuration: 2700
    },
    assets: [
      { code: 'IT-1905-01', name: '台式电脑', status: '使用中', user: '苏若晴' },
      { code: 'IT-1905-02', name: '办公椅', status: '使用中', user: '苏若晴' },
      { code: 'IT-1905-03', name: '笔记本', status: '空闲', user: '未分配' },
      { code: 'IT-1905-04', name: '办公桌', status: '空闲', user: '未分配' }
    ]
  },
  {
    id: 'region-1906',
    title: '1906 办公室',
    points: [
      [25.623, 3.6, 0.236],
      [25.624, 3.6, 9.26],
      [15.263, 3.6, 9.24],
      [15.25, 3.6, 0.234]
    ],
    text: ['1906', '办公室区域'],
    style: {
      // 青绿：整栋楼里唯一的绿，饱和度压低，只当冷色序列的终点
      edgeColor: '#45ba9f',
      borderColor: '#c8efe6',
      textColor: '#ffffff',
      fadeWidth: 2.0,
      borderWidth: 0.12,
      textSize: 1.5,
      fillAlpha: 0.06,
      edgeAlpha: 0.36,
      textAlpha: 1.0,
      rippleWidth: 0.06,
      rippleDuration: 2600
    },
    assets: [
      { code: 'IT-1906-01', name: '台式电脑', status: '使用中', user: '何知远' },
      { code: 'IT-1906-02', name: '笔记本', status: '使用中', user: '何知远' },
      { code: 'IT-1906-03', name: '办公桌', status: '使用中', user: '何知远' },
      { code: 'IT-1906-04', name: '办公椅', status: '空闲', user: '未分配' }
    ]
  },
  {
    id: 'region-1907',
    title: '1907 办公室',
    points: [
      [-0.506, 3.6, 9.513],
      [-0.508, 3.6, 10.258],
      [0.346, 3.6, 10.285],
      [0.349, 3.6, 21.558],
      [-11.102, 3.6, 21.591],
      [-22.912, 3.6, 21.578],
      [-22.93, 3.6, 11.501],
      [-25.61, 3.6, 11.492],
      [-25.625, 3.6, 9.515],
      [-12.304, 3.6, 9.503]
    ],
    text: ['1907', '办公室区域'],
    style: {
      // 品红：冷色序列走到紫的尽头，饱和度比原来的玫红低一档，不再抢眼
      edgeColor: '#cf77b2',
      borderColor: '#efc8e2',
      textColor: '#ffffff',
      fadeWidth: 2.0,
      borderWidth: 0.12,
      textSize: 1.5,
      fillAlpha: 0.06,
      edgeAlpha: 0.36,
      textAlpha: 1.0,
      rippleWidth: 0.06,
      rippleDuration: 2750
    },
    assets: [
      { code: 'IT-1907-01', name: '台式电脑', status: '使用中', user: '顾青禾' },
      { code: 'IT-1907-02', name: '笔记本', status: '使用中', user: '顾青禾' },
      { code: 'IT-1907-03', name: '办公椅', status: '使用中', user: '顾青禾' },
      { code: 'IT-1907-04', name: '办公桌', status: '空闲', user: '未分配' }
    ]
  },
  {
    id: 'region-1908',
    title: '1908 办公室',
    points: [
      [0.526, 3.6, 9.507],
      [25.607, 3.6, 9.513],
      [25.593, 3.6, 21.6],
      [0.522, 3.6, 21.585]
    ],
    text: ['1908', '办公室区域'],
    style: {
      // 香槟金：第二个暖色，跟 1901 的琥珀隔楼对角，明度略高、更偏金
      edgeColor: '#d0b76c',
      borderColor: '#efe5c8',
      textColor: '#ffffff',
      fadeWidth: 2.0,
      borderWidth: 0.12,
      textSize: 1.5,
      fillAlpha: 0.06,
      edgeAlpha: 0.36,
      textAlpha: 1.0,
      rippleWidth: 0.06,
      rippleDuration: 2700
    },
    assets: [
      { code: 'IT-1908-01', name: '台式电脑', status: '使用中', user: '唐时雨' },
      { code: 'IT-1908-02', name: '笔记本', status: '使用中', user: '唐时雨' },
      { code: 'IT-1908-03', name: '办公桌', status: '空闲', user: '未分配' },
      { code: 'IT-1908-04', name: '办公椅', status: '空闲', user: '未分配' }
    ]
  }
]

export default REGION_CONFIG