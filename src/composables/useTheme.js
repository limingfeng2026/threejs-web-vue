import { ref } from 'vue'

const STORAGE_KEY = 'app-theme'
const DARK_CLASS = 'dark'
const RIPPLE_MS = 640

// 模块级单例状态，整站共享
const isDark = ref(false)

const applyTheme = (dark) => {
  document.documentElement.classList.toggle(DARK_CLASS, dark)
}

const initTheme = () => {
  const saved = localStorage.getItem(STORAGE_KEY)
  // 默认浅色
  isDark.value = saved === 'dark'
  applyTheme(isDark.value)
}

let switching = false

// 降级方案：没有 View Transitions 的浏览器（或没拿到点击坐标）就走一次柔和的明暗交替
const flashTransition = () => {
  const app = document.getElementById('app')
  if (!app || typeof app.animate !== 'function') return
  app.animate(
    [{ opacity: 1 }, { opacity: 0.18 }, { opacity: 1 }],
    { duration: 320, easing: 'ease-in-out' },
  )
}

/**
 * 切换主题
 * @param {{x:number,y:number}} [origin] 动画圆心（一般传主题按钮中心），不传就降级为淡入淡出
 */
const toggleTheme = (origin) => {
  const next = !isDark.value

  const commit = () => {
    isDark.value = next
    localStorage.setItem(STORAGE_KEY, next ? 'dark' : 'light')
    applyTheme(next)
  }

  // 连点保护：动画没结束再来一次就直接切，避免堆叠出一串快照
  if (switching) {
    commit()
    return
  }

  const canViewTransition = typeof document.startViewTransition === 'function'
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (!canViewTransition || !origin || reduceMotion) {
    commit()
    if (!reduceMotion) flashTransition()
    return
  }

  switching = true
  const transition = document.startViewTransition(commit)

  // 以点击处为圆心，半径取到屏幕四角最远的那一个，保证新主题能盖满整屏
  const radius = Math.hypot(
    Math.max(origin.x, window.innerWidth - origin.x),
    Math.max(origin.y, window.innerHeight - origin.y),
  )

  transition.ready
    .then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${origin.x}px ${origin.y}px)`,
            `circle(${radius}px at ${origin.x}px ${origin.y}px)`,
          ],
        },
        {
          duration: RIPPLE_MS,
          easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
          // 把动画直接作用在新主题快照上，等于从点击点"铺开"一层新配色
          pseudoElement: '::view-transition-new(root)',
        },
      )
    })
    .catch(() => {})
    .finally(() => {
      switching = false
    })
}

// 模块加载即按本地偏好初始化
initTheme()

export function useTheme() {
  return { isDark, toggleTheme }
}
