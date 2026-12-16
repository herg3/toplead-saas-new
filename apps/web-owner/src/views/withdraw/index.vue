<template>
  <div class="withdraw-page">
    <div class="page-header">
      <h2 class="page-title">提现审核</h2>
    </div>

    <el-card class="filter-card" shadow="never">
      <el-form :inline="true" :model="query">
        <el-form-item label="状态">
          <el-select v-model="query.status" placeholder="全部" clearable style="width: 140px" :teleported="false">
            <el-option label="全部" value="" />
            <el-option label="待审核" :value="0" />
            <el-option label="处理中" :value="1" />
            <el-option label="已完成" :value="2" />
            <el-option label="已拒绝" :value="3" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadList">查询</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card class="table-card" shadow="never">
      <el-table :data="list" v-loading="loading" border stripe>
        <el-table-column label="ID" prop="id" width="60" />
        <el-table-column label="教练" min-width="100">
          <template #default="{ row }">
            {{ row.coach?.name || '-' }}
          </template>
        </el-table-column>
        <el-table-column label="手机" min-width="120">
          <template #default="{ row }">
            {{ row.coach?.phone || '-' }}
          </template>
        </el-table-column>
        <el-table-column label="提现金额" width="110">
          <template #default="{ row }">
            <span class="amount-text">￥{{ Number(row.amount).toFixed(2) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="到账金额" width="110">
          <template #default="{ row }">
            ￥{{ Number(row.actualAmount).toFixed(2) }}
          </template>
        </el-table-column>
        <el-table-column label="提现方式" width="100">
          <template #default="{ row }">
            <el-tag size="small" :type="accountTypeTag(row.accountType)">{{ row.accountType }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="收款账号" min-width="140">
          <template #default="{ row }">
            <div>{{ row.accountName }}</div>
            <div v-if="row.accountNo" class="account-no">{{ row.accountNo }}</div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="申请时间" width="160">
          <template #default="{ row }">
            {{ formatTime(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="100">
          <template #default="{ row }">
            {{ row.remark || '-' }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <template v-if="row.status === 0">
              <el-button size="small" type="success" @click="approve(row)">通过</el-button>
              <el-button size="small" type="danger" @click="openReject(row)">拒绝</el-button>
            </template>
            <template v-else-if="row.status === 1">
              <el-button size="small" type="primary" @click="markDone(row)">标记完成</el-button>
              <el-button size="small" type="danger" @click="openReject(row)">拒绝</el-button>
            </template>
            <template v-else>
              <span class="no-action">-</span>
            </template>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-wrap">
        <el-pagination
          v-model:current-page="query.page"
          v-model:page-size="query.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next"
          @current-change="loadList"
          @size-change="loadList"
        />
      </div>
    </el-card>

    <el-dialog v-model="rejectDialog.visible" title="拒绝原因" width="400px" :teleported="false">
      <el-input
        v-model="rejectDialog.remark"
        type="textarea"
        :rows="3"
        placeholder="请输入拒绝原因"
      />
      <template #footer>
        <el-button @click="rejectDialog.visible = false">取消</el-button>
        <el-button type="danger" @click="confirmReject">确认拒绝</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { http } from '@/utils/request'

type WithdrawRow = {
  id: number
  amount: number
  actualAmount: number
  accountType: string
  accountName: string
  accountNo?: string
  status: number
  createdAt: string
  remark?: string
  coach?: {
    name?: string
    phone?: string
  }
}

const loading = ref(false)
const list = ref<WithdrawRow[]>([])
const total = ref(0)

const query = reactive({
  status: '' as '' | number,
  page: 1,
  pageSize: 20,
})

const rejectDialog = reactive({
  visible: false,
  remark: '',
  record: null as WithdrawRow | null,
})

const loadList = async () => {
  loading.value = true
  try {
    const params: Record<string, number> = { page: query.page, pageSize: query.pageSize }
    if (query.status !== '') params.status = query.status
    const res = await http.get<{ list?: WithdrawRow[]; total?: number }>('/coach/withdraw-list', params)
    list.value = res?.list || []
    total.value = res?.total || 0
  } catch (e: any) {
    ElMessage.error(e?.message || '加载失败')
  } finally {
    loading.value = false
  }
}

const processWithdraw = async (id: number, status: number, remark?: string) => {
  await http.put(`/coach/withdraw/${id}/process`, { status, remark })
  ElMessage.success('操作成功')
  loadList()
}

const approve = (row: WithdrawRow) => {
  processWithdraw(row.id, 1)
}

const markDone = (row: WithdrawRow) => {
  processWithdraw(row.id, 2)
}

const openReject = (row: WithdrawRow) => {
  rejectDialog.record = row
  rejectDialog.remark = ''
  rejectDialog.visible = true
}

const confirmReject = async () => {
  if (!rejectDialog.record) return
  await processWithdraw(rejectDialog.record.id, 3, rejectDialog.remark)
  rejectDialog.visible = false
}

const statusText = (status: number) => {
  const map: Record<number, string> = { 0: '待审核', 1: '处理中', 2: '已完成', 3: '已拒绝' }
  return map[status] ?? '未知'
}

const statusTag = (status: number): 'warning' | 'primary' | 'success' | 'danger' | 'info' => {
  const map: Record<number, 'warning' | 'primary' | 'success' | 'danger'> = { 0: 'warning', 1: 'primary', 2: 'success', 3: 'danger' }
  return map[status] ?? 'info'
}

const accountTypeTag = (accountType: string): 'success' | 'primary' | 'info' => {
  if (accountType === '微信') return 'success'
  if (accountType === '支付宝') return 'primary'
  return 'info'
}

const formatTime = (value: string) => {
  if (!value) return '-'
  return new Date(value).toLocaleString('zh-CN', { hour12: false })
}

onMounted(loadList)
</script>

<style scoped>
.withdraw-page {
  padding: 20px;
}

.page-header {
  margin-bottom: 16px;
}

.page-title {
  font-size: 20px;
  font-weight: 600;
  color: #303133;
  margin: 0;
}

.filter-card {
  margin-bottom: 16px;
}

.table-card {
  margin-bottom: 16px;
}

.amount-text {
  font-weight: 600;
  color: #e6a23c;
}

.account-no {
  font-size: 12px;
  color: #909399;
}

.no-action {
  color: #c0c4cc;
}

.pagination-wrap {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
