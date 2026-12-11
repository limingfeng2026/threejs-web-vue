<template>
  <transition name="card-slide">
    <div
      v-if="visible"
      class="asset-list-card"
      :class="{ 'is-dragging': dragging, 'is-refresh': refreshing }"
      :style="cardStyle"
    >
      <div class="card-header" @mousedown="onDragStart">
        <span class="card-title">{{ title }}</span>
        <el-icon class="card-close" @click="$emit('close')"><Close /></el-icon>
      </div>

      <!-- 搜索：按资产编号 / 名称 / 使用人员过滤，输入即筛 -->
      <div class="card-search">
        <el-icon class="card-search-icon"><Search /></el-icon>
        <input
          v-model="keyword"
          class="card-search-input"
          type="text"
          placeholder="{{ $t('assetList.searchPlaceholder') }}"
        />
        <el-icon v-if="keyword" class="card-search-clear" @click="keyword = ''"><CircleClose /></el-icon>
      </div>

      <div ref="cardBody" class="card-body">
        <div v-for="(item, index) in pagedList" :key="index" class="asset-item">
          <div class="asset-item-head">
            <span class="asset-name">{{ item.name }}</span>
            <span class="asset-status" :class="statusClass(item.status)">{{ item.status }}</span>
          </div>
          <div class="asset-field">
            <span class="field-label">{{ $t('assetList.code') }}</span>
            <span class="field-value mono">{{ item.code }}</span>
          </div>
          <div class="asset-field">
            <span class="field-label">{{ $t('assetList.user') }}</span>
            <span class="field-value">{{ item.user }}</span>
          </div>
        </div>

        <div v-if="!totalCount" class="asset-empty">
          {{ keyword ? $t('assetList.emptySearch') : $t('assetList.empty') }}
        </div>
      </div>

      <!-- 分页：每页 10 条；条目不足一页时组件自己只显示总数，不摆按钮 -->
      <div v-if="totalCount" class="card-footer">
        <el-pagination
          size="small"
          background
          class="card-pager"
          layout="total, prev, pager, next"
          :total="totalCount"
          :page-size="pageSize"
          v-model:current-page="page"
          :pager-count="5"
          @current-change="goPage"
        />
      </div>
    </div>
  </transition>
</template>

<script>
// #rgb / #rrggbb → { r, g, b }，用于把主题色拆成各种透明度
function hexToRgb(hex) {
  let h = String(hex || '').replace('#', '').trim()
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  if (h.length !== 6 || /[^0-9a-fA-F]/.test(h)) return { r: 94, g: 242, b: 255 }
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16)
  }
}

