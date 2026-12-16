<template>
  <div class="point-redeem-page">
    <el-card shadow="never">
      <template #header>
        <div class="page-head">
          <div>
            <div class="page-title">积分兑换项目</div>
            <div class="page-subtitle">配置课程、会员卡、活动名额和实体商品的积分兑换入口</div>
          </div>
          <div class="page-actions">
            <el-select v-model="filter.type" placeholder="兑换类型" clearable style="width: 150px" @change="loadItems">
              <el-option v-for="item in typeOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
            <el-button @click="loadItems">刷新</el-button>
            <el-button type="primary" @click="openDialog()">新增项目</el-button>
          </div>
        </div>
      </template>

      <el-table :data="items" :loading="loading" stripe>
        <el-table-column prop="name" label="项目名称" min-width="180" />
        <el-table-column label="类型" width="110">
          <template #default="{ row }">{{ getTypeLabel(row.type) }}</template>
        </el-table-column>
        <el-table-column prop="pointsCost" label="所需积分" width="110" />
        <el-table-column label="资源" min-width="180">
          <template #default="{ row }">{{ getTargetName(row) }}</template>
        </el-table-column>
        <el-table-column label="库存" width="140">
          <template #default="{ row }">
            {{ row.stockLimit == null ? '不限' : `${row.redeemedCount || 0}/${row.stockLimit}` }}
          </template>
        </el-table-column>
        <el-table-column label="单人限兑" width="110">
          <template #default="{ row }">{{ Number(row.perUserLimit || 0) > 0 ? row.perUserLimit : '不限' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-switch :model-value="Number(row.status) === 1" @change="(value) => toggleItem(row, Boolean(value))" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDialog(row)">编辑</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑兑换项目' : '新增兑换项目'" width="640px">
      <el-form :model="form" label-width="110px">
        <el-form-item label="兑换类型" required>
          <el-select v-model="form.type" style="width: 100%" @change="handleTypeChange">
            <el-option v-for="item in typeOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="项目名称" required>
          <el-input v-model="form.name" maxlength="100" />
        </el-form-item>
        <el-form-item label="关联资源" required>
          <el-select v-model="form.targetId" filterable style="width: 100%" @change="handleTargetChange">
            <el-option v-for="item in currentTargets" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="form.type === 'PHYSICAL'" label="商品规格" required>
          <el-select v-model="form.skuId" style="width: 100%">
            <el-option v-for="sku in currentSkus" :key="sku.id" :label="sku.name" :value="sku.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="所需积分" required>
          <el-input-number v-model="form.pointsCost" :min="1" :max="10000000" style="width: 220px" />
        </el-form-item>
        <el-form-item :label="form.type === 'COURSE' ? '课程次数' : '兑换数量'">
          <el-input-number v-model="form.quantity" :min="1" :max="10000" style="width: 220px" />
        </el-form-item>
        <el-form-item label="总库存">
          <el-input-number v-model="form.stockLimit" :min="0" :max="1000000" style="width: 220px" />
          <span class="hint">0 表示不限库存</span>
        </el-form-item>
        <el-form-item label="单人限兑">
          <el-input-number v-model="form.perUserLimit" :min="0" :max="100000" style="width: 220px" />
          <span class="hint">0 表示不限</span>
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.sortOrder" :min="0" :max="100000" style="width: 220px" />
        </el-form-item>
        <el-form-item label="项目说明">
          <el-input v-model="form.description" type="textarea" :rows="3" maxlength="500" />
        </el-form-item>
        <el-form-item label="启用状态">
          <el-switch v-model="form.enabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveItem">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { activityApi, cardTemplateApi, couponApi, courseApi, mallProductApi } from '@/api'

const typeOptions = [
  { label: '课程', value: 'COURSE' },
  { label: '会员卡', value: 'MEMBER_CARD' },
  { label: '活动名额', value: 'ACTIVITY' },
  { label: '实体商品', value: 'PHYSICAL' },
]

const loading = ref(false)
const saving = ref(false)
const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const items = ref<any[]>([])
const courses = ref<any[]>([])
const cardTemplates = ref<any[]>([])
const activities = ref<any[]>([])
const products = ref<any[]>([])
const filter = reactive({ type: '' })
const form = reactive({
  type: 'COURSE',
  name: '',
  description: '',
  targetId: undefined as number | undefined,
  skuId: undefined as number | undefined,
  pointsCost: 100,
  quantity: 1,
  stockLimit: 0,
  perUserLimit: 0,
  sortOrder: 0,
  enabled: true,
})

const currentTargets = computed(() => {
  if (form.type === 'COURSE') return courses.value
  if (form.type === 'MEMBER_CARD') return cardTemplates.value
  if (form.type === 'ACTIVITY') return activities.value
  return products.value
})

const currentSkus = computed(() => {
  const product = products.value.find((item) => item.id === form.targetId)
  return product?.skus?.length ? product.skus : product?.sku ? [product.sku] : []
})

function getTypeLabel(type: string) {
  return typeOptions.find((item) => item.value === type)?.label || type
}

