<script setup>
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import zhTw from 'element-plus/es/locale/lang/zh-tw'
import en from 'element-plus/es/locale/lang/en'
import { LOCALES, setLocale } from '@/i18n'
import { syncDocumentTitle } from '@/router'
import { useTheme } from '@/composables/useTheme'
import { useSidebar } from '@/composables/useSidebar'
import { useResponsive } from '@/composables/useResponsive'
import { useNavDrawer } from '@/composables/useNavDrawer'
import { navMenus, placeholderMenus } from '@/config/menus'
import VirtualScroll from '@/components/VirtualScroll/index.vue'
import CategoryMenu from '@/components/CategoryMenu/index.vue'
import { keyword } from '@/composables/useProjectView'
// 品牌标记：three.js 官方白色标记，经 canvas 转成带 alpha 的 png，只当作遮罩用
import logoUrl from '@/assets/logo-three.png'

const route = useRoute()
const router = useRouter()
const { t, locale } = useI18n()
const { isDark, toggleTheme } = useTheme()
const { isCollapse, toggleSidebar } = useSidebar()
const { isMobile } = useResponsive()
const { navOpen, openNav, closeNav } = useNavDrawer()

// Element Plus 组件（分页、空态、抽屉等）的语言包跟着站内语言走
const EL_LOCALES = { 'zh-CN': zhCn, 'zh-TW': zhTw, 'en-US': en }
const elLocale = computed(() => EL_LOCALES[locale.value] || zhCn)
const currentLang = computed(() => LOCALES.find((l) => l.value === locale.value) || LOCALES[0])

// 切语言后页面标题要按新语言重算，路由跳转由守卫负责
watch(locale, () => syncDocumentTitle(route))
const onLangCommand = (value) => setLocale(value)

// 场景页（3D / 大屏）：隐藏顶部横向菜单与左侧栏，只在 header 留一个返回入口
const isScenePage = computed(() => route.meta.scene === true)

// 移动端：按钮打开导航抽屉；桌面端：按钮折叠侧边栏
const onHeaderMenuClick = () => {
  if (isMobile.value) openNav()
  else toggleSidebar()
}

const goHome = () => {
  router.push('/')
}

// 主题切换：把按钮中心当作"涟漪"圆心，交给 useTheme 做圆形扩散
const onToggleTheme = (e) => {
  const rect = e.currentTarget.getBoundingClientRect()
  toggleTheme({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 })
}
</script>

