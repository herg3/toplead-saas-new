<template>
  <div class="layout-container">
    <!-- 侧边栏 -->
    <aside class="layout-sidebar" :class="{ collapsed: isCollapsed }">
      <div class="logo">
        <span v-if="!isCollapsed">跃顶平台</span>
        <span v-else>P</span>
      </div>
      <el-menu
        :default-active="activeMenu"
        class="menu"
        background-color="#1a1a1a"
        text-color="#a0a0a0"
        active-text-color="#d4af37"
        :collapse="isCollapsed"
        router
      >
        <el-menu-item index="/dashboard">
          <el-icon><DataBoard /></el-icon>
          <template #title>平台概览</template>
        </el-menu-item>
        
        <el-sub-menu index="tenant-menu">
          <template #title>
            <el-icon><OfficeBuilding /></el-icon>
            <span>商户管理</span>
          </template>
          <el-menu-item index="/tenant">商户列表</el-menu-item>
          <el-menu-item index="/tenant/application">
            入驻申请
            <el-badge v-if="pendingApplications > 0" :value="pendingApplications" class="badge" />
          </el-menu-item>
        </el-sub-menu>
        
        <el-menu-item index="/user">
          <el-icon><User /></el-icon>
          <template #title>用户管理</template>
        </el-menu-item>

        <el-menu-item index="/digital-assets">
          <el-icon><Collection /></el-icon>
          <template #title>数字资产管理</template>
        </el-menu-item>

        <el-menu-item index="/course-group-report">
          <el-icon><TrendCharts /></el-icon>
          <template #title>课程拼团报表</template>
        </el-menu-item>

        <el-menu-item index="/agreement">
          <el-icon><DocumentChecked /></el-icon>
          <template #title>协议管理</template>
        </el-menu-item>

        <el-menu-item index="/theme-audit">
          <el-icon><Picture /></el-icon>
          <template #title>
            内容审核
            <el-badge v-if="pendingAudits > 0" :value="pendingAudits" class="badge" />
          </template>
        </el-menu-item>
        
        <el-sub-menu index="subscription-menu">
          <template #title>
            <el-icon><Ticket /></el-icon>
            <span>订阅管理</span>
          </template>
          <el-menu-item index="/subscription">订阅记录</el-menu-item>
          <el-menu-item index="/subscription/plan">套餐设置</el-menu-item>
        </el-sub-menu>
        
        <el-menu-item index="/finance">
          <el-icon><Money /></el-icon>
          <template #title>平台财务</template>
        </el-menu-item>
        
        <el-menu-item index="/audit-log">
          <el-icon><Document /></el-icon>
          <template #title>审计日志</template>
        </el-menu-item>
        
        <el-menu-item index="/system">
          <el-icon><Setting /></el-icon>
          <template #title>系统设置</template>
        </el-menu-item>
      </el-menu>
    </aside>

    <!-- 主内容区 -->
    <main class="layout-main">
      <!-- 顶部栏 -->
      <header class="layout-header">
        <div class="header-left">
          <el-icon class="collapse-btn" @click="toggleCollapse">
            <Fold v-if="!isCollapsed" />
            <Expand v-else />
          </el-icon>
          <el-breadcrumb separator="/">
            <el-breadcrumb-item :to="{ path: '/' }">首页</el-breadcrumb-item>
            <el-breadcrumb-item v-if="currentRoute.meta?.title">
              {{ currentRoute.meta.title }}
            </el-breadcrumb-item>
          </el-breadcrumb>
        </div>
        <div class="header-right">
          <!-- 商户切换选择器 -->
          <div class="tenant-selector">
            <el-select
              v-model="selectedTenantId"
              placeholder="选择商户查看"
              clearable
              filterable
              :teleported="false"
              style="width: 200px;"
              @change="handleTenantChange"
            >
              <el-option
                v-for="tenant in tenantStore.tenantList"
                :key="tenant.id"
                :label="tenant.name"
                :value="tenant.id"
              />
            </el-select>
            <el-tag v-if="tenantStore.currentTenant" type="warning" size="small" style="margin-left: 8px;">
              模拟查看中
            </el-tag>
          </div>
          
          <el-dropdown @command="handleCommand">
            <span class="user-info">
              <el-avatar :size="32" icon="UserFilled" />
              <span class="username">{{ userStore.user?.username || '管理员' }}</span>
              <el-icon><ArrowDown /></el-icon>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="profile">个人信息</el-dropdown-item>
                <el-dropdown-item command="password">修改密码</el-dropdown-item>
                <el-dropdown-item divided command="logout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>

      <!-- 内容区 -->
      <div class="layout-content">
        <router-view />
      </div>
    </main>
    <el-dialog v-model="passwordDialogVisible" title="修改密码" width="420px">
      <el-form ref="passwordFormRef" :model="passwordForm" :rules="passwordRules" label-width="100px">
        <el-form-item label="当前密码" prop="currentPassword">
          <el-input v-model="passwordForm.currentPassword" type="password" show-password />
        </el-form-item>
        <el-form-item label="新密码" prop="newPassword">
          <el-input v-model="passwordForm.newPassword" type="password" show-password />
        </el-form-item>
        <el-form-item label="确认密码" prop="confirmPassword">
          <el-input v-model="passwordForm.confirmPassword" type="password" show-password @keyup.enter="handleChangePassword" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="passwordDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="passwordSaving" @click="handleChangePassword">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/store/user'
