<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, watch } from 'vue'

// 大屏 HUD：顶部标题 + 左右数据卡，纯叠层，不拦截画布交互
const props = defineProps({
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' },
  accent: { type: String, default: '#5ef2ff' },
  leftCards: { type: Array, default: () => [] },
  rightCards: { type: Array, default: () => [] },
  statusItems: { type: Array, default: () => [] },
  showClock: { type: Boolean, default: true },
})

const cssVars = computed(() => ({ '--accent': props.accent }))

const dispLeft = reactive([])
const dispRight = reactive([])
const clock = reactive({ time: '', date: '' })
let timer = null
let rafId = 0

const pad = (n) => String(n).padStart(2, '0')

// 数字滚动：kpi / 百分比用，其余类型直接显示
const tickClock = () => {
  const d = new Date()
  clock.time = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  clock.date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const runCountUp = () => {
  cancelAnimationFrame(rafId)
  const targets = []
  const bind = (cards, store) => {
    store.length = cards.length
    cards.forEach((c, i) => {
      const v = Number(c.value)
      store[i] = c.type === 'kpi' || c.type === 'gauge' ? 0 : v
      if ((c.type === 'kpi' || c.type === 'gauge') && Number.isFinite(v)) targets.push({ store, i, v })
    })
  }
  bind(props.leftCards, dispLeft)
  bind(props.rightCards, dispRight)

  const start = performance.now()
  const dur = 900
  const step = (now) => {
    const p = Math.min(1, (now - start) / dur)
    const e = 1 - Math.pow(1 - p, 3)
    targets.forEach((t) => { t.store[t.i] = t.v * e })
    if (p < 1) rafId = requestAnimationFrame(step)
  }
  rafId = requestAnimationFrame(step)
}

// 展示值：有小数的保留一位，整数不动
const fmt = (v, digits) => {
  const n = Number(v) || 0
  return digits ? n.toFixed(digits) : Math.round(n).toLocaleString('en-US')
}

const barWidth = (card, v) => {
  const max = card.max || Math.max(...(card.data || []).map((d) => Number(d.value) || 0), 1)
  return `${Math.max(3, Math.min(100, ((Number(v) || 0) / max) * 100))}%`
}

// 折线：把数值数组映射到 0-100 的高度百分比
const trendPoints = (card) => {
  const list = (card.data || []).map(Number)
  if (!list.length) return ''
  const max = Math.max(...list, 1)
  const min = Math.min(...list, 0)
  const span = max - min || 1
  return list
    .map((v, i) => {
      const x = list.length === 1 ? 50 : (i / (list.length - 1)) * 100
      const y = 100 - ((v - min) / span) * 84 - 8
      return `${x.toFixed(2)},${y.toFixed(2)}`
    })
    .join(' ')
}

const trendArea = (card) => {
  const pts = trendPoints(card)
  return pts ? `0,100 ${pts} 100,100` : ''
}

const gaugeOffset = (card, v) => {
  const total = Number(card.total) || 100
  const p = Math.max(0, Math.min(1, (Number(v) || 0) / total))
  return (1 - p) * 138.2
}

onMounted(() => {
  tickClock()
  timer = setInterval(tickClock, 1000)
  runCountUp()
})

onBeforeUnmount(() => {
  clearInterval(timer)
  cancelAnimationFrame(rafId)
})

watch(() => [props.leftCards, props.rightCards], runCountUp, { deep: true })
</script>

<template>
  <div class="bshud" :style="cssVars">
    <!-- 顶部标题栏 -->
    <header class="bshud-top">
      <div class="bshud-top-side is-left">
        <template v-if="showClock">
          <span class="bshud-led"></span>
          <span class="bshud-clock">{{ clock.time }}</span>
          <span class="bshud-date">{{ clock.date }}</span>
        </template>
      </div>

      <div class="bshud-title-box">
        <div class="bshud-title-line is-l"></div>
        <div class="bshud-title-core">
          <h1 class="bshud-title">{{ title }}</h1>
          <p v-if="subtitle" class="bshud-subtitle">{{ subtitle }}</p>
        </div>
        <div class="bshud-title-line is-r"></div>
      </div>

      <div class="bshud-top-side is-right">
        <span v-for="s in statusItems" :key="s.label" class="bshud-chip" :class="s.tone ? `is-${s.tone}` : ''">
          <i></i>{{ s.label }}<b v-if="s.value">{{ s.value }}</b>
        </span>
      </div>
    </header>

    <!-- 左右数据看板 -->
    <div class="bshud-side is-left">
      <section
        v-for="(c, i) in leftCards"
        :key="`l${i}`"
        class="bshud-card"
        :class="[`is-${c.type}`, c.tone ? `tone-${c.tone}` : '']"
      >
        <i class="bshud-corner tl"></i><i class="bshud-corner tr"></i>
        <i class="bshud-corner bl"></i><i class="bshud-corner br"></i>
        <div class="bshud-card-head">
          <span class="bshud-card-title">{{ c.label }}</span>
          <span v-if="c.hint" class="bshud-card-hint">{{ c.hint }}</span>
        </div>

        <!-- 单值 -->
        <div v-if="c.type === 'kpi'" class="bshud-kpi">
          <div class="bshud-kpi-value">
            {{ fmt(dispLeft[i], c.digits) }}<em v-if="c.unit">{{ c.unit }}</em>
          </div>
          <div v-if="c.spark" class="bshud-spark">
            <span v-for="(s, si) in c.spark" :key="si" :style="{ height: `${Math.max(8, s)}%` }"></span>
          </div>
        </div>

        <!-- 横向条形 -->
        <ul v-else-if="c.type === 'bars'" class="bshud-bars">
          <li v-for="(d, di) in c.data" :key="di">
            <span class="bshud-bar-name">{{ d.name }}</span>
            <span class="bshud-bar-track">
              <span class="bshud-bar-fill" :style="{ width: barWidth(c, d.value) }"></span>
            </span>
            <span class="bshud-bar-value">{{ d.value }}</span>
          </li>
        </ul>

        <!-- 折线趋势 -->
        <div v-else-if="c.type === 'trend'" class="bshud-trend">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <polygon class="bshud-trend-area" :points="trendArea(c)" />
            <polyline class="bshud-trend-line" :points="trendPoints(c)" />
          </svg>
          <div class="bshud-trend-foot">
            <span>{{ c.data?.[0] }}</span>
            <b>{{ c.data?.[c.data.length - 1] }}</b>
          </div>
        </div>

        <!-- 环形占比 -->
        <div v-else-if="c.type === 'gauge'" class="bshud-gauge">
          <svg viewBox="0 0 52 52">
            <circle class="bshud-gauge-track" cx="26" cy="26" r="22" />
            <circle
              class="bshud-gauge-ring"
              cx="26" cy="26" r="22"
              :stroke-dasharray="138.2"
              :stroke-dashoffset="gaugeOffset(c, dispLeft[i])"
            />
          </svg>
          <div class="bshud-gauge-text">
            <b>{{ fmt(dispLeft[i], c.digits) }}{{ c.unit || '%' }}</b>
            <span>{{ c.note || '' }}</span>
          </div>
        </div>

        <!-- 明细列表 -->
        <ul v-else-if="c.type === 'list'" class="bshud-list">
          <li v-for="(d, di) in c.data" :key="di">
            <span class="bshud-list-name">{{ d.name }}</span>
            <span class="bshud-list-value">{{ d.value }}</span>
            <em v-if="d.tag" class="bshud-tag">{{ d.tag }}</em>
          </li>
        </ul>
      </section>
    </div>

    <div class="bshud-side is-right">
      <section
        v-for="(c, i) in rightCards"
        :key="`r${i}`"
        class="bshud-card"
        :class="[`is-${c.type}`, c.tone ? `tone-${c.tone}` : '']"
      >
        <i class="bshud-corner tl"></i><i class="bshud-corner tr"></i>
        <i class="bshud-corner bl"></i><i class="bshud-corner br"></i>
        <div class="bshud-card-head">
          <span class="bshud-card-title">{{ c.label }}</span>
          <span v-if="c.hint" class="bshud-card-hint">{{ c.hint }}</span>
        </div>

        <div v-if="c.type === 'kpi'" class="bshud-kpi">
          <div class="bshud-kpi-value">
            {{ fmt(dispRight[i], c.digits) }}<em v-if="c.unit">{{ c.unit }}</em>
          </div>
          <div v-if="c.spark" class="bshud-spark">
            <span v-for="(s, si) in c.spark" :key="si" :style="{ height: `${Math.max(8, s)}%` }"></span>
          </div>
        </div>

        <ul v-else-if="c.type === 'bars'" class="bshud-bars">
          <li v-for="(d, di) in c.data" :key="di">
            <span class="bshud-bar-name">{{ d.name }}</span>
            <span class="bshud-bar-track">
              <span class="bshud-bar-fill" :style="{ width: barWidth(c, d.value) }"></span>
            </span>
            <span class="bshud-bar-value">{{ d.value }}</span>
          </li>
        </ul>

        <div v-else-if="c.type === 'trend'" class="bshud-trend">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <polygon class="bshud-trend-area" :points="trendArea(c)" />
            <polyline class="bshud-trend-line" :points="trendPoints(c)" />
          </svg>
          <div class="bshud-trend-foot">
            <span>{{ c.data?.[0] }}</span>
            <b>{{ c.data?.[c.data.length - 1] }}</b>
          </div>
        </div>

        <div v-else-if="c.type === 'gauge'" class="bshud-gauge">
          <svg viewBox="0 0 52 52">
            <circle class="bshud-gauge-track" cx="26" cy="26" r="22" />
            <circle
              class="bshud-gauge-ring"
              cx="26" cy="26" r="22"
              :stroke-dasharray="138.2"
              :stroke-dashoffset="gaugeOffset(c, dispRight[i])"
            />
          </svg>
          <div class="bshud-gauge-text">
            <b>{{ fmt(dispRight[i], c.digits) }}{{ c.unit || '%' }}</b>
            <span>{{ c.note || '' }}</span>
          </div>
        </div>

        <ul v-else-if="c.type === 'list'" class="bshud-list">
          <li v-for="(d, di) in c.data" :key="di">
            <span class="bshud-list-name">{{ d.name }}</span>
            <span class="bshud-list-value">{{ d.value }}</span>
            <em v-if="d.tag" class="bshud-tag">{{ d.tag }}</em>
          </li>
        </ul>
      </section>
    </div>

    <!-- 允许其他页面往看板里塞自定义内容 -->
    <slot></slot>
  </div>
</template>

<style scoped>
/* 整层只做展示，pointer-events 交给卡片 */
.bshud {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  pointer-events: none;
  color: #d8f4ff;
  font-family: inherit;
}

/* ---------- 顶部标题 ---------- */
.bshud-top {
  position: relative;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 16px;
  padding: 10px 20px 18px;
  background: linear-gradient(180deg, rgba(6, 14, 26, 0.82), rgba(6, 14, 26, 0.28) 60%, transparent);
}

.bshud-top::after {
  position: absolute;
  right: 12%;
  bottom: 10px;
  left: 12%;
  height: 1px;
  content: '';
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--accent) 55%, transparent), transparent);
}

