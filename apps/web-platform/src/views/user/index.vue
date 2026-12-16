<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h3 class="page-title">{{ selectedTenant ? selectedTenant.name : '用户管理' }}</h3>
        <p class="page-subtitle">
          {{ selectedTenant ? '按教练和学员查看当前店铺人员' : '先选择店铺，再查看该店铺下的教练和学员' }}
        </p>
      </div>
      <el-button v-if="selectedTenant" @click="backToTenants">返回店铺列表</el-button>
    </div>

    <template v-if="!selectedTenant">
      <div class="filter-bar">
        <el-input v-model="tenantFilters.keyword" placeholder="搜索店铺名称/手机号" clearable style="width: 260px" @change="loadTenants" />
        <el-select v-model="tenantFilters.status" placeholder="状态" clearable style="width: 140px" :teleported="false" @change="loadTenants">
          <el-option label="正常" :value="1" />
          <el-option label="禁用" :value="0" />
          <el-option label="试用" :value="2" />
        </el-select>
      </div>

      <el-table :data="tenantRows" v-loading="tenantLoading" stripe>
        <el-table-column prop="name" label="店铺" min-width="180">
          <template #default="{ row }">
            <div class="tenant-cell">
              <strong>{{ row.name }}</strong>
              <span>{{ row.owner?.phone || row.phone || '暂无联系电话' }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="教练/学员" width="140">
          <template #default="{ row }">{{ row.coachCount }} / {{ row.memberCount }}</template>
        </el-table-column>
        <el-table-column label="功能" min-width="260">
          <template #default="{ row }">
            <el-space wrap>
              <el-tag :type="row.mallEnabled ? 'success' : 'info'">商城</el-tag>
              <el-tag :type="row.scheduleExportEnabled ? 'success' : 'info'">导出课表</el-tag>
              <el-tag :type="row.trainingPlanEnabled ? 'success' : 'info'">训练计划</el-tag>
              <el-tag :type="row.activityEnabled ? 'success' : 'info'">热门活动</el-tag>
            </el-space>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : row.status === 2 ? 'warning' : 'danger'">
              {{ statusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="入驻时间" width="130">
          <template #default="{ row }">{{ formatDate(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="190" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="openTenant(row)">查看人员</el-button>
            <el-button v-if="row.owner?.id" type="warning" link @click="openResetPassword(row)">重置密码</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-pagination
        v-model:current-page="tenantPagination.page"
        v-model:page-size="tenantPagination.pageSize"
        :total="tenantPagination.total"
        :page-sizes="[10, 20, 50]"
        layout="total, sizes, prev, pager, next"
        class="pagination"
        @change="loadTenants"
      />
    </template>

    <template v-else>
      <el-tabs v-model="activeTab" @tab-change="loadTenantUsers">
        <el-tab-pane label="教练" name="coaches" />
        <el-tab-pane label="学员" name="members" />
      </el-tabs>

      <div class="filter-bar">
        <el-input v-model="userFilters.keyword" placeholder="搜索姓名/手机号" clearable style="width: 240px" @change="loadTenantUsers" />
        <el-select v-model="userFilters.status" placeholder="状态" clearable style="width: 140px" :teleported="false" @change="loadTenantUsers">
          <el-option label="正常/在职" :value="1" />
          <el-option label="禁用/离职" :value="0" />
        </el-select>
      </div>

      <el-table v-if="activeTab === 'coaches'" :data="coachRows" v-loading="userLoading" stripe>
        <el-table-column prop="name" label="教练" min-width="160" />
        <el-table-column prop="phone" label="手机号" width="140" />
        <el-table-column prop="specialty" label="专长" min-width="160" />
        <el-table-column label="课程/排课/计划" width="150">
          <template #default="{ row }">{{ row.courseCount }} / {{ row.scheduleCount }} / {{ row.trainingPlanCount }}</template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'">{{ row.status === 1 ? '在职' : '离职' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="lastLoginAt" label="最近登录" width="150">
          <template #default="{ row }">{{ formatDateTime(row.lastLoginAt) }}</template>
        </el-table-column>
      </el-table>

      <el-table v-else :data="memberRows" v-loading="userLoading" stripe>
        <el-table-column prop="nickname" label="学员" min-width="160" />
        <el-table-column prop="phone" label="手机号" width="140" />
        <el-table-column label="会员卡/预约/档案" width="160">
          <template #default="{ row }">{{ row.memberCardCount }} / {{ row.bookingCount }} / {{ row.trainingRecordCount }}</template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'">{{ row.status === 1 ? '正常' : '禁用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="lastLoginAt" label="最近登录" width="150">
          <template #default="{ row }">{{ formatDateTime(row.lastLoginAt) }}</template>
        </el-table-column>
        <el-table-column prop="joinedAt" label="加入时间" width="130">
          <template #default="{ row }">{{ formatDate(row.joinedAt) }}</template>
        </el-table-column>
      </el-table>

      <el-pagination
        v-model:current-page="userPagination.page"
        v-model:page-size="userPagination.pageSize"
        :total="userPagination.total"
        :page-sizes="[10, 20, 50]"
        layout="total, sizes, prev, pager, next"
        class="pagination"
        @change="loadTenantUsers"
      />
    </template>

    <el-dialog v-model="resetDialogVisible" title="重置商家账号密码" width="420px">
      <el-alert v-if="resetResult" type="success" :closable="false" show-icon class="reset-result">
        <template #title>新密码：{{ resetResult.password }}</template>
      </el-alert>
      <el-form ref="resetFormRef" :model="resetForm" :rules="resetRules" label-width="100px">
        <el-form-item label="账号">
          <el-input :model-value="resetTarget?.owner?.phone || resetTarget?.phone || '-'" disabled />
        </el-form-item>
        <el-form-item label="新密码" prop="password">
          <el-input v-model="resetForm.password" type="password" show-password />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="resetDialogVisible = false">关闭</el-button>
        <el-button type="primary" :loading="resetSaving" @click="handleResetPassword">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { userApi } from '@/api'
import type { TenantCoachUser, TenantMemberUser, TenantUserGroup } from '@/types'

const tenantLoading = ref(false)
const userLoading = ref(false)
const selectedTenant = ref<TenantUserGroup | null>(null)
const activeTab = ref<'coaches' | 'members'>('coaches')
const tenantRows = ref<TenantUserGroup[]>([])
const coachRows = ref<TenantCoachUser[]>([])
const memberRows = ref<TenantMemberUser[]>([])

const tenantFilters = reactive({ keyword: '', status: '' as number | '' })
const userFilters = reactive({ keyword: '', status: '' as number | '' })
const tenantPagination = reactive({ page: 1, pageSize: 10, total: 0 })
const userPagination = reactive({ page: 1, pageSize: 10, total: 0 })
const resetDialogVisible = ref(false)
const resetSaving = ref(false)
const resetFormRef = ref<FormInstance>()
const resetTarget = ref<TenantUserGroup | null>(null)
const resetResult = ref<{ password: string } | null>(null)
const resetForm = reactive({ password: '' })
const resetRules: FormRules = {
  password: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, message: '新密码至少6位', trigger: 'blur' },
  ],
}

const normalizeRows = <T,>(payload: any): T[] => payload?.list || payload?.items || []
const formatDate = (date?: string) => date ? new Date(date).toLocaleDateString('zh-CN') : '-'
const formatDateTime = (date?: string) => date ? new Date(date).toLocaleString('zh-CN', { hour12: false }) : '-'
const statusText = (status: number) => status === 1 ? '正常' : status === 2 ? '试用' : '禁用'

const loadTenants = async () => {
  tenantLoading.value = true
  try {
    const res = await userApi.getTenantGroups({
      page: tenantPagination.page,
      pageSize: tenantPagination.pageSize,
      keyword: tenantFilters.keyword || undefined,
      status: tenantFilters.status === '' ? undefined : tenantFilters.status,
    })
    tenantRows.value = normalizeRows<TenantUserGroup>(res)
    tenantPagination.total = res.total || 0
  } finally {
    tenantLoading.value = false
  }
}

const loadTenantUsers = async () => {
  if (!selectedTenant.value) return
  userLoading.value = true
  try {
    const params = {
      page: userPagination.page,
      pageSize: userPagination.pageSize,
      keyword: userFilters.keyword || undefined,
      status: userFilters.status === '' ? undefined : userFilters.status,
    }
    if (activeTab.value === 'coaches') {
      const res = await userApi.getTenantCoaches(selectedTenant.value.id, params)
      coachRows.value = normalizeRows<TenantCoachUser>(res)
      userPagination.total = res.total || 0
    } else {
      const res = await userApi.getTenantMembers(selectedTenant.value.id, params)
      memberRows.value = normalizeRows<TenantMemberUser>(res)
      userPagination.total = res.total || 0
    }
  } finally {
    userLoading.value = false
  }
}

const openResetPassword = (tenant: TenantUserGroup) => {
  resetTarget.value = tenant
  resetResult.value = null
  resetForm.password = ''
  resetFormRef.value?.clearValidate()
  resetDialogVisible.value = true
}

const handleResetPassword = async () => {
  const valid = await resetFormRef.value?.validate().catch(() => false)
  if (!valid || !resetTarget.value?.owner?.id) return

  resetSaving.value = true
  try {
    const res = await userApi.resetPassword(resetTarget.value.owner.id, resetForm.password)
    resetResult.value = { password: res.password }
    ElMessage.success('商家账号密码已重置')
  } finally {
    resetSaving.value = false
  }
}

const openTenant = (tenant: TenantUserGroup) => {
  selectedTenant.value = tenant
  activeTab.value = 'coaches'
  userPagination.page = 1
  userFilters.keyword = ''
  userFilters.status = ''
  loadTenantUsers()
}

const backToTenants = () => {
  selectedTenant.value = null
  coachRows.value = []
  memberRows.value = []
}

onMounted(loadTenants)
</script>

<style scoped>
.page-subtitle {
  margin: 6px 0 0;
  color: #6b7280;
  font-size: 13px;
}

.tenant-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.tenant-cell span {
  color: #909399;
  font-size: 12px;
}

.pagination {
  margin-top: 16px;
  justify-content: flex-end;
}

.reset-result {
  margin-bottom: 16px;
}
</style>