export default {
  name: 'AssetListCard',
  props: {
    visible: {
      type: Boolean,
      default: false
    },
    title: {
      type: String,
      default: '区域资产'
    },
    // [{ code, name, status, user }]
    list: {
      type: Array,
      default: () => []
    },
    // 主题色：跟随选中区域，边框/标签/底色都用它的不同透明度
    themeColor: {
      type: String,
      default: '#5ef2ff'
    },
    // 卡片贴哪一侧：区域在屏幕左半边就贴左，右半边就贴右
    side: {
      type: String,
      default: 'left'
    }
  },
  data() {
    return {
      dragging: false,
      // 换区域时播一次轻微的重入场，避免内容硬切
      refreshing: false,
      // 搜索关键词 + 分页状态（都在组件内算，卡片拿到的是该区域全量资产）
      keyword: '',
      page: 1,
      pageSize: 10,
      // 卡片位置：拖动标题栏改变（初始贴左上角）
      pos: { x: 24, y: 24 }
    }
  },
  computed: {
    // 按编号 / 名称 / 使用人员做包含匹配，忽略大小写
    filteredList() {
      const kw = this.keyword.trim().toLowerCase()
      if (!kw) return this.list
      return this.list.filter((it) => {
        return [it.code, it.name, it.user].some((v) => v != null && String(v).toLowerCase().includes(kw))
      })
    },
    totalCount() {
      return this.filteredList.length
    },
    totalPages() {
      return Math.max(1, Math.ceil(this.totalCount / this.pageSize))
    },
    pagedList() {
      const start = (this.page - 1) * this.pageSize
      return this.filteredList.slice(start, start + this.pageSize)
    },
    cardStyle() {
      const { r, g, b } = hexToRgb(this.themeColor)
      const rgba = (a) => `rgba(${r}, ${g}, ${b}, ${a})`
      return {
        left: this.pos.x + 'px',
        top: this.pos.y + 'px',
        // 主题色系变量，样式里统一用 var 取
        '--tc': this.themeColor,
        '--tc-08': rgba(0.08),
        '--tc-14': rgba(0.14),
        '--tc-18': rgba(0.18),
        '--tc-32': rgba(0.32),
        '--tc-45': rgba(0.45),
        '--tc-glow': rgba(0.22),
        '--tc-line': rgba(0.75)
      }
    }
  },
  watch: {
    side() {
      this.snapSide()
    },
    visible(val) {
      if (val) this.$nextTick(this.snapSide)
    },
    // 换区域：内容和配色都是直接替换的，补一个短促的重入场缓一下；同时回到第一页、清空搜索
    title() {
      this.page = 1
      this.keyword = ''
      this.playRefresh()
    },
    // 换了区域，旧的搜索词不该继续生效
    list() {
      this.page = 1
    },
    keyword() {
      this.page = 1
    },
    // 搜索把总页数压小了，当前页可能越界
    totalPages(val) {
      if (this.page > val) this.page = val
    }
  },
  methods: {
    goPage(n) {
      const target = Math.min(Math.max(n, 1), this.totalPages)
      if (target === this.page) return
      this.page = target
      // 翻页后内容回到顶部，不然会停在上一页的滚动位置
      this.$nextTick(() => {
        if (this.$refs.cardBody) this.$refs.cardBody.scrollTop = 0
      })
    },
    playRefresh() {
      this.refreshing = false
      // 先摘掉类，下一帧再加，动画才会重新播
      this.$nextTick(() => {
        this.refreshing = true
        clearTimeout(this._refreshTimer)
        this._refreshTimer = setTimeout(() => {
          this.refreshing = false
        }, 340)
      })
    },
    // 贴边：按 side 把卡片横坐标吸到左/右留白处（拖动后换区域会重新归位）
    snapSide() {
      const el = this.$el
      const parent = el && el.nodeType === 1 ? el.parentElement : null
      const width = parent ? parent.clientWidth : window.innerWidth
      // 首次渲染前 offsetWidth 还是 0，用默认宽度先算好位置，
      // 这样卡片第一帧就落在正确一侧，不会先冒在左边再跳过去
      const w = (el && el.nodeType === 1 && el.offsetWidth) || 288
      this.pos.x = this.side === 'right' ? Math.max(width - w - 24, 0) : 24
    },
    statusClass(status) {
      if (!status) return 'is-default'
      if (/在线|正常|启用|使用中/.test(status)) return 'is-online'
      if (/告警|维修|异常/.test(status)) return 'is-warn'
      return 'is-default'
    },
    // 卡片拖动：只在标题栏按下才开始，拖动范围限制在父容器内
    onDragStart(e) {
      if (e.button !== 0) return
      if (e.target.classList.contains('card-close')) return
      this.dragging = true
      this._start = { x: e.clientX, y: e.clientY, px: this.pos.x, py: this.pos.y }
      window.addEventListener('mousemove', this.onDragMove)
      window.addEventListener('mouseup', this.onDragEnd)
    },
    onDragMove(e) {
      if (!this.dragging || !this._start) return
      const el = this.$el
      if (!el) return
      const parent = el.parentElement
      const width = parent ? parent.clientWidth : window.innerWidth
      const height = parent ? parent.clientHeight : window.innerHeight
      const nextX = this._start.px + (e.clientX - this._start.x)
      const nextY = this._start.py + (e.clientY - this._start.y)
      const maxX = Math.max(width - el.offsetWidth, 0)
      const maxY = Math.max(height - el.offsetHeight, 0)
      this.pos.x = Math.min(Math.max(nextX, 0), maxX)
      this.pos.y = Math.min(Math.max(nextY, 0), maxY)
    },
    onDragEnd() {
      this.dragging = false
      this._start = null
      window.removeEventListener('mousemove', this.onDragMove)
      window.removeEventListener('mouseup', this.onDragEnd)
    }
  },
  beforeUnmount() {
    clearTimeout(this._refreshTimer)
    this.onDragEnd()
  }
}
</script>

