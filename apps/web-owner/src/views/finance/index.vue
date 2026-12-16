<template>
  <div class="finance-page">
    <div class="page-header">
      <h1 class="page-title">财务报表</h1>
      <el-button type="primary" @click="handleExport">
        <el-icon><Download /></el-icon>导出报表
      </el-button>
    </div>
    
    <!-- 时间筛选 -->
    <div class="filter-card card">
      <el-radio-group v-model="dateType" @change="loadData">
        <el-radio-button value="day">今日</el-radio-button>
        <el-radio-button value="week">本周</el-radio-button>
        <el-radio-button value="month">本月</el-radio-button>
        <el-radio-button value="year">本年</el-radio-button>
      </el-radio-group>
      <el-date-picker v-model="dateRange" type="daterange" range-separator="至" start-placeholder="开始" end-placeholder="结束" style="margin-left: 16px" @change="loadData" />
    </div>
    
    <!-- 统计卡片 -->
    <div class="stats-row">
      <div class="stat-card card">
        <div class="stat-header">
          <span class="stat-label">总收入</span>
          <el-icon class="stat-icon revenue"><Money /></el-icon>
        </div>
        <div class="stat-value">{{ formatMoney(stats.totalRevenue) }}</div>
      </div>
      <div class="stat-card card">
        <div class="stat-header">
          <span class="stat-label">总支出</span>
          <el-icon class="stat-icon expense"><Wallet /></el-icon>
        </div>
        <div class="stat-value">{{ formatMoney(stats.totalExpense) }}</div>
      </div>
      <div class="stat-card card">
        <div class="stat-header">
          <span class="stat-label">净利润</span>
          <el-icon class="stat-icon profit"><TrendCharts /></el-icon>
        </div>
        <div class="stat-value" :class="{ profit: stats.profit > 0 }">{{ formatMoney(stats.profit) }}</div>
      </div>
    </div>
    
    <!-- 图表 -->
    <div class="chart-row">
      <div class="chart-card card">
        <h3 class="card-title">收入趋势</h3>
        <div ref="trendChartRef" class="chart-container"></div>
      </div>
      <div class="chart-card card">
        <h3 class="card-title">收入构成</h3>
        <div ref="pieChartRef" class="chart-container"></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import * as echarts from 'echarts'
import { formatMoney } from '@/utils'
import { ElMessage } from 'element-plus'

const dateType = ref('month')
const dateRange = ref<[Date, Date] | null>(null)

const stats = ref({ totalRevenue: 125800, totalExpense: 45200, profit: 80600 })

const trendChartRef = ref<HTMLDivElement>()
const pieChartRef = ref<HTMLDivElement>()
let trendChart: echarts.ECharts | null = null
let pieChart: echarts.ECharts | null = null

const loadData = () => {
  // Mock trend data
  const trendData = Array.from({ length: 12 }, (_, i) => ({
    month: `${i + 1}月`,
    revenue: Math.floor(Math.random() * 50000) + 30000,
    expense: Math.floor(Math.random() * 20000) + 10000,
  }))
  
  trendChart?.setOption({
    tooltip: { trigger: 'axis' },
    legend: { data: ['收入', '支出'], top: 0 },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: { type: 'category', data: trendData.map(d => d.month) },
    yAxis: { type: 'value', axisLabel: { formatter: (v: number) => `¥${v / 1000}k` } },
    series: [
      { name: '收入', type: 'line', data: trendData.map(d => d.revenue), itemStyle: { color: '#9A8B5A' }, smooth: true, areaStyle: { opacity: 0.1 } },
      { name: '支出', type: 'line', data: trendData.map(d => d.expense), itemStyle: { color: '#E6A23C' }, smooth: true },
    ],
  })
  
  pieChart?.setOption({
    tooltip: { trigger: 'item', formatter: '{b}: ¥{c} ({d}%)' },
    legend: { orient: 'vertical', left: 'left', top: 'center' },
    series: [{
      type: 'pie',
      radius: ['40%', '70%'],
      center: ['60%', '50%'],
      label: { show: false },
      data: [
        { value: 68000, name: '会员卡', itemStyle: { color: '#9A8B5A' } },
        { value: 42000, name: '私教课', itemStyle: { color: '#C4A35A' } },
        { value: 15800, name: '商品', itemStyle: { color: '#E6A23C' } },
      ],
    }],
  })
}

const handleExport = () => { ElMessage.success('报表导出成功') }

const handleResize = () => { trendChart?.resize(); pieChart?.resize() }

onMounted(() => {
  if (trendChartRef.value) trendChart = echarts.init(trendChartRef.value)
  if (pieChartRef.value) pieChart = echarts.init(pieChartRef.value)
  loadData()
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => { window.removeEventListener('resize', handleResize); trendChart?.dispose(); pieChart?.dispose() })
</script>

<style lang="scss" scoped>
@use '@/styles/variables.scss' as *;

.finance-page { display: flex; flex-direction: column; gap: $spacing-lg; }
.page-header { display: flex; justify-content: space-between; align-items: center; .page-title { font-size: 20px; font-weight: 600; } }
.filter-card { display: flex; align-items: center; }
.stats-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: $spacing-lg; }
.stat-card { .stat-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: $spacing-md; .stat-label { font-size: 14px; color: $color-text-secondary; } .stat-icon { font-size: 24px; &.revenue { color: #67C23A; } &.expense { color: #F56C6C; } &.profit { color: #9A8B5A; } } } .stat-value { font-size: 28px; font-weight: 700; color: $color-text-primary; &.profit { color: #67C23A; } } }
.chart-row { display: grid; grid-template-columns: 2fr 1fr; gap: $spacing-lg; }
.chart-card { .card-title { font-size: 16px; font-weight: 600; margin-bottom: $spacing-md; } .chart-container { height: 300px; } }
</style>
