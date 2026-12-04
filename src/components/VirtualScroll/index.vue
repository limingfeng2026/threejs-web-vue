<script setup>
import { ref, onMounted, onUnmounted, onUpdated, nextTick, watch } from 'vue'

/**
 * 公共虚拟滚动条容器
 *
 * 用法：把原本 overflow:auto 的那个盒子换成这个组件，类名照传（属性/样式都会落到根节点）。
 *   <VirtualScroll class="sidebar-main">
 *     <div class="list-pad"> ... 内容 ... </div>
 *   </VirtualScroll>
 *
 * 特点：
 *  - 滚动只发生在容器内部，原生滚动条用 CSS 完全隐藏，宽度不再被吃掉 8~16px
 *  - 自绘滑块浮在内容右侧，滚动/悬停/拖拽时才淡入，静止一会儿自动隐藏
 *  - ResizeObserver 盯容器尺寸、MutationObserver 盯内容增减，图片加载完也能重算比例
 */
const props = defineProps({
  /** 滑块最小高度（px） */
  minThumb: { type: Number, default: 36 },
  /** 停止滚动后多久隐藏（ms） */
  fadeDelay: { type: Number, default: 900 },
  /** 滑块颜色 / 悬停颜色，深色面板可以覆盖 */
  thumbColor: { type: String, default: 'rgba(120, 145, 175, 0.55)' },
  thumbHoverColor: { type: String, default: 'rgba(47, 184, 255, 0.9)' },
})

const INSET = 8 // 轨道上下留白

const rootRef = ref(null)
const bodyRef = ref(null)
const trackRef = ref(null)
const visible = ref(false)
const active = ref(false)
const hovered = ref(false)
const thumbH = ref(props.minThumb)
const thumbTop = ref(0)
// 轨道位置按滚动视口（body）的实测矩形算，而不是按根节点算：
// 根节点带 padding（比如关于页的 20px）时，两者差一圈，滑块会"差一截"到不了底
const trackTop = ref(0)
const trackH = ref(0)

let hideTimer = null
let ro = null
let mo = null
let rafId = 0

const measure = () => {
  const el = bodyRef.value
  if (!el) return

  const ch = el.clientHeight
  const sh = el.scrollHeight

  // 轨道按根节点（含容器 padding）的整条边算，跟原生滚动条一样贴容器上下沿；
  // 滑块高度仍按内容比例 ch/sh，行程用轨道实测高度，两端才能严格贴边
  const rootEl = rootRef.value
  if (rootEl) {
    const rr = rootEl.getBoundingClientRect()
    trackTop.value = INSET
    trackH.value = Math.max(0, rr.height - INSET * 2)
  }

  if (sh <= ch + 1) {
    visible.value = false
    thumbH.value = props.minThumb
    thumbTop.value = 0
    return
  }

  const h = Math.max(props.minThumb, (ch / sh) * trackH.value)
  const span = Math.max(0, trackH.value - h)
  const maxScroll = sh - ch

  // 到底/到顶直接用端点，避免浮点误差让滑块差一两像素
  let top = 0
  if (el.scrollTop <= 1) top = 0
  else if (el.scrollTop >= maxScroll - 1) top = span
  else top = (el.scrollTop / maxScroll) * span

  thumbH.value = h
  thumbTop.value = Math.min(span, Math.max(0, top))
  visible.value = true
}

const scheduleMeasure = () => {
  if (rafId) return
  rafId = requestAnimationFrame(() => {
    rafId = 0
    measure()
  })
}

const reveal = () => {
  active.value = true
  clearTimeout(hideTimer)
  hideTimer = setTimeout(() => {
    if (!hovered.value) active.value = false
  }, props.fadeDelay)
}

const onScroll = () => {
  measure()
  reveal()
}

let dragging = false
let dragStartY = 0
let dragStartScroll = 0
let dragPerPixel = 1

const onDrag = (e) => {
  if (!dragging || !bodyRef.value) return
  bodyRef.value.scrollTop = dragStartScroll + (e.clientY - dragStartY) * dragPerPixel
}