function getTargetName(row: any) {
  const source = row.type === 'COURSE'
    ? courses.value
    : row.type === 'MEMBER_CARD'
      ? cardTemplates.value
      : row.type === 'ACTIVITY'
        ? activities.value
        : products.value
  return source.find((item) => item.id === row.targetId)?.name || `ID ${row.targetId}`
}

function extractResourceList(value: any): any[] {
  const payload = value?.data || value
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.list)) return payload.list
  if (Array.isArray(payload?.items)) return payload.items
  if (Array.isArray(payload?.records)) return payload.records
  return []
}

function normalizeResourceList(value: any, fallbackPrefix: string): any[] {
  return extractResourceList(value).map((item: any) => ({
    ...item,
    name: item.name || item.title || `${fallbackPrefix} ${item.id}`,
  }))
}

async function loadResources() {
  const [courseResult, templateResult, activityResult, productResult] = await Promise.allSettled([
    courseApi.getList({ page: 1, pageSize: 100, status: 1 }),
    cardTemplateApi.getList({ status: 1 }),
    activityApi.getList({ status: 1 }),
    mallProductApi.getList({ status: 1 }),
  ])

  courses.value = courseResult.status === 'fulfilled'
    ? normalizeResourceList(courseResult.value, '课程')
    : []
  cardTemplates.value = templateResult.status === 'fulfilled'
    ? normalizeResourceList(templateResult.value, '会员卡')
    : []
  activities.value = activityResult.status === 'fulfilled'
    ? normalizeResourceList(activityResult.value, '活动')
    : []
  products.value = productResult.status === 'fulfilled'
    ? normalizeResourceList(productResult.value, '商品')
      .filter((item: any) => !item.type || item.type === 'PHYSICAL')
    : []

  const failedTypes = [
    courseResult.status === 'rejected' ? '课程' : '',
    templateResult.status === 'rejected' ? '会员卡' : '',
    activityResult.status === 'rejected' ? '活动' : '',
    productResult.status === 'rejected' ? '实体商品' : '',
  ].filter(Boolean)
  if (failedTypes.length) {
    ElMessage.warning(`${failedTypes.join('、')}资源加载失败，请稍后重试`)
  }
}

async function loadItems() {
  loading.value = true
  try {
    const params: any = {}
    if (filter.type) params.type = filter.type
    items.value = await couponApi.getPointRedeemItems(params)
  } finally {
    loading.value = false
  }
}

function resetForm(row?: any) {
  editingId.value = row?.id || null
  Object.assign(form, {
    type: row?.type || 'COURSE',
    name: row?.name || '',
    description: row?.description || '',
    targetId: row?.targetId,
    skuId: row?.skuId || undefined,
    pointsCost: Number(row?.pointsCost || 100),
    quantity: Number(row?.quantity || 1),
    stockLimit: row?.stockLimit == null ? 0 : Number(row.stockLimit),
    perUserLimit: Number(row?.perUserLimit || 0),
    sortOrder: Number(row?.sortOrder || 0),
    enabled: Number(row?.status ?? 1) === 1,
  })
}

function openDialog(row?: any) {
  resetForm(row)
  dialogVisible.value = true
}

function handleTypeChange() {
  form.targetId = undefined
  form.skuId = undefined
}

function handleTargetChange() {
  form.skuId = currentSkus.value[0]?.id
}

async function saveItem() {
  if (!form.name.trim() || !form.targetId) {
    ElMessage.warning('请填写项目名称和关联资源')
    return
  }
  if (form.type === 'PHYSICAL' && !form.skuId) {
    ElMessage.warning('请选择商品规格')
    return
  }
  saving.value = true
  try {
    const payload = {
      type: form.type,
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      pointsCost: Number(form.pointsCost),
      targetId: Number(form.targetId),
      skuId: form.type === 'PHYSICAL' ? Number(form.skuId) : undefined,
      quantity: Number(form.quantity || 1),
      stockLimit: Number(form.stockLimit || 0) > 0 ? Number(form.stockLimit) : undefined,
      perUserLimit: Number(form.perUserLimit || 0),
      sortOrder: Number(form.sortOrder || 0),
      status: form.enabled ? 1 : 0,
    }
    if (editingId.value) await couponApi.updatePointRedeemItem(editingId.value, payload)
    else await couponApi.createPointRedeemItem(payload)
    ElMessage.success('保存成功')
    dialogVisible.value = false
    await loadItems()
  } finally {
    saving.value = false
  }
}

async function toggleItem(row: any, enabled: boolean) {
  await couponApi.togglePointRedeemItem(row.id, enabled ? 1 : 0)
  row.status = enabled ? 1 : 0
}

onMounted(async () => {
  await loadResources()
  await loadItems()
})
</script>

<style scoped lang="scss">
.point-redeem-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.page-title {
  font-size: 18px;
  font-weight: 700;
  color: #111827;
}

.page-subtitle {
  margin-top: 4px;
  font-size: 13px;
  color: #6b7280;
}

.page-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.hint {
  margin-left: 10px;
  color: #9ca3af;
  font-size: 12px;
}
</style>
