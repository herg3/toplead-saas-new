<template>
  <div class="dashboard-page">
    <!-- 统计卡片 -->
    <div class="stats-row">
      <div class="stat-card">
        <div class="stat-icon revenue"><el-icon><Money /></el-icon></div>
        <div class="stat-content">
          <div class="stat-value">{{ formatMoney(stats.todayRevenue) }}</div>
          <div class="stat-label">今日营业额</div>
        </div>
        <div class="stat-change" :class="{ up: stats.todayRevenueChange >= 0 }">
          <el-icon><CaretTop v-if="stats.todayRevenueChange >= 0" /><CaretBottom v-else /></el-icon>
          {{ Math.abs(stats.todayRevenueChange).toFixed(1) }}%
        </div>
      </div>
      
      <div class="stat-card">
        <div class="stat-icon member"><el-icon><User /></el-icon></div>
        <div class="stat-content">
          <div class="stat-value">{{ stats.newMembers }}</div>
          <div class="stat-label">新增会员</div>
        </div>
        <div class="stat-change" :class="{ up: stats.newMembersChange >= 0 }">
          <el-icon><CaretTop v-if="stats.newMembersChange >= 0" /><CaretBottom v-else /></el-icon>
          {{ Math.abs(stats.newMembersChange).toFixed(1) }}%
        </div>
      </div>
      
      <div class="stat-card">
        <div class="stat-icon booking"><el-icon><Calendar /></el-icon></div>
        <div class="stat-content">
          <div class="stat-value">{{ stats.todayBookings }}</div>
          <div class="stat-label">今日预约</div>
        </div>
        <div class="stat-change" :class="{ up: stats.todayBookingsChange >= 0 }">
          <el-icon><CaretTop v-if="stats.todayBookingsChange >= 0" /><CaretBottom v-else /></el-icon>
          {{ Math.abs(stats.todayBookingsChange).toFixed(1) }}%
        </div>
      </div>
      
      <div class="stat-card">
        <div class="stat-icon pending"><el-icon><Bell /></el-icon></div>
        <div class="stat-content">
          <div class="stat-value">{{ stats.pendingTasks }}</div>
          <div class="stat-label">待处理</div>
        </div>
        <el-button type="primary" link size="small" @click="router.push('/order')">
          查看详情
        </el-button>
      </div>
    </div>
    
    <!-- 图表区域 -->
    <div class="chart-row">
      <div class="chart-card">
        <div class="card-header">
          <h3 class="card-title">营业趋势</h3>
          <el-radio-group v-model="chartDays" size="small" @change="loadTrend">
            <el-radio-button :value="7">近7天</el-radio-button>
            <el-radio-button :value="30">近30天</el-radio-button>
          </el-radio-group>
        </div>
        <div ref="trendChartRef" class="chart-container"></div>
      </div>
    </div>
    
    <!-- 列表区域 -->
    <div class="list-row">
      <!-- 最新订单 -->
      <div class="list-card">
        <div class="card-header">
          <h3 class="card-title">最新订单</h3>
          <el-button type="primary" link @click="router.push('/order')">查看全部</el-button>
        </div>
        <el-table :data="recentOrders" stripe>
          <el-table-column prop="orderNo" label="订单号" width="140" />
          <el-table-column prop="memberName" label="会员" width="100" />
          <el-table-column prop="productName" label="商品" />
          <el-table-column prop="amount" label="金额" width="100">
            <template #default="{ row }">{{ formatMoney(row.amount) }}</template>
          </el-table-column>
          <el-table-column prop="status" label="状态" width="80">
            <template #default="{ row }">
              <el-tag :type="getStatusType(row.status)" size="small">
                {{ getStatusText(row.status) }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </div>
      
      <!-- 即将到期会员 -->
      <div class="list-card">
        <div class="card-header">
          <h3 class="card-title">即将到期会员</h3>
          <el-button type="primary" link @click="router.push('/member')">查看全部</el-button>
        </div>
        <el-table :data="expiringMembers" stripe>
          <el-table-column prop="nickname" label="会员姓名" />
          <el-table-column prop="phone" label="手机号" width="120">
            <template #default="{ row }">{{ formatPhone(row.phone) }}</template>
          </el-table-column>
          <el-table-column label="到期日" width="100">
            <template #default="{ row }">
              {{ formatDate(row.memberCards?.[0]?.endDate) }}
            </template>
          </el-table-column>
          <el-table-column label="操作" width="80">
            <template #default="{ row }">
              <el-button type="primary" link size="small" @click="sendReminder(row)">
                提醒
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import * as echarts from 'echarts'
import { dashboardApi, memberApi } from '@/api'
import type { DashboardStats, Order, Member } from '@/types'
import { formatMoney, formatPhone, formatDate, getStatusType, getStatusText } from '@/utils'
import { ElMessage } from 'element-plus'

const router = useRouter()

// 统计数据
const stats = ref<DashboardStats>({
  todayRevenue: 12580,
  todayRevenueChange: 12.5,
  newMembers: 8,
  newMembersChange: -5.2,
  todayBookings: 45,
  todayBookingsChange: 8.3,
  pendingTasks: 5,
})

// 图表相关
const chartDays = ref(7)
const trendChartRef = ref<HTMLDivElement>()
let trendChart: echarts.ECharts | null = null

// 列表数据
const recentOrders = ref<Order[]>([
  { id: 1, orderNo: 'ORD20240301001', memberId: 1, memberName: '张三', memberPhone: '13800138001', type: 'CARD', productName: '月卡', amount: 299, paymentMethod: 'WECHAT', status: 'PAID', paidAt: '2024-03-01 10:30:00', refundedAt: null, createdAt: '2024-03-01 10:28:00' },
  { id: 2, orderNo: 'ORD20240301002', memberId: 2, memberName: '李四', memberPhone: '13800138002', type: 'COURSE', productName: '私教课程10节', amount: 1999, paymentMethod: 'WECHAT', status: 'PAID', paidAt: '2024-03-01 11:20:00', refundedAt: null, createdAt: '2024-03-01 11:18:00' },
  { id: 3, orderNo: 'ORD20240301003', memberId: 3, memberName: '王五', memberPhone: '13800138003', type: 'CARD', productName: '季卡', amount: 799, paymentMethod: 'ALIPAY', status: 'PENDING', paidAt: null, refundedAt: null, createdAt: '2024-03-01 14:05:00' },
])

const expiringMembers = ref<Member[]>([
  { id: 1, phone: '13800138001', nickname: '张三', avatar: '', gender: 1, birthday: '1990-01-15', memberCards: [{ id: 1, name: '月卡', type: 'DURATION', totalTimes: null, remainingTimes: null, startDate: '2024-02-01', endDate: '2024-03-05', status: 'ACTIVE' }], tags: [], coachId: 1, coachName: '李教练', totalBookings: 20, totalConsumption: 2999, lastVisitAt: '2024-03-01', createdAt: '2024-01-15', status: 'ACTIVE' },
  { id: 2, phone: '13800138002', nickname: '李四', avatar: '', gender: 0, birthday: '1995-06-20', memberCards: [{ id: 2, name: '次卡', type: 'TIMES', totalTimes: 30, remainingTimes: 3, startDate: '2024-01-01', endDate: '2024-06-30', status: 'ACTIVE' }], tags: [], coachId: null, coachName: null, totalBookings: 27, totalConsumption: 1999, lastVisitAt: '2024-02-28', createdAt: '2024-01-01', status: 'ACTIVE' },
])

// 加载统计数据
const loadStats = async () => {
  try {
    // const data = await dashboardApi.getStats()
    // stats.value = data
  } catch {
    // Mock data already set
  }
}

// 加载趋势数据
const loadTrend = async () => {
  try {
    // const data = await dashboardApi.getTrend(chartDays.value)
    // 使用 mock 数据
    const mockData = Array.from({ length: chartDays.value }, (_, i) => {
      const date = new Date()
      date.setDate(date.getDate() - (chartDays.value - 1 - i))
      return {
        date: `${date.getMonth() + 1}/${date.getDate()}`,
        revenue: Math.floor(Math.random() * 5000) + 3000,
        bookings: Math.floor(Math.random() * 30) + 20,
      }
    })
    
    updateTrendChart(mockData)
  } catch {
    // Error handled
  }
}

// 更新趋势图表
const updateTrendChart = (data: { date: string; revenue: number; bookings: number }[]) => {
  if (!trendChart) return
  
  trendChart.setOption({
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' },
    },
    legend: {
      data: ['营业额', '预约数'],
      top: 0,
      right: 0,
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: data.map(d => d.date),
      axisLine: { lineStyle: { color: '#E8E6E2' } },
      axisLabel: { color: '#666' },
    },
    yAxis: [
      {
        type: 'value',
        name: '营业额',
        position: 'left',
        axisLine: { show: false },
        splitLine: { lineStyle: { color: '#F0EEE8' } },
        axisLabel: { color: '#666', formatter: (v: number) => `¥${v}` },
      },
      {
        type: 'value',
        name: '预约数',
        position: 'right',
        axisLine: { show: false },
        splitLine: { show: false },
        axisLabel: { color: '#666' },
      },
    ],
    series: [
      {
        name: '营业额',
        type: 'bar',
        yAxisIndex: 0,
        data: data.map(d => d.revenue),
        itemStyle: { color: '#9A8B5A', borderRadius: [4, 4, 0, 0] },
        barWidth: '40%',
      },
      {
        name: '预约数',
        type: 'line',
        yAxisIndex: 1,
        data: data.map(d => d.bookings),
        itemStyle: { color: '#C4A35A' },
        smooth: true,
      },
    ],
  })
}