const stopDrag = () => {
  if (!dragging) return
  dragging = false
  window.removeEventListener('pointermove', onDrag)
  window.removeEventListener('pointerup', stopDrag)
  window.removeEventListener('pointercancel', stopDrag)
  reveal()
}

const startDrag = (e) => {
  const el = bodyRef.value
  if (!el) return
  const ch = el.clientHeight
  const sh = el.scrollHeight
  const span = Math.max(1, trackH.value - thumbH.value)
  dragging = true
  dragStartY = e.clientY
  dragStartScroll = el.scrollTop
  dragPerPixel = (sh - ch) / span
  active.value = true
  window.addEventListener('pointermove', onDrag)
  window.addEventListener('pointerup', stopDrag)
  window.addEventListener('pointercancel', stopDrag)
  e.preventDefault()
  e.stopPropagation()
}

const onEnter = () => {
  hovered.value = true
  measure()
}
const onLeave = () => {
  hovered.value = false
}

const update = () => nextTick(scheduleMeasure)

defineExpose({
  /** 重新计算滑块比例（外部主动改内容高度后可调用） */
  update,
  /** 直接滚到某个位置 */
  scrollTo: (top, behavior = 'smooth') => {
    bodyRef.value && bodyRef.value.scrollTo({ top, behavior })
  },
  scrollToTop: () => {
    bodyRef.value && (bodyRef.value.scrollTop = 0)
  },
  getBody: () => bodyRef.value,
})

watch(() => props.minThumb, scheduleMeasure)
onUpdated(scheduleMeasure)

onMounted(() => {
  nextTick(measure)
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(scheduleMeasure)
    if (rootRef.value) ro.observe(rootRef.value)
    if (bodyRef.value) ro.observe(bodyRef.value)
  }
  if (typeof MutationObserver !== 'undefined' && bodyRef.value) {
    mo = new MutationObserver(scheduleMeasure)
    mo.observe(bodyRef.value, { childList: true, subtree: true, characterData: true })
  }
})

onUnmounted(() => {
  clearTimeout(hideTimer)
  if (rafId) cancelAnimationFrame(rafId)
  stopDrag()
  if (ro) ro.disconnect()
  if (mo) mo.disconnect()
  ro = null
  mo = null
})
</script>

<template>
  <div
    ref="rootRef"
    class="vs-root"
    :style="{
      '--vs-thumb': thumbColor,
      '--vs-thumb-hover': thumbHoverColor,
    }"
  >
    <div
      ref="bodyRef"
      class="vs-body"
      @scroll.passive="onScroll"
      @pointerenter="onEnter"
      @pointerleave="onLeave"
    >
      <slot />
    </div>

    <div
      ref="trackRef"
      class="vs-track"
      :class="{ show: visible && (active || hovered) }"
      :style="{ top: trackTop + 'px', height: trackH + 'px' }"
    >
      <div
        class="vs-thumb"
        :style="{ height: thumbH + 'px', transform: `translateY(${thumbTop}px)` }"
        @pointerdown="startDrag"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.vs-root {
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  min-height: 0;
}

.vs-body {
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
  // 彻底隐藏原生滚动条：不占宽度，也不再多出一条视觉线索
  scrollbar-width: none;
  -ms-overflow-style: none;
  overscroll-behavior: contain;

  &::-webkit-scrollbar {
    width: 0;
    height: 0;
  }
}

.vs-track {
  position: absolute;
  right: 6px;
  width: 6px;
  // top / height 由 measure() 按滚动视口的实测矩形写入，容器带 padding 也不会错位
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.22s ease;

  &.show {
    opacity: 1;
  }
}

.vs-thumb {
  width: 100%;
  border-radius: 999px;
  background: var(--vs-thumb);
  pointer-events: auto;
  cursor: grab;
  transition: background 0.16s ease;
  will-change: transform;

  &:hover,
  &:active {
    background: var(--vs-thumb-hover);
    cursor: grabbing;
  }
}
</style>

