import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { User } from '@/types'
import { authApi } from '@/api'
import router from '@/router'

export const useUserStore = defineStore('user', () => {
  // 状态
  const token = ref<string>('')
  const refreshToken = ref<string>('')
  const user = ref<User | null>(null)
  
  // 计算属性
  const isLoggedIn = computed(() => !!token.value && !!user.value)
  const userRole = computed(() => user.value?.role || '')
  
  // 设置登录信息
  function setLoginInfo(data: { accessToken: string; refreshToken: string; user: User }) {
    token.value = data.accessToken
    refreshToken.value = data.refreshToken
    user.value = data.user
  }
  
  // 登录
  async function login(phone: string, password: string) {
    const res = await authApi.login({ phone, password })
    setLoginInfo(res)
    return res
  }
  
  // 获取用户信息
  async function fetchUserInfo() {
    if (!token.value) return null
    try {
      const res = await authApi.getCurrentUser()
      user.value = res
      return res
    } catch {
      logout()
      return null
    }
  }
  
  // 退出登录
  function logout() {
    token.value = ''
    refreshToken.value = ''
    user.value = null
    router.push('/login')
  }
  
  // 检查权限
  function hasPermission(permission: string | string[]): boolean {
    if (!user.value) return false
    
    const permissions = Array.isArray(permission) ? permission : [permission]
    return permissions.includes(user.value.role)
  }
  
  return {
    token,
    refreshToken,
    user,
    isLoggedIn,
    userRole,
    setLoginInfo,
    login,
    fetchUserInfo,
    logout,
    hasPermission,
  }
}, {
  persist: {
    key: 'toplead-owner-user',
    storage: localStorage,
    paths: ['token', 'refreshToken', 'user'],
  },
})


