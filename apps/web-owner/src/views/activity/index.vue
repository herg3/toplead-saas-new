<template>
  <div class="activity-page">
    <div class="page-header">
      <div>
        <h2>热门活动</h2>
        <p>配置小程序端活动图片、描述与报名门槛</p>
      </div>
      <el-button type="primary" @click="openDialog()">
        <el-icon><Plus /></el-icon>
        新增活动
      </el-button>
    </div>

    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span class="card-title">活动列表</span>
          <div class="header-actions">
            <el-select v-model="filters.status" placeholder="状态" clearable style="width: 120px" @change="loadActivities">
              <el-option label="上架" :value="1" />
              <el-option label="下架" :value="0" />
            </el-select>
            <el-input
              v-model="filters.keyword"
              placeholder="搜索活动名称"
              clearable
              style="width: 220px"
              @clear="loadActivities"
              @keyup.enter="loadActivities"
            >
              <template #append>
                <el-button @click="loadActivities"><el-icon><Search /></el-icon></el-button>
              </template>
            </el-input>
          </div>
        </div>
      </template>

      <el-table :data="activities" v-loading="loading" stripe>
        <el-table-column label="封面" width="120">
          <template #default="{ row }">
            <el-image
              v-if="row.coverImage"
              :src="row.coverImage"
              :preview-src-list="[row.coverImage]"
              fit="cover"
              class="activity-cover"
            />
            <span v-else class="no-image">暂无封面</span>
          </template>
        </el-table-column>
        <el-table-column prop="title" label="活动名称" min-width="160" />
        <el-table-column label="活动时间" min-width="210">
          <template #default="{ row }">
            <div>{{ formatDateTime(row.startTime) }}</div>
            <div class="muted">至 {{ formatDateTime(row.endTime) }}</div>
          </template>
        </el-table-column>
        <el-table-column label="报名门槛" min-width="180">
          <template #default="{ row }">{{ getThresholdText(row) }}</template>
        </el-table-column>
        <el-table-column prop="registrationCount" label="报名数" width="90" />
        <el-table-column label="名额/审核/支付" min-width="150">
          <template #default="{ row }">
            <div>{{ row.maxParticipants ? `${row.registrationCount || 0}/${row.maxParticipants}` : '不限名额' }}</div>
            <div class="muted">{{ row.approvalMode === 'MANUAL' ? '人工审核' : '自动通过' }} / {{ row.paymentRequired ? `¥${formatPrice(row.priceCents)}` : '免费' }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="sortOrder" label="排序" width="80" />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-switch
              :model-value="row.status"
              :active-value="1"
              :inactive-value="0"
              @change="(value) => handleStatusChange(row, Number(value))"
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="190" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="openRegistrations(row)">报名</el-button>
            <el-button type="primary" link @click="openDialog(row)">编辑</el-button>
            <el-button type="danger" link @click="handleDelete(row)">下架</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="editingId ? '编辑活动' : '新增活动'"
      width="760px"
      destroy-on-close
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="112px">
        <el-form-item label="活动名称" prop="title">
          <el-input v-model="form.title" placeholder="例如：巴西柔术体验日" maxlength="50" show-word-limit />
        </el-form-item>

        <el-form-item label="活动封面">
          <el-upload
            class="cover-uploader"
            action="#"
            :auto-upload="false"
            :show-file-list="false"
            :on-change="handleCoverChange"
            accept="image/*"
          >
            <div v-if="coverPreviewUrl" class="cover-preview">
              <img :src="coverPreviewUrl" alt="活动封面" />
              <div class="cover-overlay">
                <el-icon><Plus /></el-icon>
                <span>更换封面</span>
              </div>
            </div>
            <div v-else class="cover-placeholder">
              <el-icon><Plus /></el-icon>
              <span>上传封面</span>
            </div>
          </el-upload>
          <div class="upload-tip">建议使用 16:9 横图；保存时只写入原始上传路径，不写入签名 URL。</div>
        </el-form-item>

        <el-form-item label="活动描述" prop="description">
          <el-input
            v-model="form.description"
            type="textarea"
            :rows="4"
            placeholder="填写活动介绍、适合人群、注意事项等"
            maxlength="1000"
            show-word-limit
          />
        </el-form-item>

        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="开始时间">
              <el-date-picker
                v-model="form.startTime"
                type="datetime"
                value-format="YYYY-MM-DDTHH:mm:ssZ"
                placeholder="选择开始时间"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="结束时间">
              <el-date-picker
                v-model="form.endTime"
                type="datetime"
                value-format="YYYY-MM-DDTHH:mm:ssZ"
                placeholder="选择结束时间"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="报名开始">
              <el-date-picker
                v-model="form.registrationStartTime"
                type="datetime"
                value-format="YYYY-MM-DDTHH:mm:ssZ"
                placeholder="选择报名开始"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="报名截止">
              <el-date-picker
                v-model="form.registrationEndTime"
                type="datetime"
                value-format="YYYY-MM-DDTHH:mm:ssZ"
                placeholder="选择报名截止"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="报名门槛">
          <el-select v-model="form.thresholdType" style="width: 100%">
            <el-option label="无门槛" value="NONE" />
            <el-option label="需要有效会员卡" value="ACTIVE_MEMBER_CARD" />
            <el-option label="需要指定会员卡" value="CARD_TEMPLATE" />
            <el-option label="训练次数达到要求" value="TRAINING_COUNT" />
          </el-select>
        </el-form-item>

        <el-form-item v-if="form.thresholdType === 'CARD_TEMPLATE'" label="指定会员卡">
          <el-select v-model="form.templateIds" multiple filterable placeholder="选择可报名的会员卡模板" style="width: 100%">
            <el-option v-for="item in cardTemplates" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>

        <el-form-item v-if="form.thresholdType === 'TRAINING_COUNT'" label="训练次数">
          <el-input-number v-model="form.minCount" :min="1" :max="999" />
          <span class="form-hint">次及以上可报名</span>
        </el-form-item>

        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="人数上限">
              <el-input-number v-model="form.maxParticipants" :min="1" :max="9999" placeholder="不限" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="报名审核">
              <el-select v-model="form.approvalMode" style="width: 100%">
                <el-option label="自动通过" value="AUTO" />
                <el-option label="人工审核" value="MANUAL" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="活动支付">
              <el-switch v-model="form.paymentRequired" active-text="收费" inactive-text="免费" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item v-if="form.paymentRequired" label="活动价格">
          <el-input-number v-model="form.priceCents" :min="1" :max="999999" />
          <span class="form-hint">单位：分，例如 9900 = 99 元</span>
        </el-form-item>

        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="排序">
              <el-input-number v-model="form.sortOrder" :min="0" :max="999" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="状态">
              <el-radio-group v-model="form.status">
                <el-radio :value="1">上架</el-radio>
                <el-radio :value="0">下架</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">
          {{ editingId ? '保存' : '创建' }}
        </el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="registrationsVisible" title="报名管理" width="860px">
      <div class="registration-dialog-title">
        {{ registrationActivity?.title || '活动报名' }}
      </div>
      <el-table :data="registrations" stripe>
        <el-table-column label="会员" min-width="160">
          <template #default="{ row }">
            <div>{{ row.user?.nickname || row.user?.phone || `用户 ${row.userId}` }}</div>
            <div class="muted">{{ row.user?.phone || '-' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="审核状态" width="120">
          <template #default="{ row }">{{ getRegistrationStatusText(row.status) }}</template>
        </el-table-column>
        <el-table-column label="支付状态" width="120">
          <template #default="{ row }">{{ getPaymentStatusText(row.paymentStatus) }}</template>
        </el-table-column>
        <el-table-column label="金额" width="100">
          <template #default="{ row }">¥{{ formatPrice(row.paymentAmountCents) }}</template>
        </el-table-column>
        <el-table-column label="报名时间" min-width="170">
          <template #default="{ row }">{{ formatDateTime(row.registeredAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <template v-if="row.status === 'PENDING_REVIEW'">
              <el-button type="primary" link @click="reviewRegistration(row, 'APPROVE')">通过</el-button>
              <el-button type="danger" link @click="reviewRegistration(row, 'REJECT')">拒绝</el-button>
            </template>
            <span v-else class="muted">-</span>
          </template>
        </el-table-column>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type UploadFile } from 'element-plus'
import { Plus, Search } from '@element-plus/icons-vue'
import {
  activityApi,
  cardTemplateApi,
  settingsApi,
  type ActivityItem,
  type ActivityPayload,
  type ActivityRegistrationItem,
  type ActivityApprovalMode,
  type ActivityThresholdType,
  type CardTemplate,
} from '@/api'

const loading = ref(false)
const submitting = ref(false)
const dialogVisible = ref(false)
const registrationsVisible = ref(false)
const editingId = ref<number | null>(null)
const formRef = ref<FormInstance>()
const coverFile = ref<File | null>(null)
const coverPreviewUrl = ref('')
const activities = ref<ActivityItem[]>([])
const registrations = ref<ActivityRegistrationItem[]>([])
const registrationActivity = ref<ActivityItem | null>(null)
const cardTemplates = ref<CardTemplate[]>([])

const filters = reactive({
  keyword: '',
  status: undefined as number | undefined,
})

const form = reactive({
  title: '',
  coverImage: '',
  description: '',
  startTime: '',
  endTime: '',
  registrationStartTime: '',
  registrationEndTime: '',
  thresholdType: 'NONE' as ActivityThresholdType,
  maxParticipants: undefined as number | undefined,
  approvalMode: 'AUTO' as ActivityApprovalMode,
  paymentRequired: false,
  priceCents: 0,
  templateIds: [] as number[],
  minCount: 1,
  sortOrder: 0,
  status: 1,
})

const rules = {
  title: [{ required: true, message: '请输入活动名称', trigger: 'blur' }],
}

const loadActivities = async () => {
  loading.value = true
  try {
    activities.value = await activityApi.getList({
      keyword: filters.keyword || undefined,
      status: filters.status,
    })
  } catch (error) {
    console.error('加载活动失败:', error)
    ElMessage.error('加载活动失败')
  } finally {
    loading.value = false
  }
}

const loadCardTemplates = async () => {
  try {
    cardTemplates.value = await cardTemplateApi.getList({ status: 1 })
  } catch (error) {
    console.error('加载会员卡模板失败:', error)
  }
}

const resetForm = () => {
  editingId.value = null
  coverFile.value = null
  coverPreviewUrl.value = ''
  Object.assign(form, {
    title: '',
    coverImage: '',
    description: '',
    startTime: '',
    endTime: '',
    registrationStartTime: '',
    registrationEndTime: '',
    thresholdType: 'NONE',
    maxParticipants: undefined,
    approvalMode: 'AUTO',
    paymentRequired: false,
    priceCents: 0,
    templateIds: [],
    minCount: 1,
    sortOrder: 0,
    status: 1,
  })
}

const openDialog = (row?: ActivityItem) => {
  resetForm()
  if (row) {
    editingId.value = row.id
    form.title = row.title || ''
    form.coverImage = row.coverImageRaw || row.coverImage || ''
    coverPreviewUrl.value = row.coverImage || ''
    form.description = row.description || ''
    form.startTime = row.startTime || ''
    form.endTime = row.endTime || ''
    form.registrationStartTime = row.registrationStartTime || ''
    form.registrationEndTime = row.registrationEndTime || ''
    form.thresholdType = row.thresholdType || 'NONE'
    form.maxParticipants = row.maxParticipants ? Number(row.maxParticipants) : undefined
    form.approvalMode = row.approvalMode || 'AUTO'
    form.paymentRequired = Boolean(row.paymentRequired)
    form.priceCents = Number(row.priceCents || 0)
    form.templateIds = row.thresholdConfig?.templateIds || []
    form.minCount = Number(row.thresholdConfig?.minCount || 1)
    form.sortOrder = Number(row.sortOrder || 0)
    form.status = Number(row.status ?? 1)
  }
  dialogVisible.value = true
}

const handleCoverChange = (file: UploadFile) => {
  if (!file.raw) return
  coverFile.value = file.raw
  coverPreviewUrl.value = URL.createObjectURL(file.raw)
}

const buildThresholdConfig = () => {
  if (form.thresholdType === 'CARD_TEMPLATE') return { templateIds: form.templateIds }
  if (form.thresholdType === 'TRAINING_COUNT') return { minCount: form.minCount }
  return {}
}

const buildPayload = async (): Promise<ActivityPayload | null> => {
  let coverImage = form.coverImage
  if (coverFile.value) {
    try {
      const uploaded = await settingsApi.uploadFile(coverFile.value, 'images')
      coverImage = uploaded.url
    } catch {
      ElMessage.error('活动封面上传失败')
      return null
    }
  }

  return {
    title: form.title,
    coverImage,
    description: form.description,
    startTime: form.startTime || undefined,
    endTime: form.endTime || undefined,
    registrationStartTime: form.registrationStartTime || undefined,
    registrationEndTime: form.registrationEndTime || undefined,
    thresholdType: form.thresholdType,
    thresholdConfig: buildThresholdConfig(),
    maxParticipants: form.maxParticipants || null,
    approvalMode: form.approvalMode,
    paymentRequired: form.paymentRequired,
    priceCents: form.paymentRequired ? form.priceCents : 0,
    sortOrder: form.sortOrder,
    status: form.status,
  }
}

const handleSubmit = async () => {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  if (form.thresholdType === 'CARD_TEMPLATE' && form.templateIds.length === 0) {
    ElMessage.warning('请选择指定会员卡模板')
    return
  }

  submitting.value = true
  try {
    const payload = await buildPayload()
    if (!payload) return
    if (editingId.value) {
      await activityApi.update(editingId.value, payload)
      ElMessage.success('活动已更新')
    } else {
      await activityApi.create(payload)
      ElMessage.success('活动已创建')
    }
    dialogVisible.value = false
    await loadActivities()
  } catch (error) {
    console.error('保存活动失败:', error)
    ElMessage.error('保存活动失败')
  } finally {
    submitting.value = false
  }
}

const handleStatusChange = async (row: ActivityItem, status: number) => {
  const oldStatus = row.status
  row.status = status
  try {
    await activityApi.updateStatus(row.id, status)
    ElMessage.success(status === 1 ? '活动已上架' : '活动已下架')
  } catch (error) {
    row.status = oldStatus
    ElMessage.error('状态更新失败')
  }
}

const openRegistrations = async (row: ActivityItem) => {
  registrationActivity.value = row
  registrationsVisible.value = true
  try {
    registrations.value = await activityApi.getRegistrations(row.id)
  } catch (error) {
    console.error('加载活动报名失败:', error)
    ElMessage.error('加载活动报名失败')
  }
}

const reviewRegistration = async (row: ActivityRegistrationItem, action: 'APPROVE' | 'REJECT') => {
  if (!registrationActivity.value) return
  try {
    await activityApi.reviewRegistration(registrationActivity.value.id, row.id, action)
    ElMessage.success(action === 'APPROVE' ? '已通过报名' : '已拒绝报名')
    registrations.value = await activityApi.getRegistrations(registrationActivity.value.id)
    await loadActivities()
  } catch (error) {
    console.error('审核活动报名失败:', error)
    ElMessage.error('审核活动报名失败')
  }
}

const handleDelete = async (row: ActivityItem) => {
  try {
    await ElMessageBox.confirm(`确定下架活动「${row.title}」吗？`, '下架确认', { type: 'warning' })
    await activityApi.remove(row.id)
    ElMessage.success('活动已下架')
    await loadActivities()
  } catch (error: any) {
    if (error !== 'cancel') ElMessage.error('下架失败')
  }
}

const getRegistrationStatusText = (status?: string) => {
  if (status === 'PENDING_REVIEW') return '待审核'
  if (status === 'APPROVED') return '已通过'
  if (status === 'REJECTED') return '已拒绝'
  if (status === 'CANCELLED') return '已取消'
  if (status === 'REGISTERED') return '已报名'
  return status || '-'
}

const getPaymentStatusText = (status?: string) => {
  if (status === 'NOT_REQUIRED') return '无需支付'
  if (status === 'UNPAID') return '待支付'
  if (status === 'PAID') return '已支付'
  if (status === 'REFUNDED') return '已退款'
  return status || '-'
}

const formatPrice = (value?: number | null) => ((Number(value || 0) / 100).toFixed(2))

const getThresholdText = (row: ActivityItem) => {
  if (row.thresholdType === 'ACTIVE_MEMBER_CARD') return '需要有效会员卡'
  if (row.thresholdType === 'CARD_TEMPLATE') return `指定会员卡 ${row.thresholdConfig?.templateIds?.length || 0} 个`
  if (row.thresholdType === 'TRAINING_COUNT') return `训练满 ${row.thresholdConfig?.minCount || 0} 次`
  return '无门槛'
}

const formatDateTime = (value?: string | null) => {
  if (!value) return '-'
  return new Date(value).toLocaleString()
}

onMounted(() => {
  loadActivities()
  loadCardTemplates()
})
</script>

<style scoped lang="scss">
.activity-page {
  padding: 20px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;

  h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    color: #111827;
  }

  p {
    margin: 6px 0 0;
    font-size: 13px;
    color: #6b7280;
  }
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
}

.header-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

.registration-dialog-title {
  margin-bottom: 14px;
  font-size: 16px;
  font-weight: 600;
  color: #111827;
}

.activity-cover {
  width: 84px;
  height: 58px;
  border-radius: 6px;
}

.no-image,
.muted,
.upload-tip,
.form-hint {
  color: #9ca3af;
  font-size: 12px;
}

.form-hint {
  margin-left: 10px;
}

.cover-uploader {
  .cover-preview,
  .cover-placeholder {
    width: 240px;
    height: 135px;
    border-radius: 10px;
  }

  .cover-preview {
    position: relative;
    overflow: hidden;
    cursor: pointer;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .cover-overlay {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      color: #fff;
      background: rgba(0, 0, 0, 0.48);
      opacity: 0;
      transition: opacity 0.2s;
    }

    &:hover .cover-overlay {
      opacity: 1;
    }
  }

  .cover-placeholder {
    border: 2px dashed #dcdfe6;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    color: #999;
    cursor: pointer;

    &:hover {
      border-color: #409eff;
      color: #409eff;
    }
  }
}
</style>