<template>
  <el-config-provider :locale="elLocale">
    <div class="app-wrapper">
      <!-- 场景页整屏交给 3D 场景：不渲染 header，避免顶部栏压掉一块画面 -->
      <el-header v-if="!isScenePage" class="app-header">
        <!-- 品牌在前，折叠/抽屉按钮在后 -->
        <div class="brand" @click="goHome">
          <span class="logo-mark" :style="{ '--logo-mask': `url(${logoUrl})` }" aria-hidden="true" />
          <span class="brand-text">{{ t('common.appName') }}</span>
        </div>

      <!-- 目录页：移动端开抽屉，桌面端折叠侧栏 -->
      <el-button class="collapse-btn" circle text @click="onHeaderMenuClick">
        <el-icon :size="18">
          <Menu v-if="isMobile" />
          <Fold v-else-if="!isCollapse" />
          <Expand v-else />
        </el-icon>
      </el-button>

      <div class="header-right">
        <el-input
          v-model="keyword"
          class="header-search"
          :placeholder="t('common.search')"
          clearable
          :prefix-icon="undefined"
        >
          <template #prefix>
            <el-icon><Search /></el-icon>
          </template>
        </el-input>

        <el-tooltip :content="t('common.about')" placement="bottom">
          <el-button
            class="about-btn"
            :class="{ active: route.path === '/about' }"
            circle
            text
            @click="router.push('/about')"
          >
            <el-icon :size="18"><InfoFilled /></el-icon>
          </el-button>
        </el-tooltip>

        <el-tooltip :content="isDark ? t('common.themeToLight') : t('common.themeToDark')" placement="bottom">
          <el-button class="theme-btn" circle text @click="onToggleTheme">
            <el-icon :size="18">
              <Sunny v-if="isDark" />
              <Moon v-else />
            </el-icon>
          </el-button>
        </el-tooltip>

        <!-- 语言切换：地球图标 + 当前语言缩写，下拉选三语 -->
        <el-dropdown trigger="click" placement="bottom-end" @command="onLangCommand">
          <button
            type="button"
            class="lang-btn"
            :title="t('common.language')"
            :aria-label="t('common.language')"
          >
            <svg class="lang-globe" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <ellipse cx="12" cy="12" rx="4" ry="9" />
              <path d="M3.2 9h17.6M3.2 15h17.6" />
            </svg>
            <span class="lang-code">{{ currentLang.short }}</span>
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item
                v-for="l in LOCALES"
                :key="l.value"
                :command="l.value"
                :class="{ 'lang-active': l.value === locale }"
              >
                <span class="lang-item">{{ l.label }}</span>
                <el-icon v-if="l.value === locale" class="lang-check"><Check /></el-icon>
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </el-header>

    <el-main class="app-main">
      <!-- 目录页统一挂一个侧边导航（关于页也包括），场景页整屏不给侧栏让位 -->
      <div class="main-shell">
        <!-- 左侧分类菜单：非场景页渲染，点击跳到项目列表对应分类 -->
        <CategoryMenu v-if="!isScenePage" />
        <router-view />
      </div>
    </el-main>

    <!-- 移动端导航抽屉（仅目录页需要导航） -->
    <el-drawer
      v-if="!isScenePage"
      v-model="navOpen"
      direction="ltr"
      size="min(264px, 82vw)"
      :with-header="false"
      class="nav-drawer"
    >
      <div class="nav-drawer-brand">
        <span class="logo-mark" :style="{ '--logo-mask': `url(${logoUrl})` }" aria-hidden="true" />
        <span>{{ t('common.appName') }}</span>
      </div>
      <VirtualScroll class="nav-drawer-wrap">
        <el-menu
          :default-active="route.path"
          class="nav-drawer-menu"
          router
          :ellipsis="false"
          @select="closeNav"
        >
          <el-menu-item v-for="m in navMenus" :key="m.index" :index="m.index">
            <el-icon><component :is="m.icon" /></el-icon>
            <template #title>{{ t(m.key) }}</template>
          </el-menu-item>
          <el-menu-item
            v-for="m in placeholderMenus"
            :key="m.index"
            :index="m.index"
            class="placeholder-item"
          >
            <el-icon><component :is="m.icon" /></el-icon>
            <template #title>{{ t(m.key) }}</template>
          </el-menu-item>
        </el-menu>
      </VirtualScroll>
    </el-drawer>
    </div>
  </el-config-provider>
</template>

<style lang="scss" scoped>
.app-wrapper {
  // 高度钉死在一屏内：内容超出时由页面自己的滚动容器（如项目列表的 sidebar-main）滚，
  // 而不是把 wrapper 撑高、整页跟着滚 —— 否则容器内的虚拟滚动条永远等不到可滚状态
  height: 100%;
  display: flex;
  flex-direction: column;
}

.app-header {
  position: relative;
  z-index: 1000;
  display: flex;
  align-items: center;
  gap: 20px;
  height: $header-height;
  background: var(--bg-card);
  border-bottom: 1px solid var(--border-color);
  padding: 0 24px;
}

.collapse-btn {
  color: var(--text-primary);
  flex-shrink: 0;

  &:hover {
    color: var(--text-accent);
  }
}

.brand {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-shrink: 0;
  cursor: pointer;
  transition: opacity 0.2s ease;

  &:hover {
    opacity: 0.85;
  }
}

