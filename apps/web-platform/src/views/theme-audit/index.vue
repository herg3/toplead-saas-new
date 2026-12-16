<template>
  <div class="page-container">
    <div class="page-header">
      <h3 class="page-title">主题审核</h3>
    </div>

    <!-- 筛选 -->
    <div class="filter-bar">
      <el-select v-model="filters.status" placeholder="状态" clearable style="width: 140px;" :teleported="false" @change="loadData">
        <el-option label="全部" value="" />
        <el-option label="待审核" value="PENDING" />
        <el-option label="已通过" value="APPROVED" />
        <el-option label="已拒绝" value="REJECTED" />
      </el-select>
    </div>

    <!-- 表格 -->
    <el-table :data="tableData" v-loading="loading" stripe>
      <el-table-column prop="id" label="ID" width="80" />
      <el-table-column prop="tenant.name" label="商户名称" min-width="150">
        <template #default="{ row }">
          {{ row.tenant?.name || '-' }}
        </template>
      </el-table-column>
      <el-table-column prop="changeType" label="变更类型" width="120">
        <template #default="{ row }">
          <el-tag>{{ changeTypeMap[row.changeType] || row.changeType }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="submitter.nickname" label="提交人" width="100">
        <template #default="{ row }">
          {{ row.submitter?.nickname || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusMap[row.status]?.type">
            {{ statusMap[row.status]?.text }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="createdAt" label="提交时间" width="130">
        <template #default="{ row }">
          {{ formatDate(row.createdAt) }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="200" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link @click="showDetail(row)">查看</el-button>
          <template v-if="row.status === 'PENDING'">
            <el-button type="success" link @click="handleApprove(row)">通过</el-button>
            <el-button type="danger" link @click="handleReject(row)">拒绝</el-button>
          </template>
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

    <!-- 详情弹窗 -->
    <el-dialog v-model="detailVisible" title="主题变更详情" width="800px">
      <div class="detail-content">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="商户">{{ currentRow?.tenant?.name }}</el-descriptions-item>
          <el-descriptions-item label="提交人">{{ currentRow?.submitter?.nickname }}</el-descriptions-item>
          <el-descriptions-item label="变更类型">{{ changeTypeMap[currentRow?.changeType || ''] || currentRow?.changeType }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusMap[currentRow?.status || 'PENDING']?.type">
              {{ statusMap[currentRow?.status || 'PENDING']?.text }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="提交时间">{{ formatDate(currentRow?.createdAt || '') }}</el-descriptions-item>
          <el-descriptions-item v-if="currentRow?.auditedAt" label="审核时间">{{ formatDate(currentRow?.auditedAt) }}</el-descriptions-item>
          <el-descriptions-item v-if="currentRow?.status === 'REJECTED'" label="拒绝原因" :span="2">
            {{ currentRow?.rejectReason }}
          </el-descriptions-item>
        </el-descriptions>

        <div class="compare-section">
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
      </div>

      <template #footer v-if="currentRow?.status === 'PENDING'">
        <el-button @click="detailVisible = false">取消</el-button>
        <el-button type="danger" @click="handleReject(currentRow!)">拒绝</el-button>
        <el-button type="success" @click="handleApprove(currentRow!)">通过</el-button>
      </template>
    </el-dialog>

    <!-- 拒绝原因弹窗 -->
    <el-dialog v-model="rejectVisible" title="拒绝审核" width="400px">
      <el-input
        v-model="rejectReason"
        type="textarea"
        :rows="4"
        placeholder="请输入拒绝原因"
      />
      <template #footer>
        <el-button @click="rejectVisible = false">取消</el-button>
        <el-button type="danger" :loading="submitting" @click="confirmReject">确定拒绝</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { themeAuditApi } from '@/api'
import type { ThemeAudit } from '@/types'

const loading = ref(false)
const submitting = ref(false)
const detailVisible = ref(false)
const rejectVisible = ref(false)
const rejectReason = ref('')
const currentRow = ref<ThemeAudit | null>(null)
const tableData = ref<ThemeAudit[]>([])

const statusMap: Record<string, { text: string; type: string }> = {
  PENDING: { text: '待审核', type: 'warning' },
  APPROVED: { text: '已通过', type: 'success' },
  REJECTED: { text: '已拒绝', type: 'danger' },
}

const changeTypeMap: Record<string, string> = {
  theme: '主题配色',
  banner: 'Banner图片',
  logo: 'Logo',
  business: '业务板块',
  all: '整体配置',
}

const filters = reactive({
  status: '' as string,
})

const pagination = reactive({
  page: 1,
  pageSize: 10,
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

const loadData = async () => {
  loading.value = true
  try {
    const params: any = {
      page: pagination.page,
      pageSize: pagination.pageSize,
    }
    if (filters.status) params.status = filters.status
    
    const res = await themeAuditApi.getList(params)
    tableData.value = res.list || res.items || []
    pagination.total = res.total || 0
  } catch (e) {
    tableData.value = []
    pagination.total = 0
  } finally {
    loading.value = false
  }
}

const showDetail = (row: ThemeAudit) => {
  currentRow.value = row
  detailVisible.value = true
}

const handleApprove = async (row: ThemeAudit) => {
  await ElMessageBox.confirm('确定通过该主题审核吗？', '提示', { type: 'success' })
  submitting.value = true
  try {
    await themeAuditApi.approve(row.id)
    ElMessage.success('已通过')
    detailVisible.value = false
    loadData()
  } catch (e) {
    // ignore
  } finally {
    submitting.value = false
  }
}

const handleReject = (row: ThemeAudit) => {
  currentRow.value = row
  rejectReason.value = ''
  rejectVisible.value = true
}

const confirmReject = async () => {
  if (!rejectReason.value.trim()) {
    ElMessage.warning('请输入拒绝原因')
    return
  }
  submitting.value = true
  try {
    await themeAuditApi.reject(currentRow.value!.id, rejectReason.value)
    ElMessage.success('已拒绝')
    rejectVisible.value = false
    detailVisible.value = false
    loadData()
  } catch (e) {
    // ignore
  } finally {
    submitting.value = false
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
    max-height: 300px;
    overflow-y: auto;
  }
}
</style>