import { useTenantStore } from '@/store/tenant'
import { authApi, themeAuditApi, tenantApi } from '@/api'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import type { Tenant } from '@/types'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const tenantStore = useTenantStore()

const isCollapsed = ref(false)
const pendingAudits = ref(0)
const pendingApplications = ref(0)
const selectedTenantId = ref<number | null>(tenantStore.currentTenantId)

const passwordDialogVisible = ref(false)
const passwordSaving = ref(false)
const passwordFormRef = ref<FormInstance>()
const passwordForm = ref({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
})

const validateConfirmPassword = (_rule: unknown, value: string, callback: (error?: Error) => void) => {
  if (value !== passwordForm.value.newPassword) {
    callback(new Error('两次输入的新密码不一致'))
    return
  }
  callback()
}

const passwordRules: FormRules = {
  currentPassword: [{ required: true, message: '请输入当前密码', trigger: 'blur' }],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, message: '新密码至少6位', trigger: 'blur' },
  ],
  confirmPassword: [
    { required: true, message: '请确认新密码', trigger: 'blur' },
    { validator: validateConfirmPassword, trigger: 'blur' },
  ],
}

const resetPasswordForm = () => {
  passwordForm.value = { currentPassword: '', newPassword: '', confirmPassword: '' }
  passwordFormRef.value?.clearValidate()
}

const handleChangePassword = async () => {
  const valid = await passwordFormRef.value?.validate().catch(() => false)
  if (!valid) return

  passwordSaving.value = true
  try {
    await authApi.changePassword({
      currentPassword: passwordForm.value.currentPassword,
      newPassword: passwordForm.value.newPassword,
    })
    ElMessage.success('密码修改成功，请重新登录')
    passwordDialogVisible.value = false
    resetPasswordForm()
    userStore.logout()
    tenantStore.clearTenant()
    router.push('/login')
  } finally {
    passwordSaving.value = false
  }
}

const activeMenu = computed(() => route.path)
const currentRoute = computed(() => route)

const toggleCollapse = () => {
  isCollapsed.value = !isCollapsed.value
}

const handleCommand = (command: string) => {
  if (command === 'logout') {
    userStore.logout()
    tenantStore.clearTenant()
    router.push('/login')
  } else if (command === 'profile') {
    // TODO: 打开个人信息弹窗
  } else if (command === 'password') {
    resetPasswordForm()
    passwordDialogVisible.value = true
  }
}

const handleTenantChange = (tenantId: number | null) => {
  if (tenantId) {
    const tenant = tenantStore.tenantList.find(t => t.id === tenantId)
    tenantStore.switchTenant(tenant || null)
  } else {
    tenantStore.clearTenant()
  }
}

// 监听 store 变化同步到本地选中状态
watch(() => tenantStore.currentTenantId, (val) => {
  selectedTenantId.value = val
})

const loadPendingCounts = async () => {
  try {
    const [auditCount, applications] = await Promise.all([
      themeAuditApi.getPendingCount(),
      tenantApi.getApplications({ status: 0 }),
    ])
    pendingAudits.value = auditCount
    pendingApplications.value = applications.total
  } catch (e) {
    // ignore
  }
}

onMounted(() => {
  loadPendingCounts()
  tenantStore.loadTenants()
})
</script>

<style scoped lang="scss">
.tenant-selector {
  display: flex;
  align-items: center;
  margin-right: 20px;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  
  .username {
    font-size: 14px;
    color: var(--text-primary);
  }
}

.badge {
  margin-left: 8px;
}

:deep(.el-menu) {
  border-right: none;
}

:deep(.el-menu-item),
:deep(.el-sub-menu__title) {
  height: 48px;
  line-height: 48px;
}

:deep(.el-menu-item.is-active) {
  background: rgba(212, 175, 55, 0.1) !important;
}
</style>

