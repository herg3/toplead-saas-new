import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Tenant } from '@/types'
import { tenantApi } from '@/api'

export const useTenantStore = defineStore('tenant', () => {
  const currentTenant = ref<Tenant | null>(null)
  const tenantList = ref<Tenant[]>([])
  const loading = ref(false)

  const normalizeTenants = (payload: any): Tenant[] => {
    if (Array.isArray(payload)) return payload
    if (Array.isArray(payload?.list)) return payload.list
    if (Array.isArray(payload?.items)) return payload.items
    if (Array.isArray(payload?.data?.list)) return payload.data.list
    if (Array.isArray(payload?.data?.items)) return payload.data.items
    return []
  }

  // 当前选中的租户ID
  const currentTenantId = computed(() => currentTenant.value?.id || null)

  // 加载商户列表
  const loadTenants = async () => {
    if (Array.isArray(tenantList.value) && tenantList.value.length > 0) return
    
    loading.value = true
    try {
      const res = await tenantApi.getList({ pageSize: 1000, status: 1 })
      tenantList.value = normalizeTenants(res)
    } catch (e) {
      tenantList.value = []
      console.error('加载商户列表失败:', e)
    } finally {
      loading.value = false
    }
  }

  // 切换商户
  const switchTenant = (tenant: Tenant | null) => {
    currentTenant.value = tenant
    if (tenant) {
      localStorage.setItem('platform_current_tenant', JSON.stringify(tenant))
    } else {
      localStorage.removeItem('platform_current_tenant')
    }
  }

  // 清除选中的商户
  const clearTenant = () => {
    currentTenant.value = null
    localStorage.removeItem('platform_current_tenant')
  }

  // 初始化加载缓存的商户
  const init = () => {
    const cached = localStorage.getItem('platform_current_tenant')
    if (cached) {
      try {
        currentTenant.value = JSON.parse(cached)
      } catch (e) {
        // ignore
      }
    }
  }

  // 自动初始化
  init()

  return {
    currentTenant,
    currentTenantId,
    tenantList,
    loading,
    loadTenants,
    switchTenant,
    clearTenant,
  }
})
