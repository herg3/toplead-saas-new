<template>
  <div class="layout">
    <!-- 侧边栏 -->
    <aside class="sidebar" :class="{ collapsed: appStore.sidebarCollapsed }">
      <!-- Logo -->
      <div class="sidebar-logo" @click="router.push('/dashboard')">
        <div class="logo-icon">T</div>
        <span class="logo-text" v-show="!appStore.sidebarCollapsed">TOPLEAD</span>
      </div>
      
      <!-- 菜单 -->
      <el-menu
        :default-active="activeMenuItem"
        :default-openeds="defaultOpeneds"
        :collapse="appStore.sidebarCollapsed"
        :collapse-transition="false"
        :unique-opened="true"
        background-color="transparent"
        text-color="#666666"
        active-text-color="#9A8B5A"
        router
      >
        <template v-for="group in groupedMenuRoutes" :key="group.key">
          <el-menu-item
            v-if="group.children.length === 1"
            :index="menuIndex(group.children[0])"
          >
            <el-icon><component :is="iconMap[group.icon] || Grid" /></el-icon>
            <template #title>{{ group.children[0].meta?.title || group.title }}</template>
          </el-menu-item>

          <el-sub-menu v-else :index="group.key">
            <template #title>
              <el-icon><component :is="iconMap[group.icon] || Grid" /></el-icon>
              <span>{{ group.title }}</span>
            </template>
            <el-menu-item
              v-for="child in group.children"
              :key="child.path"
              :index="menuIndex(child)"
            >
              <el-icon><component :is="iconMap[child.meta?.icon as string] || User" /></el-icon>
              <template #title>{{ child.meta?.title }}</template>
            </el-menu-item>
          </el-sub-menu>
        </template>
      </el-menu>
    </aside>
    
    <!-- 主内容区 -->
    <div class="main-container" :class="{ collapsed: appStore.sidebarCollapsed }">
      <!-- 顶部导航 -->
      <header class="header">
        <div class="header-left">
          <el-icon class="collapse-btn" @click="appStore.toggleSidebar">
            <Fold v-if="!appStore.sidebarCollapsed" />
            <Expand v-else />
          </el-icon>
          
          <!-- 面包屑 -->
          <el-breadcrumb separator="/">
            <el-breadcrumb-item :to="{ path: '/dashboard' }">首页</el-breadcrumb-item>
            <el-breadcrumb-item v-if="currentRoute.meta?.title">
              {{ currentRoute.meta.title }}
            </el-breadcrumb-item>
          </el-breadcrumb>
        </div>
        
        <div class="header-right">
          <!-- 门店切换 -->
          <el-select
            v-if="storeList.length > 0"
            v-model="currentStoreId"
            size="small"
            class="store-select"
            placeholder="选择门店"
            @change="handleStoreChange"
          >
            <el-option v-for="s in storeList" :key="s.id" :label="s.name" :value="s.id" />
          </el-select>

          <!-- 通知 -->
          <el-badge :value="3" :max="99" class="notification-badge">
            <el-icon class="header-icon"><Bell /></el-icon>
          </el-badge>
          
          <!-- 用户信息 -->
          <el-dropdown trigger="click" @command="handleCommand">
            <div class="user-info">
              <el-avatar :size="32" :src="userAvatarUrl">
                {{ userStore.user?.nickname?.charAt(0) || 'U' }}
              </el-avatar>
              <span class="user-name">{{ userStore.user?.nickname || '管理员' }}</span>
              <el-icon><ArrowDown /></el-icon>
            </div>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="profile">
                  <el-icon><User /></el-icon>个人中心
                </el-dropdown-item>
                <el-dropdown-item command="settings">
                  <el-icon><Setting /></el-icon>系统设置
                </el-dropdown-item>
                <el-dropdown-item divided command="logout">
                  <el-icon><SwitchButton /></el-icon>退出登录
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>
      
      <!-- 内容区域 -->
      <main class="content">
        <router-view v-slot="{ Component }">
          <keep-alive :include="cachedViews">
            <component :is="Component" />
          </keep-alive>
        </router-view>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import { useUserStore, useAppStore } from '@/store'
import { getMenuRoutes } from '@/router'
import { settingsApi, storeApi } from '@/api'
import type { StoreItem } from '@/api'
import { ElMessageBox } from 'element-plus'
import {
  Fold,
  Expand,
  Bell,
  ArrowDown,
  User,
  Setting,
  SwitchButton,
  DataAnalysis,
  Calendar,
  Avatar,
  ShoppingCart,
  Money,
  Brush,
  Ticket,
  ChatDotSquare,
  Document,
  Grid,
  Present,
} from '@element-plus/icons-vue'
import { resolvePublicAssetUrl, resolveSignedUploadUrl } from '@/utils/signed-upload-url'

// 图标映射
const iconMap: Record<string, any> = {
  DataAnalysis,
  User,
  Calendar,
  Avatar,
  ShoppingCart,
  Money,
  Brush,
  Setting,
  Ticket,
  ChatDotSquare,
  Document,
  Grid,
  Present,
}

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const appStore = useAppStore()
const userAvatarUrl = ref('')

