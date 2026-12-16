<template>
  <div class="points-page">
    <el-row :gutter="16">
      <el-col v-for="item in statCards" :key="item.label" :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-card__label">{{ item.label }}</div>
          <div class="stat-card__value">{{ item.value }}</div>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span>积分规则</span>
          <el-button :loading="loadingRules" @click="loadRules">刷新</el-button>
        </div>
      </template>

      <el-table :data="rules" :loading="loadingRules" stripe>
        <el-table-column prop="eventType" label="来源" min-width="170">
          <template #default="{ row }">{{ getEventLabel(row.eventType) }}</template>
        </el-table-column>
        <el-table-column prop="points" label="积分" width="100" />
        <el-table-column label="限制" min-width="220">
          <template #default="{ row }">{{ formatLimits(row) }}</template>
        </el-table-column>
        <el-table-column prop="description" label="说明" min-width="180" />
        <el-table-column prop="issuedCount" label="已发放" width="100" />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-switch :model-value="row.isEnabled" @change="(value) => toggleRule(row, Boolean(value))" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="100" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openRuleDialog(row)">编辑</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-row :gutter="16">
      <el-col :span="12">
        <el-card shadow="never">
          <template #header>
            <div class="card-header">
              <span>积分来源报表</span>
              <el-button :loading="loadingReports" @click="loadReports">刷新</el-button>
            </div>
          </template>
          <el-table :data="sourceBreakdown" :loading="loadingReports" stripe>
            <el-table-column label="来源" min-width="150">
              <template #default="{ row }">{{ getRecordTypeLabel(row.type) }}</template>
            </el-table-column>
            <el-table-column prop="records" label="记录数" width="90" />
            <el-table-column label="积分合计" width="110">
              <template #default="{ row }">
                <span :class="{ positive: Number(row.points) > 0, negative: Number(row.points) < 0 }">
                  {{ Number(row.points) > 0 ? `+${row.points}` : row.points }}
                </span>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>

      <el-col :span="12">
        <el-card shadow="never">
          <template #header>
            <div class="card-header">
              <span>兑换转化报表</span>
              <el-button :loading="loadingReports" @click="loadReports">刷新</el-button>
            </div>
          </template>
          <el-table :data="redemptionConversion" :loading="loadingReports" stripe>
            <el-table-column prop="name" label="兑换项" min-width="150" show-overflow-tooltip />
            <el-table-column label="类型" width="100">
              <template #default="{ row }">{{ getRedeemTypeLabel(row.type) }}</template>
            </el-table-column>
            <el-table-column prop="fulfilledOrders" label="成交" width="80" />
            <el-table-column prop="consumedPoints" label="消耗积分" width="100" />
            <el-table-column label="库存" width="100">
              <template #default="{ row }">
                {{ row.stockLimit === null ? '不限' : `${row.remainingStock}/${row.stockLimit}` }}
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span>积分流水</span>
          <div class="header-actions">
            <el-input v-model="recordFilter.userId" placeholder="用户ID" clearable style="width: 120px" />
            <el-select v-model="recordFilter.type" placeholder="来源" clearable style="width: 180px">
              <el-option v-for="item in eventOptions" :key="item.value" :label="item.label" :value="item.recordType" />
              <el-option label="后台调整" value="admin_adjust" />
              <el-option label="积分兑换" value="coupon_redeem" />
              <el-option label="商城订单" value="mall_order_complete" />
              <el-option label="商城订单完成" value="mall_order_completed" />
            </el-select>
            <el-select v-model="recordFilter.direction" placeholder="方向" clearable style="width: 120px">
              <el-option label="增加" value="positive" />
              <el-option label="消耗" value="negative" />
            </el-select>
            <el-button type="primary" @click="loadRecords">查询</el-button>
            <el-button @click="openAdjustDialog">手动调整</el-button>
          </div>
        </div>
      </template>

      <el-table :data="records" :loading="loadingRecords" stripe>
        <el-table-column prop="id" label="ID" width="80" />
        <el-table-column prop="userId" label="用户ID" width="100" />
        <el-table-column label="来源" min-width="160">
          <template #default="{ row }">{{ getRecordTypeLabel(row.type) }}</template>
        </el-table-column>
        <el-table-column label="积分" width="100">
          <template #default="{ row }">
            <span :class="{ positive: Number(row.points) > 0, negative: Number(row.points) < 0 }">
              {{ Number(row.points) > 0 ? `+${row.points}` : row.points }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="balance" label="余额" width="100" />
        <el-table-column prop="description" label="说明" min-width="180" />
        <el-table-column prop="relatedId" label="关联ID" width="100" />
        <el-table-column label="时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </el-table-column>
      </el-table>

      <div class="pagination-wrap">
        <el-pagination
          v-model:current-page="recordPage"
          v-model:page-size="recordPageSize"
          :total="recordTotal"
          :page-sizes="[20, 50, 100]"
          layout="total, sizes, prev, pager, next"
          @change="loadRecords"
        />
      </div>
    </el-card>

    <el-dialog v-model="ruleDialogVisible" title="编辑积分规则" width="520px">
      <el-form :model="ruleForm" label-width="120px">
        <el-form-item label="来源">{{ getEventLabel(editingRule?.eventType) }}</el-form-item>
        <el-form-item label="赠送积分">
          <el-input-number v-model="ruleForm.points" :min="0" :max="100000" />
        </el-form-item>
        <el-form-item label="每日限制">
          <el-input-number v-model="ruleForm.maxPerDay" :min="0" :max="100000" />
          <span class="hint">0 表示不限制</span>
        </el-form-item>
        <el-form-item label="每月限制">
          <el-input-number v-model="ruleForm.maxPerMonth" :min="0" :max="100000" />
        </el-form-item>
        <el-form-item label="单用户总限制">
          <el-input-number v-model="ruleForm.maxPerUser" :min="0" :max="100000" />
        </el-form-item>
        <el-form-item label="全局总限制">
          <el-input-number v-model="ruleForm.totalLimit" :min="0" :max="1000000" />
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="ruleForm.description" maxlength="255" />
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="ruleForm.isEnabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="ruleDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingRule" @click="saveRule">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="adjustDialogVisible" title="手动调整积分" width="460px">
      <el-form :model="adjustForm" label-width="100px">
        <el-form-item label="用户ID">
          <el-input v-model="adjustForm.userId" placeholder="请输入用户ID" />
        </el-form-item>
        <el-form-item label="积分变动">
          <el-input-number v-model="adjustForm.points" :min="-100000" :max="100000" />
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="adjustForm.description" maxlength="255" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="adjustDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingAdjust" @click="saveAdjust">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { couponApi } from '@/api'

const eventOptions = [
  { value: 'BOOKING_VERIFIED', recordType: 'booking_verified', label: '预约核销' },
  { value: 'CLASS_COMPLETED', recordType: 'class_completed', label: '上课完成' },
  { value: 'MEMBER_CARD_PURCHASED', recordType: 'member_card_purchased', label: '会员开卡' },
  { value: 'INVITE_NEW_CUSTOMER', recordType: 'invite_new_customer', label: '邀请新客' },
  { value: 'ACTIVITY_REGISTERED', recordType: 'activity_registered', label: '活动报名' },
  { value: 'ACTIVITY_PAID', recordType: 'activity_paid', label: '活动支付' },
  { value: 'ACTIVITY_COMPLETED', recordType: 'activity_completed', label: '活动完成' },
  { value: 'BIRTHDAY_CARE', recordType: 'birthday_care', label: '生日关怀' },
  { value: 'DAILY_CHECKIN', recordType: 'daily_checkin', label: '每日签到' },
  { value: 'MALL_ORDER_COMPLETED', recordType: 'mall_order_completed', label: '商城订单完成' },
]

const stats = reactive({ issuedPoints: 0, consumedPoints: 0, balancePoints: 0, activeUsers: 0 })
const rules = ref<any[]>([])
const records = ref<any[]>([])
const sourceBreakdown = ref<any[]>([])
const redemptionConversion = ref<any[]>([])
const loadingRules = ref(false)
const loadingRecords = ref(false)
const loadingReports = ref(false)
const recordPage = ref(1)
const recordPageSize = ref(20)
const recordTotal = ref(0)
const recordFilter = reactive({ userId: '', type: '', direction: '' })

const ruleDialogVisible = ref(false)
const editingRule = ref<any>(null)
const savingRule = ref(false)
const ruleForm = reactive({
  points: 0,
  maxPerDay: 0,
  maxPerMonth: 0,
  maxPerUser: 0,
  totalLimit: 0,
  description: '',
  isEnabled: true,
})

const adjustDialogVisible = ref(false)
const savingAdjust = ref(false)
const adjustForm = reactive({ userId: '', points: 0, description: '' })

const statCards = computed(() => [
  { label: '累计发放', value: stats.issuedPoints },
  { label: '累计消耗', value: stats.consumedPoints },
  { label: '当前净余额', value: stats.balancePoints },
  { label: '积分用户', value: stats.activeUsers },
])

function getEventLabel(eventType?: string) {
  return eventOptions.find((item) => item.value === eventType)?.label || eventType || '-'
}

function getRecordTypeLabel(type?: string) {
  return eventOptions.find((item) => item.recordType === type)?.label || ({
    admin_adjust: '后台调整',
    coupon_redeem: '积分兑换',
    mall_order_complete: '商城订单',
    mall_order_completed: '商城订单完成',
    mall_order_points_use: '商城抵扣',
    mall_order_points_refund: '商城退回',
    point_redeem_course: '兑换课程',
    point_redeem_member_card: '兑换会员卡',
    point_redeem_activity: '兑换活动',
    point_redeem_physical: '兑换商品',
  } as Record<string, string>)[String(type || '')] || type || '-'
}

function getRedeemTypeLabel(type?: string) {
  return ({
    COURSE: '课程',
    MEMBER_CARD: '会员卡',
    ACTIVITY: '活动',
    PHYSICAL: '商品',
  } as Record<string, string>)[String(type || '')] || type || '-'
}

function formatLimits(row: any) {
  const parts = []
  if (Number(row.maxPerDay || 0) > 0) parts.push(`每日 ${row.maxPerDay}`)
  if (Number(row.maxPerMonth || 0) > 0) parts.push(`每月 ${row.maxPerMonth}`)
  if (Number(row.maxPerUser || 0) > 0) parts.push(`单用户 ${row.maxPerUser}`)
  if (Number(row.totalLimit || 0) > 0) parts.push(`全局 ${row.totalLimit}`)
  return parts.length ? parts.join(' / ') : '不限制'
}

function formatDateTime(value?: string) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleString()
}