<style lang="scss" scoped>
.asset-list-card {
  position: absolute;
  z-index: 99;
  display: flex;
  flex-direction: column;
  width: 288px;
  max-height: calc(100% - 48px);
  overflow: hidden;
  // 双层底色：上层主题色淡染，下层近实色兜底，整卡不透且不用 backdrop-filter（省 GPU）
  background: linear-gradient(180deg, var(--tc-18) 0%, rgba(10, 17, 28, 0.97) 30%), #0a111c;
  border: 1px solid var(--tc-32);
  border-radius: 6px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45), 0 0 18px var(--tc-glow);
  // 卡片是盖在 WebGL 画布上的：提独立合成层，避免每帧跟着 3D 重绘一遍背景和投影；
  // contain 限定布局/样式影响范围（不用 paint，否则投影会被裁掉）
  contain: layout style;
  will-change: transform;
  // 只过渡颜色：左右换边直接到位，不做横移，否则会看到卡片在屏幕上"游"过去
  transition: border-color 0.3s ease, box-shadow 0.3s ease;

  // 拖动时关掉过渡，否则跟手感发飘
  &.is-dragging {
    transition: none !important;
  }

  // 换区域：整体轻微重入场（不位移，只淡入 + 微缩）
  &.is-refresh {
    animation: card-refresh 0.32s cubic-bezier(0.22, 0.61, 0.36, 1);
  }
}

// 换区域：整体轻微重入场（只淡入，不做缩放）
// 缩放在做的时候会把整卡（含大范围投影）重新栅格化一遍，卡片一开一关就卡一下
@keyframes card-refresh {
  from {
    opacity: 0.4;
  }

  to {
    opacity: 1;
  }
}

.card-header {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border-bottom: 1px solid var(--tc-18);
  cursor: move;
  user-select: none;

  // 顶边一条主题色渐变亮线，像设备的灯带
  &::before {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 1px;
    content: '';
    background: linear-gradient(90deg, transparent, var(--tc-line), transparent);
  }

  .card-title {
    font-size: 14px;
    font-weight: 600;
    color: #eafcff;
  }

  .card-close {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    // 用负 margin 吃掉按钮自带的方块，文字位置和原来一样靠右上角
    margin: -3px -4px -3px 0;
    font-size: 14px;
    color: #8aa2b8;
    border-radius: 4px;
    cursor: pointer;
    transition: color 0.2s, background-color 0.2s;

    &:hover {
      color: var(--tc);
      background-color: var(--tc-18);
    }
  }
}

// 搜索框：透明底 + 主题色细边，和整张卡片的玻璃质感保持一致
.card-search {
  position: relative;
  display: flex;
  align-items: center;
  margin: 10px 10px 0;

  .card-search-icon {
    position: absolute;
    left: 8px;
    font-size: 13px;
    color: #7d92a6;
    pointer-events: none;
    // 图标压在输入框上方，输入时不会跟着文字走
    z-index: 1;
  }

  .card-search-input {
    width: 100%;
    height: 28px;
    padding: 0 24px 0 26px;
    font-size: 12px;
    color: #dceaf6;
    background: rgba(9, 15, 26, 0.82);
    border: 1px solid var(--tc-18);
    border-radius: 3px;
    outline: none;
    transition: border-color 0.2s ease, background 0.2s ease;

    &::placeholder {
      color: #5f7488;
    }

    &:hover {
      border-color: var(--tc-32);
    }

    &:focus {
      border-color: var(--tc-45);
      background: rgba(9, 15, 26, 0.78);
    }
  }

  .card-search-clear {
    position: absolute;
    right: 7px;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 16px;
    font-size: 12px;
    color: #7d92a6;
    border-radius: 3px;
    cursor: pointer;
    transition: color 0.2s, background-color 0.2s;

    &:hover {
      color: var(--tc);
      background-color: var(--tc-18);
    }
  }
}

.card-body {
  flex: 1;
  padding: 8px 10px 12px;
  overflow-y: auto;
  // 滚到底不要带着整页一起动
  overscroll-behavior: contain;
  // Firefox：细条 + 主题色
  scrollbar-width: thin;
  scrollbar-color: var(--tc-45) transparent;

  // Chrome / Edge：默认滚动条又宽又灰，这里收成 6px 圆角细条，静止时淡、靠近时亮
  &::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    background: var(--tc-32);
    border-radius: 3px;
    transition: background 0.2s ease;
  }

  &::-webkit-scrollbar-thumb:hover {
    background: var(--tc-45);
  }

  &::-webkit-scrollbar-button {
    display: none;
  }

  &::-webkit-scrollbar-corner {
    background: transparent;
  }
}