type MenuGroupConfig = {
  key: string
  title: string
  icon: string
  paths: string[]
}

type MenuGroup = MenuGroupConfig & {
  children: RouteRecordRaw[]
}

const menuGroupConfigs: MenuGroupConfig[] = [
  {
    key: 'group-home',
    title: '首页',
    icon: 'DataAnalysis',
    paths: ['dashboard'],
  },
  {
    key: 'group-member',
    title: '会员与顾客',
    icon: 'User',
    paths: ['member', 'customer', 'card', 'training-record'],
  },
  {
    key: 'group-course',
    title: '课程与教练',
    icon: 'Calendar',
    paths: ['course', 'schedule-rules', 'schedule-dashboard', 'coach', 'coach/profile-audit', 'coach/schedule-change-requests'],
  },
  {
    key: 'group-marketing',
    title: '营销运营',
    icon: 'Ticket',
    paths: ['coupon', 'activity'],
  },
  {
    key: 'group-finance',
    title: '订单财务',
    icon: 'Money',
    paths: ['order', 'finance', 'withdraw'],
  },
  {
    key: 'group-settings',
    title: '店铺配置',
    icon: 'Setting',
    paths: ['theme', 'service', 'settings', 'feedback'],
  },
]

const tenantFeatures = ref<Record<string, boolean>>({
  mallEnabled: true,
  scheduleExportEnabled: true,
  trainingPlanEnabled: true,
  activityEnabled: true,
  courseGroupEnabled: true,
})

// 菜单路由
const allMenuRoutes = getMenuRoutes()
const menuRoutes = computed(() =>
  allMenuRoutes.filter((item) => {
    const feature = item.meta?.feature as string | undefined
    if (feature && tenantFeatures.value[feature] !== true) return false
    const roles = item.meta?.roles as string[] | undefined
    if (roles && roles.length > 0 && !userStore.hasPermission(roles)) return false
    return true
  })
)

const menuIndex = (routeItem: RouteRecordRaw) => `/${routeItem.path}`

const groupedMenuRoutes = computed<MenuGroup[]>(() => {
  const routeMap = new Map(menuRoutes.value.map((item) => [item.path, item]))
  const assignedPaths = new Set(menuGroupConfigs.flatMap((group) => group.paths))
  const groups = menuGroupConfigs
    .map((group) => ({
      ...group,
      children: group.paths.map((path) => routeMap.get(path)).filter(Boolean) as RouteRecordRaw[],
    }))
    .filter((group) => group.children.length > 0)

  const ungroupedRoutes = menuRoutes.value.filter((item) => !assignedPaths.has(item.path))
  if (ungroupedRoutes.length > 0) {
    groups.push({
      key: 'group-other',
      title: '其他',
      icon: 'Grid',
      paths: ungroupedRoutes.map((item) => item.path),
      children: ungroupedRoutes,
    })
  }

  return groups
})

// 当前激活菜单
const activeMenuItem = computed(() => {
  const currentPath = route.path.replace(/\/$/, '')
  const routeIndexes = menuRoutes.value.map(menuIndex)
  if (routeIndexes.includes(currentPath)) {
    return currentPath
  }

  const matchedParent = routeIndexes
    .filter((item) => currentPath.startsWith(`${item}/`))
    .sort((a, b) => b.length - a.length)[0]

  return matchedParent || '/' + currentPath.split('/')[1]
})

const defaultOpeneds = computed(() => {
  if (appStore.sidebarCollapsed) return []

  return groupedMenuRoutes.value
    .filter((group) => group.children.length > 1)
    .filter((group) =>
      group.children.some((child) => {
        const index = menuIndex(child)
        return activeMenuItem.value === index || activeMenuItem.value.startsWith(`${index}/`)
      })
    )
    .map((group) => group.key)
})

// 当前路由
const currentRoute = computed(() => route)

// 缓存的视图
const cachedViews = ref(['Dashboard', 'Member', 'Course', 'Coach', 'Order', 'Finance'])

watch(
  () => userStore.user?.avatar,
  async (avatar) => {
    try {
      userAvatarUrl.value = await resolveSignedUploadUrl(avatar, '')
    } catch {
      userAvatarUrl.value = resolvePublicAssetUrl(avatar, '')
    }
  },
  { immediate: true }
)

// 处理下拉菜单命令
const loadTenantFeatures = async () => {
  try {
    const settings = await settingsApi.getSettings() as any
    const tenant = settings?.tenant || settings || {}
    tenantFeatures.value = {
      mallEnabled: tenant.mallEnabled === true,
      scheduleExportEnabled: tenant.scheduleExportEnabled === true,
      trainingPlanEnabled: tenant.trainingPlanEnabled === true,
      activityEnabled: tenant.activityEnabled === true,
      courseGroupEnabled: tenant.courseGroupEnabled !== false,
    }
    const feature = route.meta?.feature as string | undefined
    if (feature && tenantFeatures.value[feature] === false) {
      router.replace('/dashboard')
    }
  } catch (error) {
    console.error('load tenant features failed', error)
  }
}

