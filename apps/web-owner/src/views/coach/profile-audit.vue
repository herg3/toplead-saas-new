<template>
  <div class="profile-audit-page">
    <div class="page-header">
      <h1 class="page-title">教练简介审核</h1>
    </div>

    <!-- 筛选栏 -->
    <div class="filter-bar">
      <el-select v-model="filters.status" placeholder="审核状态" clearable @change="loadList">
        <el-option label="待审核" :value="0" />
        <el-option label="已通过" :value="1" />
        <el-option label="已驳回" :value="2" />
      </el-select>
    </div>

    <!-- 审核列表 -->
    <el-table :data="tableData" v-loading="loading" style="width: 100%">
      <el-table-column label="教练信息" width="200">
        <template #default="{ row }">
          <div class="coach-info">
            <el-avatar :size="40" :src="getAuditImageUrl(row.coach?.avatar)">
              {{ row.coach?.name?.charAt(0) }}
            </el-avatar>
            <div class="coach-basic">
              <span class="coach-name">{{ row.coach?.name }}</span>
              <span class="coach-phone">{{ row.coach?.phone }}</span>
            </div>
          </div>
        </template>
      </el-table-column>
      
      <el-table-column label="提交的头像" width="100">
        <template #default="{ row }">
          <el-avatar v-if="row.avatar" :size="60" :src="getAuditImageUrl(row.avatar)" />
          <span v-else class="text-gray">未修改</span>
        </template>
      </el-table-column>
      
      <el-table-column label="提交的简介" min-width="200">
        <template #default="{ row }">
          <span v-if="row.introduction" class="intro-text">{{ row.introduction }}</span>
          <span v-else class="text-gray">未修改</span>
        </template>
      </el-table-column>
      
      <el-table-column label="擅长课程" width="150">
        <template #default="{ row }">
          <div v-if="row.specialty" class="specialty-tags">
            <el-tag v-for="tag in row.specialty.split(',')" :key="tag" size="small" type="info">
              {{ tag }}
            </el-tag>
          </div>
          <span v-else class="text-gray">未修改</span>
        </template>
      </el-table-column>
      
      <el-table-column label="资质证书" width="120">
        <template #default="{ row }">
          <div v-if="parseCerts(row.certifications).length > 0" class="cert-preview">
            <el-image 
              v-for="(cert, idx) in parseCerts(row.certifications).slice(0, 2)" 
              :key="idx"
              :src="getAuditImageUrl(cert)"
              :preview-src-list="parseCerts(row.certifications).map(c => getAuditImageUrl(c))"
              fit="cover"
              class="cert-img"
            />
            <span v-if="parseCerts(row.certifications).length > 2" class="cert-more">
              +{{ parseCerts(row.certifications).length - 2 }}
            </span>
          </div>
          <span v-else class="text-gray">无</span>
        </template>
      </el-table-column>
      
      <el-table-column label="审核状态" width="100">
        <template #default="{ row }">
          <el-tag :type="getStatusType(row.status)" size="small">
            {{ getStatusText(row.status) }}
          </el-tag>
        </template>
      </el-table-column>
      
      <el-table-column label="提交时间" width="160">
        <template #default="{ row }">
          {{ formatDate(row.createdAt) }}
        </template>
      </el-table-column>
      
      <el-table-column label="操作" width="180" fixed="right">
        <template #default="{ row }">
          <template v-if="row.status === 0">
            <el-button type="success" size="small" @click="handleApprove(row)">通过</el-button>
            <el-button type="danger" size="small" @click="handleReject(row)">驳回</el-button>
          </template>
          <template v-else>
            <el-button type="primary" size="small" link @click="showDetail(row)">查看详情</el-button>
          </template>
        </template>
      </el-table-column>
    </el-table>

    <!-- 分页 -->
    <div class="pagination-wrap">
      <el-pagination
        v-model:current-page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :total="pagination.total"
        :page-sizes="[10, 20, 50]"
        layout="total, sizes, prev, pager, next"
        @size-change="loadList"
        @current-change="loadList"
      />
    </div>

    <!-- 驳回弹窗 -->
    <el-dialog v-model="rejectDialogVisible" title="驳回原因" width="500">
      <el-input
        v-model="rejectReason"
        type="textarea"
        :rows="4"
        placeholder="请输入驳回原因，将反馈给教练"
      />
      <template #footer>
        <el-button @click="rejectDialogVisible = false">取消</el-button>
        <el-button type="danger" :loading="submitting" @click="confirmReject">确认驳回</el-button>
      </template>
    </el-dialog>

    <!-- 详情弹窗 -->
    <el-dialog v-model="detailDialogVisible" title="审核详情" width="600">
      <template v-if="currentRow">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="教练姓名">{{ currentRow.coach?.name }}</el-descriptions-item>
          <el-descriptions-item label="提交头像">
            <el-avatar v-if="currentRow.avatar" :size="80" :src="getAuditImageUrl(currentRow.avatar)" />
            <span v-else>未修改</span>
          </el-descriptions-item>
          <el-descriptions-item label="提交简介">{{ currentRow.introduction || '未修改' }}</el-descriptions-item>
          <el-descriptions-item label="擅长课程">{{ currentRow.specialty || '未修改' }}</el-descriptions-item>
          <el-descriptions-item label="资质证书">
            <div v-if="parseCerts(currentRow.certifications).length > 0" class="cert-list">
              <el-image 
                v-for="(cert, idx) in parseCerts(currentRow.certifications)" 
                :key="idx"
                :src="getAuditImageUrl(cert)"
                :preview-src-list="parseCerts(currentRow.certifications).map(c => getAuditImageUrl(c))"
                fit="cover"
                class="cert-img-large"
              />
            </div>
            <span v-else>无</span>
          </el-descriptions-item>
          <el-descriptions-item label="审核状态">
            <el-tag :type="getStatusType(currentRow.status)">{{ getStatusText(currentRow.status) }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item v-if="currentRow.rejectReason" label="驳回原因">
            {{ currentRow.rejectReason }}
          </el-descriptions-item>
          <el-descriptions-item label="提交时间">{{ formatDate(currentRow.createdAt) }}</el-descriptions-item>
          <el-descriptions-item v-if="currentRow.auditedAt" label="审核时间">
            {{ formatDate(currentRow.auditedAt) }}
          </el-descriptions-item>
        </el-descriptions>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { coachApi } from '@/api'
import { ElMessage, ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import { resolvePublicAssetUrl, resolveSignedUploadUrl } from '@/utils/signed-upload-url'

const loading = ref(false)
const submitting = ref(false)
const tableData = ref<any[]>([])
const auditImageUrls = reactive<Record<string, string>>({})

const filters = reactive({
  status: undefined as number | undefined
})

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
})

