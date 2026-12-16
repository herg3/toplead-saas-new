<template>
  <div class="application-page">
    <!-- 页面标题 -->
    <div class="page-header">
      <h2>入驻申请审核</h2>
      <p>管理商户入驻申请，审核通过后自动开通商家后台</p>
    </div>

    <!-- 筛选栏 -->
    <el-card class="filter-card">
      <el-form :inline="true" :model="queryParams">
        <el-form-item label="状态">
          <el-select v-model="queryParams.status" placeholder="全部状态" clearable style="width: 150px" :teleported="false">
            <el-option label="待审核" :value="0" />
            <el-option label="已通过" :value="1" />
            <el-option label="已拒绝" :value="2" />
          </el-select>
        </el-form-item>
        <el-form-item label="搜索">
          <el-input v-model="queryParams.keyword" placeholder="店铺名/手机号" clearable style="width: 200px" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadData">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 数据表格 -->
    <el-card class="table-card">
      <el-table :data="tableData" v-loading="loading" stripe>
        <el-table-column prop="id" label="ID" width="80" />
        <el-table-column prop="name" label="店铺名称" min-width="150" />
        <el-table-column prop="contactName" label="联系人" width="100" />
        <el-table-column prop="contactPhone" label="联系电话" width="130" />
        <el-table-column prop="address" label="地址" min-width="200" show-overflow-tooltip />
        <el-table-column label="营业执照" width="100">
          <template #default="{ row }">
            <el-image 
              v-if="row.businessLicense" 
              :src="getBusinessLicenseUrl(row.businessLicense)"
              :preview-src-list="[getBusinessLicenseUrl(row.businessLicense)]"
              style="width: 60px; height: 40px; cursor: pointer"
              fit="cover"
            />
            <span v-else class="text-gray">未上传</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)">{{ getStatusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="申请时间" width="170">
          <template #default="{ row }">
            {{ formatDate(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button v-if="row.status === 0" type="success" size="small" @click="handleAudit(row, 1)">通过</el-button>
            <el-button v-if="row.status === 0" type="danger" size="small" @click="handleAudit(row, 2)">拒绝</el-button>
            <el-button size="small" @click="handleView(row)">详情</el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页 -->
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
    </el-card>

    <!-- 详情弹窗 -->
    <el-dialog v-model="detailVisible" title="申请详情" width="600px">
      <el-descriptions :column="2" border v-if="currentRow">
        <el-descriptions-item label="店铺名称" :span="2">{{ currentRow.name }}</el-descriptions-item>
        <el-descriptions-item label="联系人">{{ currentRow.contactName }}</el-descriptions-item>
        <el-descriptions-item label="联系电话">{{ currentRow.contactPhone }}</el-descriptions-item>
        <el-descriptions-item label="邮箱" :span="2">{{ currentRow.email || '-' }}</el-descriptions-item>
        <el-descriptions-item label="地址" :span="2">{{ currentRow.address || '-' }}</el-descriptions-item>
        <el-descriptions-item label="简介" :span="2">{{ currentRow.description || '-' }}</el-descriptions-item>
        <el-descriptions-item label="营业执照" :span="2">
          <el-image 
            v-if="currentRow.businessLicense" 
            :src="getBusinessLicenseUrl(currentRow.businessLicense)"
            :preview-src-list="[getBusinessLicenseUrl(currentRow.businessLicense)]"
            style="max-width: 300px; max-height: 200px; cursor: pointer"
            fit="contain"
          />
          <span v-else class="text-gray">未上传</span>
        </el-descriptions-item>
        <el-descriptions-item label="状态">
          <el-tag :type="getStatusType(currentRow.status)">{{ getStatusText(currentRow.status) }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="申请时间">{{ formatDate(currentRow.createdAt) }}</el-descriptions-item>
        <el-descriptions-item label="审核时间" v-if="currentRow.auditedAt">{{ formatDate(currentRow.auditedAt) }}</el-descriptions-item>
        <el-descriptions-item label="拒绝原因" :span="2" v-if="currentRow.status === 2">
          <span class="text-danger">{{ currentRow.rejectReason || '-' }}</span>
        </el-descriptions-item>
        <el-descriptions-item label="商户ID" v-if="currentRow.tenantId">
          <el-tag type="success">tenant_id = {{ currentRow.tenantId }}</el-tag>
        </el-descriptions-item>
      </el-descriptions>
      <template #footer>
        <el-button @click="detailVisible = false">关闭</el-button>
        <el-button v-if="currentRow?.status === 0" type="success" @click="handleAudit(currentRow, 1)">审核通过</el-button>
        <el-button v-if="currentRow?.status === 0" type="danger" @click="handleAudit(currentRow, 2)">审核拒绝</el-button>
      </template>
    </el-dialog>

    <!-- 审核弹窗 -->
    <el-dialog v-model="auditVisible" :title="auditForm.status === 1 ? '审核通过' : '审核拒绝'" width="500px">
      <el-form :model="auditForm" label-width="100px">
        <el-form-item label="店铺名称">
          <span>{{ currentRow?.name }}</span>
        </el-form-item>
        <el-form-item label="联系人">
          <span>{{ currentRow?.contactName }} ({{ currentRow?.contactPhone }})</span>
        </el-form-item>
        <el-form-item v-if="auditForm.status === 1" label="订阅套餐">
          <el-select v-model="auditForm.planId" placeholder="选择套餐(可选)" style="width: 100%" :teleported="false">
            <el-option label="不选择套餐" :value="undefined" />
            <el-option v-for="plan in planList" :key="plan.id" :label="plan.displayName" :value="plan.id" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="auditForm.status === 1" label="到期时间">
          <el-date-picker v-model="auditForm.expiredAt" type="date" placeholder="选择到期时间" style="width: 100%" :teleported="false" />
        </el-form-item>
        <el-form-item v-if="auditForm.status === 2" label="拒绝原因">
          <el-input v-model="auditForm.rejectReason" type="textarea" :rows="3" placeholder="请输入拒绝原因" />
        </el-form-item>
        <el-alert v-if="auditForm.status === 1" type="info" :closable="false" style="margin-top: 10px">
          <template #title>
            审核通过后，系统将自动：<br/>
            1. 创建商户账号（登录手机号：{{ currentRow?.contactPhone }}）<br/>
            2. 设置默认密码：123456<br/>
            3. 初始化商户数据<br/>
            4. 商户自动上线到小程序
          </template>
        </el-alert>
      </el-form>
      <template #footer>
        <el-button @click="auditVisible = false">取消</el-button>
        <el-button :type="auditForm.status === 1 ? 'success' : 'danger'" :loading="submitting" @click="submitAudit">
          {{ auditForm.status === 1 ? '确认通过' : '确认拒绝' }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import http from '@/api'
import { resolvePublicAssetUrl, resolveSignedUploadUrl } from '@/utils/signed-upload-url'

interface Application {
  id: number
  name: string
  contactName: string
  contactPhone: string
  email?: string
  address?: string
  businessLicense?: string
  description?: string
  status: number
  auditedAt?: string
  rejectReason?: string
  tenantId?: number
  createdAt: string
}

interface Plan {
  id: number
  name: string
  displayName: string
}

const loading = ref(false)
const submitting = ref(false)
const tableData = ref<Application[]>([])
const businessLicenseUrls = reactive<Record<string, string>>({})
const total = ref(0)
const detailVisible = ref(false)
const auditVisible = ref(false)
const currentRow = ref<Application | null>(null)
const planList = ref<Plan[]>([])

const queryParams = reactive({
  page: 1,
  pageSize: 20,
  status: undefined as number | undefined,
  keyword: ''
})

const auditForm = reactive({
  status: 1,
  planId: undefined as number | undefined,
  expiredAt: '',
  rejectReason: ''
})

const getBusinessLicenseUrl = (url?: string): string => {
  if (!url) return ''
  return businessLicenseUrls[url] || resolvePublicAssetUrl(url, '')
}

const resolveBusinessLicenseUrls = async (list: Application[]) => {
  const urls = Array.from(new Set(list.map((item) => item.businessLicense).filter(Boolean))) as string[]
  await Promise.all(
    urls.map(async (url) => {
      try {
        businessLicenseUrls[url] = await resolveSignedUploadUrl(url, '')
      } catch {
        businessLicenseUrls[url] = resolvePublicAssetUrl(url, '')
      }
    })
  )
}

const getStatusType = (status: number): string => {
  const map: Record<number, string> = { 0: 'warning', 1: 'success', 2: 'danger' }
  return map[status] || 'info'
}

const getStatusText = (status: number): string => {
  const map: Record<number, string> = { 0: '待审核', 1: '已通过', 2: '已拒绝' }
  return map[status] || '未知'
}

const formatDate = (date: string): string => {
  if (!date) return '-'
  return new Date(date).toLocaleString('zh-CN')
}

const loadData = async () => {
  loading.value = true
  try {
    const res = await http.get<{ list: Application[], total: number }>('/platform/tenant/applications', {
      params: queryParams
    })
    tableData.value = res.list || []
    await resolveBusinessLicenseUrls(tableData.value)
    total.value = res.total || 0
  } catch (error) {
    console.error('加载数据失败:', error)
  } finally {
    loading.value = false
  }
}

const loadPlans = async () => {
  try {
    const res = await http.get<{ list: Plan[] }>('/platform/subscription/plans')
    planList.value = res.list || []
  } catch (error) {
    console.error('加载套餐失败:', error)
  }
}

const resetQuery = () => {
  queryParams.page = 1
  queryParams.status = undefined
  queryParams.keyword = ''
  loadData()
}

const handleView = (row: Application) => {
  currentRow.value = row
  detailVisible.value = true
}

const handleAudit = (row: Application, status: number) => {
  currentRow.value = row
  auditForm.status = status
  auditForm.planId = undefined
  auditForm.expiredAt = ''
  auditForm.rejectReason = ''
  
  if (status === 1) {
    // 默认30天后到期
    const expiredDate = new Date()
    expiredDate.setDate(expiredDate.getDate() + 30)
    auditForm.expiredAt = expiredDate.toISOString().split('T')[0]
  }
  
  auditVisible.value = true
  detailVisible.value = false
}

const submitAudit = async () => {
  if (!currentRow.value) return
  
  if (auditForm.status === 2 && !auditForm.rejectReason.trim()) {
    ElMessage.warning('请输入拒绝原因')
    return
  }
  
  submitting.value = true
  try {
    await http.put(`/platform/tenant/applications/${currentRow.value.id}/audit`, {
      status: auditForm.status,
      planId: auditForm.planId,
      expiredAt: auditForm.expiredAt,
      rejectReason: auditForm.rejectReason
    })
    
    ElMessage.success(auditForm.status === 1 ? '审核通过，商户已自动开通' : '已拒绝该申请')
    auditVisible.value = false
    loadData()
  } catch (error: any) {
    ElMessage.error(error?.message || '操作失败')
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  loadData()
  loadPlans()
})
</script>

<style scoped>
.application-page {
  padding: 20px;
}

.page-header {
  margin-bottom: 20px;
}

.page-header h2 {
  margin: 0 0 8px 0;
  font-size: 20px;
  font-weight: 600;
}

.page-header p {
  margin: 0;
  color: #666;
  font-size: 14px;
}

.filter-card {
  margin-bottom: 20px;
}

.table-card {
  margin-bottom: 20px;
}

.pagination-wrap {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}

.text-gray {
  color: #999;
}

.text-danger {
  color: #f56c6c;
}
</style>
