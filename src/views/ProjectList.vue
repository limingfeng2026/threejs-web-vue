<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useResponsive } from '@/composables/useResponsive'
import { getProjectCategory, projectCategories, projectList } from '@/config/projects'
import { activeCategory, keyword, scrollRequest, takeCategoryScroll } from '@/composables/useProjectView'
import VirtualScroll from '@/components/VirtualScroll/index.vue'

const router = useRouter()
const { isMobile } = useResponsive()
const { t } = useI18n()

// 卡片文案统一从 i18n 取，搜索也搜译文，切语言后结果跟着变
const projectText = (p) => ({
  title: t(`projects.${p.key}.title`),
  description: t(`projects.${p.key}.desc`),
  tags: (p.tags || []).map((tag) => t(`tags.${tag}`)),
})

const vsRef = ref(null)
let bodyEl = null
let lockSpyUntil = 0
const sectionEls = new Map()

const gutter = computed(() => (isMobile.value ? 12 : 16))

const setSection = (id, el) => {
  if (el) sectionEls.set(id, el)
  else sectionEls.delete(id)
}

// 搜索：标题、描述、标签任意命中即可
const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return projectList
  return projectList.filter((p) => {
    const text = projectText(p)
    return [text.title, text.description, ...text.tags].join(' ').toLowerCase().includes(kw)
  })
})

// 按分类分组，空分类直接不渲染；分类文案同样走 i18n
const groups = computed(() =>
  projectCategories
    .map((c) => ({
      id: c.id,
      title: t(`categories.${c.id}.title`),
      en: t(`categories.${c.id}.en`),
      desc: t(`categories.${c.id}.desc`),
      items: filtered.value.filter((p) => getProjectCategory(p) === c.id),
    }))
    .filter((g) => g.items.length),
)

const sectionTop = (id) => {
  const el = sectionEls.get(id)
  if (!el || !bodyEl) return null
  return el.getBoundingClientRect().top - bodyEl.getBoundingClientRect().top + bodyEl.scrollTop
}

const scrollToCat = (id, smooth = true) => {
  const top = sectionTop(id)
  if (top == null) return
  // 平滑滚动期间滚动事件会连续触发，这段时间不让滚动监听改高亮，
  // 否则点了"交互与动画"却因为快到页底被判定成"着色器与后期"
  lockSpyUntil = Date.now() + (smooth ? 1200 : 0)
  bodyEl.scrollTo({ top: Math.max(0, top - 12), behavior: smooth ? 'smooth' : 'auto' })
  activeCategory.value = id
}

// 滚动监听：判断当前停在哪个分类，左侧菜单跟着高亮
const onScroll = () => {
  if (!bodyEl || Date.now() < lockSpyUntil) return
  // 以视口 40% 处为判定线：这一行落在哪个分类，就算在哪个分类
  const probe = bodyEl.scrollTop + bodyEl.clientHeight * 0.4
  let current = groups.value[0]?.id || ''
  for (const g of groups.value) {
    const top = sectionTop(g.id)
    if (top != null && top <= probe) current = g.id
  }
  // 已经滚到页底时不再按判定线改口：内容不够高，最后两节无法各自对齐到顶部，
  // 这时保留当前高亮（通常是刚点的那一节），菜单才不会"点 A 亮 B"
  const atBottom = bodyEl.scrollTop + bodyEl.clientHeight >= bodyEl.scrollHeight - 2
  if (atBottom && groups.value.some((g) => g.id === activeCategory.value)) {
    current = activeCategory.value
  }
  activeCategory.value = current
}

const attach = () => {
  bodyEl = vsRef.value?.getBody() || null
  if (bodyEl) bodyEl.addEventListener('scroll', onScroll, { passive: true })
  // 首次挂载时若带着菜单点击请求（从关于页跳回来），布局稳定后再滚
  const pending = takeCategoryScroll()
  if (pending) {
    setTimeout(() => {
      bodyEl = bodyEl || vsRef.value?.getBody()
      scrollToCat(pending, false)
    }, 80)
  } else {
    onScroll()
  }
}