async function loadStats() {
  const data = await couponApi.getPointStats()
  Object.assign(stats, data || {})
}

async function loadRules() {
  loadingRules.value = true
  try {
    rules.value = await couponApi.getPointRules()
  } finally {
    loadingRules.value = false
  }
}

async function loadRecords() {
  loadingRecords.value = true
  try {
    const params: any = { page: recordPage.value, pageSize: recordPageSize.value }
    if (recordFilter.userId) params.userId = Number(recordFilter.userId)
    if (recordFilter.type) params.type = recordFilter.type
    if (recordFilter.direction) params.direction = recordFilter.direction
    const data = await couponApi.getPointRecords(params)
    records.value = data?.list || []
    recordTotal.value = data?.total || 0
  } finally {
    loadingRecords.value = false
  }
}

async function loadReports() {
  loadingReports.value = true
  try {
    const data = await couponApi.getPointReports()
    sourceBreakdown.value = Array.isArray(data?.sourceBreakdown) ? data.sourceBreakdown : []
    redemptionConversion.value = Array.isArray(data?.redemptionConversion) ? data.redemptionConversion : []
  } finally {
    loadingReports.value = false
  }
}

function openRuleDialog(rule: any) {
  editingRule.value = rule
  Object.assign(ruleForm, {
    points: Number(rule.points || 0),
    maxPerDay: Number(rule.maxPerDay || 0),
    maxPerMonth: Number(rule.maxPerMonth || 0),
    maxPerUser: Number(rule.maxPerUser || 0),
    totalLimit: Number(rule.totalLimit || 0),
    description: rule.description || '',
    isEnabled: Boolean(rule.isEnabled),
  })
  ruleDialogVisible.value = true
}

