<template>
  <div class="page-container">
    <div class="page-header">
      <h3 class="page-title">审计日志</h3>
      <el-button type="primary" @click="handleExport">
        <el-icon><Download /></el-icon>导出
      </el-button>
    </div>

    <!-- 筛选 -->
    <div class="filter-bar">
      <el-select v-model="filters.module" placeholder="模块" clearable style="width: 140px;" :teleported="false" @change="loadData">
        <el-option label="全部" value="" />
        <el-option label="用户" value="user" />
        <el-option label="商户" value="tenant" />
        <el-option label="课程" value="course" />
        <el-option label="订单" value="order" />
        <el-option label="主题" value="theme" />
        <el-option label="系统" value="system" />
      </el-select>
      <el-select v-model="filters.action" placeholder="操作" clearable style="width: 140px;" :teleported="false" @change="loadData">
        <el-option label="全部" value="" />
        <el-option label="创建" value="create" />
        <el-option label="更新" value="update" />
        <el-option label="删除" value="delete" />
        <el-option label="登录" value="login" />
        <el-option label="审核" value="audit" />
      </el-select>
      <el-date-picker
        v-model="dateRange"
        type="daterange"
        range-separator="至"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        style="width: 240px;"
        :teleported="false"
        @change="handleDateChange"
      />
    </div>

    <!-- 表格 -->
    <el-table :data="tableData" v-loading="loading" stripe>
      <el-table-column prop="id" label="ID" width="80" />
      <el-table-column prop="user.nickname" label="操作人" width="120">
        <template #default="{ row }">
          {{ row.user?.nickname || '-' }}
        </template>
      </el-table-column>
      <el-table-column prop="userRole" label="角色" width="100">
        <template #default="{ row }">
          <el-tag size="small" :type="roleMap[row.userRole]?.type">
            {{ roleMap[row.userRole]?.text }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="module" label="模块" width="100">
        <template #default="{ row }">
          {{ moduleMap[row.module] || row.module }}
        </template>
      </el-table-column>
      <el-table-column prop="action" label="操作" width="100">
        <template #default="{ row }">
          <el-tag size="small" :type="actionMap[row.action]?.type">
            {{ actionMap[row.action]?.text || row.action }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="tenant.name" label="商户" width="150">
        <template #default="{ row }">
          {{ row.tenant?.name || '-' }}
        </template>
      </el-table-column>
      <el-table-column prop="ip" label="IP" width="130" />
      <el-table-column prop="createdAt" label="时间" width="160">
        <template #default="{ row }">
          {{ formatDate(row.createdAt) }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="80" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link @click="showDetail(row)">详情</el-button>
        </template>
      </el-table-column>
    </el-table>

    <!-- 分页 -->
    <el-pagination
      v-model:current-page="pagination.page"
      v-model:page-size="pagination.pageSize"
      :total="pagination.total"
      :page-sizes="[10, 20, 50, 100]"
      layout="total, sizes, prev, pager, next"
      style="margin-top: 16px; justify-content: flex-end;"
      @change="loadData"
    />

    <!-- 详情弹窗 -->
    <el-dialog v-model="detailVisible" title="日志详情" width="700px">
      <el-descriptions :column="2" border>
        <el-descriptions-item label="操作人">{{ currentRow?.user?.nickname }}</el-descriptions-item>
        <el-descriptions-item label="角色">{{ roleMap[currentRow?.userRole || 'USER']?.text }}</el-descriptions-item>
        <el-descriptions-item label="模块">{{ moduleMap[currentRow?.module || ''] || currentRow?.module }}</el-descriptions-item>
        <el-descriptions-item label="操作">{{ actionMap[currentRow?.action || '']?.text || currentRow?.action }}</el-descriptions-item>
        <el-descriptions-item label="商户">{{ currentRow?.tenant?.name || '-' }}</el-descriptions-item>
        <el-descriptions-item label="目标ID">{{ currentRow?.targetId || '-' }}</el-descriptions-item>
        <el-descriptions-item label="IP">{{ currentRow?.ip }}</el-descriptions-item>
        <el-descriptions-item label="时间">{{ formatDate(currentRow?.createdAt || '') }}</el-descriptions-item>
      </el-descriptions>
      
      <div v-if="currentRow?.beforeData || currentRow?.afterData" class="compare-section">
        <el-row :gutter="20">
          <el-col :span="12">
            <div class="compare-card">
              <h4>变更前</h4>
              <pre>{{ formatJSON(currentRow?.beforeData) }}</pre>
            </div>
          </el-col>
          <el-col :span="12">
            <div class="compare-card">
              <h4>变更后</h4>
              <pre>{{ formatJSON(currentRow?.afterData) }}</pre>
            </div>
          </el-col>
        </el-row>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { auditLogApi } from '@/api'
import type { AuditLog } from '@/types'

const loading = ref(false)
const detailVisible = ref(false)
const currentRow = ref<AuditLog | null>(null)
const tableData = ref<AuditLog[]>([])
const dateRange = ref<[Date, Date] | null>(null)

const roleMap: Record<string, { text: string; type: string }> = {
  PLATFORM: { text: '平台', type: 'danger' },
  OWNER: { text: '老板', type: 'warning' },
  COACH: { text: '教练', type: 'success' },
  USER: { text: '用户', type: 'info' },
}

const moduleMap: Record<string, string> = {
  user: '用户',
  tenant: '商户',
  course: '课程',
  order: '订单',
  theme: '主题',
  system: '系统',
}

const actionMap: Record<string, { text: string; type: string }> = {
  create: { text: '创建', type: 'success' },
  update: { text: '更新', type: 'primary' },
  delete: { text: '删除', type: 'danger' },
  login: { text: '登录', type: 'info' },
  audit: { text: '审核', type: 'warning' },
}

const filters = reactive({
  module: '' as string,
  action: '' as string,
  startDate: '' as string,
  endDate: '' as string,
})

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0,
})

const formatDate = (date: string) => date ? new Date(date).toLocaleString('zh-CN') : '-'

const formatJSON = (data: string | undefined) => {
  if (!data) return '无数据'
  try {
    return JSON.stringify(JSON.parse(data), null, 2)
  } catch {
    return data
  }
}

const handleDateChange = (val: [Date, Date] | null) => {
  if (val) {
    filters.startDate = val[0].toISOString().split('T')[0]
    filters.endDate = val[1].toISOString().split('T')[0]
  } else {
    filters.startDate = ''
    filters.endDate = ''
  }
  loadData()
}

const loadData = async () => {
  loading.value = true
  try {
    const params: any = {
      page: pagination.page,
      pageSize: pagination.pageSize,
    }
    if (filters.module) params.module = filters.module
    if (filters.action) params.action = filters.action
    if (filters.startDate) params.startDate = filters.startDate
    if (filters.endDate) params.endDate = filters.endDate
    
    const res = await auditLogApi.getList(params)
    tableData.value = res.list || res.items || []
    pagination.total = res.total || 0
  } catch (e) {
    tableData.value = []
    pagination.total = 0
  } finally {
    loading.value = false
  }
}

const showDetail = (row: AuditLog) => {
  currentRow.value = row
  detailVisible.value = true
}

const handleExport = async () => {
  try {
    const blob = await auditLogApi.export(filters)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `审计日志_${new Date().toISOString().split('T')[0]}.xlsx`
    a.click()
    URL.revokeObjectURL(url)
    ElMessage.success('导出成功')
  } catch (e) {
    ElMessage.error('导出失败')
  }
}

onMounted(() => {
  loadData()
})
</script>

<style scoped lang="scss">
.compare-section {
  margin-top: 20px;
}

.compare-card {
  background: #f5f7fa;
  border-radius: 8px;
  padding: 16px;
  
  h4 {
    margin: 0 0 12px;
    font-size: 14px;
    color: var(--text-secondary);
  }
  
  pre {
    margin: 0;
    font-size: 12px;
    line-height: 1.6;
    white-space: pre-wrap;
    word-break: break-all;
    max-height: 200px;
    overflow-y: auto;
  }
}
</style>