onMounted(attach)

onBeforeUnmount(() => {
  if (bodyEl) bodyEl.removeEventListener('scroll', onScroll)
})

// 菜单点击（列表页内直接点）：立刻滚
watch(scrollRequest, () => {
  const id = takeCategoryScroll()
  if (!id) return
  nextTick(() => {
    bodyEl = bodyEl || vsRef.value?.getBody()
    scrollToCat(id)
  })
})

// 搜索条件变化后，当前分类可能已经空掉：清掉锁定，重算并把高亮归到第一个分类
watch(groups, () => {
  lockSpyUntil = 0
  activeCategory.value = groups.value[0]?.id || ''
  nextTick(onScroll)
})

const openProject = (item) => {
  window.open(router.resolve(item.path).href, '_blank', 'noopener')
}
</script>

<template>
  <div class="project-layout">
    <!-- 侧栏由 App 的 main-shell 统一渲染（右侧分类菜单），这里只负责内容区 -->
    <VirtualScroll ref="vsRef" class="sidebar-main">
      <div class="list-pad">
        <div class="list-header">
          <h2 class="list-title">{{ t('projectList.title') }}</h2>
          <p class="list-subtitle">
            {{ t('projectList.subtitle', { count: filtered.length }) }}
          </p>
        </div>

        <div v-if="!groups.length" class="empty-state">
          {{ t('projectList.empty', { kw: keyword }) }}
        </div>

        <section
          v-for="g in groups"
          :id="`cat-${g.id}`"
          :key="g.id"
          :ref="(el) => setSection(g.id, el)"
          class="cat-section"
        >
          <div class="cat-head">
            <h3 class="cat-title">{{ g.title }}</h3>
            <span class="cat-en">{{ g.en }}</span>
            <span class="cat-desc">{{ g.desc }}</span>
          </div>

          <el-row :gutter="gutter">
            <el-col
              v-for="item in g.items"
              :key="item.path"
              class="project-col"
              :xs="24"
              :sm="12"
              :md="8"
              :lg="8"
              :xl="6"
            >
              <el-card
                class="project-card"
                shadow="hover"
                :body-style="{ padding: '0' }"
                @click="openProject(item)"
              >
                <div class="card-thumb">
                  <img :src="item.thumbnail" :alt="projectText(item).title" loading="lazy" draggable="false" />
                </div>

                <div class="card-body">
                  <h3 class="card-title">{{ projectText(item).title }}</h3>
                  <p class="card-desc">{{ projectText(item).description }}</p>
                  <div class="card-tags">
                    <el-tag v-for="tag in projectText(item).tags" :key="tag" size="small" type="info">
                      {{ tag }}
                    </el-tag>
                    <span class="card-go">{{ t('projectList.enter') }}</span>
                  </div>
                </div>
              </el-card>
            </el-col>
          </el-row>
        </section>
      </div>
    </VirtualScroll>
  </div>
</template>

<style lang="scss" scoped>
.project-layout {
  flex: 1;
  min-height: 0;
  min-width: 0;
  display: flex;
  align-items: stretch;
}

.project-col {
  margin-bottom: 16px;
}

// ============ 内容区 ============
.sidebar-main {
  flex: 1;
  min-width: 0;
}

// padding 放在内容里，滚动条才能贴到容器最右侧
.list-pad {
  padding: 20px;
}

.list-header {
  margin-bottom: 8px;
}

.list-title {
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
}

.list-subtitle {
  margin-top: 6px;
  color: var(--text-secondary);
  font-size: 13px;

  b {
    color: var(--text-accent);
    font-weight: 600;
  }

  .hint {
    opacity: 0.75;
  }
}

.empty-state {
  margin: 40px 0 20px;
  padding: 28px 16px;
  text-align: center;
  font-size: 13px;
  color: var(--text-secondary);
  border: 1px dashed var(--border-color);
  border-radius: $border-radius;
}

