<template>
  <transition name="lo-fade">
    <div v-if="visible" class="loading-overlay">
      <!-- 背景网格 + 扫描线，制造纵深 -->
      <div class="lo-grid"></div>
      <div class="lo-scan"></div>
      <i class="lo-corner tl"></i>
      <i class="lo-corner tr"></i>
      <i class="lo-corner bl"></i>
      <i class="lo-corner br"></i>

      <!-- 主标题 + 两侧头粗尾细的分割线 -->
      <div v-if="title" class="lo-headline">
        <i class="lo-line is-left"></i>
        <h1 class="lo-main-title">{{ title }}</h1>
        <i class="lo-line is-right"></i>
      </div>

      <!-- 中心环形进度 -->
      <div class="lo-core">
        <svg class="lo-ring" viewBox="0 0 140 140">
          <circle class="lo-ring-track" cx="70" cy="70" r="58" />
          <circle class="lo-ring-fill" cx="70" cy="70" r="58" :style="{ strokeDashoffset: dashOffset }" />
        </svg>
        <span class="lo-spin"></span>
        <span class="lo-spin-inner"></span>
        <div class="lo-percent">
          {{ percent }}<i>%</i>
        </div>
      </div>

      <div v-if="text" class="lo-title">{{ text }}</div>
      <div class="lo-bar">
        <span :style="{ width: percent + '%' }"></span>
      </div>
      <div v-if="subText" class="lo-sub">{{ subText }}</div>
    </div>
  </transition>
</template>

<script>
// 圆环周长：2πr，r = 58
const CIRCUMFERENCE = 2 * Math.PI * 58

export default {
  name: 'LoadingOverlay',
  props: {
    visible: {
      type: Boolean,
      default: false
    },
    // 0 ~ 100
    progress: {
      type: Number,
      default: 0
    },
    // 主标题，传空字符串则不显示标题和两侧装饰线
    title: {
      type: String,
      default: '资产管理三维可视化'
    },
    text: {
      type: String,
      default: ''
    },
    subText: {
      type: String,
      default: ''
    }
  },
  computed: {
    percent() {
      return Math.max(0, Math.min(100, Math.round(this.progress || 0)))
    },
    dashOffset() {
      return CIRCUMFERENCE * (1 - this.percent / 100)
    }
  }
}
</script>

<style lang="scss" scoped>
.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  // 视觉重心往上提一档，别让标题离顶太远
  padding-bottom: 72px;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 46%, rgba(94, 185, 212, 0.08), transparent 58%),
    #08111a;
}

/* 网格底纹，中心淡出 */
.lo-grid {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-image:
    linear-gradient(rgba(94, 185, 212, 0.07) 1px, transparent 1px),
    linear-gradient(90deg, rgba(94, 185, 212, 0.07) 1px, transparent 1px);
  background-size: 36px 36px;
  mask-image: radial-gradient(circle at 50% 50%, rgba(0, 0, 0, 0.9), transparent 72%);
  -webkit-mask-image: radial-gradient(circle at 50% 50%, rgba(0, 0, 0, 0.9), transparent 72%);
}

/* 上下扫过的光带 */
.lo-scan {
  position: absolute;
  left: 0;
  width: 100%;
  height: 120px;
  background: linear-gradient(180deg, transparent, rgba(94, 185, 212, 0.12), transparent);
  animation: lo-scan 4.5s linear infinite;
}

@keyframes lo-scan {
  0% {
    transform: translateY(-140px);
  }

  100% {
    transform: translateY(calc(100vh + 140px));
  }
}

/* 四角装饰 */
.lo-corner {
  position: absolute;
  width: 26px;
  height: 26px;
  border: 2px solid rgba(94, 185, 212, 0.55);

  &.tl {
    top: 18px;
    left: 18px;
    border-right: none;
    border-bottom: none;
  }

  &.tr {
    top: 18px;
    right: 18px;
    border-left: none;
    border-bottom: none;
  }

  &.bl {
    bottom: 18px;
    left: 18px;
    border-right: none;
    border-top: none;
  }

  &.br {
    right: 18px;
    bottom: 18px;
    border-left: none;
    border-top: none;
  }
}

/* 主标题：左右各一条装饰线，靠文字一端粗、往外收成尖 */
.lo-headline {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 50px;
}