// 发送提醒
const sendReminder = async (member: Member) => {
  try {
    await memberApi.sendNotification([member.id], '您的会员卡即将到期，请及时续费！')
    ElMessage.success('提醒已发送')
  } catch {
    ElMessage.success('提醒已发送') // Mock
  }
}

// 初始化图表
const initChart = () => {
  if (trendChartRef.value) {
    trendChart = echarts.init(trendChartRef.value)
    loadTrend()
  }
}

// 窗口大小变化时重绘图表
const handleResize = () => {
  trendChart?.resize()
}

onMounted(() => {
  loadStats()
  initChart()
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  trendChart?.dispose()
})
</script>

<style lang="scss" scoped>
@use '@/styles/variables.scss' as *;

.dashboard-page {
  display: flex;
  flex-direction: column;
  gap: $spacing-lg;
}

// 统计卡片
.stats-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: $spacing-lg;
}

.stat-card {
  background-color: $color-bg-card;
  border-radius: $radius-lg;
  padding: $spacing-lg;
  display: flex;
  align-items: center;
  gap: $spacing-md;
  box-shadow: $shadow-sm;
}

.stat-icon {
  width: 56px;
  height: 56px;
  border-radius: $radius-md;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  
  &.revenue {
    background-color: rgba(#9A8B5A, 0.1);
    color: #9A8B5A;
  }
  
  &.member {
    background-color: rgba(#67C23A, 0.1);
    color: #67C23A;
  }
  
  &.booking {
    background-color: rgba(#409EFF, 0.1);
    color: #409EFF;
  }
  
  &.pending {
    background-color: rgba(#E6A23C, 0.1);
    color: #E6A23C;
  }
}

.stat-content {
  flex: 1;
  
  .stat-value {
    font-size: 24px;
    font-weight: 700;
    color: $color-text-primary;
  }
  
  .stat-label {
    font-size: 14px;
    color: $color-text-tertiary;
    margin-top: 4px;
  }
}

.stat-change {
  font-size: 14px;
  color: #F56C6C;
  display: flex;
  align-items: center;
  
  &.up {
    color: #67C23A;
  }
}

// 图表区域
.chart-row {
  display: grid;
  grid-template-columns: 1fr;
  gap: $spacing-lg;
}

.chart-card,
.list-card {
  background-color: $color-bg-card;
  border-radius: $radius-lg;
  padding: $spacing-lg;
  box-shadow: $shadow-sm;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: $spacing-md;
  
  .card-title {
    font-size: 16px;
    font-weight: 600;
    color: $color-text-primary;
  }
}

.chart-container {
  height: 300px;
}

// 列表区域
.list-row {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: $spacing-lg;
}

// 响应式
@media (max-width: 1200px) {
  .stats-row {
    grid-template-columns: repeat(2, 1fr);
  }
  
  .list-row {
    grid-template-columns: 1fr;
  }
}
</style>
