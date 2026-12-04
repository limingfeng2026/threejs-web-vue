<script setup>
import VirtualScroll from '@/components/VirtualScroll/index.vue'

// 技术栈按"框架层 / 三维层 / 工程化"分组：不只列名字，写清每个东西在这个项目里干什么
const stack = [
  {
    title: '框架与界面',
    items: [
      {
        name: 'Vue 3.5 · 组合式 API',
        desc: '全部页面使用 <script setup> 与 ref / computed / watch，逻辑按功能块拆 dispatch，不搞 Options API 混写。',
      },
      {
        name: 'Element Plus 2.14 + 图标库',
        desc: '卡片、菜单、抽屉、标签等基础组件；主题色、圆角、间距全部由 SCSS 变量与 CSS 变量接管，不直接改组件内部样式。',
      },
      {
        name: 'Vue Router 4 · hash 模式',
        desc: 'GitHub Pages 没有 SPA 回退规则，直接刷新 /city-map 会 404，所以统一走 #/ 哈希路由；场景页的路由 meta 带 scene 标记，用来整屏渲染、隐藏 header。',
      },
    ],
  },
  {
    title: '三维渲染',
    items: [
      {
        name: 'Three.js r187（原生 API）',
        desc: '几何体、PBR 材质、着色器、后期通道全部用 three 原生接口搭，没有套用任何二次封装库，版本锁在 0.187。',
      },
      {
        name: 'SceneView（项目内自封装）',
        desc: '统一 renderer、场景切换、后期管线、地板反射、文本图层与经纬度投影；七个场景共用同一个入口，页面里不允许自建 renderer 和渲染循环。',
      },
      {
        name: '后期处理链路',
        desc: 'EffectComposer 依次串 Render → GTAO → Bloom → SMAA → Vignette → Film → Bokeh → Outline → Output；GTAO 半径是世界单位，按场景尺度单独配。',
      },
      {
        name: 'GLSL 着色器与程序化资产',
        desc: '尾焰羽流、大气辉光与菲涅尔边缘、天穹、沥青路面、云朵精灵都写着色器；火箭编号、国旗、云贴图用 Canvas 现画，不依赖外部图片素材。',
      },
      {
        name: '模型与交互',
        desc: 'GLTF / GLB / OBJ 加载与 Draco 兼容、TWEEN 相机与数值补间、OrbitControls、射线拾取 + 描边高亮、CSS2D 文字标注。',
      },
    ],
  },
  {
    title: '工程化与性能',
    items: [
      {
        name: 'Vite 8',
        desc: '开发期按需编译、热更新；build:pages 用 --base=/threejs-web-vue/ 打子目录包，直接推到 GitHub Pages。',
      },
      {
        name: 'SCSS 分层',
        desc: '变量、主题（明/暗）、组件样式分文件组织，scoped 样式 + :deep 处理 Element Plus 内部节点，避免全局污染。',
      },
      {
        name: '性能取舍',
        desc: '像素比上限 2、阴影贴图按场景分档、GTAO 关掉即不占显存、远景用近裁面自适应换深度精度、精灵替代交叉面片降 drawcall。',
      },
      {
        name: 'Web Audio 实时合成',
        desc: '点火轰鸣、火焰咆哮全部用振荡器 + 噪声现合成，按观测距离衰减到静音，一个音频文件都不加载。',
      },
    ],
  },
]
</script>

<template>
  <VirtualScroll class="page-container about">
    <div class="about-inner">
      <header class="about-hero">
        <h2 class="hero-title">Three.js 场景集</h2>
        <p class="hero-sub">
          用 Vue 3 + Three.js 原生 API 搭的一组三维场景：仓储园区、汽车材质、水务地图、球面地球、
          城市点位、门禁孪生、运载火箭……场景还在持续增加。下面写的是这套东西真正用了什么、各自负责哪一段。
        </p>
      </header>

      <el-card
        v-for="group in stack"
        :key="group.title"
        shadow="never"
        class="about-card"
      >
        <template #header>
          <div class="card-title">{{ group.title }}</div>
        </template>

        <ul class="stack-list">
          <li v-for="item in group.items" :key="item.name" class="stack-item">
            <div class="stack-head">
              <el-icon color="#2fb8ff"><Check /></el-icon>
              <span class="stack-name">{{ item.name }}</span>
            </div>
            <p class="stack-desc">{{ item.desc }}</p>
          </li>
        </ul>
      </el-card>
    </div>
  </VirtualScroll>
</template>

<style lang="scss" scoped>
.about {
  // 高度锁在一屏，内部交给 VirtualScroll 滚（外层 app-main 是 overflow:hidden 的定高容器）
  flex: 1;
  min-width: 0;
  min-height: 0;
  height: 100%;

  .about-inner {
    max-width: 1080px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 16px;
  }

  .about-hero {
    padding: 4px 2px 0;
  }

  .hero-title {
    font-size: 22px;
    font-weight: 700;
    color: var(--text-primary);
  }

  .hero-sub {
    margin-top: 8px;
    font-size: 14px;
    line-height: 1.75;
    color: var(--text-secondary);
  }

  .about-card {
    border-radius: $border-radius;

    :deep(.el-card__header) {
      padding: 12px 18px;
    }

    :deep(.el-card__body) {
      padding: 6px 18px 16px;
    }
  }

  .card-title {
    font-size: 16px;
    font-weight: 600;
    color: var(--text-primary);
  }
}

.stack-list {
  // 浏览器默认的 ul 有外边距 + 缩进 + 圆点，这里按零基准重置
  list-style: none;
  margin: 0;
  padding: 0;
}

.stack-item {
  padding: 10px 0 4px;
  border-bottom: 1px dashed var(--border-color);

  &:last-child {
    border-bottom: none;
  }
}

.stack-head {
  display: flex;
  align-items: center;
  gap: 6px;

  .stack-name {
    font-size: 14px;
    font-weight: 600;
    color: var(--text-primary);
  }
}

.stack-desc {
  margin: 4px 0 8px 22px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-regular);
}

@media (max-width: 768px) {
  .about {
    .hero-title {
      font-size: 19px;
    }

    .hero-sub {
      font-size: 13px;
    }
  }

  .stack-desc {
    margin-left: 0;
    font-size: 12.5px;
  }
}
</style>