.bshud-top-side {
  display: flex;
  gap: 10px;
  align-items: center;
  font-size: 12px;
  letter-spacing: 0.06em;
  color: #7fa6bd;
}

.bshud-top-side.is-right {
  justify-content: flex-end;
}

.bshud-led {
  width: 6px;
  height: 6px;
  background: var(--accent);
  border-radius: 50%;
  box-shadow: 0 0 8px var(--accent);
  animation: bshud-pulse 1.6s ease-in-out infinite;
}

.bshud-clock {
  font-family: Consolas, Menlo, monospace;
  font-size: 15px;
  letter-spacing: 0.08em;
  color: #c8f0ff;
}

.bshud-date {
  opacity: 0.7;
}

.bshud-title-box {
  display: flex;
  gap: 14px;
  align-items: center;
  justify-content: center;
}

.bshud-title-core {
  text-align: center;
}

.bshud-title {
  margin: 0;
  font-size: 26px;
  font-weight: 600;
  letter-spacing: 0.22em;
  color: #eafcff;
  text-shadow: 0 0 14px color-mix(in srgb, var(--accent) 65%, transparent), 0 0 34px rgba(94, 242, 255, 0.25);
}

.bshud-subtitle {
  margin: 4px 0 0;
  font-size: 11px;
  letter-spacing: 0.24em;
  color: color-mix(in srgb, var(--accent) 70%, #8fb6c9);
  text-transform: uppercase;
}

.bshud-title-line {
  position: relative;
  width: clamp(60px, 16vw, 220px);
  height: 1px;
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--accent) 75%, transparent));
}

