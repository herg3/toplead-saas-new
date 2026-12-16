<template>
  <div class="dashboard-page">
    <!-- 统计卡片 -->
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-icon primary">
          <el-icon><OfficeBuilding /></el-icon>
        </div>
        <div class="stat-info">
          <div class="stat-value">{{ stats.totalTenants }}</div>
          <div class="stat-label">总商户数</div>
        </div>
      </div>
      
      <div class="stat-card">
        <div class="stat-icon success">
          <el-icon><CircleCheck /></el-icon>
        </div>
        <div class="stat-info">
          <div class="stat-value">{{ stats.activeTenants }}</div>
          <div class="stat-label">活跃商户</div>
        </div>
      </div>
      
      <div class="stat-card">
        <div class="stat-icon accent">
          <el-icon><User /></el-icon>
        </div>
        <div class="stat-info">
          <div class="stat-value">{{ stats.totalUsers }}</div>
          <div class="stat-label">总用户数</div>
        </div>
      </div>
      
      <div class="stat-card">
        <div class="stat-icon warning">
          <el-icon><Money /></el-icon>
        </div>
        <div class="stat-info">
          <div class="stat-value">¥{{ formatMoney(stats.totalRevenue) }}</div>
          <div class="stat-label">总收入</div>
        </div>
      </div>
    </div>

    <!-- 待办事项 -->
    <div class="stats-grid" style="grid-template-columns: repeat(2, 1fr);">
      <div class="stat-card" style="cursor: pointer;" @click="$router.push('/theme-audit')">
        <div class="stat-icon danger">
          <el-icon><Picture /></el-icon>
        </div>
        <div class="stat-info">
          <div class="stat-value">{{ stats.pendingAudits }}</div>
          <div class="stat-label">待审核主题</div>
        </div>
      </div>
      
      <div class="stat-card" style="cursor: pointer;" @click="$router.push('/tenant/application')">
        <div class="stat-icon warning">
          <el-icon><DocumentAdd /></el-icon>
        </div>
        <div class="stat-info">
          <div class="stat-value">{{ stats.pendingApplications }}</div>
          <div class="stat-label">待处理入驻申请</div>
        </div>
      </div>
    </div>

    <!-- 图表区域 -->
    <el-row :gutter="20">
      <el-col :span="12">
        <div class="page-container">
          <div class="page-header">
            <h3 class="page-title">收入趋势</h3>
          </div>
          <div ref="revenueChartRef" style="height: 300px;"></div>
        </div>
      </el-col>
      <el-col :span="12">
        <div class="page-container">
          <div class="page-header">
            <h3 class="page-title">商户增长</h3>
          </div>
          <div ref="tenantChartRef" style="height: 300px;"></div>
        </div>
      </el-col>
    </el-row>

    <!-- 最近商户 -->
    <div class="page-container" style="margin-top: 20px;">
      <div class="page-header">
        <h3 class="page-title">最近入驻商户</h3>
        <el-button type="primary" link @click="$router.push('/tenant')">查看全部</el-button>
      </div>
      <el-table :data="stats.recentTenants" stripe>
        <el-table-column prop="name" label="商户名称" />
        <el-table-column prop="contactName" label="联系人" />
        <el-table-column prop="contactPhone" label="联系电话" />
        <el-table-column prop="plan.displayName" label="订阅套餐">
          <template #default="{ row }">
            <el-tag>{{ row.plan?.displayName || '免费版' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'">
              {{ row.status === 1 ? '正常' : '禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="入驻时间">
          <template #default="{ row }">
            {{ formatDate(row.createdAt) }}
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { dashboardApi } from '@/api'
import type { DashboardStats } from '@/types'
import * as echarts from 'echarts'

const revenueChartRef = ref<HTMLElement>()
const tenantChartRef = ref<HTMLElement>()

const stats = reactive<DashboardStats>({
  totalTenants: 0,
  activeTenants: 0,
  totalUsers: 0,
  totalRevenue: 0,
  monthlyRevenue: 0,
  pendingAudits: 0,
  pendingApplications: 0,
  recentTenants: [],
  revenueChart: [],
  tenantGrowth: [],
})

const formatMoney = (value: number) => {
  if (value >= 10000) {
    return (value / 10000).toFixed(1) + '万'
  }
  return value.toFixed(2)
}

const formatDate = (date: string) => {
  return new Date(date).toLocaleDateString('zh-CN')
}

const initCharts = () => {
  // 收入趋势图
  if (revenueChartRef.value) {
    const chart = echarts.init(revenueChartRef.value)
    chart.setOption({
      tooltip: { trigger: 'axis' },
      xAxis: {
        type: 'category',
        data: stats.revenueChart.map(i => i.date),
      },
      yAxis: { type: 'value' },
      series: [{
        data: stats.revenueChart.map(i => i.amount),
        type: 'line',
        smooth: true,
        areaStyle: { opacity: 0.3 },
        itemStyle: { color: '#d4af37' },
      }],
    })
  }

  // 商户增长图
  if (tenantChartRef.value) {
    const chart = echarts.init(tenantChartRef.value)
    chart.setOption({
      tooltip: { trigger: 'axis' },
      xAxis: {
        type: 'category',
        data: stats.tenantGrowth.map(i => i.date),
      },
      yAxis: { type: 'value' },
      series: [{
        data: stats.tenantGrowth.map(i => i.count),
        type: 'bar',
        itemStyle: { color: '#1a1a1a' },
      }],
    })
  }
}

const loadStats = async () => {
  try {
    const [overview, revenueStats, tenantGrowth] = await Promise.all([
      dashboardApi.getOverview().catch(() => null),
      dashboardApi.getRevenueStats().catch(() => null),
      dashboardApi.getTenantGrowth().catch(() => null),
    ])
    
    if (overview) {
      stats.totalTenants = overview.totalTenants || 0
      stats.activeTenants = overview.activeTenants || 0
      stats.totalUsers = overview.totalUsers || 0
      stats.totalRevenue = overview.totalRevenue || 0
      stats.monthlyRevenue = overview.monthlyRevenue || 0
      stats.pendingAudits = overview.pendingAudits || 0
      stats.pendingApplications = overview.pendingApplications || 0
      stats.recentTenants = overview.recentTenants || []
    }
    
    // revenueStats 返回的是数组 [{month, subscription, commission}]
    if (revenueStats && Array.isArray(revenueStats)) {
      stats.revenueChart = revenueStats.map((item: any) => ({
        date: item.month,
        amount: (item.subscription || 0) + (item.commission || 0)
      }))
    }
    
    // tenantGrowth 返回的是数组 [{date, count}]
    if (tenantGrowth && Array.isArray(tenantGrowth)) {
      stats.tenantGrowth = tenantGrowth
    }
    
    setTimeout(initCharts, 100)
  } catch (e) {
    // 接口失败时保持默认值0，不使用假数据
    setTimeout(initCharts, 100)
  }
}

onMounted(() => {
  loadStats()
})
</script>

<style scoped lang="scss">
.dashboard-page {
  .stats-grid {
    margin-bottom: 20px;
  }
}
</style>
