<template>
  <div class="page-container">
    <div class="page-header">
      <h3 class="page-title">订阅记录</h3>
    </div>

    <!-- 表格 -->
    <el-table :data="tableData" v-loading="loading" stripe>
      <el-table-column prop="id" label="ID" width="80" />
      <el-table-column prop="tenant.name" label="商户名称" min-width="150">
        <template #default="{ row }">
          {{ row.tenant?.name || '-' }}
        </template>
      </el-table-column>
      <el-table-column prop="plan.displayName" label="套餐名称" width="120">
        <template #default="{ row }">
          <el-tag>{{ row.plan?.displayName || '-' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="amount" label="金额" width="100">
        <template #default="{ row }">
          ¥{{ Number(row.amount ?? 0).toFixed(2) }}
        </template>
      </el-table-column>
      <el-table-column prop="period" label="周期" width="100">
        <template #default="{ row }">
          {{ row.period === 'yearly' ? '年付' : '月付' }}
        </template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="row.status === 1 ? 'success' : 'info'">
            {{ row.status === 1 ? '有效' : '已过期' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="startAt" label="开始时间" width="120">
        <template #default="{ row }">
          {{ formatDate(row.startAt) }}
        </template>
      </el-table-column>
      <el-table-column prop="expireAt" label="到期时间" width="120">
        <template #default="{ row }">
          {{ formatDate(row.expireAt) }}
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
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { subscriptionApi } from '@/api'

interface Record {
  id: number
  tenantId: number
  planId: number
  amount: number
  period: string
  status: number
  startAt: string
  expireAt: string
  tenant?: { name: string }
  plan?: { displayName: string }
}

const loading = ref(false)
const tableData = ref<Record[]>([])

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0,
})

const formatDate = (date: string) => date ? new Date(date).toLocaleDateString('zh-CN') : '-'

const loadData = async () => {
  loading.value = true
  try {
    const res = await subscriptionApi.getRecords({
      page: pagination.page,
      pageSize: pagination.pageSize,
    })
    tableData.value = res.list || res.items || []
    pagination.total = res.total || 0
  } catch (e) {
    tableData.value = []
    pagination.total = 0
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadData()
})
</script>