.bshud-title-line.is-r {
  background: linear-gradient(270deg, transparent, color-mix(in srgb, var(--accent) 75%, transparent));
}

.bshud-title-line::after {
  position: absolute;
  top: -2px;
  right: 0;
  width: 5px;
  height: 5px;
  content: '';
  background: var(--accent);
  border-radius: 50%;
  box-shadow: 0 0 8px var(--accent);
}

.bshud-title-line.is-r::after {
  right: auto;
  left: 0;
}

.bshud-chip {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 4px 9px;
  font-size: 11px;
  color: #9ec9db;
  background: rgba(11, 26, 42, 0.62);
  border: 1px solid rgba(94, 242, 255, 0.18);
  border-radius: 3px;
}

.bshud-chip i {
  width: 5px;
  height: 5px;
  background: var(--accent);
  border-radius: 50%;
  box-shadow: 0 0 6px var(--accent);
}

.bshud-chip b {
  font-weight: 600;
  color: #eafcff;
}

.bshud-chip.is-warn i {
  background: #ffb454;
  box-shadow: 0 0 6px #ffb454;
}

.bshud-chip.is-ok i {
  background: #57e6a6;
  box-shadow: 0 0 6px #57e6a6;
}

/* ---------- 左右栏 ---------- */
.bshud-side {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: clamp(230px, 19vw, 300px);
  padding-bottom: 26px;
  pointer-events: auto;
}