.asset-item {
  padding: 10px;
  margin-top: 8px;
  background: var(--tc-08);
  border: 1px solid var(--tc-14);
  border-radius: 4px;
  transition: background 0.25s ease, border-color 0.25s ease;

  &:first-child {
    margin-top: 0;
  }

  &:hover {
    background: var(--tc-14);
    border-color: var(--tc-32);
  }
}

.asset-item-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;

  .asset-name {
    font-size: 13px;
    font-weight: 600;
    color: #d8e6f2;
  }
}

.asset-status {
  padding: 1px 6px;
  font-size: 11px;
  line-height: 16px;
  border-radius: 2px;

  &.is-online {
    color: var(--tc);
    background: var(--tc-14);
    border: 1px solid var(--tc-45);
  }

  &.is-warn {
    color: #f0a95c;
    background: rgba(240, 169, 92, 0.14);
    border: 1px solid rgba(240, 169, 92, 0.4);
  }

  &.is-default {
    color: #8aa2b8;
    background: rgba(138, 162, 184, 0.12);
    border: 1px solid rgba(138, 162, 184, 0.3);
  }
}

.asset-field {
  display: flex;
  justify-content: space-between;
  margin-top: 4px;
  font-size: 12px;

  .field-label {
    color: #7d92a6;
  }

  .field-value {
    color: #c8d6e2;
  }

  .mono {
    font-family: Consolas, Menlo, monospace;
  }
}

.asset-empty {
  padding: 24px 0;
  font-size: 12px;
  text-align: center;
  color: #7d92a6;
}

// 分页条：用 el-pagination，整块改成卡片的冷色玻璃风
.card-footer {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  // 整块（总数 + 页码）贴右下角，和卡片右边界留同样 8px
  justify-content: flex-end;
  padding: 8px 10px;
  border-top: 1px solid var(--tc-18);

  // element-ui 默认是白底浅色分页，和 288px 宽的深色卡片完全不搭，
  // 这里把按钮、页码、总数逐条重新配色，宽度也收到 22px 保证一行放得下
  ::v-deep .el-pagination {
    display: flex;
    flex-wrap: nowrap;
    gap: 4px;
    align-items: center;
    padding: 0;
    font-size: 11px;
    font-weight: 400;
    color: #7d92a6;
    // 分页内部按钮全靠 gap 均分，不再叠加外层 margin
    line-height: 1;

    .el-pagination__total {
      margin-right: 2px;
      font-size: 11px;
      color: #7d92a6;
    }

    .btn-prev,
    .btn-next,
    .el-pager li {
      min-width: 0;
      height: 22px;
      padding: 0 6px;
      margin: 0;
      font-size: 11px;
      line-height: 20px;
      border-radius: 3px;
    }

    &.is-background {
      .btn-prev,
      .btn-next,
      .el-pager li {
        color: #9fb6c9;
        background: var(--tc-08);
        border: 1px solid var(--tc-32);
        // element-ui 自带的 .is-background 规则里有 `margin: 0 5px`，
        // 那条选择器特性和这里一样但更早加载，不加这句按钮两侧会多出 5px 空白
        margin: 0;
      }

      .el-pager li.active {
        color: var(--tc);
        background: var(--tc-14);
        border-color: var(--tc-45);
      }

      .el-pager li:not(.disabled):hover {
        color: var(--tc);
        background: var(--tc-14);
        border-color: var(--tc-45);
      }

      .btn-prev:not(:disabled):hover,
      .btn-next:not(:disabled):hover {
        color: var(--tc);
        background: var(--tc-14);
        border-color: var(--tc-45);
      }
    }

    .btn-prev:disabled,
    .btn-next:disabled,
    .el-pager li.disabled {
      color: #4a5c6d;
      background: transparent;
      border-color: var(--tc-14);
    }
  }
}

.card-slide-enter-active {
  transition: opacity 0.28s ease, transform 0.28s cubic-bezier(0.22, 0.61, 0.36, 1);
}

/* 关闭要干脆，出来要柔和 */
.card-slide-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.card-slide-enter,
.card-slide-leave-to {
  opacity: 0;
  // 只做原地微缩，不做横向位移：卡片可能贴右，从左边滑进来方向是错的
  transform: scale(0.97);
}
</style>