<template>
  <div class="page-container agreement-page">
    <div class="page-header">
      <div>
        <h3 class="page-title">协议管理</h3>
        <p class="page-subtitle">维护小程序用户协议、隐私政策和商家入驻协议，提交后进入内容审核，通过后生效。</p>
      </div>
      <el-button type="primary" :loading="saving" @click="saveCurrent">提交审核</el-button>
    </div>

    <el-tabs v-model="activeType" type="card" @tab-change="handleTabChange">
      <el-tab-pane
        v-for="item in agreementOptions"
        :key="item.type"
        :name="item.type"
        :label="item.label"
      />
    </el-tabs>

    <el-alert
      v-if="currentForm.isDefault"
      class="default-alert"
      type="warning"
      :closable="false"
      show-icon
      title="当前展示的是系统默认模板，提交审核并通过后才会写入为正式生效版本。"
    />
    <el-alert
      class="default-alert"
      type="info"
      :closable="false"
      show-icon
      title="协议文案提交后会进入内容审核队列，审核通过前小程序仍展示当前已生效版本。"
    />

    <el-form v-loading="loading" :model="currentForm" label-width="96px" class="agreement-form">
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="协议标题" required>
            <el-input v-model="currentForm.title" maxlength="100" show-word-limit />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="版本号">
            <el-input v-model="currentForm.version" maxlength="50" placeholder="例如 v1.0" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="状态">
            <el-switch
              v-model="currentForm.status"
              :active-value="1"
              :inactive-value="0"
              active-text="启用"
              inactive-text="停用"
            />
          </el-form-item>
        </el-col>
      </el-row>

      <el-form-item label="协议正文" required>
        <el-input
          v-model="currentForm.content"
          type="textarea"
          :autosize="{ minRows: 22, maxRows: 34 }"
          maxlength="30000"
          show-word-limit
          placeholder="请输入协议正文，支持换行分段。"
        />
      </el-form-item>
    </el-form>

    <div class="agreement-meta">
      <span>协议类型：{{ activeType }}</span>
      <span>最后生效：{{ formatDateTime(currentForm.updatedAt) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { agreementApi } from '@/api'
import type { AgreementType, PlatformAgreement } from '@/types'

const agreementOptions: Array<{ type: AgreementType; label: string }> = [
  { type: 'USER', label: '用户协议' },
  { type: 'PRIVACY', label: '隐私政策' },
  { type: 'MERCHANT', label: '商家协议' },
]

const loading = ref(false)
const saving = ref(false)
const activeType = ref<AgreementType>('USER')
const forms = reactive<Record<AgreementType, PlatformAgreement>>({
  USER: createEmptyAgreement('USER', '用户协议'),
  PRIVACY: createEmptyAgreement('PRIVACY', '隐私政策'),
  MERCHANT: createEmptyAgreement('MERCHANT', '商家协议'),
})

const currentForm = computed(() => forms[activeType.value])

function createEmptyAgreement(type: AgreementType, title: string): PlatformAgreement {
  return {
    id: null,
    type,
    title,
    content: '',
    version: 'v1.0',
    status: 1,
    updatedAt: null,
    isDefault: true,
  }
}

const normalizePayload = (payload: any): PlatformAgreement[] => {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.list)) return payload.list
  if (Array.isArray(payload?.items)) return payload.items
  if (Array.isArray(payload?.data?.list)) return payload.data.list
  if (Array.isArray(payload?.data?.items)) return payload.data.items
  return []
}

const normalizeAgreement = (item: Partial<PlatformAgreement> | any, fallback: PlatformAgreement): PlatformAgreement => ({
  ...fallback,
  ...item,
  id: item?.id ?? fallback.id,
  type: (item?.type || fallback.type) as AgreementType,
  title: String(item?.title ?? fallback.title ?? ''),
  content: String(item?.content ?? fallback.content ?? ''),
  version: String(item?.version ?? fallback.version ?? 'v1.0'),
  status: Number(item?.status ?? fallback.status ?? 1),
  updatedAt: item?.updatedAt ?? fallback.updatedAt ?? null,
  isDefault: Boolean(item?.isDefault ?? fallback.isDefault),
})

const loadData = async () => {
  loading.value = true
  try {
    const list = normalizePayload(await agreementApi.getList())
    for (const item of list) {
      if (item?.type && item.type in forms) {
        const type = item.type as AgreementType
        Object.assign(forms[type], normalizeAgreement(item, forms[type]))
      }
    }
  } catch (error) {
    ElMessage.error('协议数据加载失败')
  } finally {
    loading.value = false
  }
}

const handleTabChange = (name: string | number) => {
  activeType.value = String(name) as AgreementType
}

const saveCurrent = async () => {
  const form = currentForm.value
  if (!form.title.trim()) {
    ElMessage.warning('请填写协议标题')
    return
  }
  if (!form.content.trim()) {
    ElMessage.warning('请填写协议正文')
    return
  }

  saving.value = true
  try {
    const saved = await agreementApi.update(activeType.value, {
      title: form.title.trim(),
      content: form.content.trim(),
      version: form.version?.trim() || undefined,
      status: form.status,
    })
    ElMessage.success(saved.message || '已提交审核')
    await loadData()
  } finally {
    saving.value = false
  }
}

const formatDateTime = (date?: string | null) => {
  return date ? new Date(date).toLocaleString('zh-CN', { hour12: false }) : '未写入'
}

onMounted(loadData)
</script>

<style scoped>
.page-subtitle {
  margin: 6px 0 0;
  color: #6b7280;
  font-size: 13px;
}

.default-alert {
  margin-bottom: 16px;
}

.agreement-form {
  margin-top: 8px;
}

.agreement-meta {
  display: flex;
  gap: 24px;
  color: #909399;
  font-size: 13px;
}
</style>