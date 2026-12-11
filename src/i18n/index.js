import { createI18n } from 'vue-i18n'
import zhCN from './locales/zh-CN'
import enUS from './locales/en-US'
import zhTW from './locales/zh-TW'

// 语言清单同时喂给导航栏下拉，增删语言只改这里
export const LOCALES = [
  { value: 'zh-CN', label: '简体中文', short: '中' },
  { value: 'en-US', label: 'English', short: 'EN' },
  { value: 'zh-TW', label: '繁體中文', short: '繁' }
]

const STORAGE_KEY = 'app-locale'
const FALLBACK = 'zh-CN'

const readSaved = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return LOCALES.some((l) => l.value === saved) ? saved : FALLBACK
  } catch {
    return FALLBACK
  }
}

export const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: readSaved(),
  fallbackLocale: FALLBACK,
  messages: { 'zh-CN': zhCN, 'en-US': enUS, 'zh-TW': zhTW }
})

// 切语言：同步 html lang 与本地缓存，页面标题由 App 里的 watch 统一刷新
export function setLocale(value) {
  if (!LOCALES.some((l) => l.value === value)) return
  i18n.global.locale.value = value
  document.documentElement.lang = value
  try {
    localStorage.setItem(STORAGE_KEY, value)
  } catch {
    /* 隐私模式下写不了缓存，当作只在本次生效 */
  }
}

export const currentLocale = () => i18n.global.locale.value