<template>
  <div class="finance-page">
    <!-- 统计卡片 -->
    <div class="stats-grid" style="grid-template-columns: repeat(4, 1fr);">
      <div class="stat-card">
        <div class="stat-icon success">
          <el-icon><TrendCharts /></el-icon>
        </div>
        <div class="stat-info">
          <div class="stat-value">¥{{ formatMoney(summary.totalIncome) }}</div>
          <div class="stat-label">总收入</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon danger">
          <el-icon><Minus /></el-icon>
        </div>
        <div class="stat-info">
          <div class="stat-value">¥{{ formatMoney(summary.totalExpense) }}</div>
          <div class="stat-label">总支出</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon accent">
          <el-icon><Wallet /></el-icon>
        </div>
        <div class="stat-info">
          <div class="stat-value">¥{{ formatMoney(summary.netIncome) }}</div>
          <div class="stat-label">净收入</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon primary">
          <el-icon><DataLine /></el-icon>
        </div>
        <div class="stat-info">
          <div class="stat-value">{{ pagination.total }}</div>
          <div class="stat-label">交易笔数</div>
        </div>
      </div>
    </div>

    <!-- 列表 -->
    <div class="page-container">
      <div class="page-header">
        <h3 class="page-title">财务记录</h3>
        <el-button type="primary" @click="handleExport">
          <el-icon><Download /></el-icon>导出
        </el-button>
      </div>

      <!-- 筛选 -->
      <div class="filter-bar">
        <el-select v-model="filters.type" placeholder="类型" clearable style="width: 140px;" :teleported="false" @change="loadData">
          <el-option label="全部" value="" />
          <el-option label="订阅收入" value="subscription" />
          <el-option label="抽佣收入" value="commission" />
          <el-option label="提现" value="withdraw" />
          <el-option label="退款" value="refund" />
        </el-select>
        <el-select v-model="filters.direction" placeholder="方向" clearable style="width: 120px;" :teleported="false" @change="loadData">
          <el-option label="全部" value="" />
          <el-option label="收入" value="in" />
          <el-option label="支出" value="out" />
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
        <el-table-column prop="type" label="类型" width="120">
          <template #default="{ row }">
            <el-tag :type="typeMap[row.type]?.tagType">
              {{ typeMap[row.type]?.text }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="tenant.name" label="关联商户" min-width="150">
          <template #default="{ row }">
            {{ row.tenant?.name || '-' }}
          </template>
        </el-table-column>
        <el-table-column prop="amount" label="金额" width="120">
          <template #default="{ row }">
            <span :class="row.direction === 'in' ? 'text-success' : 'text-danger'">
              {{ row.direction === 'in' ? '+' : '-' }}¥{{ Number(row.amount ?? 0).toFixed(2) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="remark" label="备注" min-width="200">
          <template #default="{ row }">
            {{ row.remark || '-' }}
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="时间" width="160">
          <template #default="{ row }">
            {{ formatDate(row.createdAt) }}
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页 -->
      <el-pagination
        v-model:current-page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :total="pagination.total"
        :page-sizes="[10, 20, 50]"
        layout="total, sizes, prev, pager, next"
        style="margin-top: 16px; justify-content: flex-end;"
        @change="loadData"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { financeApi } from '@/api'
import type { PlatformFinance } from '@/types'

const loading = ref(false)
const tableData = ref<PlatformFinance[]>([])
const dateRange = ref<[Date, Date] | null>(null)

const summary = reactive({
  totalIncome: 0,
  totalExpense: 0,
  netIncome: 0,
})

const typeMap: Record<string, { text: string; tagType: string }> = {
  subscription: { text: '订阅收入', tagType: 'success' },
  commission: { text: '抽佣收入', tagType: 'primary' },
  withdraw: { text: '提现', tagType: 'warning' },
  refund: { text: '退款', tagType: 'danger' },
}

const filters = reactive({
  type: '' as string,
  direction: '' as string,
  startDate: '' as string,
  endDate: '' as string,
})

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0,
})

const formatDate = (date: string) => date ? new Date(date).toLocaleString('zh-CN') : '-'

const formatMoney = (value: number) => {
  if (value >= 10000) {
    return (value / 10000).toFixed(1) + '万'
  }
  return value.toFixed(2)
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
    if (filters.type) params.type = filters.type
    if (filters.direction) params.direction = filters.direction
    if (filters.startDate) params.startDate = filters.startDate
    if (filters.endDate) params.endDate = filters.endDate
    
    const res = await financeApi.getList(params)
    tableData.value = res.list || res.items || []
    pagination.total = res.total || 0
  } catch (e) {
    tableData.value = []
    pagination.total = 0
  } finally {
    loading.value = false
  }
}

const loadSummary = async () => {
  try {
    const params: any = {}
    if (filters.startDate) params.startDate = filters.startDate
    if (filters.endDate) params.endDate = filters.endDate
    
    const res = await financeApi.getStats(params)
    summary.totalIncome = res.totalIncome || 0
    summary.totalExpense = res.totalExpense || 0
    summary.netIncome = res.netIncome || 0
  } catch (e) {
    summary.totalIncome = 0
    summary.totalExpense = 0
    summary.netIncome = 0
  }
}

const handleExport = async () => {
  try {
    const blob = await financeApi.export(filters)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `财务记录_${new Date().toISOString().split('T')[0]}.xlsx`
    a.click()
    URL.revokeObjectURL(url)
    ElMessage.success('导出成功')
  } catch (e) {
    ElMessage.error('导出失败')
  }
}

onMounted(() => {
  loadData()
  loadSummary()
})
</script>

<style scoped lang="scss">
.finance-page {
  .text-success { color: var(--success-color); }
  .text-danger { color: var(--danger-color); }
}
</style>
