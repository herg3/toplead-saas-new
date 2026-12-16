<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h2>教练调课申请</h2>
        <p>统一处理教练提交的调课、代课申请。</p>
      </div>
      <div class="header-actions">
        <el-select v-model="filters.status" placeholder="状态" clearable style="width: 160px" @change="handleFilterChange">
          <el-option label="待审批" value="PENDING" />
          <el-option label="已通过" value="APPROVED" />
          <el-option label="已拒绝" value="REJECTED" />
        </el-select>
        <el-button @click="loadRequests">刷新</el-button>
      </div>
    </div>

    <el-card shadow="never">
      <el-table v-loading="loading" :data="requestData.list" size="small" empty-text="暂无申请记录">
        <el-table-column label="申请时间" min-width="168">
          <template #default="{ row }">
            {{ formatDateTime(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column label="教练" min-width="140">
          <template #default="{ row }">
            {{ row.coach?.name || `教练#${row.coachId}` }}
          </template>
        </el-table-column>
        <el-table-column label="课程" min-width="160">
          <template #default="{ row }">
            {{ row.schedule?.course?.name || '-' }}
          </template>
        </el-table-column>
        <el-table-column label="原排课" min-width="210">
          <template #default="{ row }">
            <div>{{ formatDateTime(row.schedule?.startTime) }}</div>
            <div class="muted">{{ formatRange(row.schedule?.startTime, row.schedule?.endTime) }}</div>
          </template>
        </el-table-column>
        <el-table-column label="申请类型" width="110">
          <template #default="{ row }">
            <el-tag :type="row.actionType === 'SUBSTITUTE' ? 'warning' : 'primary'">
              {{ getActionLabel(row.actionType) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="作用范围" width="110">
          <template #default="{ row }">
            {{ getScopeLabel(row.applyScope) }}
          </template>
        </el-table-column>
        <el-table-column label="状态" width="110">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)">
              {{ getStatusLabel(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-space>
              <el-button link type="primary" @click="openDetail(row)">查看</el-button>
              <el-button v-if="row.status === 'PENDING'" link type="success" @click="quickAudit(row, 'APPROVED')">
                通过
              </el-button>
              <el-button v-if="row.status === 'PENDING'" link type="danger" @click="openAudit(row, 'REJECTED')">
                拒绝
              </el-button>
            </el-space>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination">
        <el-pagination
          background
          layout="total, prev, pager, next"
          :current-page="filters.page"
          :page-size="filters.pageSize"
          :total="requestData.total"
          @current-change="handlePageChange"
        />
      </div>
    </el-card>

    <el-drawer v-model="detailVisible" title="申请详情" size="520px">
      <template v-if="currentRequest">
        <div class="detail-block">
          <div class="detail-title">基本信息</div>
          <div class="detail-row"><span>教练</span><span>{{ currentRequest.coach?.name || '-' }}</span></div>
          <div class="detail-row"><span>课程</span><span>{{ currentRequest.schedule?.course?.name || '-' }}</span></div>
          <div class="detail-row"><span>原排课</span><span>{{ formatDateTime(currentRequest.schedule?.startTime) }}</span></div>
          <div class="detail-row"><span>申请类型</span><span>{{ getActionLabel(currentRequest.actionType) }}</span></div>
          <div class="detail-row"><span>作用范围</span><span>{{ getScopeLabel(currentRequest.applyScope) }}</span></div>
          <div class="detail-row"><span>状态</span><span>{{ getStatusLabel(currentRequest.status) }}</span></div>
        </div>

        <div class="detail-block">
          <div class="detail-title">变更内容</div>
          <div v-if="currentRequest.actionType === 'RESCHEDULE'">
            <div class="detail-row"><span>新开始时间</span><span>{{ formatDateTime(currentRequest.payload?.startTime) }}</span></div>
            <div class="detail-row"><span>新结束时间</span><span>{{ formatDateTime(currentRequest.payload?.endTime) }}</span></div>
            <div class="detail-row"><span>新地点</span><span>{{ currentRequest.payload?.location || currentRequest.schedule?.location || '-' }}</span></div>
            <div class="detail-row"><span>人数上限</span><span>{{ currentRequest.payload?.maxStudents || '-' }}</span></div>
          </div>
          <div v-else>
            <div class="detail-row"><span>代课教练ID</span><span>{{ currentRequest.payload?.coachId || '-' }}</span></div>
          </div>
        </div>

        <div class="detail-block">
          <div class="detail-title">申请说明</div>
          <div class="detail-text">{{ currentRequest.reason || '未填写' }}</div>
        </div>

        <div v-if="currentRequest.auditRemark" class="detail-block">
          <div class="detail-title">审批备注</div>
          <div class="detail-text">{{ currentRequest.auditRemark }}</div>
        </div>

        <div v-if="currentRequest.status === 'PENDING'" class="drawer-actions">
          <el-button type="success" :loading="auditing" @click="quickAudit(currentRequest, 'APPROVED')">通过</el-button>
          <el-button type="danger" @click="openAudit(currentRequest, 'REJECTED')">拒绝</el-button>
        </div>
      </template>
    </el-drawer>

    <el-dialog v-model="auditVisible" :title="auditMode === 'APPROVED' ? '通过申请' : '拒绝申请'" width="480px">
      <el-form label-position="top">
        <el-form-item label="审批备注">
          <el-input
            v-model="auditForm.auditRemark"
            type="textarea"
            :rows="4"
            :placeholder="auditMode === 'APPROVED' ? '可选，记录处理说明' : '建议填写拒绝原因'"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="auditVisible = false">取消</el-button>
        <el-button :type="auditMode === 'APPROVED' ? 'primary' : 'danger'" :loading="auditing" @click="submitAudit">
          确认
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { coachApi } from '@/api'
import type { CoachScheduleChangeRequest } from '@/types'

const loading = ref(false)
const auditing = ref(false)
const detailVisible = ref(false)
const auditVisible = ref(false)
const auditMode = ref<'APPROVED' | 'REJECTED'>('APPROVED')
const currentRequest = ref<CoachScheduleChangeRequest | null>(null)

const filters = reactive({
  status: 'PENDING',
  page: 1,
  pageSize: 10,
})

const requestData = reactive({
  list: [] as CoachScheduleChangeRequest[],
  total: 0,
})

const auditForm = reactive({
  auditRemark: '',
})

const loadRequests = async () => {
  loading.value = true
  try {
    const result = await coachApi.getScheduleChangeRequests({
      status: filters.status || undefined,
      page: filters.page,
      pageSize: filters.pageSize,
    })
    requestData.list = result.list || []
    requestData.total = result.total || 0
  } finally {
    loading.value = false
  }
}

const handleFilterChange = () => {
  filters.page = 1
  loadRequests()
}

const handlePageChange = (page: number) => {
  filters.page = page
  loadRequests()
}

const openDetail = (row: CoachScheduleChangeRequest) => {
  currentRequest.value = row
  detailVisible.value = true
}

const openAudit = (row: CoachScheduleChangeRequest, status: 'APPROVED' | 'REJECTED') => {
  currentRequest.value = row
  auditMode.value = status
  auditForm.auditRemark = ''
  auditVisible.value = true
}

const submitAudit = async () => {
  if (!currentRequest.value) return
  auditing.value = true
  try {
    await coachApi.auditScheduleChangeRequest(currentRequest.value.id, {
      status: auditMode.value,
      auditRemark: auditForm.auditRemark.trim() || undefined,
    })
    ElMessage.success(auditMode.value === 'APPROVED' ? '申请已通过' : '申请已拒绝')
    auditVisible.value = false
    detailVisible.value = false
    await loadRequests()
  } finally {
    auditing.value = false
  }
}

const quickAudit = async (row: CoachScheduleChangeRequest, status: 'APPROVED' | 'REJECTED') => {
  if (status === 'REJECTED') {
    openAudit(row, status)
    return
  }

  await ElMessageBox.confirm(`确认通过 ${row.coach?.name || '该教练'} 的${getActionLabel(row.actionType)}申请？`, '提示', {
    type: 'warning',
  })

  currentRequest.value = row
  auditMode.value = status
  auditForm.auditRemark = ''
  await submitAudit()
}

const getActionLabel = (actionType?: string) => {
  if (actionType === 'SUBSTITUTE') return '代课'
  if (actionType === 'RESCHEDULE') return '调课'
  return actionType || '-'
}

const getScopeLabel = (scope?: string) => {
  if (scope === 'future') return '本次及后续'
  if (scope === 'series') return '整个系列'
  return '仅本次'
}

const getStatusLabel = (status?: string) => {
  if (status === 'APPROVED') return '已通过'
  if (status === 'REJECTED') return '已拒绝'
  return '待审批'
}

const getStatusType = (status?: string) => {
  if (status === 'APPROVED') return 'success'
  if (status === 'REJECTED') return 'danger'
  return 'warning'
}

const formatDateTime = (value?: string | null) => {
  if (!value) return '-'
  return value.replace('T', ' ').slice(0, 16)
}

const formatRange = (start?: string | null, end?: string | null) => {
  if (!start || !end) return '-'
  return `${start.slice(11, 16)} - ${end.slice(11, 16)}`
}

onMounted(() => {
  loadRequests()
})
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.page-header h2 {
  margin: 0 0 6px;
  font-size: 22px;
}

.page-header p {
  margin: 0;
  color: #6b7280;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.detail-block {
  padding: 16px 0;
  border-bottom: 1px solid #ebeef5;
}

.detail-block:last-child {
  border-bottom: none;
}

.detail-title {
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 600;
  color: #111827;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 8px;
  color: #374151;
}

.detail-row span:first-child {
  color: #6b7280;
  flex-shrink: 0;
}

.detail-text {
  color: #374151;
  line-height: 1.6;
}

.muted {
  color: #909399;
  font-size: 12px;
}

.drawer-actions {
  display: flex;
  gap: 12px;
  margin-top: 20px;
}
</style>