// ============ 分类分组 ============
.cat-section {
  // 顶部留白，滚到分类标题时不会被视口边缘切掉
  padding-top: 18px;
}

.cat-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin: 4px 0 14px;
  flex-wrap: wrap;

  .cat-title {
    font-size: 16px;
    font-weight: 700;
    color: var(--text-primary);
    position: relative;
    padding-left: 10px;

    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 50%;
      transform: translateY(-50%);
      width: 3px;
      height: 14px;
      border-radius: 2px;
      background: linear-gradient(180deg, #7fe6ff, #5b9dff);
    }
  }

  .cat-en {
    font-size: 12px;
    color: var(--text-secondary);
    letter-spacing: 0.3px;
  }

  // 说明跟在后面，用一条短竖线隔开，别再拉一条横线到最右边
  .cat-desc {
    font-size: 12px;
    color: var(--text-secondary);
    padding-left: 10px;
    border-left: 1px solid var(--border-color);
  }
}

// ============ 项目卡片：高度固定，缩略图 + 精简描述 ============
.project-card {
  // 160(图) + 152(文字区) = 312，所有卡片一样高，栅格不会参差
  height: 312px;
  overflow: hidden;
  cursor: pointer;
  border-radius: $border-radius;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
  -webkit-tap-highlight-color: transparent;

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      transform: translateY(-4px);
    }
  }

  :deep(.el-card__body) {
    height: 100%;
    display: flex;
    flex-direction: column;
  }

  .card-thumb {
    // 图片吃掉卡片里所有富余高度：底部不再留一条空带，图也更像"封面"
    flex: 1 1 auto;
    min-height: 150px;
    overflow: hidden;
    background: #0d1520;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: center;
      display: block;
      transition: transform 0.35s ease;
    }
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover .card-thumb img {
      transform: scale(1.04);
    }
  }

  .card-body {
    // 正文按内容高度走，剩下的空间全给上面那张封面图
    flex: 0 0 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    padding: 12px 14px 12px;
  }

  .card-title {
    font-size: 16px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--text-primary);
    margin-bottom: 6px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .card-desc {
    font-size: 13px;
    line-height: 1.55;
    color: var(--text-regular);
    // 描述固定两行，长短不影响卡片高度
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .card-tags {
    margin-top: 8px;
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    gap: 6px;
    overflow: hidden;

    :deep(.el-tag) {
      font-size: 11px;
      flex: 0 0 auto;
    }
  }

  .card-go {
    margin-left: auto;
    font-size: 12px;
    color: var(--text-accent);
    opacity: 0;
    transition: opacity 0.2s ease;
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover .card-go {
      opacity: 1;
    }
  }
}

// 移动端多分一段：卡片顶部封面图最小高度会直接影响卡片高度
@media (max-width: 768px) {
  .list-pad {
    padding: 14px 12px calc(20px + env(safe-area-inset-bottom));
  }

  .list-header {
    margin-bottom: 4px;
  }

  .list-title {
    font-size: 19px;
  }

  .list-subtitle {
    margin-top: 4px;
    font-size: 12.5px;
  }

  .cat-head {
    margin: 2px 0 10px;
    gap: 8px;

    .cat-desc {
      display: none;
    }
  }

  .cat-section {
    padding-top: 12px;
  }

  .project-col {
    margin-bottom: 12px;
  }

  .project-card {
    // 手机上卡片再矮一档，缩略图 130
    height: 268px;

    .card-thumb {
      flex-basis: 130px;
      min-height: 120px;
    }

    .card-body {
      padding: 10px 12px;
    }

    .card-title {
      font-size: 15px;
      margin-bottom: 4px;
    }

    .card-desc {
      font-size: 12.5px;
    }

    .card-go {
      display: none;
    }
  }
}

@media (max-width: 400px) {
  .list-pad {
    padding: 10px 10px calc(18px + env(safe-area-inset-bottom));
  }

  .list-title {
    font-size: 17px;
  }

  .project-card {
    height: 252px;

    .card-thumb {
      flex-basis: 120px;
      min-height: 110px;
    }
  }
}
</style>