.bshud-side.is-left {
  position: absolute;
  bottom: 88px;
  left: 18px;
}

.bshud-side.is-right {
  position: absolute;
  right: 18px;
  bottom: 88px;
}

.bshud-card {
  position: relative;
  padding: 10px 12px 12px;
  background:
    linear-gradient(135deg, color-mix(in srgb, var(--accent) 12%, transparent), transparent 42%),
    linear-gradient(180deg, rgba(9, 20, 34, 0.88), rgba(6, 14, 24, 0.72));
  border: 1px solid color-mix(in srgb, var(--accent) 22%, transparent);
  border-radius: 4px;
  backdrop-filter: blur(4px);
  box-shadow: inset 0 0 22px rgba(94, 242, 255, 0.05), 0 6px 18px rgba(0, 0, 0, 0.35);
  animation: bshud-in 0.5s ease both;
}

/* 卡片自带的四角括角 */
.bshud-corner {
  position: absolute;
  width: 9px;
  height: 9px;
  border: 1px solid color-mix(in srgb, var(--accent) 80%, transparent);
}

.bshud-corner.tl {
  top: -1px;
  left: -1px;
  border-right: 0;
  border-bottom: 0;
}

.bshud-corner.tr {
  top: -1px;
  right: -1px;
  border-bottom: 0;
  border-left: 0;
}

.bshud-corner.bl {
  bottom: -1px;
  left: -1px;
  border-top: 0;
  border-right: 0;
}

.bshud-corner.br {
  right: -1px;
  bottom: -1px;
  border-top: 0;
  border-left: 0;
}

.bshud-card-head {
  display: flex;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8px;
}

.bshud-card-title {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  font-size: 12.5px;
  font-weight: 500;
  letter-spacing: 0.12em;
  color: #bfe9f7;
}

.bshud-card-title::before {
  width: 3px;
  height: 11px;
  content: '';
  background: var(--accent);
  box-shadow: 0 0 8px var(--accent);
}

.bshud-card-hint {
  font-size: 10px;
  letter-spacing: 0.1em;
  color: #6f93a7;
}

/* KPI */
.bshud-kpi-value {
  font-family: Consolas, Menlo, monospace;
  font-size: 30px;
  font-weight: 600;
  line-height: 1.1;
  color: #eafcff;
  text-shadow: 0 0 12px color-mix(in srgb, var(--accent) 55%, transparent);
}

.bshud-kpi-value em {
  margin-left: 4px;
  font-size: 12px;
  font-style: normal;
  color: #7fb6c9;
}

.bshud-spark {
  display: flex;
  gap: 3px;
  align-items: flex-end;
  height: 22px;
  margin-top: 8px;
}

.bshud-spark span {
  flex: 1;
  background: linear-gradient(180deg, color-mix(in srgb, var(--accent) 90%, transparent), rgba(94, 242, 255, 0.08));
  border-radius: 1px;
}