const rejectDialogVisible = ref(false)
const detailDialogVisible = ref(false)
const rejectReason = ref('')
const currentRow = ref<any>(null)

const getAuditImageUrl = (url: string | null | undefined) => {
  if (!url) return ''
  return auditImageUrls[url] || resolvePublicAssetUrl(url, '')
}

const resolveAuditImageUrl = async (url: string | null | undefined) => {
  if (!url || auditImageUrls[url]) return
  try {
    auditImageUrls[url] = await resolveSignedUploadUrl(url, '')
  } catch {
    auditImageUrls[url] = resolvePublicAssetUrl(url, '')
  }
}

const resolveAuditImageUrls = async (list: any[]) => {
  const urls = new Set<string>()
  list.forEach((row) => {
    if (row.coach?.avatar) urls.add(row.coach.avatar)
    if (row.avatar) urls.add(row.avatar)
    parseCerts(row.certifications).forEach((cert) => urls.add(cert))
  })
  await Promise.all(Array.from(urls).map((url) => resolveAuditImageUrl(url)))
}

const parseCerts = (certsJson: string | null | undefined): string[] => {
  if (!certsJson) return []
  try {
    return JSON.parse(certsJson) || []
  } catch {
    return []
  }
}

const getStatusType = (status: number) => {
  switch (status) {
    case 0: return 'warning'
    case 1: return 'success'
    case 2: return 'danger'
    default: return 'info'
  }
}

const getStatusText = (status: number) => {
  switch (status) {
    case 0: return '待审核'
    case 1: return '已通过'
    case 2: return '已驳回'
    default: return '未知'
  }
}

const formatDate = (date: string) => {
  return dayjs(date).format('YYYY-MM-DD HH:mm')
}

const loadList = async () => {
  loading.value = true
  try {
    const res = await coachApi.getProfileReviews({
      page: pagination.page,
      pageSize: pagination.pageSize,
      status: filters.status
    })
    tableData.value = res.list || []
    await resolveAuditImageUrls(tableData.value)
    pagination.total = res.total || 0
  } catch (error) {
    console.error('加载失败:', error)
  } finally {
    loading.value = false
  }
}

const handleApprove = async (row: any) => {
  try {
    await ElMessageBox.confirm('确认通过该教练的简介审核？通过后将同步更新教练信息。', '确认通过', {
      type: 'success'
    })
    
    await coachApi.auditProfile(row.id, { status: 1 })
    ElMessage.success('审核通过')
    loadList()
  } catch (error: any) {
    if (error !== 'cancel') {
      ElMessage.error(error.message || '操作失败')
    }
  }
}

const handleReject = (row: any) => {
  currentRow.value = row
  rejectReason.value = ''
  rejectDialogVisible.value = true
}

const confirmReject = async () => {
  if (!rejectReason.value.trim()) {
    ElMessage.warning('请输入驳回原因')
    return
  }
  
  submitting.value = true
  try {
    await coachApi.auditProfile(currentRow.value.id, { 
      status: 2, 
      rejectReason: rejectReason.value.trim() 
    })
    ElMessage.success('已驳回')
    rejectDialogVisible.value = false
    loadList()
  } catch (error: any) {
    ElMessage.error(error.message || '操作失败')
  } finally {
    submitting.value = false
  }
}

const showDetail = (row: any) => {
  currentRow.value = row
  detailDialogVisible.value = true
}

onMounted(() => {
  loadList()
})
</script>

<style scoped>
.profile-audit-page {
  padding: 20px;
}

.page-header {
  margin-bottom: 20px;
}

.page-title {
  font-size: 24px;
  font-weight: 600;
  color: #1a1a1a;
  margin: 0;
}

.filter-bar {
  margin-bottom: 20px;
}

.coach-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.coach-basic {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.coach-name {
  font-weight: 600;
  color: #1a1a1a;
}

.coach-phone {
  font-size: 12px;
  color: #888;
}

.text-gray {
  color: #999;
}

.intro-text {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 13px;
  color: #666;
}

.specialty-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.cert-preview {
  display: flex;
  align-items: center;
  gap: 4px;
}

.cert-img {
  width: 40px;
  height: 40px;
  border-radius: 4px;
}

.cert-more {
  font-size: 12px;
  color: #666;
}

.cert-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.cert-img-large {
  width: 100px;
  height: 100px;
  border-radius: 8px;
}

.pagination-wrap {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}
</style>
