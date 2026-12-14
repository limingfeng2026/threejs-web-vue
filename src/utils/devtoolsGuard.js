// 生产环境拦截 F12 / 开发者工具快捷键与右键菜单，仅作劝退
const TOOL_KEYS = ['i', 'j', 'c']

export function setupDevtoolsGuard() {
  document.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase()
    const isDevtools = e.key === 'F12' || (e.ctrlKey && e.shiftKey && TOOL_KEYS.includes(k))
    if (isDevtools || (e.ctrlKey && k === 'u')) {
      e.preventDefault()
      e.stopPropagation()
    }
  }, true)

  document.addEventListener('contextmenu', (e) => e.preventDefault(), true)
}