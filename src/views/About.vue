<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import VirtualScroll from '@/components/VirtualScroll/index.vue'

const { t, tm, rt } = useI18n()

// 技术栈内容放在语言包里，按"框架层 / 三维层 / 工程化"分组，切语言整页跟着换
const stack = computed(() =>
  tm('about.stack').map((group) => ({
    title: rt(group.title),
    items: group.items.map((item) => ({ name: rt(item.name), desc: rt(item.desc) })),
  })),
)
</script>

<template>
  <VirtualScroll class="page-container about">
    <div class="about-inner">
      <header class="about-hero">
        <h2 class="hero-title">{{ t('about.heroTitle') }}</h2>
        <p class="hero-sub">{{ t('about.heroSub') }}</p>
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