// 官方白色标记当 alpha 遮罩，底板上铺渐变 —— 图形不用换色，颜色随主题随便调
.logo-mark {
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  background: linear-gradient(135deg, #8af0ff 0%, #4c8dff 48%, #b06bff 100%);
  -webkit-mask: var(--logo-mask) center / contain no-repeat;
  mask: var(--logo-mask) center / contain no-repeat;
  filter: drop-shadow(0 0 6px rgba(76, 141, 255, 0.4));
}

.brand-text {
  font-size: 18px;
  font-weight: 700;
  white-space: nowrap;
  background: linear-gradient(120deg, #7fe6ff 0%, #5b9dff 52%, #b884ff 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  margin-left: auto;
}

// Element Plus 给相邻 el-button 自加 12px，会跟 gap 叠加导致三颗按钮间距不齐
.header-right :deep(.el-button + .el-button) {
  margin-left: 0;
}

// 关于 / 主题：圆形玻璃按钮，边框和淡底色与语言胶囊同一套
.about-btn,
.theme-btn {
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid var(--border-color);
  border-radius: 50%;
  background: rgba(47, 184, 255, 0.06);
  color: var(--text-primary);
  transition: color 0.2s ease, border-color 0.2s ease, background 0.2s ease;

  // Element Plus 的 is-text hover 权重更高，这里用 !important 盖住它
  &:hover {
    color: var(--text-accent) !important;
    border-color: rgba(47, 184, 255, 0.45) !important;
    background: rgba(47, 184, 255, 0.14) !important;
  }
}

// 语言切换：胶囊按钮，地球图标 + 当前语言缩写
.lang-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 9px;
  border: 1px solid var(--border-color);
  border-radius: 16px;
  background: rgba(47, 184, 255, 0.06);
  color: var(--text-primary);
  cursor: pointer;
  transition: color 0.2s ease, border-color 0.2s ease, background 0.2s ease;

  &:hover {
    color: var(--text-accent);
    border-color: rgba(47, 184, 255, 0.45);
    background: rgba(47, 184, 255, 0.14);
  }
}

.lang-globe {
  width: 16px;
  height: 16px;
  flex: 0 0 auto;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
}

.lang-code {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.3px;
  line-height: 1;
}

// 搜索框：跟圆形图标按钮同一高度，右侧对齐
.header-search {
  width: 220px;

  :deep(.el-input__wrapper) {
    height: 32px;
    border-radius: 16px;
    background: var(--bg-body);
    box-shadow: 0 0 0 1px var(--border-color) inset;

    &:hover {
      box-shadow: 0 0 0 1px rgba(47, 184, 255, 0.45) inset;
    }
  }

  :deep(.el-input__prefix) {
    color: var(--text-secondary);
  }

  :deep(.el-input__inner) {
    font-size: 13px;
  }
}

.about-btn.active {
  color: var(--text-accent);
  border-color: rgba(47, 184, 255, 0.5);
  background: rgba(47, 184, 255, 0.16);
}

.app-main {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 0;
  overflow: hidden;
}

// 侧栏 + 页面内容：横向排布，内容区吃掉剩余宽度
.main-shell {
  flex: 1;
  display: flex;
  align-items: stretch;
  min-height: 0;
  min-width: 0;
}

// ============ 移动端 ============
@media (max-width: 768px) {
  .app-header {
    gap: 8px;
    height: 52px;
    padding: 0 10px;
    // 刘海屏 + 横屏安全区
    padding-left: max(10px, env(safe-area-inset-left));
    padding-right: max(10px, env(safe-area-inset-right));
  }

  .brand {
    gap: 6px;
    min-width: 0;
    overflow: hidden;
  }

  .logo-mark {
    width: 24px;
    height: 24px;
  }

  .brand-text {
    font-size: 15px;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .header-search {
    width: 128px;
  }
}

@media (max-width: 400px) {
  .brand-text {
    font-size: 13px;
  }

  // 太窄了，搜索框让位给"关于/主题"，列表页靠滚动找分类
  .header-search {
    display: none;
  }
}
</style>

<style>
/* 语言下拉的菜单是 teleport 到 body 的，scoped 选择器进不去，这里单独开全局块 */
.el-dropdown-menu__item.lang-active {
  color: var(--text-accent);
}

.lang-item {
  flex: 1;
}

.lang-check {
  margin-left: 10px;
  color: var(--text-accent);
}
</style>