/* 条形 */
.bshud-bars {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.bshud-bars li {
  display: grid;
  grid-template-columns: minmax(58px, 84px) 1fr 32px;
  gap: 8px;
  align-items: center;
  font-size: 11.5px;
  color: #9ec9db;
}

.bshud-bar-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bshud-bar-track {
  height: 6px;
  overflow: hidden;
  background: rgba(94, 242, 255, 0.08);
  border-radius: 3px;
}

.bshud-bar-fill {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, color-mix(in srgb, var(--accent) 55%, transparent), var(--accent));
  box-shadow: 0 0 8px color-mix(in srgb, var(--accent) 60%, transparent);
  animation: bshud-grow 0.8s ease both;
}

.bshud-bar-value {
  font-family: Consolas, Menlo, monospace;
  text-align: right;
  color: #d6f4ff;
}

/* 折线 */
.bshud-trend svg {
  display: block;
  width: 100%;
  height: 62px;
}

.bshud-trend-line {
  fill: none;
  stroke: var(--accent);
  stroke-width: 1.4;
  vector-effect: non-scaling-stroke;
  filter: drop-shadow(0 0 3px color-mix(in srgb, var(--accent) 70%, transparent));
}

.bshud-trend-area {
  fill: color-mix(in srgb, var(--accent) 16%, transparent);
}

.bshud-trend-foot {
  display: flex;
  justify-content: space-between;
  font-family: Consolas, Menlo, monospace;
  font-size: 10.5px;
  color: #6f93a7;
}

.bshud-trend-foot b {
  color: #d6f4ff;
}

/* 环形 */
.bshud-gauge {
  display: flex;
  gap: 10px;
  align-items: center;
}

.bshud-gauge svg {
  width: 56px;
  height: 56px;
  transform: rotate(-90deg);
}

.bshud-gauge-track {
  fill: none;
  stroke: rgba(94, 242, 255, 0.12);
  stroke-width: 3;
}

.bshud-gauge-ring {
  fill: none;
  stroke: var(--accent);
  stroke-linecap: round;
  stroke-width: 3;
  filter: drop-shadow(0 0 4px color-mix(in srgb, var(--accent) 70%, transparent));
  transition: stroke-dashoffset 0.35s ease;
}

.bshud-gauge-text b {
  display: block;
  font-family: Consolas, Menlo, monospace;
  font-size: 20px;
  color: #eafcff;
}

.bshud-gauge-text span {
  font-size: 10.5px;
  letter-spacing: 0.08em;
  color: #7fa6bd;
}

/* 列表 */
.bshud-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.bshud-list li {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 11.5px;
  color: #9ec9db;
}

.bshud-list-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bshud-list-value {
  font-family: Consolas, Menlo, monospace;
  color: #d6f4ff;
}

.bshud-tag {
  padding: 1px 5px;
  font-size: 10px;
  font-style: normal;
  color: color-mix(in srgb, var(--accent) 85%, #ffffff);
  background: color-mix(in srgb, var(--accent) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
  border-radius: 2px;
}

.tone-warn .bshud-card-title::before,
.tone-warn .bshud-bar-fill {
  background: #ffb454;
}

/* 入场：左栏从左边推入，右栏对称 */
.bshud-side.is-left .bshud-card {
  animation-name: bshud-in-left;
}

.bshud-side.is-right .bshud-card {
  animation-name: bshud-in-right;
}

@keyframes bshud-in {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: none; }
}

@keyframes bshud-in-left {
  from { opacity: 0; transform: translateX(-16px); }
  to { opacity: 1; transform: none; }
}

@keyframes bshud-in-right {
  from { opacity: 0; transform: translateX(16px); }
  to { opacity: 1; transform: none; }
}

@keyframes bshud-grow {
  from { width: 0; }
}

@keyframes bshud-pulse {
  50% { opacity: 0.35; }
}

/* 窄屏：只留标题，给画布让位置 */
@media (max-width: 1100px) {
  .bshud-side {
    width: clamp(180px, 26vw, 220px);
  }

  .bshud-title {
    font-size: 20px;
    letter-spacing: 0.14em;
  }

  .bshud-kpi-value {
    font-size: 24px;
  }
}

@media (max-width: 820px) {
  .bshud-side {
    display: none;
  }

  .bshud-top {
    grid-template-columns: 1fr auto;
  }

  .bshud-top-side.is-left {
    display: none;
  }
}
</style>