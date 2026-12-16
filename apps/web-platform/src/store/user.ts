import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { PlatformUser } from '@/types'
import { authApi } from '@/api'

export const useUserStore = defineStore('platform-user', () => {
  // 状态 - 从 localStorage 初始化
  const token = ref<string>(localStorage.getItem('platform_token') || '')
  const user = ref<PlatformUser | null>(null)

  // 计算属性
  const isLoggedIn = computed(() => !!token.value && !!user.value)
  const isAdmin = computed(() => user.value?.role === 'PLATFORM')

  // 设置 Token
  const setToken = (tokenValue: string) => {
    token.value = tokenValue
    if (tokenValue) {
      localStorage.setItem('platform_token', tokenValue)
    } else {
      localStorage.removeItem('platform_token')
    }
  }

  // 设置用户信息
  const setUser = (userData: PlatformUser | null) => {
    user.value = userData
    if (userData) {
      localStorage.setItem('platform_user', JSON.stringify(userData))
    } else {
      localStorage.removeItem('platform_user')
    }
  }

  // 登录
  const login = async (username: string, password: string) => {
    const res = await authApi.login({ username, password })
    
    // 先存储 Token，再存储用户信息
    setToken(res.token)
    setUser(res.user)
    
    return res
  }

  // 退出登录
  const logout = async () => {
    try {
      await authApi.logout()
    } catch (e) {
      // ignore
    }
    setToken('')
    setUser(null)
  }

  // 从 localStorage 加载用户信息
  const loadUser = () => {
    const cachedToken = localStorage.getItem('platform_token')
    const cachedUser = localStorage.getItem('platform_user')
    
    if (cachedToken) {
      token.value = cachedToken
    }
    
    if (cachedUser) {
      try {
        user.value = JSON.parse(cachedUser)
      } catch (e) {
        console.error('[P端 Store] 解析用户缓存失败')
      }
    }
  }

  // 初始化时加载
  loadUser()

  return {
    // 状态
    token,
    user,
    // 计算属性
    isLoggedIn,
    isAdmin,
    // 方法
    setToken,
    setUser,
    login,
    logout,
    loadUser,
  }
})
