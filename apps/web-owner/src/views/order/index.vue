<template>
  <div class="order-page">
    <div class="page-header">
      <h1 class="page-title">订单管理</h1>
      <el-button type="primary" @click="handleExport">
        <el-icon><Download /></el-icon>导出
      </el-button>
    </div>
    
    <!-- 筛选 -->
    <div class="filter-card card">
      <el-form :model="queryParams" inline>
        <el-form-item label="关键词">
          <el-input v-model="queryParams.keyword" placeholder="订单号/会员姓名" clearable style="width: 180px" />
        </el-form-item>
        <el-form-item label="订单类型">
          <el-select v-model="queryParams.type" placeholder="全部" clearable style="width: 120px">
            <el-option label="会员卡" value="CARD" />
            <el-option label="课程" value="COURSE" />
            <el-option label="商品" value="PRODUCT" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="queryParams.status" placeholder="全部" clearable style="width: 120px">
            <el-option label="待支付" value="PENDING" />
            <el-option label="已支付" value="PAID" />
            <el-option label="已退款" value="REFUNDED" />
            <el-option label="已取消" value="CANCELLED" />
          </el-select>
        </el-form-item>
        <el-form-item label="时间">
          <el-date-picker v-model="dateRange" type="daterange" range-separator="至" start-placeholder="开始" end-placeholder="结束" style="width: 240px" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadData">查询</el-button>
          <el-button @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </div>
    
    <!-- 数据表格 -->
    <div class="table-card card">
      <el-table :data="tableData" v-loading="loading">
        <el-table-column prop="orderNo" label="订单号" width="160" />
        <el-table-column prop="memberName" label="会员" width="100" />
        <el-table-column prop="memberPhone" label="手机号" width="130">
          <template #default="{ row }">{{ formatPhone(row.memberPhone) }}</template>
        </el-table-column>
        <el-table-column label="类型" width="80">
          <template #default="{ row }">
            <el-tag size="small" :type="getOrderTypeTag(row.type)">{{ getOrderTypeText(row.type) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="productName" label="商品" />
        <el-table-column prop="amount" label="金额" width="100">
          <template #default="{ row }">{{ formatMoney(row.amount) }}</template>
        </el-table-column>
        <el-table-column label="支付方式" width="100">
          <template #default="{ row }">{{ getPaymentText(row.paymentMethod) }}</template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)" size="small">{{ getStatusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="创建时间" width="170" />
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="handleView(row)">详情</el-button>
            <el-button type="danger" link @click="handleRefund(row)" v-if="row.status === 'PAID'">退款</el-button>
          </template>
        </el-table-column>
      </el-table>
      
      <div class="pagination-wrap">
        <el-pagination
          v-model:current-page="queryParams.page"
          v-model:page-size="queryParams.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next"
          @size-change="loadData"
          @current-change="loadData"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import type { Order } from '@/types'
import { formatPhone, formatMoney, getStatusType, getStatusText } from '@/utils'
import { exportOrders } from '@/utils/export'
import { ElMessage, ElMessageBox } from 'element-plus'

const queryParams = reactive({ keyword: '', type: '', status: '', page: 1, pageSize: 10 })
const dateRange = ref<[Date, Date] | null>(null)
const loading = ref(false)
const tableData = ref<Order[]>([])
const total = ref(0)

const mockOrders: Order[] = [
  { id: 1, orderNo: 'ORD20240301001', memberId: 1, memberName: '张三', memberPhone: '13800138001', type: 'CARD', productName: '月卡', amount: 299, paymentMethod: 'WECHAT', status: 'PAID', paidAt: '2024-03-01 10:30:00', refundedAt: null, createdAt: '2024-03-01 10:28:00' },
  { id: 2, orderNo: 'ORD20240301002', memberId: 2, memberName: '李四', memberPhone: '13800138002', type: 'COURSE', productName: '私教课程10节', amount: 1999, paymentMethod: 'WECHAT', status: 'PAID', paidAt: '2024-03-01 11:20:00', refundedAt: null, createdAt: '2024-03-01 11:18:00' },
  { id: 3, orderNo: 'ORD20240301003', memberId: 3, memberName: '王五', memberPhone: '13800138003', type: 'CARD', productName: '季卡', amount: 799, paymentMethod: 'ALIPAY', status: 'PENDING', paidAt: null, refundedAt: null, createdAt: '2024-03-01 14:05:00' },
  { id: 4, orderNo: 'ORD20240228001', memberId: 4, memberName: '赵六', memberPhone: '13800138004', type: 'PRODUCT', productName: '运动水杯', amount: 99, paymentMethod: 'CASH', status: 'REFUNDED', paidAt: '2024-02-28 16:30:00', refundedAt: '2024-02-28 17:00:00', createdAt: '2024-02-28 16:28:00' },
]

const getOrderTypeTag = (type: string): 'success' | 'primary' | 'warning' | 'info' =>
  ({ CARD: 'success', COURSE: 'primary', PRODUCT: 'warning' }[type] as 'success' | 'primary' | 'warning' | 'info' || 'info')
const getOrderTypeText = (type: string) => ({ CARD: '会员卡', COURSE: '课程', PRODUCT: '商品' }[type] || type)
const getPaymentText = (method: string) => ({ WECHAT: '微信', ALIPAY: '支付宝', CASH: '现金', TRANSFER: '转账' }[method] || method)

const loadData = () => { tableData.value = mockOrders; total.value = mockOrders.length }
const handleReset = () => { queryParams.keyword = ''; queryParams.type = ''; queryParams.status = ''; dateRange.value = null; loadData() }
const handleView = (row: Order) => { ElMessage.info(`订单详情：${row.orderNo}`) }

const handleRefund = async (row: Order) => {
  const { value } = await ElMessageBox.prompt('请输入退款原因', '申请退款', { inputPlaceholder: '退款原因' }).catch(() => ({ value: '' }))
  if (!value) return
  row.status = 'REFUNDED'
  ElMessage.success('退款申请已提交')
}

const handleExport = () => { exportOrders(tableData.value); ElMessage.success('导出成功') }

onMounted(loadData)
</script>

<style lang="scss" scoped>
@use '@/styles/variables.scss' as *;

.order-page { display: flex; flex-direction: column; gap: $spacing-lg; }
.page-header { display: flex; justify-content: space-between; align-items: center; .page-title { font-size: 20px; font-weight: 600; } }
.filter-card .el-form { display: flex; flex-wrap: wrap; gap: $spacing-sm; }
.filter-card .el-form-item { margin-bottom: 0; }
.pagination-wrap { margin-top: $spacing-lg; display: flex; justify-content: flex-end; }
</style>