.lo-main-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 5px;
  color: #eafcff;
  white-space: nowrap;
  text-shadow: 0 0 18px rgba(94, 185, 212, 0.55);
}

.lo-line {
  width: 118px;
  height: 4px;
  background: linear-gradient(90deg, rgba(94, 185, 212, 0), rgba(94, 185, 212, 0.95));
  filter: drop-shadow(0 0 4px rgba(94, 185, 212, 0.5));

  // 左线：右端满高贴文字，左端收成尖
  &.is-left {
    clip-path: polygon(0 50%, 100% 0, 100% 100%);
  }

  // 右线：左端满高贴文字，右端收成尖
  &.is-right {
    background: linear-gradient(90deg, rgba(94, 185, 212, 0.95), rgba(94, 185, 212, 0));
    clip-path: polygon(0 0, 0 100%, 100% 50%);
  }
}

/* 中心圆环 */
.lo-core {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 140px;
  height: 140px;
}

.lo-ring {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.lo-ring-track {
  fill: none;
  stroke: rgba(94, 185, 212, 0.14);
  stroke-width: 3;
}

.lo-ring-fill {
  fill: none;
  stroke: #5eb9d4;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-dasharray: 364.42;
  transition: stroke-dashoffset 0.35s ease;
  filter: drop-shadow(0 0 6px rgba(94, 185, 212, 0.75));
}

/* 外圈虚线旋转 */
.lo-spin {
  position: absolute;
  width: 140px;
  height: 140px;
  border: 1px dashed rgba(94, 185, 212, 0.3);
  border-radius: 50%;
  animation: lo-rotate 9s linear infinite;
}

.lo-spin-inner {
  position: absolute;
  width: 166px;
  height: 166px;
  border: 1px solid rgba(94, 185, 212, 0.12);
  border-top-color: rgba(94, 185, 212, 0.55);
  border-radius: 50%;
  animation: lo-rotate 2.4s linear infinite reverse;
}

@keyframes lo-rotate {
  100% {
    transform: rotate(360deg);
  }
}

.lo-percent {
  font-family: Consolas, Menlo, monospace;
  font-size: 30px;
  font-weight: 600;
  line-height: 1;
  color: #eafcff;
  text-shadow: 0 0 12px rgba(94, 185, 212, 0.6);

  i {
    margin-left: 2px;
    font-size: 13px;
    font-style: normal;
    color: #9fd6e6;
  }
}

.lo-title {
  margin-top: 30px;
  font-size: 14px;
  letter-spacing: 2px;
  color: #a8d2e0;
}

.lo-bar {
  position: relative;
  width: 268px;
  height: 3px;
  // 圆环外还有一圈 166px 的旋转装饰，视觉上贴着环底，所以留 34px
  margin-top: 12px;
  overflow: hidden;
  background: rgba(94, 185, 212, 0.12);

  span {
    position: relative;
    display: block;
    height: 100%;
    background: linear-gradient(90deg, #3f8aa8, #a8e2f2);
    box-shadow: 0 0 10px rgba(94, 185, 212, 0.8);
    transition: width 0.35s ease;

    // 进度条上的流光
    &::after {
      position: absolute;
      top: 0;
      right: 0;
      width: 60px;
      height: 100%;
      content: '';
      background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.85));
      animation: lo-flow 1.4s linear infinite;
    }
  }
}

@keyframes lo-flow {
  0% {
    transform: translateX(-60px);
  }

  100% {
    transform: translateX(60px);
  }
}

.lo-sub {
  margin-top: 10px;
  font-size: 12px;
  letter-spacing: 1px;
  color: #5d7a92;
  // 进度细节是单行的，别让它换行抖高度
  white-space: nowrap;
}

.lo-fade-enter-active,
.lo-fade-leave-active {
  transition: opacity 0.5s ease;
}

.lo-fade-enter,
.lo-fade-leave-to {
  opacity: 0;
}

// 窄屏收一收标题和装饰线，别顶到两边
@media (max-width: 720px) {
  .lo-headline {
    gap: 12px;
  }

  .lo-main-title {
    font-size: 16px;
    letter-spacing: 3px;
  }

  .lo-line {
    width: 60px;
    height: 5px;
  }
}
</style>