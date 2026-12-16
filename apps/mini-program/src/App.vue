<script setup lang="ts">
import { onHide, onLaunch, onShow } from '@dcloudio/uni-app'
import { getPublicTheme } from './services/theme-service'
import { useThemeStore } from './store/theme'
import { useUserStore } from './store/user'
import { applySharedTenant } from './utils/share'

const userStore = useUserStore()
const themeStore = useThemeStore()

function ensureTenantSelected() {
  const tenantId = Number(uni.getStorageSync('tenantId') || 0)
  if (tenantId > 0) return

  const pages = getCurrentPages()
  const currentRoute = pages[pages.length - 1]?.route || ''
  const allowWithoutTenant = [
    'pages/tenant-select/index',
    'pages/tenant-apply/index',
  ]

  if (allowWithoutTenant.includes(currentRoute)) return

  uni.reLaunch({ url: '/pages/tenant-select/index' })
}

async function loadThemeFromTenant() {
  const tenantId = Number(uni.getStorageSync('tenantId') || 0)
  if (tenantId > 0) {
    await getPublicTheme(tenantId)
    return
  }
  themeStore.applyTheme(themeStore.themeConfig)
}

onLaunch((options: any) => {
  applySharedTenant(options?.query)
  userStore.restoreFromStorage()
  setTimeout(ensureTenantSelected, 0)
})

onShow((options: any) => {
  applySharedTenant(options?.query)
  ensureTenantSelected()
  loadThemeFromTenant().catch((error) => {
    console.error('loadThemeFromTenant failed', error)
    themeStore.applyTheme(themeStore.themeConfig)
  })
})

onHide(() => {})
</script>

<style lang="scss">
@import './styles/variables.scss';
</style>
