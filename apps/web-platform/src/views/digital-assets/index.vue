<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h3 class="page-title">数字资产管理</h3>
        <p class="page-subtitle">汇总查看各店铺的课程训练计划等数字内容。</p>
      </div>
      <el-button type="primary" :loading="loading" @click="loadData">刷新</el-button>
    </div>

    <div class="filter-bar">
      <el-select
        v-model="filters.tenantId"
        placeholder="店铺"
        clearable
        filterable
        style="width: 220px"
        :teleported="false"
        @change="loadData"
      >
        <el-option v-for="tenant in tenants" :key="tenant.id" :label="tenant.name" :value="tenant.id" />
      </el-select>
      <el-select
        v-model="filters.status"
        placeholder="状态"
        clearable
        style="width: 140px"
        :teleported="false"
        @change="loadData"
      >
        <el-option label="启用" value="ACTIVE" />
        <el-option label="归档" value="ARCHIVED" />
      </el-select>
      <el-input
        v-model="filters.keyword"
        placeholder="搜索店铺/课程/教练/标题"
        clearable
        style="width: 280px"
        @change="loadData"
      />
    </div>

    <el-table :data="rows" v-loading="loading" stripe>
      <el-table-column prop="tenantName" label="店铺" min-width="150" />
      <el-table-column prop="courseName" label="课程" min-width="150" />
      <el-table-column label="教练" width="140">
        <template #default="{ row }">
          <div class="coach-cell">
            <strong>{{ row.coachName || '-' }}</strong>
            <span>{{ row.coachPhone || '-' }}</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="title" label="计划标题" min-width="180" />
      <el-table-column prop="goal" label="目标摘要" min-width="220" show-overflow-tooltip />
      <el-table-column prop="contentSummary" label="内容摘要" min-width="260" show-overflow-tooltip />
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="row.status === 'ACTIVE' ? 'success' : 'info'">
            {{ row.status === 'ACTIVE' ? '启用' : '归档' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="updatedAt" label="更新时间" width="170">
        <template #default="{ row }">{{ formatDateTime(row.updatedAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="100" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link @click="openDetail(row)">详情</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-pagination
      v-model:current-page="pagination.page"
      v-model:page-size="pagination.pageSize"
      :total="pagination.total"
      :page-sizes="[10, 20, 50]"
      layout="total, sizes, prev, pager, next"
      class="pagination"
      @change="loadData"
    />

    <el-dialog v-model="detailVisible" title="训练计划详情" width="720px">
      <el-descriptions :column="2" border>
        <el-descriptions-item label="店铺">{{ current?.tenantName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="课程">{{ current?.courseName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="教练">{{ current?.coachName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="状态">{{ current?.status === 'ACTIVE' ? '启用' : '归档' }}</el-descriptions-item>
        <el-descriptions-item label="标题" :span="2">{{ current?.title || '-' }}</el-descriptions-item>
        <el-descriptions-item label="目标" :span="2">{{ current?.goal || '-' }}</el-descriptions-item>
        <el-descriptions-item label="内容" :span="2">
          <pre class="detail-text">{{ current?.content || '-' }}</pre>
        </el-descriptions-item>
        <el-descriptions-item label="教练建议" :span="2">{{ current?.coachNote || '-' }}</el-descriptions-item>
      </el-descriptions>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { digitalAssetApi, tenantApi } from '@/api'
import type { DigitalTrainingPlan, PageResult, Tenant } from '@/types'

const loading = ref(false)
const detailVisible = ref(false)
const rows = ref<DigitalTrainingPlan[]>([])
const tenants = ref<Tenant[]>([])
const current = ref<DigitalTrainingPlan | null>(null)

const filters = reactive({
  tenantId: undefined as number | undefined,
  status: '' as '' | 'ACTIVE' | 'ARCHIVED',
  keyword: '',
})

const pagination = reactive({ page: 1, pageSize: 10, total: 0 })

const normalizeRows = <T,>(payload: any): T[] => {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.list)) return payload.list
  if (Array.isArray(payload?.items)) return payload.items
  if (Array.isArray(payload?.data?.list)) return payload.data.list
  if (Array.isArray(payload?.data?.items)) return payload.data.items
  return []
}

const getTotal = (payload: Partial<PageResult<any>> | any): number => Number(payload?.total ?? payload?.data?.total ?? 0)
const formatDateTime = (date?: string | null) => date ? new Date(date).toLocaleString('zh-CN', { hour12: false }) : '-'

const loadTenants = async () => {
  try {
    const res = await tenantApi.getList({ page: 1, pageSize: 1000, status: 1 })
    tenants.value = normalizeRows<Tenant>(res)
  } catch (error) {
    tenants.value = []
  }
}

const loadData = async () => {
  loading.value = true
  try {
    const res = await digitalAssetApi.getTrainingPlans({
      page: pagination.page,
      pageSize: pagination.pageSize,
      tenantId: filters.tenantId,
      status: filters.status || undefined,
      keyword: filters.keyword || undefined,
    })
    rows.value = normalizeRows<DigitalTrainingPlan>(res)
    pagination.total = getTotal(res)
  } catch (error) {
    rows.value = []
    pagination.total = 0
    ElMessage.error('数字资产数据加载失败')
  } finally {
    loading.value = false
  }
}

const openDetail = (row: DigitalTrainingPlan) => {
  current.value = row
  detailVisible.value = true
}

onMounted(() => {
  loadTenants()
  loadData()
})
</script>

<style scoped>
.page-subtitle {
  margin: 6px 0 0;
  color: #6b7280;
  font-size: 13px;
}

.coach-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.coach-cell span {
  color: #909399;
  font-size: 12px;
}

.pagination {
  margin-top: 16px;
  justify-content: flex-end;
}

.detail-text {
  margin: 0;
  white-space: pre-wrap;
  font-family: inherit;
  line-height: 1.6;
}
</style>