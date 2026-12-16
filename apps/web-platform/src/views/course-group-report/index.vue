<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h3 class="page-title">课程拼团报表</h3>
        <p class="page-subtitle">按店铺查看拼团开关、成团、退款和课程权益发放情况。</p>
      </div>
      <el-button type="primary" :loading="loading" @click="loadReport">
        <el-icon><Refresh /></el-icon>刷新
      </el-button>
    </div>

    <div class="filter-bar">
      <el-select
        v-model="filters.tenantId"
        placeholder="店铺"
        clearable
        filterable
        style="width: 220px"
        :teleported="false"
        @change="loadReport"
      >
        <el-option v-for="tenant in tenants" :key="tenant.id" :label="tenant.name" :value="tenant.id" />
      </el-select>
      <el-date-picker
        v-model="dateRange"
        type="daterange"
        range-separator="至"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        style="width: 260px"
        :teleported="false"
        @change="handleDateChange"
      />
    </div>

    <div class="summary-grid" v-loading="loading">
      <div v-for="item in summaryItems" :key="item.label" class="summary-card">
        <span>{{ item.label }}</span>
        <strong>{{ item.value }}</strong>
      </div>
    </div>

    <el-table :data="tenantReportRows" v-loading="loading" stripe class="report-table">
      <el-table-column prop="tenantName" label="店铺" min-width="160" />
      <el-table-column label="功能开关" width="100">
        <template #default="{ row }">
          <el-tag :type="row.courseGroupEnabled ? 'success' : 'info'">
            {{ row.courseGroupEnabled ? '已开启' : '已关闭' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="activeRuleCount" label="启用规则" width="100" />
      <el-table-column prop="totalSessions" label="拼团单" width="100" />
      <el-table-column prop="successSessions" label="成功" width="90" />
      <el-table-column prop="pendingSessions" label="进行中" width="90" />
      <el-table-column prop="failedSessions" label="失败" width="90" />
      <el-table-column prop="cancelledSessions" label="取消" width="90" />
      <el-table-column label="实收金额" width="120">
        <template #default="{ row }">{{ formatMoney(row.paidAmountCents) }}</template>
      </el-table-column>
      <el-table-column label="退款金额" width="120">
        <template #default="{ row }">{{ formatMoney(row.refundedAmountCents) }}</template>
      </el-table-column>
    </el-table>

    <div class="section-title">最近拼团单</div>
    <el-table :data="recentSessionRows" v-loading="loading" stripe>
      <el-table-column prop="tenantName" label="店铺" min-width="150" />
      <el-table-column prop="courseName" label="课程" min-width="180" show-overflow-tooltip />
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusMeta[row.status]?.type || 'info'">
            {{ statusMeta[row.status]?.text || row.status || '-' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="人数" width="90">
        <template #default="{ row }">{{ row.paidCount || 0 }}/{{ row.requiredParticipants || 0 }}</template>
      </el-table-column>
      <el-table-column label="拼团价" width="110">
        <template #default="{ row }">{{ formatMoney(row.groupPriceCents) }}</template>
      </el-table-column>
      <el-table-column label="截止时间" width="170">
        <template #default="{ row }">{{ formatDateTime(row.expiresAt) }}</template>
      </el-table-column>
      <el-table-column label="创建时间" width="170">
        <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { courseGroupReportApi, tenantApi } from '@/api'
import type { CourseGroupReport, CourseGroupSessionReportItem, CourseGroupTenantReportItem, Tenant } from '@/types'

const loading = ref(false)
const tenants = ref<Tenant[]>([])
const report = ref<CourseGroupReport>(createEmptyReport())
const dateRange = ref<[Date, Date] | null>(null)

const filters = reactive({
  tenantId: undefined as number | undefined,
  startDate: '',
  endDate: '',
})

const statusMeta: Record<string, { text: string; type: 'success' | 'warning' | 'danger' | 'info' }> = {
  PENDING: { text: '进行中', type: 'warning' },
  SUCCESS: { text: '成功', type: 'success' },
  FAILED: { text: '失败', type: 'danger' },
  CANCELLED: { text: '取消', type: 'info' },
}

function createEmptyReport(): CourseGroupReport {
  return {
    summary: {
      activeRuleCount: 0,
      enabledTenantCount: 0,
      totalSessions: 0,
      pendingSessions: 0,
      successSessions: 0,
      failedSessions: 0,
      cancelledSessions: 0,
      paidParticipants: 0,
      refundedParticipants: 0,
      paidAmountCents: 0,
      refundedAmountCents: 0,
      entitlementCount: 0,
    },
    tenants: [],
    recentSessions: [],
  }
}

const normalizeRows = <T,>(payload: any): T[] => {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.list)) return payload.list
  if (Array.isArray(payload?.items)) return payload.items
  if (Array.isArray(payload?.data?.list)) return payload.data.list
  if (Array.isArray(payload?.data?.items)) return payload.data.items
  return []
}

const normalizeReport = (payload: any): CourseGroupReport => ({
  ...createEmptyReport(),
  ...(payload || {}),
  summary: { ...createEmptyReport().summary, ...(payload?.summary || {}) },
  tenants: Array.isArray(payload?.tenants) ? payload.tenants : [],
  recentSessions: Array.isArray(payload?.recentSessions) ? payload.recentSessions : [],
})

const formatMoney = (cents?: number | null) => `￥${(Number(cents || 0) / 100).toFixed(2)}`
const formatDateTime = (date?: string | null) => date ? new Date(date).toLocaleString('zh-CN', { hour12: false }) : '-'
const toLocalDate = (date: Date) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const tenantReportRows = computed<CourseGroupTenantReportItem[]>(() => report.value.tenants || [])
const recentSessionRows = computed<CourseGroupSessionReportItem[]>(() => report.value.recentSessions || [])
const summaryItems = computed(() => {
  const summary = report.value.summary || createEmptyReport().summary
  return [
    { label: '开启店铺', value: summary.enabledTenantCount || 0 },
    { label: '启用规则', value: summary.activeRuleCount || 0 },
    { label: '拼团单数', value: summary.totalSessions || 0 },
    { label: '成功成团', value: summary.successSessions || 0 },
    { label: '进行中', value: summary.pendingSessions || 0 },
    { label: '退款成员', value: summary.refundedParticipants || 0 },
    { label: '实收金额', value: formatMoney(summary.paidAmountCents) },
    { label: '课程权益', value: summary.entitlementCount || 0 },
  ]
})

const loadTenants = async () => {
  try {
    const res = await tenantApi.getList({ page: 1, pageSize: 1000, status: 1 })
    tenants.value = normalizeRows<Tenant>(res)
  } catch (error) {
    tenants.value = []
  }
}

const loadReport = async () => {
  loading.value = true
  try {
    const res = await courseGroupReportApi.getReport({
      tenantId: filters.tenantId,
      startDate: filters.startDate || undefined,
      endDate: filters.endDate || undefined,
    })
    report.value = normalizeReport(res)
  } catch (error) {
    report.value = createEmptyReport()
    ElMessage.error('课程拼团报表加载失败')
  } finally {
    loading.value = false
  }
}

const handleDateChange = (val: [Date, Date] | null) => {
  if (val) {
    filters.startDate = toLocalDate(val[0])
    filters.endDate = toLocalDate(val[1])
  } else {
    filters.startDate = ''
    filters.endDate = ''
  }
  loadReport()
}

onMounted(() => {
  loadTenants()
  loadReport()
})
</script>

<style scoped>
.page-subtitle {
  margin: 6px 0 0;
  color: #6b7280;
  font-size: 13px;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.summary-card {
  min-height: 76px;
  padding: 14px 16px;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #fff;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 8px;
}

.summary-card span {
  color: #6b7280;
  font-size: 13px;
}

.summary-card strong {
  color: #1f2937;
  font-size: 24px;
  font-weight: 700;
}

.report-table {
  margin-bottom: 18px;
}

.section-title {
  margin: 4px 0 12px;
  color: #1f2937;
  font-size: 16px;
  font-weight: 600;
}
</style>