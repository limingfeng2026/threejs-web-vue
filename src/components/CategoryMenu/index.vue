<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useResponsive } from '@/composables/useResponsive'
import { useSidebar } from '@/composables/useSidebar'
import { getProjectCategory, projectCategories, projectList } from '@/config/projects'
import { activeCategory, requestCategoryScroll } from '@/composables/useProjectView'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { isMobile } = useResponsive()
const { isCollapse } = useSidebar()

// 分类名走 i18n，切语言时跟着重算；数量顺手标出来
const cats = computed(() =>
  projectCategories.map((c) => ({
    id: c.id,
    icon: c.icon,
    title: t(`categories.${c.id}.title`),
    en: t(`categories.${c.id}.en`),
    count: projectList.filter((p) => getProjectCategory(p) === c.id).length,
  })),
)

const onPick = (id) => {
  activeCategory.value = id
  // 不在列表页时先回去，等页面挂载后再滚（列表页自己会消费这次请求）
  if (route.path !== '/') router.push('/')
  requestCategoryScroll(id)
}
</script>

<template>
  <!-- 移动端不占位置：分类入口收进项目列表页顶部 -->
  <aside v-if="!isMobile" class="cat-menu" :class="{ collapsed: isCollapse }">
    <nav class="cat-list">
      <el-tooltip
        v-for="c in cats"
        :key="c.id"
        :content="c.title"
        placement="right"
        :disabled="!isCollapse"
      >
        <button
          type="button"
          class="cat-item"
          :class="{ active: activeCategory === c.id }"
          @click="onPick(c.id)"
        >
          <el-icon class="cat-icon" :size="16">
            <component :is="c.icon" />
          </el-icon>
          <span v-if="!isCollapse" class="cat-item-main">
            <span class="cat-name">{{ c.title }}</span>
            <span class="cat-en">{{ c.en }}</span>
          </span>
          <span v-if="!isCollapse" class="cat-count">{{ c.count }}</span>
        </button>
      </el-tooltip>
    </nav>

    <p v-if="!isCollapse" class="cat-tip">{{ t('categoryMenu.tip', { count: projectList.length }) }}</p>
  </aside>
</template>

<style lang="scss" scoped>
.cat-menu {
  width: 220px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--bg-sidebar);
  border-right: 1px solid var(--border-color);
  transition: width 0.25s ease;

  // 折叠成图标条：只留图标，名字走 tooltip
  &.collapsed {
    width: 64px;

    .cat-list {
      padding: 12px 6px 8px;
    }

    .cat-item {
      justify-content: center;
      padding: 10px 0;
    }
  }
}

.cat-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 8px 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;

  // 这里内容量本来就小，原生滚动条留着也行，但既然全站统一虚拟滚动，就把条藏掉
  scrollbar-width: none;
  &::-webkit-scrollbar {
    width: 0;
  }
}

.cat-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 9px 10px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--text-regular);
  text-align: left;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease;

  &:hover {
    background: rgba(47, 184, 255, 0.12);
    color: var(--text-primary);
  }

  &.active {
    background: rgba(47, 184, 255, 0.16);
    color: var(--text-accent);

    .cat-en,
    .cat-count {
      color: var(--text-accent);
    }
  }
}

.cat-item-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

// 图标：分类色跟选中态一起变
.cat-icon {
  flex: 0 0 auto;
  color: var(--text-secondary);
  transition: color 0.16s ease;
}

.cat-item:hover .cat-icon,
.cat-item.active .cat-icon {
  color: var(--text-accent);
}

.cat-name {
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cat-en {
  font-size: 11px;
  color: var(--text-secondary);
  letter-spacing: 0.2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cat-count {
  flex: 0 0 auto;
  min-width: 18px;
  height: 18px;
  line-height: 18px;
  text-align: center;
  border-radius: 9px;
  background: rgba(120, 145, 175, 0.16);
  color: var(--text-secondary);
  font-size: 11px;
}

.cat-tip {
  padding: 10px 16px 14px;
  font-size: 11px;
  color: var(--text-secondary);
  border-top: 1px solid var(--border-color);
}
</style>