async function saveRule() {
  if (!editingRule.value?.eventType) return
  savingRule.value = true
  try {
    await couponApi.updatePointRule(editingRule.value.eventType, { ...ruleForm })
    ElMessage.success('保存成功')
    ruleDialogVisible.value = false
    await Promise.all([loadRules(), loadStats()])
  } finally {
    savingRule.value = false
  }
}

async function toggleRule(rule: any, isEnabled: boolean) {
  await couponApi.togglePointRule(rule.eventType, isEnabled)
  rule.isEnabled = isEnabled
  await loadStats()
}

function openAdjustDialog() {
  Object.assign(adjustForm, { userId: '', points: 0, description: '' })
  adjustDialogVisible.value = true
}

async function saveAdjust() {
  if (!adjustForm.userId || !adjustForm.points) {
    ElMessage.warning('请填写用户ID和积分变动')
    return
  }
  savingAdjust.value = true
  try {
    await couponApi.adjustPoints(Number(adjustForm.userId), Number(adjustForm.points), adjustForm.description)
    ElMessage.success('调整成功')
    adjustDialogVisible.value = false
    await Promise.all([loadStats(), loadRecords()])
  } finally {
    savingAdjust.value = false
  }
}

onMounted(() => {
  loadStats()
  loadRules()
  loadRecords()
  loadReports()
})
</script>

<style scoped lang="scss">
.points-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.stat-card {
  &__label {
    font-size: 13px;
    color: #6b7280;
  }

  &__value {
    margin-top: 8px;
    font-size: 30px;
    font-weight: 700;
    color: #111827;
  }
}

.card-header,
.header-actions {
  display: flex;
  align-items: center;
}

.card-header {
  justify-content: space-between;
  gap: 16px;
  font-weight: 600;
}

.header-actions {
  gap: 10px;
}

.pagination-wrap {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.positive {
  color: #059669;
  font-weight: 700;
}

.negative {
  color: #dc2626;
  font-weight: 700;
}

.hint {
  margin-left: 10px;
  font-size: 12px;
  color: #9ca3af;
}
</style>