watch(
  () => route.meta?.feature,
  (feature) => {
    if (feature && tenantFeatures.value[String(feature)] === false) {
      router.replace('/dashboard')
    }
  }
)

const CURRENT_STORE_KEY = 'toplead-current-store-id'
const storeList = ref<StoreItem[]>([])
const currentStoreId = ref<number | undefined>(undefined)

const loadStores = async () => {
  try {
    const list = await storeApi.list()
    storeList.value = Array.isArray(list) ? list : []
    const saved = Number(localStorage.getItem(CURRENT_STORE_KEY) || 0)
    const matched = storeList.value.find((s) => s.id === saved)
    currentStoreId.value = matched?.id ?? storeList.value[0]?.id
    if (currentStoreId.value) {
      localStorage.setItem(CURRENT_STORE_KEY, String(currentStoreId.value))
    }
  } catch (e) {
    console.error('loadStores failed', e)
  }
}

const handleStoreChange = (id: number) => {
  localStorage.setItem(CURRENT_STORE_KEY, String(id))
}

onMounted(() => {
  loadTenantFeatures()
  loadStores()
})

const handleCommand = (command: string) => {
  switch (command) {
    case 'profile':
      router.push('/settings?tab=password')
      break
    case 'settings':
      router.push('/settings')
      break
    case 'logout':
      ElMessageBox.confirm('确定要退出登录吗？', '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning',
      }).then(() => {
        userStore.logout()
      })
      break
  }
}
</script>

<style lang="scss" scoped>
@use '@/styles/variables.scss' as *;

.layout {
  display: flex;
  min-height: 100vh;
}

// 侧边栏
.sidebar {
  position: fixed;
  left: 0;
  top: 0;
  bottom: 0;
  width: $sidebar-width;
  background-color: $color-bg-card;
  border-right: 1px solid $color-border;
  transition: width 0.3s ease;
  z-index: 100;
  display: flex;
  flex-direction: column;
  
  &.collapsed {
    width: $sidebar-collapsed-width;
    
    .logo-text {
      display: none;
    }
  }
}

.sidebar-logo {
  height: $header-height;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 $spacing-md;
  cursor: pointer;
  border-bottom: 1px solid $color-border;
  
  .logo-icon {
    width: 36px;
    height: 36px;
    background-color: $color-primary;
    color: #fff;
    border-radius: $radius-md;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 20px;
    font-weight: 700;
    flex-shrink: 0;
  }
  
  .logo-text {
    margin-left: $spacing-sm;
    font-size: 18px;
    font-weight: 600;
    color: $color-primary;
    letter-spacing: 0.1em;
  }
}

.el-menu {
  border-right: none;
  padding: $spacing-md 0;
  flex: 1;
  overflow-y: auto;
  
  .el-menu-item {
    margin: 4px $spacing-sm;
    border-radius: $radius-md;
    
    &.is-active {
      background-color: rgba($color-primary, 0.1);
    }
    
    &:hover {
      background-color: rgba($color-primary, 0.05);
    }
  }

  :deep(.el-sub-menu__title) {
    margin: 4px $spacing-sm;
    border-radius: $radius-md;

    &:hover {
      background-color: rgba($color-primary, 0.05);
    }
  }

  :deep(.el-sub-menu.is-active > .el-sub-menu__title) {
    color: $color-primary;
    background-color: rgba($color-primary, 0.08);
  }

  :deep(.el-sub-menu .el-menu-item) {
    min-width: 0;
    margin-left: $spacing-lg;
  }
}

// 主内容区
.main-container {
  flex: 1;
  margin-left: $sidebar-width;
  transition: margin-left 0.3s ease;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  
  &.collapsed {
    margin-left: $sidebar-collapsed-width;
  }
}

// 顶部导航
.header {
  height: $header-height;
  background-color: $color-bg-card;
  border-bottom: 1px solid $color-border;
  padding: 0 $spacing-lg;
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: sticky;
  top: 0;
  z-index: 99;
}

.header-left {
  display: flex;
  align-items: center;
  gap: $spacing-md;
}

.collapse-btn {
  font-size: 20px;
  cursor: pointer;
  color: $color-text-secondary;
  
  &:hover {
    color: $color-primary;
  }
}

.header-right {
  display: flex;
  align-items: center;
  gap: $spacing-lg;
}

.notification-badge {
  cursor: pointer;
  
  .header-icon {
    font-size: 20px;
    color: $color-text-secondary;
    
    &:hover {
      color: $color-primary;
    }
  }
}

.user-info {
  display: flex;
  align-items: center;
  gap: $spacing-sm;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: $radius-md;
  
  &:hover {
    background-color: $color-bg-page;
  }
  
  .user-name {
    font-size: 14px;
    color: $color-text-primary;
  }
  
  .el-icon {
    font-size: 12px;
    color: $color-text-tertiary;
  }
}

// 内容区域
.content {
  flex: 1;
  padding: $spacing-lg;
  background-color: $color-bg-page;
  overflow: auto;
}
</style>

