<template>
  <div class="member-page">
    <!-- 页面头部 -->
    <div class="page-header">
      <h1 class="page-title">会员管理</h1>
      <div class="header-actions">
        <el-button type="primary" plain @click="showImportDialog = true">
          <el-icon><Upload /></el-icon>批量导入
        </el-button>
        <el-button type="primary" @click="handleExport">
          <el-icon><Download /></el-icon>导出
        </el-button>
      </div>
    </div>
    
    <!-- 搜索筛选 -->
    <div class="filter-card card">
      <el-form :model="queryParams" inline>
        <el-form-item label="关键词">
          <el-input
            v-model="queryParams.keyword"
            placeholder="姓名/手机号"
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="queryParams.status" placeholder="全部" clearable style="width: 120px">
            <el-option label="正常" value="ACTIVE" />
            <el-option label="停用" value="INACTIVE" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleSearch">查询</el-button>
          <el-button @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </div>
    
    <!-- 数据表格 -->
    <div class="table-card card">
      <el-table 
        :data="tableData" 
        v-loading="loading"
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="50" />
        <el-table-column prop="nickname" label="会员姓名" width="120">
          <template #default="{ row }">
            <div class="member-info">
              <el-avatar :size="32" :src="getMemberAvatarUrl(row)">
                {{ row.nickname?.charAt(0) }}
              </el-avatar>
              <span>{{ row.nickname }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="phone" label="手机号" width="130">
          <template #default="{ row }">{{ formatPhone(row.phone) }}</template>
        </el-table-column>
        <el-table-column label="会员卡" width="120">
          <template #default="{ row }">
            {{ row.memberCards?.[0]?.name || '-' }}
          </template>
        </el-table-column>
        <el-table-column label="剩余次数" width="100">
          <template #default="{ row }">
            <span v-if="row.memberCards?.[0]?.type === 'TIMES'">
              {{ row.memberCards?.[0]?.remainingTimes || 0 }}次
            </span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="到期日期" width="120">
          <template #default="{ row }">
            <span :class="{ 'text-danger': isExpiringSoon(row) }">
              {{ formatDate(row.memberCards?.[0]?.endDate) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="coachName" label="专属教练" width="100">
          <template #default="{ row }">{{ row.coachName || '-' }}</template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="80">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)" size="small">
              {{ getStatusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="handleView(row)">详情</el-button>
            <el-button type="primary" link @click="handleAssignCoach(row)">分配教练</el-button>
            <el-button type="primary" link @click="handleSendNotice(row)">通知</el-button>
          </template>
        </el-table-column>
      </el-table>
      
      <!-- 分页 -->
      <div class="pagination-wrap">
        <el-pagination
          v-model:current-page="queryParams.page"
          v-model:page-size="queryParams.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="loadData"
          @current-change="loadData"
        />
      </div>
    </div>
    
    <!-- 分配教练弹窗 -->
    <el-dialog v-model="assignDialogVisible" title="分配教练" width="400px">
      <el-form :model="assignForm" label-width="80px">
        <el-form-item label="会员">
          {{ currentMember?.nickname }}
        </el-form-item>
        <el-form-item label="教练">
          <el-select v-model="assignForm.coachId" placeholder="请选择教练" style="width: 100%">
            <el-option
              v-for="coach in coachList"
              :key="coach.id"
              :label="coach.name"
              :value="coach.id"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="assignDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="confirmAssign">确定</el-button>
      </template>
    </el-dialog>
    
    <!-- 批量导入弹窗 -->
    <ImportDialog
      v-model="showImportDialog"
      type="member"
      :import-fn="memberApi.importMembers"
      :download-fn="memberApi.downloadTemplate"
      @success="loadData"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { memberApi, coachApi } from '@/api'
import type { Member, Coach } from '@/types'
import { formatPhone, formatDate, getStatusType, getStatusText } from '@/utils'
import { exportMembers } from '@/utils/export'
import { ElMessage, ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import ImportDialog from '@/components/ImportDialog.vue'
import { resolvePublicAssetUrl, resolveSignedUploadUrl } from '@/utils/signed-upload-url'

const router = useRouter()

// 查询参数
const queryParams = reactive({
  keyword: '',
  status: '',
  page: 1,
  pageSize: 10,
})

// 数据
const loading = ref(false)
const tableData = ref<Member[]>([])
const memberAvatarUrls = reactive<Record<number, string>>({})
const total = ref(0)
const selectedRows = ref<Member[]>([])

// 批量导入弹窗
const showImportDialog = ref(false)

// 教练列表
const coachList = ref<Coach[]>([
  { id: 1, userId: 1, name: '李教练', avatar: '', phone: '13800138001', gender: 1, specialty: ['跑步', '体能'], introduction: '', hourlyRate: 200, status: 'ACTIVE', totalCourses: 100, totalStudents: 50, rating: 4.8, joinDate: '2023-01-01', createdAt: '2023-01-01' },
  { id: 2, userId: 2, name: '王教练', avatar: '', phone: '13800138002', gender: 0, specialty: ['游泳', '铁三'], introduction: '', hourlyRate: 250, status: 'ACTIVE', totalCourses: 80, totalStudents: 40, rating: 4.9, joinDate: '2023-03-01', createdAt: '2023-03-01' },
])

// 分配教练
const assignDialogVisible = ref(false)
const currentMember = ref<Member | null>(null)
const assignForm = reactive({
  coachId: null as number | null,
})

// Mock 数据
const mockMembers: Member[] = [
  { id: 1, phone: '13800138001', nickname: '张三', avatar: '', gender: 1, birthday: '1990-01-15', memberCards: [{ id: 1, name: '月卡', type: 'DURATION', totalTimes: null, remainingTimes: null, startDate: '2024-02-01', endDate: '2024-03-15', status: 'ACTIVE' }], tags: ['VIP'], coachId: 1, coachName: '李教练', totalBookings: 20, totalConsumption: 2999, lastVisitAt: '2024-03-01', createdAt: '2024-01-15', status: 'ACTIVE' },
  { id: 2, phone: '13800138002', nickname: '李四', avatar: '', gender: 0, birthday: '1995-06-20', memberCards: [{ id: 2, name: '次卡30次', type: 'TIMES', totalTimes: 30, remainingTimes: 15, startDate: '2024-01-01', endDate: '2024-06-30', status: 'ACTIVE' }], tags: [], coachId: null, coachName: null, totalBookings: 15, totalConsumption: 1999, lastVisitAt: '2024-02-28', createdAt: '2024-01-01', status: 'ACTIVE' },
  { id: 3, phone: '13800138003', nickname: '王五', avatar: '', gender: 1, birthday: '1988-09-10', memberCards: [{ id: 3, name: '年卡', type: 'UNLIMITED', totalTimes: null, remainingTimes: null, startDate: '2023-06-01', endDate: '2024-05-31', status: 'ACTIVE' }], tags: ['铁三'], coachId: 2, coachName: '王教练', totalBookings: 50, totalConsumption: 5999, lastVisitAt: '2024-03-01', createdAt: '2023-06-01', status: 'ACTIVE' },
]

const getMemberAvatarUrl = (member: Member): string => {
  return memberAvatarUrls[member.id] || resolvePublicAssetUrl(member.avatar, '')
}

const resolveMemberAvatarUrls = async (members: Member[]) => {
  await Promise.all(
    members.map(async (member) => {
      try {
        memberAvatarUrls[member.id] = await resolveSignedUploadUrl(member.avatar, '')
      } catch {
        memberAvatarUrls[member.id] = resolvePublicAssetUrl(member.avatar, '')
      }
    })
  )
}

// 加载数据
const loadData = async () => {
  loading.value = true
  try {
    // const res = await memberApi.getList(queryParams)
    // tableData.value = res.list
    // total.value = res.total
    
    // Mock
    tableData.value = mockMembers
    await resolveMemberAvatarUrls(tableData.value)
    total.value = mockMembers.length
  } finally {
    loading.value = false
  }
}

// 判断是否即将到期
const isExpiringSoon = (member: Member) => {
  const endDate = member.memberCards?.[0]?.endDate
  if (!endDate) return false
  return dayjs(endDate).diff(dayjs(), 'day') <= 7
}

// 搜索
const handleSearch = () => {
  queryParams.page = 1
  loadData()
}

// 重置
const handleReset = () => {
  queryParams.keyword = ''
  queryParams.status = ''
  queryParams.page = 1
  loadData()
}

// 选择变化
const handleSelectionChange = (rows: Member[]) => {
  selectedRows.value = rows
}

// 查看详情
const handleView = (row: Member) => {
  router.push(`/member/${row.id}`)
}

// 分配教练
const handleAssignCoach = (row: Member) => {
  currentMember.value = row
  assignForm.coachId = row.coachId
  assignDialogVisible.value = true
}

// 确认分配
const confirmAssign = async () => {
  if (!assignForm.coachId || !currentMember.value) return
  
  try {
    // await memberApi.assignCoach(currentMember.value.id, assignForm.coachId)
    ElMessage.success('分配成功')
    assignDialogVisible.value = false
    loadData()
  } catch {
    ElMessage.success('分配成功') // Mock
    assignDialogVisible.value = false
  }
}

// 发送通知
const handleSendNotice = async (row: Member) => {
  const { value } = await ElMessageBox.prompt('请输入通知内容', '发送通知', {
    confirmButtonText: '发送',
    cancelButtonText: '取消',
    inputPattern: /.+/,
    inputErrorMessage: '请输入通知内容',
  }).catch(() => ({ value: '' }))
  
  if (!value) return
  
  try {
    // await memberApi.sendNotification([row.id], value)
    ElMessage.success('通知已发送')
  } catch {
    ElMessage.success('通知已发送') // Mock
  }
}

// 导出
const handleExport = () => {
  exportMembers(tableData.value)
  ElMessage.success('导出成功')
}

onMounted(() => {
  loadData()
})
</script>

<style lang="scss" scoped>
@use '@/styles/variables.scss' as *;

.member-page {
  display: flex;
  flex-direction: column;
  gap: $spacing-lg;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  
  .page-title {
    font-size: 20px;
    font-weight: 600;
    color: $color-text-primary;
  }
}

.filter-card {
  .el-form {
    display: flex;
    flex-wrap: wrap;
    gap: $spacing-sm;
  }
  
  .el-form-item {
    margin-bottom: 0;
  }
}

.table-card {
  .member-info {
    display: flex;
    align-items: center;
    gap: $spacing-sm;
  }
}

.pagination-wrap {
  margin-top: $spacing-lg;
  display: flex;
  justify-content: flex-end;
}

.text-danger {
  color: $color-danger;
}
</style>
