import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useAppStore = defineStore('app', () => {
  // 侧边栏折叠状态
  const sidebarCollapsed = ref(false)
  
  // 面包屑
  const breadcrumbs = ref<{ title: string; path?: string }[]>([])
  
  // 切换侧边栏
  function toggleSidebar() {
    sidebarCollapsed.value = !sidebarCollapsed.value
  }
  
  // 设置面包屑
  function setBreadcrumbs(items: { title: string; path?: string }[]) {
    breadcrumbs.value = items
  }
  
  return {
    sidebarCollapsed,
    breadcrumbs,
    toggleSidebar,
    setBreadcrumbs,
  }
}, {
  persist: {
    key: 'toplead-owner-app',
    storage: localStorage,
    paths: ['sidebarCollapsed'],
  },
})
