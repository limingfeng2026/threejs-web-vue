import { ref } from 'vue'

/**
 * 列表页与右侧分类菜单之间的共享状态
 * header 搜索框写 keyword，列表页读；菜单点分类写 target，列表页消费后滚动过去
 */
export const keyword = ref('')
export const activeCategory = ref('')

const scrollTarget = ref('')

/** 菜单点击：请求列表滚到某个分类 */
export function requestCategoryScroll(id) {
  scrollTarget.value = id
}

/** 列表页消费一次请求，避免重复滚动 */
export function takeCategoryScroll() {
  const id = scrollTarget.value
  scrollTarget.value = ''
  return id
}

export const scrollRequest = scrollTarget
